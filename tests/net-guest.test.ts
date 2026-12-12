import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Quaternion, type Vector3 } from 'three'
import { fakeLinks, type Netem } from './link-fake.ts'
import { freshBay } from './scene.ts'
import type { MapId, World } from '../src/locations.ts'
import type { Bay } from '../src/sim/bay.ts'
import { Explorer, GAIT_KEYS } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, vec } from '../src/sim/kit.ts'
import type { Look, Order, Partner } from '../src/sim/partner.ts'
import { Timeline } from '../src/sim/record.ts'
import { pose } from '../src/sim/replay.ts'
import { type BodyState, type Effect, neutral } from '../src/sim/types.ts'
import { K, type Key, type Member, type Op } from '../src/net/ctl.ts'
import { Echo } from '../src/net/echo.ts'
import type { Link } from '../src/net/link.ts'
import { diffList } from '../src/net/lists.ts'
import { mode, type Predict } from '../src/net/predict.ts'
import { Hosting } from '../src/net/hosting.ts'
import { type GuestApp, Visiting } from '../src/net/visiting.ts'
import { type Cue, type Deed, type Grip, type Head, type Header, type Input, moved, type Q, quant, readInput, readPing, type Rec, same,
  type SeatRec, SliceWriter, toJ, writePing } from '../src/net/wire.ts'

const MS=1000/60
const LOOK:Look={avatar:'foreman',outfit:0}
const LAN:Partial<Netem>={delay:5,jitter:1}

type Flat=World&{tick():void}
// A flat floor and nothing else, so prediction has nothing to disagree about.
async function flat(id:MapId='bay',mirror?:(b:Bay,p:Explorer)=>Hand):Promise<Flat>{
  const bay=await freshBay()
  bay.mirror=!!mirror
  bay.surface.box([240,2,240],[0,-1,0])
  const player=new Explorer(bay,[0,.92,0])
  const hand=mirror?mirror(bay,player):new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const controls=neutral()
  bay.onStep=()=>{
    player.view(1)
    player.step(controls)
    hand.step()
    for(const p of timeline.others)p.step()
  }
  const w:Flat={id,bay,player,hand,timeline,controls,remote:!!mirror,ear:0,looks:[],play(){},stopInput(){},tick:()=>bay.step()}
  bay.emit=e=>{w.play(e);w.onEffect?.(e)}
  return w
}

const qs=({state:s,forks}:BodyState)=>quant({x:s[0],y:s[1],z:s[2]},{x:s[3],y:s[4],z:s[5],w:s[6]},(s[16]?1:0)|(s[15]?2:0)|(s[14]?4:0),s[13],forks?.slice(0,4))
const member=(seat:number):Member=>({seat,name:`P${seat}`,color:'#fff',look:LOOK,ping:0,away:false})

