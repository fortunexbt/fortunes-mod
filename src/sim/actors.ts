import { type Gesture, gestureLabel, gestures, rehearse } from './gestures'
import { limitSocket } from './anatomy'
import { Quaternion, Vector3 } from 'three'
import type { Bay } from './bay'
import { clamp, down, heading, quat, randomStream, STEP, stepAngle, up, v, vec } from './kit'
import { centers, skeleton } from './people'
import type { Piece, Wound } from './types'
import { yawOf } from './vehicles'
import { SEA_LEVEL } from '../world-contract'

type Hit={part:Piece;ratio:number;direction:Vector3;contact:Vector3}
export type Drop={id:number;pos:Vector3;vel:Vector3;radius:number;age:number;cast:boolean}
const rand=randomStream(239)
const temp=new Vector3()
const normal=new Vector3()
const target=new Vector3()
const desired=new Vector3()
const diff=new Quaternion()
const IDLE=(k:number)=>Math.sin(k*1.35)*.012+Math.cos(k*.73)*.011

export function playerParts(bay:Bay,p:Piece){
  const id=p.spec.human?.actor
  if(!id)return []
  return Array.from(bay.pieces.values()).filter(part=>part.spec.human?.actor===id)
}

export function roleLabel(p:Piece) {
  return p.spec.human?.job==='foreman'?'Shift supervisor':'The accountant'
}

function steer(part:Piece,point:Vector3,speed:Vector3,rotation:Quaternion) {
  const b=part.body
  desired.copy(point).sub(b.translation()).multiplyScalar(15.6).add(speed).clampLength(0,6.6)
  desired.lerp(b.linvel(),.65)
  b.setLinvel(desired,true)
  diff.copy(rotation).multiply(quat(b.rotation()).invert()).normalize()
  temp.set(diff.x,diff.y,diff.z).multiplyScalar(diff.w<0?-29:29).clampLength(0,14)
  b.setAngvel(temp.lerp(b.angvel(),.42),true)
}

