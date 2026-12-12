import type { Group } from 'three'
import type { Item } from '../../sim/catalog'
import { actionAge, type Diversion, isDiversion, runningTime } from '../../sim/props'
import { billiards, football, hopper, horse, poolBall } from './games'
import { angleLamp, globe, standee, tape, turntable, typewriter } from './office'
import { beacon, deskFan, soda, vending, watercooler } from './service'
import type { Piece } from '../../sim/types'

const makers:Record<Diversion,(tint?:number)=>Group>={
  horse,billiards,poolBall,deskFan,beacon,vending,soda,tape,standee,hopper,angleLamp,globe,typewriter,turntable,watercooler,football
}
export function propModel(id:Item,tint?:number):Group|undefined {
  return isDiversion(id)?makers[id](tint):undefined
}

const movingItems=new Set<Item>(['deskFan','beacon','vending','tape','angleLamp','globe','typewriter','turntable','watercooler'])
export const isAnimatedDiversion=(item:Item)=>movingItems.has(item)

export function animateProp(root:Group,p:Piece,time:number){
  const age=actionAge(p,time)
  const pulse=age>=0&&age<.52?Math.sin(Math.PI*age/.52):0
  const on=p.powered
  const rotor=root.getObjectByName('rotor')
  const glow=root.getObjectByName('glow')
  if(glow)glow.visible=on
  if(rotor){
    const id=p.spec.item
    const axis=id==='deskFan'?'z':id==='tape'?'x':'y'
    const speed=id==='deskFan'?19.3:id==='beacon'?5.53:id==='globe'?1.68:3.49
    rotor.rotation[axis]=id==='tape'?pulse*3.4:runningTime(p,time)*speed
  }
  const moving=root.getObjectByName('action')
  if(!moving)return
  const t=age>=0?Math.min(1,age/.32):1
  const ease=t*t*(3-2*t)
  const lift=on?ease:1-ease
  switch(p.spec.item){
    case 'typewriter':moving.position.x=pulse*.081;break
    case 'vending':moving.rotation.x=-pulse*.74;break
    case 'tape':moving.scale.z=1+pulse*5.7;break
    case 'turntable':moving.rotation.y=.085-.425*lift;break
    case 'angleLamp':moving.rotation.x=-.23+.615*lift;break
    case 'watercooler':moving.visible=on;moving.scale.y=.94+.06*Math.sin(73*time);break
  }
}
