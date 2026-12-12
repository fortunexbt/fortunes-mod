import { chunks, Joiner } from './chunk'
import { CodeError, key, pack, unpack } from './code'
import { K, type Payload, packCtl, unpackCtl } from './ctl'
import { FINGERPRINT, PROTOCOL } from './wire'

export const ICE:RTCIceServer[]=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]

export type Rtc={ice?:RTCIceServer[]|(()=>Promise<RTCIceServer[]|undefined>);gather?:number}

export type LinkHandlers={open?:()=>void;ctl?:(kind:K,data:unknown)=>void;state?:(b:Uint8Array)=>void;close?:(why:string)=>void}

export type Pipe={ctl:RTCDataChannel;state:RTCDataChannel;max():number;answer?(sdp:string):Promise<void>;end():void}

export type Links={host():Promise<{link:Link;invite:string;srflx:boolean}>;join(invite:string):Promise<{link:Link;reply:string;srflx:boolean}>}

const CHUNK=1<<16,FAST=1<<14,HIGH=1<<20,LOW=1<<18,CONNECT=20e3,INVITE=600e3

export class Link{
  on:LinkHandlers={}
  private joiner:Joiner
  private zcap:number
  private tx:Promise<void>
  private rx=Promise.resolve()
  private ready=()=>{}
  private wake?:()=>void
  private pending=0
  private live=false
  private done=false
  constructor(private pipe:Pipe,readonly key:string,guest:boolean){
    const {ctl,state}=pipe
    this.joiner=new Joiner(guest?8<<20:1<<20)
    this.zcap=guest?16<<20:4<<20
    this.tx=new Promise(r=>{this.ready=r})
    for(const c of [ctl,state]){
      c.binaryType='arraybuffer'
      c.onopen=()=>this.opened()
      // A parting bye must reach the handler before close does.
      c.onclose=()=>{this.rx.then(()=>this.close('closed'))}
    }
    ctl.bufferedAmountLowThreshold=LOW
    ctl.onbufferedamountlow=()=>this.wake?.()
    ctl.onmessage=e=>this.got(e.data)
    state.onmessage=e=>{if(!this.done&&e.data instanceof ArrayBuffer)this.on.state?.(new Uint8Array(e.data))}
    this.opened()
  }
  get open(){return this.live}
  get backlog(){return {ctl:this.pipe.ctl.bufferedAmount+this.pending,state:this.pipe.state.bufferedAmount}}
  async accept(reply:string){
    const c=await unpack(reply,'r')
    if(c.k!==this.key)throw new CodeError('broken')
    if(!this.pipe.answer||this.done)throw new Error('accept')
    await this.pipe.answer(c.s)
  }
  // Messages pack concurrently but leave in call order.
  send<k extends K>(kind:k,data:Payload[k]){
    if(this.done)return
    const z=packCtl(kind,data)
    z.catch(()=>{})
    this.tx=this.tx.then(async()=>{
      const b=await z,{ctl}=this.pipe
      let left=b.length
      this.pending+=left
      try{
        for(const c of chunks(b,this.pipe.max())){
          while(!this.done&&ctl.readyState==='open'&&ctl.bufferedAmount>HIGH)await new Promise<void>(r=>{this.wake=r})
          if(ctl.readyState!=='open')break
          ctl.send(c)
          this.pending-=c.length-1
          left-=c.length-1
        }
      }finally{this.pending-=left}
    }).catch(()=>this.close('broken'))
  }
  fast(b:Uint8Array){
    const {state}=this.pipe
    if(!this.live||state.readyState!=='open'||state.bufferedAmount>FAST)return false
    try{state.send(b as Uint8Array<ArrayBuffer>)}catch{return false}
    return true
  }
  close(why:string){
    if(this.done)return
    this.done=true
    this.live=false
    this.ready()
    this.wake?.()
    const {ctl,state}=this.pipe
    this.tx.then(()=>this.flush()).then(()=>{ctl.close();state.close();this.pipe.end()})
    this.on.close?.(why)
  }
  private opened(){
    const {ctl,state}=this.pipe
    if(this.live||this.done||ctl.readyState!=='open'||state.readyState!=='open')return
    this.live=true
    this.ready()
    this.on.open?.()
  }
  private got(d:unknown){
    if(this.done||!(d instanceof ArrayBuffer))return
    let m:Uint8Array|undefined
    try{m=this.joiner.push(new Uint8Array(d))}catch{return this.broken()}
    if(!m)return
    const b=m
    this.rx=this.rx.then(async()=>{
      let r:{kind:K;data:unknown}
      try{r=await unpackCtl(b,this.zcap)}catch{return this.broken()}
      if(this.done)return
      // A throwing handler must not stall every later message behind it.
      try{this.on.ctl?.(r.kind,r.data)}catch(e){setTimeout(()=>{throw e})}
    })
  }
  private broken(){
    if(this.done)return
    this.send(K.bye,{why:'broken'})
    this.close('broken')
  }
  // Gives a parting bye up to 1 s to leave before the connection closes.
  private async flush(){
    const {ctl}=this.pipe
    if(ctl.readyState!=='open'||!ctl.bufferedAmount)return
    ctl.bufferedAmountLowThreshold=0
    await Promise.race([new Promise<void>(r=>{this.wake=r}),new Promise(r=>setTimeout(r,1e3))])
  }
}

