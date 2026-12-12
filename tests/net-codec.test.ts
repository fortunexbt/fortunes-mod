import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { MATTERS } from '../src/sim/catalog.ts'
import type { Bolt } from '../src/sim/chaos.ts'
import { GAIT_KEYS } from '../src/sim/explorer.ts'
import { tools, type Wield } from '../src/sim/hand.ts'
import { randomStream } from '../src/sim/kit.ts'
import { VERBS } from '../src/sim/partner.ts'
import { SOUNDS } from '../src/sim/types.ts'
import { Reader, Writer } from '../src/net/bits.ts'
import { fnv1a, K, packCtl, round6, unpackCtl } from '../src/net/ctl.ts'
import { diffList, patchList } from '../src/net/lists.ts'
import { deflate, inflate } from '../src/net/zip.ts'
import { type Cue, FINGERPRINT, fromJ, type Head, type Header, type InputPacket, ITEMS, moved, MTU, P, type Q, quant, readInput, readPing,
  readSlice, type Rec, same, type SeatRec, type Self, SliceWriter, toJ, TOOLS, type, unquant, type WireOrder, writeInput, writePing } from '../src/net/wire.ts'

const TAU=Math.PI*2
type Rand=()=>number
const int=(rand:Rand,n:number)=>Math.floor(rand()*n)
const pick=<T>(rand:Rand,xs:readonly T[])=>xs[int(rand,xs.length)]
const f32=(x:number)=>Math.fround(x)
const xyz=(rand:Rand,s:number):[number,number,number]=>[f32((rand()*2-1)*s),f32((rand()*2-1)*s),f32((rand()*2-1)*s)]
const onGrid=(rand:Rand,s:number,unit:number):[number,number,number]=>[0,0,0].map(()=>Math.round((rand()*2-1)*s*unit)/unit) as [number,number,number]
function randomQuat(rand:Rand){
  // Uniform over rotations.
  const u=rand(),v=rand()*TAU,w=rand()*TAU
  return new Quaternion(Math.sqrt(1-u)*Math.sin(v),Math.sqrt(1-u)*Math.cos(v),Math.sqrt(u)*Math.sin(w),Math.sqrt(u)*Math.cos(w))
}
const angle=(a:Quaternion,b:Quaternion)=>2*Math.acos(Math.min(1,Math.abs(a.dot(b))))
const quatAngle=(a:number[],b:number[])=>angle(new Quaternion().fromArray(a),new Quaternion().fromArray(b))

// Structural equality with a tolerance for numbers; undefined keys count as absent and
// `rot` quaternions compare as rotations, since q and -q are the same.
function near(a:unknown,b:unknown,eps:number,path='$'):void{
  if(typeof a==='number'&&typeof b==='number'){
    // Normals have their own bound, checked on its own.
    const tol=path.includes('.normal.')?1e-4:eps
    assert.ok(Math.abs(a-b)<=tol||a===b,`${path}: ${a} vs ${b}`)
    return
  }
  if(a&&b&&typeof a==='object'&&typeof b==='object'){
    if(path.endsWith('.rot')){
      assert.ok(quatAngle(a as number[],b as number[])<=1e-4,`${path}: ${a} vs ${b}`)
      return
    }
    const keys=(o:object)=>Object.entries(o).filter(([,x])=>x!==undefined).map(([k])=>k).sort()
    assert.deepEqual(keys(a),keys(b),path)
    for(const k of keys(a))near((a as Record<string,unknown>)[k],(b as Record<string,unknown>)[k],eps,`${path}.${k}`)
    return
  }
  assert.equal(a,b,path)
}

