import R from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three'
import { Explorer } from './explorer'
import { Hand } from './hand'
import { down, heading, quat, up, vec } from './kit'
import type { Timeline } from './record'
import { neutral } from './types'

export class Partner{
  readonly player:Explorer
  readonly hand:Hand
  readonly controls=neutral()
  constructor(readonly timeline:Timeline){
    const {user,bay}=timeline
    this.player=new Explorer(bay,user.origin,user)
    this.hand=new Hand(bay,this.player)
    this.hand.undoPoint=()=>timeline.edit()
    this.player.body.setEnabled(false)
  }
  connect(){
    const {user,hand,bay}=this.timeline
    bay.chaos.guest=this.player
    user.fleet.partner=this.player.fleet
    hand.partner=this.hand
    this.hand.partner=hand
  }
  regroup(){
    const {user,bay}=this.timeline
    const {player}=this
    this.hand.cancel()
    const orientation=heading(user.yaw)
    for(const [x,z] of [[1.86,.45],[-1.86,.45],[0,2.1],[-3,1],[3,1],[0,3.8]]){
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
    const {user,hand,bay}=this.timeline
    this.stop()
    this.hand.cancel()
    this.player.teleport(vec(user.origin),0,0,true)
    bay.chaos.guest=undefined
    user.fleet.partner=undefined
    hand.partner=undefined
  }
  stop(){
    Object.assign(this.controls,neutral())
    const {hand}=this
    hand.firing=false
    hand.charge=-1
    hand.release()
    this.player.grapple=undefined
  }
  step(){
    this.player.view(1)
    this.player.step(this.controls)
    this.hand.step()
  }
}
