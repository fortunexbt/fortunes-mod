import { breakFrame, driveDoor, swingDoor } from './construction'
import { Circuits, isTuner } from './circuit'
import { updateDiversion } from './props'
import { floatLaunch } from './launch'
import { damageCoach } from './coachwork'
import { Chaos, device, type Wave } from './chaos'
import { Actors } from './actors'
import R from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import { SEA_LEVEL, type Surface, type XYZ, type WorldHit } from '../world-contract'
import { type Building, driveable, type Item, type Matter, parts } from './catalog'
import { clamp, quat, rotation, STEP, up, v, vec, zero, type Vec } from './kit'
import type { BodyState, Effect, Hit, Join, Mark, MarkStyle, Piece, SceneState, Spec, Tie, WorldSettings } from './types'
import { attachShapes, LoadPaths } from './solids'
import { fracture } from './fracture'
import { skeleton } from './people'
import { unit } from './validate'

const RESISTANCE = {glass:72, concrete:1100, brick:450, steel:1690, wood:320}
const DENSITY = {glass:67, concrete:185, brick:137, steel:150, wood:72}
const FLOAT:Record<Matter,number>={glass:.31,concrete:.39,brick:.53,steel:.29,wood:1.75,cloth:1.36,rubber:1.86,plastic:1.6,foam:3.7}
const identity=quat()
const GRAVITY=12.4
export const MARK_LIMIT=1050
export const RUBBLE_LIMIT=215
export const HULL_LIMIT=1220
export const HIT_LIMIT=65536
export const TIE_LIMIT=8000
const surfaceNormal=new Vector3(0,0,1)

// History shares these records across frames. The only nested vectors are
// the two local axes of a joint.
function remember<T extends Mark|Tie|WorldHit>(record:T):T{
  if('axes' in record&&Array.isArray(record.axes))for(const axis of record.axes)Object.freeze(axis)
  for(const field of Object.values(record))if(Array.isArray(field))Object.freeze(field)
  return Object.freeze(record)
}

// A caller can freeze an imported array without freezing its contents.
const recorded=new WeakSet<object>()
function share<T extends Mark|Tie|WorldHit>(rows:T[]):T[]{
  if(!recorded.has(rows)){
    Object.freeze(rows)
    recorded.add(rows)
  }
  return rows
}
function restored<T extends Mark|Tie|WorldHit>(rows:T[]):T[]{
  return recorded.has(rows)?rows:structuredClone(rows).map(remember)
}
// Paint, dents and countdowns replace the spec but leave the shape intact.
function sameShape(a:Spec,b:Spec){
  return a.item===b.item&&a.size===b.size&&a.material===b.material&&a.mass===b.mass&&a.human?.bone===b.human?.bone&&a.triangles===b.triangles
}

export function toLocal(p:Piece|undefined,x:Vector3) {
  return p ? x.clone().sub(p.body.translation()).applyQuaternion(quat(p.body.rotation()).invert()) : x.clone()
}
export function fromLocal(p:Piece|undefined,x:Vector3) {
  return p ? x.clone().applyQuaternion(p.body.rotation()).add(p.body.translation()) : x.clone()
}
export function impactPoint(piece:Piece,point:Vector3) {
  const local=toLocal(piece,point)
  const half=vec(piece.spec.size).multiplyScalar(.5)
  return fromLocal(piece,local.clamp(half.clone().negate(),half))
}
export function flatAngle(normal:Vector3, axis:Vector3){
  const tangent=axis.clone().applyQuaternion(new Quaternion().setFromUnitVectors(normal,surfaceNormal))
  return Math.atan2(-tangent.x,tangent.y)
}

