import { type Quaternion, Vector3 } from 'three'
import { clamp, down, forward, right, STEP, up, v, approach, quat, heading } from './kit'
import type { Bay } from './bay'
import type { Controls, Hit, Piece } from './types'
import { neutral } from './types'
import { gear } from '../objects/avionFrame'
import { driveAvion } from './avion'
import { driveLaunch } from './launch'
import { driveable } from './catalog'
import { controlSeat, driveMachine, type Machine, rightMachine, startMachine, stopMachine } from './driver'
import { SEA_LEVEL } from '../world-contract'

export type Wheel = {
  x:number
  z:number
  spin:number
  turn:number
  center:number
  skid:Vector3|null
}
export type Ride = {
  p:Piece
  machine?:Machine
  wheels:Wheel[]
  speed:number
  spin:number
  steer:number
  boosting:boolean
  reverse:boolean
  slipping:number
  ground:number
  travel:number
  yaw:number
  lastSkid:number
  air:number
  rpm:number
  throttle?:number
  elevator?:number
}

export function yawOf(orientation:Quaternion) {
  const facing=forward.clone().applyQuaternion(orientation)
  return Math.atan2(-facing.x,-facing.z)
}

function register(p:Piece,machine?:Machine):Ride {
  const wheels:Wheel[]=[]
  const estate=p.spec.item==='wagon'
  const axle=p.fork?.825:estate?1.35:1.22
  if(p.spec.item==='avion')for(const {x,y,z} of gear)wheels.push({x,z,turn:0,spin:0,center:y,skid:null})
  else if(!machine&&p.spec.item!=='launch')for(const z of [-axle,axle]){
    const track=p.fork?(z<0?.566:.521):estate?.736:1
    const center=p.fork?(z<0?-.369:-.451):estate?-.376:-.38
    for(const x of [-track,track])wheels.push({x,z,turn:0,spin:0,center,skid:null})
  }
  return {p,machine,wheels,speed:0,spin:0,steer:0,boosting:false,reverse:false,slipping:0,ground:0,travel:0,yaw:yawOf(quat(p.body.rotation())),lastSkid:0,air:0,rpm:0}
}

