import { Vector3 } from 'three'
import { toLocal } from '../bay'
import { heading, STEP, up, v, vec } from '../kit'
import type { Trial } from '../routes'
import type { Trials } from '../trials'
import type { TestStep } from './port'

function penalty(field:Trials,t:Trial):TestStep {
  const {bay,goal,hand}=field
  const balls=[0,-1.34,1.34].map((x,i)=>bay.make('ball',
    new Vector3(goal.x+x,.625,13),heading(0),[0xff7029,0x039fbd,0xffcf37][i]))
  field.aimAt(v(balls[0].body.translation()))
  return ()=>{
    for(let i=balls.length-1;i>=0;i--){
      const ball=balls[i]
      if(!ball.body.isValid())return 'Three balls required. The referee has counted.'
      const {x,y,z}=ball.body.translation()
      // The posts form a rectangle. A low shot counts anywhere inside it.
      if(ball!==hand.held&&ball.previous.z>goal.z&&z<=goal.z&&Math.abs(x-goal.x)<3.1&&y<1.87&&y>0)
        balls.splice(i,1)
    }
    return t.total-balls.length
  }
}

function checkout(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal,hand}=field
  normal.copy(up)
  const cart=bay.make('cart',goal.clone().setY(.544),heading(Math.PI/2),0x579592,true)
  const melons=[-1,1].map(s=>{
    const stand=new Vector3(goal.x+s*1.35,.5,goal.z+.2)
    bay.make('cube',stand,heading(0),0x6d9897,true)
    return bay.make('melon',stand.clone().setY(1.19))
  })
  field.aimAt(v(melons[0].body.translation()))
  let settled=0
  return ()=>{
    if(!cart.body.isValid())return 'The trolley is required at checkout.'
    let count=0
    for(const melon of melons){
      if(!melon.body.isValid())return 'Bruised produce. Lower the melons before releasing.'
      const pos=toLocal(cart,v(melon.body.translation()))
      if(melon!==hand.held&&Math.abs(pos.x)<.31&&Math.abs(pos.z)<.55&&pos.y>-.2&&pos.y<.56&&v(melon.body.linvel()).length()<1)count++
    }
    settled=count===t.total?settled+STEP:0
    return settled>.28?count:Math.min(count,t.total-1)
  }
}

function dive(field:Trials,t:Trial):TestStep {
  const {player,goal,normal}=field
  normal.copy(up)
  field.aimAt(goal)
  let jumped=false
  return ()=>{
    if(player.flying||player.fleet.driver||player.grapple)return 'One diver, no accessories.'
    const {x,y,z}=player.position
    if(y>t.spot[1]+.45)jumped=true
    if(!player.grounded||y>t.spot[1]-1)return 0
    if(!jumped)return 'That was a step. Press Space before the edge.'
    return y< -1.2&&Math.hypot(x-goal.x,z-goal.z)<t.radius?1:'Outside the ring. Walk before you jump.'
  }
}

function annex(field:Trials,t:Trial):TestStep {
  const {bay,player,goal,normal,hand}=field
  const front=Array.from(bay.pieces.values()).filter(p=>{
    const {x,y,z}=p.body.translation()
    return p.spec.group==='Extension · frame'&&Math.abs(x-goal.x)<4.2&&y<2.6&&Math.abs(z+100)<.3
  })
  const bricks=front.filter(p=>p.spec.material==='brick')
  const columns=front.filter(p=>p.spec.material==='concrete')
  hand.select(1)
  field.aimAt(goal)
  return ()=>{
    if(columns.some(p=>!p.body.isValid()||!p.body.isFixed()))return 'The columns are load-bearing. Tap Pulse in the center.'
    if(player.flying||player.fleet.driver||player.grapple)return 'The inspection must be done on foot.'
    if(!field.score){
      if(bricks.filter(p=>!p.body.isValid()||!p.body.isFixed()).length<3)return 0
      normal.copy(up)
      goal.set(-78,.114,-104.5)
      return 1
    }
    const {x,y,z}=player.position
    return player.grounded&&y<2&&Math.hypot(x-goal.x,z-goal.z)<t.radius?t.total:1
  }
}

function viaduct(field:Trials,t:Trial):TestStep {
  const {bay,player,goal,normal}=field
  const wagon=bay.make('wagon',vec(t.spot))
  player.enter(wagon)
  let stopped=0
  return ()=>{
    const ride=player.fleet.current
    if(!ride||ride.p!==wagon||!wagon.body.isValid())return 'Stay in the wagon.'
    const {x,y,z}=wagon.body.translation()
    if(!field.score){
      if(!ride.ground&&field.crosses(wagon,t.radius)){
        normal.copy(up)
        goal.set(0,.114,-154)
        return 1
      }
      if(z< -80||z< -64&&y<1.5)return 'Missed the gap. Hold Shift on the approach.'
      return 0
    }
    if(y<1.4&&z> -87)return 'Short landing. Hold Shift up the ramp.'
    stopped=Math.hypot(x-goal.x,z-goal.z)<t.radius&&ride.ground>=2&&ride.speed<.9?stopped+STEP:0
    return stopped>.35?t.total:1
  }
}

export const districtTests={penalty,checkout,dive,annex,viaduct}
