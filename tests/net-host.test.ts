import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { fakeLinks } from './link-fake.ts'
import { freshBay, scene } from './scene.ts'
import { Hand } from '../src/sim/hand.ts'
import { v, vec } from '../src/sim/kit.ts'
import type { Partner } from '../src/sim/partner.ts'
import type { BodyState, SceneState } from '../src/sim/types.ts'
import { K, type Key, type Payload } from '../src/net/ctl.ts'
import { ASLEEP, Encoder, Sampler } from '../src/net/encoder.ts'
import { cleanName, type HostApp, Hosting } from '../src/net/hosting.ts'
import type { Link } from '../src/net/link.ts'
import { type Deed, FINGERPRINT, fromJ, type Head, type Header, type Input, MTU, moved, P, PROTOCOL, type Q, type Rec, readSlice,
  SliceWriter, unquant, writeInput, writePing } from '../src/net/wire.ts'

const TICK=1000/60
const unwrap=(x:number,ref:number)=>ref+(((x-ref)<<16)>>16)
type Slice={h:Header;head?:Head;recs:Rec[];missing:number;size:number}

// What decision C asks of a guest: decode against acked history, ack whole packets only.
class Decoder{
  epoch=1
  slices:Slice[]=[]
  bodies=new Map<number,{q:Q;pkt:number}>()
  private hist=new Map<number,Map<number,Q>>()
  private decoded=new Set<number>()
  private top=-1
  restart(epoch:number,bodies:[number,Q][]){
    this.epoch=epoch
    this.hist.clear()
    this.decoded.clear()
    this.top=-1
    this.bodies=new Map(bodies.map(([id,q])=>[id,{q,pkt:-1}]))
  }
  take(b:Uint8Array){
    const x=readSlice(b,(id,pkt)=>this.hist.get(pkt)?.get(id))
    if(x.h.epoch!==this.epoch)return
    this.slices.push({...x,size:b.length})
    if(x.missing)return
    const full=this.top<0?x.h.pkt:unwrap(x.h.pkt,this.top)
    this.top=Math.max(this.top,full)
    this.decoded.add(full)
    this.hist.set(x.h.pkt,new Map(x.recs.map(r=>[r.id,r.q])))
    if(this.hist.size>40)this.hist.delete(this.hist.keys().next().value as number)
    for(const r of x.recs){
      const was=this.bodies.get(r.id)
      if(!was||was.pkt<full)this.bodies.set(r.id,{q:r.q,pkt:full})
    }
  }
  acks(){
    if(this.top<0)return {ackPkt:0,ackBits:0}
    let bits=0
    for(let i=0;i<32;i++)if(this.decoded.has(this.top-1-i))bits|=1<<i
    return {ackPkt:this.top&0xffff,ackBits:bits>>>0}
  }
}

// A scripted guest over a fake link: it decodes, acks, pongs and sends what a test tells it to.
class Visitor{
  ctl:[K,unknown][]=[]
  seat=-1
  key?:Key
  readonly d=new Decoder()
  n=0
  k=0
  private sent:Deed[]=[]
  constructor(readonly link:Link,name:string){
    link.on={
      open:()=>link.send(K.hello,{v:PROTOCOL,f:FINGERPRINT,name,look:{avatar:'auditor',outfit:2}}),
      ctl:(k,d)=>this.got(k,d),
      state:b=>{
        if(b[0]===3)link.fast(writePing(4,b[1]|b[2]<<8,new DataView(b.buffer,b.byteOffset).getFloat64(3,true)))
        if(b[0]===1)this.d.take(b)
      }
    }
  }
  get slices(){return this.d.slices}
  get heads(){return this.d.slices.flatMap(s=>s.head?[s.head]:[])}
  get self(){return this.heads.at(-1)?.self}
  of<k extends K>(kind:k){return this.ctl.filter(([x])=>x===kind).map(([,d])=>d as Payload[k])}
  private got(k:K,d:unknown){
    this.ctl.push([k,d])
    if(k===K.welcome)this.seat=(d as Payload[K.welcome]).seat
    if(k===K.key){
      this.key=d as Key
      this.d.restart(this.key.e,this.key.world.bodies.map(([s,j])=>[s.id,fromJ(j)]))
    }
    if(k===K.events){
      const e=d as Payload[K.events]
      if(e.e!==this.d.epoch)return
      for(const op of e.ops){
        if(op.o==='make')this.d.bodies.set(op.id,{q:fromJ(op.q),pkt:-1})
        if(op.o==='drop')this.d.bodies.delete(op.id)
      }
    }
  }
  // One input packet with every deed the host has not executed yet, oldest first.
  send(inputs:Partial<Input>[]=[{}],deeds:Deed[]=[]){
    const first=this.n+1,done=this.self?.deed??0
    this.n+=inputs.length
    this.sent=[...this.sent.filter(d=>d.k>done),...deeds].sort((a,b)=>a.k-b.k)
    this.link.fast(writeInput({epoch:this.d.epoch&255,...this.d.acks(),first,look:this.self?.look??0,
      inputs:inputs.map(x=>({forward:0,side:0,bits:0,yaw:0,pitch:0,...x})),grip:{n:this.n,snap:false},deeds:this.sent.slice(0,6)}))
  }
  deed(o:Deed['o'],n=this.n+1):Deed{return {k:++this.k,n,o}}
}

