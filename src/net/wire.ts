import { Quaternion, Vector3 } from 'three'
import { type Item, MATTERS, type Matter, parts } from '../sim/catalog'
import type { Bolt } from '../sim/chaos'
import { GAIT_KEYS, type PilotState } from '../sim/explorer'
import { tools, type Wield } from '../sim/hand'
import type { XYZW } from '../sim/kit'
import { type Hint, type Order, VERBS } from '../sim/partner'
import { people } from '../sim/people'
import type { Drive, Pose } from '../sim/replay'
import { type Effect, SOUNDS } from '../sim/types'
import type { XYZ } from '../world-contract'
import { Reader, Writer } from './bits'
import { fnv1a, type QJ } from './ctl'

type V3=[number,number,number]

export const PROTOCOL=1,MTU=1150,P=8192
export const ITEMS=Object.keys(parts) as readonly Item[]
export const TOOLS:readonly string[]=tools.map(t=>t.id)
export const PERSONS=people
export const FINGERPRINT=fnv1a(JSON.stringify([PROTOCOL,ITEMS,SOUNDS,MATTERS,PERSONS,TOOLS,GAIT_KEYS,VERBS])).toString(16)

const I24=8388607,S=32767*Math.SQRT2,TAU=Math.PI*2
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const bad=(why:string)=>new RangeError(why)
const lookup=<T>(xs:readonly T[])=>new Map(xs.map((x,i)=>[x,i]))
const itemAt=lookup(ITEMS),soundAt=lookup(SOUNDS),matterAt=lookup(MATTERS),verbAt=lookup(VERBS)
function index<T>(m:Map<T,number>,x:T){
  const i=m.get(x)
  if(i===undefined)throw bad('enum')
  return i
}
function entry<T>(xs:readonly T[],i:number){
  if(i>=xs.length)throw bad('enum')
  return xs[i]
}

// Quantized body: position in P units, smallest-three rotation, u8 flags and health.
export type Q={p:V3;k:number;r:V3;f:number;h:number;fk?:number[]}

const escaped=(p:V3)=>Math.abs(p[0])>I24||Math.abs(p[1])>I24||Math.abs(p[2])>I24
function three(r:{x:number;y:number;z:number;w:number}):[number,V3]{
  const n=Math.hypot(r.x,r.y,r.z,r.w)||1,c=[r.x/n,r.y/n,r.z/n,r.w/n]
  let k=0
  for(let i=1;i<4;i++)if(Math.abs(c[i])>Math.abs(c[k]))k=i
  // q and -q are one rotation; a positive largest component makes the dropped one implicit.
  const s=c[k]<0?-S:S,o=c.filter((_,i)=>i!==k).map(x=>clamp(Math.round(x*s),-32767,32767))
  return [k,o as V3]
}
function unthree(k:number,o:readonly number[]):XYZW{
  const c:XYZW=[0,0,0,0]
  let j=0,sum=0
  for(let i=0;i<4;i++)if(i!==k){const x=o[j++]/S;c[i]=x;sum+=x*x}
  c[k]=Math.sqrt(Math.max(0,1-sum))
  const n=Math.hypot(...c)
  return c.map(x=>x/n) as XYZW
}

