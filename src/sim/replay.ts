import type { Snapshot, Timeline } from './record'
import type { Explorer, PilotState } from './explorer'
import type { Effect } from './types'
import type { Ride } from './vehicles'
import { clamp, mix, v } from './kit'

export type Cue={time:number;event:Effect}
export type Movement=Pick<Explorer,'grounded'|'swimming'|'stride'|'lean'|'verticalOffset'|'bob'|'landing'>
export type Drive=Pick<Ride,'speed'|'steer'|'spin'|'boosting'|'slipping'|'travel'|'reverse'|'ground'|'rpm'|'throttle'|'elevator'> & {
  wheels:{spin:number;turn:number;center:number}[]
}
export type Pose=Movement & {drive?:Drive}
// poses[i] belongs to crew[i], seat i+2.
export type Take=Snapshot & {first:Pose;second?:Pose;poses?:(Pose|null)[];effects:Cue[]}

export function pose(p:Explorer):Pose{
  const {grounded,swimming,stride,lean,verticalOffset,bob,landing}=p
  const stance:Pose={grounded,swimming,stride,lean,verticalOffset,bob,landing}
  const ride=p.fleet.current
  if(ride){
    const {speed,steer,spin,boosting,slipping,travel,reverse,ground,rpm,throttle,elevator,wheels}=ride
    stance.drive={speed,steer,spin,boosting,slipping,travel,reverse,ground,rpm,throttle,elevator,
      wheels:wheels.map(({spin,turn,center})=>({spin,turn,center}))}
  }
  return stance
}

// Only the rewind buffer keeps the performance. Files on disk are still plain snapshots.
export function take(scene:Timeline,effects:Cue[]):Take{
  const frame:Take={...scene.snapshot(),first:pose(scene.user),second:scene.guest&&pose(scene.guest.player),effects}
  if(frame.crew)frame.poses=frame.crew.map((pilot,i)=>{
    const p=scene.seats[i+2]
    return pilot&&p?pose(p.player):null
  })
  return frame
}

export function drive(ride:Ride,a:Drive,b:Drive,k:number){
  for(const key of ['speed','steer','spin','slipping','travel','ground','rpm'] as const)ride[key]=mix(a[key],b[key],k)
  ride.boosting=b.boosting
  ride.reverse=b.reverse
  ride.throttle=mix(a.throttle??0,b.throttle??0,k)
  ride.elevator=mix(a.elevator??0,b.elevator??0,k)
  for(const [i,w] of ride.wheels.entries()){
    if(!a.wheels[i]||!b.wheels[i])continue
    for(const key of ['spin','turn','center'] as const)w[key]=mix(a.wheels[i][key],b.wheels[i][key],k)
  }
}
export function perform(p:Explorer,from:PilotState,to:PilotState,a:Pose,b:Pose,k:number){
  p.previous.fromArray(from.location)
  if(from.tumble!==to.tumble||from.ride!==to.ride||p.previous.distanceToSquared(p.position)>13*13){
    p.previous.copy(p.position)
    k=1
  }
  const delta=to.yaw-from.yaw
  p.yaw=from.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*k
  p.pitch=mix(from.pitch,to.pitch,k)
  p.velocity.fromArray(from.velocity).lerp(v().fromArray(to.velocity),k)
  p.grounded=b.grounded
  p.swimming=b.swimming
  for(const name of ['stride','lean','verticalOffset','bob','landing'] as const)p[name]=mix(a[name],b[name],k)
  const ride=p.fleet.current
  if(ride&&b.drive)drive(ride,from.ride===to.ride&&a.drive||b.drive,b.drive,k)
  p.view(k)
}

const epsilon=.000001
// The reader only writes to a separate, unstepped stage. The live Rapier
// bodies, undo list, input state and the passenger's seat are never sought.
export class Replay {
  readonly start:number
  readonly length:number
  readonly effects:Cue[]
  readonly channels:number[]
  private index=-1
  private stage?:Timeline
  constructor(private frames:Take[]){
    if(!frames.length)throw Error('Empty take')
    this.start=frames[0].world.time
    this.length=frames[frames.length-1].world.time-this.start
    this.effects=frames.flatMap(f=>f.effects).filter(e=>e.time>=this.start)
    const channels=new Set<number>()
    for(const {world} of frames)for(const {spec,state} of world.bodies){
      if(spec.item==='camera'&&state[14])channels.add(spec.dial??0)
    }
    this.channels=[...channels].sort((a,b)=>a-b)
  }
  cues(from:number,to:number,emit:(event:Effect)=>void){
    const start=this.start+from+epsilon,end=this.start+to+epsilon
    if(end<=start)return
    let i=0,hi=this.effects.length
    while(i<hi){
      const mid=(i+hi)>>>1
      if(this.effects[mid].time>start)hi=mid
      else i=mid+1
    }
    for(;i<this.effects.length&&this.effects[i].time<=end;i++)emit(this.effects[i].event)
  }
  seek(stage:Timeline,offset:number){
    const time=this.start+clamp(offset,0,this.length)
    let i=0,hi=this.frames.length-1
    while(i<hi){
      const mid=(i+hi)>>>1
      if(this.frames[mid].world.time>=time-epsilon)hi=mid
      else i=mid+1
    }
    const a=this.frames[Math.max(i-1,0)],b=this.frames[i]
    const span=b.world.time-a.world.time
    const alpha=span>epsilon?clamp((time-a.world.time)/span,0,1):1
    if(i!==this.index||this.stage!==stage){
      stage.project(b)
      this.index=i
      this.stage=stage
      if(i)for(const {spec,state,forks} of a.world.bodies){
        const p=stage.bay.pieces.get(spec.id)
        if(!p||p.spec.item!==spec.item||!p.body.isDynamic())continue
        p.previous.fromArray(state)
        p.prevRot.fromArray(state,3)
        if(p.fork&&forks){
          p.fork.prevHeight=forks[0]
          p.fork.prevAngle=forks[1]
        }
      }
    }
    stage.bay.time=time
    perform(stage.user,a.pilot,b.pilot,a.first,b.first,alpha)
    if(stage.guest&&a.guest&&b.guest&&a.second&&b.second)
      perform(stage.guest.player,a.guest,b.guest,a.second,b.second,alpha)
    for(const [i,to] of b.crew?.entries()??[]){
      const p=stage.seats[i+2],from=a.crew?.[i],x=a.poses?.[i],y=b.poses?.[i]
      if(p&&from&&to&&x&&y)perform(p.player,from,to,x,y,alpha)
    }
    return {alpha,time}
  }
}
