import { Vector3 } from 'three'
import type { World } from '../locations'
import { type Bay, fromLocal } from '../sim/bay'
import { type Blueprint, validBlueprint } from '../sim/blueprint'
import { type Explorer, GAIT_KEYS } from '../sim/explorer'
import type { Hand } from '../sim/hand'
import { STEP, swatches, vec } from '../sim/kit'
import type { Hint, Look, Order, Partner } from '../sim/partner'
import { people } from '../sim/people'
import { pose } from '../sim/replay'
import type { Effect, Hit, Mark, Spec, Tie, WorldSettings } from '../sim/types'
import type { WorldHit, XYZ } from '../world-contract'
import { Rtt } from './clock'
import { href, unpack } from './code'
import { fnv1a, K, type Key, type ListOps, type Member, type NetStatus, type Op, type QJ, round6, type SeatKey } from './ctl'
import { Encoder, Sampler } from './encoder'
import { type Link, type Links, links as rtc } from './link'
import { diffList } from './lists'
import { type Cue, type Deed, FINGERPRINT, type Grip, type Head, type Input, type InputPacket, PROTOCOL, type Q, readInput, readPing,
  type SeatRec, type Self, toJ, type as kindOf, writePing } from './wire'

export const COLORS=['#f5b83d','#4aa3ff','#ff5c8a','#4cd97b']
const GLOBAL=new Set<string>(['cataclysm','detonate','rupture','complete','ring'])
// jump, tip and fly happen once; a repeated or merged input must not replay them.
const EDGES=1|16|32
const INVITE=600e3,CONNECT=20e3,HELLO=10e3,LOST=5e3,AWAY=30e3,STALL=1e3,RESYNC=5e3,ROSTER=2e3,PING=250,MS=STEP*1000
const PITCH=1.542,DEEDS=20,DESIGN_WAIT=1e3
const DEFAULT:Look={avatar:'foreman',outfit:-1}
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
// The full number nearest ref whose low 16 bits are x.
const unwrap=(x:number,ref:number)=>ref+(((x-ref)<<16)>>16)

export function cleanName(s:unknown){
  if(typeof s!=='string')return ''
  const t=s.normalize('NFKC').replace(/[\p{Cc}‪-‮⁦-⁩]/gu,'').replace(/\s+/g,' ').trim()
  return Array.from(t).slice(0,16).join('').trim()
}

// Section 4.3, Design 2's rules: a guest's aim is honoured when it still points at
// that piece from where the host has the guest standing.
export function hostHint(b:Bay,p:Explorer,h:Hint,reach:number):Hit|undefined{
  const piece=b.pieces.get(h.id)
  if(!piece)return
  const w=fromLocal(piece,vec(h.at)),eye=p.eye,to=w.clone().sub(eye),d=to.length()
  if(!(d>1e-6)||d>reach+1||to.angleTo(p.aim)>.25)return
  const hit=b.cast(eye,to.normalize(),d+.3,p.body)
  if(hit&&hit.piece!==piece&&hit.distance<d-.3)return
  return {point:w,normal:hit?.piece===piece?hit.normal:to.clone().negate(),distance:d,piece,collider:piece.body.collider(0)}
}

export interface HostApp{
  readonly scene:World;readonly behind:number;readonly name:string;readonly look:Look
  notify(text:string):void;onChange():void
  // Head flags: photo, director, loading or arcade; a trial, course or field test; slow motion.
  readonly paused?:boolean;readonly solo?:boolean;readonly slow?:boolean
  flagged?(seat:number,at:XYZ):void;emoted?(seat:number,id:number):void
}

type Pending={link:Link;made:number;applied?:number;opened?:number}
type Queued=Input&{n:number;look:number}
type Held=Deed&{at:number}
type Guest={
  seat:number;link:Link;name:string;look:Look;enc:Encoder;rtt:Rtt;epoch:number;keyDue:boolean;keyed:number;gone:boolean
  partner?:Partner;queue:Queued[];last?:Queued;starve:number;consumed?:number;top?:number;T:number;arrivals:[number,number][]
  deeds:Map<number,Held>;deedK?:number;tokens:number;refill:number;grip?:Grip
  lookEpoch:number;ride:number;tumble:number;was?:Vector3
  heard:number;lastInput:number;stalled:boolean;away:boolean;pinged:number;pingId:number;bytesIn:[number,number][]
  inbox:Cue[];again:[Cue,number][]
}
export type GuestRow=Member&{stalled:boolean;kbps:number;loss:number;rate:number;records:number;bytes:number;depth:number;turbo:boolean}