export function quant(t:{x:number;y:number;z:number},r:{x:number;y:number;z:number;w:number},f:number,h:number,fk?:number[]):Q{
  let p:V3=[Math.round(t.x*P),Math.round(t.y*P),Math.round(t.z*P)]
  // Past the i24 range positions travel as f32, so the Q keeps only what f32 can carry.
  if(escaped(p))p=p.map(x=>Math.round(Math.fround(x/P)*P)) as V3
  const [k,o]=three(r)
  const q:Q={p,k,r:o,f:f&255,h:clamp(Math.round(h*255),0,255)||0}
  if(fk)q.fk=fk.slice(0,4).map(Math.fround)
  return q
}
export function unquant(q:Q,t:Vector3,r:Quaternion){
  t.set(q.p[0]/P,q.p[1]/P,q.p[2]/P)
  r.fromArray(unthree(q.k,q.r))
}
const sameFk=(a?:number[],b?:number[])=>a===b||!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i])
const qa=new Quaternion(),qb=new Quaternion()
export function moved(a:Q,b:Q){
  if(a.f!==b.f||a.h!==b.h||!sameFk(a.fk,b.fk))return true
  for(let i=0;i<3;i++)if(Math.abs(a.p[i]-b.p[i])>4)return true
  if(a.k===b.k&&a.r[0]===b.r[0]&&a.r[1]===b.r[1]&&a.r[2]===b.r[2])return false
  qa.fromArray(unthree(a.k,a.r))
  qb.fromArray(unthree(b.k,b.r))
  return 2*Math.acos(Math.min(1,Math.abs(qa.dot(qb))))>1e-3
}
export function same(a:Q,b:Q){
  return a.k===b.k&&a.f===b.f&&a.h===b.h&&a.p[0]===b.p[0]&&a.p[1]===b.p[1]&&a.p[2]===b.p[2]
    &&a.r[0]===b.r[0]&&a.r[1]===b.r[1]&&a.r[2]===b.r[2]&&sameFk(a.fk,b.fk)
}
export function toJ(q:Q):QJ{
  const j:QJ=[q.p[0],q.p[1],q.p[2],q.k,q.r[0],q.r[1],q.r[2],q.f,q.h]
  if(q.fk)j.push(q.fk.slice())
  return j
}
export function fromJ(j:QJ):Q{
  if(!Array.isArray(j)||j.length<9||j.length>10)throw bad('qj')
  for(let i=0;i<9;i++)if(!Number.isInteger(j[i]))throw bad('qj')
  const [p0,p1,p2,k,r0,r1,r2,f,h,fk]=j
  if(k<0||k>3)throw bad('qj')
  const q:Q={p:[p0,p1,p2],k,r:[r0,r1,r2],f,h}
  if(fk!==undefined){
    if(!Array.isArray(fk)||fk.length!==4||!fk.every(Number.isFinite))throw bad('qj')
    q.fk=fk.slice()
  }
  return q
}

// Scalars on the wire.
const yaw16=(a:number)=>Math.round(a/TAU*65536)&0xffff
const unyaw=(u:number)=>(u<<16>>16)*TAU/65536
const wrap=(a:number)=>a-TAU*Math.round(a/TAU)
const e4=(a:number)=>clamp(Math.round(a*1e4),-32768,32767)
const mm=(x:number)=>clamp(Math.round(x*1000),-32768,32767)
const cm=(x:number)=>clamp(Math.round(x*100),0,65535)
const byte=(x:number)=>clamp(Math.round(x*255),0,255)
// Swatch index plus one, so 0 is no tint.
const tintOut=(t?:number)=>t===undefined?0:clamp(t+1,1,255)
const tintIn=(i:number)=>i?i-1:undefined
function point(w:Writer,x:readonly number[]){for(let i=0;i<3;i++)w.i24(clamp(Math.round(x[i]*P),-I24,I24))}
const unpoint=(r:Reader):XYZ=>[r.i24()/P,r.i24()/P,r.i24()/P]
function f32s(w:Writer,x:readonly number[]){for(const n of x)w.f32(n)}
const unf32=(r:Reader):XYZ=>[r.f32(),r.f32(),r.f32()]
function mms(w:Writer,x:readonly number[]){for(let i=0;i<3;i++)w.i16(mm(x[i]))}
const unmm=(r:Reader):XYZ=>[r.i16()/1000,r.i16()/1000,r.i16()/1000]
function rot(w:Writer,q:XYZW){
  const [k,o]=three({x:q[0],y:q[1],z:q[2],w:q[3]})
  w.u8(k)
  for(const x of o)w.i16(x)
}
function unrot(r:Reader){
  const k=r.u8()
  if(k>3)throw bad('rot')
  return unthree(k,[r.i16(),r.i16(),r.i16()])
}
// Octahedral unit normal.
function oct(w:Writer,n:{x:number;y:number;z:number}){
  const l=Math.abs(n.x)+Math.abs(n.y)+Math.abs(n.z)||1
  let x=n.x/l,y=n.y/l
  if(n.z<0)[x,y]=[(1-Math.abs(y))*(x>=0?1:-1),(1-Math.abs(x))*(y>=0?1:-1)]
  w.u16(Math.round((x*.5+.5)*65535))
  w.u16(Math.round((y*.5+.5)*65535))
}
function unoct(r:Reader){
  let x=r.u16()/65535*2-1,y=r.u16()/65535*2-1
  const z=1-Math.abs(x)-Math.abs(y)
  if(z<0)[x,y]=[(1-Math.abs(y))*(x>=0?1:-1),(1-Math.abs(x))*(y>=0?1:-1)]
  return new Vector3(x,y,z).normalize()
}