// Just enough of WP3's host to drive a guest: one online seat fed by its input
// stream, frame-stamped events, acked deltas and a 30 Hz state stream.
class Host{
  frame=0
  epoch=0
  cut=0
  flags=0
  live=false
  deny=false
  ran:Deed[]=[]
  cues:Cue[]=[]
  heard:Cue[]=[]
  acks:number[]=[]
  readonly partner:Partner
  readonly poses=new Map<number,Map<number,{p:Vector3;q:Quaternion}>>()
  private pkt=0
  private seq=0
  private queue=new Map<number,Input>()
  private consumed=0
  private last?:Input
  private starve=0
  private deeds=new Map<number,Deed>()
  private done=0
  private grip?:Grip
  private acked=new Map<number,{pkt?:number;q:Q}>()
  private flight=new Map<number,[number,Q][]>()
  private sent=new Map<number,{q:Q;t:number}>()
  private known=new Set<number>()
  private made=new Map<number,{by?:number;act?:number}>()
  private lists
  constructor(readonly w:Flat,readonly link:Link){
    const {bay,timeline}=w
    this.partner=timeline.seat(1,true,true) as Partner
    this.partner.player.teleport(vec([0,.92,0]),0,-.05)
    bay.onMake=p=>this.made.set(p.spec.id,{by:bay.actor,act:bay.deed})
    w.onEffect=e=>{
      const c={seq:++this.seq,frame:this.frame,e}
      this.cues.push(c)
      this.heard.push(c)
    }
    this.partner.pull=()=>this.pull()
    this.lists=bay.lists()
    link.on.state=b=>this.got(b)
    link.on.ctl=k=>{
      if(k!==K.hello)return
      link.send(K.welcome,{seat:1})
      this.rekey('bay')
      this.live=true
    }
  }
  get clock(){return this.frame*MS}
  rekey(map:MapId){
    const {bay,player}=this.w,cap=bay.capture()
    this.epoch++
    this.known=new Set(bay.pieces.keys())
    this.acked=new Map(cap.bodies.map(b=>[b.spec.id,{q:qs(b)}]))
    this.flight.clear()
    this.sent.clear()
    this.lists=bay.lists()
    const k:Key={e:this.epoch,map,f:this.frame,t:this.clock,time:bay.time,cut:this.cut,seat:1,
      world:{seq:cap.seq,bodies:cap.bodies.map(b=>[b.spec,toJ(qs(b))]),ties:cap.ties,marks:cap.marks,hits:cap.hits,waves:cap.waves,settings:cap.settings},
      seats:[{seat:0,pilot:player.capture(),look:LOOK},{seat:1,pilot:this.partner.player.capture(),look:LOOK}],roster:[member(0),member(1)],designs:[]}
    this.link.send(K.key,k)
  }
  step(){
    this.frame++
    this.w.tick()
    if(!this.live)return
    this.events()
    if(this.frame%2)return
    const now=new Map<number,{p:Vector3;q:Quaternion}>()
    for(const [id,p] of this.w.bay.pieces)now.set(id,{p:vec([0,0,0]).copy(p.body.translation()),q:new Quaternion().copy(p.body.rotation())})
    this.poses.set(this.frame,now)
    this.slices()
  }
  private pull(){
    const p=this.partner,c=p.controls,n=this.consumed+1,x=this.queue.get(n)
    let input=x
    if(x){
      this.queue.delete(n)
      this.consumed=n
      this.last=x
      this.starve=0
    }else if(this.last&&++this.starve<=6)input={...this.last,bits:this.last.bits&~49}
    if(!input){
      Object.assign(c,neutral())
      return
    }
    Object.assign(c,{forward:input.forward,side:input.side,jump:!!(input.bits&1),sprint:!!(input.bits&2),down:!!(input.bits&4),brake:!!(input.bits&8),tip:!!(input.bits&16)})
    p.player.yaw=input.yaw
    p.player.pitch=input.pitch
    if(!x)return
    if(x.bits&32)p.fly()
    for(let d=this.deeds.get(this.done+1);d&&d.n<=n;d=this.deeds.get(this.done+1)){
      this.deeds.delete(d.k)
      this.done=d.k
      if(this.deny)continue
      const b=this.w.bay
      b.deed=d.k
      p.act(d.o as Order)
      b.deed=undefined
      this.ran.push(d)
    }
    const g=this.grip,h=p.hand
    if(g&&g.n<=n){
      if(g.stamp&&h.stamp)Object.assign(h.stamp,g.stamp)
      if(g.held&&h.held){
        h.depth=g.held.depth
        h.targetRotation.fromArray(g.held.rot)
      }
      h.snap=g.snap
    }
  }
  private got(b:Uint8Array){
    if(b[0]===3){
      const p=readPing(b)
      this.link.fast(writePing(4,p.id,p.sent))
      return
    }
    if(b[0]!==2)return
    const p=readInput(b)
    if(p.epoch===(this.epoch&255)){
      this.acks.push(p.ackPkt)
      for(let i=-1;i<32;i++){
        if(i>=0&&!(p.ackBits&(1<<i)))continue
        const pkt=(p.ackPkt-1-i)&0xffff,f=this.flight.get(pkt)
        if(!f)continue
        this.flight.delete(pkt)
        for(const [id,q] of f){
          const a=this.acked.get(id)
          if(!a||a.pkt===undefined||((pkt-a.pkt)&0xffff)<0x8000)this.acked.set(id,{pkt,q})
        }
      }
    }
    p.inputs.forEach((x,i)=>{if(p.first+i>this.consumed)this.queue.set(p.first+i,x)})
    for(const d of p.deeds)if(d.k>this.done)this.deeds.set(d.k,d)
    this.grip=p.grip
  }
  private events(){
    const {bay}=this.w,ops:Op[]=[]
    for(const [id,p] of bay.pieces){
      if(this.known.has(id))continue
      this.known.add(id)
      const m=this.made.get(id),q=qs({spec:p.spec,state:[...vec([0,0,0]).copy(p.body.translation()).toArray(),...new Quaternion().copy(p.body.rotation()).toArray(),
        0,0,0,0,0,0,p.health,+p.powered,+p.body.isFixed(),+p.body.isSleeping()]})
      ops.push({o:'make',id,spec:p.spec,q:toJ(q),...(m?.by===undefined?{}:{by:m.by}),...(m?.act===undefined?{}:{act:m.act})})
      this.acked.set(id,{q})
    }
    for(const id of this.known){
      if(bay.pieces.has(id))continue
      this.known.delete(id)
      this.acked.delete(id)
      ops.push({o:'drop',id})
    }
    const l=bay.lists()
    for(const o of ['ties','marks','hits'] as const){
      const d=diffList<unknown>(this.lists[o],l[o])
      if(d)ops.push({o,l:d})
    }
    this.lists=l
    if(ops.length)this.link.send(K.events,{e:this.epoch,f:this.frame,t:this.clock,ops})
  }
  private slices(){
    const {bay,player,hand}=this.w,p=this.partner.player,now=this.clock
    const seat=(i:number,x:Explorer,h:Hand):SeatRec=>({seat:i,pilot:x.capture(),pose:pose(x),wield:h.wield(()=>0)})
    const g=p.gait()
    const head:Head={flags:this.flags,time:bay.time,rate:30,bolts:[],cues:this.cues.splice(0),
      self:{input:this.consumed,deed:this.done,depth:this.queue.size,look:0,yaw:p.yaw,pitch:p.pitch,mode:mode(p),
        at:p.position.toArray(),vel:p.velocity.toArray(),gait:GAIT_KEYS.map(k=>+g[k])},
      seats:[seat(0,player,hand),seat(1,p,this.partner.hand)]}
    const recs:Rec[]=[]
    for(const b of bay.capture().bodies){
      const id=b.spec.id,q=qs(b),a=this.acked.get(id),s=this.sent.get(id)
      if(!this.known.has(id)||a&&!moved(a.q,q)||s&&same(s.q,q)&&now-s.t<100)continue
      recs.push({id,q})
    }
    recs.sort((a,b)=>a.id-b.id)
    const parts:{h:Header;w:SliceWriter;f:[number,Q][]}[]=[]
    const open=()=>{
      const h:Header={epoch:this.epoch,pkt:this.pkt,frame:this.frame,clock:now,cut:this.cut,part:parts.length,last:false}
      this.pkt=(this.pkt+1)&0xffff
      parts.push({h,w:new SliceWriter(h,parts.length?undefined:head),f:[]})
    }
    open()
    for(const r of recs){
      for(;;){
        const x=parts[parts.length-1],a=this.acked.get(r.id),back=a?.pkt===undefined?0:(x.h.pkt-a.pkt)&0xffff
        if(x.w.add(r,a&&back>=1&&back<=31?{back,q:a.q}:undefined)){
          x.f.push([r.id,r.q])
          break
        }
        open()
      }
      this.sent.set(r.id,{q:r.q,t:now})
    }
    parts[parts.length-1].h.last=true
    for(const x of parts){
      this.flight.set(x.h.pkt,x.f)
      this.flight.delete((x.h.pkt-64)&0xffff)
      this.link.fast(x.w.done())
    }
  }
}

