import { Vector3 } from 'three'
import { construct } from '../assembly'
import type { Bay } from '../bay'
import { heading, STEP, up, v, vec } from '../kit'
import type { Trial } from '../routes'
import type { Trials } from '../trials'
import type { Join, Piece } from '../types'
import type { TestStep } from './port'

function attached(bay:Bay,a:Piece,b:Piece,type:Join){
  for(const link of bay.ties.values()){
    const s=link.spec
    if(s.type===type&&(s.a===a.spec.id&&s.b===b.spec.id||s.a===b.spec.id&&s.b===a.spec.id))return link
  }
}

function loading(field:Trials,t:Trial):TestStep {
  const {bay,player,normal,goal}=field
  normal.copy(up)
  const truck=bay.make('forklift',vec(t.spot))
  const [pallet,...cartons]=construct(bay,'freight',new Vector3(goal.x,.415,t.spot[2]-4.13))
  player.enter(truck)
  let settled=0
  return ()=>{
    if(player.fleet.current?.p!==truck||!truck.fork||!truck.body.isValid())return 'Stay in the forklift.'
    if(!pallet.body.isValid()||cartons.some(p=>!p.body.isValid()))return 'Damaged shipment. Approach without boost.'
    const load=v(pallet.body.translation())
    if(cartons.some(p=>{
      const {x,y,z}=p.body.translation()
      return Math.hypot(load.x-x,load.z-z)>.94||y<load.y+.15
    }))return 'A carton slipped off. Coast before you lower the load.'
    if(!field.score)return truck.fork.height>.64&&load.y>.72?1:0
    const inside=Math.hypot(load.x-goal.x,load.z-goal.z)<t.radius
    if(field.score===1)return inside&&load.y>.48?2:1
    settled=inside&&load.y<.18&&truck.fork.height<.12&&v(pallet.body.linvel()).length()<.4?settled+STEP:0
    return settled>.28?t.total:2
  }
}

function fan(field:Trials,t:Trial):TestStep {
  const {bay,goal,normal,hand}=field
  normal.copy(up)
  const base=bay.make('cube',goal.clone().setY(.5),heading(0),0x246ca4,true)
  const plate=bay.make('plate',goal.clone().setY(1.11),heading(Math.PI/2),0xff8222)
  const fans=[-1,1].map(s=>{
    const mount=new Vector3(goal.x+1.12*s,1.21,goal.z)
    const motor=bay.make('thruster',mount.clone().setY(1.58),heading(0,s*Math.PI/2))
    bay.connect(plate,motor,'weld',mount,mount)
    return motor
  })
  hand.select(4)
  field.aimAt(goal.clone().setY(1.21))
  let spin=0
  return ()=>{
    if(!base.body.isValid()||!plate.body.isValid()||fans.some(p=>!p.body.isValid()||!attached(bay,p,plate,'weld')))
      return 'Keep both fans on the turntable.'
    const axle=attached(bay,base,plate,'axle')
    if(!axle){
      if(fans.some(p=>p.powered))return 'Fit the axle before starting the fans.'
      spin=0
      return 0
    }
    const axis=axle.spec.axes?.[axle.spec.a===base.spec.id?0:1]
    if(!axis||Math.abs(axis[1])<.9)return 'Start the axle on the flat top of the orange deck.'
    if(fans.every(p=>p.powered))spin+=plate.body.angvel().y*STEP
    return Math.min(t.total,1+Math.floor(Math.abs(spin)/(2*Math.PI)))
  }
}