// Section 3.4: state slices, host to guest.
export type Header={epoch:number;pkt:number;frame:number;clock:number;cut:number;part:number;last:boolean}
export type Self={input:number;deed:number;depth:number;look:number;yaw:number;pitch:number;mode:number;at:XYZ;vel:XYZ;gait:number[];jolt?:XYZ}
export type SeatRec={seat:number;pilot:PilotState;pose:Pose;wield:Wield}
export type Cue={seq:number;frame:number;e:Effect}
export type Head={flags:number;time:number;rate:number;self:Self;seats:SeatRec[];cues:Cue[];bolts:Bolt[]}
export type Rec={id:number;q:Q;cut?:boolean}

function writeSelf(w:Writer,s:Self){
  w.u16(s.input&0xffff)
  w.u16(s.deed&0xffff)
  w.u8(clamp(s.depth,0,255))
  w.u8(s.look&255)
  w.u16(yaw16(s.yaw))
  w.i16(e4(s.pitch))
  w.u8(s.mode&127|(s.jolt?128:0))
  f32s(w,s.at)
  f32s(w,s.vel)
  w.u8(s.gait.length)
  f32s(w,s.gait)
  if(s.jolt)for(const x of s.jolt)w.i16(clamp(Math.round(x*100),-32768,32767))
}
function readSelf(r:Reader):Self{
  const input=r.u16(),deed=r.u16(),depth=r.u8(),look=r.u8(),yaw=unyaw(r.u16()),pitch=r.i16()/1e4,m=r.u8(),at=unf32(r),vel=unf32(r)
  const gait=Array.from({length:r.u8()},()=>r.f32())
  const s:Self={input,deed,depth,look,yaw,pitch,mode:m&127,at,vel,gait}
  if(m&128)s.jolt=[r.i16()/100,r.i16()/100,r.i16()/100]
  return s
}

const MOVES=['stride','lean','verticalOffset','bob','landing'] as const
const DRIVES=['speed','steer','spin','slipping','travel','ground','rpm','throttle','elevator'] as const
function writeSeat(w:Writer,s:SeatRec){
  const {pilot:p,pose:o}=s,d=o.drive
  w.u8(s.seat)
  w.u8((p.flying?1:0)|(p.cockpit?2:0)|(p.tumble?4:0)|(p.ride?8:0)|(o.grounded?16:0)|(o.swimming?32:0)|(d?64:0))
  f32s(w,p.location)
  for(const x of p.velocity)w.i16(clamp(Math.round(x*256),-32512,32512))
  w.u16(yaw16(p.yaw))
  w.i16(e4(p.pitch))
  if(p.ride)w.vu(p.ride)
  if(p.tumble)w.vu(p.tumble)
  for(const k of MOVES)w.f32(o[k])
  if(d){
    for(const k of DRIVES)w.f32(d[k]??0)
    w.u8((d.boosting?1:0)|(d.reverse?2:0))
    w.u8(d.wheels.length)
    for(const x of d.wheels){w.f32(x.spin);w.f32(x.turn);w.f32(x.center)}
  }
  writeWield(w,s.wield)
}
function readSeat(r:Reader):SeatRec{
  const seat=r.u8(),b=r.u8(),location=unf32(r),velocity:XYZ=[r.i16()/256,r.i16()/256,r.i16()/256],yaw=unyaw(r.u16()),pitch=r.i16()/1e4
  const ride=b&8?r.vu():0,tumble=b&4?r.vu():0
  const pilot:PilotState={location,velocity,flying:!!(b&1),yaw,pitch,ride,cockpit:!!(b&2)}
  if(tumble)pilot.tumble=tumble
  const [stride,lean,verticalOffset,bob,landing]=MOVES.map(()=>r.f32())
  const pose:Pose={grounded:!!(b&16),swimming:!!(b&32),stride,lean,verticalOffset,bob,landing}
  if(b&64){
    const [speed,steer,spin,slipping,travel,ground,rpm,throttle,elevator]=DRIVES.map(()=>r.f32()),bits=r.u8()
    const wheels=Array.from({length:r.u8()},()=>({spin:r.f32(),turn:r.f32(),center:r.f32()}))
    const drive:Drive={speed,steer,spin,slipping,travel,ground,rpm,throttle,elevator,boosting:!!(bits&1),reverse:!!(bits&2),wheels}
    pose.drive=drive
  }
  return {seat,pilot,pose,wield:readWield(r)}
}

