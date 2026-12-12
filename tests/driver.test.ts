import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { construct } from '../src/sim/assembly.ts'
import { controlSeat } from '../src/sim/driver.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { forward, heading, right, up, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { Trials } from '../src/sim/trials.ts'
import { type Controls, neutral, type Piece } from '../src/sim/types.ts'
import { validSave } from '../src/storage.ts'
import { freshBay, verifySnapshot } from './scene.ts'

async function yard(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([320,1,320],[0,-.5,0])
  const player=new Explorer(bay,[4,.92,3.8])
  const hand=new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const controls=neutral()
  bay.onStep=()=>{player.view(1);player.step(controls);hand.step()}
  const step=(frames:number,input:Partial<Controls>={})=>{
    Object.assign(controls,neutral(),input)
    for(let i=0;i<frames;i++){
      bay.step()
      player.view(1)
      timeline.record()
    }
  }
  const aim=(p:Piece,dy=0)=>{
    const target=v(p.body.translation()).addScaledVector(up,dy).sub(player.eye)
    player.yaw=Math.atan2(-target.x,-target.z)
    player.pitch=Math.atan2(target.y,Math.hypot(target.x,target.z))
    player.view(1)
    hand.target()
    assert.equal(hand.hover?.piece?.spec.id,p.spec.id,`Target ${p.spec.item}`)
  }
  const enter=(p:Piece,dy=0)=>{
    aim(p,dy)
    assert.equal(hand.interaction,p)
    hand.interact()
    const ride=player.fleet.current
    assert.ok(ride?.machine)
    assert.equal(ride.p,p)
    assert.ok(!player.body.isEnabled())
    return ride
  }
  const weld=(a:Piece,b:Piece)=>{
    const center=v(a.body.translation()).lerp(b.body.translation(),.5)
    bay.connect(a,b,'weld',center,center)
  }
  return {bay,player,hand,timeline,step,aim,enter,weld}
}

test('Loose furniture keeps its original interaction and the ground cannot complete a machine',async t=>{
  const {bay,hand,player,step,aim,timeline}=await yard(t)
  const chair=bay.make('chair',vec([0,.57,0]))
  const jet=bay.make('thruster',vec([-3,.51,0]))
  step(15)
  aim(chair)
  assert.ok(!controlSeat(bay,chair))
  hand.interact()
  step(3)
  assert.equal(player.fleet.driver,0)
  assert.ok(Math.abs(chair.body.angvel().y)>5)
  for(const p of [chair,jet]){
    const center=v(p.body.translation())
    bay.connect(p,undefined,'weld',center,center)
  }
  assert.ok(!controlSeat(bay,chair))
  const unpowered=timeline.save()
  unpowered.data.pilot.ride=chair.spec.id
  assert.ok(!validSave(unpowered))
})

test('Weld a fan onto a chair, enter with E, drive, steer, reverse and dismount',async t=>{
  const {bay,player,hand,step,aim,enter}=await yard(t)
  const chair=bay.make('chair',vec([0,.57,0]))
  const fan=bay.make('thruster',vec([0,.37,.98]),heading(0,-Math.PI/2))
  step(32)
  hand.select(2)
  aim(chair,.16)
  hand.primary()
  aim(fan)
  hand.primary()
  step(12)
  assert.ok(controlSeat(bay,chair))
  const ride=enter(chair,.16)
  assert.equal(ride.machine?.thrusters,1)
  assert.equal(ride.machine?.lift,false)
  step(120,{forward:1})
  assert.ok(ride.speed>12&&chair.body.translation().z< -14)
  assert.ok(Math.abs(chair.body.translation().x)<1)
  assert.ok(fan.powered&&fan.controlled)
  step(64,{side:1,forward:1,sprint:true})
  assert.ok(ride.boosting&&ride.yaw< -.33&&chair.body.linvel().x>3)
  step(120,{brake:true})
  assert.ok(ride.speed<.5)
  step(75,{forward:-1})
  const ahead=forward.clone().applyQuaternion(chair.body.rotation())
  assert.ok(ride.reverse&&ahead.dot(chair.body.linvel())< -4)
  hand.interact()
  assert.equal(player.fleet.driver,0)
  assert.ok(player.body.isEnabled()&&!fan.controlled&&!fan.powered)
  assert.ok(player.position.distanceTo(chair.body.translation())<3)
})