function sameShape(a:Spec,b:Spec){
  return a.item===b.item&&a.size===b.size&&a.material===b.material&&a.mass===b.mass&&a.human?.bone===b.human?.bone&&a.triangles===b.triangles
}
function changes(a:Spec,b:Spec){
  const x=a as Record<string,unknown>,y=b as Record<string,unknown>,set:Record<string,unknown>={}
  for(const k of new Set([...Object.keys(x),...Object.keys(y)]))if(x[k]!==y[k])set[k]=y[k]===undefined?null:round6(y[k])
  return set
}
const person=new Set<string>(people)
function look(x:unknown):Look{
  const l=x as Look
  return l&&typeof l==='object'&&person.has(l.avatar)&&Number.isInteger(l.outfit)&&l.outfit>=-1&&l.outfit<swatches.length?{avatar:l.avatar,outfit:l.outfit}:{...DEFAULT}
}
function xyz(x:unknown):XYZ|undefined{
  return Array.isArray(x)&&x.length===3&&x.every(n=>typeof n==='number'&&Math.abs(n)<1e5)?[x[0],x[1],x[2]]:undefined
}
const p95=(xs:number[])=>{
  if(!xs.length)return 0
  const s=xs.slice().sort((a,b)=>a-b)
  return s[Math.min(s.length-1,Math.ceil(s.length*.95)-1)]
}

// Sections 4.1–4.4 and 5. The host world runs unchanged; each guest is a Partner seat
// fed one input per tick, and sync() sends what changed after every rendered frame.
export class Hosting{
  private scene?:World
  private sampler?:Sampler
  private readonly pending=new Set<Pending>()
  private readonly crew=new Map<number,Guest>()
  private readonly designs=new Map<number,Blueprint>()
  private readonly named=new WeakMap<Blueprint,number>()
  private seen=new Map<number,Spec>()
  private lists={ties:[] as Tie[],marks:[] as Mark[],hits:[] as WorldHit[]}
  private waves=new Set<number>()
  private settings={} as WorldSettings
  private readonly made=new Map<number,{by:number;act?:number}>()
  private fresh:Cue[]=[]
  private seq=0
  private cut=0
  private rebase=true
  private ended=false
  private hidden=false
  private beat?:ReturnType<typeof setInterval>
  // Why the last keyframe for everyone was asked for, for netstats.
  reason=''
  private rostered=-Infinity
  private dirty=true
  private t:number
  private readonly start:number
  private readonly restored=()=>{
    this.cut=(this.cut+1)&255
    this.sampler?.clear()
    for(const g of this.crew.values())this.bump(g)
  }
  constructor(private readonly app:HostApp,private readonly links:Links=rtc,private readonly now:()=>number=()=>performance.now()){
    this.start=this.t=now()
    this.attach(app.scene)
  }