function writeWield(w:Writer,x:Wield){
  w.u8(x.tool)
  w.u8(x.flavor)
  w.u8(x.tint)
  w.u8((x.firing?1:0)|(x.snap?2:0)|(x.aim?4:0)|(x.held?8:0)|(x.pin?16:0)|(x.stamp?32:0)|(x.beam?64:0))
  w.u8(byte(x.flash))
  w.u8(x.kick&255)
  w.u8(byte(x.warm))
  w.i8(clamp(Math.round(x.charge*127),-127,127))
  if(x.aim)point(w,x.aim)
  for(const g of [x.held,x.pin])if(g){w.vu(g.id);mms(w,g.at)}
  const s=x.stamp
  if(s){
    w.u16(index(itemAt,s.item))
    w.u8(tintOut(s.tint))
    w.u32(s.design>>>0)
    point(w,s.at)
    rot(w,s.rot)
    w.i16(e4(wrap(s.yaw)))
    w.i16(e4(s.pitch))
    w.u16(cm(s.depth))
  }
  const b=x.beam
  if(b){
    point(w,b.to)
    w.u8(b.from?1:0)
    if(b.from)point(w,b.from)
    w.u8(b.kind)
    w.u8(clamp(b.age,0,255))
  }
}
function readWield(r:Reader):Wield{
  const tool=r.u8(),flavor=r.u8(),tint=r.u8(),b=r.u8(),flash=r.u8()/255,kick=r.u8(),warm=r.u8()/255,charge=r.i8()/127
  const x:Wield={tool,flavor,tint,firing:!!(b&1),snap:!!(b&2),flash,kick,warm,charge}
  if(b&4)x.aim=unpoint(r)
  if(b&8)x.held={id:r.vu(),at:unmm(r)}
  if(b&16)x.pin={id:r.vu(),at:unmm(r)}
  if(b&32){
    const item=entry(ITEMS,r.u16()),tint=tintIn(r.u8()),design=r.u32(),at=unpoint(r),rot=unrot(r),yaw=r.i16()/1e4,pitch=r.i16()/1e4,depth=r.u16()/100
    x.stamp={item,design,at,rot,yaw,pitch,depth}
    if(tint!==undefined)x.stamp.tint=tint
  }
  if(b&64){
    const to=unpoint(r),from=r.u8()?unpoint(r):undefined,kind=r.u8(),age=r.u8()
    x.beam={to,kind,age}
    if(from)x.beam.from=from
  }
  return x
}

function writeCue(w:Writer,{seq,frame,e}:Cue){
  const opt=(e.tint!==undefined?1:0)|(e.item!==undefined?2:0)|(e.id!==undefined?4:0)|(e.by!==undefined?8:0)|(e.act!==undefined?16:0)|(e.ear!==undefined?32:0)
  w.vu(seq)
  w.u16(frame&0xffff)
  w.u8(index(soundAt,e.kind))
  point(w,e.point.toArray())
  oct(w,e.normal)
  w.u8(clamp(Math.round(e.power*32),0,255))
  w.u8(matterAt.get(e.material)??255)
  w.u8(opt)
  if(e.tint!==undefined)w.vu(e.tint)
  if(e.item!==undefined)w.u16(index(itemAt,e.item))
  if(e.id!==undefined)w.vu(e.id)
  if(e.by!==undefined)w.u8(e.by)
  if(e.act!==undefined)w.vu(e.act)
  if(e.ear!==undefined)w.u8(e.ear)
}
function readCue(r:Reader):Cue{
  const seq=r.vu(),frame=r.u16(),kind=entry(SOUNDS,r.u8()),at=unpoint(r),normal=unoct(r),power=r.u8()/32,m=r.u8(),opt=r.u8()
  // 255 marks an effect with no material.
  const e:Effect={kind,point:new Vector3(...at),normal,power,material:(m===255?undefined:entry(MATTERS,m)) as Matter}
  if(opt&1)e.tint=r.vu()
  if(opt&2)e.item=entry(ITEMS,r.u16())
  if(opt&4)e.id=r.vu()
  if(opt&8)e.by=r.u8()
  if(opt&16)e.act=r.vu()
  if(opt&32)e.ear=r.u8()
  return {seq,frame,e}
}