async function hosted(t:TestContext,knobs:Parameters<typeof fakeLinks>[0]={}){
  const s=await scene('bay')
  const base=s.bay.onStep
  s.bay.onStep=()=>{
    base()
    for(const p of s.timeline.others)p.step()
  }
  let now=0
  const links=fakeLinks({now:()=>now,...knobs})
  const notes:string[]=[]
  const app:HostApp&{paused:boolean}={scene:s,behind:0,name:'Host',look:{avatar:'foreman',outfit:-1},notify:x=>notes.push(x),onChange(){},paused:false}
  const h=new Hosting(app,links,()=>now)
  // Ending the session unseats guests, so it must run before the world is freed.
  t.after(()=>{
    h.close()
    s.bay.dispose()
  })
  const guests:Visitor[]=[]
  const flush=async()=>{
    for(let i=0;i<4;i++){
      links.pump()
      await new Promise(r=>setTimeout(r,0))
    }
  }
  // Deflated ctl messages (keyframes) take a few event-loop turns to pack and unpack.
  const until=async(done:()=>boolean)=>{
    for(let i=0;i<400&&!done();i++)await flush()
    assert.ok(done(),'timed out waiting for the link')
  }
  // One host tick and rendered frame. Live guests send one input first, as their own tick would.
  const frame=async(n=1,auto=true)=>{
    for(let i=0;i<n;i++){
      now+=TICK
      if(auto)for(const g of guests)if(g.seat>0)g.send()
      await flush()
      if(!app.paused){
        s.tick()
        s.timeline.record()
      }
      h.sync(now)
      await flush()
    }
  }
  // Frames with no physics, for timeouts measured in seconds.
  const idle=async(ms:number,step=100)=>{
    for(let left=ms;left>0;left-=step){
      now+=step
      h.sync(now)
      await flush()
    }
  }
  const join=async(name='Guest')=>{
    const {code}=await h.invite()
    const {link,reply}=await links.join(code)
    const g=new Visitor(link,name)
    guests.push(g)
    await h.connect(reply)
    await until(()=>g.seat>0||g.ctl.length>0)
    if(g.seat<0)return g
    await frame()
    await until(()=>!!g.key)
    return g
  }
  const seat=(g:Visitor)=>s.timeline.seats[g.seat] as Partner
  return {s,h,app,links,guests,notes,flush,until,frame,idle,join,seat,time:()=>now}
}

// acos near 1 turns float32 noise into 1e-4 rad; the vector part of the difference does not.
function angle(a:{x:number;y:number;z:number;w:number},b:{x:number;y:number;z:number;w:number}){
  const d=new Quaternion(a.x,a.y,a.z,a.w).normalize().invert().multiply(new Quaternion(b.x,b.y,b.z,b.w).normalize())
  return 2*Math.asin(Math.min(1,Math.hypot(d.x,d.y,d.z)))
}
// Record bytes: what a slice holds past its header and, on part 0, its head.
function recordBytes(slices:Slice[]){
  let bytes=0,n=0
  for(const x of slices){
    bytes+=x.size-(x.head?new SliceWriter(x.h,x.head).size:12)
    n+=x.recs.length
  }
  return bytes/n
}

