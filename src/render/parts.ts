import { buildingPart } from '../objects/construction'
import { isControl } from '../sim/circuit'
import { camera, television } from '../objects/cctv'
import { switchgear } from '../objects/switchgear'
import { propModel } from '../objects/props'
import { avion } from '../objects/avion'
import { launch } from '../objects/launch'
import { forklift } from '../objects/forklift'
import { carton, pallet } from '../objects/forkCargo'
import { wagon, wagonPart } from '../objects/wagon'
import { printout } from './paper'
import { device } from '../sim/chaos'
import { deviceModel } from './devices'
import { humanPart } from '../people'
import { junk } from './junk'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { model } from '../objects'
import { Kit, sides, tau, top } from '../objects/kit'
import { alloy, brass, cyan, dark, graphite, hero, ink, ivory, orange, paint, steel, zinc } from '../objects/surfaces'
import { assembly } from '../sim/assembly'
import { type Item, type Matter, parts } from '../sim/catalog'
import { randomStream, } from '../sim/kit'
import type { Spec } from '../sim/types'
import type { XYZ } from '../world-contract'

function fabricated(id:Item,tint?:number) {
  if(parts[id].category==='Construction')return buildingPart(id,tint)
  if(isControl(id))return switchgear(id,tint)
  if(id==='camera')return camera(tint)
  if(id==='television')return television(tint)
  const k=new Kit()
  if(id==='pin'){
    k.lathe(hero,[0,0,0],[[0,-.738],[.157,-.738],[.19,-.71],[.203,-.63],[.243,-.51],[.263,-.34],[.259,-.205],[.222,-.047],[.167,.075],[.111,.24],[.107,.351],[.12,.421],[.148,.483],[.157,.55],[.146,.624],[.113,.683],[.076,.721],[0,.739]])
    for (const y of [.215,.303])k.pole(paint(0xe32c11),[0,y,0],[0,y+.045,0],y<.24?.123:.111,.111,44)
    k.ring(dark,[0,-.731,0],.158,.006)
    return k.build(tint??0xfff9ea)
  }
  if(id==='bowling'||id==='pendulum'){
    k.orb(steel(null),[0,0,0],[.654,.654,.654],undefined,48)
    for(const s of sides)k.ring(dark,[0,.14*s,0],.638,.013,top,64)
    k.ring(orange,[0,0,0],.654,.009,top,64)
    k.pole(dark,[0,.573,0],[0,.657,0],.29,.125,28)
    k.ring(brass,[0,.65,0],.131,.022)
    k.pole(ink,[0,.651,0],[0,.658,0],.102,.102,28)
    for(let i=0;i<12;i++){
      const a=i/12*tau
      k.orb(alloy,[.655*Math.cos(a),0,.655*Math.sin(a)],[.017,.017,.017],undefined,8)
    }
    return k.build(tint??0x384554)
  }
  if(id==='vortex'){
    for(const [y,r,s] of [[-.23,.82,ink],[-.131,.775,hero],[-.029,.727,graphite],[.08,.706,dark],[.19,.67,hero]] as const)
      k.pole(s,[0,y-.045,0],[0,y+.044,0],r,r,52)
    for(const r of [.215,.336,.497,.6])k.ring(r===.336?brass:cyan,[0,.24,0],r,.013,top,52)
    k.orb(steel(0x13263e),[0,.201,0],[.23,.081,.23])
    for(let j=0;j<20;j++)k.frame([0,0,0],[0,j/20*tau,0],()=>{
      k.box(zinc,[0,-.014,.73],[.091,.284,.085],.01)
      k.box(ink,[0,-.016,.776],[.064,.148,.018])
      k.box(cyan,[0,.08,.781],[.05,.014,.017])
    })
    return k.build(tint??0x15928f)
  }
  if(id==='spring'){
    k.box(ink,[0,-.109,0],[3,.143,3],.065)
    k.box(hero,[0,.099,0],[2.935,.143,2.935],.039)
    k.box(graphite,[0,.17,0],[2.44,.012,2.44],.005)
    for(const z of [-.54,0,.54])for(const s of sides)k.box(cyan,[.412*s,.178,z],[.967,.011,.147],0,[0,-.478*s,0])
    for(const s of sides){
      for(const x of sides)k.pole(zinc,[s*1.22,-.111,x*1.22],[s*1.22,.13,x*1.22],.162)
      for(let j=-4;j<=4;j++)k.box(ink,[j*.278,.173,1.34*s],[.133,.01,.214],0,[0,.48,0])
    }
    return k.build(tint??0xfdac1e)
  }
  if(id==='ramp'){
    const a=Math.atan(1.58/5.6)
    const size=Math.hypot(1.58,5.6)
    k.box(dark,[0,-.73,0],[3.91,.094,5.53])
    k.box(graphite,[0,-.039,0],[4,.084,size],0,[a,0,0])
    for(const s of sides){
      k.box(hero,[s*1.863,.014,0],[.24,.037,size],0,[a,0,0])
      k.box(ink,[s*1.577,.009,0],[.055,.019,size],0,[a,0,0])
      for(let j=0;j<5;j++){
        const z=1.98-j*1.13
        const rise=(2.8-z)*.276
        k.box(zinc,[s*1.743,-.79+rise*.5,z],[.16,rise,.168])
        k.box(orange,[s*1.738,-.72+rise*.47,z],[.19,.044,.19])
      }
      for(const z of [-1.6,-.85,-.1])k.frame([0,.021-z*Math.tan(a),z],[a,0,0],()=>{
        k.box(ivory,[s*.444,0,0],[1,.012,.178],0,[0,-s*.44,0])
      })
    }
    k.box(dark,[0,-.029,-2.74],[3.94,1.46,.11])
    return k.build(tint??0xfca919)
  }
  if(id==='skid')return model('plate',tint??0x2aaba7)
  if(id==='forklift')return forklift(tint)
  if(id==='carton')return carton(tint)
  if(id==='pallet')return pallet(tint)
  if(id==='avion')return avion(tint)
  if(id==='launch')return launch(tint)
  if(id==='wagon')return wagon(tint)
  if(id==='form')return printout()
  if(device(id))return deviceModel(id,tint)
  const make=junk[id]
  if(make)return make(tint)
  return propModel(id,tint)??wagonPart(id,tint)??model(id,tint)
}
const prefab=new Map<string,T.Group>()
const flatMats=new Map<Matter,T.MeshStandardMaterial>()
const slabs=new Map<string,T.BufferGeometry>()