  async invite(){
    if(this.ended)throw new Error('ended')
    if(this.crew.size>=3)throw new Error('full')
    const {link,invite,srflx}=await this.links.host()
    const p:Pending={link,made:this.now()}
    this.pending.add(p)
    link.on={
      open:()=>{p.opened=this.now();this.app.onChange()},
      ctl:(k,d)=>this.hello(p,k,d),
      close:()=>{if(this.pending.delete(p))this.app.onChange()}
    }
    this.app.onChange()
    return {code:invite,link:typeof location==='undefined'?invite:href(invite),srflx}
  }
  // The reply names its invite by the session key, so several invites can be open.
  async connect(reply:string){
    const c=await unpack(reply,'r'),p=[...this.pending].find(x=>x.link.key===c.k)
    if(!p)throw new Error('expired')
    await p.link.accept(reply)
    p.applied=this.now()
    this.app.onChange()
  }
  attach(scene:World){
    const old=this.scene
    if(old&&old!==scene){
      old.onEffect=undefined
      old.bay.onMake=undefined
      const i=old.timeline.onRestore.indexOf(this.restored)
      if(i>=0)old.timeline.onRestore.splice(i,1)
      for(const g of this.crew.values())this.unseat(old,g)
    }
    if(old!==scene)this.sampler=new Sampler(scene.bay)
    this.scene=scene
    scene.onEffect=e=>this.cue(e)
    scene.bay.onMake=p=>{
      const {actor,deed}=scene.bay
      if(actor!==undefined)this.made.set(p.spec.id,deed===undefined?{by:actor}:{by:actor,act:deed})
    }
    if(!scene.timeline.onRestore.includes(this.restored))scene.timeline.onRestore.push(this.restored)
    scene.looks[0]=this.app.look
    for(const g of this.crew.values()){
      this.seat(g)
      g.partner?.regroup()
    }
    this.rebase=true
  }
  // Travel, load, import, quickload and reset: every guest gets a keyframe next sync.
  rekey(why:string){
    this.rebase=true
    this.reason=why
  }
  sync(now:number){
    if(this.ended)return
    this.t=now
    this.poll(now)
    const s=this.scene,sam=this.sampler
    if(!s||!sam||!this.crew.size){
      this.fresh=[]
      this.rebase=true
      return
    }
    const b=s.bay
    this.focus(s,sam)
    sam.frame()
    let ops:Op[]=[]
    const made=new Map<number,Q>()
    if(this.rebase){
      this.baseline(b)
      for(const g of this.crew.values())g.keyDue=true
      this.rebase=false
    }
    else ops=this.diff(b,sam,made)
    if(s.timeline.active)for(const g of this.crew.values())this.rewinding(g)
    const frame=Math.round(b.time*60),clock=Math.max(0,now-this.start-this.app.behind),guests=[...this.crew.values()]
    for(const g of guests){
      for(const op of ops){
        if(op.o==='make')g.enc.know(op.id,made.get(op.id))
        else if(op.o==='drop')g.enc.forget(op.id)
      }
      if(ops.length&&!g.keyDue)g.link.send(K.events,{e:g.epoch,f:frame,t:clock,ops})
    }
    let world:Key['world']|undefined
    for(const g of guests){
      if(!g.keyDue)continue
      world??=this.world(b,sam)
      this.key(g,s,sam,frame,clock,world)
    }
    if(this.dirty||now-this.rostered>=ROSTER){
      const roster=this.members()
      for(const g of guests)g.link.send(K.roster,roster)
      this.rostered=now
      if(this.dirty)this.app.onChange()
      this.dirty=false
    }
    const fresh=this.fresh
    this.fresh=[]
    let seats:SeatRec[]|undefined
    for(const g of guests){
      const p=g.partner?.player,eye=p?.eye??s.player.eye,dir=p?.direction??s.player.direction
      for(const c of fresh){
        const e=c.e
        if(e.ear!==undefined?e.ear===g.seat:GLOBAL.has(e.kind)||e.point.distanceTo(eye)<=120)g.inbox.push(c)
      }
      if(g.inbox.length>96)g.inbox.splice(0,g.inbox.length-96)
      if(now-g.pinged>=PING){
        g.link.fast(writePing(3,g.pingId,now))
        g.pingId=(g.pingId+1)&0xffff
        g.pinged=now
      }
      g.enc.tick(now,g.rtt.rtt,g.rtt.min)
      if(!g.link.open||!g.enc.due(now))continue
      const backlog=g.link.backlog
      if(backlog.state>16384)continue
      if(backlog.ctl>1<<20){
        g.enc.squeeze(now)
        continue
      }
      seats??=this.seats(s)
      const head:Head={flags:this.flags(s,g),time:b.time,rate:g.enc.turbo?60:30,self:this.self(g),seats,cues:this.cues(g,eye),bolts:this.bolts(b,eye)}
      const slices=g.enc.frame(sam,b,eye,dir,g.rtt.rtt,now,{epoch:g.epoch,pkt:0,frame,clock,cut:this.cut,part:0,last:false},head)
      for(const x of slices)g.link.fast(x)
    }
  }
  flag(at:XYZ){
    for(const g of this.crew.values())g.link.send(K.flag,{seat:0,at})
  }
  emote(id:number){
    if(id!==0&&id!==1&&id!==2&&id!==3)return
    for(const g of this.crew.values())g.link.send(K.emote,{seat:0,id})
  }
  // A hidden tab stops frames, so a timer carries the beat and the timeouts.
  away(on:boolean){
    if(this.hidden===on||this.ended)return
    this.hidden=on
    for(const g of this.crew.values())g.link.send(K.away,{on})
    clearInterval(this.beat)
    this.beat=on?setInterval(()=>{
      for(const g of this.crew.values())g.link.send(K.beat,{})
      this.poll(this.now())
    },1000):undefined
    this.dirty=true
  }
  kick(seat:number){
    const g=this.crew.get(seat)
    if(!g)return
    g.link.send(K.bye,{why:'kick'})
    this.drop(g,'kick')
  }
  close(){
    if(this.ended)return
    for(const g of this.crew.values()){
      g.link.send(K.bye,{why:'end'})
      this.drop(g,'end')
    }
    for(const p of this.pending)p.link.close('end')
    this.pending.clear()
    clearInterval(this.beat)
    const s=this.scene
    if(s){
      s.onEffect=undefined
      s.bay.onMake=undefined
      const i=s.timeline.onRestore.indexOf(this.restored)
      if(i>=0)s.timeline.onRestore.splice(i,1)
    }
    this.ended=true
    this.app.onChange()
  }
  get guests():GuestRow[]{
    const out:GuestRow[]=[]
    for(const g of this.crew.values()){
      const x=g.enc.stats
      out.push({...this.member(g),stalled:g.stalled,kbps:x.kbps,loss:x.loss,rate:g.enc.rate,records:x.records,bytes:x.bytes,depth:g.queue.length,turbo:g.enc.turbo})
    }
    return out.sort((a,b)=>a.seat-b.seat)
  }
  get status():NetStatus{
    const gs=[...this.crew.values()],pend=[...this.pending],s=this.scene
    const link=this.ended?'ended':gs.length?'live':pend.some(p=>p.applied!==undefined)?'connecting':pend.length?'inviting':'idle'
    let rtt=0,jitter=0,kbpsIn=0,kbpsOut=0,loss=0,rate=0
    for(const g of gs){
      const x=g.enc.stats
      rtt=Math.max(rtt,g.rtt.rtt)
      jitter=Math.max(jitter,this.jitter(g))
      let n=0
      for(const [t,b] of g.bytesIn)if(t>=this.t-2000)n+=b
      kbpsIn+=n*8/2000
      kbpsOut+=x.kbps
      loss=Math.max(loss,x.loss)
      rate=rate?Math.min(rate,g.enc.rate):g.enc.rate
    }
    const mode=this.app.paused?'paused':this.hidden?'away':s?.timeline.active?'rewind':this.app.solo?'solo':undefined
    return {role:'host',link,seat:0,members:this.members(),rtt,jitter,delay:0,kbpsIn,kbpsOut,loss,rate,...(mode?{mode}:{})}
  }

