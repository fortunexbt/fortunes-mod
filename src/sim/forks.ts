import R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import { approach, clamp, quat, right, STEP, up, v, vec, zero } from './kit'
import type { Controls } from './types'
import type { XYZ } from '../world-contract'

export const liftLimit=2.92
export const forkHeel:XYZ=[0,-.718,-1.44]
export const tineTrack=.332
export const tineWidth=.142
export const tineProfile:[number,number][]=[
  [-.022,.025],[.037,.025],[.037,-.966],[.019,-1.174],[-.029,-1.343],[-.035,-1.36],[-.035,-1.265],
]
export const stageRise=(height:number)=>Math.max(0,height-1.08)
export type ForkState=[height:number,angle:number,pump:number,target:number,speed:number]
export function validFork(state:unknown):state is ForkState {
  return Array.isArray(state)&&state.length===5&&state.every(Number.isFinite)
    &&state[0]>=0&&state[0]<=liftLimit&&state[1]>=-.9&&state[1]<=.09&&Math.abs(state[2])<=1.4
    &&state[3]>=0&&state[3]<=liftLimit&&Math.abs(state[4])<=12
}

type Fitting={collider:R.Collider;offset:Vector3}

// A powered prismatic joint transfers the load into the truck's suspension. Cargo
// rests on the actual tines, never a weld or a parent transform.
export class Forks {
  readonly carriage:R.RigidBody
  private lift?:R.PrismaticImpulseJoint
  private readonly fittings:Fitting[]=[]
  private readonly stage:Fitting[]=[]
  private target=0
  angle=0
  pump=0
  prevHeight=0
  prevAngle=0

  constructor(private readonly world:R.World,private readonly body:R.RigidBody){
    body.setAdditionalSolverIterations(2)
    const desc=body.isFixed()?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()
    this.carriage=world.createRigidBody(desc.setCcdEnabled(true).setAdditionalSolverIterations(3)
      .setAdditionalMassProperties(176,vec([0,.239,-.238]),vec([58,61,44]),quat()))
    const add=(shape:R.ColliderDesc,offset:XYZ,frame=false)=>{
      const collider=world.createCollider(shape.setMass(0).setFriction(.82)
        .setRestitution(0).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),frame?body:this.carriage)
      const group=frame?this.stage:this.fittings
      group.push({collider,offset:vec(offset)})
    }
    const blade=new Float32Array([-1,1].flatMap(s=>tineProfile.flatMap(([y,z])=>[s*tineWidth*.5,y,z])))
    for(const s of [-1,1]){
      const hull=R.ColliderDesc.convexHull(blade)
      if(!hull)throw new Error('Invalid forklift tine profile')
      add(hull,[s*tineTrack,0,0])
      add(R.ColliderDesc.roundCuboid(.032,.93,.046,.01),[s*.411,.43,-1.294],true)
    }
    add(R.ColliderDesc.roundCuboid(.558,.484,.034,.012),[0,.525,.023])
    add(R.ColliderDesc.roundCuboid(.418,.03,.044,.009),[0,1.34,-1.294],true)
    const data=R.JointData.prismatic(vec(forkHeel),zero,up)
    const lift=world.createImpulseJoint(data,body,this.carriage,true) as R.PrismaticImpulseJoint
    lift.setContactsEnabled(false)
    lift.setLimits(0,liftLimit)
    lift.configureMotorModel(R.MotorModel.AccelerationBased)
    lift.setMotorMaxForce(34000)
    this.lift=lift
    this.reset()
  }
  get height(){
    const at=v(this.carriage.translation()).sub(this.body.translation())
    return clamp(at.dot(v(up).applyQuaternion(this.body.rotation()))-forkHeel[1],0,liftLimit)
  }
  capture():ForkState{
    const axis=v(up).applyQuaternion(this.body.rotation())
    const speed=v(this.carriage.linvel()).sub(this.body.velocityAtPoint(this.carriage.worldCom())).dot(axis)
    return [this.height,this.angle,this.pump,this.target,clamp(speed,-12,12)]
  }
  reset([height,angle,pump,target,speed]:ForkState=[0,0,0,0,0]){
    this.prevHeight=height
    this.prevAngle=this.angle=angle
    this.pump=pump
    this.target=target
    const q=quat(this.body.rotation())
    const pos=vec(forkHeel).addScaledVector(up,height).applyQuaternion(q).add(this.body.translation())
    this.carriage.setTranslation(pos,true)
    this.carriage.setRotation(q,true)
    this.carriage.setAngvel(this.body.angvel(),true)
    const velocity=v(this.body.velocityAtPoint(this.carriage.worldCom())).addScaledVector(v(up).applyQuaternion(q),speed)
    this.carriage.setLinvel(velocity,true)
    this.rotate()
    this.extend(height)
    this.motor()
  }
  // A mirror places the carriage from the host's fork state and never solves the lift.
  seal(){
    if(this.lift)this.world.removeImpulseJoint(this.lift,false)
    this.lift=undefined
    const c=this.carriage
    c.lockTranslations(true,false)
    c.lockRotations(true,false)
    for(let i=0;i<c.numColliders();i++)c.collider(i).setCollisionGroups(0)
  }
  follow(s:ForkState){
    this.reset([s[0],s[1],s[2],s[3],0])
  }
  pin(fixed:boolean){
    this.carriage.setBodyType(fixed?R.RigidBodyType.Fixed:R.RigidBodyType.Dynamic,true)
    this.reset([this.height,this.angle,0,this.height,0])
  }
  step(c:Controls){
    const height=this.height
    const oldHeight=this.prevHeight
    this.prevHeight=height
    this.prevAngle=this.angle
    const lift=Number(c.jump)-Number(c.down)
    const speed=lift>0?1.14:lift<0?-1.26:0
    this.pump=approach(this.pump,speed,14,STEP)
    if(Math.abs(this.pump)<.002)this.pump=0
    this.target=clamp(this.target+this.pump*STEP,Math.max(0,height-.09),Math.min(liftLimit,height+.09))
    if(this.target===0||this.target===liftLimit)this.pump=0
    // At floor level the tapered tips skim the pavement. Restore the carry angle
    // gradually so a load can settle onto its skids before backing away.
    const tip=c.tip?-.88:.069
    const limit=Math.min(Math.asin(Math.min(1,height/1.36)),.88)
    const target=tip*clamp(height/.46,0,1)
    this.angle=clamp(this.angle+clamp(target-this.angle,-1.17*STEP,1.43*STEP),-limit,.069)
    if(stageRise(height)!==stageRise(oldHeight))this.extend(height)
    if(this.angle!==this.prevAngle)this.rotate()
    if(this.pump||this.angle!==this.prevAngle){
      this.body.wakeUp()
      this.carriage.wakeUp()
    }
    this.motor()
  }
  private motor(){
    this.lift?.configureMotor(this.target,this.pump,6200,155)
  }
  private rotate(){
    const rotation=quat().setFromAxisAngle(right,this.angle)
    for(const {collider,offset} of this.fittings){
      collider.setTranslationWrtParent(v(offset).applyQuaternion(rotation))
      collider.setRotationWrtParent(rotation)
    }
  }
  private extend(height:number){
    for(const {collider,offset} of this.stage)
      collider.setTranslationWrtParent(v(offset).addScaledVector(up,stageRise(height)))
  }
}