function coarseMap(m:Matter) {
  const rand=randomStream(113),N=256
  const pixels=new Uint8Array(N*N*4)
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const t=(i+N*j)*4
    let base=218
    if(m==='glass')base=246+4*Math.sin(i/4)+rand()*5
    else if(m==='wood')base=214+28*Math.sin(j/1.76+Math.sin(i*.036)+Math.cos(j*.597)*1.5)+rand()*22
    else if(m==='steel')base=235+rand()*12+3*Math.sin(j*.08)
    else base=198+rand()*49+8*Math.sin(i*.11+Math.cos(j*.1))+9*Math.sin(j*.172+Math.cos(i*.05))+11*Math.sin((i+j)*.096)
    if(rand()<.013)base*=.74
    pixels[t]=pixels[t+1]=pixels[t+2]=Math.min(255,base)
    pixels[t+3]=255
  }
  const map=new T.DataTexture(pixels,N,N,T.RGBAFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export function breakFinish(m:Matter){
  let mat=flatMats.get(m)
  if(mat)return mat
  const map=coarseMap(m)
  const glass=m==='glass',metal=m==='steel'
  mat=new T.MeshStandardMaterial({
    roughness:glass?.098:metal?.392:.9,metalness:glass?.41:metal?.51:.014,
    transparent:glass,opacity:glass?.54:1,depthWrite:!glass,
    side:glass?T.DoubleSide:T.FrontSide,envMapIntensity:glass?2.45:1,map,
    bumpMap:glass?null:map,bumpScale:metal?.0017:.005,
  })
  mat.forceSinglePass=true
  flatMats.set(m,mat)
  return mat
}
function uvMap(g:T.BufferGeometry,repeat:number){
  const pos=g.getAttribute('position'),normal=g.getAttribute('normal')
  const uv=new Float32Array(pos.count*2)
  for(let i=0;i<pos.count;i++){
    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i))
    uv[i*2]=(nx>ny&&nx>nz?pos.getZ(i):pos.getX(i))/repeat
    uv[i*2+1]=(ny>nx&&ny>nz?pos.getZ(i):pos.getY(i))/repeat
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  return g
}
export function slab(size:XYZ){
  const key=size.join(',')
  let g=slabs.get(key)
  if(!g){
    g=uvMap(new RoundedBoxGeometry(...size,1,Math.min(.022,Math.min(...size)*.12)),1.28)
    slabs.set(key,g)
  }
  return g
}
export function fragment(spec:Spec){
  const geo=new T.BufferGeometry()
  if(!spec.triangles)throw new Error('Fragment geometry is missing')
  geo.setAttribute('position',new T.Float32BufferAttribute(spec.triangles,3))
  geo.computeVertexNormals()
  return uvMap(geo,.95)
}
export const isRaw=(item:Item)=>item==='shard'||item==='pane'||item==='bayGlass'||item==='brick'||item==='wall'||item==='structure'
export function baseColor(id:Item){return id==='pane'||id==='bayGlass'?0x71d2df:id==='brick'?0xb56945:id==='wall'?0xd9d3c4:0xad9d89}
export function prototype(id:Item,tint?:number){
  const key=id+':'+tint
  let base=prefab.get(key)
  if(!base){
    if(isRaw(id)){
      const opt=parts[id]
      const mat=breakFinish(opt.material).clone()
      mat.color.setHex(tint??baseColor(id))
      base=new T.Group()
      const mesh=new T.Mesh(slab(opt.size),mat)
      mesh.castShadow=mesh.receiveShadow=true
      base.add(mesh)
    }else base=fabricated(id,tint)
    prefab.set(key,base)
  }
  return base.clone()
}