  private hello(p:Pending,kind:K,data:unknown){
    const {link}=p
    if(kind===K.bye)return link.close('leave')
    if(kind!==K.hello)return
    this.pending.delete(p)
    const h=data as {v?:unknown;f?:unknown;name?:unknown;look?:unknown}|null
    if(!h||h.v!==PROTOCOL||h.f!==FINGERPRINT)return this.refuse(link,'version')
    const tl=this.scene?.timeline,seat=[1,2,3].find(i=>!this.crew.has(i)&&!(tl?.seats[i]&&!tl.seats[i]?.online))
    if(seat===undefined)return this.refuse(link,'full')
    const now=this.now()
    const g:Guest={seat,link,name:'',look:look(h.look),enc:new Encoder(seat),rtt:new Rtt(),epoch:0,keyDue:true,keyed:-Infinity,gone:false,
      queue:[],starve:0,T:1,arrivals:[],deeds:new Map(),tokens:DEEDS,refill:now,lookEpoch:0,ride:0,tumble:0,
      heard:now,lastInput:now,stalled:false,away:false,pinged:-Infinity,pingId:0,bytesIn:[],inbox:[],again:[]}
    g.name=this.unique(cleanName(h.name),seat)
    this.crew.set(seat,g)
    link.on={ctl:(k,d)=>this.ctl(g,k,d),state:b=>this.state(g,b),close:why=>this.drop(g,why==='timeout'?'timeout':'lost')}
    this.seat(g)
    link.send(K.welcome,{seat})
    this.dirty=true
    this.app.notify(`${g.name} joined`)
    this.app.onChange()
  }
  private refuse(link:Link,why:'full'|'version'){
    link.send(K.bye,{why})
    link.close(why)
  }
  private seat(g:Guest){
    const s=this.scene,p=s?.timeline.seat(g.seat,true,true)
    if(!s||!p)return
    p.pull=()=>this.pull(g)
    p.look=g.look
    s.looks[g.seat]=g.look
    g.partner=p
    g.was=undefined
    g.queue.length=0
    this.bump(g)
  }
  private unseat(s:World,g:Guest){
    const p=s.timeline.seats[g.seat]
    if(p?.pull)p.pull=undefined
    if(p)s.timeline.seat(g.seat,false)
    delete s.looks[g.seat]
  }
  private drop(g:Guest,why:'leave'|'lost'|'kick'|'timeout'|'end'){
    if(g.gone)return
    g.gone=true
    if(this.crew.get(g.seat)===g)this.crew.delete(g.seat)
    if(this.scene)this.unseat(this.scene,g)
    g.partner=undefined
    g.link.close(why)
    if(why!=='end')this.app.notify(why==='leave'||why==='kick'?`${g.name} left`:`${g.name} lost connection`)
    this.dirty=true
    this.app.onChange()
  }
  private broken(g:Guest){
    g.link.send(K.bye,{why:'broken'})
    this.drop(g,'lost')
  }
  private unique(name:string,seat:number){
    if(!name)return `Player ${seat+1}`
    const taken=[cleanName(this.app.name),...[...this.crew.values()].filter(g=>g.seat!==seat).map(g=>g.name)]
    return taken.includes(name)?`${name} ${seat+1}`:name
  }
  private bump(g:Guest){g.lookEpoch=(g.lookEpoch+1)&255}
  private poll(now:number){
    for(const p of this.pending){
      const dead=p.opened!==undefined?now-p.opened>HELLO:p.applied!==undefined?now-p.applied>CONNECT:now-p.made>INVITE
      if(!dead)continue
      this.pending.delete(p)
      p.link.close('timeout')
      this.app.onChange()
    }
    for(const g of [...this.crew.values()]){
      if(now-g.heard>(g.away?AWAY:LOST)){
        g.link.send(K.bye,{why:'timeout'})
        this.drop(g,'timeout')
        continue
      }
      const stalled=now-g.lastInput>STALL
      if(stalled!==g.stalled){
        g.stalled=stalled
        this.app.onChange()
      }
    }
  }