export class Fleet {
  readonly rides:Map<number,Ride>
  readonly crew=new Set<Fleet>()
  readonly idle=neutral()
  driver=0
  constructor(readonly bay:Bay,private readonly primary?:Fleet){
    this.rides=primary?.rides??new Map()
    if(!primary)bay.onRemove.add(p=>{
      const ride=this.rides.get(p.spec.id)
      if(ride?.machine)stopMachine(bay,ride.machine)
      this.rides.delete(p.spec.id)
    })
  }
  occupied(id:number){
    const lead=this.primary??this
    for(const other of [lead,...lead.crew])if(other!==this&&(other.driver===id||other.current?.machine?.ids.has(id)))return true
    return false
  }
  private crewDrives(id:number){
    for(const other of this.crew)if(other.driver===id)return true
    return false
  }
  get current(){return this.rides.get(this.driver)}
  private changed(machine:Machine){
    return machine.links!==this.bay.ties.size||machine.seq!==this.bay.seq
  }
  get savedDriver(){
    const ride=this.current
    // A partner can cut the last motor loose before the driver's next step.
    if(!ride||ride.machine&&this.changed(ride.machine)&&!controlSeat(this.bay,ride.p))return 0
    return this.driver
  }
  mount(p:Piece,restoring=false){
    if(this.bay.pieces.get(p.spec.id)!==p||this.occupied(p.spec.id))return false
    if(this.driver)this.leave()
    if(!driveable(p.spec.item)){
      const machine=startMachine(this.bay,p)
      if(!machine)return false
      this.rides.set(p.spec.id,register(p,machine))
    }else if(!this.rides.has(p.spec.id))this.rides.set(p.spec.id,register(p))
    this.driver=p.spec.id
    if(!restoring){
      this.bay.pin(p,false)
      p.body.wakeUp()
      this.bay.effect('key',v(p.body.translation()))
    }
    return true
  }
  rightMachine(){
    const ride=this.current
    return ride?.machine?rightMachine(this.bay,ride.machine,ride):false
  }
  leave(){
    const ride=this.current
    if(ride?.machine){
      stopMachine(this.bay,ride.machine)
      this.rides.delete(this.driver)
    }
    this.driver=0
  }
  reset(){
    this.leave()
    if(this.primary)return
    for(const entry of this.rides.values())for (const w of entry.wheels)w.skid=null
    this.rides.clear()
  }
  step(input:Controls){
    const mounted=this.current
    if(mounted?.machine&&this.changed(mounted.machine)){
      stopMachine(this.bay,mounted.machine)
      mounted.machine=startMachine(this.bay,mounted.p)
      if(!mounted.machine)this.rides.delete(this.driver)
    }
    if(this.primary&&!this.driver)return
    for(const [id,p] of this.bay.pieces){
      // A shared fleet has a single suspension and drivetrain per vehicle.
      if(this.primary?id!==this.driver:this.crewDrives(id))continue
      if(!driveable(p.spec.item)&&!(id===this.driver&&this.current?.machine))continue
      let ride=this.rides.get(id)
      if(!ride){ride=register(p);this.rides.set(id,ride)}
      const active=this.driver===id
      const control=active?input:this.idle
      if(p.body.isFixed()||(!active&&p.body.isSleeping()))continue
      const boost=active&&control.sprint&&control.forward>0
        &&(p.spec.item!=='launch'||ride.ground>0&&!control.jump&&!control.brake)
      if(boost&&!ride.boosting&&p.spec.item!=='launch'&&p.spec.item!=='avion')this.bay.effect('boost',v(p.body.translation()),1,up,p)
      ride.boosting=boost
      const q=quat(p.body.rotation())
      ride.yaw=yawOf(q)
      const vel=v(p.body.linvel())
      ride.speed=vel.length()
      if(active)ride.travel+=ride.speed*STEP
      if(ride.machine){
        driveMachine(this.bay,ride.machine,control,ride)
        continue
      }
      if(p.spec.item==='avion'){
        driveAvion(this.bay,ride,control,active,q,vel)
        continue
      }
      if(p.spec.item==='launch'){
        driveLaunch(this.bay,ride,control,active,q,vel)
        continue
      }
      p.fork?.step(control)
      if(p.spec.item!=='jet')this.drive(ride,control,active,q,vel)
      else this.fly(ride,control,active,q,vel)
      if(active){
        const rpm=p.fork?.pump?Math.abs(p.fork.pump)*.29:0
        ride.rpm=approach(ride.rpm,rpm+Math.abs(control.forward)*.24+Math.min(1,ride.speed/(p.fork?8:34))*.62+(boost?.25:0),6,STEP)
      }
    }
  }
  private drive(ride:Ride,c:Controls,active:boolean,q:Quaternion,velocity:Vector3){
    const {p}=ride,{body,spec}=p
    const origin=v(body.translation())
    const Y=up.clone().applyQuaternion(q)
    const F=forward.clone().applyQuaternion(q)
    const estate=spec.item==='wagon'
    const lift=p.fork
    const fwdSpeed=velocity.dot(F)
    ride.reverse=fwdSpeed<-.24||c.forward<0&&fwdSpeed<.25
    const flatSpeed=Math.abs(fwdSpeed)
    const along=clamp(1-flatSpeed/52,.34,1)
    const steerTarget=lift?-c.side*.916/(1+flatSpeed*.14):-c.side*(estate?.19+.4*along:.26+.37*along)/(1+flatSpeed*.024)
    ride.steer=approach(ride.steer,steerTarget,estate?5.8:8.5,STEP)
    const clear=Y.clone().negate()
    const sprung=spec.mass*.25
    const slope=new Vector3()
    let count=0,maxSlip=0
    const traction=c.brake||(!lift&&c.jump)
    const motor=c.forward
    const speedLimit=lift?(motor<0?4.7:ride.boosting?9.1:6.2)*(1-.112*lift.height):
      (motor<0?(estate?11:16):ride.boosting?(estate?45:56):(estate?29:33))*(.65+.35*p.health)
    const braking=motor!==0&&fwdSpeed*motor<-.5
    const acceleration=lift?(braking?6.45:ride.boosting?5.3:3.75):braking?24:estate?(ride.boosting?16:8.2):ride.boosting?26:14.8
    const driveForce=acceleration*motor*clamp((speedLimit-flatSpeed)/(lift?1.7:7),braking?1:0,1)
    const cooldown=this.bay.time-ride.lastSkid
    // Sample all contacts first. A spring impulse changes the velocity at
    // every other hub, which would otherwise bias the car toward one side.
    const spin=v(body.angvel())
    const contacts:{w:Wheel;cast:Hit;relative:Vector3}[]=[]
    for(const w of ride.wheels){
      w.turn=lift?(w.z>0?-ride.steer:0):w.z<0?ride.steer:0
      const hub=new Vector3(w.x,.13,w.z).applyQuaternion(q).add(origin)
      const cast=this.bay.cast(hub,clear,estate?1.07:1.23,body,collider=>this.bay.bodyPiece(collider)?.spec.item!=='shard')
      if(!cast||cast.normal.dot(Y)<.32){
        w.center=approach(w.center,lift?(w.z<0?-.429:-.511):-.56,13,STEP)
        w.spin-=fwdSpeed*STEP/(lift?(w.z<0?.391:.309):estate?.326:.47)
        w.skid=null
        continue
      }
      const relative=v(body.velocityAtPoint(cast.point))
      const surface=cast.collider.parent()
      if(surface&&!surface.isFixed())relative.sub(surface.velocityAtPoint(cast.point))
      contacts.push({w,cast,relative})
    }
    for(const {w,cast,relative} of contacts){
      const front=w.z<0
      const radius=lift?(front?.391:.309):estate?.326:.47
      const {normal,point,distance}=cast
      w.center=lift?clamp(.13-(distance-radius),radius-.82,radius-.69):clamp(.13-(distance-radius),estate?-.526:-.61,estate?-.246:-.18)
      const compression=clamp((lift?.948:estate?.980:1.133)-distance,0,.52)
      const damper=clamp(relative.dot(normal),-15,11)
      const accel=clamp(lift?compression*214-damper*21:compression*84-damper*(damper>0?14.6:10.4),0,100)
      if(accel<.001)continue
      count++
      slope.add(normal)
      const normalImpulse=normal.clone().multiplyScalar(accel*sprung*STEP)
      body.applyImpulseAtPoint(normalImpulse,point,active)
      if(cast.piece?.body.isDynamic())cast.piece.body.applyImpulseAtPoint(normalImpulse.negate(),point,true)
      const axle=right.clone().applyAxisAngle(up,w.turn).applyQuaternion(q).projectOnPlane(normal).normalize()
      const alongRoad=new Vector3().crossVectors(normal,axle)
      const roll=relative.dot(alongRoad)
      const slip=relative.dot(axle)
      const lateral=lift?18:traction&&!front?2.45:front?13.5:15
      const grip=clamp(accel/12.4,.28,1.3)*(1-this.bay.settings.rain*.26)
      const sideForce=clamp(-slip*lateral,-18.5*grip,18.5*grip)
      const brake=lift?(traction?9:4.7):traction?27:active?1.45:7.7
      const coast=brake*(motor===0||traction?1:.13)
      const longForce=driveForce*grip-clamp(roll*(lift?12:5.5),-coast,coast)-roll*.065
      const tractionPoint=point.clone().addScaledVector(Y,lift?.657:estate?.291:.45)
      const force=alongRoad.clone().multiplyScalar(longForce).addScaledVector(axle,sideForce)
      body.applyImpulseAtPoint(force.multiplyScalar(sprung*STEP),tractionPoint,active)
      if(cast.piece?.body.isDynamic())cast.piece.body.applyImpulseAtPoint(force.negate(),point,true)
      const slide=clamp((Math.abs(slip)-1.75)*.26+(traction?Math.abs(roll)*.18:0)+(braking?.51:0),0,1)
      maxSlip=Math.max(maxSlip,slide)
      w.spin-=(traction&&!front?0:roll*STEP/radius)
      if((slide>.2||braking||ride.boosting&&ride.speed<11)&&ride.speed>3&&active){
        if(!w.skid)w.skid=point.clone()
        const len=point.distanceTo(w.skid)
        if(len>.23){
          if(len<2)this.bay.mark('rubber',w.skid.clone().lerp(point,.5),normal,.24,len+.095,point.clone().sub(w.skid),cast.piece)
          w.skid.copy(point)
          if(!front&&slide>.37&&cooldown>.088){
            this.bay.effect('skid',point,slide,normal,p)
            ride.lastSkid=this.bay.time
          }
        }
      } else w.skid=null
    }
    if(count){
      slope.normalize()
      const stabilizer=Y.clone().cross(slope).multiplyScalar(5.2)
      const torque=stabilizer.addScaledVector(F,-spin.dot(F)*.56)
      if(count>=3){
        const desired=Math.tan(ride.steer)*fwdSpeed/(lift?1.65:estate?2.7:2.63)
        const adjust=clamp(desired-spin.dot(Y),-1.6,1.6)
        torque.addScaledVector(Y,adjust*(traction?3.2:5.7))
      }
      body.applyTorqueImpulse(torque.multiplyScalar(spec.mass*STEP),false)
      body.applyImpulse(Y.clone().multiplyScalar(-Math.min(6,ride.speed**2*.0048)*spec.mass*STEP),false)
      ride.air=0
    }else{
      ride.air+=STEP
      if(active){
        const axis=right.clone().applyQuaternion(q)
        const torque=Y.clone().cross(up).multiplyScalar(6.5)
          .addScaledVector(axis,-c.forward*.56).addScaledVector(F,c.side*(estate?1.21:2.75)).addScaledVector(spin,-3.55)
        body.applyTorqueImpulse(torque.multiplyScalar(STEP*spec.mass),true)
        if(ride.boosting&&!lift)body.applyImpulse(F.multiplyScalar(5.75*STEP*spec.mass),true)
      }
    }
    ride.ground=count
    ride.slipping=maxSlip
  }
  private fly(ride:Ride,c:Controls,active:boolean,q:Quaternion,vel:Vector3){
    if(!active)return
    const {body,spec}=ride.p
    const pos=v(body.translation())
    const axes=heading(ride.yaw)
    const headingForward=forward.clone().applyQuaternion(axes)
    const headingRight=right.clone().applyQuaternion(axes)
    const spin=v(body.angvel())
    const hit=this.bay.cast(pos,down,4.35,body)
    const gap=Math.min(pos.y-SEA_LEVEL,hit?.distance??Infinity)
    const floor=clamp((1.8-gap)*3.2,0,6)
    const climb=(c.jump?1:0)-(c.down?1:0)
    const dy=(climb>0?14:11)*climb+floor+Math.sin(this.bay.time*1.95)*.14
    const vertical=clamp((dy-vel.y)*3.5,-24,31)+12.4*this.bay.settings.gravity
    const desired=c.forward*(ride.boosting?53:c.forward>0?31:14)*(.65+.35*ride.p.health)
    const front=clamp((desired-vel.dot(headingForward))*2.26,-18,ride.boosting?31:21)
    const side=clamp(-vel.dot(headingRight)*2.68,-29,29)
    const move=headingForward.clone().multiplyScalar(front).addScaledVector(headingRight,side).addScaledVector(up,vertical)
    if(c.brake)move.addScaledVector(vel,-1.65)
    const normal=up.clone().applyQuaternion(q)
    const bank=up.clone().addScaledVector(headingRight,c.side*.38).addScaledVector(headingForward,c.forward*.21).normalize()
    const rotation=normal.cross(bank).multiplyScalar(33)
    const yawTarget=-c.side*1.56
    rotation.x-=spin.x*8
    rotation.z-=spin.z*8
    rotation.y=(yawTarget-spin.y)*13.2
    body.applyTorqueImpulse(rotation.multiplyScalar(spec.mass*STEP),true)
    body.applyImpulse(move.multiplyScalar(spec.mass*STEP),true)
    ride.spin+=STEP*(16+ride.rpm*25)
    ride.air+=STEP
    ride.ground=0
  }
}
