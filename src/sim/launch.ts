import R from '@dimforge/rapier3d-compat'
import type { Quaternion, Vector3 } from 'three'
import { screwPoint, stations } from '../objects/launchLines'
import { SEA_LEVEL } from '../world-contract'
import type { Bay } from './bay'
import { approach, clamp, forward, right, rotation, STEP, up, v } from './kit'
import type { Controls, Piece } from './types'
import type { Ride } from './vehicles'

export function launchShapes():[R.ColliderDesc,number][] {
  const hull=(points:number[])=>{
    const shape=R.ColliderDesc.convexHull(new Float32Array(points))
    if(!shape)throw new Error('Invalid launch hull')
    return shape
  }
  const belly:number[]=[],bow:number[]=[],rails:number[][]=[[],[]]
  for(const [i,{z,beam,sheer,chine,bilge,keel}] of stations.entries()){
    if(i<=7)bow.push(0,keel,z)
    if(i>=7)belly.push(0,keel,z)
    for(const s of [-1,1]){
      if(i<=7)bow.push(s*chine,bilge,z,s*beam,sheer,z)
      if(i>=7){
        belly.push(s*chine,bilge,z,s*(chine+.02),-.184,z)
        rails[s<0?0:1].push(s*chine,bilge,z,s*.794,-.184,z,s*.82,sheer,z,s*beam,sheer,z)
      }
    }
  }
  const box=R.ColliderDesc.roundCuboid
  return [
    [hull(belly),.50],[hull(bow),.20],[hull(rails[0]),.04],[hull(rails[1]),.04],
    [box(.819,.244,.118,.023).setTranslation(0,.067,1.799),.055],
    [box(.204,.315,.274,.037).setTranslation(0,.283,2.275),.10],
    [box(.805,.259,.017,.016).setTranslation(0,.66,-.584).setRotation(rotation([.45,0,0])),.03],
    [box(.682,.323,.199,.045).setTranslation(0,.179,.182),.035],
  ]
}

// Match the four swells under the ocean shader. Short-lived visual wakes do
// not feed back into the hull that made them.
function swell(x:number,z:number,t:number,rain:number){
  return SEA_LEVEL+(1+rain*.52)*(
    .137*Math.sin((x*.847+z*.532)*.36-t*1.58)+.056*Math.sin((x*.56-z*.825)*.69-t*2.4)
    +.035*Math.sin((z*.994-x*.106)*.94-t*2.55)+.016*Math.sin((x*.973+z*.231)*1.68-t*3.8))
}

const sections=[[-1.37,.52,.412,.188],[.12,.76,.481,.366],[1.39,.694,.46,.446]]

