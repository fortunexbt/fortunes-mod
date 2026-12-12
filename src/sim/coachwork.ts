import R from '@dimforge/rapier3d-compat'
import { Triangle, Vector3 } from 'three'
import { panels, panes } from '../objects/wagonPanels'
import { type Bay, fromLocal, RUBBLE_LIMIT, toLocal } from './bay'
import { type Item, parts } from './catalog'
import { clamp, quat, randomStream, rotation, tuple, up, v, vec } from './kit'
import type { Piece } from './types'

type Shape=[R.ColliderDesc,number]

export function coachShapes(item:Item):Shape[]|undefined {
  if(!item.startsWith('estate'))return
  const i=panels.findIndex(p=>p.id===item)
  if(i<0||item==='estateLoad')return
  const {center,out}=panels[i]
  const box=R.ColliderDesc.roundCuboid
  if(item==='estateHood')return [[box(.71,.019,.54,.016).setRotation(rotation([-.096,0,0])),1]]
  if(item==='estateNose'||item==='estateTail'){
    const z=out[2]
    return [
      [box(.835,.05,.046,.013).setTranslation(0,0,z*.104),.82],
      [box(.049,.058,.157,.013).setTranslation(-.852,.004,-z*.014),.09],
      [box(.049,.058,.157,.013).setTranslation(.852,.004,-z*.014),.09],
    ]
  }

  // The door is solid up to the sill. Three slim rails leave the broken window open.
  const s=out[0],front=i<2
  const shapes:Shape[]=[
    [box(.074,.282,parts[item].size[2]/2-.02,.013).setTranslation(s*.816-center[0],-.277,0),front?.86:.91]
  ]
  const corners=panes[i].corners
  for(let j=1;j<4;j++){
    const a=vec(corners[j]),b=vec(corners[(j+1)%4])
    const dir=v(b).sub(a),mid=a.lerp(b,.5).sub(vec(center))
    const rail=R.ColliderDesc.capsule(dir.length()*.5-.014,.021)
    shapes.push([rail.setTranslation(...tuple(mid)).setRotation(quat().setFromUnitVectors(up,dir.normalize())),.03])
  }
  if(front)shapes.push([box(.088,.054,.021,.012).setTranslation(s*1.004-center[0],.13,-.381)
    .setRotation(rotation([0,-s*.201,-s*.026])),.05])
  return shapes
}

const glazing=panes.map(({corners,normal})=>{
  const [a,b,c,d]=corners.map(vec)
  const faces=[new Triangle(a,b,c),new Triangle(c,d,a)]
  const center=v(a).add(b).add(c).add(d).multiplyScalar(.25)
  return {faces,center,normal:vec(normal).normalize(),points:[a,b,c,d]}
})

function closest(i:number,hit:Vector3){
  const [a,b]=glazing[i].faces
  const x=a.closestPointToPoint(hit,v()),y=b.closestPointToPoint(hit,v())
  return hit.distanceToSquared(x)<hit.distanceToSquared(y)?x:y
}

// Closed triangular prisms give the renderer and Rapier exactly the same pieces of glass.
const prism=[0,1,2,5,4,3,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0]
function fragment(a:Vector3,b:Vector3,c:Vector3,n:Vector3){
  const center=v(a).add(b).add(c).multiplyScalar(1/3)
  const cross=v(b).sub(a).cross(v(c).sub(a))
  const face=cross.dot(n)>0?[a,b,c]:[a,c,b]
  const size=v()
  const vertices=[.006,-.006].flatMap(h=>face.map(point=>{
    const p=v(point).sub(center).addScaledVector(n,h)
    size.max(p).max(v(p).negate())
    return tuple(p)
  }))
  const triangles=prism.flatMap(i=>vertices[i])
  return {center,triangles,size:tuple(size.multiplyScalar(2).addScalar(.0001)),mass:clamp(cross.length()*1.7,.05,.65)}
}

function shatter(bay:Bay,p:Piece,i:number,hit:Vector3,power:number){
  const {center,points,normal}=glazing[i]
  const q=quat(p.body.rotation()),out=v(normal).applyQuaternion(q)
  const hub=closest(i,hit).lerp(center,.24)
  const random=randomStream(p.spec.id*907+i)
  const rim=points.flatMap((a,k)=>[a,v(a).lerp(points[(k+1)%4],.29+random()*.42)])
  bay.effect('smash',fromLocal(p,hub),clamp(power/810,.7,1.8),out,p,'glass')
  for(let j=0;j<rim.length&&bay.rubble.size<RUBBLE_LIMIT;j++){
    const {center:at,...piece}=fragment(hub,rim[j],rim[(j+1)%rim.length],normal)
    const pos=fromLocal(p,at)
    const motion=v(p.body.velocityAtPoint(pos))
      .addScaledVector(out,2+random()*3.5)
      .addScaledVector(at.sub(hub).normalize().applyQuaternion(q),1+random()*2)
    const shard=bay.make('shard',pos.addScaledVector(out,.145),q,0xb7d8d9,false,{...piece,material:'glass'})
    shard.body.setLinvel(motion.clampLength(0,85),true)
    shard.body.setAngvel({x:random()*25-12.5,y:random()*23-11.5,z:random()*25-12.5},true)
  }
}

