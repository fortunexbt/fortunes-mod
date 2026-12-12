import { Quaternion, Vector3 } from 'three'
import type { World } from '../locations'
import type { Blueprint } from '../sim/blueprint'
import type { Bolt } from '../sim/chaos'
import type { Explorer } from '../sim/explorer'
import { clamp, mix } from '../sim/kit'
import type { Partner } from '../sim/partner'
import { perform } from '../sim/replay'
import type { BodyState, Effect, Mark, Piece, Spec, Tie } from '../sim/types'
import type { WorldHit } from '../world-contract'
import type { Key, Op } from './ctl'
import { Echo } from './echo'
import { patchList } from './lists'
import { Track } from './track'
import { fromJ, type Head, type Header, type Q, type Rec, type SeatRec, unquant } from './wire'

type Slice={h:Header;head?:Head;recs:Rec[];missing:number}
type Beat={clock:number;cut:number;time:number;flags:number;seats:SeatRec[];bolts:Bolt[]}
const LATE=250

const p0=new Vector3(),r0=new Quaternion()
export function body(spec:Spec,q:Q):BodyState{
  unquant(q,p0,r0)
  const b:BodyState={spec,state:[p0.x,p0.y,p0.z,r0.x,r0.y,r0.z,r0.w,0,0,0,0,0,0,q.h/255,q.f&4?1:0,q.f&2?1:0,q.f&1?1:0]}
  if(q.fk)b.forks=[q.fk[0],q.fk[1],q.fk[2],q.fk[3],0]
  return b
}

