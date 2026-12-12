import R from '@dimforge/rapier3d-compat'
import type { Quaternion, Vector3 } from 'three'
import { gear, ribs } from '../objects/avionFrame'
import { SEA_LEVEL } from '../world-contract'
import type { Bay } from './bay'
import { approach, clamp, down, forward, right, rotation, STEP, up, v } from './kit'
import type { Controls } from './types'
import type { Ride } from './vehicles'

export function avionShapes():[R.ColliderDesc,number][]{
  const outline:number[]=[]
  for(const {z,width,y,height} of ribs)for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    outline.push(width*Math.sin(a),y+height*Math.cos(a),z)
  }
  const hull=R.ColliderDesc.convexHull(new Float32Array(outline))
  if(!hull)throw new Error('Invalid airframe')
  const box=R.ColliderDesc.roundCuboid
  const shapes:[R.ColliderDesc,number][]=[
    [hull,.455],
    [R.ColliderDesc.cylinder(.258,.553).setRotation(rotation([Math.PI/2,0,0])).setTranslation(0,.062,-2.141),.2],
    [box(1.444,.037,.393,.021).setTranslation(0,.126,2.945),.037],
    [box(.044,.441,.351,.023).setTranslation(0,.525,3.051),.014],
  ]
  for(const s of [-1,1]){
    shapes.push([box(2.31,.058,.638,.03).setTranslation(s*2.325,1.396,-.621).setRotation(rotation([0,-s*.032,s*.035])),.045])
    shapes.push([box(1.982,.047,.571,.024).setTranslation(s*2.0,-.209,-.318).setRotation(rotation([0,-s*.041,s*.041])),.045])
  }
  for(const {x,y,z,r} of gear){
    const edge=x?.042:.014
    const tire=R.ColliderDesc.roundCylinder((x?.091:.042)-edge,r-edge,edge)
    shapes.push([tire.setRotation(rotation([0,0,Math.PI/2])).setTranslation(x,y,z),x?.05:.014])
  }
  return shapes
}