  private ctl(g:Guest,kind:K,data:unknown){
    if(g.gone)return
    g.heard=this.now()
    const d=data as Record<string,unknown>|null
    if(!d||typeof d!=='object')return this.broken(g)
    switch(kind){
      case K.look:{
        g.name=this.unique(cleanName(d.name),g.seat)
        g.look=look(d.look)
        if(g.partner)g.partner.look=g.look
        if(this.scene)this.scene.looks[g.seat]=g.look
        this.dirty=true
        break
      }
      case K.flag:{
        const at=xyz(d.at)
        if(!at)return this.broken(g)
        for(const o of this.crew.values())if(o!==g)o.link.send(K.flag,{seat:g.seat,at})
        this.app.flagged?.(g.seat,at)
        break
      }
      case K.emote:{
        const id=d.id
        if(id!==0&&id!==1&&id!==2&&id!==3)return this.broken(g)
        for(const o of this.crew.values())if(o!==g)o.link.send(K.emote,{seat:g.seat,id})
        this.app.emoted?.(g.seat,id)
        break
      }
      case K.away:
        g.away=d.on===true
        this.dirty=true
        break
      case K.bye:
        this.drop(g,'leave')
        break
      case K.design:{
        const {id,blueprint}=d
        if(typeof id!=='number'||!validBlueprint(blueprint)||fnv1a(JSON.stringify(blueprint))!==id)return
        this.share(id,blueprint)
        break
      }
      case K.resync:
        if(this.t-g.keyed>=RESYNC)g.keyDue=true
        break
    }
  }
  private share(id:number,b:Blueprint){
    if(this.designs.has(id))return
    this.designs.set(id,b)
    this.named.set(b,id)
    for(const g of this.crew.values())g.link.send(K.design,{id,blueprint:b})
  }
  // Designs travel once by id; wields name them.
  private intern(b:Blueprint){
    let id=this.named.get(b)
    if(id===undefined){
      id=fnv1a(JSON.stringify(b))
      this.named.set(b,id)
      this.share(id,b)
    }
    return id
  }
  private state(g:Guest,b:Uint8Array){
    if(g.gone)return
    const now=this.now()
    g.heard=now
    g.bytesIn.push([now,b.length])
    while(g.bytesIn[0][0]<now-2000)g.bytesIn.shift()
    try{
      const t=kindOf(b)
      if(t===3){
        const x=readPing(b)
        g.link.fast(writePing(4,x.id,x.sent))
      }
      else if(t===4)g.rtt.sample(now-readPing(b).sent,now)
      else if(t===2)this.input(g,readInput(b),now)
    }catch{this.broken(g)}
  }
  private input(g:Guest,p:InputPacket,now:number){
    g.lastInput=now
    // Acks from an older keyframe epoch name packets the encoder has forgotten.
    if(p.epoch===g.epoch)g.enc.ack(p.ackPkt,p.ackBits,now)
    const first=unwrap(p.first,g.top??p.first),newest=first+p.inputs.length-1,q=g.queue
    g.consumed??=first-1
    const a=g.arrivals
    a.push([now,newest])
    while(a[0][0]<now-2000)a.shift()
    g.T=clamp(1+Math.ceil(this.jitter(g)/16.7),1,4)
    for(let i=0;i<p.inputs.length;i++){
      const n=first+i,x=p.inputs[i]
      if(n<=g.consumed||q.some(y=>y.n===n))continue
      const y:Queued={forward:clamp(x.forward,-1,1),side:clamp(x.side,-1,1),bits:x.bits,yaw:x.yaw,pitch:clamp(x.pitch,-PITCH,PITCH),n,look:p.look}
      let j=q.length
      while(j>0&&q[j-1].n>n)j--
      q.splice(j,0,y)
    }
    // A host that stops ticking (hidden tab, loading) must not grow the queue forever.
    if(q.length>120)q.splice(0,q.length-120)
    if(g.top===undefined||newest>g.top)g.top=newest
    const gn=unwrap(p.grip.n,newest)
    if(!g.grip||gn>=g.grip.n)g.grip={...p.grip,n:gn}
    for(const d of p.deeds){
      g.deedK??=d.k-1
      if(d.k<=g.deedK||d.k>g.deedK+64||g.deeds.has(d.k))continue
      g.deeds.set(d.k,{...d,n:unwrap(d.n,newest),at:now})
    }
  }
  // Inter-arrival spread of input packets against the input clock, p95 over 2 s.
  private jitter(g:Guest){
    const a=g.arrivals,xs:number[]=[]
    for(let i=1;i<a.length;i++)xs.push(Math.abs(a[i][0]-a[i-1][0]-(a[i][1]-a[i-1][1])*MS))
    return p95(xs)
  }