test('Writer and Reader agree on edges and refuse to read past the end',()=>{
  const w=new Writer(1),vus=[0,1,127,128,16383,16384,2**31-1,2**32,Number.MAX_SAFE_INTEGER],zzs=[0,-1,1,-64,63,-65,64,-(2**31),2**31-1,-(2**40)]
  for(const n of vus)w.vu(n)
  for(const n of zzs)w.zz(n)
  w.u8(255);w.u16(65535);w.u32(2**32-1);w.i8(-128);w.i8(127);w.i16(-32768);w.i16(32767);w.i24(-8388608);w.i24(8388607);w.i24(-1)
  w.f32(1.5);w.f64(Math.PI);w.bytes(Uint8Array.of(9,8,7))
  const mark=w.mark()
  w.u32(123)
  w.rewind(mark)
  assert.equal(w.size,mark)
  const b=w.done(),r=new Reader(b)
  assert.equal(b[0],0)
  assert.deepEqual(Array.from(b.slice(1,4)),[1,127,128])
  for(const n of vus)assert.equal(r.vu(),n)
  for(const n of zzs)assert.equal(r.zz(),n)
  assert.deepEqual([r.u8(),r.u16(),r.u32(),r.i8(),r.i8(),r.i16(),r.i16(),r.i24(),r.i24(),r.i24(),r.f32(),r.f64()],
    [255,65535,2**32-1,-128,127,-32768,32767,-8388608,8388607,-1,1.5,Math.PI])
  assert.deepEqual(Array.from(r.bytes(3)),[9,8,7])
  assert.equal(r.left,0)
  for(const read of [()=>r.u8(),()=>r.u16(),()=>r.u32(),()=>r.i24(),()=>r.f64(),()=>r.vu(),()=>r.bytes(1)])assert.throws(read,{name:'RangeError',message:'short'})
  assert.throws(()=>new Reader(new Uint8Array(12).fill(0x80)).vu(),RangeError)
  assert.throws(()=>new Reader(Uint8Array.of(0x80,0x80)).vu(),{message:'short'})
  assert.throws(()=>w.vu(-1),RangeError)
  assert.throws(()=>w.vu(1.5),RangeError)
  // A reader on a view sees only the view.
  const view=new Uint8Array([1,2,3,4]).subarray(1,3),rv=new Reader(view)
  assert.equal(rv.u16(),2|3<<8)
  assert.throws(()=>rv.u8(),RangeError)
})

test('Enum tables and the fingerprint',()=>{
  assert.match(FINGERPRINT,/^[0-9a-f]+$/)
  assert.ok(ITEMS.length>100&&ITEMS.length<65536)
  assert.deepEqual(TOOLS,tools.map(t=>t.id))
  assert.ok(SOUNDS.length<255&&MATTERS.length<255&&VERBS.length===20)
  assert.ok(GAIT_KEYS.length<256)
  assert.equal(fnv1a(''),0x811c9dc5)
  assert.equal(fnv1a('a'),0xe40c292c)
  assert.equal(fnv1a('foobar'),0xbf9cf968)
})

