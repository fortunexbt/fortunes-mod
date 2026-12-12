import type { MapId, World } from '../locations'
import type { Playback } from '../runtime'
import type { Bay } from '../sim/bay'
import type { Blueprint } from '../sim/blueprint'
import type { Explorer } from '../sim/explorer'
import type { Hand } from '../sim/hand'
import type { Look } from '../sim/partner'
import type { Snapshot } from '../sim/record'
import type { Effect, SoundKind } from '../sim/types'
import type { XYZ } from '../world-contract'
import { Clock, Rtt } from './clock'
import { fnv1a, K, type Key, type Member, type NetStatus, type Op, type Payload } from './ctl'
import { Echo } from './echo'
import { type Link, type Links, links as rtc } from './link'
import { Mirror } from './mirror'
import { Predict } from './predict'
import { FINGERPRINT, type Head, type Header, type InputPacket, PROTOCOL, type WireOrder, readPing, readSlice, type, writeInput, writePing } from './wire'

export interface GuestApp{
  build(map:MapId,mirror:(b:Bay,p:Explorer)=>Hand):Promise<World>
  readonly name:string
  readonly look:Look
  notify(text:string):void
  onChange():void
  loading(on:boolean):void
  // Draws a frame, e.g. runtime.draw(scene,'game',dt,take). Headless guests leave it out.
  draw?(scene:World,dt:number,take:Playback):void
  // Releases a mirror replaced by map travel. Without it the old bay is disposed.
  drop?(scene:World):void
}
export type GuestEvents={
  end?:(why:string)=>void
  flag?:(seat:number,at:XYZ)=>void
  emote?:(seat:number,id:number)=>void
  jolt?:(at:XYZ)=>void
}

// Predicted footfalls and flight boosts are already heard locally.
const QUIET=new Set<SoundKind>(['foot','land','splash','boost','squeak'])
const PING=250