async function session(t:TestContext,state:Partial<Netem>=LAN,seed=7){
  let now=0
  const fake=fakeLinks({now:()=>now,state,seed})
  const host=await flat()
  t.after(()=>host.bay.dispose())
  host.player.teleport(vec([40,.92,0]))
  const played:Effect[]=[],builds:MapId[]=[],settles:number[]=[],scenes:Flat[]=[]
  let stepped=0
  const app:GuestApp={name:'Guest',look:LOOK,notify(){},onChange(){},loading(){},
    async build(map,mirror){
      builds.push(map)
      const w=await flat(map,mirror)
      t.after(()=>{try{w.bay.dispose()}catch{}})
      scenes.push(w)
      w.play=e=>{played.push(e)}
      w.bay.step=()=>{stepped++}
      const settle=w.bay.settle.bind(w.bay)
      w.bay.settle=()=>{
        settles.push(now)
        settle()
      }
      return w
    },
    drop(){}}
  const {link,invite}=await fake.host()
  const guest=new Visiting(app,fake,()=>now)
  const h=new Host(host,link)
  const {reply}=await guest.join(invite)
  await link.accept(reply)
  t.after(()=>guest.leave())
  const run=async(frames:number,each?:(i:number)=>void)=>{
    for(let i=0;i<frames;i++){
      now+=MS
      h.step()
      await new Promise(r=>setImmediate(r))
      fake.pump()
      await new Promise(r=>setImmediate(r))
      guest.frame(now,MS/1000)
      each?.(i)
    }
  }
  for(let i=0;i<300&&guest.status.link!=='live';i++)await run(1)
  assert.equal(guest.status.link,'live')
  const scene=()=>guest.scene as Flat
  return {fake,host,h,guest,run,played,builds,settles,scenes,scene,predict:()=>guest.predict as Predict,stepped:()=>stepped,now:()=>now}
}

