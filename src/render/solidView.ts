import { animateProp, isAnimatedDiversion } from '../objects/props'
import { Broadcast } from './cctv'
import { isControl, isTuner, phase } from '../sim/circuit'
import { poseSwitchgear } from '../objects/switchgear'
import { poseAvion } from '../objects/avion'
import { poseLaunch } from '../objects/launch'
import { poseForklift } from '../objects/forklift'
import { dressWagon } from '../objects/wagon'
import { setDeviceTime } from './devices'
import { humanPart, setExpression } from '../people'
import { Splashes } from './splashes'
import * as T from 'three'
import { deform } from './impact'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Bay } from '../sim/bay'
import { driveable, type Matter } from '../sim/catalog'
import type { Fleet } from '../sim/vehicles'
import { clamp, } from '../sim/kit'
import type { Piece, Spec } from '../sim/types'
import { baseColor, breakFinish, isRaw, prototype, } from './parts'

const unit=new T.Vector3(1,1,1)
const block=new RoundedBoxGeometry(1,1,1,1,.008)
const normalMat=new T.Matrix3()
const shadowCap=105
const tmp=new T.Matrix4(),matrix=new T.Matrix4()
const position=new T.Vector3(),orientation=new T.Quaternion(),scale=new T.Vector3()
const tint=new T.Color()
const sphere=new T.Sphere()
const norm=new T.Vector3(),vert=new T.Vector3()
const project=new T.Matrix4()
const frustum=new T.Frustum()

