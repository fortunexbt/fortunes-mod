import R from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import type { XYZ } from '../world-contract'
import type { Blueprint } from './blueprint'
import { catalog, type Item } from './catalog'
import { emitters } from './chaos'
import { Explorer } from './explorer'
import { Hand } from './hand'
import { down, heading, quat, swatches, up, v, vec, type XYZW } from './kit'
import type { Person } from './people'
import type { Timeline } from './record'
import { neutral } from './types'

export type Look={avatar:Person;outfit:number}
export type Hint={id:number;at:XYZ;d:number}
export const VERBS=['primary','end','throw','use','turn','tool','emitter','tint','snap','spawn','design','again','copy','repair','cancel','stunt','cockpit','regroup','horn','burst'] as const
export type Order=
  |{verb:'primary';alt?:boolean;repeat?:boolean;hint?:Hint;place?:{at:XYZ;rot:XYZW}}
  |{verb:'end'|'throw'|'turn'|'again'|'cancel'|'stunt'|'regroup'|'horn'}
  |{verb:'use'|'copy'|'repair';hint?:Hint}
  |{verb:'tool'|'emitter'|'tint';n:number}
  |{verb:'snap'|'cockpit';on:boolean}
  |{verb:'spawn';item:Item;tint?:number}
  |{verb:'design';design:Blueprint}
  |{verb:'burst';pull:boolean}
export type Outcome={note?:string;view?:boolean;clear?:boolean}

const slots=[[1.86,.45],[-1.86,.45],[0,2.1],[-3,1],[3,1],[0,3.8]]

export class Partner{
  readonly player:Explorer
  readonly hand:Hand
  readonly controls=neutral()
  online=false
  pull?:()=>void
  constructor(readonly timeline:Timeline,readonly seat:number){
    const {user,bay}=timeline
    this.player=new Explorer(bay,user.origin,user)
    this.hand=new Hand(bay,this.player)
    this.hand.undoPoint=()=>timeline.edit()
    this.player.body.setEnabled(false)
  }
  get look(){return this.player.costume}
  set look(look){this.player.costume=look}
  connect(){
    const {user,hand,bay}=this.timeline
    bay.chaos.guests.set(this.player,this.seat)
    user.fleet.crew.add(this.player.fleet)
    for(const other of [hand,...this.timeline.others.map(p=>p.hand)]){
      if(other===this.hand)continue
      other.team.add(this.hand)
      this.hand.team.add(other)
    }
  }
  regroup(){
    const {user,bay}=this.timeline
    const {player}=this
    this.hand.cancel()
    const orientation=heading(user.yaw)
    // Each seat tries a different first spot, so partners regrouped together do not overlap.
    for(const [x,z] of [...slots.slice(this.seat-1),...slots.slice(0,this.seat-1)]){
      const pos=new Vector3(x,0,z).applyQuaternion(orientation).add(user.position)
      if(!user.flying){
        const floor=bay.cast(pos.clone().addScaledVector(up,1.25),down,4,player.body)
        if(floor)pos.y=floor.point.y+.935
      }
      const occupied=bay.world.intersectionWithShape(pos,quat(),player.capsule.shape,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,player.body)
      if(!occupied){
        player.teleport(pos,user.yaw,user.pitch,user.flying)
        return
      }
    }
    player.teleport(user.position.clone().addScaledVector(up,2.32),user.yaw,user.pitch,true)
  }
  disconnect(){
    const {user,bay}=this.timeline
    this.stop()
    this.hand.cancel()
    this.player.teleport(vec(user.origin),0,0,true)
    bay.chaos.guests.delete(this.player)
    user.fleet.crew.delete(this.player.fleet)
    for(const other of this.hand.team)other.team.delete(this.hand)
    this.hand.team.clear()
  }
  stop(){
    Object.assign(this.controls,neutral())
    const {hand}=this
    hand.firing=false
    hand.charge=-1
    hand.release()
    this.player.grapple=undefined
  }
  fly(){
    this.hand.cancel()
    this.player.toggleFlight()
  }
  // The world half of a player's discrete actions. Input, menus and the
  // camera stay with whoever sent the order.
  act(o:Order):Outcome{
    const b=this.timeline.bay,actor=b.actor
    b.actor=this.seat
    try{return this.run(o)}
    finally{
      b.actor=actor
      this.hand.lock=undefined
    }
  }
  private run(o:Order):Outcome{
    const {player:p,hand:h,timeline}=this
    if(o.verb==='end'){
      h.end()
      return {}
    }
    if(o.verb==='stunt'||p.tumbling&&o.verb==='use'){
      timeline.edit()
      h.cancel()
      const look=this.look
      if(p.tumbling)p.recover()
      else if(!p.dive(look?.avatar??'foreman',look&&swatches[look.outfit]))return {note:'No room to dive',clear:true}
      h.target()
      return {clear:true}
    }
    if(o.verb==='regroup'){
      timeline.edit()
      this.regroup()
      return {}
    }
    if(p.tumbling)return {}
    p.view(1)
    h.target()
    const ride=p.fleet.current
    switch(o.verb){
      case 'primary':
        if(ride)break
        if(o.place&&h.stamp&&!o.alt)this.place(o.place,!!o.repeat)
        else h.primary(o.alt,o.repeat)
        break
      case 'throw':if(!ride?.p.fork)h.launch();break
      case 'use':
        if(!h.stamp){
          h.interact()
          break
        }
        h.snap=!h.snap
        h.target()
        return {note:h.snap?'Snap on · 25 cm / 15°':'Free placement'}
      case 'turn':h.tapRotate();break
      case 'tool':if(!ride)h.select(o.n);break
      case 'emitter':
        if(!emitters[o.n])break
        h.flavor=o.n
        h.select(8)
        break
      case 'tint':if(swatches[o.n]!==undefined)h.tintIndex=o.n;break
      case 'snap':
        h.snap=o.on
        h.target()
        break
      case 'spawn':if(catalog.includes(o.item))h.placing(o.item,o.tint===undefined?undefined:swatches[o.tint]);break
      case 'design':h.placing(h.lastItem,undefined,o.design);break
      case 'again':h.repeat();break
      case 'copy':h.copy();break
      case 'repair':h.repair();break
      case 'cancel':h.cancel();break
      case 'cockpit':
        if(!ride)return {view:true}
        p.cockpit=o.on
        break
      case 'horn':if(ride)timeline.bay.effect('horn',v(ride.p.body.translation()),1,up,ride.p);break
      case 'burst':h.burst(o.pull);break
    }
    return {}
  }
  // Keep the sender's stamp when it agrees with the one computed here.
  private place({at,rot}:{at:XYZ;rot:XYZW},repeat:boolean){
    const {hand:h,player:p}=this
    const s=h.stamp
    if(!s)return
    const point=vec(at),rotation=new Quaternion().fromArray(rot).normalize()
    if(point.distanceTo(s.point)<=.75&&rotation.angleTo(s.rotation)<=.2&&point.distanceTo(p.eye)<=80){
      s.point.copy(point)
      s.rotation.copy(rotation)
    }
    h.place(repeat)
  }
  step(){
    const b=this.timeline.bay
    b.actor=this.seat
    const p=this.player
    if(this.online&&!p.tumbling&&!p.fleet.current)p.round()
    this.pull?.()
    this.player.view(1)
    this.player.step(this.controls)
    this.hand.step()
    b.actor=undefined
  }
}
