import { Quaternion, Vector3 } from 'three'
import type { Bay } from '../sim/bay'
import type { Spec } from '../sim/types'
import { type Head, type Header, MTU, moved, P, type Q, quant, type Rec, same, SliceWriter } from './wire'

// Sections 4.2 and 3.4: one Sampler per host frame, one Encoder per guest.
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const COS55=Math.cos(55*Math.PI/180),MIN=256e3,MAX=6e6,START=1.2e6,WINDOW=2000
// Edge bits of a body record's flags byte.
export const ASLEEP=1,FIXED=2,POWERED=4

type Sample={q:Q;spec:Spec;h:number;speed:number}

export class Sampler{
  private qs=new Map<number,Sample>()
  // Filled by the host before frame(): pieces held, pinned, stamped onto or ridden,
  // and the actor ids of tumbling seats, whose ragdoll parts are special too.
  readonly special=new Set<number>()
  readonly actors=new Set<number>()
  // Pieces whose pose jumped this frame (teleports), so their tracks restart.
  jumps:number[]=[]
  private time=Number.NaN
  private t=new Vector3()
  private r=new Quaternion()
  private l=new Vector3()
  constructor(readonly bay:Bay){}
  frame(){
    const {bay:b,qs,t,r,l}=this,dt=b.time-this.time
    this.time=b.time
    this.jumps=[]
    if(qs.size>b.pieces.size||qs.size&&dt<0)for(const id of qs.keys())if(!b.pieces.has(id))qs.delete(id)
    for(const [id,p] of b.pieces){
      const {body,spec}=p,fixed=body.isFixed(),asleep=!fixed&&body.isSleeping()
      const f=(asleep?ASLEEP:0)|(fixed?FIXED:0)|(p.powered?POWERED:0),c=qs.get(id)
      if(c&&(fixed||asleep)&&c.spec===spec&&c.q.f===f&&c.h===p.health){c.speed=0;continue}
      body.translation(t)
      body.rotation(r)
      const q=quant(t,r,f,p.health,p.fork?.capture().slice(0,4))
      let speed=0
      if(!fixed){body.linvel(l);speed=l.length()}
      // A body that moved farther than its speed allows was teleported.
      if(c&&dt>0&&dt<.5&&Math.hypot(q.p[0]-c.q.p[0],q.p[1]-c.q.p[1],q.p[2]-c.q.p[2])/P>1+2*Math.max(speed,c.speed)*dt)this.jumps.push(id)
      if(c){c.q=q;c.spec=spec;c.h=p.health;c.speed=speed}
      else qs.set(id,{q,spec,h:p.health,speed})
    }
    for(const id of qs.keys())if(!b.pieces.has(id))qs.delete(id)
  }
  q(id:number){return this.qs.get(id)?.q}
  speed(id:number){return this.qs.get(id)?.speed??0}
  clear(){
    this.qs.clear()
    this.time=Number.NaN
  }
}

type Base={q:Q;pkt?:number}
type Flight={t:number;recs:[number,Q,boolean][]}

const vlen=(n:number)=>n<128?1:n<16384?2:n<2097152?3:n<268435456?4:5
const zlen=(n:number)=>vlen(n<0?-2*n-1:2*n)
const sameFk=(a?:number[],b?:number[])=>a===b||!!a&&!!b&&a.every((x,i)=>x===b[i])
// Record bytes as SliceWriter writes them, with a two-byte id delta.
function cost(q:Q,b?:Q){
  if(b){
    let n=4
    for(let i=0;i<3;i++)n+=zlen(q.p[i]-b.p[i])+zlen(q.r[i]-b.r[i])
    return n+(q.f!==b.f?1:0)+(q.h!==b.h?1:0)+(q.fk&&!sameFk(q.fk,b.fk)?16:0)
  }
  const far=q.p.some(x=>Math.abs(x)>8388607)
  return 3+(far?12:9)+7+1+(q.h!==255?1:0)+(q.fk?16:0)
}