// The guest side of a session (sections 4.5 and 5).
export class Visiting{
  scene?:World
  readonly on:GuestEvents={}
  readonly clock=new Clock()
  readonly rtt=new Rtt()
  readonly designs=new Map<number,Blueprint>()
  mirror?:Mirror
  predict?:Predict
  // The render clock in host ms.
  render=-Infinity
  private echo?:Echo
  private link?:Link
  private state:NetStatus['link']='idle'
  private self=0
  private epoch=-1
  private members:Member[]=[]
  private events:{t:number;ops:Op[]}[]=[]
  private chain=Promise.resolve()
  private acked=new Set<number>()
  // Nothing decoded yet acks a packet number the host has not used.
  private ackPkt=0xffff
  private any=false
  private headClock=-Infinity
  private flags=0
  private away=false
  private frozen=false
  private done=false
  private heard=0
  private missing=0
  private lastResync=-Infinity
  private pings=0
  private nextPing=0
  private known=new Set<number>()
  private meter={t:0,in:0,out:0,got:0,lo:-1,hi:-1,kbpsIn:0,kbpsOut:0,loss:0}
  constructor(private readonly app:GuestApp,private readonly links:Links=rtc,private readonly now:()=>number=()=>performance.now()){}
  async join(invite:string){
    if(this.link)throw new Error('Already in a session')
    const {link,reply,srflx}=await this.links.join(invite)
    this.link=link
    this.state='inviting'
    link.on={
      open:()=>this.opened(),
      ctl:(kind,data)=>{
        this.heard=this.now()
        this.chain=this.chain.then(()=>this.handle(kind,data)).catch(()=>this.resync('decode'))
      },
      state:b=>this.got(b),
      close:why=>{
        if(why==='failed'&&!this.done)this.state='failed'
        this.end(why)
      }
    }
    this.app.onChange()
    return {reply,srflx}
  }
  frame(now:number,dt:number){
    this.tick(now)
    const {scene,mirror,predict,echo}=this
    if(this.state!=='live'||!scene||!mirror||!predict||!echo)return
    const interval=1000/mirror.rate
    echo.now=now
    echo.ttl=this.rtt.rtt+this.clock.delay(interval)+250
    if(!this.frozen&&Number.isFinite(mirror.newest)){
      const r=this.clock.advance(now,interval,mirror.newest)
      this.render=r
      while(this.events.length&&this.events[0].t<=r)mirror.apply((this.events.shift() as {ops:Op[]}).ops)
      mirror.passive=predict.passive
      mirror.write(r,dt)
      mirror.settle(now)
      scene.bay.seek(scene.bay.time)
      predict.jitter=this.clock.jitter
      predict.frame(dt,p=>this.send(p),()=>this.acks(),this.epoch)
      for(const e of mirror.due(r))if(!this.dupe(e))scene.play(e)
    }
    this.app.draw?.(scene,dt,{time:scene.bay.time,alpha:1,elapsed:this.frozen?0:dt,slow:!!(this.flags&32),printing:false,rewind:!!(this.flags&4)})
  }
  order(o:WireOrder){
    return this.predict?.order(o)??0
  }
  fly(){
    this.echo?.clear()
    this.predict?.fly()
  }
  flag(at:XYZ){
    this.link?.send(K.flag,{seat:this.self,at})
    this.on.flag?.(this.self,at)
  }
  emote(id:number){
    this.link?.send(K.emote,{seat:this.self,id:id as 0|1|2|3})
    this.on.emote?.(this.self,id)
  }
  look(name:string,look:Look){
    this.link?.send(K.look,{name,look})
    if(this.scene)this.scene.looks[0]=look
  }
  // Photo mode: packets keep arriving and events queue; the clock snaps on thaw.
  freeze(on:boolean){
    if(this.frozen===on)return
    this.frozen=on
    if(!on)this.clock.cut()
  }
  leave(){
    if(this.done)return
    this.link?.send(K.bye,{why:'leave'})
    this.end('leave')
  }
  // A plain save of the mirror: pieces at rest, the own pilot, no online seats.
  copy():Snapshot{
    const s=this.scene
    if(!s)throw new Error('No world to keep')
    const world=s.bay.capture()
    world.bodies=world.bodies.map(b=>({...b,state:b.state.map((x,i)=>i>=7&&i<13?0:x)}))
    const pilot=s.player.capture()
    pilot.velocity=[0,0,0]
    return {world,pilot}
  }
  get status():NetStatus{
    const m=this.meter,f=this.flags
    const mode=f&1?'paused':f&2||this.away?'away':f&4?'rewind':f&8?'solo':undefined
    return {role:'guest',link:this.state,seat:this.self,members:this.members,rtt:this.rtt.rtt,jitter:this.clock.jitter,
      delay:this.clock.delay(1000/(this.mirror?.rate??30)),kbpsIn:m.kbpsIn,kbpsOut:m.kbpsOut,loss:m.loss,rate:this.mirror?.rate??0,...(mode?{mode}:{})}
  }
  private opened(){
    this.state='connecting'
    this.heard=this.now()
    this.link?.send(K.hello,{v:PROTOCOL,f:FINGERPRINT,name:this.app.name,look:this.app.look})
    this.app.onChange()
  }
  private async handle(kind:K,data:unknown){
    if(this.done)return
    switch(kind){
      case K.welcome:this.self=(data as Payload[K.welcome]).seat;break
      case K.key:await this.rekey(data as Key);break
      case K.events:{
        const d=data as Payload[K.events]
        if(d.e!==this.epoch)this.resync('epoch')
        else this.events.push({t:d.t,ops:d.ops})
        break
      }
      case K.roster:
        this.members=data as Member[]
        this.roster()
        break
      case K.note:this.app.notify((data as Payload[K.note]).text);break
      case K.flag:{
        const d=data as Payload[K.flag]
        if(d.seat!==this.self)this.on.flag?.(d.seat,d.at)
        break
      }
      case K.emote:{
        const d=data as Payload[K.emote]
        if(d.seat!==this.self)this.on.emote?.(d.seat,d.id)
        break
      }
      case K.away:
        this.away=(data as Payload[K.away]).on
        this.app.onChange()
        break
      case K.bye:this.end((data as Payload[K.bye]).why);break
      case K.design:{
        const d=data as Payload[K.design]
        this.designs.set(d.id,d.blueprint)
        this.mirror?.designs.set(d.id,d.blueprint)
        this.known.add(d.id)
      }
    }
  }
  // Section 4.10.
  private async rekey(k:Key){
    this.epoch=-1
    let scene=this.scene
    if(!scene||scene.id!==k.map){
      this.app.loading(true)
      try{
        const old=scene
        scene=await this.app.build(k.map,(b,p)=>{
          const echo=new Echo(b,p,o=>this.order(o))
          echo.intern=x=>this.intern(x)
          echo.designs=id=>this.designs.get(id)
          this.echo=echo
          return echo
        })
        if(old){
          if(this.app.drop)this.app.drop(old)
          else old.bay.dispose()
        }
      }finally{this.app.loading(false)}
      if(this.done){
        this.scene=scene
        return
      }
    }
    this.scene=scene
    for(const [id,b] of k.designs){
      this.designs.set(id,b)
      this.known.add(id)
    }
    this.self=k.seat
    scene.ear=k.seat
    const mirror=new Mirror(scene,k.seat)
    for(const [id,b] of this.designs)mirror.designs.set(id,b)
    mirror.key(k)
    this.mirror=mirror
    const last=this.predict
    this.predict=new Predict(scene,this.echo as Echo)
    if(last)this.predict.follow(last)
    this.members=k.roster
    this.roster()
    this.epoch=k.e
    this.events=[]
    this.acked.clear()
    this.ackPkt=0xffff
    this.any=false
    this.headClock=-Infinity
    this.missing=0
    this.clock.cut()
    this.state='live'
    this.app.onChange()
  }
  private roster(){
    const {scene,mirror}=this
    if(!scene||!mirror)return
    mirror.seats(this.members.map(m=>m.seat))
    for(const m of this.members){
      const i=mirror.swap(m.seat)
      scene.looks[i]=m.look
      const p=scene.timeline.seats[i]
      if(i&&p)p.look=m.look
    }
    this.app.onChange()
  }
  private got(b:Uint8Array){
    const now=this.now()
    this.heard=now
    this.meter.in+=b.length
    let t:number
    try{t=type(b)}catch{return}
    if(t===3){
      const p=readPing(b)
      this.fast(writePing(4,p.id,p.sent))
      return
    }
    if(t===4)return this.rtt.got(readPing(b).id,now)
    const {mirror}=this
    // A slice from another epoch is never read, so it is never acked.
    if(t!==1||!mirror||this.epoch<0||b[1]!==(this.epoch&255))return
    let s:ReturnType<typeof readSlice>
    try{s=readSlice(b,(id,pkt)=>mirror.base(id,pkt))}catch{return this.resync('decode')}
    this.clock.sample(now,s.h.clock)
    mirror.ingest(s,now)
    this.count(s.h.pkt)
    if(s.missing){
      if(++this.missing>30)this.resync('missing')
    }else{
      this.missing=0
      this.ack(s.h.pkt)
    }
    if(s.head)this.head(s.h,s.head)
  }
  private head(h:Header,head:Head){
    if(h.clock<this.headClock)return
    this.headClock=h.clock
    if(head.flags!==this.flags){
      this.flags=head.flags
      this.app.onChange()
    }
    const {scene,predict,echo}=this
    if(!scene||!predict||!echo)return
    scene.timeline.active=!!(head.flags&4)
    // Paused, rewinding or solo.
    predict.suspended=!!(head.flags&13)
    predict.jitter=this.clock.jitter
    predict.self(head.self,head.time)
    const own=head.seats.find(s=>s.seat===this.self)
    if(own)echo.adopt(own.wield,this.now())
    if(head.self.jolt)this.on.jolt?.(head.self.jolt)
  }
  private ack(pkt:number){
    const a=this.acked
    a.add(pkt)
    if(!this.any||((pkt-this.ackPkt)&0xffff)<0x8000){
      this.ackPkt=pkt
      this.any=true
    }
    if(a.size>64)for(const x of a)if(((this.ackPkt-x)&0xffff)>32)a.delete(x)
  }
  private acks(){
    let bits=0
    for(let i=0;i<32;i++)if(this.acked.has((this.ackPkt-1-i)&0xffff))bits|=1<<i
    return {ackPkt:this.ackPkt,ackBits:bits>>>0}
  }
  private dupe(e:Effect){
    if(e.by!==this.self)return false
    if(e.act!==undefined)return !!this.echo?.played(e.act,e.kind)
    return !this.predict?.passive&&QUIET.has(e.kind)
  }
  private send(p:InputPacket){
    this.fast(writeInput(p))
  }
  private fast(b:Uint8Array){
    if(this.link?.fast(b))this.meter.out+=b.length
  }
  private count(pkt:number){
    const m=this.meter
    m.got++
    if(m.lo<0)m.lo=m.hi=pkt
    else if(((pkt-m.hi)&0xffff)<0x8000)m.hi=pkt
    else if(((m.lo-pkt)&0xffff)<0x8000)m.lo=pkt
  }
  private tick(now:number){
    const m=this.meter
    if(now-m.t>=1000){
      const span=now-m.t
      m.kbpsIn=m.in*8/span
      m.kbpsOut=m.out*8/span
      m.loss=m.lo<0?0:Math.max(0,1-m.got/(((m.hi-m.lo)&0xffff)+1))
      Object.assign(m,{t:now,in:0,out:0,got:0,lo:-1,hi:-1})
    }
    if(this.state!=='connecting'&&this.state!=='live')return
    if(now>=this.nextPing){
      const id=this.pings
      this.pings=(id+1)&0xffff
      this.rtt.sent(id,now)
      this.fast(writePing(3,id,now))
      this.nextPing=now+PING
    }
    if(now-this.heard>(this.away||this.flags&2?30e3:5e3))this.end('timeout')
  }
  private resync(why:string){
    const now=this.now()
    if(this.epoch<0||now-this.lastResync<2000)return
    this.lastResync=now
    this.link?.send(K.resync,{e:this.epoch,why})
  }
  // Blueprints travel once; later placements name them by id.
  private intern(b:Blueprint){
    const id=fnv1a(JSON.stringify(b))
    this.designs.set(id,b)
    this.mirror?.designs.set(id,b)
    if(!this.known.has(id)){
      this.known.add(id)
      this.link?.send(K.design,{id,blueprint:b})
    }
    return id
  }
  private end(why:string){
    if(this.done)return
    this.done=true
    if(this.state!=='failed')this.state='ended'
    this.link?.close(why)
    this.on.end?.(why)
    this.app.onChange()
  }
}