test('Quantization bounds from section 3.7 hold over 100000 random poses',()=>{
  const rand=randomStream(31),t=new Vector3(),r=new Quaternion()
  let pos=0,rot=0
  for(let i=0;i<100000;i++){
    // Every fourth pose sits near the f32 escape at ±1023.9 m.
    const s=i%4?400:1023.9+(rand()-.5)*.4
    const at=new Vector3((rand()*2-1)*s,(rand()*2-1)*(i%4?60:1100),(rand()*2-1)*s),q=randomQuat(rand),h=rand()
    const k=quant(at,q,int(rand,8),h)
    unquant(k,t,r)
    pos=Math.max(pos,Math.abs(t.x-at.x),Math.abs(t.y-at.y),Math.abs(t.z-at.z))
    rot=Math.max(rot,angle(r,q))
    assert.ok(Math.abs(k.h/255-h)<=1/510+1e-12)
  }
  assert.ok(pos<=1/16384+1e-9,`position ${pos}`)
  assert.ok(rot<=1e-4,`rotation ${rot}`)
  // And through the wire, both sides of the escape.
  const recs:Rec[]=[]
  for(let i=0;i<200;i++){
    const s=1023.99+(i%2?-1:1)*rand()*.02
    recs.push({id:i,q:quant({x:s*(i%3?1:-1),y:rand()*5,z:-s},randomQuat(rand),1,1)})
  }
  const got=roundTrip(recs,()=>undefined,randomHead(rand))
  assert.equal(got.length,recs.length)
  for(const [i,g] of got.entries())assert.ok(same(g.q,recs[i].q),`record ${i}`)
  assert.ok(recs.some(r=>Math.abs(r.q.p[0])>8388607)&&recs.some(r=>Math.abs(r.q.p[0])<=8388607))

  // Seat velocity, yaw and pitch, and cue normals, through real slices.
  let vel=0,yaw=0,pitch=0,normal=0
  const wrap=(a:number)=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))
  for(let i=0;i<2500;i++){
    const head=randomHead(rand)
    for(const s of head.seats){
      s.pilot.velocity=[0,0,0].map(()=>(rand()*2-1)*127) as [number,number,number]
      s.pilot.yaw=(rand()*2-1)*50
      s.pilot.pitch=(rand()*2-1)*Math.PI/2
    }
    head.cues=Array.from({length:10},(_,j)=>randomCue(rand,j))
    head.bolts=[]
    const out=readSlice(new SliceWriter(header(0),head).done(),()=>undefined).head
    assert.ok(out)
    for(const [j,s] of head.seats.entries()){
      const o=out.seats[j].pilot
      for(let k=0;k<3;k++)vel=Math.max(vel,Math.abs(o.velocity[k]-s.pilot.velocity[k]))
      yaw=Math.max(yaw,wrap(o.yaw-s.pilot.yaw))
      pitch=Math.max(pitch,Math.abs(o.pitch-s.pilot.pitch))
    }
    assert.ok(out.cues.length>2)
    for(const [j,c] of out.cues.entries())normal=Math.max(normal,c.e.normal.angleTo(head.cues[j].e.normal))
  }
  assert.ok(vel<=1/512+1e-12,`velocity ${vel}`)
  assert.ok(yaw<=5e-5,`yaw ${yaw}`)
  assert.ok(pitch<=5e-5+1e-12,`pitch ${pitch}`)
  assert.ok(normal<=.05*Math.PI/180,`normal ${normal}`)
  const clamp=readSlice(new SliceWriter(header(0),{...randomHead(rand),seats:[{...randomSeat(rand,0),pilot:{...randomSeat(rand,0).pilot,velocity:[300,-300,0]}}]}).done(),()=>undefined)
  assert.deepEqual(clamp.head?.seats[0].pilot.velocity,[127,-127,0])
})

test('moved, same and QJ',()=>{
  const a=quant({x:1,y:2,z:3},{x:0,y:0,z:0,w:1},1,1)
  const b=quant({x:1+4/P,y:2,z:3},{x:0,y:0,z:0,w:1},1,1)
  const c=quant({x:1+5/P,y:2,z:3},{x:0,y:0,z:0,w:1},1,1)
  const turn=(rad:number)=>quant({x:1,y:2,z:3},new Quaternion().setFromAxisAngle(new Vector3(0,1,0),rad),1,1)
  assert.ok(same(a,structuredClone(a)))
  assert.ok(!same(a,b))
  assert.ok(!moved(a,b))
  assert.ok(moved(a,c))
  assert.ok(!moved(a,turn(.0008)))
  assert.ok(moved(a,turn(.0012)))
  assert.ok(moved(a,{...a,f:0}))
  assert.ok(moved(a,{...a,h:254}))
  const forks=quant({x:1,y:2,z:3},{x:0,y:0,z:0,w:1},1,1,[1.1,.2,.3,.4,9])
  assert.deepEqual(forks.fk,[f32(1.1),f32(.2),f32(.3),f32(.4)])
  assert.ok(moved(a,forks))
  assert.ok(moved(forks,{...forks,fk:[1,2,3,4]}))
  for(const q of [a,forks])assert.deepEqual(fromJ(JSON.parse(JSON.stringify(toJ(q)))),q)
  for(const bad of [[],[1,2,3],[0,0,0,4,0,0,0,0,0],[0,0,0,0,0,0,0,0,.5],[0,0,0,0,0,0,0,0,0,[1]],'x'])
    assert.throws(()=>fromJ(bad as never),RangeError)
})

