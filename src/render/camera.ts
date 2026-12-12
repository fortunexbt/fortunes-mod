import { avionEye } from '../objects/avionFrame'
import { forkliftEye } from '../objects/forkCabin'
import { launchEye } from '../objects/launch'
import { wagonEye } from '../objects/wagon'
import { Euler, Quaternion, Vector3 } from 'three'
import { approach, clamp, forward, heading, right, stepAngle, up, } from '../sim/kit'
import type { Location } from '../locations'
import type { Preferences } from '../preferences'
import type { Controls } from '../sim/types'
import { yawOf } from '../sim/vehicles'
import type { Optics } from './optics'

export type Viewpoint=Pick<Location,'player'|'bay'|'hand'|'fields'>

export class CameraRig {
  private focus=new Vector3()
  private rotation=new Quaternion()
  private orientation=new Quaternion()
  private offset=new Vector3()
  private lastRide=0
  private lastLook=0
  private length=0
  private speed=0
  private yaw=0
  private tilt=0
  private angle=new Euler(0,0,0,'YXZ')
  private pan=new Vector3()
  private cameraSpeed=new Vector3()
  photo={lens:48,depth:8,blur:0,roll:0}
  constructor(readonly o:Optics){}
  look(scene:Viewpoint,dx:number,dy:number,p:Preferences,frozen:boolean){
    const sensitivity=p.sensitivity*.00224
    const vertical=sensitivity*(p.invert?-1:1)
    if(frozen){
      this.yaw-=dx*sensitivity*this.photo.lens/79
      this.tilt=clamp(this.tilt-dy*vertical*this.photo.lens/79,-1.558,1.558)
      return
    }
    const {player,fields}=scene
    this.lastLook=1.48
    player.yaw-=dx*sensitivity
    player.pitch=clamp(player.pitch-dy*vertical,-1.542,1.542)
    fields.swingX=clamp(fields.swingX-dx*.000077*p.motion,-.025,.025)
    fields.swingY=clamp(fields.swingY+dy*.000066*p.motion,-.025,.025)
    player.view(1)
  }
  startPhoto(keep=false){
    const camera=this.o.camera
    const a=this.angle.setFromQuaternion(camera.quaternion)
    this.yaw=a.y
    this.tilt=a.x
    this.photo={lens:Math.round(camera.fov),depth:keep?this.o.focus:6,blur:keep?this.o.aperture:0,roll:keep?clamp(a.z*180/Math.PI,-45,45):0}
    this.cameraSpeed.setScalar(0)
    this.pan.copy(camera.position)
  }
  photoView(move:Controls,seconds:number){
    const {camera}=this.o
    const {lens,roll,depth,blur}=this.photo
    this.o.aperture=blur
    this.o.focus=depth
    camera.fov=lens
    camera.quaternion.copy(heading(this.yaw,this.tilt,roll*Math.PI/180))
    this.offset.set(move.side,0,-move.forward).applyQuaternion(camera.quaternion)
    this.offset.y+=Number(move.jump)-Number(move.down)
    this.offset.clampLength(0,1).multiplyScalar(move.sprint?24:5)
    this.cameraSpeed.lerp(this.offset,1-Math.exp(-seconds*10))
    this.pan.addScaledVector(this.cameraSpeed,seconds)
    camera.position.copy(this.pan)
    camera.updateProjectionMatrix()
  }
  clear(){
    this.o.vehicleLight=undefined
    this.speed=this.length=this.lastLook=this.lastRide=0
  }
  play(scene:Omit<Viewpoint,'fields'>,alpha:number,dt:number,prefs:Pick<Preferences,'motion'|'fov'|'thirdPerson'>,thirdPerson=prefs.thirdPerson){
    const {player,bay}=scene
    const {camera}=this.o
    const ride=player.fleet.current
    const riding=ride?.p.body.isValid() ? ride : undefined
    const fullSpeed=riding?riding.speed*.034:player.velocity.length()*.023
    this.speed=approach(this.speed,clamp(fullSpeed,0,1),6.5,dt)
    this.o.rush=this.speed*prefs.motion
    this.o.aperture=0
    camera.fov=prefs.fov+(this.speed*5+(riding?.boosting?3.5:0))*prefs.motion
    this.lastLook=Math.max(0,this.lastLook-dt)
    this.o.vehicleLight=undefined
    if(riding){
      const {p}=riding
      const plane=p.spec.item==='avion'
      const flying=plane||p.spec.item==='jet'||riding.machine?.lift
      const lifting=p.spec.item==='forklift',sailing=p.spec.item==='launch'
      const cockpit=player.cockpit
      if(this.lastRide!==p.spec.id){
        this.lastRide=p.spec.id
        this.lastLook=0
        this.length=0
      }
      this.rotation.copy(p.prevRot).slerp(this.orientation.copy(p.body.rotation()),alpha)
      this.focus.copy(p.previous).lerp(p.body.translation(),alpha)
      const yaw=yawOf(this.rotation)
      if(lifting||p.spec.item==='wagon')this.o.workLights(this.focus,this.rotation,lifting,riding.reverse)
      if(!this.lastLook||cockpit&&!lifting){
        const angle=lifting&&!cockpit?yaw+.635:yaw
        let pitch=lifting?(cockpit?-.258:-.494):sailing?(cockpit?-.12:-.249):cockpit?-.048:flying?-.19:-.215
        if(plane){
          const tilt=this.angle.setFromQuaternion(this.rotation).x
          pitch=cockpit?tilt-.186:-.268+tilt*.38
        }
        if(!cockpit&&!flying&&!lifting){
          // Keep the landing in view when the road falls away behind the car.
          const velocity=p.body.linvel()
          const ahead=-Math.sin(yaw)*velocity.x-Math.cos(yaw)*velocity.z
          const slope=Math.atan2(velocity.y,Math.max(ahead,1))
          pitch+=clamp(slope*.88,-.62,.105)*clamp((ahead-3)/9,0,1)
        }
        player.yaw=stepAngle(player.yaw,angle,cockpit?25:flying?11:7,dt)
        player.pitch=approach(player.pitch,pitch,4.2,dt)
      }
      camera.quaternion.copy(heading(player.yaw,player.pitch))
      if(cockpit){
        if(plane)this.offset.set(...avionEye)
        else if(sailing)this.offset.set(...launchEye)
        else if(lifting)this.offset.set(...forkliftEye)
        else if(p.spec.item==='wagon')this.offset.set(...wagonEye)
        else if(riding.machine)this.offset.set(0,p.spec.item==='cart'?.98:.89,-.065)
        else this.offset.set(flying?0:-.23,flying?.56:.421,flying?-.888:-.39)
        this.offset.applyQuaternion(this.rotation)
        camera.position.copy(this.focus).add(this.offset)
        if(plane)camera.quaternion.copy(this.rotation).multiply(heading(0,-.186))
        else camera.rotateZ(this.angle.setFromQuaternion(this.rotation).z*.72)
        camera.fov=Math.max(plane?83:lifting?84:78,camera.fov)
      }else{
        if(lifting){
          this.focus.addScaledVector(this.offset.copy(forward).applyQuaternion(this.rotation),1.12)
          this.focus.addScaledVector(this.offset.copy(right).applyQuaternion(this.rotation),.34)
        }
        this.focus.addScaledVector(up,lifting?.51+(p.fork?.height??0)*.24:plane?.47:flying?.8:.96)
        this.offset.copy(forward).applyQuaternion(camera.quaternion).negate()
        const distance=(plane?10.3:lifting?5.56:sailing?7.7:flying?7.46:p.spec.item==='wagon'?7.27:6.14)+this.speed*.91
        const hit=bay.cast(this.focus,this.offset,distance,p.body,other=>{
          const wall=bay.bodyPiece(other)
          return !wall || wall!==p&&!riding.machine?.ids.has(wall.spec.id)&&wall.spec.mass>52
        })
        const boom=hit?Math.max(.83,hit.distance-.29):distance
        this.length=!this.length||boom<this.length?boom:approach(this.length,boom,7.8,dt)
        camera.position.copy(this.focus).addScaledVector(this.offset,this.length)
      }
    }else{
      if(this.lastRide)this.length=0
      this.lastRide=0
      player.view(alpha)
      camera.position.copy(player.eye)
      camera.quaternion.copy(player.look)
      if(player.tumbling||thirdPerson){
        const limp=player.tumbling
        const lag=limp?4.7+this.speed*1.1:3.18
        this.focus.copy(player.eye)
        if(limp)this.focus.y-=.51
        this.offset.set(limp?0:.65,limp?.62:.236,lag).applyQuaternion(player.look)
        const distance=this.offset.length()
        this.offset.normalize()
        // The shoulder view keeps the tool on the same ray as first person.
        const hit=bay.cast(this.focus,this.offset,distance,player.body,c=>{
          const p=bay.bodyPiece(c)
          return !p||p.spec.item!=='shard'&&(!limp||p.spec.human?.actor!==player.tumble)
        })
        const boom=hit?Math.max(.018,hit.distance-.29):distance
        this.length=!this.length||boom<this.length?boom:approach(this.length,boom,11,dt)
        camera.position.copy(this.focus).addScaledVector(this.offset,this.length)
        if(!limp){
          const h=scene.hand
          const depth=h.held?h.depth:h.stamp?Math.min(h.stamp.depth,h.hover?.distance??Infinity):h.hover?.distance??36
          this.focus.addScaledVector(player.direction,Math.max(depth,.3))
        }
        camera.lookAt(this.focus)
      }else this.length=0
      if(player.bob>0&&prefs.motion>0)camera.rotateZ(Math.cos(player.stride)*player.bob*.21*prefs.motion)
      if(scene.hand.charge>=0)camera.fov-=2.2*scene.hand.charge*prefs.motion
    }
    camera.updateProjectionMatrix()
  }
  shake(time:number,power:number){
    if(power<=.0001)return
    const cam=this.o.camera
    cam.rotateX(power*(Math.sin(time*71)*.015+Math.sin(time*43)*.019))
    cam.rotateY(power*(Math.cos(time*63)*.015+Math.sin(time*89)*.009))
    cam.rotateZ(power*Math.cos(time*32)*.017)
  }
}
