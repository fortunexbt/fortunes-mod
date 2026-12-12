import { copySpan, fitStorey, framePart, swingDoor } from './construction'
import { adjust, canWire, controlLabel, isControl, isTuner } from './circuit'
import { SEA_LEVEL, type XYZ } from '../world-contract'
import { isDiversion, useDiversion } from './props'
import { controlSeat } from './driver'
import { type Blueprint, placeBlueprint } from './blueprint'
import { device, emitters } from './chaos'
import { playerParts } from './actors'
import { nextGesture } from './gestures'
import { skeleton } from './people'
import { Quaternion, Vector3 } from 'three'
import { assembly, construct, copyAssembly, toggle } from './assembly'
import { type Bay, fromLocal, toLocal } from './bay'
import { type Item, driveable, mechanism, noiseMaker, parts } from './catalog'
import type { Explorer } from './explorer'
import { clamp, down, forward, heading, quat, right, STEP, swatches, up, v, vec, type XYZW, zero } from './kit'
import { align, footprint, type Stamp } from './placement'
import type { Hit, Join, Piece } from './types'

export const tools=[
  {id:'lift',label:'Lift',description:'Hold to move. Throw with F or pin with right click.',color:0x50f1ff},
  {id:'pulse',label:'Pulse',description:'Hold to charge an impact. Right click draws objects together.',color:0xff9a32},
  {id:'weld',label:'Weld',description:'Join two parts rigidly. Right click cuts the links.',color:0xfae65f},
  {id:'cable',label:'Tether',description:'Connect two points. Right click for an elastic link.',color:0x5af7ae},
  {id:'axle',label:'Axle',description:'Join two parts with a free pivot. Right click cuts the links.',color:0xa59cff},
  {id:'paint',label:'Paint',description:'Repaint a part. Right click cycles through colors.',color:0xf74590},
  {id:'erase',label:'Recycle',description:'Remove one part. Right click removes its entire assembly.',color:0xff5d41},
  {id:'pose',label:'Direct',description:'Press E on a standing actor for the next routine. Click to change a face. Shift + click lets the joints go limp.',color:0xf7baa0},
  {id:'arc',label:'Emitter',description:'Hold to fire. Right click changes the effect.',color:0x7adfef},
  {id:'wire',label:'Wire',description:'Select a switch, sensor or timer, then a machine. Right click to cut wires.',color:0x6aff98}
] as const
export type Tool = typeof tools[number]['id']
interface Endpoint { part?:Piece; offset:Vector3; normal:Vector3; spring:boolean }
export type HandCommand='enter'|'leave'|'flip'|'lift'|'throw'|'pulse'|'place'|'tap'|'cycle'|'charge'|'weld'|'tether'|'axle'|'cut'|'paint'|'remove'|'grab'|'copy'|'fix'|'unfix'|'elastic'|'reset'|'flight'|'cancel'|'grapple'|'switch'|'wire'

export type Wield={tool:number;flavor:number;tint:number;firing:boolean;snap:boolean;flash:number;kick:number;warm:number;charge:number;
  aim?:XYZ;held?:{id:number;at:XYZ};pin?:{id:number;at:XYZ};
  stamp?:{item:Item;tint?:number;design:number;at:XYZ;rot:XYZW;yaw:number;pitch:number;depth:number};
  beam?:{to:XYZ;from?:XYZ;kind:number;age:number}}
const REACH=107
const life=(kind:Tool)=>kind==='lift'?.18:kind==='paint'?.17:kind==='erase'?.24:kind==='pulse'?.215:.26

const yawOffset=(id:Item)=>['pip','duck','piano','fridge','sofa','pins','desk','washer','monitor','toilet','chair','printer','stop','auditor','foreman','office','vending','billiards','watercooler','turntable','typewriter','standee','overtime','refills','chime','television','broadcast'].includes(id)?Math.PI:0

