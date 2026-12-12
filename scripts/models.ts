import { paintContext } from '../src/station/finish'
import { preparePeople } from '../src/people'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { preview } from '../src/render/parts'
import { catalog } from '../src/sim/catalog'
await preparePeople()
const w=368,h=276
const ctx=paintContext(w*6,h*Math.ceil(catalog.length/6))
const sheet=ctx.canvas
const canvas=document.createElement('canvas')
const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
r.setSize(w,h)
r.setClearColor(0,0)
r.toneMapping=T.ACESFilmicToneMapping
r.toneMappingExposure=1.09
r.shadowMap.enabled=true
r.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene()
const main=new T.DirectionalLight(0xffefd7,3.54)
main.position.set(4,8,-3)
main.castShadow=true
Object.assign(main.shadow.camera,{top:1.55,bottom:-1.55,left:-1.55,right:1.55,near:1,far:16})
main.shadow.camera.updateProjectionMatrix()
main.shadow.mapSize.set(1024,1024)
main.shadow.normalBias=.002
const rim=new T.DirectionalLight(0xc9f0ff,2.38)
rim.position.set(-2,4,2)
const fill=new T.HemisphereLight(0xc6eaff,0xffe6cc,1.63)
scene.add(main,rim,fill)
scene.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture
scene.environmentIntensity=.52
const camera=new T.OrthographicCamera(-1.35,1.35,1.01,-1.01,.01,100)
for(const [i,id] of catalog.entries()){
  const root=preview(id)
  const box=new T.Box3().setFromObject(root,true)
  const center=box.getCenter(new T.Vector3())
  const size=box.getSize(new T.Vector3())
  const parent=new T.Group()
  root.position.sub(center)
  parent.add(root)
  scene.add(parent)
  camera.position.set(['pip','auditor','foreman','pin','pane','wall','brick','stack','sofa','piano'].includes(id)?1.21:['plank','beam','container','tire'].includes(id)?5:3.26,['pip','auditor','foreman','buoy','pin','fridge'].includes(id)?1.27:['jet','spring','switchbox','pressurePad','timer','overtime','refills','chime','sled','ramp','vortex','rig'].includes(id)?3.78:2.31,-4.17)
  if(id==='signalBox')camera.position.set(3.26,2.4,4.17)
  else if(id==='bayStairs')camera.position.set(5,2.7,3.2)
  else if(['bayWindow','bayDoor','bayArch','bayWall','bayRail'].includes(id))camera.position.set(1.21,1.27,4.17)
  else if(id==='television'||id==='broadcast')camera.position.set(-1.77,1.41,-4.17)
  else if(id==='camera')camera.position.set(4.8,1.72,-3.84)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld(true)
  parent.updateMatrixWorld(true)
  const projected=new T.Box3()
  root.traverse(m=>{
    if(!(m instanceof T.Mesh))return
    const a=m.geometry.getAttribute('position')
    const p=new T.Vector3(),mat=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld)
    for(let n=0;n<a.count;n++)projected.expandByPoint(p.fromBufferAttribute(a,n).applyMatrix4(mat))
  })
  if(projected.isEmpty())throw new Error('Empty model for '+id)
  const dims=projected.getSize(new T.Vector3())
  const frame=projected.getCenter(new T.Vector3())
  const scale=Math.min(2.35/dims.x,1.84/dims.y)
  parent.scale.setScalar(scale)
  parent.position.set(-frame.x,-frame.y,0).multiplyScalar(scale).applyQuaternion(camera.quaternion)
  const ground=new T.Mesh(new T.PlaneGeometry(5,5),new T.ShadowMaterial({opacity:.34}))
  ground.position.y=parent.position.y-size.y*parent.scale.y*.5-.005
  ground.rotation.x=-Math.PI*.5
  ground.receiveShadow=true
  scene.add(ground)
  r.render(scene,camera)
  ctx.drawImage(canvas,(i%6)*w,Math.floor(i/6)*h)
  scene.remove(parent,ground)
  ground.geometry.dispose()
  ground.material.dispose()
}
document.body.append(sheet)
Object.assign(window,{atlas:sheet.toDataURL('image/webp',.89),items:catalog})