function gathered(pc:RTCPeerConnection,ms:number){
  return new Promise<void>(r=>{
    const done=()=>{clearTimeout(t);pc.removeEventListener('icegatheringstatechange',check);r()}
    const check=()=>{if(pc.iceGatheringState==='complete')done()}
    // An unreachable STUN server holds gathering open for ~40 s.
    const t=setTimeout(done,ms)
    pc.addEventListener('icegatheringstatechange',check)
    check()
  })
}

export function rtc({ice=ICE,gather=4e3}:Rtc={}):Links{
  const open=async(k:string,offer?:string)=>{
    const pc=new RTCPeerConnection({iceServers:(typeof ice==='function'?await ice():ice)??ICE})
    const ctl=pc.createDataChannel('ctl',{negotiated:true,id:0})
    const state=pc.createDataChannel('state',{negotiated:true,id:1,ordered:false,maxRetransmits:0})
    try{
      if(offer)await pc.setRemoteDescription({type:'offer',sdp:offer})
      await pc.setLocalDescription()
      await gathered(pc,gather)
    }catch(e){
      pc.close()
      throw e
    }
    const sdp=pc.localDescription?.sdp??''
    let timer:ReturnType<typeof setTimeout>|undefined
    const arm=(ms:number)=>{clearTimeout(timer);timer=setTimeout(()=>{if(!link.open)link.close('timeout')},ms)}
    const link:Link=new Link({ctl,state,
      max:()=>{const m=pc.sctp?.maxMessageSize;return m?Math.min(CHUNK,m):CHUNK},
      answer:offer?undefined:async s=>{await pc.setRemoteDescription({type:'answer',sdp:s});arm(CONNECT)},
      end:()=>{clearTimeout(timer);pc.close()}},k,!!offer)
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')link.close('failed')}
    if(offer)arm(INVITE+CONNECT)
    // A TURN relay connects across networks just as a public address does.
    return {link,sdp,srflx:/ typ (srflx|relay) /.test(sdp)}
  }
  return {
    async host(){
      const k=key(),{link,sdp,srflx}=await open(k)
      return {link,invite:await pack({v:PROTOCOL,f:FINGERPRINT,p:'i',k,s:sdp}),srflx}
    },
    async join(invite){
      const c=await unpack(invite,'i'),{link,sdp,srflx}=await open(c.k,c.s)
      return {link,reply:await pack({v:PROTOCOL,f:FINGERPRINT,p:'r',k:c.k,s:sdp}),srflx}
    }
  }
}

export const links=rtc()