const drop=(host:Flat,n:number)=>{
  for(let i=0;i<n;i++){
    const p=host.bay.make('crate',vec([-4+i*1.6,2+i*.8,-8-i%2*2]),heading(i*.7,.3*i,.2))
    p.body.setAngvel({x:i%3,y:1,z:-.5*i},true)
  }
}
const angle=(a:Quaternion,b:Quaternion)=>2*Math.acos(Math.min(1,Math.abs(a.dot(b))))

test('the mirror writes interpolated host samples, settles at most once per frame and never steps',async t=>{
  const s=await session(t)
  drop(s.host,6)
  let checked=0,worst=0,turn=0
  // Headers carry whole milliseconds, so the host's samples sit at rounded clocks.
  const clock=(f:number)=>Math.round(f*MS)
  await s.run(150,i=>{
    if(i<40)return
    const r=s.guest.render
    let f=Math.floor(r/MS/2)*2
    if(clock(f)>r)f-=2
    else if(clock(f+2)<=r)f+=2
    const a=s.h.poses.get(f),b=s.h.poses.get(f+2)
    if(!a||!b)return
    const k=(r-clock(f))/(clock(f+2)-clock(f))
    for(const [id,p] of s.scene().bay.pieces){
      const x=a.get(id),y=b.get(id)
      if(!x||!y||!p.body.isDynamic())continue
      const at=x.p.clone().lerp(y.p,k),q=x.q.clone().slerp(y.q,k)
      worst=Math.max(worst,at.distanceTo(p.body.translation()))
      turn=Math.max(turn,angle(q,new Quaternion().copy(p.body.rotation())))
      checked++
    }
  })
  assert.ok(checked>400,`checked ${checked}`)
  assert.ok(worst<=1e-3,`worst ${worst} m`)
  assert.ok(turn<=2e-3,`worst ${turn} rad`)
  assert.equal(s.stepped(),0)
  for(let i=1;i<s.settles.length;i++)assert.ok(s.settles[i]-s.settles[i-1]>=8)
  await s.run(240)
  const m=s.guest.mirror
  assert.ok(m)
  const writes=m.writes
  await s.run(60)
  assert.equal(m.writes,writes,'a resting world is not rewritten')
})

test('under loss and jitter every body converges within 1 mm and 2 mrad a second after motion stops',async t=>{
  const s=await session(t,{delay:40,jitter:30,loss:.05,reorder:.02},11)
  drop(s.host,8)
  for(let i=0;i<40&&[...s.host.bay.pieces.values()].some(p=>p.body.isDynamic()&&!p.body.isSleeping());i++)await s.run(30)
  await s.run(60)
  const {bay}=s.scene()
  let n=0
  for(const [id,h] of s.host.bay.pieces){
    const p=bay.pieces.get(id)
    assert.ok(p,`body ${id}`)
    assert.ok(vec([0,0,0]).copy(p.body.translation()).distanceTo(h.body.translation())<=1e-3,`body ${id} position`)
    assert.ok(angle(new Quaternion().copy(p.body.rotation()),new Quaternion().copy(h.body.rotation()))<=2e-3,`body ${id} rotation`)
    n++
  }
  assert.equal(n,8)
})

test('walking, sprinting and jumping on flat ground never reconcile',async t=>{
  const s=await session(t)
  await s.run(30)
  const p=s.predict(),start=s.scene().player.position.clone(),before=p.stats.reconciles
  const c=s.scene().controls
  await s.run(200,i=>{
    c.forward=i<170?1:0
    c.side=i>110&&i<150?.5:0
    c.sprint=i>=40&&i<100
    c.jump=i>=20&&i<23||i>=70&&i<73||i>=130&&i<132
    s.scene().player.yaw+=i>150?.01:0
  })
  assert.equal(p.stats.reconciles,before)
  assert.ok(s.scene().player.position.distanceTo(start)>15)
  await s.run(30)
  assert.ok(s.scene().player.position.distanceTo(s.h.partner.player.position)<.01)
})