function writeBolt(w:Writer,b:Bolt){
  w.vu(b.id)
  w.u8(b.flavor)
  f32s(w,b.at)
  f32s(w,b.velocity)
  w.f32(b.born)
}
const readBolt=(r:Reader):Bolt=>({id:r.vu(),flavor:r.u8(),at:unf32(r),velocity:unf32(r),born:r.f32()})

function writeHeader(w:Writer,h:Header){
  w.u8(1)
  w.u8(h.epoch&255)
  w.u16(h.pkt&0xffff)
  w.u16(h.frame&0xffff)
  w.u32(Math.round(h.clock)>>>0)
  w.u8(h.cut&255)
  w.u8(h.part&127|(h.last?128:0))
}

// One slice of a frame, never larger than MTU. Records must arrive in ascending id
// order. The head keeps as many cues (≤24, in the order given) and then bolts (≤32)
// as fit; `cues` and `bolts` say how many went in.
export class SliceWriter{
  private w=new Writer(MTU)
  private id=-1
  private counts:[number,number][]=[]
  cues=0
  bolts=0
  constructor(private h:Header,head?:Head){
    const w=this.w
    // Part 0, and only part 0, carries the head.
    if(!h.part!==!!head)throw bad('head')
    writeHeader(w,h)
    if(!head)return
    w.u8(head.flags)
    w.f64(head.time)
    w.u8(head.rate)
    writeSelf(w,head.self)
    w.u8(head.seats.length)
    for(const s of head.seats)writeSeat(w,s)
    if(w.size+2>MTU)throw bad('head')
    this.cues=this.fit(head.cues.slice(0,24),writeCue,1)
    this.bolts=this.fit(head.bolts.slice(0,32),writeBolt,0)
  }
  private fit<T>(xs:T[],write:(w:Writer,x:T)=>void,spare:number){
    const w=this.w,at=w.size
    w.u8(0)
    let n=0
    for(const x of xs){
      const mark=w.mark()
      write(w,x)
      if(w.size+spare>MTU){w.rewind(mark);break}
      n++
    }
    this.counts.push([at,n])
    return n
  }
  add(r:Rec,base?:{back:number;q:Q}){
    const w=this.w,at=w.mark(),{q}=r
    if(r.id<=this.id)throw bad('order')
    w.vu(r.id-Math.max(0,this.id))
    const back=base?.back??0,b=back>=1&&back<=31&&base?.q.k===q.k&&(!base.q.fk||!!q.fk)?base.q:undefined
    const cut=r.cut?32:0
    if(b){
      const f=q.f!==b.f,h=q.h!==b.h,fk=!!q.fk&&!sameFk(q.fk,b.fk)
      w.u8(1|(f?2:0)|(h?4:0)|(fk?8:0)|cut)
      w.u8(back)
      for(let i=0;i<3;i++)w.zz(q.p[i]-b.p[i])
      for(let i=0;i<3;i++)w.zz(q.r[i]-b.r[i])
      if(f)w.u8(q.f)
      if(h)w.u8(q.h)
      if(fk&&q.fk)f32s(w,q.fk)
    }
    else{
      const e=escaped(q.p),h=q.h!==255
      w.u8(2|(h?4:0)|(q.fk?8:0)|(e?16:0)|cut)
      if(e)for(const x of q.p)w.f32(x/P)
      else for(const x of q.p)w.i24(x)
      w.u8(q.k)
      for(const x of q.r)w.i16(x)
      w.u8(q.f)
      if(h)w.u8(q.h)
      if(q.fk)f32s(w,q.fk)
    }
    if(w.size>MTU){w.rewind(at);return false}
    this.id=r.id
    return true
  }
  get size(){return this.w.size}
  // Reads `last` from the header now, so the encoder can decide it after filling.
  done(){
    const b=this.w.done()
    b[11]=this.h.part&127|(this.h.last?128:0)
    for(const [at,n] of this.counts)b[at]=n
    return b
  }
}

