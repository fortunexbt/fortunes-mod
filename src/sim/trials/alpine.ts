import { Vector3 } from 'three'
import { down, heading, STEP, up, v, vec } from '../kit'
import type { Trial } from '../routes'
import type { Trials } from '../trials'
import type { TestStep } from './port'

function ski(field:Trials,t:Trial):TestStep {
  const {bay,player,goal,normal}=field
  const buggy=bay.make('buggy',vec(t.spot))
  player.enter(buggy)
  return ()=>{
    const ride=player.fleet.current
    if(!ride||ride.p!==buggy||!buggy.body.isValid())return 'Stay in the buggy.'
    const {x,y,z}=buggy.body.translation()
    if(!field.score){
      if(z<goal.z-3)return 'Missed the start gate. Follow the center line.'
      if(!field.crosses(buggy,t.radius))return 0
      goal.set(25,30,-125)
      return 1
    }
    if(field.score===1){
      if(z<goal.z-4||y<15)return 'Missed the ring. Hold W and stay straight.'
      if(ride.ground||!field.crosses(buggy,t.radius))return 1
      normal.copy(up)
      goal.set(25,.114,-174)
      return 2
    }
    if(z<goal.z-t.radius)return 'Too far. Skip the boost this time.'
    return ride.ground>=2&&y<2.1&&Math.hypot(x-goal.x,z-goal.z)<t.radius?t.total:2
  }
}

function curling(field:Trials,t:Trial):TestStep {
  const {bay,goal,hand,normal}=field
  normal.copy(up)
  const chair=bay.make('chair',new Vector3(goal.x,.59,-247),heading(Math.PI),0xc43e2d)
  field.aimAt(v(chair.body.translation()).setY(.82))
  let pushed=false,rest=0
  return ()=>{
    if(!chair.body.isValid())return 'The judges need the chair back.'
    if(Math.abs(chair.body.angvel().y)>5)pushed=true
    const {x,y,z}=chair.body.translation()
    if(z<goal.z-6)return 'Overswept. Use one push and let it glide.'
    const inside=Math.hypot(x-goal.x,z-goal.z)<t.radius&&y<1.1
    rest=pushed&&inside&&hand.held!==chair&&v(chair.body.linvel()).length()<.7?rest+STEP:0
    return rest>.35?1:0
  }
}

function repair(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal,player}=field
  const props=Array.from(bay.pieces.values())
  const items=['monitor','printer','piano'].map(id=>props.find(p=>p.spec.item===id&&v(p.body.translation()).distanceTo(player.position)<16))
  for(const p of items){
    if(!p)continue
    const at=v(p.body.translation())
    const direction=at.clone().sub(player.eye).normalize()
    bay.damage(p,(p.spec.strength??600)*.65,at.addScaledVector(direction,-.23),direction)
  }
  const mark=()=>{
    const p=items.find(p=>p&&p.health<1)
    if(!p?.body.isValid())return
    goal.copy(p.body.translation())
    normal.subVectors(player.eye,goal).normalize()
  }
  mark()
  field.aimAt(goal)
  return ()=>{
    if(items.some(p=>!p?.body.isValid()))return 'The hotel would like all three items back.'
    mark()
    return Math.min(t.total,items.filter(p=>p?.health===1).length)
  }
}

function tram(field:Trials,t:Trial):TestStep {
  const {bay,player,hand,goal,normal}=field
  normal.copy(up)
  const cases=[-1,1].map(s=>bay.make('cube',new Vector3(goal.x+s*.55,58.13,goal.z),heading(0),s>0?0xffbe37:0xff6d21))
  hand.select(2)
  field.aimAt(v(cases[0].body.translation()))
  const deck=()=>bay.cast(player.position,down,1.8,player.body)?.collider.parent()
  let car:ReturnType<typeof deck>
  let high=0
  return ()=>{
    car??=deck()
    if(!car||cases.some(p=>!p.body.isValid()))return 'Keep both cases in the cable car.'
    const center=v(car.translation())
    goal.copy(center)
    goal.y+=1.29
    goal.z-=1.1
    if(player.position.distanceTo(center)>4)return 'Stay in the cabin with the luggage.'
    const pair=Array.from(bay.ties.values()).some(({spec})=>spec.type==='weld'&&
      cases.some(p=>p.spec.id===spec.a)&&cases.some(p=>p.spec.id===spec.b))
    if(!pair)return 0
    const held=hand.held&&cases.includes(hand.held)
    high=held&&cases.every(p=>{
      const {x,y,z}=p.body.translation()
      return y>goal.y&&Math.hypot(x-goal.x,z-goal.z)<t.radius
    })?high+STEP:0
    return high>.2?t.total:1
  }
}

export const alpineTests={ski,curling,repair,tram}