function sled(field:Trials,t:Trial):TestStep {
  const {bay,goal,hand}=field
  const at=new Vector3(goal.x,.108,20)
  const deck=bay.make('plate',at,heading(0),0x307b96)
  const motors=[-1,1].map(s=>{
    const mount=new Vector3(at.x+s*.55,.2,at.z+1)
    const motor=bay.make('thruster',mount.clone().setY(.568),heading(0,-Math.PI/2),s<0?0xff8222:0xb8c3c6)
    if(s>0)bay.connect(deck,motor,'weld',mount,mount)
    return motor
  })
  hand.select(2)
  field.aimAt(v(motors[0].body.translation()))
  return ()=>{
    if(!deck.body.isValid()||motors.some(p=>!p.body.isValid()))return 'The sled needs both fans.'
    const built=motors.every(p=>attached(bay,p,deck,'weld'))
    if(!built&&motors.some(p=>p.powered))return 'Weld the loose fan to the blue deck first.'
    if(!built)return 0
    if(motors.every(p=>p.powered)&&field.crosses(deck,t.radius))return t.total
    if(deck.body.translation().z<goal.z-2)return 'The sled went wide. Weld before starting the fans.'
    return 1
  }
}

function salvage(field:Trials,t:Trial):TestStep {
  const {bay,hand,goal,normal}=field
  normal.copy(up)
  const load=bay.make('plate',goal.clone().setY(-8.62),heading(Math.PI/2),0xff7f24)
  const bags=[0,-1,1].map(s=>{
    const bag=bay.make('buoy',new Vector3(goal.x+s*1.72,-3.82,goal.z),heading(0),s===0?0xff7c1d:0x348bce)
    bag.powered=false
    if(s!==0){
      const start=new Vector3(goal.x+s*1.39,-8.52,goal.z)
      const end=new Vector3(goal.x+s*1.72,-4.47,goal.z)
      bay.connect(load,bag,'cable',start,end)
    }
    return bag
  })
  hand.select(3)
  field.aimAt(v(bags[0].body.translation()))
  return ()=>{
    if(!load.body.isValid()||bags.some(b=>!b.body.isValid()))return 'Three lift balloons required.'
    const linked=bags.slice(1).some(b=>attached(bay,bags[0],b,'cable'))
    if(!linked&&bags.some(b=>b.powered))return 'Tether the orange balloon before switching on the lift.'
    if(!linked)return 0
    if(bags.every(b=>b.powered)&&field.crosses(load,t.radius))return t.total
    if(load.body.translation().y>goal.y+1)return 'The deck drifted wide. Use a short tether.'
    return 1
  }
}

function landing(field:Trials,t:Trial):TestStep {
  const {bay,player,goal,normal}=field
  const buggy=bay.make('buggy',vec(t.spot))
  player.enter(buggy)
  return ()=>{
    const ride=player.fleet.current
    if(!ride||ride.p!==buggy||!buggy.body.isValid())return 'Stay in the buggy.'
    const {x,y,z}=buggy.body.translation()
    if(!field.score){
      if(z<goal.z-4)return 'Missed the gate. Use the center of the ramp.'
      if(ride.ground||!field.crosses(buggy,t.radius))return 0
      normal.copy(up)
      goal.set(0,.114,-191)
      return 1
    }
    if(z<goal.z-t.radius)return 'Too long. Ease off the boost.'
    if(ride.ground<2||y>2.5)return 1
    if(Math.hypot(x-goal.x,z-goal.z)>t.radius)return 'Landed outside the bullseye. Hold W and stay straight.'
    return t.total
  }
}

function solo(field:Trials,t:Trial):TestStep {
  const {bay,player,normal,goal}=field
  const plane=bay.make('avion',vec(t.spot),heading(0,.19))
  player.enter(plane)
  return ()=>{
    const ride=player.fleet.current
    if(!ride||ride.p!==plane||!plane.body.isValid())return 'Stay in the biplane until it stops.'
    const {x,z}=plane.body.translation()
    if(!field.score){
      if(z<goal.z-4)return 'Missed the hoop. Let the plane climb on its own.'
      if(ride.ground||!field.crosses(plane,t.radius))return 0
      normal.copy(up)
      goal.set(-24,.114,-176)
      return 1
    }
    if(z<goal.z-t.radius)return 'Too long. Start braking as you hear the chime.'
    return ride.ground>=2&&ride.speed<.7&&Math.hypot(x-goal.x,z-goal.z)<t.radius?t.total:1
  }
}

export const campoTests={loading,fan,sled,salvage,landing,solo}