// Encoder unit tests on a flat yard with nothing else moving.
async function yard(t:TestContext){
  const b=await freshBay()
  t.after(()=>b.dispose())
  b.surface.box([400,2,400],[0,-1,0])
  const s=new Sampler(b),e=new Encoder(1),d=new Decoder()
  let now=0
  const head=():Head=>({flags:0,time:b.time,rate:30,cues:[],bolts:[],seats:[],
    self:{input:0,deed:0,depth:0,look:0,yaw:0,pitch:0,mode:0,at:[0,0,0],vel:[0,0,0],gait:[]}})
  // Two ticks then one 30 Hz state frame, decoded and (unless lost) acked at once.
  const send=(o:{lose?:boolean;each?:()=>void}={})=>{
    for(let i=0;i<2;i++){
      o.each?.()
      b.step()
    }
    now+=1000/30
    s.frame()
    const slices=e.frame(s,b,new Vector3(0,1.7,0),new Vector3(0,0,-1),20,now,{epoch:1,pkt:0,frame:Math.round(b.time*60),clock:now,cut:0,part:0,last:false},head())
    const at=d.slices.length
    if(!o.lose){
      for(const x of slices)d.take(x)
      const a=d.acks()
      e.ack(a.ackPkt,a.ackBits,now)
    }
    e.tick(now,20,20)
    return {got:d.slices.slice(at),bytes:slices.reduce((n,x)=>n+x.length,0)}
  }
  const key=()=>{
    s.frame()
    const qs=[...b.pieces.keys()].map(id=>[id,s.q(id) as Q] as [number,Q])
    e.reset(qs)
    d.restart(1,qs)
  }
  return {b,s,e,d,send,key}
}
const records=(got:Slice[])=>got.flatMap(x=>x.recs)

test('cleanName folds, strips and cuts names to 16 code points',()=>{
  assert.equal(cleanName('  Ana\n  Lu‮ '),'Ana Lu')
  assert.equal(cleanName('ｆｕｌｌ'),'full')
  assert.equal(cleanName('😀'.repeat(20)),'😀'.repeat(16))
  assert.equal(cleanName(7),'')
})

test('the encoder keeps quiet for sleeping acked bodies and sends small deltas once acked',async t=>{
  const {b,e,s,d,send,key}=await yard(t)
  const crates=Array.from({length:12},(_,i)=>b.make('crate',vec([(i%6)*2-5,.64,-6-Math.floor(i/6)*2])))
  for(let i=0;i<120;i++)b.step()
  for(const p of crates)p.body.sleep()
  key()
  for(let i=0;i<20;i++)assert.equal(records(send().got).length,0,'sleeping acked bodies were sent')

  // Slow motion: the first records are absolute (a keyframe Q is never a base), then deltas.
  const slow=()=>{
    for(const p of crates){
      p.body.setLinvel({x:.1,y:0,z:0},true)
      p.body.setAngvel({x:0,y:.05,z:0},true)
    }
  }
  const first=send({each:slow})
  assert.equal(records(first.got).length,crates.length)
  assert.equal(e.stats.deltas,0)
  assert.ok(recordBytes(first.got)>=18)
  const later:Slice[]=[]
  for(let i=0;i<30;i++){
    later.push(...send({each:slow}).got)
    assert.equal(e.stats.deltas,e.stats.records)
  }
  const mean=recordBytes(later)
  assert.ok(mean<=9,`mean delta record ${mean} B`)
  assert.equal(later.filter(x=>x.missing).length,0)
  // Stopped and asleep again: once the last pose is acked nothing more goes out.
  for(const p of crates){
    p.body.setLinvel({x:0,y:0,z:0},true)
    p.body.setAngvel({x:0,y:0,z:0},true)
  }
  send()
  for(const p of crates)p.body.sleep()
  send()
  for(let i=0;i<10;i++)assert.equal(records(send().got).length,0)
  for(const p of crates)assert.ok(!moved(d.bodies.get(p.spec.id)?.q as Q,s.q(p.spec.id) as Q))
})