const header=(part:number,pkt=500,last=false):Header=>({epoch:3,pkt,frame:9000,clock:123456,cut:2,part,last})
function randomWield(rand:Rand):Wield{
  const w:Wield={tool:int(rand,TOOLS.length),flavor:int(rand,4),tint:int(rand,9),firing:rand()<.5,snap:rand()<.5,
    flash:int(rand,256)/255,kick:int(rand,256),warm:int(rand,256)/255,charge:rand()<.3?-1:int(rand,128)/127}
  if(rand()<.5)w.aim=onGrid(rand,500,P)
  if(rand()<.5)w.held={id:int(rand,1e6),at:onGrid(rand,3,1000)}
  if(rand()<.5)w.pin={id:int(rand,1e6),at:onGrid(rand,3,1000)}
  if(rand()<.5){
    w.stamp={item:pick(rand,ITEMS),design:rand()<.5?0:int(rand,2**32),at:onGrid(rand,500,P),rot:randomQuat(rand).toArray() as [number,number,number,number],
      yaw:int(rand,62000)/1e4-3.1,pitch:int(rand,30000)/1e4-1.5,depth:int(rand,2000)/100}
    if(rand()<.5)w.stamp.tint=int(rand,9)
  }
  if(rand()<.5){
    w.beam={to:onGrid(rand,500,P),kind:int(rand,TOOLS.length),age:int(rand,30)}
    if(rand()<.5)w.beam.from=onGrid(rand,500,P)
  }
  return w
}
function randomSeat(rand:Rand,seat:number):SeatRec{
  const pilot:SeatRec['pilot']={location:xyz(rand,500),velocity:onGrid(rand,100,256),flying:rand()<.5,yaw:(int(rand,65536)-32768)*TAU/65536,
    pitch:int(rand,30000)/1e4-1.5,ride:rand()<.3?1+int(rand,1e5):0,cockpit:rand()<.2}
  if(rand()<.2)pilot.tumble=1+int(rand,1e5)
  const pose:SeatRec['pose']={grounded:rand()<.5,swimming:rand()<.2,stride:f32(rand()*9),lean:f32(rand()-.5),verticalOffset:f32(rand()),bob:f32(rand()),landing:f32(rand())}
  if(rand()<.4)pose.drive={speed:f32(rand()*30),steer:f32(rand()),spin:f32(rand()),slipping:f32(rand()),travel:f32(rand()*99),ground:f32(rand()),rpm:f32(rand()),
    throttle:f32(rand()),elevator:f32(rand()),boosting:rand()<.5,reverse:rand()<.5,
    wheels:Array.from({length:int(rand,7)},()=>({spin:f32(rand()*9),turn:f32(rand()),center:f32(rand())}))}
  return {seat,pilot,pose,wield:randomWield(rand)}
}
function randomCue(rand:Rand,seq:number):Cue{
  const n=new Vector3(rand()*2-1,rand()*2-1,rand()*2-1).normalize()
  const e:Cue['e']={kind:pick(rand,SOUNDS),point:new Vector3(...onGrid(rand,500,P)),normal:n,power:int(rand,256)/32,material:pick(rand,MATTERS)}
  if(rand()<.3)e.tint=int(rand,0xffffff)
  if(rand()<.3)e.item=pick(rand,ITEMS)
  if(rand()<.3)e.id=int(rand,1e6)
  if(rand()<.3)e.by=int(rand,4)
  if(rand()<.3)e.act=int(rand,1e5)
  if(rand()<.3)e.ear=int(rand,4)
  return {seq:seq+int(rand,1e6),frame:int(rand,65536),e}
}
const randomBolt=(rand:Rand,i:number):Bolt=>({id:i+int(rand,1e5),flavor:int(rand,4),at:xyz(rand,500),velocity:xyz(rand,90),born:f32(rand()*1000)})
function randomHead(rand:Rand):Head{
  const self:Self={input:int(rand,65536),deed:int(rand,65536),depth:int(rand,9),look:int(rand,256),yaw:(int(rand,65536)-32768)*TAU/65536,
    pitch:int(rand,30000)/1e4-1.5,mode:int(rand,64),at:xyz(rand,500),vel:xyz(rand,50),gait:GAIT_KEYS.map(()=>f32(rand()*4))}
  if(rand()<.5)self.jolt=onGrid(rand,3,100)
  return {flags:int(rand,64),time:rand()*1e4,rate:rand()<.5?30:60,self,seats:Array.from({length:1+int(rand,4)},(_,i)=>randomSeat(rand,i)),
    cues:Array.from({length:int(rand,30)},(_,i)=>randomCue(rand,i)),bolts:Array.from({length:int(rand,40)},(_,i)=>randomBolt(rand,i))}
}