function release(bay:Bay,p:Piece,i:number,hit:Vector3,power:number,inverted:boolean){
  if(bay.budget<=0)return false
  const {center,id,out}=panels[i]
  const q=quat(p.body.rotation()),axis=vec(out)
  const origin=fromLocal(p,vec(center))
  const pos=vec(center)
  if(i===7&&inverted){
    // A roof sliding on the ground pins the cases. Let the rack shear sideways.
    axis.set(hit.x>0?-1:1,0,0)
    pos.set(axis.x*1.57,.48,center[2])
  }else if(i<4){
    pos.addScaledVector(axis,.27)
    const trapped=bay.world.intersectionWithShape(fromLocal(p,pos),q,new R.Cuboid(.14,.55,parts[id].size[2]*.49),
      R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,p.body)
    if(trapped){
      // A pinned door peels upward through the gap beside the narrower cabin.
      pos.copy(vec(center)).y+=.61
      axis.set(0,1,0)
    }
  }else if(i===5||i===6){
    pos.addScaledVector(axis,.398)
    // An end-on collision leaves no space between the chassis and a solid wall.
    const wall=bay.world.intersectionWithShape(fromLocal(p,pos),q,new R.Cuboid(.91,.085,.181),
      R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,p.body)
    if(wall){
      axis.set(0,1,0)
      pos.set(0,i===5?.49:.97,out[2]*1.94)
    }
  }else pos.addScaledVector(axis,i===4?.205:.075)
  axis.applyQuaternion(q)
  const loose=bay.make(id,fromLocal(p,pos),q,p.spec.tint)
  const motion=v(p.body.velocityAtPoint(origin)).addScaledVector(axis,clamp(power*.0013,2.4,8)).addScaledVector(up,1.3)
  // Contacts are dispatched after the solver brakes the car. Unstrapped cases keep moving.
  if(i===7&&!inverted){
    const speed=v(p.body.linvel())
    if(p.prevVel.lengthSq()>speed.lengthSq()+4)motion.addScaledVector(v(p.prevVel).sub(speed),.82)
  }
  const spin=v(p.body.angvel()).add(v(hit).sub(vec(center)).cross(vec(out)).multiplyScalar(3.1)
    .add(new Vector3(1.7,-1.2,.57)).applyQuaternion(q))
  loose.body.setLinvel(motion.clampLength(0,85),true)
  loose.body.setAngvel(spin.clampLength(0,14),true)
  bay.effect('tear',origin,clamp(power/2200,.65,1.65),axis,p,parts[id].material)
  return true
}

export function damageCoach(bay:Bay,p:Piece,power:number,point:Vector3,direction:Vector3){
  if(p.spec.item!=='wagon'||power<175||!Number.isFinite(power))return
  const before=p.spec.panels??0
  if(before===0xffff)return
  const hit=toLocal(p,point)
  const q=quat(p.body.rotation())
  const inverted=v(up).applyQuaternion(q).y<-.22
  const dir=v(direction).applyQuaternion(q.invert()).normalize()
  if(hit.y<-.32&&Math.abs(dir.y)>.72)return
  let mask=before
  const crack=(i:number)=>{
    const bit=256<<i
    if(mask&bit)return
    shatter(bay,p,i,hit,power)
    mask|=bit
  }
  const drop=(i:number)=>{
    if(mask&(1<<i))return
    if(!release(bay,p,i,hit,power,inverted))return
    mask|=1<<i
    if(i<4)crack(i)
  }
  if(hit.y>-.08&&hit.y<.97){
    let best=Math.min(.46,.13+power*.00011)**2,nearest=-1
    for(let i=0;i<glazing.length;i++){
      const dist=closest(i,hit).distanceToSquared(hit)
      if(dist<best){best=dist;nearest=i}
    }
    // A second strike through an empty window must not seek out adjacent panes.
    if(nearest>=0)crack(nearest)
  }
  if(Math.abs(hit.z)>1.82&&hit.y<.3&&power>1570)drop(hit.z<0?5:6)
  if(hit.z<-.96&&hit.y<.5&&(power>3020||hit.y>-.07&&power>2050))drop(4)
  if(hit.z<-1.39&&power>3820)crack(4)
  if(hit.z>1.55&&power>3320)crack(5)
  if(Math.abs(hit.x)>.48&&hit.z>-.98&&hit.z<1.005&&hit.y<.82&&power>2480)
    drop((hit.x>0?1:0)+(hit.z>.168?2:0))
  if(power>4920||power>1200&&(inverted&&hit.y>.47||hit.y>.75&&hit.z>.1))drop(7)
  if(mask!==before)p.spec={...p.spec,panels:mask}
}
