import { key, pack, unpack } from '../src/net/code.ts'
import { Link, type Links } from '../src/net/link.ts'
import { FINGERPRINT, PROTOCOL } from '../src/net/wire.ts'

// Knobs are read on every send, so a test may change them mid-run.
// kbps models a bottleneck shared by both channels of one direction, which is
// what makes bufferedAmount (and so Link backpressure) move. down drops every
// packet on both channels without closing anything, as a dead path does.
export type Netem={delay:number;jitter:number;loss:number;reorder:number}
export type Knobs={state:Netem;ctl:number;kbps:number;down:boolean;max:number}
export type Fake=Links&{knobs:Knobs;links:Link[];now():number;pump():number;idle():boolean}

function rng(seed:number){
  return ()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}

type Job={at:number;n:number;run:()=>void}

class Net{
  private q:Job[]=[]
  private n=0
  constructor(readonly now:()=>number,private manual:boolean){}
  at(at:number,run:()=>void){
    this.q.push({at,n:this.n++,run})
    if(!this.manual)setTimeout(()=>this.pump(),Math.max(0,at-this.now()))
  }
  pump(){
    const now=this.now()
    let ran=0
    for(;;){
      let i=-1
      for(let j=0;j<this.q.length;j++){
        const a=this.q[j]
        if(a.at<=now&&(i<0||a.at<this.q[i].at||a.at===this.q[i].at&&a.n<this.q[i].n))i=j
      }
      if(i<0)return ran
      this.q.splice(i,1)[0].run()
      ran++
    }
  }
  get idle(){return !this.q.length}
}

type Way={busy:number;last:number}

class Chan{
  readyState:RTCDataChannelState='connecting'
  bufferedAmount=0
  bufferedAmountLowThreshold=0
  binaryType='arraybuffer'
  onopen:(()=>void)|null=null
  onclose:(()=>void)|null=null
  onmessage:((e:{data:unknown})=>void)|null=null
  onbufferedamountlow:(()=>void)|null=null
  peer?:Chan
  way?:Way
  constructor(private net:Net,private k:Knobs,private rand:()=>number,readonly label:'ctl'|'state'){}
  send(b:Uint8Array){
    if(this.readyState!=='open')throw new DOMException('closed','InvalidStateError')
    if(b.length>this.k.max)throw new TypeError('size')
    const {net,k,peer,way}=this,data=b.slice().buffer,now=net.now()
    if(!peer||!way)return
    let start=now
    if(k.kbps>0){
      start=Math.max(now,way.busy)
      way.busy=start+b.length*8/k.kbps
      this.bufferedAmount+=b.length
      net.at(way.busy,()=>{
        const was=this.bufferedAmount
        this.bufferedAmount-=b.length
        if(was>this.bufferedAmountLowThreshold&&this.bufferedAmount<=this.bufferedAmountLowThreshold)this.onbufferedamountlow?.()
      })
      start=way.busy
    }
    if(k.down)return
    let at=start+k.ctl
    if(this.label==='state'){
      const s=k.state
      if(this.rand()<s.loss)return
      at=start+Math.max(0,s.delay+s.jitter*(this.rand()*2-1))
      // Held back rather than sent early as netem does, so reordering never
      // drags the min-filtered clock offset ahead of the true one.
      if(this.rand()<s.reorder)at+=Math.max(10,2*s.jitter)
    }else{
      at=Math.max(at,way.last)
      way.last=at
    }
    net.at(at,()=>{if(peer.readyState==='open')peer.onmessage?.({data})})
  }
  open(){
    if(this.readyState!=='connecting')return
    this.readyState='open'
    this.onopen?.()
  }
  close(){
    if(this.readyState==='closed')return
    this.readyState='closed'
    const {peer,net}=this
    net.at(net.now(),()=>this.onclose?.())
    if(peer)net.at(net.now()+this.k.ctl,()=>peer.close())
  }
}

// With now given, packets move only on pump(); otherwise timers deliver them.
export function fakeLinks(o:Partial<Omit<Knobs,'state'>>&{state?:Partial<Netem>;seed?:number;now?:()=>number}={}):Fake{
  const knobs:Knobs={ctl:o.ctl??0,kbps:o.kbps??0,down:o.down??false,max:o.max??262144,
    state:{delay:0,jitter:0,loss:0,reorder:0,...o.state}}
  const rand=rng(o.seed??1),now=o.now??(()=>performance.now()),net=new Net(now,!!o.now)
  const links:Link[]=[],waiting=new Map<string,[Chan,Chan]>()
  let id=0
  const make=(k:string,guest:boolean,answer?:(s:string)=>Promise<void>)=>{
    const ctl=new Chan(net,knobs,rand,'ctl'),state=new Chan(net,knobs,rand,'state')
    const link=new Link({ctl:ctl as unknown as RTCDataChannel,state:state as unknown as RTCDataChannel,max:()=>Math.min(65536,knobs.max),
      answer,end:()=>{ctl.close();state.close()}},k,guest)
    links.push(link)
    return {link,ctl,state}
  }
  return {
    knobs,links,now,
    pump:()=>net.pump(),
    idle:()=>net.idle,
    async host(){
      const k=key()
      const h=make(k,false,async s=>{
        const g=waiting.get(s)
        if(!g)throw new Error('unknown reply')
        waiting.delete(s)
        const up:Way={busy:0,last:0},down:Way={busy:0,last:0}
        for(const [a,b] of [[h.ctl,g[0]],[h.state,g[1]]]){
          a.peer=b;b.peer=a;a.way=up;b.way=down
          net.at(now()+knobs.ctl,()=>{a.open();b.open()})
        }
      })
      return {link:h.link,invite:await pack({v:PROTOCOL,f:FINGERPRINT,p:'i',k,s:'fake'}),srflx:true}
    },
    async join(invite){
      const c=await unpack(invite,'i'),g=make(c.k,true),s=`fake ${id++}`
      waiting.set(s,[g.ctl,g.state])
      return {link:g.link,reply:await pack({v:PROTOCOL,f:FINGERPRINT,p:'r',k:c.k,s}),srflx:true}
    }
  }
}