// Splits records over as many slices as it takes, decodes them all and checks the MTU.
function roundTrip(recs:Rec[],base:(r:Rec)=>{back:number;q:Q}|undefined,head:Head,read?:(id:number,pkt:number)=>Q|undefined){
  const slices:Uint8Array[]=[]
  let part=0,i=0
  while(i<recs.length||!slices.length){
    const h=header(part,500+part),s=new SliceWriter(h,part?undefined:head)
    while(i<recs.length&&s.add(recs[i],base(recs[i])))i++
    h.last=i===recs.length
    const b=s.done()
    assert.equal(readSlice(b,read??(()=>undefined)).h.last,h.last)
    assert.ok(b.length<=MTU,`slice ${b.length} B`)
    slices.push(b)
    part++
  }
  const out:Rec[]=[]
  for(const b of slices){
    const got=readSlice(b,read??(()=>undefined))
    assert.equal(got.missing,0)
    out.push(...got.recs)
  }
  return out
}

test('Random slices round-trip, delta and absolute, and stay within the MTU',()=>{
  const rand=randomStream(5)
  for(let round=0;round<300;round++){
    const head=randomHead(rand),recs:Rec[]=[],bases=new Map<number,{back:number;q:Q}>()
    let id=int(rand,5)
    for(let n=int(rand,400);n>0;n--){
      id+=1+int(rand,rand()<.9?3:5000)
      const at=new Vector3((rand()*2-1)*300,rand()*40,(rand()*2-1)*300),q=randomQuat(rand)
      const health=rand()<.8?1:rand(),forks=rand()<.1?[rand(),rand(),rand(),rand(),rand()]:undefined
      const now=quant(at,q,int(rand,8),health,forks)
      if(rand()<.6){
        // Baseline: the same body a little earlier.
        const back=1+int(rand,31)
        const was=quant(at.clone().addScaledVector(new Vector3(rand()-.5,rand()-.5,rand()-.5),rand()*2),
          q.clone().multiply(randomQuat(rand).slerp(new Quaternion(),.98)),rand()<.9?now.f:int(rand,8),rand()<.9?health:rand(),forks&&rand()<.5?forks:forks?.map(x=>x+1))
        bases.set(id,{back,q:was})
      }
      recs.push(rand()<.05?{id,q:now,cut:true}:{id,q:now})
    }
    const writer=new SliceWriter(header(0),head),first=writer.done()
    const out=readSlice(first,()=>undefined)
    assert.ok(out.head)
    near(out.head,{...head,cues:head.cues.slice(0,writer.cues),bolts:head.bolts.slice(0,writer.bolts)},1e-9)
    assert.ok(first.length<=MTU)
    const got=roundTrip(recs,r=>bases.get(r.id),head,id=>bases.get(id)?.q)
    assert.equal(got.length,recs.length)
    for(const [i,g] of got.entries()){
      assert.equal(g.id,recs[i].id)
      assert.equal(!!g.cut,!!recs[i].cut)
      assert.ok(same(g.q,recs[i].q),`record ${i}: ${JSON.stringify(g.q)} vs ${JSON.stringify(recs[i].q)}`)
    }
  }
})