test('The four-wheel trolley rolls on motor axles regardless of link order and wheel side',async t=>{
  const {bay,player,hand,step,enter,weld,timeline}=await yard(t)
  const plate=bay.make('plate',vec([0,.67,0]))
  const cart=bay.make('cart',vec([0,1.32,0]))
  weld(plate,cart)
  const tires=[]
  for(const x of [-1.22,1.22])for(const z of [-1.12,1.12]){
    const pivot=vec([x,.48,z])
    const tire=bay.make('tire',pivot)
    const axis=right.clone().multiplyScalar(Math.sign(x))
    if(z>0)bay.connect(plate,tire,'axle',pivot,pivot,axis)
    else bay.connect(tire,plate,'axle',pivot,pivot,axis)
    tires.push(tire)
  }
  step(32)
  const ride=enter(cart,.13)
  assert.equal(ride.machine?.axles,4)
  assert.equal(ride.machine?.thrusters,0)
  step(120,{forward:1})
  assert.ok(ride.speed>8&&ride.ground>=3)
  assert.ok(Math.abs(cart.body.translation().x)<.66&&cart.body.translation().z< -10)
  assert.ok(tires.every(w=>w.body.angvel().x< -12))
  step(62,{forward:1,side:-1})
  assert.ok(ride.yaw>.4&&cart.body.linvel().x< -2)
  step(112,{brake:true})
  assert.ok(ride.speed<.45)
  const save=JSON.parse(JSON.stringify(timeline.save('campo')))
  assert.ok(validSave(save))
  hand.interact()
  timeline.reset(save.data)
  assert.equal(player.fleet.current?.machine?.axles,4)
  step(90,{forward:-1})
  assert.ok(player.fleet.current?.reverse&&player.velocity.length()>6)
})

test('A balloon rig carries a seat, hovers without input and responds to directional controls',async t=>{
  const {bay,step,enter,weld,hand}=await yard(t)
  const [deck,...bags]=construct(bay,'rig',vec([0,2.49,0]))
  const seat=bay.make('chair',vec([0,.8,0]))
  weld(deck,seat)
  step(2)
  const ride=enter(seat,.08)
  assert.equal(ride.machine?.balloons,4)
  assert.ok(ride.machine?.lift)
  step(140,{jump:true})
  assert.ok(seat.body.translation().y>7)
  step(94)
  const altitude=seat.body.translation().y
  assert.ok(Math.abs(seat.body.linvel().y)<.22)
  step(113,{forward:1})
  assert.ok(seat.body.translation().z< -3)
  step(60,{forward:1,side:1})
  assert.ok(ride.yaw< -.45&&seat.body.linvel().x>1)
  assert.ok(Math.abs(seat.body.translation().y-altitude)<1)
  step(104,{down:true})
  assert.ok(altitude-seat.body.translation().y>4)
  assert.ok(up.clone().applyQuaternion(seat.body.rotation()).y>.8)
  hand.interact()
  assert.ok(bags.every(p=>!p.controlled&&!p.powered))
})

