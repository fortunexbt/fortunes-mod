import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { construct } from '../src/sim/assembly.ts'
import { Timeline } from '../src/sim/record.ts'
import { neutral } from '../src/sim/types.ts'
import { vec } from '../src/sim/kit.ts'
import { validSave } from '../src/storage.ts'
import { freshBay } from './scene.ts'

async function lot(){
  const bay=await freshBay()
  bay.surface.box([120,2,160],[0,-1,0])
  const player=new Explorer(bay,[0,.92,12])
  const hand=new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const controls=neutral()
  bay.onStep=()=>{player.view(1);player.step(controls);hand.step()}
  const advance=(n:number)=>{
    for(let i=0;i<n;i++){
      bay.step()
      timeline.record()
    }
  }
  advance(15)
  return {bay,player,hand,timeline,advance,controls}
}

test('self dive carries sprint speed into 15 articulated rigid bodies, gets up and leaves the other person alone',async t=>{
  const {bay,player,hand,timeline,advance,controls}=await lot()
  t.after(()=>bay.dispose())
  const other=construct(bay,'auditor',vec([2,.916,20]))
  controls.forward=1
  controls.sprint=true
  advance(30)
  const at=player.position.clone()
  timeline.edit()
  assert.equal(player.dive('foreman',0xffda28),true)
  assert.equal(player.dive('foreman'),false)
  const id=player.tumble
  assert.ok(bay.pieces.get(id)?.spec.human?.job==='foreman')
  assert.equal(bay.pieces.get(id)?.spec.tint,0xffda28)
  assert.equal(bay.pieces.size,other.length+15)
  assert.equal(player.body.isEnabled(),false)
  assert.equal(bay.ties.size,28)
  advance(22)
  assert.ok(player.position.y>at.y+.6)
  assert.ok(player.position.z<at.z-4)
  assert.ok(!hand.hover&&!hand.interaction)
  controls.forward=0
  advance(128)
  const here=player.position.clone()
  controls.jump=true
  advance(5)
  assert.ok(player.velocity.y>0)
  player.recover()
  assert.equal(player.tumbling,false)
  assert.equal(player.body.isEnabled(),true)
  assert.ok(player.position.distanceTo(here)<3)
  assert.ok(other.every(p=>p.body.isValid()))
  assert.ok([...bay.pieces.values()].every(p=>p.spec.human?.actor!==id))
  assert.ok(validSave(timeline.save()))
  assert.ok(timeline.undo())
  assert.ok(at.distanceTo(player.position)<.001)
  assert.ok(!player.tumbling)
})

test('bailout transfers velocity, puts the car back on the road and survives save and rewind',async t=>{
  const {bay,player,timeline,advance,controls}=await lot()
  t.after(()=>bay.dispose())
  const [car]=construct(bay,'buggy',vec([0,.81,4]))
  player.enter(car)
  controls.forward=1
  advance(79)
  const v=car.body.linvel()
  assert.ok(v.z< -4)
  assert.ok(player.dive('auditor'))
  assert.equal(player.fleet.driver,0)
  const id=player.tumble
  const hips=bay.pieces.get(id)
  assert.ok(hips,`Bailout did not create ragdoll ${id}`)
  assert.ok(hips.body.linvel().z<v.z)
  assert.ok(hips.body.linvel().y>v.y+6)
  advance(29)
  const save=JSON.parse(JSON.stringify(timeline.save()))
  assert.ok(validSave(save))
  assert.ok(!validSave({...save,data:{...save.data,pilot:{...save.data.pilot,ride:car.spec.id}}}))
  assert.ok(!validSave({...save,data:{...save.data,pilot:{...save.data.pilot,tumble:car.spec.id}}}))
  player.recover()
  advance(8)
  assert.ok(timeline.begin())
  timeline.seek(.27)
  timeline.finish()
  assert.equal(player.tumble,id)
  assert.ok(bay.pieces.get(id)?.body.isValid())
  assert.equal(player.body.isEnabled(),false)
  assert.ok(timeline.begin())
  timeline.seek(.65)
  timeline.finish()
  assert.equal(player.tumble,0)
  assert.equal(player.fleet.driver,car.spec.id)
  timeline.reset(save.data)
  assert.equal(player.tumble,id)
  assert.equal(player.fleet.driver,0)
  assert.ok(bay.pieces.get(id)?.body.isValid())
  advance(2)
  player.teleport(vec([2,4,0]),0,0,true)
  assert.equal(player.tumble,0)
  assert.ok(!bay.pieces.has(id))
  assert.ok(player.flying)
  assert.ok(validSave(timeline.save()))
})

test('loss of the body automatically restores control and clears disconnected pieces',async t=>{
  const {bay,player,timeline,advance}=await lot()
  t.after(()=>bay.dispose())
  player.dive('foreman')
  const hips=bay.pieces.get(player.tumble)
  assert.ok(hips,'The dive must create a body before it can be removed')
  bay.remove(hips)
  advance(1)
  assert.ok(player.body.isEnabled())
  assert.equal(player.tumble,0)
  assert.equal(bay.pieces.size,0)
  assert.equal(bay.ties.size,0)
  assert.ok(validSave(timeline.save()))
})
