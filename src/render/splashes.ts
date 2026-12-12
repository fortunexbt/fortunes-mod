import * as T from 'three'
import type { Actors } from '../sim/actors'
import type { Wound } from '../sim/types'
import { clamp, randomStream } from '../sim/kit'

const tmp=new T.Matrix4(),axis=new T.Quaternion(),origin=new T.Vector3(),scale=new T.Vector3()
const normal=new T.Vector3(),z=new T.Vector3(0,0,1)
const rand=randomStream(8378)
function batch(geo:T.BufferGeometry,rough:number,cap:number){
  const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:rough,metalness:.035}),cap)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.visible=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<cap;i++)mesh.setColorAt(i,new T.Color(i%5===0?0x530403:i%2?0x920707:0x770503))
  return mesh
}
function tear(){
  const geo=new T.SphereGeometry(1,21,10)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const s=.87+rand()*.26
    p.setXYZ(i,s*p.getX(i),s*p.getY(i),p.getZ(i)+.29*rand())
  }
  geo.computeVertexNormals()
  return geo
}
export class Splashes{
  private readonly spray=batch(new T.IcosahedronGeometry(1,0),.14,720)
  private readonly cuts=batch(tear(),.35,640)
  constructor(root:T.Group){
    root.add(this.spray,this.cuts)
  }
  start(){this.cuts.count=0}
  add(wounds:Wound[],transform:T.Matrix4){
    for(const w of wounds){
      if(this.cuts.count>=640)break
      normal.fromArray(w.axis)
      axis.setFromUnitVectors(z,normal)
      scale.set(w.radius*1.03,w.radius*1.11,w.radius*.56)
      origin.fromArray(w.at).addScaledVector(normal,w.radius*.16)
      tmp.compose(origin,axis,scale).premultiply(transform)
      this.cuts.setMatrixAt(this.cuts.count++,tmp)
    }
  }
  flush(actors:Actors){
    this.spray.count=0
    if(actors.gore)for(const d of actors.drops){
      const size=d.radius*(1-clamp(d.age-1.6,0,.91))
      axis.setFromUnitVectors(z,normal.copy(d.vel).normalize())
      scale.set(size,size,size*(1+clamp(d.vel.length()*.47,0,5.2)))
      this.spray.setMatrixAt(this.spray.count++,tmp.compose(d.pos,axis,scale))
    }
    for(const mesh of [this.spray,this.cuts]){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