test('Delta records are small and slices refuse out-of-order ids',()=>{
  const rand=randomStream(8),q0=quant({x:10,y:1,z:5},new Quaternion(),1,1),q1=quant({x:10.01,y:1,z:5.002},new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.01),1,1)
  const s=new SliceWriter(header(1))
  const at=s.size
  assert.ok(s.add({id:7,q:q1},{back:1,q:q0}))
  assert.ok(s.size-at<=12,`delta ${s.size-at} B`)
  const abs=s.size
  assert.ok(s.add({id:9,q:q1}))
  assert.ok(s.size-abs<=19,`absolute ${s.size-abs} B`)
  assert.throws(()=>s.add({id:9,q:q1}),RangeError)
  // Unusable baselines fall back to absolute records.
  for(const base of [{back:0,q:q0},{back:32,q:q0},{back:1,q:{...q0,k:(q0.k+1)%4}},{back:1,q:{...q0,fk:[1,2,3,4]}}]){
    const w=new SliceWriter(header(1))
    w.add({id:1,q:q1},base)
    const r=readSlice(w.done(),()=>{throw new Error('no baseline wanted')})
    assert.ok(same(r.recs[0].q,q1))
  }
  // A full slice says no and leaves the slice intact.
  const full=new SliceWriter(header(1))
  let id=1
  while(full.add({id,q:quant({x:rand()*900,y:0,z:0},randomQuat(rand),0,.5)}))id++
  const b=full.done()
  assert.ok(b.length<=MTU&&b.length>MTU-25)
  assert.equal(readSlice(b,()=>undefined).recs.length,id-1)
})

test('A missing baseline sets missing and the rest still parses',()=>{
  const qs=[0,1,2,3,4,5].map(i=>quant({x:i,y:i,z:i},new Quaternion(),0,1)),base=quant({x:2.9,y:3,z:3},new Quaternion(),0,1)
  const s=new SliceWriter(header(0,1000),randomHead(randomStream(2)))
  for(const [i,q] of qs.entries())s.add({id:i*3,q},i===1||i===3||i===4?{back:2,q:i===3?{...base,f:1}:base}:undefined)
  const r=readSlice(s.done(),(id,pkt)=>{
    assert.equal(pkt,998)
    return id===3?undefined:id===12?base:{...base,f:1}
  })
  assert.equal(r.missing,1)
  assert.deepEqual(r.recs.map(x=>x.id),[0,6,9,12,15])
  for(const x of r.recs)assert.ok(same(x.q,qs[x.id/3]))
  assert.equal(r.h.pkt,1000)
  assert.deepEqual(r.h,header(0,1000))
})

function randomOrder(rand:Rand,verb:WireOrder['verb']):WireOrder{
  const hint=()=>({id:int(rand,1e6),at:onGrid(rand,30,1000),d:int(rand,65536)/100})
  switch(verb){
    case 'primary':{
      const o:Extract<WireOrder,{verb:'primary'}>={verb}
      if(rand()<.5)o.alt=true
      if(rand()<.5)o.repeat=true
      if(rand()<.5)o.hint=hint()
      if(rand()<.5)o.place={at:xyz(rand,500),rot:randomQuat(rand).toArray() as [number,number,number,number]}
      return o
    }
    case 'use':case 'copy':case 'repair':return rand()<.5?{verb,hint:hint()}:{verb}
    case 'tool':case 'emitter':case 'tint':return {verb,n:int(rand,10)}
    case 'snap':case 'cockpit':return {verb,on:rand()<.5}
    case 'spawn':return rand()<.5?{verb,item:pick(rand,ITEMS),tint:int(rand,9)}:{verb,item:pick(rand,ITEMS)}
    case 'design':return {verb,id:int(rand,2**32)}
    case 'burst':return {verb,pull:rand()<.5}
    default:return {verb}
  }
}
function randomInput(rand:Rand):InputPacket{
  const p:InputPacket={epoch:int(rand,256),ackPkt:int(rand,65536),ackBits:int(rand,2**32),first:int(rand,65536),
    inputs:Array.from({length:1+int(rand,8)},()=>({forward:(int(rand,255)-127)/127,side:(int(rand,255)-127)/127,bits:int(rand,64),
      yaw:(int(rand,65536)-32768)*TAU/65536,pitch:int(rand,30000)/1e4-1.5})),
    look:int(rand,256),grip:{n:int(rand,65536),snap:rand()<.5},
    deeds:Array.from({length:int(rand,7)},(_,i)=>({k:i+int(rand,1e7),n:int(rand,65536),o:randomOrder(rand,pick(rand,VERBS))}))}
  if(rand()<.5)p.grip.stamp={yaw:int(rand,62000)/1e4-3.1,pitch:int(rand,30000)/1e4-1.5,depth:int(rand,65536)/100}
  if(rand()<.5)p.grip.held={depth:int(rand,65536)/100,rot:randomQuat(rand).toArray() as [number,number,number,number]}
  return p
}