export class Actors {
  readonly audience=new Vector3()
  readonly drops:Drop[]=[]
  private bodies=new Map<number,Piece[]>()
  private pending=new Map<number,Hit>()
  gore=true
  constructor(readonly bay:Bay){}
  restore(){
    this.bodies.clear()
    this.drops.length=0
    this.pending.clear()
  }
  stumble(p:Piece,silent=false){
    const who=p.spec.human?.actor
    if(!who)return
    const base=this.bay.pieces.get(who)
    if(!base?.powered)return
    base.powered=false
    const head=playerParts(this.bay,base).find(part=>part.spec.human?.bone==='head')
    if(!silent&&head)this.bay.effect('squeak',v(head.body.translation()),.86,up,head)
  }
  action(part:Piece){
    const live=this.bodies.get(part.spec.human?.actor??0)
    const people=live?.includes(part)?live:playerParts(this.bay,part)
    const hips=people.find(p=>p.spec.human?.bone==='hips')
    const chest=people.find(p=>p.spec.human?.bone==='chest')
    if(!hips||!chest||people.length!==skeleton.length||people.some(p=>p.spec.wounds||this.bay.pieces.get(p.spec.id)!==p))return 'Revive'
    return !hips.powered?'Stand':chest.powered?'Stay':'Follow'
  }
  interact(part:Piece) {
    const people=playerParts(this.bay,part)
    const anim=people.find(p=>p.spec.human?.bone==='hips')
    const follow=people.find(p=>p.spec.human?.bone==='chest')
    if(!anim||!follow||this.action(part)==='Revive')return 'Repair this ragdoll first'
    if(people.some(p=>p.body.isFixed()))return 'Release pinned limbs to stand up'
    const wasFloppy=!anim.powered
    if(!wasFloppy)follow.powered=!follow.powered
    anim.powered=true
    // A get-up starts from the actual heap. The motors draw the pose together.
    const head=people.find(p=>p.spec.human?.bone==='head')
    if(head)this.bay.effect('squeak',v(head.body.translation()),.62,up,head)
    return wasFloppy?'Back on duty':follow.powered?'Following you':'Waiting here'
  }
  gesture(part:Piece){
    const actor=part.spec.human?.actor
    return actor&&this.bay.pieces.get(part.spec.id)===part?this.bay.pieces.get(actor)?.spec.human?.gesture:undefined
  }
  setGesture(part:Piece,value?:Gesture){
    if(!part.spec.human||this.bay.pieces.get(part.spec.id)!==part)return 'Aim at a member of staff'
    const hips=this.bay.pieces.get(part.spec.human.actor)
    if(hips?.spec.human?.bone!=='hips'||this.action(part)==='Revive')return 'Repair this ragdoll first'
    if(value!==undefined){
      if(!gestures.includes(value))return 'Unknown stage direction'
      if(playerParts(this.bay,part).some(p=>p.body.isFixed()))return 'Release pinned limbs first'
      if(!hips.powered)return 'Stand the actor up first'
    }
    const human={...hips.spec.human}
    if(value)human.gesture=value
    else delete human.gesture
    hips.spec={...hips.spec,human}
    return `${roleLabel(part)} · ${gestureLabel(value)}`
  }
  setFace(part:Piece,increment:number){
    const head=playerParts(this.bay,part).find(p=>p.spec.human?.bone==='head')
    if(!head?.spec.human)return
    const human=head.spec.human
    const expression=clamp((human.expression??0)+increment,0,1)
    head.spec={...head.spec,human:{...human,expression}}
    this.bay.effect('squeak',v(head.body.translation()),.4+expression*.45,up,head)
    return expression
  }
  hit(part:Piece,contact:Vector3,direction:Vector3,ratio:number){
    if(!part.spec.human)return
    const severity=ratio*this.bay.settings.damage
    if(severity>.19)this.stumble(part)
    if(!this.gore||severity<.62)return
    const id=part.spec.id
    if((this.pending.get(id)?.ratio??0)<severity)this.pending.set(id,{part,ratio:severity,direction:direction.clone(),contact:contact.clone()})
  }
  private drawDrop(id:number,pos:Vector3,vel:Vector3,radius:number,cast:boolean){
    if(this.drops.length>=660)return
    this.drops.push({id,pos,vel,radius,cast,age:0})
  }
  private burst(p:Piece,contact:Vector3,direction:Vector3,size:number) {
    const human=p.spec.human
    if(!human)return
    const origin=contact.clone().addScaledVector(direction,.021)
    const power=clamp(size,.2,2)
    const speed=v(p.body.linvel()).multiplyScalar(.16).clampLength(0,5)
    for(let i=0;i<Math.floor(43*power)&&this.drops.length<660;i++){
      const radius=.005+rand()**3*.019
      const d=new Vector3().randomDirection().multiplyScalar(.37+rand()*.68).addScaledVector(direction,.31+rand()*.7)
      d.y+=.13
      this.drawDrop(human.actor,origin.clone().addScaledVector(d,rand()*.076),d.multiplyScalar((1.7+rand()**2*9.34)*Math.sqrt(power)).add(speed),radius,i%5===0)
    }
  }
  private wound(p:Piece,at:Vector3,direction:Vector3,radius:number){
    const wound:Wound={at:at.toArray(),axis:direction.toArray(),radius,time:this.bay.time}
    p.spec={...p.spec,wounds:[...(p.spec.wounds??[]),wound]}
  }
  private separate(h:Hit){
    const {part,contact,direction,ratio}=h
    const {bay}=this
    if(!part.body.isValid())return
    const id=part.spec.id
    const links=[]
    for(const {spec} of bay.ties.values()){
      if(!spec.internal||(spec.a!==id&&spec.b!==id))continue
      const a=bay.pieces.get(spec.a),b=bay.pieces.get(spec.b)
      if(!a?.spec.human||!b?.spec.human)continue
      const pivot=vec(spec.anchorA).applyQuaternion(a.body.rotation()).add(a.body.translation())
      links.push({spec,a,b,pivot,distance:pivot.distanceToSquared(contact)})
    }
    const cut=links.sort((a,b)=>a.distance-b.distance)[0]
    if(ratio<1||!cut){
      if(!part.spec.wounds?.length)this.burst(part,contact,direction,.3)
      bay.mark('blood',contact,direction,.29,.26,undefined,part)
      return
    }
    const {spec,a,b,pivot}=cut
    const radius=clamp(Math.min(...b.spec.size)*.55,.042,.148)
    const axis=v(b.body.translation()).sub(a.body.translation()).normalize()
    this.wound(a,vec(spec.anchorA),axis.clone().applyQuaternion(quat(a.body.rotation()).invert()),radius)
    this.wound(b,vec(spec.anchorB),axis.clone().negate().applyQuaternion(quat(b.body.rotation()).invert()),radius)
    bay.unlink(spec.id)
    const impulse=axis.clone().addScaledVector(direction,.49).normalize().multiplyScalar(clamp(ratio*2.7,1.8,8.5))
    if(b.body.isDynamic()){
      b.body.applyImpulse(impulse.clone().multiplyScalar(b.spec.mass),true)
      b.body.setAngvel(new Vector3().randomDirection().multiplyScalar(5+rand()*12),true)
    }
    if(a.body.isDynamic())a.body.applyImpulse(impulse.multiplyScalar(-Math.min(b.spec.mass,a.spec.mass)*.55),true)
    this.burst(a,pivot,direction,ratio)
    this.burst(b,pivot,axis.negate(),.41*ratio)
    bay.effect('rupture',pivot,clamp(ratio,.84,1.64),direction,part)
  }
  resolve(){
    if(!this.pending.size)return
    if(this.gore)for(const h of this.pending.values())this.separate(h)
    this.pending.clear()
  }
  private flow(p:Piece){
    const {body,spec}=p
    if(!this.gore||!spec.wounds||!spec.human)return
    for(const w of spec.wounds){
      const t=this.bay.time-w.time
      if(t<0||t>13)continue
      const frequency=t<.71?19:t<3.1?6:1.55
      const n=Math.floor(t*frequency)
      if(Math.floor((t-STEP)*frequency)===n)continue
      normal.fromArray(w.axis).applyQuaternion(body.rotation())
      const pos=vec(w.at).applyQuaternion(body.rotation()).add(body.translation()).addScaledVector(normal,.025)
      const vel=v(body.linvel()).multiplyScalar(.6).addScaledVector(normal,(.89+rand()*2.2)/(1+3*t))
      vel.y-=.35
      this.drawDrop(spec.human.actor,pos,vel,.007+rand()*.01,true)
    }
  }
  private spray(){
    if(!this.gore){this.drops.length=0;return}
    const {bay}=this
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i]
      d.age+=STEP
      d.vel.y+=bay.world.gravity.y*STEP
      d.vel.multiplyScalar(1-.48*STEP)
      const travel=d.vel.length()*STEP
      const dir=normal.copy(d.vel).normalize()
      const h=d.cast&&travel>.0002?bay.cast(d.pos,dir,travel+.007,undefined,
        c=>!c.parent()?.isKinematic()&&bay.bodyPiece(c)?.spec.human?.actor!==d.id):undefined
      if(h){
        const kinetic=d.vel.length(),vertical=h.normal.y>.65
        const slow=kinetic<3.8&&vertical
        const width=slow?.16+d.radius*8:d.radius*(15+rand()*25)
        const speedAlong=desired.copy(d.vel).projectOnPlane(h.normal)
        const stretched=!slow&&speedAlong.lengthSq()>44
        const mark=slow?'pool':stretched?'trail':'blood'
        bay.mark(mark,h.point,h.normal,width,stretched?width*1.9:width*(.76+rand()*.56),stretched?speedAlong:undefined,h.piece)
      }
      d.pos.addScaledVector(d.vel,STEP)
      if(h||d.age>2.65||d.pos.y<SEA_LEVEL||(!d.cast&&d.age>.28)){
        this.drops[i]=this.drops[this.drops.length-1]
        this.drops.pop()
      }
    }
  }
  private animate(parts:Piece[]){
    // Workshop copies can start at any limb, so part IDs carry no pose information.
    if(parts.length!==skeleton.length)return
    const hips=parts.find(p=>p.spec.human?.bone==='hips')
    if(!hips?.powered)return
    const chest=parts.find(p=>p.spec.human?.bone==='chest')
    if(!chest||!parts.some(p=>p.spec.human?.bone==='head'))return
    if(parts.some(p=>p.body.isFixed()||p.prevVel.lengthSq()>(p.spec.mass>4.8?72:255))){
      this.stumble(hips)
      return
    }
    const pos=v(hips.body.translation())
    const ground=this.bay.cast(pos.clone().addScaledVector(up,.46),down,1.98,undefined,c=>{
      const other=this.bay.bodyPiece(c)
      return other?.spec.human?.actor!==hips.spec.id&&!c.parent()?.isKinematic()
    })
    if(!ground||ground.normal.y<.56){
      if(this.bay.time-hips.spec.born>.27)this.stumble(hips)
      return
    }
    const gaze=v(this.audience).sub(pos)
    const dist=Math.hypot(gaze.x,gaze.z)
    const t=this.bay.time+.476*hips.spec.id
    const look=Math.atan2(-gaze.x,-gaze.z)
    const current=yawOf(quat(hips.body.rotation()))
    const facing=dist>.19&&dist<(chest.powered?88:4.39)?stepAngle(current,look,6,STEP):current
    const wish=chest.powered&&dist<88?clamp((dist-1.72)*2.12,0,3.8):0
    const walking=Math.min(1,wish*.55)
    const q=heading(facing)
    const velocity=new Vector3(0,0,-wish).applyQuaternion(q)
    const groundVelocity=ground.piece?.body.linvel()
    if(groundVelocity)velocity.add(groundVelocity)
    const base=pos.clone()
    base.y=ground.point.y+.946+.014*walking*Math.abs(Math.sin(t*8))
    const cycle=t*8
    const cue=hips.spec.human?.gesture
    const lookUp=clamp(Math.atan2(gaze.y-.73,dist),-.48,.45)
    const turn=dist<8?clamp(Math.atan2(Math.sin(look-facing),Math.cos(look-facing)),-.71,.71):0
    const pose=cue&&rehearse(cue,this.bay.time,walking,lookUp,turn)
    for(const p of parts){
      if(!p.spec.human)continue
      const {bone,side}=p.spec.human
      const swing=side*walking*Math.sin(cycle)
      const step=walking*Math.max(0,side*Math.cos(cycle))
      const [x,y,z]=centers(bone,side)
      const idle=IDLE(t)
      let pitch=0,yaw=0,roll=0
      target.set(x,y,z)
      switch(bone){
        case 'hips':yaw=swing*.06;break
        case 'chest':pitch=-walking*.09;target.z+=walking*.034;roll=idle;break
        case 'head':
          pitch=lookUp+idle
          yaw=turn
          roll=idle*1.86
          target.z+=walking*.07
          break
        case 'upper':pitch=-swing*.52+idle;target.z+=swing*.085;roll=side*.069;break
        case 'elbow':pitch=.15-swing*.55;target.z+=swing*.229-.018;break
        case 'palm':pitch=.16-swing*.52;target.z+=swing*.335-.035;break
        case 'thigh':pitch=swing*.53+step*.26;target.z-=swing*.116+step*.061;break
        case 'calf':pitch=swing*.42-step*.59;target.z-=swing*.28+step*.061;target.y+=step*.062;break
        case 'shoe':pitch=swing*.18-step*.27;target.z-=swing*.36;target.y+=step*.154+(1-Math.cos(swing))*.15;break
      }
      const rot=heading(yaw,pitch,roll)
      const mark=pose?.(bone,side)
      if(mark){
        const weight=bone==='calf'||bone==='thigh'?1-walking:1
        target.lerp(mark.point,weight)
        rot.slerp(mark.rotation,weight)
      }
      rot.premultiply(q)
      target.applyQuaternion(q).add(base)
      steer(p,target,velocity,rot)
    }
  }
  step() {
    for(const list of this.bodies.values())list.length=0
    for(const p of this.bay.pieces.values()){
      const actor=p.spec.human?.actor
      if(!actor)continue
      const parts=this.bodies.get(actor)
      if(parts)parts.push(p)
      else this.bodies.set(actor,[p])
      if(p.spec.wounds)this.flow(p)
    }
    for(const [id,parts] of this.bodies){
      if(!parts.length){this.bodies.delete(id);continue}
      this.animate(parts)
    }
    for(const {spec} of this.bay.ties.values()){
      if(!spec.internal||spec.type!=='socket')continue
      const child=this.bay.pieces.get(spec.b)
      if(!child?.spec.human || this.bay.pieces.get(child.spec.human.actor)?.powered)continue
      const parent=this.bay.pieces.get(spec.a)
      if(parent)limitSocket(parent,child)
    }
    this.spray()
  }
}
