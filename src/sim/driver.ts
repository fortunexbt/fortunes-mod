import type R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import type { Bay } from './bay'
import type { Item } from './catalog'
import { approach, clamp, down, forward, heading, quat, right, STEP, up, v, vec, zero } from './kit'
import type { Controls, Piece, Tie } from './types'
import type { Ride } from './vehicles'

type Axle={link:number;wheel:number;first:boolean;radius:number}
type Layout={
  ids:Set<number>
  jets:number[]
  bags:number[]
  wheels:Axle[]
}

export type Machine=Layout & {
  thrusters:number
  balloons:number
  axles:number
  lift:boolean
  vertical:Set<number>
  seq:number
  links:number
}

const isSeat=(item?:Item)=>item==='chair'||item==='toilet'||item==='cart'||item==='sofa'
const wheelSize=(item?:Item)=>item==='tire'?.47:item==='drum'?.42:0

// Use the very same connectivity rule for live builds and imported saves.
// The foundation cannot be a shortcut to a motor somewhere else on the map.
export function machineLayout(seat:number,item:(id:number)=>Item|undefined,ties:Iterable<Tie>):Layout|undefined {
  if(!isSeat(item(seat)))return
  const edges=new Map<number,Tie[]>()
  for(const tie of ties){
    if(tie.internal||tie.type==='wire'||!tie.a||!tie.b)continue
    for(const id of [tie.a,tie.b]){
      const list=edges.get(id)
      if(list)list.push(tie)
      else edges.set(id,[tie])
    }
  }
  const ids=new Set([seat])
  const jets:number[]=[],bags:number[]=[],wheels:Axle[]=[]
  for(const id of ids){
    const type=item(id)
    if(type==='thruster')jets.push(id)
    if(type==='buoy')bags.push(id)
    for(const tie of edges.get(id)??[]){
      ids.add(tie.a===id?tie.b:tie.a)
      if(tie.type!=='axle'||tie.a!==id)continue
      const first=wheelSize(type)>0
      const wheel=first?tie.a:tie.b
      const radius=wheelSize(item(wheel))
      if(radius)wheels.push({link:tie.id,wheel,first,radius})
    }
  }
  if(jets.length+bags.length+wheels.length)return {ids,jets,bags,wheels}
}

function layout(bay:Bay,p:Piece){
  if(!isSeat(p.spec.item)||bay.pieces.get(p.spec.id)!==p)return
  return machineLayout(p.spec.id,id=>bay.pieces.get(id)?.spec.item,Array.from(bay.ties.values(),link=>link.spec))
}

export const controlSeat=(bay:Bay,p:Piece)=>!!layout(bay,p)

export function startMachine(bay:Bay,p:Piece):Machine|undefined {
  const shape=layout(bay,p)
  if(!shape)return
  const {jets,bags,wheels}=shape
  const vertical=new Set<number>()
  const localUp=up.clone().applyQuaternion(p.body.rotation())
  for(const id of [...jets,...bags]){
    const device=bay.pieces.get(id)
    if(!device)continue
    device.controlled=true
    if(device.spec.item==='thruster'&&Math.abs(up.clone().applyQuaternion(device.body.rotation()).dot(localUp))>.74)
      vertical.add(id)
  }
  return {...shape,thrusters:jets.length,axles:wheels.length,balloons:bags.length,
    lift:!!(vertical.size+bags.length),vertical,links:bay.ties.size,seq:bay.seq}
}

function axle(bay:Bay,id:number){
  const link=bay.ties.get(id)
  if(link?.spec.type==='axle'&&link.joint?.isValid())return link.joint as R.RevoluteImpulseJoint
}

export function stopMachine(bay:Bay,machine:Machine){
  for(const id of [...machine.jets,...machine.bags]){
    const device=bay.pieces.get(id)
    if(device?.controlled)device.controlled=device.powered=false
  }
  for(const wheel of machine.wheels)axle(bay,wheel.link)?.configureMotorVelocity(0,0)
}