test('Input packets and every verb round-trip',()=>{
  const rand=randomStream(13)
  for(let i=0;i<5000;i++){
    const p=randomInput(rand),b=writeInput(p)
    assert.equal(type(b),2)
    near(readInput(b),p,1e-9)
  }
  for(const verb of VERBS)for(let i=0;i<50;i++){
    const o=randomOrder(rand,verb),p=randomInput(rand)
    p.deeds=[{k:i,n:i,o}]
    near(readInput(writeInput(p)).deeds[0].o,o,1e-9)
  }
  const one=randomInput(rand)
  assert.throws(()=>writeInput({...one,inputs:[]}),RangeError)
  assert.throws(()=>writeInput({...one,deeds:Array(7).fill({k:0,n:0,o:{verb:'end'}})}),RangeError)
  assert.throws(()=>writeInput({...one,deeds:[{k:0,n:0,o:{verb:'nope'} as never}]}),RangeError)
  // Controls clamp, yaw wraps.
  const wild=readInput(writeInput({...one,inputs:[{forward:3,side:-3,bits:0,yaw:TAU+1,pitch:9}]})).inputs[0]
  assert.deepEqual([wild.forward,wild.side],[1,-1])
  assert.ok(Math.abs(wild.yaw-1)<1e-4)
  assert.equal(wild.pitch,3.2767)
})

test('Pings round-trip and types are checked',()=>{
  for(const t of [3,4] as const){
    const b=writePing(t,65537,1234.5678)
    assert.equal(b.length,11)
    assert.equal(type(b),t)
    assert.deepEqual(readPing(b),{t,id:1,sent:1234.5678})
  }
  assert.throws(()=>readPing(Uint8Array.of(1,0,0)),RangeError)
  assert.throws(()=>readPing(writePing(3,1,1).subarray(0,10)),RangeError)
  for(const b of [new Uint8Array(0),Uint8Array.of(0),Uint8Array.of(5)])assert.throws(()=>type(b),RangeError)
  assert.equal(type(new SliceWriter(header(1)).done()),1)
})

test('Truncated and corrupt packets throw RangeError and never hang',()=>{
  const rand=randomStream(17)
  const tries=(b:Uint8Array,read:(b:Uint8Array)=>unknown)=>{
    for(let n=0;n<b.length;n++){
      try{read(b.subarray(0,n))}
      catch(e){assert.ok(e instanceof RangeError,String(e))}
    }
    for(let i=0;i<40;i++){
      const c=b.slice()
      for(let j=1+int(rand,4);j>0;j--)c[int(rand,c.length)]=int(rand,256)
      try{read(c)}
      catch(e){assert.ok(e instanceof RangeError,String(e))}
    }
  }
  for(let i=0;i<60;i++){
    const s=new SliceWriter(header(i%2),i%2?undefined:randomHead(rand))
    for(let id=1;id<40;id++)s.add({id,q:quant({x:rand()*1200,y:0,z:0},randomQuat(rand),3,rand(),rand()<.2?[1,2,3,4]:undefined)},rand()<.5?{back:1+int(rand,31),q:quant({x:0,y:0,z:0},new Quaternion(),0,1)}:undefined)
    tries(s.done(),b=>readSlice(b,()=>quant({x:0,y:0,z:0},new Quaternion(),0,1)))
    tries(writeInput(randomInput(rand)),readInput)
    tries(writePing(3,i,i),readPing)
  }
  // Whole packets of noise.
  for(let i=0;i<3000;i++){
    const b=Uint8Array.from({length:int(rand,1200)},()=>int(rand,256))
    for(const read of [(b:Uint8Array)=>readSlice(b,()=>undefined),readInput,readPing,type]){
      try{read(b)}
      catch(e){assert.ok(e instanceof RangeError,String(e))}
    }
  }
})

