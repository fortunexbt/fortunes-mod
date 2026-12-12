import * as T from 'three'
import { vec } from '../sim/kit'
import type { Dent } from '../sim/types'

// Keep local anchors on the undamaged rig. Deform bodywork and its labels
// together while leaving the mechanical pivots of moving parts intact.
export function deform(group:T.Group,dents:Dent[]){
  const position=new T.Vector3(),inverse=new T.Matrix4()
  const sample=dents.map(s=>({p:vec(s.at),dir:vec(s.direction),depth:s.depth,r:s.radius}))
  group.updateMatrixWorld(true)
  group.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    const g=mesh.geometry.clone()
    mesh.geometry=g
    const attr=g.getAttribute('position')
    inverse.copy(mesh.matrixWorld).invert()
    for(let i=0;i<attr.count;i++){
      position.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld)
      for(const hit of sample){
        const d=position.distanceTo(hit.p)/hit.r
        if(d>1)continue
        const bowl=(1-d*d)**2
        const crimp=.9+.12*Math.sin(position.x*48+position.y*4)*Math.cos(position.z*46)
        position.addScaledVector(hit.dir,hit.depth*bowl*crimp)
      }
      position.applyMatrix4(inverse)
      attr.setXYZ(i,position.x,position.y,position.z)
    }
    attr.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
    g.computeBoundingBox()
  })
}
