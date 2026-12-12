import * as T from 'three'
import { poseForklift } from '../objects/forklift'
import { dressWagon } from '../objects/wagon'
import { type Course, type CourseRecord, ghostAt } from '../sim/course'
import { machineLayout } from '../sim/driver'
import type { Person } from '../sim/people'
import type { BodyState } from '../sim/types'
import { Avatar } from './avatar'
import { prototype } from './parts'

// Freeze the starting assembly in the seat's coordinate system. Never follow
// links through the foundation or attach live physics bodies to the replay.
function vehicle(course:Course,seat:BodyState,driver:T.Group){
  const rig=new T.Group()
  rig.add(driver)
  const {world}=course.save.data
  const byId=new Map(world.bodies.map(b=>[b.spec.id,b]))
  const machine=machineLayout(seat.spec.id,id=>byId.get(id)?.spec.item,world.ties)
  const inverse=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().fromArray(seat.state,3))
    .setPosition(seat.state[0],seat.state[1],seat.state[2]).invert()
  let vertices=0
  for(const id of machine?.ids??[seat.spec.id]){
    const body=byId.get(id)
    if(!body||body.state[15]||body.spec.human||body.spec.item==='shard'||body.spec.item==='structure')continue
    const {spec,state,forks}=body
    const part=prototype(spec.item)
    if(spec.panels)dressWagon(part,spec.panels)
    if(forks)poseForklift(part,forks[0],forks[1])
    part.position.fromArray(state)
    part.quaternion.fromArray(state,3)
    part.applyMatrix4(inverse)
    rig.add(part)
    part.traverseVisible(n=>{if(n instanceof T.Mesh)vertices+=n.geometry.attributes.position.count})
    if(vertices>=240000)break
  }
  rig.updateMatrixWorld()
  return rig
}

// Each runner segment has one rigid transform. A vehicle
// and its seated driver share a single transform, regardless of part count.
function silhouette(parts:T.Object3D[]){
  const surfaces:{g:T.BufferGeometry;matrix:T.Matrix4;slot:number}[]=[]
  let count=0,length=0
  parts.forEach((part,slot)=>{
    const inverse=part.matrixWorld.clone().invert()
    part.traverseVisible(node=>{
      if(!(node instanceof T.Mesh)||node.material.transparent&&node.material.opacity<.65)return
      const g:T.BufferGeometry=node.geometry
      if(!g.attributes.normal)return
      surfaces.push({g,matrix:new T.Matrix4().multiplyMatrices(inverse,node.matrixWorld),slot})
      count+=g.attributes.position.count
      length+=g.index?.count??g.attributes.position.count
    })
  })
  const pos=new T.BufferAttribute(new Float32Array(count*3),3)
  const norm=new T.BufferAttribute(new Float32Array(count*3),3)
  const slots=new Uint8Array(count),indices=count>65535?new Uint32Array(length):new Uint16Array(length)
  const v=new T.Vector3(),n=new T.Matrix3()
  let base=0,next=0
  for(const {g,matrix,slot} of surfaces){
    const {position,normal}=g.attributes
    n.getNormalMatrix(matrix)
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(matrix)
      pos.setXYZ(base+i,v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(n)
      norm.setXYZ(base+i,v.x,v.y,v.z)
    }
    slots.fill(slot,base,base+position.count)
    if(g.index)for(let i=0;i<g.index.count;i++)indices[next++]=base+g.index.getX(i)
    else for(let i=0;i<position.count;i++)indices[next++]=base+i
    base+=position.count
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',pos)
  geo.setAttribute('normal',norm)
  geo.setAttribute('slot',new T.BufferAttribute(slots,1))
  geo.setIndex(new T.BufferAttribute(indices,1))
  if(parts.length>1)geo.boundingSphere=new T.Sphere(new T.Vector3(),1.7)
  return geo
}

function tracer(parts:T.Object3D[]){
  return new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,depthFunc:T.EqualDepth,
    defines:{JOINTS:parts.length},
    uniforms:{joints:{value:parts.map(p=>p.matrixWorld)},fade:{value:0}},
    vertexShader:`
      attribute float slot;
      uniform mat4 joints[JOINTS];
      varying vec3 eye,face;
      void main(){
        mat4 pose=joints[int(slot)];
        vec4 p=modelViewMatrix*(pose*vec4(position,1.));
        face=normalMatrix*(mat3(pose)*normal);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float fade;
      varying vec3 eye,face;
      void main(){
        if(eye.z<.65)discard;
        vec3 n=normalize(face);
        float edge=pow(max(0.,1.-abs(dot(n,normalize(eye)))),2.);
        float light=.48+.38*n.y+.14*n.z;
        vec3 tint=mix(vec3(.009,.12,.32),vec3(.16,1.,1.27),light)+edge*vec3(.46,.79,.92);
        gl_FragColor=vec4(tint,fade*smoothstep(.65,2.18,eye.z)*(.39+.29*edge));
      }`
  })
}