test('walking into a moving cart reconciles and the visual offset settles within 10 ticks',async t=>{
  const s=await session(t)
  await s.run(30)
  const cart=s.host.bay.make('cart',vec([0,.6,-9]))
  cart.body.setLinvel({x:0,y:0,z:4},true)
  const p=s.predict(),c=s.scene().controls,offsets:number[]=[]
  let last=-1,count=p.stats.reconciles
  await s.run(150,i=>{
    c.forward=i<90?1:0
    if(p.stats.reconciles!==count){
      count=p.stats.reconciles
      last=i
    }
    offsets[i]=p.stats.offset
  })
  assert.ok(count>0,'the cart never disagreed with the prediction')
  assert.ok(last+10<150)
  assert.ok(offsets[last+10]<.02,`offset ${offsets[last+10]}`)
})

test('Echo overrides every public mutator of Hand',()=>{
  // Members nothing outside Hand calls, or that only read.
  const internal:Record<string,string>={
    target:'casts from the eye; reads the world only',
    fade:'decays visuals',
    wield:'describes the hand for the wire',
    wear:'display-only hands of other seats',
    teammate:'query',
    personAction:'query',
    restorePart:'private, reached through interact and repair',
    endpoint:'private, reached through primary',
    cast:'private, reached through step',
    glow:'private visual flash'
  }
  for(const k of Object.getOwnPropertyNames(Hand.prototype)){
    const d=Object.getOwnPropertyDescriptor(Hand.prototype,k)
    if(k==='constructor'||typeof d?.value!=='function'||k in internal)continue
    assert.ok(Object.hasOwn(Echo.prototype,k),`Echo does not override ${k}`)
  }
})

test('a predicted grab holds at once, the host cue is deduped, and a denied grab clears after expiry',async t=>{
  const s=await session(t)
  const crate=s.host.bay.make('crate',vec([0,1.4,-4]))
  await s.run(30)
  const g=s.scene(),echo=g.hand as Echo,p=g.player,held=()=>echo.held?.spec.id
  const aim=()=>{
    const to=vec([0,0,0]).copy(g.bay.pieces.get(crate.spec.id)?.body.translation() as Vector3).sub(p.eye)
    p.yaw=Math.atan2(-to.x,-to.z)
    p.pitch=Math.atan2(to.y,Math.hypot(to.x,to.z))
    p.view(1)
  }
  aim()
  s.played.length=0
  echo.primary()
  assert.equal(held(),crate.spec.id)
  assert.deepEqual(s.played.map(e=>[e.kind,e.by]),[['grip',undefined]])
  await s.run(40)
  const grab=s.h.ran.find(d=>d.o.verb==='primary')
  assert.ok(grab)
  assert.equal(s.h.partner.hand.held,crate)
  const cue=s.h.heard.find(c=>c.e.act===grab.k)
  assert.equal(cue?.e.kind,'grip')
  assert.ok(echo.played(grab.k,'grip'))
  assert.ok(!s.played.some(e=>e.by===1&&e.kind==='grip'),'the host grip played twice')
  assert.equal(held(),crate.spec.id)
  assert.ok(!s.played.some(e=>e.by===1&&['foot','land','boost'].includes(e.kind)))

  echo.end()
  await s.run(30)
  assert.equal(held(),undefined)
  s.h.deny=true
  aim()
  echo.primary()
  assert.equal(held(),crate.spec.id,'shown before the host answers')
  await s.run(60)
  assert.equal(held(),undefined,'a denied grab is dropped')
})

test('a predicted placement plays spawn once, keeps a ghost until the make and lands the host piece',async t=>{
  const s=await session(t)
  await s.run(30)
  const g=s.scene(),echo=g.hand as Echo
  g.player.pitch=-.4
  g.player.view(1)
  echo.placing('crate')
  assert.ok(echo.stamp)
  const count=g.bay.pieces.size
  s.played.length=0
  echo.primary()
  assert.equal(echo.ghosts.length,1)
  assert.deepEqual(s.played.map(e=>e.kind),['spawn'])
  await s.run(40)
  const place=s.h.ran.find(d=>d.o.verb==='primary')
  assert.ok(place)
  assert.equal(s.h.heard.find(c=>c.e.act===place.k)?.e.kind,'spawn')
  assert.equal(g.bay.pieces.size,count+1)
  assert.equal(echo.ghosts.length,0)
  assert.deepEqual(s.played.filter(e=>e.kind==='spawn').length,1)
})