export class Encoder{
  rate=START
  turbo=false
  // Packet numbers are unwrapped here; the wire carries the low 16 bits.
  private n=0
  private known=new Set<number>()
  private since=new Map<number,number>()
  private acked=new Map<number,Base>()
  private sent=new Map<number,{q:Q;t:number;pkt:number}>()
  private flight=new Map<number,Flight>()
  private acc=new Map<number,number>()
  private cuts=new Set<number>()
  private next=-Infinity
  private out:[number,number][]=[]
  private fate:[number,number][]=[]
  private last={records:0,deltas:0,bytes:0,recBytes:0}
  private ticked=-Infinity
  private dropped=-Infinity
  private calm=Number.NaN
  private at=new Vector3()
  constructor(readonly seat:number){}
  get interval(){return 1000/(this.turbo?60:30)}
  // A keyframe or make baseline has no packet: it stops resends but is never a delta base.
  reset(bodies:Iterable<[number,Q]>){
    this.known.clear()
    this.since.clear()
    this.acked.clear()
    this.sent.clear()
    this.flight.clear()
    this.acc.clear()
    this.cuts.clear()
    for(const [id,q] of bodies){
      this.known.add(id)
      this.acked.set(id,{q})
    }
  }
  know(id:number,q?:Q){
    this.known.add(id)
    this.since.set(id,this.n)
    this.sent.delete(id)
    this.acc.delete(id)
    this.cuts.delete(id)
    if(q)this.acked.set(id,{q})
    else this.acked.delete(id)
  }
  forget(id:number){
    this.known.delete(id)
    this.since.delete(id)
    this.acked.delete(id)
    this.sent.delete(id)
    this.acc.delete(id)
    this.cuts.delete(id)
  }
  has(id:number){return this.known.has(id)}
  // Host ms. A little slack keeps 30 Hz on a 60 Hz display from slipping a frame.
  due(now:number){
    if(now<this.next-2)return false
    const i=this.interval
    this.next=this.next+i<now-i?now+i:this.next+i
    return true
  }
  private base(id:number,q:Q,pkt:number){
    const a=this.acked.get(id)
    if(a?.pkt===undefined||a.q.k!==q.k)return
    const back=pkt-a.pkt
    return back>=1&&back<=31?{back,q:a.q}:undefined
  }
  private weight(id:number,q:Q,s:Sampler,bay:Bay,eye:Vector3,dir:Vector3){
    const p=bay.pieces.get(id)
    if(!p)return 0
    const {spec}=p,at=this.at.set(q.p[0]/P,q.p[1]/P,q.p[2]/P).sub(eye),d=at.length()
    const special=s.special.has(id)||spec.born!==undefined&&spec.born>bay.time-.5||!!spec.human&&s.actors.has(spec.human.actor)
    const inView=d>0&&at.dot(dir)/d>COS55,[x,y,z]=spec.size
    return (q.f&ASLEEP?.4:1)*(1+s.speed(id)/4)*clamp(40/(d+8),.15,3)*clamp(Math.cbrt(x*y*z)*1.6,.4,2)
      *(special?8:1)*(spec.item==='shard'?.5:1)*(inView?1.5:1)
  }
  frame(s:Sampler,bay:Bay,eye:Vector3,dir:Vector3,rtt:number,now:number,h:Header,head:Head){
    const interval=this.interval,budget=this.rate/8*interval/1000
    for(const id of s.jumps)if(this.known.has(id))this.cuts.add(id)
    this.expire(now,rtt)
    const cand:number[]=[],{acc}=this
    for(const id of this.known){
      const q=s.q(id)
      if(!q)continue
      const a=this.acked.get(id)
      if(a&&!moved(a.q,q)&&!this.cuts.has(id))continue
      const x=this.sent.get(id)
      if(x&&same(x.q,q)&&now-x.t<1.5*rtt+20)continue
      const p=bay.pieces.get(id)
      if(!p)continue
      if(p.spec.item==='shard'&&!(q.f&ASLEEP)&&this.at.set(q.p[0]/P,q.p[1]/P,q.p[2]/P).distanceTo(eye)>60)continue
      acc.set(id,(acc.get(id)??0)+this.weight(id,q,s,bay,eye,dir)*interval)
      cand.push(id)
    }
    cand.sort((a,b)=>(acc.get(b)??0)-(acc.get(a)??0))
    // SliceWriter reads its header's last bit when done() runs, so each part keeps its own.
    const hdr=(part:number):Header=>({...h,pkt:this.n&0xffff,part,last:false})
    let cur=hdr(0),w:SliceWriter
    try{w=new SliceWriter(cur,head)}
    catch{w=new SliceWriter(cur,{...head,seats:head.seats.filter(x=>x.seat===this.seat),cues:[],bolts:[]})}
    const headBytes=w.size
    // Choose by priority against the byte budget, then write in id order.
    let bytes=headBytes,room=MTU-headBytes,shards=0
    const pick:number[]=[]
    for(const id of cand){
      if(bytes>=budget)break
      const q=s.q(id) as Q,shard=bay.pieces.get(id)?.spec.item==='shard'
      if(shard&&shards+1>Math.max(8,.25*(pick.length+1)))continue
      const c=cost(q,this.base(id,q,this.n)?.q)
      if(c>room){bytes+=12;room=MTU-12}
      room-=c
      bytes+=c
      pick.push(id)
      if(shard)shards++
    }
    pick.sort((a,b)=>a-b)
    const slices:Uint8Array[]=[]
    let recs:Flight['recs']=[]
    const ship=(last:boolean)=>{
      cur.last=last
      const b=w.done(),pkt=this.n++
      slices.push(b)
      this.flight.set(pkt,{t:now,recs})
      for(const [id,q] of recs){
        this.sent.set(id,{q,t:now,pkt})
        acc.set(id,0)
        this.cuts.delete(id)
      }
      recs=[]
    }
    let deltas=0
    for(const id of pick){
      const q=s.q(id) as Q,cut=this.cuts.has(id),r:Rec=cut?{id,q,cut:true}:{id,q}
      if(!w.add(r,this.base(id,q,this.n))){
        ship(false)
        cur=hdr(slices.length)
        w=new SliceWriter(cur)
        if(!w.add(r,this.base(id,q,this.n)))throw new RangeError('record')
      }
      if(this.base(id,q,this.n))deltas++
      recs.push([id,q,cut])
    }
    ship(true)
    let size=0
    for(const b of slices)size+=b.length
    this.last={records:pick.length,deltas,bytes:size,recBytes:size-headBytes-12*(slices.length-1)}
    this.out.push([now,size])
    return slices
  }
  // Acks name packets by their low 16 bits; they resolve to the newest match.
  ack(pkt:number,bits:number,now:number){
    const top=this.n-1
    if(top<0)return
    const one=(x:number)=>{
      const n=top-((top-x)&0xffff),f=this.flight.get(n)
      if(!f)return
      this.flight.delete(n)
      this.fate.push([now,0])
      for(const [id,q] of f.recs){
        if(!this.known.has(id)||(this.since.get(id)??-1)>n)continue
        const a=this.acked.get(id)
        if(a?.pkt===undefined||a.pkt<n)this.acked.set(id,{q,pkt:n})
      }
    }
    one(pkt)
    for(let i=0;i<32;i++)if(bits>>>i&1)one(pkt-1-i)
  }
  private expire(now:number,rtt:number){
    // Before the first pong a lost packet is assumed after 200 ms of round trip.
    const limit=2*(rtt||200)+50
    for(const [pkt,f] of this.flight){
      if(now-f.t<=limit)break
      this.flight.delete(pkt)
      this.fate.push([now,1])
      for(const [id,,cut] of f.recs){
        if(this.sent.get(id)?.pkt===pkt)this.sent.delete(id)
        if(cut&&this.known.has(id))this.cuts.add(id)
      }
    }
  }
  private trim(now:number){
    while(this.out.length&&this.out[0][0]<now-WINDOW)this.out.shift()
    while(this.fate.length&&this.fate[0][0]<now-WINDOW)this.fate.shift()
  }
  // AIMD every 250 ms, plus the turbo switch (decision G).
  tick(now:number,rtt:number,minRtt:number){
    if(now-this.ticked<250)return
    this.ticked=now
    this.trim(now)
    const {loss,util}=this
    if(loss>.03||rtt>1.5*minRtt+30){
      if(now-this.dropped>=500){
        this.rate=Math.max(MIN,this.rate*.75)
        this.dropped=now
      }
    }
    else this.rate=Math.min(MAX,this.rate+24e3)
    if(util>.8){
      this.turbo=false
      this.calm=Number.NaN
    }
    else if(rtt<60&&util<.5){
      if(Number.isNaN(this.calm))this.calm=now
      else if(now-this.calm>=2000)this.turbo=true
    }
    else this.calm=Number.NaN
  }
  // ctl backlog over 1 MiB: the frame is skipped and the budget halves, at most every 500 ms.
  squeeze(now:number){
    if(now-this.dropped<500)return
    this.rate=Math.max(MIN,this.rate/2)
    this.dropped=now
  }
  private get loss(){
    let n=0
    for(const [,x] of this.fate)n+=x
    return this.fate.length?n/this.fate.length:0
  }
  private get sentBytes(){
    let n=0
    for(const [,x] of this.out)n+=x
    return n
  }
  private get util(){return this.sentBytes*8/(this.rate*WINDOW/1000)}
  get stats(){
    return {kbps:this.sentBytes*8/WINDOW,loss:this.loss,...this.last,flight:this.flight.size}
  }
}
