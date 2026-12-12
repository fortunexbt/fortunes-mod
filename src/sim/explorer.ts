import R from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three'
import { SEA_LEVEL, type XYZ } from '../world-contract'
import { construct } from './assembly'
import type { Person } from './people'
import type { Look } from './partner'
import type { Bay } from './bay'
import { approach, clamp, down, forward, heading, quat, right, START, STEP, up, v, vec, } from './kit'
import type { Controls, Piece } from './types'
import { Fleet, yawOf } from './vehicles'

const stepHeight=.43,snapDistance=.24

export type PilotState={
  location: XYZ
  velocity: XYZ
  flying: boolean
  yaw:number
  pitch:number
  ride:number
  cockpit:boolean
  tumble?:number
}
// Every field step() reads that PilotState lacks. Prediction resumes from it.
export type Gait={grounded:boolean;swimming:boolean;jumpReady:boolean;lastGround:number;lastKick:number;stride:number;strideLength:number;lean:number;verticalOffset:number;bob:number;landing:number}
export const GAIT_KEYS:readonly (keyof Gait)[]=['grounded','swimming','jumpReady','lastGround','lastKick','stride','strideLength','lean','verticalOffset','bob','landing']

export class Explorer {
  readonly body:R.RigidBody
  readonly capsule:R.Collider
  readonly controller:R.KinematicCharacterController
  readonly velocity=v()
  readonly previous=vec(START)
  readonly eye=v()
  readonly look=quat()
  readonly direction=forward.clone()
  readonly position=vec(START)
  readonly fleet:Fleet
  flying=false
  swimming=false
  grounded=false
  cockpit=false
  tumble=0
  get tumbling(){return this.tumble!==0}
  yaw=0
  pitch=-.066
  bob=0
  stride=0
  lean=0
  landing=0
  verticalOffset=0
  private lastGround=-1
  private jumpReady=true
  private strideLength=0
  private lastKick=-1
  grapple?:Vector3
  costume?:Look
  private prediction=false
  constructor(readonly bay:Bay,readonly origin:XYZ=START,private readonly lead?:Explorer){
    this.position.fromArray(origin)
    this.previous.copy(this.position)
    this.fleet=new Fleet(bay,lead?.fleet)
    if(!lead)bay.chaos.jolt=this.jolt
    this.body=bay.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...origin))
    if(!lead)bay.chaos.pilot=this.body
    this.capsule=bay.world.createCollider(R.ColliderDesc.capsule(.554,.313).setFriction(.08),this.body)
    this.controller=bay.world.createCharacterController(.018)
    this.controller.enableAutostep(stepHeight,.11,false)
    this.controller.setSlideEnabled(true)
    this.controller.enableSnapToGround(snapDistance)
    this.controller.setMaxSlopeClimbAngle(Math.PI*.31)
    this.controller.setMinSlopeSlideAngle(Math.PI*.33)
    this.controller.setApplyImpulsesToDynamicBodies(true)
    this.controller.setCharacterMass(77)
    this.view(1)
  }
  get predicted(){return this.prediction}
  // A predicted copy of a remote pilot must never push the bodies it mirrors.
  set predicted(on:boolean){
    this.prediction=on
    this.controller.setApplyImpulsesToDynamicBodies(!on)
  }
  get aim(){return forward.clone().applyQuaternion(heading(this.yaw,this.pitch))}
  gait():Gait{
    const {grounded,swimming,jumpReady,lastGround,lastKick,stride,strideLength,lean,verticalOffset,bob,landing}=this
    return {grounded,swimming,jumpReady,lastGround,lastKick,stride,strideLength,lean,verticalOffset,bob,landing}
  }
  resume(g:Gait){
    Object.assign(this,g)
    this.put(this.position)
  }
  // The controller is sensitive below f32, so an online seat and its guest's
  // prediction both step from the f32 state the wire carries.
  round(){
    const f=Math.fround,{position:p,velocity:u}=this
    p.set(f(p.x),f(p.y),f(p.z))
    u.set(f(u.x),f(u.y),f(u.z))
    const g:Record<string,number|boolean>=this.gait()
    for(const k of GAIT_KEYS)if(typeof g[k]==='number')g[k]=f(g[k])
    this.resume(g as Gait)
  }
  // The controller starts from the capsule collider, which a world step
  // would otherwise only move after the next query.
  put(at:Vector3){
    this.position.copy(at)
    this.previous.copy(at)
    this.body.setTranslation(at,true)
    this.body.setNextKinematicTranslation(at)
    this.bay.world.propagateModifiedBodyPositionsToColliders()
  }
  readonly jolt=(impulse:Vector3)=>{
    if(!this.flying&&!this.fleet.driver&&!this.tumbling){
      this.velocity.add(impulse)
      this.grounded=false
    }
  }
  dive(job:Person,tint?:number){
    if(this.tumbling)return false
    const ride=this.fleet.current
    const origin=ride?v(ride.p.body.translation()):this.position.clone()
    origin.y+=ride?ride.p.spec.size[1]*.5+1.23:.132
    const parts=construct(this.bay,job,origin,heading(this.yaw,-.145),tint,false,'dive')
    if(!parts.length)return false
    const speed=ride?v(ride.p.body.linvel()):this.velocity.clone()
    const forwardSpeed=ride?2.45:this.grounded?6.96:3.78
    speed.addScaledVector(forward.clone().applyAxisAngle(up,this.yaw),forwardSpeed)
    speed.y+=ride?9.8:this.grounded?5.43:2.08
    this.fleet.leave()
    this.body.setEnabled(false)
    this.grapple=undefined
    this.flying=this.grounded=false
    this.tumble=parts[0].spec.id
    this.lean=this.landing=this.verticalOffset=this.bob=0
    this.pitch=-.22
    this.position.copy(origin)
    this.previous.copy(origin)
    this.velocity.copy(speed)
    this.lastKick=this.bay.time
    this.bay.actors.stumble(parts[0])
    // Give each link the instantaneous velocity of the rotating body.
    const spin=new Vector3(ride?-3.41:-4.6,.4,ride?2.22:.53).applyAxisAngle(up,this.yaw)
    for(const {body} of parts){
      const offset=v(body.translation()).sub(origin)
      body.setLinvel(offset.crossVectors(spin,offset).add(speed),true)
      body.setAngvel(spin,true)
    }
    this.bay.effect('launch',origin,.82,up,parts[0])
    this.view(1)
    return true
  }
  private releaseBody(){
    for(const part of this.bay.pieces.values()){
      if(part.spec.human?.actor===this.tumble)this.bay.remove(part)
    }
    this.tumble=0
  }
  recover(){
    if(!this.tumbling)return
    const hips=this.bay.pieces.get(this.tumble)
    const here=hips?v(hips.body.translation()):this.position.clone()
    const speed=hips?v(hips.body.linvel()).clampLength(0,19):v()
    this.releaseBody()
    let destination=vec(this.origin)
    if(here.y> -29&&here.lengthSq()<535*535){
      for(const [x,z,height] of [[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1.98]]){
        const point=new Vector3(here.x+x,here.y+height,here.z+z)
        const floor=this.bay.cast(point.clone().addScaledVector(up,.995),down,1.92,this.body)
        if(floor)point.y=Math.max(point.y,floor.point.y+.92)
        const collision=this.bay.world.intersectionWithShape(point,quat(),this.capsule.shape,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,this.body)
        if(!collision){destination=point;break}
      }
    }
    this.teleport(destination,this.yaw,-.134)
    if(destination.distanceToSquared(here)<6)this.velocity.copy(speed)
  }
  private sprawl(input:Controls){
    const hips=this.bay.pieces.get(this.tumble)
    if(!hips?.body.isValid()){this.recover();return}
    const {body}=hips
    this.position.copy(body.translation())
    this.velocity.copy(body.linvel())
    this.swimming=this.position.y<SEA_LEVEL+.1
    if(this.position.y< -34||this.position.lengthSq()>540*540){this.recover();return}
    const hop=input.jump&&this.bay.time-this.lastKick>.61
    if(!input.side&&!input.forward&&!hop)return
    const impulse=new Vector3(input.side,0,-input.forward).clampLength(0,1).applyAxisAngle(up,this.yaw)
    const spin=impulse.clone().cross(up).multiplyScalar(-1.65)
    impulse.multiplyScalar(hop?107:7.8)
    if(hop){
      this.lastKick=this.bay.time
      impulse.y=261
      this.bay.effect('squeak',this.position,.58,up,hips)
    }
    body.applyImpulse(impulse,true)
    body.applyTorqueImpulse(spin,true)
  }
  teleport(pos:Vector3,yaw=0,pitch=-.04,fly=false){
    if(this.tumbling)this.releaseBody()
    this.fleet.leave()
    this.body.setEnabled(!fly)
    this.position.copy(pos)
    this.previous.copy(pos)
    this.body.setTranslation(pos,true)
    this.body.setNextKinematicTranslation(pos)
    this.velocity.set(0,0,0)
    this.yaw=yaw
    this.pitch=pitch
    this.flying=fly
    this.swimming=pos.y<SEA_LEVEL
    this.grounded=false
    this.grapple=undefined
    this.lean=this.bob=this.landing=this.verticalOffset=this.strideLength=0
    this.lastGround=this.lastKick=-1
    this.view(1)
  }
  toggleFlight(){
    if(this.tumbling)this.recover()
    if(this.fleet.driver)this.exit()
    this.flying=!this.flying
    this.body.setEnabled(!this.flying)
    this.velocity.setScalar(0)
    if(!this.flying){
      this.position.y=Math.max(-22,this.position.y)
      const floor=this.bay.cast(this.position.clone().addScaledVector(up,.92),down,1.8,this.body)
      if(floor&&floor.normal.y>.65)this.position.y=floor.point.y+.92
      this.body.setTranslation(this.position,true)
      this.body.setNextKinematicTranslation(this.position)
    }
    this.grapple=undefined
    this.bay.effect('boost',this.position,.45)
  }
  enter(p:Piece){
    if(this.tumbling)return
    if(!this.fleet.mount(p))return
    this.cockpit=false
    this.body.setEnabled(false)
    this.flying=this.swimming=false
    this.grapple=undefined
    this.yaw=yawOf(quat(p.body.rotation()))
    this.pitch=-.22
    this.position.copy(p.body.translation())
    this.previous.copy(this.position)
    this.velocity.copy(p.body.linvel())
  }
  exit(){
    const ride=this.bay.pieces.get(this.fleet.driver)
    if(!ride){
      // A broken seat should leave the pilot beside the wreck.
      const speed=this.velocity.clone().clampLength(0,18)
      const nearby=this.position.clone().addScaledVector(up,1.3)
      this.teleport(nearby.y> -19&&nearby.lengthSq()<540*540?nearby:vec(this.origin),this.yaw,-.17)
      this.velocity.copy(speed)
      return
    }
    const q=heading(yawOf(quat(ride.body.rotation())))
    const origin=v(ride.body.translation())
    const side=ride.spec.size[0]*.5+(this.fleet.current?.machine?1.38:.85)
    let dest=origin.clone().addScaledVector(up,2.4)
    for (const local of [new Vector3(-side,.39,0),new Vector3(side,.39,0),new Vector3(0,.37,2.86)]) {
      const probe=local.applyQuaternion(q).add(origin)
      const overlap=this.bay.world.intersectionWithShape(probe,quat(),this.capsule.shape,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,this.body)
      if(!overlap){dest=probe;break}
    }
    this.teleport(dest,this.yaw,-.17)
    this.velocity.copy(ride.body.linvel()).clampLength(0,18)
  }
  view(alpha:number){
    this.look.copy(heading(this.yaw,this.pitch,this.lean))
    this.direction.copy(forward).applyQuaternion(this.look)
    this.eye.copy(this.previous).lerp(this.position,alpha)
    this.eye.y+=.741+Math.sin(this.stride*2)*this.bob-this.landing+this.verticalOffset
  }
  private footstep(dt:number,speed:number){
    const moving=this.grounded&&!this.flying&&!this.swimming&&speed>.32
    this.bob=approach(this.bob,moving?.019*Math.min(speed/5.5,1.4):0,11,dt)
    if(!moving)return
    const step=speed*dt
    const stride=1.62+speed*.04
    this.stride+=step/stride*Math.PI
    this.strideLength+=step
    if(this.strideLength<stride)return
    this.strideLength=0
    const rightStep=Math.floor(this.stride/Math.PI)%2===0
    const pos=this.position.clone().addScaledVector(right.clone().applyAxisAngle(up,this.yaw),rightStep?.122:-.122)
    const floor=this.bay.cast(pos,down,1.22,this.body)
    if(!floor)return
    this.bay.effect('foot',floor.point,clamp(speed/8,.35,1.12),floor.normal,floor.piece,
      floor.piece?.spec.material??(Math.abs(pos.x)>60||Math.abs(pos.z)>60?'wood':'concrete'))
    if(!floor.piece||floor.piece.body.isFixed())this.bay.mark('sole',floor.point,floor.normal,.155,.314,forward.clone().applyAxisAngle(up,this.yaw),floor.piece)
  }
  // A capsule walking into a moving riser can spend every controller
  // iteration on the same edge. Sweep up, across and down over the real
  // treads, keeping the controller's step and snap limits.
  private treadStep(change:Vector3){
    if(!this.bay.treads.size||!this.grounded||change.y>=0||Math.hypot(change.x,change.z)<.002)return
    const {world,treads}=this.bay
    const gap=this.controller.offset(),q=quat(),shape=this.capsule.shape
    // At either landing the floor and the final tread briefly overlap.
    const under=world.castShape(this.position,q,down,shape,gap+.002,snapDistance,true,
      R.QueryFilterFlags.ONLY_KINEMATIC,undefined,undefined,this.body)?.collider.parent()
    if(!under||!treads.has(under))return
    const cast=(p:Vector3,d:Vector3,dist:number)=>world.castShape(p,q,d,shape,gap,dist,false,
      R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,this.body)
    const above=this.position.clone().addScaledVector(up,stepHeight)
    const across=change.clone().setY(0)
    const floor=cast(above.clone().add(across),down,stepHeight+snapDistance)
    const base=floor?.collider.parent()
    if(!floor||!base||base.isDynamic()||floor.normal1.y<.3||floor.time_of_impact<=0)return
    if(treads.has(base))across.add(v(base.nextTranslation()).sub(base.translation()))
    const lift=stepHeight-floor.time_of_impact+across.y
    across.y=0
    if(cast(this.position,up,stepHeight)||cast(above,across,1))return
    return across.setY(lift)
  }
  step(input:Controls){
    if(!this.lead){
      this.bay.actors.audience.copy(this.eye)
      this.bay.chaos.listener.copy(this.eye)
    }
    if(!this.prediction)this.fleet.step(input)
    this.previous.copy(this.position)
    if(this.tumbling){this.sprawl(input);return}
    const ride=this.fleet.current
    if(ride){
      this.position.copy(ride.p.body.translation())
      this.velocity.copy(ride.p.body.linvel())
      return
    }
    if(this.fleet.driver)this.exit()
    this.swimming=!this.flying&&this.position.y<SEA_LEVEL+.1
    const world=this.bay
    const dt=STEP
    const airFree=this.flying||this.swimming
    const speed=this.flying?(input.sprint?47:14):this.swimming?(input.sprint?9:5.7):input.down?3.15:input.sprint?10.3:5.93
    const move=new Vector3(input.side,0,-input.forward).applyQuaternion(heading(this.yaw,airFree?this.pitch:0))
    if(airFree)move.y+=Number(input.jump)-Number(input.down)
    move.clampLength(0,1).multiplyScalar(speed)
    const accel=this.flying?10:this.swimming?6:this.grounded?17:4
    this.velocity.x=approach(this.velocity.x,move.x,accel,dt)
    this.velocity.z=approach(this.velocity.z,move.z,accel,dt)
    if(airFree){
      if(this.swimming&&!input.down&&!input.jump)move.y+=clamp((SEA_LEVEL-.365-this.position.y)*4.5,-2,3)
      this.velocity.y=approach(this.velocity.y,move.y,accel,dt)
    }else{
      if(!input.jump)this.jumpReady=true
      if(input.jump&&this.jumpReady&&world.time-this.lastGround<.13){
        this.velocity.y=7.68
        this.grounded=false
        this.jumpReady=false
        this.bay.effect('foot',this.position,.68)
      }
      this.velocity.y=Math.max(-48,this.velocity.y-20.1*clamp(world.settings.gravity,.17,2)*dt)
    }
    if(this.grapple) {
      const d=this.grapple.clone().sub(this.position)
      const distance=d.length()
      if(distance<1.6)this.grapple=undefined
      else this.velocity.addScaledVector(d,dt*102/distance).clampLength(0,34)
    }
    let platform:R.RigidBody|undefined
    if(this.grounded&&world.time-this.lastKick>.4){
      const floor=world.cast(this.position,down,1.065,this.body)
      const what=floor?.piece
      const base=floor?.collider.parent()
      if(base?.isKinematic())platform=base
      if(what?.spec.item==='spring'&&what.powered) {
        this.lastKick=world.time
        this.velocity.y=26
        this.grounded=false
        world.effect('launch',this.position,1,up,what)
      }
    }
    const change=v(this.velocity).multiplyScalar(dt)
    this.lean=approach(this.lean,-input.side*(input.sprint?.026:.014),8,dt)
    this.verticalOffset=approach(this.verticalOffset,input.down&&!airFree?-.48:0,12,dt)
    this.landing=approach(this.landing,0,10,dt)
    if(this.flying){
      this.grounded=false
      this.position.add(change)
      this.position.y=clamp(this.position.y,-22.3,210)
      this.position.x=clamp(this.position.x,-485,485)
      this.position.z=clamp(this.position.z,-485,485)
    }else{
      const tread=this.treadStep(change)
      if(!tread)this.controller.computeColliderMovement(this.capsule,change,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,
        c=>this.bay.bodyPiece(c)?.spec.item!=='shard')
      const movement=tread??this.controller.computedMovement()
      const grounded=!!tread||this.controller.computedGrounded()
      if(!tread&&platform&&this.grounded&&change.y<0){
        // Rapier pushes a rider along with a rising floor, but a descending
        // one recedes before the next step. Follow its motion after solving.
        const motion=v(platform.nextTranslation()).sub(v(platform.translation()))
        if(motion.y<0){
          movement.x+=motion.x
          movement.y+=motion.y
          movement.z+=motion.z
        }
      }
      if(grounded&&this.velocity.y<0){
        if(!this.grounded&&this.velocity.y< -4.1){
          this.landing=clamp(-this.velocity.y*.009,.026,.185)
          world.effect('land',this.position,clamp(-this.velocity.y*.09,.36,1.62))
        }
        this.velocity.y=-.7
        this.lastGround=world.time
      }else if(this.velocity.y>1&&movement.y<this.velocity.y*dt*.22)this.velocity.y=0
      this.grounded=grounded
      this.position.add(movement)
      if(this.previous.y>=SEA_LEVEL+.1&&this.position.y<SEA_LEVEL+.1)
        world.effect('splash',this.position,clamp(Math.abs(this.velocity.y)*.056,.45,1.6))
      this.body.setNextKinematicTranslation(this.position)
      this.footstep(dt,Math.hypot(movement.x,movement.z)/dt)
    }
    if(this.position.y < -34||this.position.lengthSq()>540*540||!Number.isFinite(this.position.y))this.teleport(vec(this.origin))
  }
  capture():PilotState{
    const ride=this.fleet.savedDriver
    const tumbling=this.tumbling&&this.bay.pieces.has(this.tumble)
    return {location:this.position.toArray(),velocity:this.velocity.toArray(),flying:this.flying,yaw:this.yaw,pitch:this.pitch,ride,cockpit:this.cockpit,...(tumbling?{tumble:this.tumble}:{})}
  }
  restore(s:PilotState){
    this.fleet.reset()
    // The world has already been replaced. Never remove the restored body.
    this.tumble=0
    this.teleport(vec(s.location),s.yaw,s.pitch,s.flying)
    this.velocity.fromArray(s.velocity)
    this.cockpit=s.cockpit
    if(s.tumble&&this.bay.pieces.get(s.tumble)?.spec.human?.bone==='hips'){
      this.tumble=s.tumble
      this.body.setEnabled(false)
      this.lastKick=this.bay.time
      return
    }
    const ride=this.bay.pieces.get(s.ride)
    if(ride&&this.fleet.mount(ride,true))this.body.setEnabled(false)
  }
}