test('patchList(prev,diffList(prev,next)) rebuilds next and keeps identity',()=>{
  const rand=randomStream(23)
  let made=0
  const item=()=>({n:made++})
  for(let i=0;i<10000;i++){
    const prev=Array.from({length:int(rand,30)},item),next=prev.slice()
    for(let k=int(rand,6);k>0;k--){
      const at=int(rand,next.length+1)
      switch(int(rand,6)){
        case 0:next.splice(at,0,item());break
        case 1:next.splice(at,1+int(rand,3));break
        case 2:next.push(item());break
        case 3:next.splice(0,int(rand,4));break
        case 4:{const [x]=next.splice(at,1);if(x)next.splice(int(rand,next.length+1),0,x);break}
        default:if(at<next.length)next[at]=item()
      }
    }
    const ops=diffList(prev,next)
    assert.ok(ops)
    for(const wire of [ops,JSON.parse(JSON.stringify(ops))]){
      const out=patchList(prev,wire)
      assert.deepEqual(out,next)
      for(const [j,x] of out.entries())if(prev.includes(next[j]))assert.equal(x,next[j])
    }
  }
  const list=[{n:1}]
  assert.equal(diffList(list,list),undefined)
  assert.deepEqual(diffList([{n:1}],[]),[])
  const kept=[{a:1},{a:2},{a:3},{a:4}],appended=[...kept,{a:5}]
  assert.deepEqual(diffList(kept,appended),[[0,4],[{a:5}]])
  for(const bad of [[[0,5]],[[-1,1]],[[0,0]],[[1.5,1]],[[0,1,2]],[[]],[3],'x'])assert.throws(()=>patchList(kept,bad as never),RangeError)
  assert.throws(()=>patchList(kept,Array(300000).fill([0,4])),RangeError)
})

test('packCtl and unpackCtl round-trip with and without zip, and caps throw',async()=>{
  const small={why:'leave'} as const,big={e:1,f:2,t:3,ops:Array.from({length:200},(_,id)=>({o:'drop' as const,id}))}
  const a=await packCtl(K.bye,small),b=await packCtl(K.events,big)
  assert.deepEqual([a[0],a[1]],[K.bye,0])
  assert.deepEqual([b[0],b[1]],[K.events,1])
  assert.ok(b.length<JSON.stringify(big).length)
  assert.deepEqual(await unpackCtl(a,1024),{kind:K.bye,data:small})
  assert.deepEqual(await unpackCtl(b,1<<20),{kind:K.events,data:big})
  await assert.rejects(unpackCtl(b,1000),{name:'RangeError',message:'cap'})
  await assert.rejects(unpackCtl(a,4),{name:'RangeError',message:'cap'})
  for(const bad of [Uint8Array.of(1),Uint8Array.of(0,0,0x7b,0x7d),Uint8Array.of(99,0,0x7b,0x7d),Uint8Array.of(1,2,0x7b,0x7d),Uint8Array.of(1,0,0x7b),Uint8Array.of(1,1,1,2,3),Uint8Array.of(1,0,0xff,0xfe)])
    await assert.rejects(unpackCtl(bad,1024))
  await assert.rejects(unpackCtl(b.subarray(0,b.length>>1),1<<20))
  // A zip bomb stops at the cap.
  const bomb=await deflate(new Uint8Array(8<<20))
  assert.ok(bomb.length<20000)
  await assert.rejects(inflate(bomb,1<<20),{name:'RangeError',message:'cap'})
  assert.equal((await inflate(bomb,8<<20)).length,8<<20)
})

test('round6 keeps integers and 6 significant digits, and shard triangles to 1e-4',()=>{
  const spec={id:12345678,born:1234.56789,size:[.123456789,2,3.000001],mass:1e-7*1.23456789,triangles:[1.23456789,-.00004,7],name:'x',dents:[{depth:.1234567}],tint:undefined}
  const r=round6(spec)
  assert.deepEqual(r,{id:12345678,born:1234.57,size:[.123457,2,3],mass:1.23457e-7,triangles:[1.2346,-0,7],name:'x',dents:[{depth:.123457}],tint:undefined})
  assert.equal(spec.born,1234.56789)
  assert.equal(round6(NaN),NaN)
  assert.equal(round6(null),null)
})
