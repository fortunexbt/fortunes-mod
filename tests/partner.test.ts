import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { freshBay } from './scene.ts'
import { construct } from '../src/sim/assembly.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { neutral } from '../src/sim/types.ts'
import { validSave } from '../src/storage.ts'

async function split(t:TestContext){
  const b=await freshBay()
  t.after(()=>b.dispose())
  b.surface.box([320,2,320],[0,-1,0])
  const player=new Explorer(b,[0,.92,25])
  const hand=new Hand(b,player)
  const timeline=new Timeline(b,player,hand)
  const c=neutral()
  b.onStep=()=>{
    player.view(1)
    player.step(c)
    hand.step()
    timeline.guest?.step()
  }
  const run=(n:number)=>{
    for(let i=0;i<n;i++){b.step();timeline.record()}
  }
  run(40)
  const solo=timeline.snapshot()
  timeline.split(true)
  run(4)
  const guest=timeline.guest
  assert.ok(guest,'Split screen did not create a second pilot')
  return {b,player,hand,guest,timeline,c,run,solo}
}

test('two pilots walk separately, share the world, and can launch each other in ragdoll mode',async t=>{
  const {b,player,hand,guest,timeline,run}=await split(t)
  const origin=player.position.clone()
  guest.controls.forward=1
  run(26)
  assert.ok(player.position.distanceTo(origin)<.02)
  assert.ok(guest.player.position.z<24)
  guest.controls.forward=0
  guest.player.dive('auditor')
  run(62)
  const hips=b.pieces.get(guest.player.tumble)
  assert.ok(hips,`Guest ragdoll ${guest.player.tumble} is missing before pickup`)
  const delta=v(hips.body.translation()).sub(player.eye)
  player.yaw=Math.atan2(-delta.x,-delta.z)
  player.pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))
  player.view(1)
  hand.primary()
  assert.equal(hand.held?.spec.human?.actor,guest.player.tumble)
  hand.launch()
  const at=v(hips.body.translation())
  run(14)
  assert.ok(guest.player.position.distanceTo(at)>4)
  const saved=timeline.save()
  assert.ok(validSave(saved))
  const other=JSON.parse(JSON.stringify(saved))
  other.data.pilot.tumble=guest.player.tumble
  assert.ok(!validSave(other))
  timeline.split(false)
  assert.equal(b.chaos.guest,undefined)
  assert.ok(!guest.player.body.isEnabled())
  assert.ok(!b.pieces.has(hips.spec.id))
  assert.ok(!timeline.guest)
  assert.ok(validSave(timeline.save()))
})

test('one car cannot be claimed twice and both drivers survive undo and a save round trip',async t=>{
  const {b,player,guest,timeline,c,run}=await split(t)
  const [a]=construct(b,'buggy',vec([-8,.861,8]))
  const [z]=construct(b,'wagon',vec([8,.821,8]))
  run(30)
  player.enter(a)
  guest.player.enter(a)
  assert.equal(guest.player.fleet.driver,0)
  guest.player.enter(z)
  assert.equal(guest.player.fleet.driver,z.spec.id)
  c.forward=guest.controls.forward=1
  run(79)
  assert.ok(a.body.linvel().z< -4)
  assert.ok(z.body.linvel().z< -4)
  const saved=JSON.parse(JSON.stringify(timeline.save('bay')))
  assert.ok(validSave(saved))
  const invalid=structuredClone(saved)
  assert.ok(invalid.data.guest)
  invalid.data.guest.ride=a.spec.id
  assert.ok(!validSave(invalid))
  timeline.edit()
  player.exit()
  guest.player.exit()
  run(8)
  assert.ok(timeline.undo())
  assert.equal(player.fleet.driver,a.spec.id)
  assert.equal(guest.player.fleet.driver,z.spec.id)
  player.exit()
  guest.player.exit()
  player.enter(z)
  guest.player.enter(a)
  run(4)
  assert.equal(player.fleet.driver,z.spec.id)
  assert.equal(guest.player.fleet.driver,a.spec.id)
  timeline.reset(saved.data)
  assert.equal(player.fleet.driver,a.spec.id)
  assert.equal(guest.player.fleet.driver,z.spec.id)
  assert.ok(!guest.player.body.isEnabled())
  assert.equal(player.fleet.rides.size,2)
  assert.ok(validSave(timeline.save()))
})

