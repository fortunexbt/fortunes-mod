import type { Vector3 } from 'three'
import type { World } from '../locations'
import { type Explorer, type Gait, GAIT_KEYS } from '../sim/explorer'
import { clamp, STEP, v, type XYZW } from '../sim/kit'
import type { Controls } from '../sim/types'
import { Pace } from './clock'
import type { Echo } from './echo'
import type { Deed, Grip, Input, InputPacket, Self, WireOrder } from './wire'

const MS=1000/60,TAU=Math.PI*2
const FLAGS=new Set<string>(['grounded','swimming','jumpReady'])
// The numbers the host decodes, so both sides step on the same input.
const q127=(x:number)=>clamp(Math.round(x*127),-127,127)/127
const qyaw=(a:number)=>((Math.round(a/TAU*65536)&0xffff)<<16>>16)*TAU/65536
const qpitch=(a:number)=>clamp(Math.round(a*1e4),-32768,32767)/1e4

// Self.mode and SeatRec share these bits: flying, swimming, grounded, riding, tumbling, cockpit.
export const mode=(p:Explorer)=>(p.flying?1:0)|(p.swimming?2:0)|(p.grounded?4:0)|(p.fleet.current?8:0)|(p.tumbling?16:0)|(p.cockpit?32:0)
export function gait(xs:readonly number[]):Gait{
  const g:Record<string,number|boolean>={}
  GAIT_KEYS.forEach((k,i)=>{g[k]=FLAGS.has(k)?!!xs[i]:xs[i]??0})
  return g as Gait
}

type Past={n:number;c:Controls;yaw:number;pitch:number;fly:boolean;at?:Vector3;mode:number}