// Bay invokes this even when no Fleet exists. Sample point velocities from
// one snapshot, then sum F and r × F before applying either impulse.
export function floatLaunch(bay:Bay,p:Piece){
  const {body,previous:origin,prevRot:q,prevVel:velocity,spec}=p
  if(origin.y>SEA_LEVEL+3.26)return
  const side=v(right).applyQuaternion(q),front=v(forward).applyQuaternion(q)
  const normal=v(up).applyQuaternion(q),spin=body.angvel(),com=body.worldCom()
  const speed=velocity.dot(front),slip=velocity.dot(side)
  const gravity=Math.max(0,-bay.world.gravity.y)
  const plane=clamp(speed,0,22)**2*.009*Math.max(0,normal.y)
  let lift=0,pitch=0,roll=0,wet=0
  for(const [z,width,draft,share] of sections)for(const s of [-1,1]){
    const x=origin.x+side.x*s*width-front.x*z-normal.x*draft
    const y=origin.y+side.y*s*width-front.y*z-normal.y*draft
    const a=origin.z+side.z*s*width-front.z*z-normal.z*draft
    const depth=swell(x,a,bay.time,bay.settings.rain)-y
    if(depth<=0)continue
    const dx=x-com.x,dz=a-com.z
    const drop=velocity.y+spin.z*dx-spin.x*dz
    const area=clamp(depth/.17,0,1)*share*.5
    const pressure=gravity*clamp(depth/.313,0,3.8)+plane*(1-.047*z)
    const force=clamp(pressure-drop*(drop<0?6.6:4.7),0,99)*area
    wet+=area
    lift+=force
    pitch-=dz*force
    roll+=dx*force
  }
  if(!wet)return
  if(velocity.y< -2.9&&bay.time-p.lastSplash>.48){
    const point=v(origin)
    point.y=swell(point.x,point.z,bay.time,bay.settings.rain)
    bay.effect('splash',point,clamp(-velocity.y*.167,.27,2.35),up,p)
    p.lastSplash=bay.time
  }
  const mass=spec.mass*STEP
  const yaw=spin.y
  const surge=-speed*(.153+.012*Math.abs(speed))
  const across=clamp(-slip*(4.05+.205*Math.abs(speed)),-42,42)
  const drag=v(front).multiplyScalar(surge).addScaledVector(side,across)
  drag.multiplyScalar(wet)
  drag.y=lift
  const moment=v().set(pitch,-yaw*(6.7+.153*Math.abs(speed))*Math.sqrt(wet),roll)
  // Form stability fades when both chines are buried. The sealed gunwales
  // then carry the boat back over its low keel, including after a capsize.
  const stability=normal.clone().cross(up)
  if(normal.y<-.92&&Math.abs(stability.dot(front))<.08)stability.addScaledVector(front,.18)
  moment.addScaledVector(stability,wet*(13+clamp(.65-normal.y,0,1)*26))
  moment.addScaledVector(side,-(spin.x*side.x+spin.y*side.y+spin.z*side.z)*3.1*wet)
  const rollRate=spin.x*front.x+spin.y*front.y+spin.z*front.z
  moment.addScaledVector(front,(clamp(-yaw*speed*.25,-5.7,5.7)-rollRate*.94)*wet)
  body.applyImpulse(drag.multiplyScalar(mass),false)
  body.applyTorqueImpulse(moment.multiplyScalar(mass),false)
}

export function driveLaunch(bay:Bay,ride:Ride,c:Controls,active:boolean,q:Quaternion,velocity:Vector3){
  const {p}=ride,{body,spec}=p
  const front=v(forward).applyQuaternion(q),side=v(right).applyQuaternion(q)
  const speed=velocity.dot(front)
  ride.steer=approach(ride.steer,-c.side*.54/(1+Math.abs(speed)*.043),6.6,STEP)
  const prop=screwPoint(ride.steer).applyQuaternion(q).add(body.translation())
  const depth=swell(prop.x,prop.z,bay.time,bay.settings.rain)-prop.y
  const bite=clamp((depth+.116)/.226,0,1)*clamp(v(up).applyQuaternion(q).y*2,0,1)
  const brake=c.brake||c.jump
  ride.ground=bite
  ride.air=bite?0:ride.air+STEP
  ride.reverse=speed<-.24||c.forward<0&&speed<.25
  ride.throttle=brake?-clamp(speed*.63,-1,1):c.forward
  ride.boosting=ride.boosting&&!brake&&bite>0
  const power=Math.abs(ride.throttle)
  const rpm=active?.115+power*(.53+(1-bite)*.27)+Math.min(.27,Math.abs(speed)*.012)+(ride.boosting?.142:0):0
  ride.rpm=approach(ride.rpm,clamp(rpm,0,1),8.6,STEP)
  ride.spin+=STEP*(ride.throttle*ride.rpm*119+speed*.79)
  if(!bite)return
  const reverse=ride.throttle<0
  const opposing=speed*ride.throttle<0
  const thrust=opposing?14.4:reverse?6.1:ride.boosting?17.2:10.1
  const limit=reverse?8:ride.boosting?35:23
  const slip=clamp((limit-Math.abs(speed))/(reverse?3:8),opposing?1:0,1)
  const push=thrust*ride.throttle*slip*(.63+.37*p.health)
  const lateral=Math.sin(ride.steer)*(clamp(push,-9.6,9.6)+clamp(speed*.233,-6,6))
  const impulse=front.multiplyScalar(push*Math.cos(ride.steer)).addScaledVector(side,lateral)
  body.applyImpulseAtPoint(impulse.multiplyScalar(bite*spec.mass*STEP),prop,active)
}
