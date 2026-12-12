import { paintContext } from '../station/finish'
import * as T from 'three'
import { dressWagon } from '../objects/wagon'
import { humanPart, setExpression } from '../people'
import type { Blueprint } from '../sim/blueprint'
import { vec } from '../sim/kit'
import type { Optics } from './optics'
import { breakFinish, fragment, previewCable, prototype, slab } from './parts'

export function previewDesign(design:Blueprint){
  const root=new T.Group()
  const byId=new Map<number,T.Object3D>()
  for(const {spec,at,rotation} of design.components){
    const who=spec.human
    let node:T.Object3D
    if(who){
      const person=humanPart(who.job,who.bone,who.side,spec.tint)
      if(who.bone==='head')setExpression(person,who.expression??0)
      node=person
    }else if(spec.item==='shard'||spec.item==='structure'){
      const mat=breakFinish(spec.material).clone()
      mat.color.setHex(spec.tint??0x989d90)
      const block=new T.Mesh(spec.item==='shard'?fragment(spec):slab(spec.size),mat)
      block.userData.ownGeometry=spec.item==='shard'
      block.userData.ownFinish=mat
      node=block
    }else{
      const object=prototype(spec.item,spec.tint)
      if(spec.panels)dressWagon(object,spec.panels)
      node=object
    }
    node.position.fromArray(at)
    node.quaternion.fromArray(rotation)
    byId.set(spec.id,node)
    root.add(node)
  }
  for(const t of design.links){
    if(t.type!=='cable'&&t.type!=='elastic'&&t.type!=='wire')continue
    const a=byId.get(t.a),b=byId.get(t.b)
    if(!a||!b)continue
    const start=vec(t.anchorA).applyQuaternion(a.quaternion).add(a.position)
    const end=vec(t.anchorB).applyQuaternion(b.quaternion).add(b.position)
    previewCable(root,start,end,t.type)
  }
  return root
}

export function releaseDesign(root:T.Object3D){
  root.traverse(n=>{
    if(n instanceof T.Mesh&&n.userData.ownGeometry)n.geometry.dispose()
    n.userData.ownFinish?.dispose()
  })
}

export function photograph(optics:Optics,design:Blueprint){
  const {renderer}=optics
  const scene=new T.Scene()
  const w=512,h=320
  const target=new T.WebGLRenderTarget(w,h,{samples:4,colorSpace:T.SRGBColorSpace})
  const cam=new T.OrthographicCamera(-1.6,1.6,1,-1,.1,350)
  const object=previewDesign(design)
  const main=new T.DirectionalLight(0xffefd7,2.1)
  main.position.set(-4,7,5)
  const rim=new T.DirectionalLight(0xc9f0ff,1.7)
  rim.position.set(1,2,-3)
  scene.environment=optics.scene.environment
  scene.environmentIntensity=.43
  scene.background=new T.Color(0x243137)
  scene.add(object,main,rim,new T.HemisphereLight(0xd9f4ff,0xd1bcad,1.58))
  cam.position.set(-67,53,102)
  cam.lookAt(0,0,0)
  cam.updateMatrixWorld()
  const projected=new T.Box3()
  const local=new T.Box3()
  object.updateMatrixWorld()
  const mat=new T.Matrix4()
  object.traverse(node=>{
    if(!(node instanceof T.Mesh)||!node.visible)return
    if(!node.geometry.boundingBox)node.geometry.computeBoundingBox()
    mat.multiplyMatrices(cam.matrixWorldInverse,node.matrixWorld)
    projected.union(local.copy(node.geometry.boundingBox).applyMatrix4(mat))
  })
  const dims=projected.getSize(new T.Vector3())
  const center=projected.getCenter(new T.Vector3())
  cam.zoom=Math.min(2.94/Math.max(.001,dims.x),1.81/Math.max(.001,dims.y))
  cam.position.add(center.setZ(0).applyQuaternion(cam.quaternion))
  cam.updateProjectionMatrix()
  const previous=renderer.getRenderTarget()
  try{
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene,cam)
    const pixels=new Uint8Array(w*h*4)
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
    const ctx=paintContext(w,h)
    const out=ctx.canvas
    const bitmap=ctx.createImageData(w,h)
    for(let i=0;i<h;i++)bitmap.data.set(pixels.subarray(i*w*4,(i+1)*w*4),(h-1-i)*w*4)
    ctx.putImageData(bitmap,0,0)
    return out.toDataURL('image/webp',.84)
  }finally{
    renderer.setRenderTarget(previous)
    target.dispose()
    releaseDesign(object)
  }
}