// Section 4.9: the guest's own explorer runs ahead of the host on local input and
// replays its unacknowledged inputs whenever the host's result disagrees.
export class Predict{
  readonly pace=new Pace()
  jitter=0
  // Host paused, rewinding or solo: the own seat is interpolated instead.
  suspended=false
  private n=0
  private k=0
  private look=-1
  private acked=0
  private time=0
  private hist:(Past|undefined)[]=[]
  private deeds:Deed[]=[]
  private edge=false
  private acc=0
  private fresh=true
  private riding=false
  private reconciles=0
  private readonly sim:Vector3
  private readonly simPrev:Vector3
  private readonly offset=v()
  constructor(readonly scene:World,readonly echo:Echo){
    scene.player.predicted=true
    this.sim=scene.player.position.clone()
    this.simPrev=this.sim.clone()
  }
  // The host's seat keeps counting inputs and deeds across a rebuilt mirror.
  follow(o:Predict){
    this.n=o.n
    this.k=o.k
    this.look=o.look
    this.acked=o.acked
    this.time=o.time
    this.hist=o.hist
    this.deeds=o.deeds
  }
  get passive(){return this.riding||this.suspended}
  get stats(){return {reconciles:this.reconciles,offset:this.offset.length()}}
  order(o:WireOrder){
    const k=++this.k
    // It runs on the host before the next input's step, as it does here.
    this.deeds.push({k,n:this.n+1,o})
    return k
  }
  fly(){this.edge=true}
  frame(dt:number,send:(p:InputPacket)=>void,acks:()=>{ackPkt:number;ackBits:number},epoch:number){
    this.acc+=dt*1000*this.pace.scale
    for(let i=0;this.acc>=MS;i++){
      // After a long hitch the host has already repeated and dropped these ticks.
      if(i>=8){
        this.acc%=MS
        break
      }
      this.acc-=MS
      this.tick()
      send(this.packet(acks(),epoch))
    }
    this.show(dt)
  }
  self(s:Self,time:number){
    const full=this.n-((this.n-s.input)&0xffff)
    if(full<this.acked)return
    this.acked=full
    this.time=time
    const k=this.k-((this.k-s.deed)&0xffff)
    this.deeds=this.deeds.filter(d=>d.k>k)
    this.echo.acked=Math.max(this.echo.acked,k)
    this.pace.report(s.depth,this.jitter)
    const p=this.scene.player
    if(s.look!==(this.look&255)){
      this.look=s.look
      p.yaw=s.yaw
      p.pitch=s.pitch
      this.fresh=true
    }
    this.riding=!!(s.mode&24)
    if(this.passive){
      this.fresh=true
      return
    }
    const h=this.hist[full&63]
    if(this.fresh||h?.n!==full||!h.at)return this.reset(s,full)
    const e=h.at.distanceTo(v().fromArray(s.at))
    if(e>.01||(h.mode^s.mode)&7){
      this.reconcile(s,full)
      this.reconciles++
    }
    // A starved host repeats an input the guest never ran; the sub-millimetre drift
    // it leaves grows once the explorer moves, so it is replayed away before it shows.
    else if(e>1e-4)this.reconcile(s,full)
  }
  private get live(){return !this.passive&&!this.fresh}
  // Predicted time of input n; the host runs input Self.input at head.time.
  private at(n:number){return this.time+(n-this.acked)*STEP}
  private tick(){
    const {player:p,controls:c}=this.scene
    const n=++this.n
    const x:Past={n,c:{forward:q127(c.forward),side:q127(c.side),jump:c.jump,sprint:c.sprint,down:c.down,brake:c.brake,tip:!!c.tip},
      yaw:qyaw(p.yaw),pitch:qpitch(p.pitch),fly:this.edge,mode:0}
    this.edge=false
    this.hist[n&63]=x
    if(this.live){
      p.position.copy(this.sim)
      this.simPrev.copy(this.sim)
      this.run(x,false)
      this.sim.copy(p.position)
    }
    this.echo.step()
  }
  private run(x:Past,muted:boolean){
    const {player:p,bay:b}=this.scene,{time}=b,{yaw,pitch}=p
    b.time=this.at(x.n)
    b.muted=muted
    p.yaw=x.yaw
    p.pitch=x.pitch
    // Partner.step rounds an online seat the same way before its input.
    p.round()
    if(x.fly)p.toggleFlight()
    p.view(1)
    p.step(x.c)
    // The mirror never steps, so the capsule follows by hand.
    p.put(p.position)
    b.time=time
    b.muted=false
    p.yaw=yaw
    p.pitch=pitch
    x.at=p.position.clone()
    x.mode=mode(p)
  }
  private packet({ackPkt,ackBits}:{ackPkt:number;ackBits:number},epoch:number):InputPacket{
    const inputs:Input[]=[],first=Math.max(this.acked+1,this.n-7)
    for(let n=first;n<=this.n;n++){
      const x=this.hist[n&63] as Past,c=x.c
      inputs.push({forward:c.forward,side:c.side,yaw:x.yaw,pitch:x.pitch,
        bits:(c.jump?1:0)|(c.sprint?2:0)|(c.down?4:0)|(c.brake?8:0)|(c.tip?16:0)|(x.fly?32:0)})
    }
    const e=this.echo,grip:Grip={n:this.n,snap:e.snap}
    if(e.stamp)grip.stamp={yaw:e.stamp.yaw,pitch:e.stamp.pitch,depth:e.stamp.depth}
    if(e.held)grip.held={depth:e.depth,rot:e.targetRotation.toArray() as XYZW}
    return {epoch,ackPkt,ackBits,first,inputs,look:this.look&255,grip,deeds:this.deeds.slice(0,6)}
  }
  private reset(s:Self,full:number){
    const p=this.scene.player
    p.restore({location:s.at,velocity:s.vel,flying:!!(s.mode&1),yaw:p.yaw,pitch:p.pitch,ride:0,cockpit:p.cockpit})
    p.resume(gait(s.gait))
    this.replay(full)
    this.simPrev.copy(this.sim)
    this.offset.set(0,0,0)
    this.fresh=false
  }
  private reconcile(s:Self,full:number){
    const p=this.scene.player,before=this.shown()
    p.position.fromArray(s.at)
    p.velocity.fromArray(s.vel)
    const fly=!!(s.mode&1)
    if(p.flying!==fly){
      p.flying=fly
      p.body.setEnabled(!fly)
    }
    p.resume(gait(s.gait))
    this.replay(full)
    this.offset.add(before.sub(this.shown()))
  }
  private replay(full:number){
    const p=this.scene.player
    this.sim.copy(p.position)
    this.simPrev.copy(this.sim)
    for(let n=full+1;n<=this.n;n++){
      const x=this.hist[n&63]
      if(x?.n!==n)break
      this.simPrev.copy(this.sim)
      this.run(x,true)
      this.sim.copy(p.position)
    }
  }
  private shown(){return this.simPrev.clone().lerp(this.sim,this.acc/MS).add(this.offset)}
  private show(dt:number){
    if(!this.live)return
    const o=this.offset,p=this.scene.player
    o.multiplyScalar(Math.exp(-15*dt))
    if(o.length()>2.5)o.set(0,0,0)
    p.previous.copy(this.shown())
    p.position.copy(p.previous)
    p.view(1)
  }
}