function wheels(bay:Bay,m:Machine,c:Controls,ride:Ride,side:Vector3){
  let ground=0
  for(const w of m.wheels){
    const tire=bay.pieces.get(w.wheel)
    const motor=axle(bay,w.link)
    const axes=bay.ties.get(w.link)?.spec.axes
    if(!tire||!motor||!axes)continue
    // Either end may have been clicked first and either side of the wheel
    // can supply its axis. Express forward rolling in that joint's frame.
    const axis=vec(axes[w.first?0:1]).applyQuaternion(tire.body.rotation())
    const sense=(w.first?1:-1)*Math.sign(axis.dot(side))
    const offset=v(tire.body.translation()).sub(ride.p.body.translation()).dot(side)
    const differential=clamp(offset,-1.2,1.2)*ride.steer*4.6
    const speed=c.forward*(ride.boosting?16:11.5)-differential
    const target=c.brake?0:clamp(speed/w.radius,-34,34)*sense
    motor.setMotorMaxForce(ride.boosting?350:235)
    motor.configureMotorVelocity(target,c.brake?28:Math.abs(target)>.1?7.2:.67)
    if(target||c.brake)tire.body.wakeUp()
    if(bay.cast(tire.body.translation(),down,w.radius+.09,tire.body,collider=>{
      const piece=bay.bodyPiece(collider)
      return !piece||!m.ids.has(piece.spec.id)
    }))ground++
  }
  return ground
}

export function driveMachine(bay:Bay,m:Machine,c:Controls,ride:Ride){
  const {p}=ride
  const pos=v(p.body.translation()),q=quat(p.body.rotation())
  const basis=heading(ride.yaw)
  const front=forward.clone().applyQuaternion(basis),side=right.clone().applyQuaternion(basis)
  const vel=v(p.body.linvel())
  const speed=vel.dot(front)
  ride.steer=approach(ride.steer,c.side,7,STEP)
  ride.reverse=speed<-.35||c.forward<0&&speed<.25
  const throttle=c.brake?0:c.forward
  const climb=m.lift?Number(c.jump)-Number(c.down):0
  ride.ground=wheels(bay,m,c,ride,side)
  if(!m.axles){
    const ground=bay.cast(pos,down,p.spec.size[1]*.5+.24,p.body,other=>!m.ids.has(bay.bodyPiece(other)?.spec.id??0))
    ride.ground=ground?1:0
  }
  ride.air=ride.ground?0:ride.air+STEP
  ride.rpm=approach(ride.rpm,Math.max(Math.abs(throttle),Math.abs(climb),Math.abs(ride.steer)*.57),7,STEP)

  const center=v(),spin=v()
  const frame:Piece[]=[]
  let mass=0,frameMass=0,vertical=0
  for(const id of m.ids){
    const part=bay.pieces.get(id)
    if(!part?.body.isDynamic())continue
    const kg=part.spec.mass
    mass+=kg
    vertical+=kg*part.body.linvel().y
    if(part.spec.item==='buoy'||m.wheels.some(w=>w.wheel===id))continue
    frame.push(part)
    frameMass+=kg
    center.addScaledVector(part.body.worldCom(),kg)
    spin.addScaledVector(part.body.angvel(),kg)
  }
  if(!frameMass)return
  center.divideScalar(frameMass)
  const gravity=Math.max(0,-bay.world.gravity.y)
  const envelope=m.balloons*31*12.4
  const capacity=envelope+m.vertical.size*2220
  const rise=climb>0?(ride.boosting?9:6):5
  const lift=clamp(mass*(gravity+clamp((climb*rise-vertical/mass)*2.6,-14,9)),0,capacity)
  const share=capacity?lift/capacity:0
  for(const id of m.bags){
    const bag=bay.pieces.get(id)
    if(!bag)continue
    bag.powered=share>0
    bag.body.applyImpulse({x:0,y:share*31*12.4*STEP,z:0},true)
  }
  for(const id of m.jets){
    const jet=bay.pieces.get(id)
    if(!jet)continue
    jet.powered=!!throttle||m.vertical.has(id)&&share>0
    if(m.vertical.has(id))jet.body.applyImpulse({x:0,y:share*2220*STEP,z:0},true)
  }

  // Vector the thrust through the frame's centre of mass. Heavy machinery
  // needs more fans, and the lift from a balloon still passes down its rope.
  const force=(m.thrusters-m.vertical.size)*2220+m.vertical.size*1450+envelope*.26
  const limit=Math.min(ride.boosting?26:18,force/mass*(ride.boosting?1.37:1))
  const maxSpeed=m.thrusters?(ride.boosting?31:20):10
  const surge=clamp((throttle*maxSpeed-speed)*(throttle||c.brake?2.45:.61),-limit,limit)
  const lateral=clamp(-vel.dot(side)*3,-limit*.7,limit*.7)
  const acceleration=front.multiplyScalar(surge).addScaledVector(side,lateral)
  spin.divideScalar(frameMass)
  const angular=up.clone().applyQuaternion(q).cross(up).multiplyScalar(23).addScaledVector(spin,-5.7)
  const turn=-ride.steer*(1.71-Math.min(.8,ride.speed*.036))
  // A flat sled has to overcome the friction of its whole underside. A
  // gondola has none of that resistance and needs gentler corrections.
  const gain=m.lift?7:m.axles?16:11+Math.abs(ride.steer)*17
  angular.y=(turn-spin.y)*gain
  angular.clampLength(0,m.lift?19:m.axles?22:38)
  for(const part of frame){
    const {body,spec}=part
    const radius=v(body.worldCom()).sub(center)
    const correction=angular.clone().cross(radius).clampLength(0,16)
    const impulse=correction.add(acceleration).multiplyScalar(spec.mass*STEP)
    body.applyImpulse(impulse,true)
    const inertia=body.effectiveAngularInertia()
    const {x,y,z}=angular
    body.applyTorqueImpulse({
      x:(inertia.m11*x+inertia.m12*y+inertia.m13*z)*STEP,
      y:(inertia.m21*x+inertia.m22*y+inertia.m23*z)*STEP,
      z:(inertia.m31*x+inertia.m32*y+inertia.m33*z)*STEP,
    },true)
  }
}