export function driveAvion(bay:Bay,ride:Ride,c:Controls,active:boolean,q:Quaternion,velocity:Vector3){
  const {p}=ride,{body,spec}=p
  const pos=v(body.translation()),spin=v(body.angvel())
  const nose=v(forward).applyQuaternion(q),span=v(right).applyQuaternion(q),upward=v(up).applyQuaternion(q)
  const speed=velocity.dot(nose),slip=velocity.dot(span),normal=velocity.dot(upward)
  const airspeed=clamp(speed,0,58)
  const horizon=v().set(Math.cos(ride.yaw),0,-Math.sin(ride.yaw))
  const pitch=Math.asin(clamp(nose.y,-1,1)),bank=Math.atan2(-span.y,upward.y)
  const g=Math.max(0,-bay.world.gravity.y)
  const brake=c.brake||c.forward<0,boost=ride.boosting&&!brake
  const power=brake?0:Math.max(0,c.forward)
  const floor=bay.cast(pos,down,56,body)
  const gap=Math.min(pos.y-SEA_LEVEL,floor?.distance??Infinity)
  ride.ground=0
  for(const [i,w] of gear.entries()){
    const wheel=ride.wheels[i]
    const center=v(w).applyQuaternion(q).add(pos)
    const contact=gap<4&&bay.cast(center,down,w.r+.067,body)
    if(contact&&contact.normal.y>.44){
      ride.ground++
      wheel.spin-=speed*STEP/w.r
    }
    wheel.turn=w.x?0:ride.ground?c.side*.38:0
  }
  const rolling=ride.ground>0
  ride.air=rolling?0:ride.air+STEP
  ride.throttle=power
  ride.reverse=speed<-.5
  ride.boosting=boost
  ride.rpm=approach(ride.rpm,active?.116+power*(boost?.884:.68)+Math.min(.102,airspeed*.0031):airspeed*.01,5.6,STEP)
  ride.spin+=ride.rpm*108*STEP

  // One stick commands coordinated turns. The banked lift vector bends
  // the flight path and the fin weathervanes into the relative airflow.
  const margin=clamp((airspeed-16)/6.7,.1,1)
  const rollLimit=.94*clamp((gap-1.9)/6,0,1)*margin
  const radius=Math.hypot(pos.x,pos.z)
  const courseHome=Math.atan2(-pos.dot(horizon),pos.x*Math.sin(ride.yaw)+pos.z*Math.cos(ride.yaw))
  const recover=clamp((radius-229)/41,0,1)
  const turn=c.side*(1-recover)+clamp(courseHome*1.5,-1,1)*recover
  const targetBank=turn*rollLimit
  const authority=clamp((airspeed-4)/13,0,1)
  const climbing=power>0&&!c.down
  const fade=clamp((gap-1.35)/(climbing?5:9.5),0,1)
  const cruise=Math.max((25-gap)*.31,clamp((radius-169)/64,0,1)*(56-pos.y)*.25)
  const ascent=climbing?(c.jump?(boost?12.4:9):clamp(cruise,0,6.3)):0
  const descent=c.down?6.6:brake?5.3:power?0:4.15
  const climb=Math.min(ascent*margin-descent*(.21+fade*.79),(160-pos.y)*.45)
  const trim=clamp((g/(Math.max(14,airspeed)**2*Math.max(.62,Math.cos(bank)))-.014)/.128,-.06,.213)
  const flyingPitch=Math.asin(clamp(climb/Math.max(17,airspeed),-.42,.42))+trim
  const launchPitch=climbing?.185+clamp((airspeed-14)*.017,0,.075):clamp(trim+.029,.058,.191)
  const desiredPitch=clamp(launchPitch+(flyingPitch-launchPitch)*fade,-.37,.484)
  const flight=clamp((gap-1.3)/1.9,0,1)
  const yawAir=-Math.tan(clamp(bank,-1.05,1.05))*g/Math.max(15,airspeed)-slip*.105
  const yawGround=-c.side*.94*clamp(speed*.28,-1,1)/(1+.053*Math.abs(speed))
  const yaw=yawGround+(yawAir-yawGround)*flight
  const pitchRate=spin.dot(horizon),yawRate=spin.y,rollRate=spin.dot(nose)-yawRate*nose.y
  const rollTorque=clamp((targetBank-bank)*38-rollRate*12,-21,21)
  const pitchTorque=clamp((desiredPitch-pitch)*32-pitchRate*10,-14,14)
  const yawTorque=clamp((yaw-yawRate)*16,-12,12)
  const mass=STEP*spec.mass
  const moment=v(nose).multiplyScalar(rollTorque*authority)
    .addScaledVector(horizon,pitchTorque*authority)
    .addScaledVector(up,yawTorque*(rolling?1:authority))
  body.applyTorqueImpulse(moment.multiplyScalar(mass),active)
  ride.steer=approach(ride.steer,turn,8,STEP)
  ride.elevator=approach(ride.elevator??0,clamp((desiredPitch-pitch)*4-pitchRate*.44,-1,1),10,STEP)

  // Resolve lift perpendicular to the flow. Past the stall the fabric
  // still produces drag but loses most of its useful lift.
  const alpha=Math.atan2(-normal,Math.max(1,airspeed))
  const attached=clamp(1.49-Math.abs(alpha)*2.1,.15,1)
  const lift=clamp(airspeed**2*(.014+.128*clamp(alpha,-.21,.28))*attached,-18,36)
  const drag=(.0037+power*.0015)*ride.speed**2+Math.abs(lift)*(.009+Math.abs(alpha)*.23)+(brake?.023*ride.speed:0)
  const force=v(span).cross(velocity).normalize().multiplyScalar(lift)
  const thrust=power*(boost?12.5:8.65)*(1-clamp(airspeed/105,0,.78))*(.67+.33*p.health)
  force.addScaledVector(nose,thrust).addScaledVector(v(velocity).normalize(),-drag)
  force.addScaledVector(span,clamp(-slip*(rolling?9:.17*airspeed),-24,24))
  if(rolling){
    const decel=brake?12:power?.24:1.75
    force.addScaledVector(nose,-clamp(speed*3,-decel,decel))
  }
  body.applyImpulse(force.multiplyScalar(mass),active)
}