test('the encoder spends its budget on near and fast bodies first and caps shards',async t=>{
  const {b,e,send,key}=await yard(t)
  const group=(z:number,n:number,x0=0)=>Array.from({length:n},(_,i)=>b.make('crate',vec([x0+(i%10)*2-9,.64,z-Math.floor(i/10)*2])))
  const near=group(-6,30),far=group(-100,30),fast=group(-100,30,40)
  key()
  e.rate=256e3
  const budget=256e3/8/30
  const push=()=>{
    for(const p of [...near,...far])p.body.setLinvel({x:0,y:0,z:.3},true)
    for(const p of fast)p.body.setLinvel({x:0,y:0,z:12},true)
  }
  const x=send({each:push})
  assert.ok(x.bytes<=budget+MTU,`${x.bytes} B over a ${budget} B budget`)
  const ids=new Set(records(x.got).map(r=>r.id))
  for(const p of near)assert.ok(ids.has(p.spec.id),'a near body waited')
  assert.ok(fast.some(p=>ids.has(p.spec.id)),'no fast body went out')
  assert.ok(!far.some(p=>ids.has(p.spec.id)),'a slow far body beat a near one')
  // Starved bodies gain priority until they go out.
  const seen=new Set<number>()
  for(let i=0;i<16;i++){
    const y=send({each:push})
    assert.ok(y.bytes<=budget+MTU)
    assert.ok(y.bytes>=budget*.8,`${y.bytes} B used of ${budget}`)
    for(const r of records(y.got))seen.add(r.id)
  }
  for(const p of far)assert.ok(seen.has(p.spec.id),'a far body starved')

  // Shards: at most max(8, a quarter) per frame, and none beyond 60 m until asleep.
  e.rate=6e6
  for(let i=0;i<60;i++)b.make('shard',vec([(i%10)*1.1-5,.5+Math.floor(i/10)*1.1,-8]))
  const distant=b.make('shard',vec([0,.5,-75]))
  key()
  const shard=(id:number)=>b.pieces.get(id)?.spec.item==='shard'
  let shards=0
  for(let i=0;i<10;i++){
    const y=send({each:()=>{
      for(const p of b.pieces.values())if(p.spec.item==='shard')p.body.setLinvel({x:0,y:.6,z:0},true)
      push()
    }})
    const recs=records(y.got),n=recs.filter(r=>shard(r.id)).length
    assert.ok(n<=Math.max(8,.25*recs.length),`${n} shards of ${recs.length}`)
    assert.ok(!recs.some(r=>r.id===distant.spec.id),'a far awake shard went out')
    shards+=n
  }
  assert.ok(shards>=40,`${shards} shards`)
  distant.body.setLinvel({x:0,y:0,z:0},true)
  distant.body.sleep()
  let out=false
  for(let i=0;i<30&&!out;i++)out=records(send().got).some(r=>r.id===distant.spec.id)
  assert.ok(out,'a far shard never went out once asleep')
})

test('lost packets expire, count as loss and resend; AIMD backs off and turbo needs a calm link',async t=>{
  const {b,e,s,d,send,key}=await yard(t)
  const p=b.make('crate',vec([0,.64,-6]))
  for(let i=0;i<60;i++)b.step()
  key()
  p.body.setLinvel({x:2,y:0,z:0},true)
  for(let i=0;i<4;i++)send({lose:true})
  p.body.setLinvel({x:0,y:0,z:0},true)
  p.body.sleep()
  send({lose:true})
  assert.ok(e.stats.flight>0)
  for(let i=0;i<4;i++)send()
  assert.ok(e.stats.loss>0)
  const q=d.bodies.get(p.spec.id)?.q as Q
  assert.ok(!moved(q,s.q(p.spec.id) as Q),'the guest never got the resting pose')
  assert.ok(q.f&ASLEEP)
  assert.ok(Math.abs(q.p[0]/P-p.body.translation().x)<1e-3)

  // AIMD: a clean link grows 24 kbps per 250 ms; trouble cuts 25% at most every 500 ms.
  const a=new Encoder(1)
  a.tick(0,20,20)
  assert.equal(a.rate,1.224e6)
  a.tick(100,20,20)
  assert.equal(a.rate,1.224e6)
  a.tick(250,100,20)
  assert.equal(a.rate,1.224e6*.75)
  a.tick(500,100,20)
  assert.equal(a.rate,1.224e6*.75)
  a.tick(750,100,20)
  assert.equal(a.rate,1.224e6*.75*.75)
  for(let i=0;i<40;i++)a.tick(1000+i*250,100,20)
  assert.equal(a.rate,256e3)
  // Turbo after 2 s of low rtt and low use; 60 Hz halves the state interval.
  assert.equal(a.turbo,false)
  for(let i=0;i<10;i++)a.tick(20000+i*250,20,20)
  assert.equal(a.turbo,true)
  assert.equal(a.interval,1000/60)
})