// Sections 4.5, 4.6 and 4.10: a guest's copy of the host world. It never steps;
// it writes interpolated host poses, applies world events and settles once.
export class Mirror{
  readonly designs=new Map<number,Blueprint>()
  epoch=-1
  cut=0
  rate=30
  newest=-Infinity
  // Set from Predict each frame: the own seat is then interpolated like the others.
  passive=false
  writes=0
  settles=0
  private tracks=new Map<number,Track>()
  private active=new Set<number>()
  private last=new Map<number,Q>()
  private shown=new Map<number,Q>()
  private hist=new Map<number,Map<number,Q>>()
  private top=-1
  private beats:Beat[]=[]
  private cues:{seq:number;t:number;e:Effect}[]=[]
  private seen=new Set<number>()
  private order:number[]=[]
  private sleepers=new Set<number>()
  private wrote=false
  private lastSettle=-Infinity
  private lists:{ties:Tie[];marks:Mark[];hits:WorldHit[]}
  private states=new WeakMap<Explorer,string>()
  private group=new Set<number>()
  private applied=new Vector3()
  // Local time of the newest slice.
  heard=-Infinity
  constructor(readonly scene:World,readonly self:number){
    this.lists=scene.bay.lists()
  }
  get echo(){return this.scene.hand instanceof Echo?this.scene.hand:undefined}
  get dirty(){return this.wrote}
  // Host seat 0 sits in the local seat of this guest, which sits in local seat 0.
  swap(i:number){return i===0?this.self:i===this.self?0:i}
  key(k:Key){
    const {bay,player,timeline,looks}=this.scene,w=k.world
    bay.restore({time:k.time,seq:w.seq,bodies:w.bodies.map(([s,j])=>body(s,fromJ(j))),ties:w.ties,marks:w.marks,hits:w.hits,waves:w.waves,settings:w.settings})
    bay.seq=w.seq
    this.lists=bay.lists()
    for(const [id,b] of k.designs)this.designs.set(id,b)
    const seated=new Set<number>()
    for(const s of k.seats){
      const i=this.swap(s.seat)
      looks[i]=s.look
      if(!i){
        player.restore(s.pilot)
        continue
      }
      const p=this.seat(i)
      p.look=s.look
      p.player.restore(s.pilot)
      this.states.set(p.player,state(s.pilot))
      seated.add(i)
    }
    for(const p of timeline.others)if(!seated.has(p.seat))timeline.seat(p.seat,false)
    for(const m of [this.tracks,this.last,this.shown,this.hist])m.clear()
    for(const s of [this.active,this.seen,this.sleepers,this.group])s.clear()
    this.beats=[]
    this.cues=[]
    this.order=[]
    this.top=-1
    this.newest=-Infinity
    this.epoch=k.e
    this.cut=k.cut
    bay.settle()
    this.wrote=false
  }
  // Online seats follow the roster; the couch partner never exists on a mirror.
  seat(i:number):Partner{
    const t=this.scene.timeline
    return t.seat(i,true,true) as Partner
  }
  seats(wire:Iterable<number>){
    const keep=new Set<number>()
    for(const s of wire){
      const i=this.swap(s)
      if(i)keep.add(i)
    }
    const t=this.scene.timeline
    for(const p of t.others)if(!keep.has(p.seat))t.seat(p.seat,false)
    for(const i of keep)this.seat(i)
  }
  apply(ops:Op[]){
    const {bay}=this.scene
    for(const op of ops){
      switch(op.o){
        case 'make':
          bay.adopt(body(op.spec,fromJ(op.q)))
          if(op.by===this.self&&op.act!==undefined)this.echo?.made(op.act)
          this.wrote=true
          break
        case 'edit':bay.edit(op.id,op.set);break
        case 'drop':{
          const p=bay.pieces.get(op.id)
          if(p)bay.remove(p)
          this.tracks.delete(op.id)
          this.active.delete(op.id)
          this.wrote=true
          break
        }
        case 'ties':case 'marks':case 'hits':{
          const l={...this.lists,[op.o]:patchList<unknown>(this.lists[op.o],op.l)}
          this.lists=l
          bay.adoptLists({[op.o]:l[op.o]})
          break
        }
        case 'waves':{
          const drop=new Set(op.drop)
          bay.adoptLists({events:bay.chaos.events.filter(e=>!drop.has(e.id)).concat(op.add)})
          break
        }
        case 'set':bay.adoptLists({settings:op.s})
      }
    }
  }
  ingest({h,head,recs}:Slice,local:number){
    if(h.epoch!==(this.epoch&255))return false
    if(head)this.rate=head.rate||30
    const interval=1000/this.rate
    const at=this.hist.get(h.pkt)??new Map<number,Q>()
    this.hist.set(h.pkt,at)
    if(this.top<0||((h.pkt-this.top)&0xffff)<0x8000){
      this.top=h.pkt
      for(const pkt of this.hist.keys())if(((this.top-pkt)&0xffff)>40)this.hist.delete(pkt)
    }
    for(const r of recs){
      at.set(r.id,r.q)
      const t=this.tracks.get(r.id)??new Track()
      this.tracks.set(r.id,t)
      if(r.cut)t.clear()
      const was=t.newest
      t.push(h.clock,h.cut,r.q,interval)
      if(h.clock>=was)this.last.set(r.id,r.q)
      this.active.add(r.id)
    }
    if(h.clock>this.newest)this.newest=h.clock
    if(head)this.beat(h,head)
    this.heard=local
    return true
  }
  base(id:number,pkt:number){return this.hist.get(pkt)?.get(id)}
  // Cues whose host time the render clock has reached, minus late ones.
  due(r:number){
    const out:Effect[]=[]
    this.cues=this.cues.filter(c=>{
      if(c.t>r)return true
      if(r-c.t<=LATE)out.push(c.e)
      return false
    })
    return out
  }
  write(r:number,dt:number){
    const {bay}=this.scene,beats=this.beats
    while(beats.length>2&&beats[1].clock<=r)beats.shift()
    const a=beats[0]&&beats[1]?.clock<=r?beats[1]:beats[0],b=beats[beats.indexOf(a)+1]??a
    const k=a&&b!==a?clamp((r-a.clock)/(b.clock-a.clock),0,1):1
    const cut=a?.clock<=r?a.cut:this.cut
    // Take back last frame's lead so every write starts from the host's pose.
    const L=this.applied
    if(L.lengthSq())for(const id of this.group)this.nudge(id,-1)
    const echo=this.echo,held=echo?.held
    if(held)this.group=this.assembly(held)
    for(const id of this.active){
      if(this.put(id,r,cut,dt)==='hold'&&!this.group.has(id))this.active.delete(id)
    }
    for(const id of this.group)if(!this.active.has(id))this.put(id,r,cut,dt)
    L.copy(echo&&this.group.size?echo.lead(dt):L.set(0,0,0))
    if(L.lengthSq())for(const id of this.group)this.nudge(id,1)
    else if(!held)this.group.clear()
    if(!a)return
    for(const s of b.seats)this.pose(a.seats.find(o=>o.seat===s.seat)??s,s,k)
    bay.chaos.bolts=this.bolts(a,b,k,r)
    bay.time=mix(a.time,b.time,k)
  }
  settle(now:number){
    if(!this.wrote||now-this.lastSettle<8)return false
    const {bay}=this.scene
    bay.settle()
    for(const id of this.sleepers)bay.pieces.get(id)?.body.sleep()
    this.sleepers.clear()
    this.wrote=false
    this.lastSettle=now
    this.settles++
    return true
  }
  private beat(h:Header,head:Head){
    const {beats}=this
    const x:Beat={clock:h.clock,cut:h.cut,time:head.time,flags:head.flags,seats:head.seats,bolts:head.bolts}
    let i=beats.length
    while(i>0&&beats[i-1].clock>h.clock)i--
    if(beats[i-1]?.clock===h.clock)return
    beats.splice(i,0,x)
    if(beats.length>64)beats.shift()
    for(const c of head.cues){
      if(this.seen.has(c.seq))continue
      this.seen.add(c.seq)
      this.order.push(c.seq)
      if(this.order.length>512)this.seen.delete(this.order.shift() as number)
      this.cues.push({seq:c.seq,t:h.clock-((h.frame-c.frame)&0xffff)*1000/60,e:c.e})
    }
  }
  private nudge(id:number,sign:number){
    const p=this.scene.bay.pieces.get(id)
    if(!p)return
    p.previous.addScaledVector(this.applied,sign)
    p.body.setTranslation(p.previous,false)
    this.wrote=true
  }
  private put(id:number,r:number,cut:number,dt:number){
    const t=this.tracks.get(id),p=this.scene.bay.pieces.get(id)
    // Slices can lead the make that creates the piece.
    if(!t||!p)return 'wait'
    const out=t.at(r,cut,p0,r0)
    if(out==='none')return out
    const f=t.flags,{bay}=this.scene
    if(!!(f&2)!==p.body.isFixed())bay.pin(p,!!(f&2))
    p.powered=!!(f&4)
    const q=this.last.get(id)
    if(q&&this.shown.get(id)!==q){
      this.shown.set(id,q)
      p.health=q.h/255
      if(q.fk)p.fork?.follow([q.fk[0],q.fk[1],q.fk[2],q.fk[3],0])
    }
    if(out==='hold')p.prevVel.set(0,0,0)
    else p.prevVel.copy(p0).sub(p.previous).divideScalar(Math.max(dt,1e-3))
    p.body.setTranslation(p0,false)
    p.body.setRotation(r0,false)
    p.previous.copy(p0)
    p.prevRot.copy(r0)
    if(f&1)this.sleepers.add(id)
    else this.sleepers.delete(id)
    this.wrote=true
    this.writes++
    return out
  }
  // The held piece and everything welded to it draw ahead together.
  private assembly(p:Piece){
    const out=new Set([p.spec.id]),{ties}=this.scene.bay
    for(let grew=true;grew;){
      grew=false
      for(const {spec:t} of ties.values()){
        if(t.type!=='weld'||out.has(t.a)===out.has(t.b))continue
        out.add(t.a)
        out.add(t.b)
        grew=true
      }
    }
    out.delete(0)
    return out
  }
  private pose(a:SeatRec,b:SeatRec,k:number){
    const i=this.swap(b.seat)
    if(!i&&!this.passive)return
    const own=!i,partner=own?undefined:this.seat(i),p=partner?partner.player:this.scene.player
    const want=state(b.pilot)
    if(this.states.get(p)!==want){
      // The own cockpit view belongs to this guest.
      const cockpit=p.cockpit
      p.restore(b.pilot)
      if(own)p.cockpit=cockpit
      this.states.set(p,want)
    }
    p.position.fromArray(b.pilot.location)
    perform(p,a.pilot,b.pilot,a.pose,b.pose,k)
    p.previous.lerp(p.position,k)
    p.position.copy(p.previous)
    p.view(1)
    p.put(p.position)
    partner?.hand.wear(b.wield,id=>this.designs.get(id))
  }
  private bolts(a:Beat,b:Beat,k:number,r:number){
    return a.bolts.map(x=>{
      const y=b!==a&&b.bolts.find(o=>o.id===x.id)
      if(y)return {...x,at:[mix(x.at[0],y.at[0],k),mix(x.at[1],y.at[1],k),mix(x.at[2],y.at[2],k)]}
      const s=clamp(r-a.clock,0,50)/1000
      return {...x,at:[x.at[0]+x.velocity[0]*s,x.at[1]+x.velocity[1]*s,x.at[2]+x.velocity[2]*s]}
    }) as Bolt[]
  }
}

const state=(p:{ride:number;tumble?:number;flying:boolean;cockpit:boolean})=>`${p.ride}:${p.tumble??0}:${+p.flying}:${+p.cockpit}`