const strand=new T.CylinderGeometry(.018,.018,1,7)
const rope=new T.MeshStandardMaterial({color:0xd9cdad})
const lead=new T.MeshStandardMaterial({color:0x12cb8f})
const bungee=new T.MeshStandardMaterial({color:0xff8a30})
const vertical=new T.Vector3(0,1,0)

export function previewCable(parent:T.Object3D,start:T.Vector3,end:T.Vector3,type:'elastic'|'cable'|'wire'){
  const length=start.distanceTo(end)
  if(length<.002)return
  const mesh=new T.Mesh(strand,type==='wire'?lead:type==='elastic'?bungee:rope)
  mesh.scale.y=length
  mesh.position.lerpVectors(start,end,.5)
  mesh.quaternion.setFromUnitVectors(vertical,new T.Vector3().subVectors(end,start).normalize())
  parent.add(mesh)
}

export function preview(id:Item,tint?:number) {
  const group=new T.Group()
  const {members,joints}=assembly(id,tint)
  for(const joint of joints){
    if(joint.type==='cable'||joint.type==='elastic'||joint.type==='wire')previewCable(group,joint.anchor,joint.other,joint.type)
  }
  for(const component of members){
    const who=component.human
    const object=who?humanPart(who.job,who.bone,who.side,component.tint):prototype(component.item,component.tint)
    object.position.copy(component.position)
    object.quaternion.copy(component.orientation)
    group.add(object)
  }
  return group
}