type Instance={mesh:T.InstancedMesh;used:number;late:number}
type Entry={spec:Spec;root:T.Group; animated:boolean; meshes:T.Mesh[];unique?:boolean}
function metric(m:Matter){
  const mat=breakFinish(m).clone()
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #if defined(USE_INSTANCING) && defined(USE_MAP)
        vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 sc=abs(normal);
        vec2 stretch=sc.x > .8 ? sz.zy : sc.y > .8 ? sz.xz : sz.xy;
        vMapUv=uv*max(stretch,vec2(.34))*.59;
        #ifdef USE_BUMPMAP
          vBumpMapUv=vMapUv;
        #endif
      #endif
    `)
  }
  return mat
}
class Stones {
  private nodes=new Map<Matter,T.Mesh>()
  private buckets=new Map<Matter,Piece[]>()
  constructor(readonly root:T.Group){}
  start(){for(const b of this.buckets.values())b.length=0}
  add(p:Piece) {
    const m=p.spec.material
    if(!p.spec.triangles)return
    const bucket=this.buckets.get(m)
    if(bucket)bucket.push(p)
    else this.buckets.set(m,[p])
  }
  flush(alpha:number){
    for(const [m,pieces] of this.buckets){
      let node=this.nodes.get(m)
      if(!pieces.length){if(node)node.visible=false;continue}
      const count=pieces.reduce((n,p)=>n+(p.spec.triangles?.length??0),0)
      if(!node||node.geometry.getAttribute('position').count*3<count){
        if(node){
          this.root.remove(node)
          node.geometry.dispose()
        }
        const g=new T.BufferGeometry(),cap=Math.max(3072,count*2)
        for(const [name,n] of [['position',3],['normal',3],['color',3],['uv',2]] as const)g.setAttribute(name,new T.BufferAttribute(new Float32Array(cap/3*n),n).setUsage(T.DynamicDrawUsage))
        const mat=breakFinish(m).clone()
        mat.vertexColors=true
        node=new T.Mesh(g,mat)
        node.frustumCulled=false
        node.castShadow=m!=='glass'
        node.receiveShadow=true
        this.root.add(node)
        this.nodes.set(m,node)
      }
      const g=node.geometry
      const {position:pos,normal,color,uv}=g.attributes
      let i=0
      for(const p of pieces) {
        const a=p.spec.triangles
        if(!a)continue
        const transform=at(p,alpha)
        normalMat.getNormalMatrix(transform)
        const pigment=tint.setHex(p.spec.tint??(m==='wood'?0xc88745:m==='glass'?0x71d2df:0xaba9a4))
        for(let j=0;j<a.length;j+=9) {
          const ax=a[j+3]-a[j],ay=a[j+4]-a[j+1],az=a[j+5]-a[j+2]
          const bx=a[j+6]-a[j],by=a[j+7]-a[j+1],bz=a[j+8]-a[j+2]
          norm.set(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx).normalize()
          const k=Math.abs(norm.y)>.68?2:1, u=Math.abs(norm.x)>.68?2:0
          norm.applyNormalMatrix(normalMat)
          const light=.71+.285*((j+23*p.spec.id)%37)/37
          for(let offset=0;offset<=6;offset+=3) {
            vert.fromArray(a,j+offset).applyMatrix4(transform)
            pos.setXYZ(i,vert.x,vert.y,vert.z)
            normal.setXYZ(i,norm.x,norm.y,norm.z)
            uv.setXY(i,a[j+offset+u]*2,a[j+offset+k]*2)
            color.setXYZ(i,pigment.r*light,pigment.g*light,pigment.b*light)
            i++
          }
        }
      }
      node.visible=true
      g.setDrawRange(0,i)
      for(const attr of Object.values(g.attributes)){
        const a=attr as T.BufferAttribute
        a.clearUpdateRanges()
        a.addUpdateRange(0,i*a.itemSize)
        a.needsUpdate=true
      }
    }
  }
}

function at(p:Piece,alpha:number){
  p.body.translation(position)
  p.body.rotation(orientation)
  if(p.body.isDynamic()&&alpha<1){
    position.lerp(p.previous,1-alpha)
    orientation.slerp(p.prevRot,1-alpha)
  }
  return matrix.compose(position,orientation,unit)
}

export class SolidView {
  readonly root=new T.Group()
  private readonly blood=new Splashes(this.root)
  private readonly models=new Map<number,Entry>()
  private readonly batches=new Map<string,Instance>()
  private readonly finishes=new Map<Matter,T.MeshStandardMaterial>()
  private readonly debris=new Stones(this.root)
  private readonly seen=new Set<number>()
  readonly feeds:Broadcast
  constructor(readonly bay:Bay,readonly fleet:Fleet){this.feeds=new Broadcast(bay.circuits)}
  private instance(g:T.BufferGeometry,m:T.Material,at:T.Matrix4,cast:boolean,col?:T.Color){
    const key=g.id+'/'+m.id
    let inst=this.batches.get(key)
    if(!inst||inst.used>=inst.mesh.instanceMatrix.count){
      const size=inst?inst.mesh.instanceMatrix.count*2:g===block?128:6
      const mesh=new T.InstancedMesh(g,m,size)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled=false
      mesh.receiveShadow=true
      mesh.castShadow=cast
      if(col)mesh.setColorAt(0,col)
      if(inst){
        mesh.instanceMatrix.array.set(inst.mesh.instanceMatrix.array)
        if(mesh.instanceColor&&inst.mesh.instanceColor)mesh.instanceColor.array.set(inst.mesh.instanceColor.array)
        this.root.remove(inst.mesh)
        inst.mesh.dispose()
      }
      this.root.add(mesh)
      inst={mesh,used:inst?.used??0,late:0}
      this.batches.set(key,inst)
    }
    const mesh=inst.mesh
    if(col)mesh.setColorAt(inst.used,col)
    mesh.setMatrixAt(inst.used++,at)
  }
  private details(p:Piece){
    const spec=p.spec
    let entry=this.models.get(spec.id)
    if(entry?.spec===spec)return entry
    if(entry)this.release(entry)
    const who=spec.human
    const root=who?humanPart(who.job,who.bone,who.side,spec.tint):prototype(spec.item,spec.tint)
    const unique=!!spec.dents?.length
    if(spec.panels)dressWagon(root,spec.panels)
    if(spec.dents?.length)deform(root,spec.dents)
    const animated=isControl(spec.item)||isTuner(spec.item)||driveable(spec.item)||isAnimatedDiversion(spec.item)||who?.bone==='head'||spec.item==='thruster'||spec.item==='monitor'||unique
    const meshes:T.Mesh[]=[]
    root.traverse(n=>{if(n instanceof T.Mesh)meshes.push(n)})
    root.updateMatrixWorld(true)
    if(animated)this.root.add(root)
    entry={spec,root,animated,meshes,unique}
    this.models.set(spec.id,entry)
    return entry
  }
  private animate(entry:Entry,piece:Piece,transform:T.Matrix4,alpha:number){
    const root=entry.root
    root.visible=true
    transform.decompose(root.position,root.quaternion,root.scale)
    const {item,id}=piece.spec
    if(isTuner(item))this.feeds.pose(root,piece,this.bay.time)
    if(isControl(item))poseSwitchgear(root,item,piece.powered,this.bay.time,phase(piece,this.bay.time),!!piece.spec.dial)
    if(isAnimatedDiversion(item))animateProp(root,piece,this.bay.time)
    if(piece.spec.human?.bone==='head'){
      const hips=this.bay.pieces.get(piece.spec.human.actor)
      const alert=hips?.powered?0:Math.min(1,.32+piece.prevVel.length()*.048)
      setExpression(root,Math.max(piece.spec.human.expression??0,alert))
    }
    const ride=this.fleet.rides.get(id)
    if(ride&&item==='avion')poseAvion(root,ride)
    if(ride&&item==='launch')poseLaunch(root,ride)
    if(ride&&item==='wagon'){
      const wheel=root.getObjectByName('steering')
      const needle=root.getObjectByName('speedNeedle')
      if(wheel)wheel.rotation.z=ride.steer*2.9
      if(needle)needle.rotation.z=2.36-Math.min(1,ride.speed*3.6/160)*4.72
    }
    const fork=piece.fork
    if(fork){
      const height=T.MathUtils.lerp(fork.prevHeight,fork.height,alpha)
      const angle=T.MathUtils.lerp(fork.prevAngle,fork.angle,alpha)
      poseForklift(root,height,angle,ride?.steer,fork.pump,this.fleet.driver===id||this.fleet.occupied(id),ride?.reverse,this.bay.time)
    }
    if(ride&&(item==='wagon'||item==='buggy'||fork)){
      const names=['FL','FR','RL','RR']
      for(let i=0;i<4;i++){
        const w=ride.wheels[i]
        const tire=root.getObjectByName(names[i])
        if(!tire)continue
        tire.position.y=w.center
        tire.rotation.set(w.spin,w.turn,0,'YXZ')
      }
    }
    if(ride&&item==='jet')for(const [n,s] of [['fanL',1],['fanR',-1]] as const){
      const disk=root.getObjectByName(n)
      if(disk)disk.rotation.y=ride.spin*s
    }
    if(item==='monitor'){
      for(const m of root.children){
        if(m.name==='on')m.visible=piece.powered
        if(m.name==='off')m.visible=!piece.powered
      }
    }
    if(item==='thruster'){
      const fan=root.getObjectByName('fan')
      if(fan&&piece.powered)fan.rotation.y=this.bay.time*22
    }
  }
  private release(e:Entry){
    if(e.animated)this.root.remove(e.root)
    if(e.unique)for(const m of e.meshes)m.geometry.dispose()
  }
  update(camera:T.PerspectiveCamera,alpha:number) {
    setDeviceTime(this.bay.time)
    this.seen.clear()
    this.debris.start()
    this.blood.start()
    camera.updateMatrixWorld(true)
    project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(project)
    for(const batch of this.batches.values())batch.used=0
    for(const [id,p] of this.bay.pieces){
      const {spec}=p
      const transform=at(p,alpha)
      const distance=position.distanceToSquared(camera.position)
      sphere.center.copy(position)
      sphere.radius=(spec.size[0]+spec.size[1]+spec.size[2])*.5
      if(distance>24**2&&!frustum.intersectsSphere(sphere))continue
      if(spec.wounds&&this.bay.actors.gore)this.blood.add(spec.wounds,transform)
      if(spec.item==='shard'){
        if(distance<shadowCap*shadowCap)this.debris.add(p)
        continue
      }
      if(isRaw(spec.item)){
        let m=this.finishes.get(spec.material)
        if(!m){m=metric(spec.material);this.finishes.set(spec.material,m)}
        tint.setHex(spec.tint??baseColor(spec.item)).multiplyScalar(.64+.36*clamp(p.health,0,1))
        this.instance(block,m,transform.scale(scale.fromArray(spec.size)),spec.material!=='glass',tint)
        continue
      }
      if(distance>220*220&&!driveable(spec.item))continue
      const entry=this.details(p)
      this.seen.add(id)
      if(entry.animated)this.animate(entry,p,transform,alpha)
      else for(const m of entry.meshes)
        this.instance(m.geometry,m.material as T.Material,tmp.multiplyMatrices(transform,m.matrixWorld),m.castShadow)
    }
    for (const [id,e] of this.models){
      if(!this.bay.pieces.has(id)){
        this.release(e)
        this.models.delete(id)
      }else if(!this.seen.has(id))e.root.visible=false
    }
    for(const [key,inst] of this.batches){
      const {mesh,used}=inst
      mesh.visible=used>0
      mesh.count=used
      if(!used){
        if(++inst.late>90){
          this.root.remove(mesh)
          mesh.dispose()
          this.batches.delete(key)
        }
        continue
      }
      inst.late=0
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    this.blood.flush(this.bay.actors)
    this.debris.flush(alpha)
  }
}