test('a keyframe for another map rebuilds the mirror, and slices of the old epoch are neither read nor acked',async t=>{
  const s=await session(t)
  s.host.bay.make('crate',vec([2,.6,-6]))
  await s.run(30)
  const first=s.scene()
  s.h.rekey('district')
  for(let i=0;i<300&&s.guest.scene===first;i++)await s.run(1)
  assert.deepEqual(s.builds,['bay','district'])
  assert.notEqual(s.guest.scene,first)
  assert.equal(s.scene().id,'district')
  await s.run(20)
  const m=s.guest.mirror
  assert.ok(m)
  assert.equal(m.epoch,2)
  const id=[...s.scene().bay.pieces.keys()][0],at=vec([0,0,0]).copy(s.scene().bay.pieces.get(id)?.body.translation()??{x:0,y:0,z:0})
  const h:Header={epoch:1,pkt:999,frame:s.h.frame,clock:s.h.clock,cut:0,part:1,last:true}
  const w=new SliceWriter(h)
  w.add({id,q:quant({x:50,y:50,z:50},{x:0,y:0,z:0,w:1},0,1)})
  s.h.acks.length=0
  s.h.link.fast(w.done())
  await s.run(20)
  assert.ok(vec([0,0,0]).copy(s.scene().bay.pieces.get(id)?.body.translation()??{x:0,y:0,z:0}).distanceTo(at)<1e-3)
  assert.ok(s.h.acks.length>0)
  assert.ok(!s.h.acks.includes(999))
})

test('a real Hosting and Visiting converge, and a guest placement lands on the host',async t=>{
  let now=0
  const fake=fakeLinks({now:()=>now,state:LAN,seed:3})
  const host=await flat()
  host.player.teleport(vec([40,.92,0]))
  const hosting=new Hosting({scene:host,behind:0,name:'Host',look:LOOK,notify(){},onChange(){}},fake,()=>now)
  t.after(()=>{
    hosting.close()
    host.bay.dispose()
  })
  let g:Flat|undefined
  const guest=new Visiting({name:'Guest',look:LOOK,notify(){},onChange(){},loading(){},
    async build(map,mirror){
      g=await flat(map,mirror)
      const w=g
      t.after(()=>{try{w.bay.dispose()}catch{}})
      return w
    }},fake,()=>now)
  t.after(()=>guest.leave())
  const flush=async()=>{
    for(let i=0;i<4;i++){
      fake.pump()
      await new Promise(r=>setTimeout(r,0))
    }
  }
  const run=async(frames:number)=>{
    for(let i=0;i<frames;i++){
      now+=MS
      await flush()
      host.tick()
      host.timeline.record()
      hosting.sync(now)
      await flush()
      guest.frame(now,MS/1000)
    }
  }
  const {code}=await hosting.invite()
  const {reply}=await guest.join(code)
  await hosting.connect(reply)
  for(let i=0;i<300&&guest.status.link!=='live';i++)await run(1)
  assert.equal(guest.status.link,'live')
  await run(30)
  const w=g as Flat,p=guest.predict as Predict,before=p.stats.reconciles
  w.controls.forward=1
  w.controls.sprint=true
  await run(60)
  w.controls.jump=true
  await run(10)
  Object.assign(w.controls,neutral())
  await run(60)
  assert.equal(p.stats.reconciles,before)
  const seat=host.timeline.seats[1] as Partner
  assert.ok(seat.player.position.distanceTo(w.player.position)<1e-3)

  drop(host,4)
  await run(240)
  const mirror=w.bay
  let worst=0
  for(const [id,p] of host.bay.pieces){
    if(!p.body.isDynamic())continue
    const m=mirror.pieces.get(id)
    assert.ok(m,`piece ${id} mirrored`)
    worst=Math.max(worst,vec([0,0,0]).copy(p.body.translation()).distanceTo(m.body.translation()))
  }
  assert.ok(worst<=1e-3,`worst ${worst} m`)

  const echo=w.hand as Echo,count=host.bay.pieces.size
  w.player.pitch=-.4
  w.player.view(1)
  echo.placing('crate')
  echo.primary()
  assert.equal(echo.ghosts.length,1)
  await run(60)
  assert.equal(host.bay.pieces.size,count+1)
  assert.equal(mirror.pieces.size,count+1)
  assert.equal(echo.ghosts.length,0)
})