export function readSlice(b:Uint8Array,base:(id:number,pkt:number)=>Q|undefined){
  const r=new Reader(b)
  if(r.u8()!==1)throw bad('type')
  const epoch=r.u8(),pkt=r.u16(),frame=r.u16(),clock=r.u32(),cut=r.u8(),part=r.u8()
  const h:Header={epoch,pkt,frame,clock,cut,part:part&127,last:!!(part&128)}
  let head:Head|undefined
  if(!h.part){
    const flags=r.u8(),time=r.f64(),rate=r.u8(),self=readSelf(r)
    const seats=Array.from({length:r.u8()},()=>readSeat(r))
    const nc=r.u8()
    if(nc>24)throw bad('cues')
    const cues=Array.from({length:nc},()=>readCue(r))
    const nb=r.u8()
    if(nb>32)throw bad('bolts')
    head={flags,time,rate,self,seats,cues,bolts:Array.from({length:nb},()=>readBolt(r))}
  }
  const recs:Rec[]=[]
  let id=0,missing=0
  while(r.left){
    id+=r.vu()
    const m=r.u8()
    if(m&192||(m&17)===17)throw bad('rec')
    let q:Q|undefined
    if(m&1){
      const back=r.u8()
      if(back<1||back>31)throw bad('back')
      const dp=[r.zz(),r.zz(),r.zz()],dr=[r.zz(),r.zz(),r.zz()]
      const f=m&2?r.u8():undefined,hp=m&4?r.u8():undefined,fk=m&8?[r.f32(),r.f32(),r.f32(),r.f32()]:undefined
      const a=base(id,(pkt-back)&0xffff)
      if(!a){missing++;continue}
      q={p:[a.p[0]+dp[0],a.p[1]+dp[1],a.p[2]+dp[2]],k:a.k,r:[a.r[0]+dr[0],a.r[1]+dr[1],a.r[2]+dr[2]],f:f??a.f,h:hp??a.h}
      const k=fk??a.fk
      if(k)q.fk=k.slice()
    }
    else{
      const p:V3=m&16?[r.f32(),r.f32(),r.f32()].map(x=>Math.round(x*P)) as V3:[r.i24(),r.i24(),r.i24()]
      const k=r.u8()
      if(k>3)throw bad('rot')
      q={p,k,r:[r.i16(),r.i16(),r.i16()],f:m&2?r.u8():0,h:m&4?r.u8():255}
      if(m&8)q.fk=[r.f32(),r.f32(),r.f32(),r.f32()]
    }
    recs.push(m&32?{id,q,cut:true}:{id,q})
  }
  return {h,head,recs,missing}
}

// Section 3.5: input packet, guest to host.
export type Input={forward:number;side:number;bits:number;yaw:number;pitch:number}
export type Grip={n:number;snap:boolean;stamp?:{yaw:number;pitch:number;depth:number};held?:{depth:number;rot:XYZW}}
export type WireOrder=Exclude<Order,{verb:'design'}>|{verb:'design';id:number}
export type Deed={k:number;n:number;o:WireOrder}
export type InputPacket={epoch:number;ackPkt:number;ackBits:number;first:number;inputs:Input[];look:number;grip:Grip;deeds:Deed[]}

const i127=(x:number)=>clamp(Math.round(x*127),-127,127)
function writeHint(w:Writer,h:Hint){
  w.vu(h.id)
  mms(w,h.at)
  w.u16(cm(h.d))
}
const readHint=(r:Reader):Hint=>({id:r.vu(),at:unmm(r),d:r.u16()/100})
function hinted(w:Writer,h?:Hint){
  w.u8(h?1:0)
  if(h)writeHint(w,h)
}
function writeOrder(w:Writer,o:WireOrder){
  w.u8(index(verbAt,o.verb))
  switch(o.verb){
    case 'primary':
      w.u8((o.alt?1:0)|(o.repeat?2:0)|(o.hint?4:0)|(o.place?8:0))
      if(o.hint)writeHint(w,o.hint)
      if(o.place){f32s(w,o.place.at);rot(w,o.place.rot)}
      break
    case 'use':case 'copy':case 'repair':hinted(w,o.hint);break
    case 'tool':case 'emitter':case 'tint':w.u8(o.n);break
    case 'snap':case 'cockpit':w.u8(o.on?1:0);break
    case 'spawn':w.u16(index(itemAt,o.item));w.u8(tintOut(o.tint));break
    case 'design':w.u32(o.id>>>0);break
    case 'burst':w.u8(o.pull?1:0);break
  }
}
function readOrder(r:Reader):WireOrder{
  const verb=entry(VERBS,r.u8())
  switch(verb){
    case 'primary':{
      const b=r.u8(),o:Extract<WireOrder,{verb:'primary'}>={verb}
      if(b&1)o.alt=true
      if(b&2)o.repeat=true
      if(b&4)o.hint=readHint(r)
      if(b&8)o.place={at:unf32(r),rot:unrot(r)}
      return o
    }
    case 'use':case 'copy':case 'repair':return r.u8()?{verb,hint:readHint(r)}:{verb}
    case 'tool':case 'emitter':case 'tint':return {verb,n:r.u8()}
    case 'snap':case 'cockpit':return {verb,on:!!r.u8()}
    case 'spawn':{
      const item=entry(ITEMS,r.u16()),tint=tintIn(r.u8())
      return tint===undefined?{verb,item}:{verb,item,tint}
    }
    case 'design':return {verb,id:r.u32()}
    case 'burst':return {verb,pull:!!r.u8()}
    default:return {verb}
  }
}

