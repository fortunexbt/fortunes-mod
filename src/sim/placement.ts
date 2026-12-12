import R from '@dimforge/rapier3d-compat'
import { Quaternion, type Vector3 } from 'three'
import { assembly } from './assembly'
import type { Blueprint } from './blueprint'
import { driveable, type Item, parts } from './catalog'
import { forward, heading, quat, right, up, v, vec, zero } from './kit'
import { anatomy } from './people'
import { shapes } from './solids'
import type { Hit, Piece } from './types'

export type Grid = {point:Vector3;normal:Vector3;axis:Vector3;support?:Piece}
export const spacing=.25
const step=Math.PI/12
const quarter=Math.PI/2
const forkCenter=vec([0,.5,-.74])

// Distance to the supporting plane in a collider's own coordinates.
function support(shape:R.Shape,n:Vector3){
  if(shape instanceof R.RoundCuboid||shape instanceof R.Cuboid){
    const h=shape.halfExtents
    return Math.abs(n.x)*h.x+Math.abs(n.y)*h.y+Math.abs(n.z)*h.z+(shape instanceof R.RoundCuboid?shape.borderRadius:0)
  }
  if(shape instanceof R.Ball)return shape.radius
  if(shape instanceof R.Capsule)return Math.abs(n.y)*shape.halfHeight+shape.radius
  if(shape instanceof R.Cylinder||shape instanceof R.RoundCylinder){
    return Math.abs(n.y)*shape.halfHeight+Math.hypot(n.x,n.z)*shape.radius+(shape instanceof R.RoundCylinder?shape.borderRadius:0)
  }
  if(shape instanceof R.Cone)return Math.max(n.y*shape.halfHeight,Math.hypot(n.x,n.z)*shape.radius-n.y*shape.halfHeight)
  if(shape instanceof R.ConvexPolyhedron){
    const points=shape.vertices
    let extent=-Infinity
    for(let i=0;i<points.length;i+=3)extent=Math.max(extent,n.x*points[i]+n.y*points[i+1]+n.z*points[i+2])
    return extent
  }
  throw new Error(`Unknown placement shape ${shape.type}`)
}

export function footprint(item:Item,design?:Blueprint){
  const members=design?design.components.map(c=>({spec:c.spec,position:vec(c.at),orientation:new Quaternion(...c.rotation)})):
    assembly(item).members.map(({item,position,orientation,human})=>({
      position,orientation,spec:{item,size:human?anatomy[human.bone].size:parts[item].size,human:human&&{...human,actor:0}}
    }))
  const solids=members.flatMap(({spec,position,orientation})=>{
    // Vehicle wheels use suspension rays outside the body colliders.
    if(driveable(spec.item)){
      const [x,y,z]=spec.size
      if(design&&spec.item==='forklift')position.add(v(forkCenter).applyQuaternion(orientation))
      return [{shape:new R.Cuboid(x/2,y/2,z/2),position,inverse:orientation.invert()}]
    }
    return shapes(spec).map(([desc])=>({
      shape:desc.shape,position:v(desc.translation).applyQuaternion(orientation).add(position),
      inverse:quat(desc.rotation).premultiply(orientation).invert()
    }))
  })
  const axis=v(),local=v(),inverse=quat()
  return {
    pivot:!design&&item==='forklift'?forkCenter:zero,
    tilt:!design&&members.length===1&&!driveable(item)&&!members[0].spec.human,
    clearance(normal:Vector3,rotation:Quaternion){
      axis.copy(normal).negate().applyQuaternion(inverse.copy(rotation).invert())
      let offset=-Infinity
      for(const s of solids){
        const extent=support(s.shape,local.copy(axis).applyQuaternion(s.inverse))
        offset=Math.max(offset,axis.dot(s.position)+extent)
      }
      return offset
    }
  }
}

export type Stamp = {
  item:Item;design?:Blueprint;tint?:number;point:Vector3;rotation:Quaternion
  initialYaw:number;yaw:number;pitch:number;depth:number;grid?:Grid;shape:ReturnType<typeof footprint>
}

export function align(stamp:Stamp,hit?:Hit){
  const {point,rotation,initialYaw,yaw,pitch,shape}=stamp
  const frame=quat()
  let grid:Grid|undefined
  if(hit){
    const {piece,normal,collider}=hit
    frame.copy(piece?piece.body.rotation():collider.rotation()).normalize()
    // Line up the closest local face with the actual hit plane, including ramps.
    const local=v(normal).applyQuaternion(frame.clone().invert())
    const face=Math.abs(local.y)>=Math.max(Math.abs(local.x),Math.abs(local.z))?up:Math.abs(local.x)>Math.abs(local.z)?right:forward
    frame.multiply(quat().setFromUnitVectors(v(face).multiplyScalar(Math.sign(face.dot(local))),local))
    const axis=v(face===right?forward:right).applyQuaternion(frame)
    const delta=v(point)
    if(piece)delta.sub(piece.body.translation())
    for(const tangent of [axis,v(normal).cross(axis)]){
      const distance=delta.dot(tangent)
      point.addScaledVector(tangent,Math.round(distance/spacing)*spacing-distance)
    }
    grid={point:v(point),normal:v(normal),axis,support:piece}
  }else point.divideScalar(spacing).round().multiplyScalar(spacing)
  const base=2*Math.atan2(frame.y,frame.w)
  if(!shape.tilt)frame.copy(heading(base))
  const square=Math.round((initialYaw-base)/quarter)*quarter
  const turn=Math.round((yaw-initialYaw)/step)*step
  rotation.copy(frame).multiply(heading(square+turn,Math.round(pitch/step)*step))
  return grid
}
