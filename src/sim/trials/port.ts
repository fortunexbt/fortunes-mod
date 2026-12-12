import { Vector3 } from 'three'
import { construct } from '../assembly'
import { heading, STEP, up, v, vec } from '../kit'
import type { Trial } from '../routes'
import type { Trials } from '../trials'

// Each setup owns its props and progress until the next trial or retry.
// A step returns either the score or the reason the run ended early.
export type TestStep=()=>number|string

function forms(field:Trials,t:Trial):TestStep {
  const {bay,goal}=field
  const lanes=[goal.x,goal.x-3.6,goal.x+3.6]
  const printers=lanes.map((x,i)=>{
    const at=new Vector3(x-.106,.392,-2.4)
    bay.make('desk',at,heading(Math.PI),0x6a868a,true)
    return bay.make('printer',at.clone().setY(1.37),heading(Math.PI),[0xff821f,0x77c5bf,0xffcf56][i])
  })
  field.aimAt(v(printers[0].body.translation()))
  const filed=new Set<number>()
  return ()=>{
    if(!printers[filed.size].body.isValid())return 'The copier is out of service.'
    for(const p of bay.pieces.values()){
      if(p.spec.item!=='form'||filed.has(p.spec.id)||p===field.hand.held)continue
      if(p.body.linvel().z>0&&field.crosses(p,t.radius)){
        filed.add(p.spec.id)
        if(filed.size<t.total)goal.x=lanes[filed.size]
        break
      }
    }
    return filed.size
  }
}

function bounce(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal,hand}=field
  normal.copy(up)
  const pad=construct(bay,'spring',goal.clone().setY(.183))[0]
  // The tray takes the spring impulse as one rigid surface. Only the suit
  // is strapped down, leaving Pip's head, gloves and boots free to swing.
  const tray=bay.make('plate',new Vector3(-3.7,.11,goal.z),heading(0),0xff741a,false,{mass:172})
  const pip=construct(bay,'pip',new Vector3(-3.7,.45,goal.z),heading(Math.PI/2,Math.PI/2))
  const suit=pip[0]
  const belt=v(suit.body.translation()).setY(.21)
  const buckle=bay.connect(tray,suit,'weld',belt,belt)
  field.aimAt(new Vector3(-3.7,.17,goal.z+1.36))
  return ()=>{
    if(!pad.body.isValid())return 'The launch pad is missing.'
    if(!tray.body.isValid()||!buckle||!bay.ties.has(buckle.id))return 'Keep Pip strapped to his tray.'
    if(pip.some(p=>!p.body.isValid()))return 'Pip needs all six pieces.'
    if(suit.body.translation().y< -2)return 'Pip is on shore leave.'
    if(hand.held===tray||hand.held&&pip.includes(hand.held))return 0
    const bounced=tray.lastBounce>=tray.spec.born&&bay.time-tray.lastBounce<2
    return bounced&&suit.body.linvel().y>0&&field.crosses(suit,t.radius)?1:0
  }
}

function ducks(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal}=field
  normal.copy(up)
  const flock=Array.from({length:14},(_,i)=>{
    const angle=(i/13-.5)*Math.PI*1.41
    const radius=i%2?7.8:9.6
    const at=new Vector3(goal.x+Math.sin(angle)*radius,.642,goal.z-Math.cos(angle)*radius)
    return bay.make('duck',at,heading(Math.PI-angle))
  })
  const orb=bay.make('flux',new Vector3(-4.5,.52,-10.3))
  field.aimAt(v(orb.body.translation()))
  const inside=new Set<number>()
  let start:number|undefined
  return ()=>{
    if(orb.body.isValid())return 0
    start??=bay.chaos.events.find(e=>e.kind==='implosion'&&e.id>orb.spec.id)?.start
    if(start===undefined)return 'The orb disappeared before the countdown.'
    for(const duck of flock){
      if(!duck.body.isValid())continue
      const {x,z}=duck.body.translation()
      if(Math.hypot(x-goal.x,z-goal.z)<t.radius)inside.add(duck.spec.id)
    }
    if(inside.size<t.total&&bay.time-start>2.6)return 'The flock scattered. Move the orb closer to the center.'
    return Math.min(t.total,inside.size)
  }
}

function parking(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal,player}=field
  normal.copy(up)
  const wagon=bay.make('wagon',vec(t.spot))
  const stops=[goal.z,-121]
  for(const z of stops)for(const side of [-1,1]){
    bay.make('cone',new Vector3(side*4.75,.47,z))
  }
  player.enter(wagon)
  let stopped=0
  return ()=>{
    const ride=player.fleet.current
    if(!ride||ride.p!==wagon||!wagon.body.isValid())return 'Stay in the shuttle to finish the route.'
    const {x,y,z}=wagon.body.translation()
    if(y< -1.5)return 'The shuttle is not a ferry.'
    const inZone=Math.hypot(x-goal.x,z-goal.z)<t.radius
    stopped=inZone&&ride.speed<.72&&ride.ground>=2?stopped+STEP:0
    if(stopped<.42)return field.score
    stopped=0
    if(field.score+1<t.total)goal.z=stops[field.score+1]
    return field.score+1
  }
}

function ballast(field:Trials,t:Trial):TestStep {
  const {bay,hand,goal,normal}=field
  normal.copy(up)
  const rig=construct(bay,'rig',goal.clone().setY(2.49))
  const deck=rig[0]
  const cables=Array.from(bay.ties.values()).filter(link=>link.spec.a===deck.spec.id&&link.spec.type==='cable')
  const weights=[-1,1].map(side=>{
    const at=new Vector3(goal.x+side*.54,.745,goal.z+.32)
    const block=bay.make('cube',at,heading(0),0xff6419,false,{mass:52})
    const mount=at.clone().setY(.235)
    bay.connect(deck,block,'weld',mount,mount)
    return block
  })
  hand.select(6)
  field.aimAt(v(weights[0].body.translation()))
  return ()=>{
    if(rig.some(p=>!p.body.isValid())||cables.some(c=>!c.joint?.isValid()))return 'Keep all four balloons attached.'
    const cleared=weights.filter(p=>!p.body.isValid()).length
    if(cleared===2&&field.crosses(deck,t.radius))return t.total
    if(deck.body.translation().y>goal.y+4)return 'The platform drifted wide. Remove both weights quickly.'
    return cleared
  }
}

function tour(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal}=field
  normal.copy(up)
  const group=[
    construct(bay,'auditor',new Vector3(-14.6,.946,-2.1),heading(Math.PI/2)),
    construct(bay,'foreman',new Vector3(goal.x,.946,3.3),heading(-Math.PI/2)),
  ]
  field.aimAt(v(group[0][1].body.translation()))
  return ()=>{
    let arrived=0,following=0
    for(const [hips,chest] of group){
      if(!hips.body.isValid()||!chest.body.isValid())return 'A visitor has left the tour.'
      const {x,y,z}=hips.body.translation()
      if(y< -1.7)return 'Keep the group on the bridge.'
      if(chest.powered)following++
      if(hips.powered&&chest.powered&&Math.hypot(x+47,z)<t.radius)arrived++
    }
    goal.x=following===2?-47:t.target[0]
    return arrived===2?t.total:following
  }
}

export const portTests={forms,bounce,ducks,parking,ballast,tour}