export function rightMachine(bay:Bay,m:Machine,ride:Ride){
  const parts=Array.from(m.ids,id=>bay.pieces.get(id)).filter((p):p is Piece=>!!p)
  if(parts.some(p=>p.body.isFixed()))return false
  for(const {spec} of bay.ties.values()){
    if(!spec.a&&m.ids.has(spec.b)||!spec.b&&m.ids.has(spec.a))return false
  }
  const origin=v(ride.p.body.translation())
  const turn=heading(ride.yaw).multiply(quat(ride.p.body.rotation()).invert())
  const floor=bay.cast(origin,down,16,ride.p.body,c=>!m.ids.has(bay.bodyPiece(c)?.spec.id??0))
  const poses=parts.map(p=>{
    const rotation=turn.clone().multiply(quat(p.body.rotation()))
    const offset=v(p.body.translation()).sub(origin).applyQuaternion(turn)
    const y=up.clone().applyQuaternion(rotation.clone().invert())
    const size=p.spec.size
    const half=(Math.abs(y.x)*size[0]+Math.abs(y.y)*size[1]+Math.abs(y.z)*size[2])*.5
    return {p,rotation,offset,base:offset.y-half}
  })
  const bottom=Math.min(...poses.map(o=>o.base))
  origin.y=Math.max(origin.y+.7,(floor?.point.y??origin.y-2)+.32-bottom)
  for(const {p,rotation,offset} of poses){
    p.previous.copy(offset).add(origin)
    p.prevRot.copy(rotation)
    p.body.setTranslation(p.previous,true)
    p.body.setRotation(rotation,true)
    p.body.setLinvel(zero,true)
    p.body.setAngvel(zero,true)
  }
  return true
}
