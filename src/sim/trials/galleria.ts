import { Vector3 } from 'three'
import { down, heading, up, v, vec } from '../kit'
import type { Trial } from '../routes'
import type { Trials } from '../trials'
import type { TestStep } from './port'

function matinee(field:Trials,t:Trial):TestStep{
  const {bay,goal}=field
  const rows=[-19,-25,-31,-37]
  const lights=rows.map((z,i)=>{
    const eye=bay.make('photocell',new Vector3(-2.87,.252,z),heading(-Math.PI*.5),0xff8d1c,true)
    const keys=bay.make('piano',new Vector3(3.21,.69,z),heading(Math.PI*.5),[0xef5050,0x458edd,0x27ae83,0xf5c53e][i],true)
    const light=bay.make('beacon',new Vector3(3.21,1.59,z),heading(0),0xff9f29,true)
    const start=v(eye.body.translation())
    bay.connect(eye,keys,'wire',start,new Vector3(2.82,.22,z))
    bay.connect(eye,light,'wire',start,v(light.body.translation()))
    return eye
  })
  let score=0
  field.aimAt(goal)
  return ()=>{
    const eye=lights[score]
    if(!eye.body.isValid()||!bay.circuits.attached(eye))return 'The next piano is disconnected.'
    if(eye.powered&&field.player.position.distanceTo(goal)<t.radius){
      if(++score<rows.length)goal.z=rows[score]
    }
    return score
  }
}

function refectory(field:Trials):TestStep{
  const {bay,hand,goal}=field
  const desk=bay.make('desk',vec([-1.72,.393,-30]),heading(Math.PI),0x22666f,true)
  const timer=bay.make('timer',v(desk.body.translation()).setY(1.001),heading(Math.PI),0xff7615,true)
  const machine=bay.make('vending',goal,heading(Math.PI),0x1b8ea9,true)
  field.aimAt(v(timer.body.translation()))
  hand.select(9)
  let score=0,previous=bay.seq
  return ()=>{
    if(!timer.body.isValid()||!machine.body.isValid())return 'Keep the timer and the machine intact.'
    if(!bay.circuits.linked(timer,machine)){
      previous=bay.seq
      return 0
    }
    for(const p of bay.pieces.values())if(p.spec.item==='soda'&&p.spec.id>=previous&&v(p.body.translation()).distanceTo(goal)<1.25)score++
    previous=bay.seq
    return score
  }
}

function upstairs(field:Trials,t:Trial):TestStep{
  const {bay,hand,goal}=field
  const box=bay.make('carton',vec([-11.61,.39,23.75]),heading(0),0xf98116)
  field.aimAt(v(box.body.translation()))
  return ()=>{
    if(!box.body.isValid())return 'The parcel did not survive the trip.'
    const at=v(box.body.translation())
    if(hand.held===box||box.body.isFixed()||at.y<5.55)return 0
    if(at.distanceTo(goal)>=t.radius||v(box.body.linvel()).length()>=1.2)return 0
    // A parcel at the end of the Lift beam is nearly still on release.
    const floor=bay.cast(at,down,box.spec.size[1]*.5+.05,box.body)
    return floor?.collider.parent()?.isFixed()&&floor.normal.y>.9?1:0
  }
}

function flume(field:Trials,t:Trial):TestStep{
  const {bay,hand,goal,normal}=field
  const ball=bay.make('bowling',vec([87.88,5.45,-17.35]),heading(0),0xff8600,true)
  field.aimAt(v(ball.body.translation()))
  normal.set(0,0,-1)
  let passed=false
  return ()=>{
    if(!ball.body.isValid())return 'The ball is out of the pool.'
    const {x,y,z}=ball.body.translation()
    if(!ball.body.isFixed()&&hand.held!==ball&&z> -10&&z< -6&&Math.abs(x-86)<1.65&&y>1)passed=true
    if(passed&&field.crosses(ball,t.radius-.15)&&hand.held!==ball&&ball.body.linvel().z>0)return 1
    if(z>goal.z+3)return 'Let gravity take it around the curve.'
    return 0
  }
}

function demolition(field:Trials):TestStep{
  const {bay,hand,goal}=field
  field.normal.copy(down)
  hand.select(1)
  field.aimAt(goal)
  const height=(x:number)=>bay.cast(new Vector3(x,7,-15),down,8,undefined,c=>!!c.parent()?.isFixed())?.point.y??0
  return ()=>{
    if(height(3)<5.35)return 'The right side needs to stay up.'
    return height(-3)<2.1?1:0
  }
}

function clearance(field:Trials):TestStep{
  const {bay,hand,goal,normal}=field
  const windows=[...bay.pieces.values()].filter(p=>{
    const {x,y,z}=p.body.translation()
    return p.spec.material==='glass'&&Math.abs(x-22.06)<.15&&y<4&&Math.abs(z-8.5)<8
  })
  field.aimAt(goal)
  normal.set(-1,0,0)
  hand.select(1)
  return ()=>windows.filter(p=>!p.body.isValid()).length
}

function dive(field:Trials,t:Trial):TestStep{
  const {player,bay}=field
  player.pitch=-.031
  return ()=>{
    const hips=bay.pieces.get(player.tumble)
    if(hips&&field.crosses(hips,t.radius)&&hips.body.linvel().z<0)return 1
    if(player.position.z<t.target[2]-3)return 'Take a run-up. Dive just before the edge.'
    return 0
  }
}

function nightShift(field:Trials):TestStep{
  const {bay,hand,goal,normal}=field
  normal.copy(up)
  // Sink the housing into the loading dock so the crate can clear the lip.
  const pad=bay.make('pressurePad',goal.clone().setY(-.014),heading(0),0x25889c,true)
  const lamp=bay.make('beacon',goal.clone().add(new Vector3(0,.15,-1.66)),heading(0),0xff7c12,true)
  const box=bay.make('crate',vec([-50,.645,-32.48]),heading(0),0xf0941c)
  bay.connect(pad,lamp,'wire',v(pad.body.translation()).addScaledVector(up,.072),v(lamp.body.translation()))
  field.aimAt(v(box.body.translation()))
  let since=0
  return ()=>{
    if(![pad,box,lamp].every(p=>p.body.isValid()))return 'The equipment has to stay in one piece.'
    const pos=v(box.body.translation()).sub(goal)
    if(hand.held===box||box.body.isFixed()||!lamp.powered||Math.hypot(pos.x,pos.z)>.65||pos.y>1.08||pos.y<.46){
      since=0
      return 0
    }
    since||=bay.time
    return bay.time-since>.75?1:0
  }
}

export const galleriaTests={matinee,refectory,upstairs,flume,bridge:demolition,clearance,plunge:dive,nightShift}