  // Called by Partner.step on every host tick for an online seat (section 4.1).
  private pull(g:Guest){
    const p=g.partner,s=this.scene
    if(!p||!s||g.gone)return
    const pl=p.player,ride=pl.fleet.driver,tumble=pl.tumble
    // Rides, ragdolls and teleports move the seat's view on the host; the guest adopts it.
    if(g.was&&(ride!==g.ride||tumble!==g.tumble||g.was.distanceTo(pl.position)>2))this.bump(g)
    g.ride=ride
    g.tumble=tumble
    g.was??=new Vector3()
    g.was.copy(pl.position)
    const x=this.take(g),c=p.controls
    c.forward=x.forward
    c.side=x.side
    c.jump=!!(x.bits&1)
    c.sprint=!!(x.bits&2)
    c.down=!!(x.bits&4)
    c.brake=!!(x.bits&8)
    c.tip=!!(x.bits&16)
    if(x.look===g.lookEpoch){
      pl.yaw=x.yaw
      pl.pitch=x.pitch
    }
    if(x.bits&32)p.fly()
    if(!x.real)return
    this.deeds(g,p,x.n)
    this.grip(g,p,x.n)
    g.consumed=x.n
  }
  private take(g:Guest):Queued&{real:boolean}{
    const q=g.queue
    if(q.length>g.T+3){
      let edges=0
      for(const d of q.splice(0,q.length-g.T))edges|=d.bits&EDGES
      q[0].bits|=edges
    }
    const x=q.shift()
    if(x){
      g.last=x
      g.starve=0
      return {...x,real:true}
    }
    const l=g.last
    if(l&&++g.starve<=6)return {...l,bits:l.bits&~EDGES,real:false}
    return {forward:0,side:0,bits:0,yaw:0,pitch:0,n:g.consumed??0,look:-1,real:false}
  }
  private deeds(g:Guest,p:Partner,n:number){
    const s=this.scene
    if(!s)return
    const b=s.bay
    for(;;){
      const k=(g.deedK??0)+1,d=g.deeds.get(k)
      if(!d||d.n>n)return
      let o:Order|undefined
      if(d.o.verb==='design'){
        const design=this.designs.get(d.o.id)
        // The design travels on ctl and may trail the deed by a moment.
        if(!design&&this.t-d.at<DESIGN_WAIT&&!s.timeline.active)return
        if(design)o={verb:'design',design}
        else g.link.send(K.note,{text:"That design didn't arrive. Try again."})
      }
      else o=d.o
      g.deeds.delete(k)
      g.deedK=k
      if(!o||!this.spend(g))continue
      if(s.timeline.active&&o.verb!=='end')continue
      if('hint' in o&&o.hint){
        p.player.view(1)
        const hit=hostHint(b,p.player,o.hint,p.hand.reach)
        if(hit)p.hand.lock=hit
      }
      b.deed=k
      try{
        const out=p.act(o)
        if(out.note)g.link.send(K.note,{text:out.note})
      }finally{b.deed=undefined}
    }
  }
  private spend(g:Guest){
    g.tokens=Math.min(DEEDS,g.tokens+(this.t-g.refill)*DEEDS/1000)
    g.refill=this.t
    if(g.tokens<1)return false
    g.tokens--
    return true
  }
  private grip(g:Guest,p:Partner,n:number){
    const x=g.grip,h=p.hand
    if(!x||x.n>n)return
    let hit=false
    if(x.stamp&&h.stamp){
      Object.assign(h.stamp,{yaw:x.stamp.yaw,pitch:x.stamp.pitch,depth:clamp(x.stamp.depth,2,75)})
      hit=true
    }
    if(x.held&&h.held){
      h.depth=clamp(x.held.depth,1.35,48)
      h.targetRotation.fromArray(x.held.rot).normalize()
      hit=true
    }
    if(hit)h.snap=x.snap
  }
  // While the host rewinds no tick runs: inputs are consumed and only `end` deeds act.
  private rewinding(g:Guest){
    const q=g.queue,p=g.partner
    if(!q.length||!p)return
    const n=(q.at(-1) as Queued).n
    q.length=0
    this.deeds(g,p,n)
    g.consumed=n
  }