export class CourseGhost {
  readonly root=new T.Group()
  private course?:Course
  private record?:CourseRecord
  private depth?:T.ShaderMaterial
  private mesh?:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private runner?:Avatar
  private job:Person='foreman'
  private stride=0
  private last=0
  private readonly velocity=new T.Vector3()
  private readonly inverse=new T.Quaternion()

  load(course:Course,record:CourseRecord,job:Person='foreman'){
    if(this.course===course&&this.job===job){
      this.record=record
      this.draw(0)
      return
    }
    this.clear()
    const {pilot,world}=course.save.data
    const seat=world.bodies.find(b=>b.spec.id===pilot.ride)
    const avatar=new Avatar()
    avatar.replay(job,seat?.spec.item)
    const parts=seat?[vehicle(course,seat,avatar.root)]:avatar.segments
    if(!seat)this.runner=avatar
    this.job=job
    this.course=course
    this.record=record
    const skin=tracer(parts),geo=silhouette(parts)
    // Draw only the nearest layer. Otherwise transparent dashboard, seats
    // and bodywork accumulate until a car appears almost solid.
    const depth=skin.clone()
    depth.uniforms=skin.uniforms
    depth.depthFunc=T.LessDepth
    depth.colorWrite=false
    depth.depthWrite=true
    this.depth=depth
    this.mesh=new T.Mesh(geo,skin)
    this.mesh.renderOrder=1
    this.root.renderOrder=10
    this.root.add(new T.Mesh(geo,depth),this.mesh)
    this.draw(0)
  }
  draw(seconds:number){
    const {record,mesh,root,runner,velocity}=this
    if(!record||!mesh)return
    velocity.copy(root.position)
    root.visible=ghostAt(record,seconds,root.position,root.quaternion)
    if(!root.visible)return
    mesh.material.uniforms.fade.value=T.MathUtils.smoothstep(seconds,0,.4)*T.MathUtils.smoothstep(record.time-seconds,0,.18)
    root.visible=mesh.material.uniforms.fade.value>0
    if(!runner||seconds===this.last)return
    const dt=seconds-this.last
    if(dt<0)this.stride=0
    velocity.subVectors(root.position,velocity).multiplyScalar(dt>0?1/dt:0)
    velocity.applyQuaternion(this.inverse.copy(root.quaternion).invert())
    const speed=Math.hypot(velocity.x,velocity.z)
    this.stride+=speed*dt*Math.PI/(1.62+speed*.04)
    runner.replay(this.job,undefined,velocity,this.stride)
    this.last=seconds
  }
  clear(){
    this.root.visible=false
    this.root.clear()
    this.mesh?.geometry.dispose()
    this.mesh?.material.dispose()
    this.depth?.dispose()
    this.course=this.record=this.mesh=this.depth=this.runner=undefined
    this.last=this.stride=0
  }
}