export function writeInput(p:InputPacket){
  const w=new Writer(128),n=p.inputs.length
  if(n<1||n>8||p.deeds.length>6)throw bad('count')
  w.u8(2)
  w.u8(p.epoch&255)
  w.u16(p.ackPkt&0xffff)
  w.u32(p.ackBits>>>0)
  w.u16(p.first&0xffff)
  w.u8(n)
  for(const x of p.inputs){
    w.i8(i127(x.forward))
    w.i8(i127(x.side))
    w.u8(x.bits&63)
    w.u16(yaw16(x.yaw))
    w.i16(e4(x.pitch))
  }
  w.u8(p.look&255)
  const g=p.grip
  w.u16(g.n&0xffff)
  w.u8((g.stamp?1:0)|(g.held?2:0)|(g.snap?4:0))
  if(g.stamp){w.i16(e4(wrap(g.stamp.yaw)));w.i16(e4(g.stamp.pitch));w.u16(cm(g.stamp.depth))}
  if(g.held){w.u16(cm(g.held.depth));rot(w,g.held.rot)}
  w.u8(p.deeds.length)
  for(const d of p.deeds){
    w.vu(d.k)
    w.u16(d.n&0xffff)
    writeOrder(w,d.o)
  }
  return w.done()
}
export function readInput(b:Uint8Array):InputPacket{
  const r=new Reader(b)
  if(r.u8()!==2)throw bad('type')
  const epoch=r.u8(),ackPkt=r.u16(),ackBits=r.u32(),first=r.u16(),n=r.u8()
  if(n<1||n>8)throw bad('count')
  const inputs=Array.from({length:n},():Input=>({forward:r.i8()/127,side:r.i8()/127,bits:r.u8(),yaw:unyaw(r.u16()),pitch:r.i16()/1e4}))
  const look=r.u8(),gn=r.u16(),gb=r.u8(),grip:Grip={n:gn,snap:!!(gb&4)}
  if(gb&1)grip.stamp={yaw:r.i16()/1e4,pitch:r.i16()/1e4,depth:r.u16()/100}
  if(gb&2)grip.held={depth:r.u16()/100,rot:unrot(r)}
  const nd=r.u8()
  if(nd>6)throw bad('count')
  const deeds=Array.from({length:nd},():Deed=>({k:r.vu(),n:r.u16(),o:readOrder(r)}))
  if(r.left)throw bad('long')
  return {epoch,ackPkt,ackBits,first,inputs,look,grip,deeds}
}

// Section 3.6.
export function writePing(t:3|4,id:number,sent:number){
  const w=new Writer(11)
  w.u8(t)
  w.u16(id&0xffff)
  w.f64(sent)
  return w.done()
}
export function readPing(b:Uint8Array){
  const r=new Reader(b),t=r.u8()
  if(t!==3&&t!==4)throw bad('type')
  const id=r.u16(),sent=r.f64()
  if(r.left)throw bad('long')
  return {t:t as 3|4,id,sent}
}

export function type(b:Uint8Array):1|2|3|4{
  const t=b[0]
  if(t===1||t===2||t===3||t===4)return t
  throw bad('type')
}