  private focus(s:World,sam:Sampler){
    const {special,actors}=sam
    special.clear()
    actors.clear()
    const crew:[Explorer,Hand][]=[[s.player,s.hand],...s.timeline.others.map(p=>[p.player,p.hand] as [Explorer,Hand])]
    for(const [pl,h] of crew){
      if(h.held)special.add(h.held.spec.id)
      if(h.pin?.part)special.add(h.pin.part.spec.id)
      if(h.stamp&&h.hover?.piece)special.add(h.hover.piece.spec.id)
      if(pl.fleet.driver)special.add(pl.fleet.driver)
      if(pl.tumble)actors.add(pl.tumble)
    }
  }
  private baseline(b:Bay){
    this.seen=new Map(Array.from(b.pieces,([id,p])=>[id,p.spec]))
    this.lists=b.lists()
    this.waves=new Set(b.chaos.events.map(w=>w.id))
    this.settings={...b.settings}
    this.made.clear()
  }
  // Section 2E: world events of one host frame, against what every guest already has.
  private diff(b:Bay,sam:Sampler,made:Map<number,Q>){
    const ops:Op[]=[],{seen}=this
    for(const id of seen.keys())if(!b.pieces.has(id)){
      seen.delete(id)
      ops.push({o:'drop',id})
    }
    for(const [id,p] of b.pieces){
      const was=seen.get(id),spec=p.spec
      if(was===spec)continue
      const q=sam.q(id)
      if(!q)continue
      seen.set(id,spec)
      if(was&&sameShape(was,spec)){
        ops.push({o:'edit',id,set:changes(was,spec)})
        continue
      }
      ops.push({o:'make',id,spec:round6(spec),q:toJ(q),...this.made.get(id)})
      made.set(id,q)
    }
    this.made.clear()
    const l=b.lists()
    for(const k of ['ties','marks','hits'] as const){
      const d=diffList<unknown>(this.lists[k],l[k])
      if(d)ops.push({o:k,l:d.map(x=>x.length===1?[round6(x[0])]:x) as ListOps})
    }
    this.lists=l
    const events=b.chaos.events,ids=new Set(events.map(w=>w.id))
    const add=events.filter(w=>!this.waves.has(w.id)),drop=[...this.waves].filter(id=>!ids.has(id))
    if(add.length||drop.length)ops.push({o:'waves',add:round6(add),drop})
    this.waves=ids
    const was=this.settings as Record<string,unknown>,now=b.settings as Record<string,unknown>,set:Record<string,unknown>={}
    let any=false
    for(const k of Object.keys(now)){
      const a=was[k],c=now[k]
      if(a===c)continue
      // The day cycle moves night every tick; small steps can wait.
      if(k==='night'&&b.settings.cycle&&typeof a==='number'&&typeof c==='number'&&Math.abs(a-c)<.002)continue
      set[k]=round6(c)
      was[k]=c
      any=true
    }
    if(any)ops.push({o:'set',s:set as Partial<WorldSettings>})
    return ops
  }
  private world(b:Bay,sam:Sampler):Key['world']{
    const bodies:[Spec,QJ][]=[]
    for(const [id,p] of b.pieces){
      const q=sam.q(id)
      if(q)bodies.push([round6(p.spec),toJ(q)])
    }
    const {ties,marks,hits}=b.lists()
    return {seq:b.seq,bodies,ties:round6(ties),marks:round6(marks),hits:round6(hits),waves:round6(b.chaos.capture()),settings:{...b.settings}}
  }
  private key(g:Guest,s:World,sam:Sampler,f:number,t:number,world:Key['world']){
    const b=s.bay
    g.epoch=(g.epoch+1)&255
    const qs:[number,Q][]=[]
    for(const id of b.pieces.keys()){
      const q=sam.q(id)
      if(q)qs.push([id,q])
    }
    g.enc.reset(qs)
    const seats:SeatKey[]=[{seat:0,pilot:s.player.capture(),look:this.app.look}]
    for(const p of s.timeline.others)seats.push({seat:p.seat,pilot:p.player.capture(),look:p.look??DEFAULT})
    g.link.send(K.key,{e:g.epoch,map:s.id,f,t,time:b.time,cut:this.cut,seat:g.seat,world,seats,roster:this.members(),designs:[...this.designs]})
    g.keyDue=false
    g.keyed=this.t
    g.again=[]
  }
  private member(g:Guest):Member{
    return {seat:g.seat,name:g.name,color:COLORS[g.seat],look:g.look,ping:Math.round(g.rtt.rtt),away:g.away}
  }
  private members():Member[]{
    const host:Member={seat:0,name:cleanName(this.app.name)||'Player 1',color:COLORS[0],look:this.app.look,ping:0,away:this.hidden}
    return [host,...[...this.crew.values()].sort((a,b)=>a.seat-b.seat).map(g=>this.member(g))]
  }
  private flags(s:World,g:Guest){
    return (this.app.paused?1:0)|(this.hidden?2:0)|(s.timeline.active?4:0)|(this.app.solo?8:0)|(g.enc.turbo?16:0)|(this.app.slow?32:0)
  }
  private self(g:Guest):Self{
    const pl=g.partner?.player
    const base={input:g.consumed??0,deed:g.deedK??0,depth:g.queue.length,look:g.lookEpoch}
    if(!pl)return {...base,yaw:0,pitch:0,mode:0,at:[0,0,0],vel:[0,0,0],gait:[]}
    const gait=pl.gait() as Record<string,number|boolean>
    const mode=(pl.flying?1:0)|(pl.swimming?2:0)|(pl.grounded?4:0)|(pl.fleet.current?8:0)|(pl.tumbling?16:0)|(pl.cockpit?32:0)
    return {...base,yaw:pl.yaw,pitch:pl.pitch,mode,at:pl.position.toArray(),vel:pl.velocity.toArray(),gait:GAIT_KEYS.map(k=>Number(gait[k]))}
  }
  private seats(s:World):SeatRec[]{
    const crew:[number,Explorer,Hand][]=[[0,s.player,s.hand],...s.timeline.others.map(p=>[p.seat,p.player,p.hand] as [number,Explorer,Hand])]
    return crew.map(([seat,pl,h])=>({seat,pilot:pl.capture(),pose:pose(pl),wield:h.wield(b=>this.intern(b))}))
  }
  // Section 4.4: up to 12 new cues, best first, plus up to 12 repeats; each goes out three times.
  private cues(g:Guest,eye:Vector3):Cue[]{
    const rank=(c:Cue)=>c.e.by===g.seat?3e9:GLOBAL.has(c.e.kind)?2e9:c.e.power/(1+c.e.point.distanceTo(eye)/10)
    const fresh=g.inbox.sort((a,b)=>rank(b)-rank(a)).slice(0,12)
    g.inbox=[]
    const again=g.again.slice(-12)
    g.again=[...again.filter(x=>--x[1]>0),...fresh.map(c=>[c,2] as [Cue,number])]
    return [...fresh,...again.map(x=>x[0])]
  }
  private bolts(b:Bay,eye:Vector3){
    const all=b.chaos.bolts
    if(all.length<=32)return all
    const d=(x:XYZ)=>(x[0]-eye.x)**2+(x[1]-eye.y)**2+(x[2]-eye.z)**2
    return all.slice().sort((a,c)=>d(a.at)-d(c.at)).slice(0,32)
  }
  private cue(e:Effect){
    const s=this.scene
    if(!this.crew.size||!s)return
    this.fresh.push({seq:this.seq++,frame:Math.round(s.bay.time*60)&0xffff,e:{...e,point:e.point.clone(),normal:e.normal.clone()}})
  }
}