test('a guest in a custom machine can rewind, visit a solo trial and come back to the same seat',async t=>{
  const {b,guest,timeline,run,solo}=await split(t)
  const machine=construct(b,'boardroom',vec([6,1,1]))
  const seat=machine[1]
  run(18)
  guest.player.enter(seat)
  guest.controls.forward=1
  run(88)
  assert.ok(guest.player.fleet.current?.machine)
  const draft=timeline.snapshot()
  const park=timeline.suspend()
  timeline.reset(solo)
  assert.ok(!timeline.guest)
  assert.ok(!guest.player.body.isEnabled())
  assert.ok(!b.pieces.has(seat.spec.id))
  run(30)
  park()
  assert.equal(guest.player.fleet.driver,seat.spec.id)
  assert.deepEqual(timeline.snapshot().guest,draft.guest)
  assert.ok(guest.player.fleet.current?.machine)
  guest.player.dive('foreman')
  run(30)
  assert.ok(timeline.begin())
  timeline.seek(.72)
  timeline.finish()
  assert.equal(guest.player.tumble,0)
  assert.equal(guest.player.fleet.driver,seat.spec.id)
  assert.ok(validSave(timeline.save()))
  timeline.reset(solo)
  assert.ok(guest.player.body.isEnabled())
  assert.equal(guest.player.fleet.driver,0)
  assert.ok(!guest.player.tumbling)
})

test('rewinding past placement clears stale targets for both players',async t=>{
  const {b,hand,guest,timeline,run,player}=await split(t)
  for(const pilot of [player,guest.player]){
    const target=pilot.eye.clone().addScaledVector(pilot.direction,4)
    construct(b,'crate',target)
  }
  run(8)
  const a=hand.hover?.piece,z=guest.hand.hover?.piece
  assert.ok(a&&z&&a!==z)
  assert.ok(timeline.begin())
  timeline.seek(1)
  assert.equal(hand.hover,undefined)
  assert.equal(guest.hand.hover,undefined)
  assert.equal(b.pieces.size,0)
  timeline.finish()
  run(1)
  assert.ok(validSave(timeline.save()))
})

test('helping a teammate up restores their controls without leaving an extra actor behind',async t=>{
  const {b,player,hand,guest,timeline,run}=await split(t)
  const count=b.pieces.size
  guest.player.dive('auditor')
  run(35)
  const id=guest.player.tumble
  const hips=b.pieces.get(id)
  assert.ok(hips)
  const look=v(hips.body.translation()).sub(player.eye)
  player.yaw=Math.atan2(-look.x,-look.z)
  player.pitch=Math.atan2(look.y,Math.hypot(look.x,look.z))
  player.view(1)
  hand.target()
  assert.ok(hand.interaction)
  assert.equal(hand.personAction(hand.interaction),'Help up')
  hand.interact()
  assert.equal(guest.player.tumble,0)
  assert.ok(guest.player.body.isEnabled())
  assert.equal(b.pieces.size,count)
  assert.ok(validSave(timeline.save()))
  assert.ok(timeline.undo())
  assert.equal(guest.player.tumble,id)
  assert.ok(validSave(timeline.save()))
  run(1)
  hand.target()
  assert.equal(hand.hover?.piece?.spec.human?.actor,id)
  hand.repair()
  assert.equal(guest.player.tumble,0)
  assert.equal(b.pieces.size,count)
  assert.ok(validSave(timeline.save()))
})