export class Hand {
  active=0
  flavor=0
  firing=false
  private wait=0
  tintIndex=0
  lastItem:Item='crate'
  lastTint?:number
  lastDesign?:Blueprint
  private lastSeat?:Piece
  readonly team=new Set<Hand>()
  lock?:Hit
  aim?:Vector3
  kick=0
  hover?:Hit
  held?:Piece
  offset=v()
  targetRotation=quat()
  depth=4
  pin?:Endpoint
  snap=false
  stamp?:Stamp
  flash=0
  warm=0
  charge=-1
  beam?: {to:Vector3;from?:Vector3;kind:Tool;time:number}
  notice:(s:string)=>void=()=>{}
  undoPoint:()=>void=()=>{}
  used:(id:HandCommand,n?:number)=>void=()=>{}
  constructor(readonly bay:Bay,readonly player:Explorer){
    // Either player can remove a target between a physics tick and render.
    bay.onRemove.add(part=>{
      if(this.held===part)this.held=undefined
      if(this.pin?.part===part)this.pin=undefined
      if(this.hover?.piece===part)this.hover=undefined
      if(this.lastSeat===part)this.lastSeat=undefined
    })
  }
  get tool(){return tools[this.active]}
  get reach(){return REACH}
  teammate(actor:number){
    for(const h of this.team)if(h.player.tumble&&h.player.tumble===actor)return h
  }
  get color(){return this.tool.id==='arc'?emitters[this.flavor].color:this.tool.id==='paint'?swatches[this.tintIndex]:this.tool.color}
  get pinnedPoint(){return this.pin?fromLocal(this.pin.part,this.pin.offset):undefined}
  get gripPoint(){return this.held?fromLocal(this.held,this.offset):undefined}
  get nearbySeat(){
    const seat=this.lastSeat
    if(!seat?.body.isValid()||this.bay.pieces.get(seat.spec.id)!==seat)return undefined
    if(this.bay.time-seat.spec.born>12||!driveable(seat.spec.item)&&!controlSeat(this.bay,seat))return undefined
    const {eye,direction,body}=this.player
    const delta=v(seat.body.translation()).sub(eye),dist=delta.length()
    if(dist>12||delta.normalize().dot(direction)<.956)return undefined
    const hit=this.bay.cast(eye,delta,dist,body)
    if(!hit||hit.piece===seat||hit.piece&&this.bay.assembly(seat.spec.id).includes(hit.piece))return seat
    return undefined
  }
  get interaction() {
    if(this.player.tumbling)return undefined
    const {fleet,position}=this.player
    if(fleet.current)return fleet.current.p
    if(this.hover?.piece&&this.hover.distance<16){
      const p=this.hover.piece
      if(p.spec.item==='bayLeaf'||isControl(p.spec.item)||isTuner(p.spec.item)||device(p.spec.item)||driveable(p.spec.item)||mechanism(p.spec.item)||noiseMaker(p.spec.item)||isDiversion(p.spec.item)||controlSeat(this.bay,p)||p.spec.human)return p
      if(this.hover.distance<4.2)return undefined
    }
    const seat=this.nearbySeat
    if(seat)return seat
    let distance=3.45,near:Piece|undefined
    for(const ride of fleet.rides.values()){
      if(!ride.p.body.isValid())continue
      const d=position.distanceTo(v(ride.p.body.translation()))
      if(d<distance){distance=d;near=ride.p}
    }
    return near
  }
  personAction(part:Piece){
    if(part.spec.human&&this.teammate(part.spec.human.actor))return 'Help up'
    const action=this.bay.actors.action(part)
    return this.tool.id==='pose'&&(action==='Follow'||action==='Stay')?'Gesture':action
  }
  interact(){
    const part=this.interaction
    if(this.player.fleet.driver){
      this.player.exit()
      this.used('leave')
      return
    }
    if(!part)return this.notice('Get closer to a vehicle or machine')
    this.cancel()
    if(driveable(part.spec.item)||controlSeat(this.bay,part)){
      if(this.player.fleet.occupied(part.spec.id))return this.notice('That seat is taken')
      this.player.enter(part)
      this.used('enter')
    }else if(part.spec.item==='bayLeaf'){
      if(part.body.isFixed())return this.notice('Release the pinned door with Lift')
      this.undoPoint()
      if(!swingDoor(this.bay,part,!part.powered))return this.notice('The door is off its hinges')
      this.bay.effect('squeak',v(part.body.translation()),.56,up,part)
      this.used('tap')
    }else if(device(part.spec.item)){
      this.undoPoint()
      this.bay.chaos.cue(part)
      this.notice(parts[part.spec.item].label+(part.powered?' · Countdown started':' · Cancelled'))
      this.used('switch')
    }else if(part.spec.human){
      const action=this.personAction(part)
      if(action==='Help up'||action==='Revive')this.restorePart(part)
      else{
        this.undoPoint()
        const {actors}=this.bay
        this.notice(action==='Gesture'?actors.setGesture(part,nextGesture(actors.gesture(part))):actors.interact(part))
      }
      this.used('tap')
    }else if(isControl(part.spec.item)||isTuner(part.spec.item)){
      this.undoPoint()
      adjust(this.bay,part)
      this.notice(parts[part.spec.item].label+' · '+controlLabel(part))
      this.used('switch')
    }else if(this.bay.circuits.connected(part)){
      this.notice('Remote control · use Wire to disconnect')
    }else if(isDiversion(part.spec.item)){
      this.undoPoint()
      useDiversion(this.bay,part)
      this.used('tap')
    }else if(mechanism(part.spec.item)){
      this.undoPoint()
      toggle(this.bay,part)
      this.notice(parts[part.spec.item].label+(part.powered?' on':' off'))
      this.used('switch')
    }else{
      this.undoPoint()
      const id=part.spec.item
      const pos=v(part.body.translation()),q=quat(part.body.rotation())
      const front=new Vector3(0,0,-1).applyQuaternion(q)
      this.bay.effect(id==='piano'?'clink':'squeak',pos,1.05,front,part)
      if(id==='toilet'){
        this.bay.effect('splash',pos.clone().addScaledVector(front,.19),.38,up,part)
      }else if(id==='printer'){
        if(this.bay.budget<1)return this.notice('Out of paper')
        const paper=this.bay.make('form',new Vector3(-.106,.227,-.52).applyQuaternion(q).add(pos),q)
        paper.body.setLinvel(front.clone().multiplyScalar(5.1).addScaledVector(up,2.4).add(part.body.linvel()),true)
        paper.body.setAngvel({x:1.04,y:1.98,z:.64},true)
        this.notice('Damage report printed')
      }else if(id==='monitor'){
        part.powered=!part.powered
        this.bay.effect('spark',pos.clone().addScaledVector(front,.24),.4,front,part)
      }else if(['chair','cart'].includes(id)){
        part.body.applyImpulse(this.player.direction.clone().multiplyScalar(part.spec.mass*6),true)
        part.body.setAngvel({x:0,y:id==='chair'?8:.47,z:0},true)
      }else part.body.applyImpulse({x:0,y:part.spec.mass*(id==='piano'?.8:id==='bottle'?3.6:1.75),z:0},true)
      this.used('tap')
    }
  }
  flip(){
    const ride=this.player.fleet.current
    if(!ride)return
    if(ride.machine){
      if(!this.player.fleet.rightMachine())return this.notice('Release any pinned parts before turning upright')
      this.bay.effect('rebuild',v(ride.p.body.translation()),.9)
      this.used('flip')
      return
    }
    const {body}=ride.p
    body.setRotation(heading(ride.yaw),true)
    const pos=v(body.translation())
    pos.y+=1.36
    if(ride.p.spec.item==='launch')pos.y=Math.max(pos.y,SEA_LEVEL+.63)
    else if(pos.y< -1.6){
      pos.fromArray(this.player.origin).addScaledVector(up,.42)
      body.setRotation(quat(),true)
    }
    body.setTranslation(pos,true)
    body.setLinvel(zero,true)
    body.setAngvel(zero,true)
    ride.p.fork?.reset()
    this.bay.effect('rebuild',pos,.9)
    this.used('flip')
  }
  cancel(){
    this.firing=false
    this.release()
    this.stamp=undefined
    this.pin=undefined
    this.charge=-1
    this.beam=undefined
    this.player.grapple=undefined
  }
  select(i:number){
    this.cancel()
    this.active=(i+tools.length)%tools.length
    this.glow(.13)
    this.used('cycle')
  }
  repeat(){
    if(this.lastDesign)this.placing(this.lastItem,undefined,this.lastDesign)
    else this.placing()
  }
  placing(item=this.lastItem,tint=this.lastTint,design?:Blueprint){
    if(this.player.fleet.driver)this.player.exit()
    if(this.player.tumbling)this.player.recover()
    this.cancel()
    this.lastDesign=design
    if(!design){
      this.lastItem=item
      this.lastTint=tint
    }
    const size=design?.size??parts[item].size
    const yaw=this.player.yaw+(design?0:yawOffset(item))
    this.stamp={item,tint,design,point:v(),rotation:quat(),initialYaw:yaw,yaw,pitch:0,
      shape:footprint(item,design),depth:clamp(Math.max(...size)*1.6,4.5,75)}
    this.target()
  }
  target(){
    const {eye,direction,body}=this.player
    if(this.player.fleet.driver||this.player.tumbling){this.hover=undefined;return}
    const lock=this.lock
    this.hover=lock?.piece&&this.bay.pieces.get(lock.piece.spec.id)===lock.piece?lock:this.bay.cast(eye,direction,REACH,body)
    if(this.held&&!this.held.body.isValid())this.release()
    if(this.pin?.part&&!this.pin.part.body.isValid())this.pin=undefined
    const s=this.stamp
    if(!s)return
    const {point,rotation,depth,shape}=s
    point.copy(eye).addScaledVector(direction,depth)
    rotation.copy(heading(s.yaw,s.pitch))
    let surface=this.hover&&this.hover.distance<depth+.8?this.hover:undefined
    if(!surface&&!this.player.flying&&!this.player.swimming&&direction.y<.14){
      const height=shape.clearance(up,rotation)
      const search=v(point).addScaledVector(up,height+.72)
      const base=this.bay.cast(search,down,height*2+3.8,body)
      if(base&&base.point.y<eye.y+1)surface=base
    }
    // The sea is a shader. Aim below it and the first hard surface can be
    // the seabed, which used to launch a newly placed boat out of the bay.
    if(s.item==='launch'&&!s.design&&!this.player.flying&&eye.y>=SEA_LEVEL-1.6&&
      (point.y<SEA_LEVEL||this.player.swimming&&point.y<SEA_LEVEL+1.6)&&(!surface||surface.point.y<SEA_LEVEL-1.2)){
      const flat=v(forward).applyAxisAngle(up,this.player.yaw)
      const reach=clamp(v(point).sub(eye).dot(flat),4.4,depth)
      const water=v(eye).addScaledVector(flat,reach).setY(SEA_LEVEL+.14)
      const delta=v(water).sub(eye)
      if(!this.bay.cast(eye,delta.normalize(),eye.distanceTo(water),body)){
        point.copy(water)
        surface=undefined
      }
    }
    if(surface)point.copy(surface.point)
    if(direction.y<-.93&&point.distanceTo(eye)<2.7&&surface&&surface.normal.y>.65){
      const ahead=v(forward).applyAxisAngle(up,this.player.yaw)
      const distance=shape.clearance(ahead,rotation)+1
      ahead.y=-ahead.dot(surface.normal)/surface.normal.y
      point.addScaledVector(ahead,distance)
    }
    s.grid=this.snap?align(s,surface):undefined
    if(s.grid)fitStorey(this.bay,s)
    if(surface){
      const {normal:n,collider}=surface
      const gap=this.snap?.001:surface===this.hover?.036:.045
      point.addScaledVector(n,shape.clearance(n,rotation)+gap)
      // When extending a wall near its base, keep a tall part above the floor.
      if(Math.abs(n.y)<.65){
        const height=shape.clearance(up,rotation)
        const base=this.bay.cast(v(point).addScaledVector(up,.17),down,height+.17,body,c=>c!==collider)
        if(base&&base.normal.y>.65){
          const slide=v(up).addScaledVector(n,-n.y)
          const raise=shape.clearance(base.normal,rotation)+gap-v(point).sub(base.point).dot(base.normal)
          const slope=slide.dot(base.normal)
          if(raise>gap&&slope>.1){
            slide.multiplyScalar(raise/slope)
            point.add(slide)
            s.grid?.point.add(slide)
          }
        }
      }
    }
    point.sub(v(shape.pivot).applyQuaternion(rotation))
  }
  wheel(amount:number){
    if(this.stamp)this.stamp.depth=clamp(this.stamp.depth+amount*.75,2,75)
    else if(this.held)this.depth=clamp(this.depth+amount*.72,1.35,48)
    else if(this.tool.id==='paint')this.tintIndex=(this.tintIndex+Math.sign(amount)+swatches.length)%swatches.length
    else this.select(this.active+Math.sign(amount))
  }
  rotate(dx:number,dy:number){
    if(this.stamp){
      this.stamp.yaw-=dx*.009
      if(this.stamp.shape.tilt)this.stamp.pitch-=dy*.009
      return
    }
    if(!this.held)return
    const side=right.clone().applyAxisAngle(up,this.player.yaw)
    this.targetRotation.premultiply(new Quaternion().setFromAxisAngle(side,-dy*.009))
      .premultiply(new Quaternion().setFromAxisAngle(up,-dx*.009)).normalize()
  }
  tapRotate(){
    if(this.stamp)this.stamp.yaw+=Math.PI*.25
    else if(this.held)this.targetRotation.premultiply(heading(Math.PI*.25))
    else if(this.player.fleet.current)this.flip()
  }
  place(repeat:boolean,fixed=false){
    const stamp=this.stamp
    if(!stamp)return
    this.undoPoint()
    const {item,point,rotation,tint}=stamp
    const base=stamp.grid?.support
    const support=!fixed&&!stamp.design&&framePart(item)&&base?.body.isValid()&&framePart(base.spec.item)?base:undefined
    if(support&&!this.bay.canLink(assembly(item).joints.length+1))return this.notice('Cut some links before adding another section')
    const made=stamp.design?placeBlueprint(this.bay,stamp.design,point,rotation,fixed):
      construct(this.bay,item,point,rotation,tint,support?false:fixed?true:undefined)
    if(!made.length)return this.notice('The bay is full. Recycle a few parts first.')
    if(support&&stamp.grid)this.bay.connect(support,made[0],'weld',stamp.grid.point,stamp.grid.point)
    this.lastSeat=made.find(p=>driveable(p.spec.item)||controlSeat(this.bay,p))
    this.bay.effect('spawn',point,.76,up,made[0])
    this.used('place',made.length)
    this.glow(.45)
    if(!repeat)this.stamp=undefined
  }
  grasp(hit:Hit){
    const p=hit.piece
    if(!p||this.bay.pieces.get(p.spec.id)!==p||hit.distance>76)return
    this.undoPoint()
    this.bay.pin(p,false)
    this.bay.actors.stumble(p)
    this.held=p
    this.offset.copy(toLocal(p,hit.point))
    this.depth=clamp(hit.distance,2.4,8.5)
    this.targetRotation.copy(p.body.rotation())
    this.bay.effect('grip',hit.point,.65,hit.normal,p)
    this.used('grab')
  }
  release(){
    const held=this.held
    if(held?.body.isValid()){
      this.bay.effect('release',fromLocal(held,this.offset),.5,up,held)
    }
    this.held=undefined
  }
  launch(){
    if(this.stamp)return this.place(false,true)
    if(this.player.fleet.driver)return this.flip()
    const p=this.held??this.hover?.piece
    if(!p||(!this.held&&(this.hover?.distance??Infinity)>20))return this.notice('Aim at a movable object')
    if(!this.held)this.undoPoint()
    if(p.body.isFixed())this.bay.pin(p,false)
    this.release()
    const direction=this.player.direction.clone()
    const position=v(p.body.translation())
    this.bay.actors.stumble(p)
    const speed=clamp(43*(70/p.spec.mass)**.1,29,59)
    for(const body of this.bay.assembly(p.spec.id)){
      if(!body.body.isDynamic())continue
      const vel=direction.clone().multiplyScalar(speed).addScaledVector(up,3.8)
      body.body.setLinvel(vel,true)
    }
    this.glow(.95)
    this.beam={to:position,kind:'lift',time:life('lift')}
    this.bay.effect('launch',position,1.05,direction,p)
    this.used('throw')
  }
  gripPin(p:Piece,whole=false) {
    if(!this.held)this.undoPoint()
    this.bay.actors.stumble(p)
    const frozen=!p.body.isFixed()
    for(const part of whole?this.bay.assembly(p.spec.id):[p])this.bay.pin(part,frozen)
    this.release()
    this.bay.effect(frozen?'pin':'release',v(p.body.translation()),.72,up,p)
    this.glow(.33)
    this.used(frozen?'fix':'unfix')
    this.notice(frozen?'Anchored':'Released')
  }
  copy(){
    const p=this.held??this.hover?.piece
    if(!p)return
    this.undoPoint()
    const offset=right.clone().applyAxisAngle(up,this.player.yaw)
    const span=parts[p.spec.item].category==='Construction'?copySpan(this.bay,p,offset):Math.max(...p.spec.size)
    offset.multiplyScalar(p.spec.human?1.12:span+.45)
    const all=copyAssembly(this.bay,p,offset)
    if(!all.length)return this.notice('Not enough room for a copy')
    this.bay.effect('spawn',v(all[0].body.translation()),1,up,all[0])
    this.notice(all.length===1?'Part duplicated':'Assembly duplicated')
    this.used('copy')
  }
  private endpoint(hit:Hit,alt:boolean,type:Join) {
    const p=hit.piece
    if(alt&&type!=='cable'){
      if(this.pin){this.pin=undefined;return}
      if(!p)return
      if(type==='wire'){
        if(!this.bay.circuits.attached(p))return this.notice('No wires here')
        this.undoPoint()
        this.bay.circuits.cut(p)
        this.bay.effect('key',hit.point,.63,hit.normal,p)
        this.used('cut')
        return this.notice('Wires removed')
      }
      this.undoPoint()
      this.bay.detach(p.spec.id)
      this.bay.effect('tear',hit.point,.53,hit.normal,p)
      this.used('cut')
      this.notice('Links removed')
      return
    }
    if(!this.bay.canLink()){
      this.pin=undefined
      return this.notice('Link limit reached. Cut a few links first.')
    }
    if(!this.pin) {
      if(type==='wire'&&(!p||!isControl(p.spec.item)))return this.notice('Start at a switch, sensor or timer')
      this.pin={part:p,offset:toLocal(p,hit.point),normal:hit.normal.clone(),spring:alt}
      this.bay.effect('pin',hit.point,.52,hit.normal,p)
      this.notice(type==='wire'?'Choose a machine':'Choose a second point')
      return
    }
    const pin=this.pin
    if(p===pin.part){this.pin=undefined;this.notice('Link cancelled');return}
    if(type==='wire'){
      if(!p||!pin.part||!canWire(pin.part.spec.item,p.spec.item))return this.notice('Try a fan, beacon or other machine')
      if(this.bay.circuits.linked(pin.part,p))return this.notice('Already connected · pick a different machine')
    }
    const start=fromLocal(pin.part,pin.offset)
    const link=type==='cable'&&(pin.spring||alt)?'elastic':type
    this.undoPoint()
    if(!this.bay.connect(pin.part,p,link,start,hit.point,pin.normal)){
      this.pin=undefined
      return this.notice('Link cancelled')
    }
    this.bay.effect(link==='wire'?'key':'weld',hit.point,.87,hit.normal,p)
    this.beam={to:hit.point,from:start,kind:this.tool.id,time:life(this.tool.id)}
    this.pin=undefined
    this.glow(.63)
    this.used(link==='cable'?'tether':link==='socket'?'axle':link)
    this.notice(link==='wire'?'Connected':link==='weld'?'Welded':link==='elastic'?'Spring attached':link==='axle'?'Axle fitted':'Cable attached')
  }
  primary(alt=false,repeat=false){
    if(this.player.fleet.driver||this.player.tumbling)return
    this.target()
    if(this.hover?.piece&&this.tool.id==='lift'&&!this.stamp&&[...this.team].some(h=>h.held===this.hover?.piece))return this.notice('Already held')
    if(this.stamp){
      if(alt)this.cancel()
      else this.place(repeat)
      return
    }
    const hit=this.hover
    const p=hit?.piece
    switch(this.tool.id){
      case 'lift':
        if(alt){
          const selected=this.held??p
          if(selected)this.gripPin(selected,repeat)
        }else if(hit?.piece)this.grasp(hit)
        else if(hit){
          this.player.grapple=hit.point.clone()
          this.bay.effect('grip',hit.point,.75)
          this.used('grapple')
        }
        break
      case 'pulse':
        if(alt)this.burst(true)
        else this.charge=0
        break
      case 'weld':
      case 'axle':
      case 'cable':
      case 'wire':
        if(hit)this.endpoint(hit,alt,this.tool.id)
        else this.pin=undefined
        break
      case 'paint':
        if(alt){
          this.tintIndex=(this.tintIndex+1)%swatches.length
          this.bay.effect('key',this.player.eye,.37)
        }else if(p&&hit){
          this.undoPoint()
          for(const piece of repeat?this.bay.assembly(p.spec.id):[p])piece.spec={...piece.spec,tint:swatches[this.tintIndex]}
          this.bay.effect('spark',hit.point,.66,hit.normal,p)
          this.beam={kind:'paint',to:hit.point,time:life('paint')}
          this.used('paint')
        }
        break
      case 'arc':
        if(alt){
          this.flavor=(this.flavor+1)%emitters.length
          this.firing=false
          this.notice(emitters[this.flavor].name)
          this.bay.effect('key',this.player.eye,.47)
        }else{
          this.undoPoint()
          this.firing=true
          this.cast()
        }
        break
      case 'pose':
        if(!p?.spec.human){this.notice('Aim at a member of staff');break}
        this.undoPoint()
        if(repeat){this.bay.actors.stumble(p);break}
        {
          const value=this.bay.actors.setFace(p,alt?-.25:.25)
          this.notice(`Alarm level · ${Math.round((value??0)*100)}%`)
        }
        break
      case 'erase':
        if(p&&hit){
          this.undoPoint()
          const parts=alt?this.bay.assembly(p.spec.id):p.spec.human?playerParts(this.bay,p):[p]
          this.bay.effect('erase',hit.point,.64,hit.normal,p)
          for(const piece of parts)this.bay.remove(piece)
          this.beam={kind:'erase',to:hit.point,time:life('erase')}
          this.used('remove',parts.length)
        }
    }
  }
  private cast(){
    if(this.wait>0)return
    const choice=emitters[this.flavor]
    this.bay.chaos.cast(this.flavor,this.player.eye,this.player.direction)
    this.wait=choice.cooldown
    this.glow(this.flavor===0?.34:.86)
    this.used('tap')
  }
  end(){
    this.firing=false
    if(this.charge>=0)this.burst(false)
    this.release()
    this.player.grapple=undefined
  }
  burst(pull:boolean){
    const {direction,eye}=this.player
    const hit=this.hover
    const power=pull?1:.92+clamp(this.charge,0,1)*1.48
    const point=hit?.point??eye.clone().addScaledVector(direction,11)
    const axis=hit?hit.normal.clone().negate():direction
    this.undoPoint()
    this.bay.pulse(point,axis,power,pull,hit?.piece)
    this.beam={to:point,time:life('pulse'),kind:'pulse'}
    this.glow(power)
    this.charge=-1
    this.used('pulse')
  }
  repair(){
    const part=this.player.fleet.current?.p??this.held??this.hover?.piece
    if(!part)return this.notice('Aim at an object to repair it')
    this.restorePart(part)
  }
  private restorePart(part:Piece){
    this.undoPoint()
    const {human}=part.spec
    if(human){
      const other=this.teammate(human.actor)?.player
      if(other){
        this.cancel()
        other.recover()
        this.bay.effect('rebuild',other.position.clone(),1.2)
        return this.notice('Back on your feet')
      }
      const current=playerParts(this.bay,part)
      const ids=new Set(current.map(p=>p.spec.id))
      let released=0
      for(const {spec} of this.bay.ties.values())if(ids.has(spec.a)||ids.has(spec.b))released++
      if(this.bay.budget+current.length<skeleton.length||!this.bay.canLink(skeleton.length-1,released)){
        return this.notice('Clear some space before rebuilding')
      }
      this.cancel()
      const base=this.bay.pieces.get(human.actor)??part
      const pos=v(base.body.translation())
      const floor=this.bay.cast(pos.clone().addScaledVector(up,1.8),new Vector3(0,-1,0),4,undefined,c=>this.bay.bodyPiece(c)?.spec.human?.actor!==human.actor)
      if(floor)pos.y=floor.point.y+.95
      for(const p of current)this.bay.remove(p)
      construct(this.bay,human.job,pos,heading(this.player.yaw+Math.PI),base.spec.tint)
      this.bay.effect('rebuild',pos,1.2)
      this.notice('Back on duty')
    }else{
      this.bay.repair(part)
      this.notice('Repaired')
    }
  }
  private glow(flash:number){
    this.flash=flash
    this.kick++
  }
  fade(dt:number){
    this.flash*=Math.exp(-dt*14)
    if(this.beam){
      this.beam.time-=dt
      if(this.beam.time<=0)this.beam=undefined
    }
  }
  wield(design:(b:Blueprint)=>number):Wield{
    const {held,pin,stamp:s,beam}=this
    const w:Wield={tool:this.active,flavor:this.flavor,tint:this.tintIndex,firing:this.firing,snap:this.snap,flash:this.flash,kick:this.kick,warm:this.warm,charge:this.charge}
    const aim=this.aim??this.hover?.point
    if(aim)w.aim=aim.toArray()
    if(held)w.held={id:held.spec.id,at:this.offset.toArray()}
    if(pin)w.pin={id:pin.part?.spec.id??0,at:pin.offset.toArray()}
    if(s){
      const tint=s.tint===undefined?-1:swatches.indexOf(s.tint)
      w.stamp={item:s.item,design:s.design?design(s.design):0,at:s.point.toArray(),rot:s.rotation.toArray() as XYZW,yaw:s.yaw,pitch:s.pitch,depth:s.depth}
      if(tint>=0)w.stamp.tint=tint
    }
    if(beam){
      w.beam={to:beam.to.toArray(),kind:tools.findIndex(t=>t.id===beam.kind),age:Math.round((life(beam.kind)-beam.time)/STEP)}
      if(beam.from)w.beam.from=beam.from.toArray()
    }
    return w
  }
  // Only for a hand that displays another player's tool. It never touches bodies.
  wear(w:Wield,design:(id:number)=>Blueprint|undefined){
    this.active=w.tool
    this.flavor=w.flavor
    this.tintIndex=w.tint
    this.firing=w.firing
    this.snap=w.snap
    this.flash=w.flash
    this.kick=w.kick
    this.warm=w.warm
    this.charge=w.charge
    this.aim=w.aim&&(this.aim??v()).fromArray(w.aim)
    this.held=w.held&&this.bay.pieces.get(w.held.id)
    if(w.held)this.offset.fromArray(w.held.at)
    const part=w.pin?.id?this.bay.pieces.get(w.pin.id):undefined
    this.pin=w.pin&&(part||!w.pin.id)?{part,offset:vec(w.pin.at),normal:up.clone(),spring:false}:undefined
    const s=w.stamp
    if(s){
      const blueprint=s.design?design(s.design):undefined
      const same=this.stamp?.item===s.item&&this.stamp.design===blueprint
      const shape=same&&this.stamp?this.stamp.shape:footprint(s.item,blueprint)
      this.stamp={item:s.item,design:blueprint,tint:s.tint===undefined?undefined:swatches[s.tint],point:vec(s.at),rotation:new Quaternion().fromArray(s.rot),
        initialYaw:s.yaw,yaw:s.yaw,pitch:s.pitch,depth:s.depth,shape}
    }else this.stamp=undefined
    const b=w.beam,kind=b&&tools[b.kind]?.id
    this.beam=b&&kind?{to:vec(b.to),from:b.from&&vec(b.from),kind,time:life(kind)-b.age*STEP}:undefined
  }
  step() {
    this.target()
    this.wait-=STEP
    if(this.firing)this.cast()
    if(this.charge>=0)this.charge=clamp(this.charge+STEP*1.35,0,1)
    this.fade(STEP)
    const p=this.held
    if(!p)return
    const {body}=p
    const dir=this.player.direction
    const point=this.player.eye.clone().addScaledVector(dir,this.depth)
    const target=point.sub(this.offset.clone().applyQuaternion(this.targetRotation))
    const displacement=target.sub(body.translation())
    if(displacement.length()>95){this.release();return}
    const desired=displacement.multiplyScalar(12.8).clampLength(0,46)
    const move=v(body.linvel()).lerp(desired,1-Math.exp(-STEP*26))
    body.setLinvel(move,true)
    const twist=this.targetRotation.clone().multiply(quat(body.rotation()).invert()).normalize()
    const turn=new Vector3(twist.x,twist.y,twist.z).multiplyScalar(twist.w<0?-22:22).clampLength(0,13)
    body.setAngvel(v(body.angvel()).lerp(turn,.53),true)
  }
}