test('a joining guest gets welcome, a keyframe that restores a mirror within quantization, and a roster',async t=>{
  const {s,h,join,frame,notes}=await hosted(t)
  const g=await join('Ana')
  assert.equal(g.seat,1)
  assert.deepEqual(g.ctl.slice(0,2).map(([k])=>k),[K.welcome,K.key])
  assert.ok(g.of(K.roster).length)
  assert.deepEqual(notes,['Ana joined'])
  const key=g.key as Key
  assert.equal(key.map,'bay')
  assert.equal(key.seat,1)
  assert.deepEqual(key.seats.map(x=>x.seat),[0,1])
  assert.deepEqual(key.seats[1].look,{avatar:'auditor',outfit:2})
  assert.equal(key.world.bodies.length,s.bay.pieces.size)
  assert.deepEqual(h.status.members.map(m=>[m.seat,m.name,m.color]),[[0,'Host','#f5b83d'],[1,'Ana','#4aa3ff']])
  assert.equal(h.status.link,'live')

  const m=await scene('bay',{mirror:(b,p)=>new Hand(b,p)})
  t.after(()=>m.bay.dispose())
  const t3=new Vector3(),r3=new Quaternion()
  const bodies:BodyState[]=key.world.bodies.map(([spec,j])=>{
    const q=fromJ(j)
    unquant(q,t3,r3)
    return {spec,state:[t3.x,t3.y,t3.z,r3.x,r3.y,r3.z,r3.w,0,0,0,0,0,0,q.h/255,q.f&4?1:0,q.f&2?1:0,q.f&1?1:0]}
  })
  const w=key.world
  m.bay.restore({time:key.time,seq:w.seq,bodies,ties:w.ties,marks:w.marks,hits:w.hits,waves:w.waves,settings:w.settings} as SceneState)
  m.bay.settle()
  assert.equal(m.bay.pieces.size,s.bay.pieces.size)
  let worst=0,turn=0
  for(const [id,p] of s.bay.pieces){
    const o=m.bay.pieces.get(id)
    assert.ok(o,`mirror lacks ${id}`)
    assert.equal(o.spec.item,p.spec.item)
    worst=Math.max(worst,v(o.body.translation()).distanceTo(v(p.body.translation())))
    turn=Math.max(turn,angle(o.body.rotation(),p.body.rotation()))
  }
  assert.ok(worst<=Math.sqrt(3)/16384+1e-5,`position error ${worst}`)
  assert.ok(turn<=1e-4,`rotation error ${turn}`)
  await frame(3)
  assert.ok(g.slices.length>0)
  assert.ok(g.slices.every(x=>x.size<=MTU))
  const head=g.heads.at(-1) as Head
  assert.deepEqual(head.seats.map(x=>x.seat),[0,1])
  assert.equal(head.rate,30)
})

test('on the live bay, acks turn records into deltas, sleeping bodies stay quiet, and loss converges',async t=>{
  const {s,h,join,frame,links}=await hosted(t)
  const g=await join()
  const b=s.bay
  await frame(30)
  const fresh=g.slices.length
  await frame(60)
  const later=g.slices.slice(fresh)
  assert.ok(records(later).length>100)
  assert.equal(later.filter(x=>x.missing).length,0)
  // The first frame after a keyframe is all absolute; later frames are mostly deltas.
  const first=recordBytes(g.slices.filter(x=>x.recs.length).slice(0,1)),steady=recordBytes(later)
  assert.ok(steady<first*.75,`steady ${steady} B vs first ${first} B`)
  const asleep=[...b.pieces.values()].filter(p=>!p.body.isFixed()&&p.body.isSleeping()).map(p=>p.spec.id)
  assert.ok(asleep.length>10)
  const at=g.slices.length
  await frame(30)
  const sent=new Set(records(g.slices.slice(at)).map(r=>r.id))
  for(const id of asleep)if(b.pieces.get(id)?.body.isSleeping())assert.ok(!sent.has(id),`sleeping ${id} was resent`)

  // Total loss while crates fly, then a clean link: the guest ends with every resting pose.
  const crates=Array.from({length:6},(_,i)=>b.make('crate',s.player.position.clone().add(vec([i*1.6-4,1.2,-7]))))
  links.knobs.state.loss=1
  for(const p of crates)p.body.setLinvel({x:1,y:3,z:0},true)
  await frame(40)
  assert.ok(h.guests[0].loss>0)
  links.knobs.state.loss=0
  await frame(150)
  const sam=(h as unknown as {sampler:Sampler}).sampler
  let checked=0
  for(const [id,p] of b.pieces){
    if(p.body.isFixed()||!p.body.isSleeping())continue
    const mine=g.d.bodies.get(id)
    assert.ok(mine,`guest lacks ${id}`)
    assert.ok(!moved(mine.q,sam.q(id) as Q),`body ${id} did not converge`)
    checked++
  }
  assert.ok(checked>crates.length)
  for(const p of crates)assert.ok(g.d.bodies.has(p.spec.id))
})