export class Bay {
  readonly world = new R.World({x:0,y:-GRAVITY,z:0})
  readonly messages = new R.EventQueue(true)
  readonly pieces = new Map<number,Piece>()
  readonly ties = new Map<number,{joint?:R.ImpulseJoint;spec:Tie}>()
  readonly circuits=new Circuits(this)
  private savedTies?:Tie[]
  readonly byBody = new Map<number,Piece>()
  readonly foundation = this.world.createRigidBody(R.RigidBodyDesc.fixed())
  readonly loads = new LoadPaths()
  readonly actors=new Actors(this)
  readonly chaos=new Chaos(this)
  readonly changed = new Set<string>()
  private readonly staticCache=new WeakMap<Piece,BodyState>()
  readonly rubble = new Set<number>()
  marks: Mark[]=[]
  hits: WorldHit[]=[]
  readonly surroundings: { step?:(time:number)=>void; impact:(point:Vector3,energy:number,radius:number)=>void; restoreDamage:(hits:WorldHit[])=>void }[]=[]
  private pendingHits:WorldHit[]=[]
  settings: WorldSettings = { gravity:1,night:0,rain:0,cycle:false,gust:0,damage:1 }
  time=0
  seq=1
  // A mirror copies poses from a host and never steps. Set before populating.
  mirror=false
  muted=false
  actor?:number
  deed?:number
  onMake?:(p:Piece)=>void
  emit:(event:Effect)=>void=()=>{}
  broken:(piece: Piece)=>void=()=>{}
  readonly onRemove=new Set<(piece:Piece)=>void>()
  onStep:()=>void=()=>{}
  private wave=0
  private shardsThisStep=0
  private fracturesThisStep=0
  private activeGravity=1
  private readonly destroyQueue = new Map<Piece, { point:Vector3; direction:Vector3; force:number }>()
  constructor() {
    this.world.timestep=STEP
    this.world.numSolverIterations=6
    this.world.maxCcdSubsteps=2
  }
  dispose(){
    this.messages.free()
    this.world.free()
  }
  readonly treads=new Set<R.RigidBody>()
  private movingSurface(shapes:R.ColliderDesc[],grip:number,kind?:'tread'){
    const body=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    if(kind==='tread')this.treads.add(body)
    for(const shape of shapes)this.world.createCollider(shape.setDensity(0).setFriction(grip),body)
    const pos=v(),current=v()
    let orientation:Quaternion|undefined
    return (p:XYZ,r:XYZ)=>{
      const q=r[0]||r[1]||r[2]?rotation(r):identity
      // A parked platform is ordinary ground. Leaving a resting floor
      // kinematic can trap a walking capsule on repeated tangent contacts.
      const parked=orientation?.equals(q)&&pos.x===p[0]&&pos.y===p[1]&&pos.z===p[2]
      pos.fromArray(p)
      if(parked&&body.isFixed())return
      if(parked)body.setBodyType(R.RigidBodyType.Fixed,true)
      else if(body.isFixed())body.setBodyType(R.RigidBodyType.KinematicPositionBased,true)
      body.translation(current)
      if(!orientation||parked||current.distanceToSquared(pos)>9){
        body.setTranslation(pos,true)
        body.setRotation(q,true)
      }
      if(!parked){
        body.setNextKinematicTranslation(pos)
        body.setNextKinematicRotation(q)
      }
      orientation=q
    }
  }
  private readonly stepListeners=new Set<(dt:number)=>void>()
  private readonly restoreListeners=new Set<(time:number)=>void>()
  readonly surface:Surface = {
    time:()=>this.time,
    onRestore:fn=>this.restoreListeners.add(fn),
    onStep:fn=>this.stepListeners.add(fn),
    movingMesh:(vertices,indices,grip=.86)=>this.movingSurface([
      R.ColliderDesc.trimesh(vertices,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED)
    ],grip),
    movingBoxes:(boxes,grip=.86,kind)=>this.movingSurface(boxes.map(({size,center,rotation:angles})=>
      R.ColliderDesc.cuboid(size[0]/2,size[1]/2,size[2]/2).setTranslation(...center).setRotation(rotation(angles))
    ),grip,kind),
    box:(size,center,angles,grip=.79)=>{
      const collider=this.world.createCollider(R.ColliderDesc.cuboid(size[0]/2,size[1]/2,size[2]/2)
        .setDensity(0).setFriction(grip).setTranslation(...center).setRotation(rotation(angles)),this.foundation)
      return (p,r)=>{
        if(!collider.isValid())return
        if(!p){this.world.removeCollider(collider,true);return}
        collider.setTranslationWrtParent(vec(p))
        collider.setRotationWrtParent(rotation(r))
      }
    },
    cylinder:(r,h,center,angles,grip=.79)=>{
      const collider=this.world.createCollider(R.ColliderDesc.cylinder(h/2,r)
        .setDensity(0).setFriction(grip).setTranslation(...center).setRotation(rotation(angles)),this.foundation)
      return (p,r)=>{
        if(!collider.isValid())return
        if(!p){this.world.removeCollider(collider,true);return}
        collider.setTranslationWrtParent(vec(p))
        collider.setRotationWrtParent(rotation(r))
      }
    },
    mesh:(vertices,indices,grip=.79)=>{
      const collider=this.world.createCollider(R.ColliderDesc.trimesh(vertices,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED)
        .setDensity(0).setFriction(grip),this.foundation)
      return (v,i)=>{
        if(!collider.isValid())return
        if(v&&i)collider.setShape(new R.TriMesh(v,i,R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED))
        else this.world.removeCollider(collider,true)
      }
    }
  }
  readonly structure=(size:XYZ,center:XYZ,material:Building,tint:number,angles?:XYZ,group?:string) => {
    const volume=size[0]*size[1]*size[2]
    const mass=clamp(volume*DENSITY[material],3,805)
    const strength=RESISTANCE[material]*clamp(Math.cbrt(volume)*.7+.36,.51,1.9)
    return this.insert({id:this.seq++,item:'structure',mass,size,material,tint,group,strength,born:this.time},
      vec(center),rotation(angles),true)
  }
  make(item:Item, position:Vector3, orientation=quat(), tint?:number, fixed=false, spec?:Partial<Spec>){
    const base=parts[item]
    const p=this.insert({id:this.seq++,item,mass:base.mass,size:base.size,material:base.material,strength:base.strength,tint,born:this.time,...spec},position,orientation,fixed)
    this.onMake?.(p)
    return p
  }
  private insert(spec:Spec,position:Vector3,orientation:Quaternion,fixed:boolean):Piece {
    const desc=fixed?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()
    if(this.mirror)desc.lockTranslations().lockRotations()
    desc.setTranslation(position.x,position.y,position.z).setRotation(orientation)
      .setLinearDamping(spec.item==='pendulum'?.003:spec.item==='ball'?.21:spec.item==='buoy'?.88:.048)
      .setAngularDamping(spec.human?1.25:spec.item==='shard'?.49:spec.item==='buoy'?1.5:.21)
    const body=this.world.createRigidBody(desc)
    const piece: Piece={
      spec,body,health:1,powered:spec.item==='buoy'||spec.item==='spring'||isTuner(spec.item),
      previous:position.clone(),prevRot:orientation.clone(), prevVel:v(),
      lastImpact:-1,lastSplash:-1,lastBounce:-1
    }
    attachShapes(this.world,piece)
    if(this.mirror)this.seal(piece)
    this.pieces.set(spec.id,piece)
    this.circuits.add(piece)
    this.byBody.set(body.handle,piece)
    if(piece.fork)this.byBody.set(piece.fork.carriage.handle,piece)
    if(spec.item==='shard')this.rubble.add(spec.id)
    return piece
  }
  // Muted colliders make no contact pairs, but every query still sees them.
  private seal(p:Piece){
    const {body}=p
    body.lockTranslations(true,false)
    body.lockRotations(true,false)
    for(let i=0;i<body.numColliders();i++)body.collider(i).setCollisionGroups(0)
    p.fork?.seal()
  }
  get budget(){return HULL_LIMIT-this.pieces.size+this.rubble.size}
  canLink(count=1,released=0){
    // Keep room for every pilot, and always two, to bail out into articulated bodies.
    const pilots=Math.max(2,1+this.chaos.guests.size)
    return count===0||this.ties.size-released+count<=TIE_LIMIT-pilots*(skeleton.length-1)
  }
  bodyPiece(c:R.Collider|undefined|null){
    const p=c?.parent()
    return p?this.byBody.get(p.handle):undefined
  }
  cast(origin:Vec,dir:Vec,length=140,ignore?:R.RigidBody,filter?: (c:R.Collider)=>boolean):Hit|undefined{
    const ray=new R.Ray(origin,dir)
    const hit=this.world.castRayAndGetNormal(ray,length,true,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,ignore,filter)
    if(!hit)return
    const normal=v(hit.normal)
    if(normal.lengthSq()<.001)normal.copy(dir).negate()
    return { point:v(ray.pointAt(hit.timeOfImpact)),normal:normal.normalize(),distance:hit.timeOfImpact,
      piece:this.bodyPiece(hit.collider), collider:hit.collider}
  }
  pin(piece:Piece,fixed:boolean){
    if(this.pieces.get(piece.spec.id)!==piece||fixed===piece.body.isFixed())return
    const {body}=piece
    if(fixed){
      body.setLinvel(zero,false)
      body.setAngvel(zero,false)
    }
    body.setBodyType(fixed?R.RigidBodyType.Fixed:R.RigidBodyType.Dynamic,true)
    piece.fork?.pin(fixed)
    if(this.mirror)this.seal(piece)
    if(!fixed){
      body.wakeUp()
      if(piece.spec.group)this.changed.add(piece.spec.group)
    }
    this.staticCache.delete(piece)
  }
  detach(id:number,includeInternal=false) {
    for(const [key,{spec}] of this.ties){
      if((includeInternal||!spec.internal&&spec.type!=='wire')&&(spec.a===id||spec.b===id))this.unlink(key)
    }
  }
  unlink(key:number){
    const link=this.ties.get(key)
    if(!link)return
    if(link.joint?.isValid())this.world.removeImpulseJoint(link.joint,true)
    if(link.spec.type==='wire')this.circuits.unwire(link.spec)
    this.ties.delete(key)
    this.savedTies=undefined
  }
  remove(p:Piece,transient=false){
    const id=p.spec.id
    if(this.pieces.get(id)!==p)return
    if(p.spec.group&&!transient)this.changed.add(p.spec.group)
    this.detach(id,true)
    if(p.fork){
      this.byBody.delete(p.fork.carriage.handle)
      this.world.removeRigidBody(p.fork.carriage)
    }
    this.byBody.delete(p.body.handle)
    this.circuits.remove(p)
    this.pieces.delete(id)
    this.rubble.delete(id)
    this.destroyQueue.delete(p)
    this.world.removeRigidBody(p.body)
    if(!transient&&p.spec.item!=='shard')this.removeMarks(id)
    for(const listener of this.onRemove)listener(p)
  }
  assembly(id:number,includeInternal=true,wired=false){
    const members=new Set([id])
    const parts:Piece[]=[]
    for(const n of members){
      const piece=this.pieces.get(n)
      if(!piece)continue
      parts.push(piece)
      for(const {spec} of this.ties.values()){
        if(!includeInternal&&spec.internal||!wired&&spec.type==='wire')continue
        if(spec.a===n&&spec.b)members.add(spec.b)
        if(spec.b===n&&spec.a)members.add(spec.a)
      }
    }
    return parts
  }
  connect(a:Piece|undefined,b:Piece|undefined,type:Join,at:Vector3,end:Vector3,axis=up,internal=false,rest?:number){
    if(a===b||this.ties.size>=TIE_LIMIT||!internal&&!this.canLink())return
    if(a&&this.pieces.get(a.spec.id)!==a||b&&this.pieces.get(b.spec.id)!==b)return
    const rotA=quat(a?.body.rotation()),rotB=quat(b?.body.rotation())
    const pivot=at.clone().lerp(end,.5)
    const isPivot=type==='socket'||type==='axle'||type==='weld'
    const spec:Tie={
      id:this.seq++,a:a?.spec.id??0,b:b?.spec.id??0,type, internal,
      anchorA:toLocal(a,isPivot?pivot:at).toArray(),anchorB:toLocal(b,isPivot?pivot:end).toArray(),
      rotation:rotB.clone().invert().multiply(rotA).toArray(),
      length:Math.max(.05,rest??at.distanceTo(end)),
      axes:[axis.clone().applyQuaternion(rotA.invert()).toArray(),axis.clone().applyQuaternion(rotB.invert()).toArray()]
    }
    return this.bind(remember(spec))
  }
  link(spec:Tie){
    return this.bind(remember(structuredClone(spec)))
  }
  private bind(spec:Tie){
    if(this.ties.size>=TIE_LIMIT||this.ties.has(spec.id))return
    if(spec.type==='wire'||this.mirror){
      if(spec.type==='wire'&&!this.circuits.wire(spec))return
      this.ties.set(spec.id,{spec})
      this.savedTies=undefined
      return spec
    }
    const a=spec.a?this.pieces.get(spec.a)?.body:this.foundation
    const b=spec.b?this.pieces.get(spec.b)?.body:this.foundation
    if(!a||!b||a===b)return
    const l=vec(spec.anchorA),r=vec(spec.anchorB)
    const mass=Math.max(2,Math.min(a.isFixed()?100:b.mass(),b.isFixed()?100:a.mass()))
    let def:R.JointData
    switch(spec.type){
      case 'weld':def=R.JointData.fixed(l,quat(),r,new Quaternion(...spec.rotation));break
      case 'axle':
        if(!spec.axes||!unit(spec.axes[0])||!unit(spec.axes[1]))return
        def=R.JointData.revoluteWithAxes(l,r,vec(spec.axes[0]),vec(spec.axes[1]))
        break
      case 'cable':def=R.JointData.rope(spec.length,l,r);break
      case 'elastic':def=R.JointData.spring(spec.length*.76,65*mass,4*mass,l,r);break
      case 'socket':def=R.JointData.spherical(l,r);break
      default:return
    }
    const joint=this.world.createImpulseJoint(def,a,b,true)
    if((spec.type==='weld'||spec.type==='axle'||spec.type==='socket')&&spec.a&&spec.b)joint.setContactsEnabled(false)
    if(spec.type==='axle'&&this.pieces.get(spec.a)?.spec.item==='bayArch'){
      const leaf=this.pieces.get(spec.b)
      if(leaf?.spec.item==='bayLeaf')driveDoor(joint,leaf.powered)
    }
    if(spec.type==='axle'&&spec.internal){
      const bone=this.pieces.get(spec.b)?.spec.human?.bone
      if(bone==='elbow'||bone==='calf'){
        const hinge=joint as R.RevoluteImpulseJoint
        if(bone==='elbow')hinge.setLimits(-.12,2.44)
        else hinge.setLimits(-2.56,.105)
      }
    }
    this.ties.set(spec.id,{spec,joint})
    this.savedTies=undefined
    return spec
  }
  effect(kind:Effect['kind'],point:Vector3,power=1,normal=up,piece?:Piece,material?:Matter,tint=piece?.spec.tint,ear?:number){
    if(this.muted)return
    const e:Effect={kind,point:point.clone(),power,normal:normal.clone(),material:material??piece?.spec.material??'concrete',
      id:piece?.spec.id,item:piece?.spec.item,tint}
    if(ear!==undefined)e.ear=ear
    if(this.actor!==undefined)e.by=this.actor
    if(this.deed!==undefined)e.act=this.deed
    this.emit(e)
  }
  mark(kind:MarkStyle,point:Vector3,normal:Vector3,size:number,height=size,dir?:Vector3,p?:Piece){
    if(this.mirror||p?.spec.item==='shard')return
    const inv=p?quat(p.body.rotation()).invert():quat()
    const n=normal.clone().applyQuaternion(inv).normalize()
    const angle=dir?flatAngle(n,dir.clone().applyQuaternion(inv)):Math.random()*Math.PI*2
    if(Object.isFrozen(this.marks))this.marks=this.marks.slice()
    this.marks.push(remember<Mark>({kind,point:toLocal(p,point).toArray(),normal:n.toArray(),size:[size,height],angle,body:p?.spec.id,time:this.time,seed:Math.floor(Math.random()*8)}))
    if(this.marks.length>MARK_LIMIT)this.marks.splice(0,55)
  }
  private removeMarks(id:number){
    if(this.marks.some(m=>m.body===id))this.marks=this.marks.filter(m=>m.body!==id)
  }
  strike(point:Vector3,energy:number,radius:number){
    // Never apply terrain damage that a saved world couldn't replay.
    if(energy<=.05||this.settings.damage<.02||this.hits.length+this.pendingHits.length>=HIT_LIMIT)return false
    this.pendingHits.push({p:point.toArray(),energy:energy*this.settings.damage,radius,time:this.time})
    return true
  }
  repair(p:Piece) {
    if(this.pieces.get(p.spec.id)!==p)return
    for(const part of this.assembly(p.spec.id)){
      part.health=1
      if(part.spec.dents||part.spec.panels)part.spec={...part.spec,dents:undefined,panels:undefined}
      this.staticCache.delete(part)
      this.removeMarks(part.spec.id)
    }
    this.effect('rebuild',v(p.body.translation()),1.2,up,p)
  }
  private dent(p:Piece,power:number,point:Vector3,direction:Vector3){
    const {spec}=p
    const code=spec.item
    if(code==='shard'||code==='structure'||spec.material==='cloth'||spec.material==='glass'||spec.material==='rubber')return
    const metal=spec.material==='steel'
    const limit=driveable(code)?1250:metal?340:167
    const strength=power*this.settings.damage/limit
    if(strength<.68||this.time-spec.born<.12)return
    const normal=direction.clone().applyQuaternion(quat(p.body.rotation()).invert()).normalize()
    const pos=toLocal(p,point)
    const radius=clamp(.26+.21*Math.sqrt(strength),.22,1.08)
    const depth=clamp(Math.cbrt(strength)*.041,.026,.153)
    const dents=[...(spec.dents??[]),{at:pos.toArray(),direction:normal.toArray(),radius,depth}].slice(-10)
    p.spec={...spec,dents}
    if(!spec.strength)p.health=Math.max(.15,p.health-depth*.61)
    if(code!=='ball'&&code!=='cube')this.mark('scrape',point,direction.clone().negate(),radius*.69,radius*.48,undefined,p)
  }
  damage(p:Piece,power:number,point:Vector3,direction:Vector3){
    if(device(p.spec.item)&&this.time-p.spec.born>.18&&power*this.settings.damage>Math.min(p.spec.mass*16,1220))this.chaos.cue(p,true)
    if(p.spec.item==='wagon'&&this.time-p.spec.born>.12)damageCoach(this,p,power*this.settings.damage,point,direction)
    this.dent(p,power,point,direction)
    const strength=p.spec.strength
    if(!strength||p.health<=0||this.time-p.spec.born<.02)return
    const loss=power*this.settings.damage/strength
    if(loss<.048)return
    p.health-=loss
    this.staticCache.delete(p)
    if(p.health<=0) this.destroyQueue.set(p,{point:point.clone(),direction:direction.clone(),force:power})
    else if(loss>.11){
      const size=clamp(1.5*loss,.28,Math.max(...p.spec.size)*.8)
      const normal=this.face(p,point)
      this.mark(p.spec.material==='steel'?'dent':p.spec.material==='glass'?'glass':'crack',impactPoint(p,point),normal,size,size,undefined,p)
    }
  }
  private face(p:Piece,point:Vector3) {
    const local=toLocal(p,point).divide(vec(p.spec.size))
    const [x,y,z]=local.toArray().map(Math.abs)
    const k=x>=y&&x>=z?0:y>=z?1:2
    return new Vector3().setComponent(k,Math.sign(local.getComponent(k))||1).applyQuaternion(p.body.rotation())
  }
  private shatter(p:Piece,point:Vector3,direction:Vector3,power:number){
    const {body,spec}=p
    const origin=v(body.translation()),q=quat(body.rotation()),velocity=v(body.linvel()).clampLength(0,22)
    const hit=toLocal(p,point)
    this.effect('smash',point,clamp(power/(spec.strength||1),.7,2),direction,p)
    this.broken(p)
    this.remove(p)
    const count=Math.min(this.fracturesThisStep<4?(spec.material==='glass'?11:spec.material==='wood'?7:8):4,38-this.shardsThisStep)
    this.fracturesThisStep++
    if(count<3)return
    const seed=spec.id*439+Math.round(this.time*10)
    const frame=breakFrame(spec,hit,seed,count)
    const pieces=frame??fracture(spec.size,hit,spec.material,seed,count)
    const volume=frame?frame.reduce((sum,f)=>sum+f.volume,0):spec.size.reduce((a,b)=>a*b,1)
    let shardIndex=0
    for(const {center,triangles,volume:vol,size} of pieces){
      if(this.rubble.size>=RUBBLE_LIMIT){
        const [id]=this.rubble
        const old=this.pieces.get(id)
        if(old)this.remove(old)
        else this.rubble.delete(id)
      }
      const pos=vec(center).applyQuaternion(q).add(origin)
      const shard=this.make('shard',pos,q,spec.tint,false,{
        triangles,tint:spec.item==='melon'?(shardIndex++%4===0?0x628235:0xed3c41):spec.item==='bottle'?0x3e773c:spec.item==='toilet'?0xe6e4da:spec.tint,material:spec.material,mass:Math.max(.09,spec.mass*vol/volume*.82),size
      })
      const push=clamp(power/(spec.mass+25),1,10)
      const outward=pos.clone().sub(point).normalize()
      const motion=outward.multiplyScalar(push*(.24+Math.random()*.42))
        .addScaledVector(direction,push*.76).add(velocity)
      motion.y+=.45+Math.random()*2.2
      shard.body.setLinvel(motion,true)
      shard.body.setAngvel(new Vector3().randomDirection().multiplyScalar(3+Math.random()*5),true)
      this.shardsThisStep++
    }
  }
  collapse(point:Vector3,material:Building,force:number){
    const tint={steel:0x566776,wood:0xb88757,glass:0xb8e6e9,brick:0xb66840,concrete:0xaea798}[material]
    const size:XYZ=[force*.78,Math.min(force*.28,.43),force*.83]
    const piece=this.make('structure',point,quat(),tint,false,{material,strength:590,mass:48*force,size})
    this.shatter(piece,point,up,force*610)
    this.effect('tear',point,force,up,undefined,material)
  }
  resolve(){
    this.actors.resolve()
    for(const [p,data] of this.destroyQueue){
      this.shatter(p,data.point,data.direction,data.force)
    }
    this.destroyQueue.clear()
    for(const key of this.changed){
      const loose=this.loads.unstable(key,this.pieces)
      if(loose.length){
        for(const p of loose){
          this.pin(p,false)
          p.body.setAngvel({x:.04,y:0,z:.085},true)
        }
        this.effect('tear',v(loose[0].body.translation()),Math.min(1.8,.47+loose.length*.115))
      }
    }
    this.changed.clear()
    if(this.pendingHits.length){
      if(Object.isFrozen(this.hits))this.hits=this.hits.slice()
      for(const hit of this.pendingHits){
        // Replay against the pose that actually received the impact, even
        // when a control queued it between two simulation steps.
        hit.time=this.time
        this.hits.push(remember(hit))
        for(const area of this.surroundings)area.impact(vec(hit.p),hit.energy,hit.radius)
      }
      this.pendingHits.length=0
    }
  }
  private contact(c1:R.Collider,c2:R.Collider){
    const a=this.bodyPiece(c1),b=this.bodyPiece(c2)
    if((!a&&!b)||(a?.spec.item==='shard'&&b?.spec.item==='shard'))return
    if(a?.spec.item==='spring'&&a.powered&&b)this.kick(a,b)
    if(b?.spec.item==='spring'&&b.powered&&a)this.kick(b,a)
    if(a?.spec.human&&a.spec.human.actor===b?.spec.human?.actor)return
    const relative=v(a?.prevVel).sub(b?.prevVel??zero)
    const delta=relative.length()
    if(delta<1.6)return
    let speed=0,point=v(),n=v()
    this.world.contactPair(c1,c2,(manifold,flipped)=>{
      if(!manifold.numSolverContacts())return
      const normal=v(manifold.normal()).multiplyScalar(flipped?-1:1)
      const closing=relative.dot(normal)
      if(closing<=speed)return
      const p=manifold.solverContactPoint(0)
      if(!p)return
      speed=closing
      point.copy(p)
      n.copy(normal)
    })
    if(speed<1.4)return
    const ma=a?.body.isDynamic()?a.spec.mass:Infinity
    const mb=b?.body.isDynamic()?b.spec.mass:Infinity
    const mass=1/(1/ma+1/mb)
    if(!Number.isFinite(mass))return
    const raw=mass*speed*(.39+speed*.031)
    const impulse=Math.min(raw,Math.sqrt(mass)*speed*10)
    const materialPiece=a?.spec.item==='structure'?a:b?.spec.item==='structure'?b:ma<=mb?a:b
    const actor=ma<=mb?a:b
    const isShard=actor?.spec.item==='shard'
    const force=clamp((impulse/415)**.52,.06,2.1)
    const neg=n.clone().negate()
    if(actor&&this.time-actor.lastImpact>(isShard?.22:.07)){
      actor.lastImpact=this.time
      if(!isShard||impulse>20)this.effect('clink',point,force,ma<=mb?neg:n,materialPiece)
      if(!isShard&&impulse>245&&speed>3.3) {
        const surface=ma<=mb?b:a
        const norm=ma<=mb?neg:n
        if(!surface&&impulse>680&&speed>5.7&&actor.spec.mass>11){
          this.strike(point,clamp(impulse/2900,.15,1.65),clamp(force*.61,.32,1.55))
        }
        if(!surface||surface.spec.item==='structure'||surface.spec.item==='wall') {
          const s=clamp(force*.42,.23,1.5)
          this.mark(impulse>1200?'crack':'scuff',point,norm,s,s,undefined,surface)
        }
      }
    }
    if(speed>2.8){
      if(a?.spec.human)this.actors.hit(a,point,neg,impulse/(48+19*a.spec.mass))
      if(b?.spec.human)this.actors.hit(b,point,n,impulse/(48+19*b.spec.mass))
      if(a)this.damage(a,impulse*(ma<mb?.74:1),point,neg)
      if(b)this.damage(b,impulse*(mb<ma?.74:1),point,n)
    }
  }
  private kick(p:Piece,other:Piece){
    if(!other.body.isDynamic()||this.time-other.lastBounce<.45)return
    const axis=up.clone().applyQuaternion(p.body.rotation())
    if(v(other.body.translation()).sub(p.body.translation()).dot(axis)<0)return
    other.lastBounce=this.time
    const motion=v(other.body.linvel())
    motion.addScaledVector(axis,22-motion.dot(axis))
    other.body.setLinvel(motion,true)
    this.effect('launch',v(p.body.translation()),1,axis,p)
  }
  pulse(center:Vector3,out:Vector3,strength=1,pull=false,direct?:Piece){
    const radius=(pull?12:5.7)*Math.sqrt(strength)
    const nearby:{part:Piece,point:Vector3,distance:number}[]=[]
    for(const part of this.pieces.values()){
      const point=impactPoint(part,center)
      const distance=point.distanceTo(center)
      if(distance<radius||part===direct)nearby.push({part,point,distance})
    }
    for(const {part,point,distance} of nearby){
      const {body,spec}=part
      const dir=v(body.translation()).sub(center).normalize()
      const fall=clamp(1-distance/radius,0,1)
      if(pull)dir.negate().addScaledVector(up,.17)
      else dir.multiplyScalar(.87).addScaledVector(out,part===direct?1.18:.44).addScaledVector(up,.19)
      dir.normalize()
      const factor=strength*fall**1.36
      if(!pull&&part.spec.human)this.actors.hit(part,point,dir,factor*(direct===part?.8:.52))
      if(!pull)this.damage(part,(part===direct?1840:1110)*factor,point,dir)
      if(body.isDynamic()){
        const push=(pull?21:24)*factor*clamp((80/spec.mass)**.26,.64,1.56)
        body.applyImpulseAtPoint(dir.multiplyScalar(spec.mass*push),v(body.translation()).lerp(point,.15),true)
      }
    }
    if(!pull)this.strike(center,strength,1.85*strength)
    this.effect(pull?'pull':'pulse',center,strength,out)
    if(!pull && (!direct || direct.spec.item==='structure'||direct.spec.item==='wall')){
      const s=clamp(1.58*strength,.65,3.8)
      this.mark('scorch',center,out.clone().negate(),s,s,undefined,direct)
    }
    // A release can be followed by a save before the next tick. Finish
    // fractures and terrain hits only after every target has received its impulse.
    if(!pull)this.resolve()
  }
  private forces(p:Piece){
    const {body,spec}=p
    const center=p.previous
    const velocity=p.prevVel
    if(spec.item==='launch')return floatLaunch(this,p)
    const height=spec.size[1]
    // Even the two wave crests combined stay below ten centimetres.
    if(!p.powered&&spec.item!=='form'&&!this.settings.gust&&center.y-height*.5>SEA_LEVEL+.1)return
    const water=SEA_LEVEL+.056*Math.sin(center.x*.65+this.wave)+.04*Math.sin(center.z*1.12-this.wave*1.17)
    const submerged=clamp((water-center.y)/height+.5,0,1)
    if(submerged>0){
      const vertical=velocity.y
      if(submerged<.5&&vertical<-2.9&&this.time-p.lastSplash>.48){
        this.effect('splash',new Vector3(center.x,water,center.z),clamp(-vertical*Math.cbrt(spec.mass)*.019,.18,2.35),up,p)
        p.lastSplash=this.time
      }
      const buoy=spec.item==='duck'?3.2:spec.item==='drum'?1.63:spec.item==='container'?1.44:FLOAT[spec.material]
      const impulse=v(velocity).multiplyScalar(-submerged*(1.75+velocity.length()*.11))
      impulse.y+=(GRAVITY*this.settings.gravity*buoy-vertical*1.5)*submerged
      impulse.x+=Math.cos(center.z*.18+this.wave*.4)*.83*submerged
      body.applyImpulse(impulse.multiplyScalar(spec.mass*STEP),false)
      const normal=up.clone().applyQuaternion(p.prevRot)
      const righting=normal.cross(up).multiplyScalar(spec.item==='duck'||spec.item==='drum'?1.1:.17)
      const drag=v(body.angvel()).multiplyScalar(-.147)
      body.applyTorqueImpulse(righting.add(drag).multiplyScalar(Math.min(height,1.7)*spec.mass*submerged*STEP),false)
    }else if(this.settings.gust>0&&spec.mass<110){
      const force=this.settings.gust*Math.sin(this.wave+center.y*.17)*STEP*spec.mass**.49*6
      body.applyImpulse({x:force*2,y:force*.05,z:force*.52},false)
    }
    if(spec.item==='form'&&height<=.02){
      const normal=up.clone().applyQuaternion(p.prevRot)
      const normalSpeed=velocity.dot(normal)
      const flutter=Math.sin(this.time*9.3+spec.id*.44)
      const resistance=normal.multiplyScalar(-normalSpeed*Math.abs(normalSpeed)*.94)
      resistance.addScaledVector(velocity,-.57).clampLength(0,63)
      body.applyImpulse(resistance.multiplyScalar(spec.mass*STEP),false)
      body.applyTorqueImpulse({x:.000023*flutter,y:.000004,z:.000016*Math.cos(this.time*6.6+spec.id)},false)
    }
    if(!p.powered||p.controlled)return
    if(spec.item==='washer'){
      const phase=this.time*24.6
      const imbalance=new Vector3(Math.sin(phase),Math.cos(phase)*1.5,.205).applyQuaternion(p.prevRot)
      body.applyImpulseAtPoint(imbalance.multiplyScalar(40),v(center).addScaledVector(up,.276),true)
      if(this.time-p.lastBounce>.91){
        p.lastBounce=this.time
        this.effect('squeak',center,.65,up,p)
      }
    }
    if(spec.item==='thruster'){
      const d=up.clone().applyQuaternion(p.prevRot)
      body.applyImpulse(d.multiplyScalar(2220*STEP),true)
    }else if(spec.item==='buoy'){
      const lift=clamp((46-center.y)*.19,0,1)
      body.applyImpulse({x:Math.cos(this.time+center.y)*.11,y:GRAVITY*(spec.mass+26)*STEP*lift,z:.05},true)
      body.applyTorqueImpulse(up.clone().applyQuaternion(p.prevRot).cross(up).multiplyScalar(.4),true)
    }
  }
  private gravityWell(field:Piece){
    const pos=v(field.body.translation())
    for(const p of this.pieces.values()){
      if(p===field||p.body.isFixed())continue
      const d=v(p.body.translation()).sub(pos)
      if(d.lengthSq()>108)continue
      const f=clamp((10.4-d.length())*.25,0,1)
      const u=v(p.body.linvel())
      const force=new Vector3(-d.x*3.1-d.z*3.6,(4-d.y)*8+GRAVITY*this.settings.gravity,-d.z*3.1+d.x*3.6)
      bodyForce(p,force.addScaledVector(u,-1.45).clampLength(0,56).multiplyScalar(f))
    }
  }
  step() {
    this.time+=STEP
    this.wave=this.time*1.35
    this.shardsThisStep=0
    this.fracturesThisStep=0
    for(const step of this.stepListeners)step(STEP)
    this.circuits.update()
    if(this.settings.cycle)this.settings.night=.5+.5*Math.sin(this.time*.021-Math.PI*.5)
    if(this.activeGravity!==this.settings.gravity){
      this.activeGravity=this.settings.gravity
      this.world.gravity.y=-GRAVITY*this.activeGravity
      for(const p of this.pieces.values())if(p.body.isDynamic())p.body.wakeUp()
    }
    const spin=v()
    for(const p of this.pieces.values()){
      if(p.powered){
        if(p.spec.item==='vortex')this.gravityWell(p)
        else updateDiversion(this,p)
      }
      if(!p.body.isDynamic())continue
      p.body.translation(p.previous)
      p.body.rotation(p.prevRot)
      p.body.linvel(p.prevVel)
      if(p.body.isSleeping()&&!p.powered)continue
      if(p.previous.y < -45||p.previous.lengthSq()>595*595||!Number.isFinite(p.previous.x)){
        this.remove(p)
        continue
      }
      if(p.prevVel.lengthSq()>110*110)p.body.setLinvel(v(p.prevVel).setLength(104),true)
      p.body.angvel(spin)
      // A 47 cm wheel needs over 100 radians per second at full speed.
      const limit=p.spec.item==='tire'?125:36
      if(spin.lengthSq()>limit*limit)p.body.setAngvel(spin.setLength(limit-1),false)
      this.forces(p)
    }
    this.chaos.step()
    this.actors.step()
    for(const area of this.surroundings)area.step?.(this.time)
    this.onStep()
    this.world.step(this.messages)
    this.messages.drainCollisionEvents((ha,hb,started)=>{
      if(!started)return
      const a=this.world.getCollider(ha),b=this.world.getCollider(hb)
      if(a&&b)this.contact(a,b)
    })
    this.resolve()
  }
  capture():SceneState {
    const bodies:BodyState[]=[]
    const t=v(),r=quat(),l=v(),a=v()
    for(const piece of this.pieces.values()){
      const {body,spec,powered,health}=piece
      const fixed=body.isFixed()
      const cached=fixed?this.staticCache.get(piece):undefined
      if(cached&&cached.spec===spec&&cached.state[13]===health&&cached.state[14]===Number(powered)){
        bodies.push(cached)
        continue
      }
      body.translation(t)
      body.rotation(r)
      body.linvel(l)
      body.angvel(a)
      const b:BodyState={spec,state:[t.x,t.y,t.z,r.x,r.y,r.z,r.w,l.x,l.y,l.z,a.x,a.y,a.z,health,+powered,+fixed,+body.isSleeping()]}
      if(piece.fork)b.forks=piece.fork.capture()
      if(fixed)this.staticCache.set(piece,b)
      bodies.push(b)
    }
    return {time:this.time,seq:this.seq,waves:this.chaos.capture(),bodies,...this.lists(),settings:{...this.settings}}
  }
  // Copy an event list on its next edit, not on every rewind sample.
  lists(){
    this.savedTies??=share(Array.from(this.ties.values(),t=>t.spec))
    return {ties:this.savedTies,marks:share(this.marks),hits:share(this.hits)}
  }
  restore(frame: SceneState) {
    if(frame.ties.length>TIE_LIMIT||frame.hits.length>HIT_LIMIT)throw new RangeError('World history exceeds the save limits')
    this.chaos.restore(frame.waves)
    this.actors.restore()
    this.time=frame.time
    this.seq=frame.seq
    this.destroyQueue.clear()
    this.changed.clear()
    this.messages.clear()
    this.marks=restored(frame.marks)
    this.pendingHits.length=0
    this.restoreHits(restored,frame.hits)
    this.seek(this.time)
    this.settings={...frame.settings}
    const byId=new Map(frame.bodies.map(s=>[s.spec.id,s]))
    const ties=restored(frame.ties)
    this.unbind(ties)
    for(const [id,p] of this.pieces){
      const spec=byId.get(id)?.spec
      if(spec===p.spec)continue
      // Keep the rigid body and its joints in the same live world.
      if(spec&&sameShape(spec,p.spec)){
        p.spec=spec
        this.staticCache.delete(p)
      }else this.remove(p,true)
    }
    const pos=v(),rot=quat(),velocity=v()
    for (const entry of frame.bodies){
      const {spec,state:s}=entry
      let p=this.pieces.get(spec.id)
      if(p&&this.staticCache.get(p)===entry&&p.body.isFixed()&&p.powered===!!s[14])continue
      pos.fromArray(s)
      rot.fromArray(s,3)
      if(!p)p=this.insert(spec,pos,rot,!!s[15])
      else {
        this.pin(p,!!s[15])
        p.body.setTranslation(pos,true)
        p.body.setRotation(rot,true)
      }
      p.previous.copy(pos)
      p.prevRot.copy(rot)
      p.prevVel.fromArray(s,7)
      // A velocity written to a locked body still integrates.
      if(!this.mirror){
        p.body.setLinvel(p.prevVel,true)
        p.body.setAngvel(velocity.fromArray(s,10),true)
      }
      if(this.mirror&&entry.forks)p.fork?.follow(entry.forks)
      else p.fork?.reset(entry.forks)
      p.health=s[13]
      if(spec.item==='bayLeaf'&&p.powered!==!!s[14])swingDoor(this,p,!!s[14])
      p.powered=!!s[14]
      p.controlled=false
      p.lastBounce=p.lastImpact=p.lastSplash=-1
      if(s[15])this.staticCache.set(p,entry)
      if(s[16])p.body.sleep()
      else if(!s[15]&&p.body.isSleeping())p.body.wakeUp()
    }
    this.rebind(ties)
    this.world.propagateModifiedBodyPositionsToColliders()
    this.changed.clear()
  }
  private restoreHits(load:(rows:WorldHit[])=>WorldHit[],hits:WorldHit[]){
    if(hits===this.hits||hits.length===this.hits.length&&hits.every((h,i)=>h===this.hits[i]))return
    this.hits=load(hits)
    for(const area of this.surroundings)area.restoreDamage(this.hits)
  }
  private unbind(ties:Tie[]){
    if(ties===this.savedTies)return
    const keep=new Set(ties)
    for(const [key,w] of this.ties)if(!keep.has(w.spec))this.unlink(key)
  }
  private rebind(ties:Tie[]){
    if(ties===this.savedTies)return
    for(const tie of ties)if(!this.ties.has(tie.id))this.bind(tie)
    if(this.ties.size===ties.length)this.savedTies=share(ties)
  }
  // Mirrors only. Queries see bodies that were moved, made or woken after one tiny step.
  settle(){const w=this.world,t=w.timestep;w.timestep=1e-4;w.step();w.timestep=t}
  seek(time:number){
    this.time=time
    for(const area of this.surroundings)area.step?.(time)
    for(const listener of this.restoreListeners)listener(time)
  }
  adopt({spec,state:s,forks}:BodyState){
    let p=this.pieces.get(spec.id)
    const pos=vec([s[0],s[1],s[2]]),rot=new Quaternion().fromArray(s,3)
    if(p&&!sameShape(spec,p.spec)){
      this.remove(p,true)
      p=undefined
    }
    if(!p)p=this.insert(spec,pos,rot,!!s[15])
    else{
      p.spec=spec
      this.pin(p,!!s[15])
      p.body.setTranslation(pos,true)
      p.body.setRotation(rot,true)
    }
    p.previous.copy(pos)
    p.prevRot.copy(rot)
    p.prevVel.set(0,0,0)
    if(forks)p.fork?.follow(forks)
    p.health=s[13]
    p.powered=!!s[14]
    this.staticCache.delete(p)
    if(s[16])p.body.sleep()
    else if(!s[15]&&p.body.isSleeping())p.body.wakeUp()
    return p
  }
  edit(id:number,set:Record<string,unknown>){
    const p=this.pieces.get(id)
    if(!p)return
    const spec:Record<string,unknown>={...p.spec}
    for(const [key,value] of Object.entries(set)){
      if(value===null)delete spec[key]
      else spec[key]=value
    }
    p.spec=spec as Spec
    this.staticCache.delete(p)
  }
  adoptLists({ties,marks,hits,events,settings}:{ties?:Tie[];marks?:Mark[];hits?:WorldHit[];events?:Wave[];settings?:Partial<WorldSettings>}){
    if(ties){
      const rows=ties.map(remember)
      this.unbind(rows)
      this.rebind(rows)
    }
    if(marks)this.marks=share(marks.map(remember))
    if(hits)this.restoreHits(rows=>share(rows.map(remember)),hits)
    if(events)this.chaos.events=events.slice()
    if(settings)this.settings={...this.settings,...settings}
  }
}

function bodyForce(part:Piece,acc:Vector3){
  part.body.applyImpulse(acc.multiplyScalar(part.spec.mass*STEP),true)
}