test('A single upright fan lifts a toilet and survives saves, test runs and rewind',async t=>{
  const {bay,player,hand,step,enter,weld,timeline}=await yard(t)
  const fresh=timeline.snapshot()
  const seat=bay.make('toilet',vec([0,.44,0]))
  const fan=bay.make('thruster',vec([0,.52,.9]))
  weld(seat,fan)
  step(12)
  const ride=enter(seat)
  assert.ok(ride.machine?.lift)
  step(124,{jump:true,forward:1})
  const altitude=seat.body.translation().y
  assert.ok(altitude>6)
  const saved=JSON.parse(JSON.stringify(timeline.save('district')))
  assert.ok(validSave(saved))
  const noMotor=structuredClone(saved)
  noMotor.data.world.ties=[]
  assert.ok(!validSave(noMotor))
  const wrongSeat=structuredClone(saved)
  wrongSeat.data.pilot.ride=fan.spec.id
  assert.ok(!validSave(wrongSeat))

  const prior=timeline.snapshot()
  const run=new Trials(bay,player,hand,timeline,fresh)
  run.start(0)
  step(4)
  run.leave()
  verifySnapshot(prior,timeline.snapshot())
  assert.ok(player.fleet.current?.machine?.lift)
  step(45,{jump:true})
  const returned=bay.pieces.get(seat.spec.id)
  assert.ok(returned&&returned.body.translation().y>altitude+2)
  assert.ok(timeline.begin())
  timeline.seek(.55)
  timeline.finish()
  assert.ok(player.fleet.current?.machine?.lift)
  assert.ok(returned.body.translation().y<altitude+2)
  timeline.reset(saved.data)
  assert.ok(player.fleet.current?.machine?.lift)
  assert.ok(bay.pieces.get(fan.spec.id)?.controlled)
  // Restoring an ascent preserves its momentum. It takes half a second
  // with the fan idle before the machine reverses direction.
  step(30,{down:true})
  assert.ok(player.position.y>altitude+1)
  step(90,{down:true})
  assert.ok(player.position.y<altitude-3&&player.velocity.y< -4)
})

test('The sofa steers against ground friction and losing the last drive link returns control on foot',async t=>{
  const {bay,player,step,enter,weld}=await yard(t)
  const deck=bay.make('plate',vec([0,.104,0]))
  const sofa=bay.make('sofa',vec([0,.732,-.21]))
  weld(deck,sofa)
  const fans=[-1,1].map(s=>{
    const fan=bay.make('thruster',vec([s*.57,.571,1.08]),heading(0,-Math.PI/2))
    weld(deck,fan)
    return fan
  })
  step(28)
  const ride=enter(sofa)
  assert.equal(ride.machine?.thrusters,2)
  step(120,{forward:1})
  step(65,{forward:1,side:1})
  assert.ok(ride.speed>10&&ride.yaw< -.25)
  assert.ok(up.clone().applyQuaternion(sofa.body.rotation()).y>.92)
  bay.detach(fans[0].spec.id)
  step(3,{forward:1})
  assert.equal(ride.machine?.thrusters,1)
  assert.ok(!fans[0].controlled&&!fans[0].powered&&fans[1].controlled)
  bay.detach(fans[1].spec.id)
  step(2)
  assert.ok(!player.fleet.current&&player.body.isEnabled())
  assert.equal(player.fleet.driver,0)
  assert.ok(player.position.distanceTo(sofa.body.translation())<4)
})

test('Righting transforms every connected part and refuses a fixed anchor',async t=>{
  const {bay,player,hand,step,weld,enter}=await yard(t)
  const seat=bay.make('chair',vec([0,1.1,0]),heading(0,0,Math.PI))
  const fan=bay.make('thruster',vec([0,1,.95]),heading(0,-Math.PI/2,Math.PI))
  weld(seat,fan)
  step(2)
  enter(seat)
  const spacing=v(fan.body.translation()).distanceTo(seat.body.translation())
  hand.flip()
  assert.ok(up.clone().applyQuaternion(seat.body.rotation()).y>.99)
  assert.ok(Math.abs(v(fan.body.translation()).distanceTo(seat.body.translation())-spacing)<.001)
  assert.equal(bay.ties.size,1)
  bay.pin(fan,true)
  const before=v(seat.body.translation())
  assert.equal(player.fleet.rightMachine(),false)
  assert.ok(before.distanceTo(seat.body.translation())<.001)
})
