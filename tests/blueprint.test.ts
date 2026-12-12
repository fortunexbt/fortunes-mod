import { test } from 'node:test'
import assert from 'node:assert/strict'
import { construct } from '../src/sim/assembly.ts'
import { blueprint, type Blueprint, placeBlueprint, validBlueprint } from '../src/sim/blueprint.ts'
import { controlSeat } from '../src/sim/driver.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, quat, up, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { neutral } from '../src/sim/types.ts'
import { validSave } from '../src/storage.ts'
import { freshBay } from './scene.ts'

test('rotated and painted wheel assembly keeps working in a different world',async t=>{
  const bay=await freshBay()
  const b=await freshBay()
  t.after(()=>{bay.dispose();b.dispose()})
  const src=construct(bay,'boardroom',vec([13,5,-29]),heading(.81),0xf0af42)
  const plan=JSON.parse(JSON.stringify(blueprint(bay,src[0],.81)))
  assert.equal(plan.components.length,6)
  assert.equal(plan.links.length,5)
  assert.ok(validBlueprint(plan))
  b.surface.box([300,1,300],[0,-.5,0])
  const player=new Explorer(b,[20,1,-1]),hand=new Hand(b,player),timeline=new Timeline(b,player,hand)
  const c=neutral()
  b.onStep=()=>{player.view(1);player.step(c);hand.step()}
  const assembly=placeBlueprint(b,plan,vec([-16,1.05,27]),heading(Math.PI/2))
  const seat=assembly[1]
  assert.equal(seat.spec.item,'chair')
  assert.equal(seat.spec.tint,0xf0af42)
  assert.ok(controlSeat(b,seat))
  assert.equal(b.assembly(seat.spec.id).length,6)
  player.enter(seat)
  for(let i=0;i<42;i++)b.step()
  c.forward=1
  const p=v(seat.body.translation())
  for(let i=0;i<95;i++)b.step()
  assert.ok(p.x-seat.body.translation().x>3)
  assert.ok(Math.abs(p.z-seat.body.translation().z)<2)
  assert.ok(validSave(timeline.save()))
  assert.equal(player.fleet.current?.machine?.axles,4)
  assert.equal(bay.pieces.size,6)
})

test('machine file remaps world welds, cables, powered controls and separate actor ownership',async t=>{
  const b=await freshBay()
  t.after(()=>b.dispose())
  const group=construct(b,'auditor',vec([5,12,4]),heading(.23))
  const first=group[0]
  const at=v(first.body.translation())
  const bell=b.make('puck',at.clone().addScaledVector(up,1.76))
  b.chaos.cue(bell)
  b.connect(bell,first,'cable',v(bell.body.translation()),at)
  b.connect(undefined,first,'weld',at,at)
  const plan=blueprint(b,first,.73)
  assert.ok(validBlueprint(plan))
  assert.equal(plan.components.find(c=>c.spec.item==='puck')?.spec.cue,undefined)
  const n=b.seq
  const second=placeBlueprint(b,plan,vec([12,6,9]),heading(-.84))
  const p=v(second[0].body.translation()),q=quat(second[0].body.rotation())
  for(const item of second){
    if(item.spec.human)assert.equal(item.spec.human.actor,n)
    assert.equal(item.spec.cue,undefined)
  }
  assert.equal(second.length,group.length+1)
  for(let i=0;i<90;i++)b.step()
  assert.ok(p.distanceTo(second[0].body.translation())<.14)
  assert.ok(q.angleTo(quat(second[0].body.rotation()))<.13)
  assert.ok(bell.spec.cue)
  const player=new Explorer(b)
  assert.ok(validSave(new Timeline(b,player,new Hand(b,player)).save()))
})

test('captured designs do not accept unknown objects, malformed links or active countdowns',async t=>{
  const b=await freshBay()
  t.after(()=>b.dispose())
  const [part]=construct(b,'trolley',vec([1,1,-1]))
  const design=blueprint(b,part)
  const corrupt=(edit:(b:Blueprint)=>void)=>{
    const bad=JSON.parse(JSON.stringify(design)) as Blueprint
    edit(bad)
    assert.equal(validBlueprint(bad),false)
  }
  assert.ok(validBlueprint(design))
  corrupt(d=>d.components[0].spec.item='trolley')
  corrupt(d=>d.components[0].spec.item='bogus' as never)
  corrupt(d=>d.components[0].at[0]=NaN)
  corrupt(d=>d.components[1].rotation.fill(0))
  corrupt(d=>d.components[0].spec.cue=1)
  corrupt(d=>d.links[0].b=66883)
  corrupt(d=>d.links[0].id=d.components[0].spec.id)
  corrupt(d=>d.links.splice(1))
  corrupt(d=>d.components[0].spec.size[0]=430)
  corrupt(d=>d.size[0]=0)
  corrupt(d=>d.name='a'.repeat(49))
  assert.equal(validBlueprint(null),false)
})

test('copy and re-place each connected starter, then rewind the placement',async t=>{
  const b=await freshBay()
  t.after(()=>b.dispose())
  const player=new Explorer(b),h=new Hand(b,player),line=new Timeline(b,player,h)
  for(const id of ['boardroom','dispatch','couchsurf','airchair','commode','trolley','drone','swing','cradle','suspension','carousel','pip','foreman','forklift','wagon'] as const){
    const members=construct(b,id,vec([-21,32,1]))
    const plan=blueprint(b,members[0])
    assert.equal(plan.components.length,members.length,id)
    assert.ok(validBlueprint(plan),id)
    const n=b.pieces.size
    h.placing(id,undefined,plan)
    h.place(false)
    assert.equal(b.pieces.size,n+members.length)
    assert.ok(validSave(line.save()),id)
    assert.ok(line.undo())
    assert.equal(b.pieces.size,n)
    h.repeat()
    assert.equal(h.stamp?.design,plan)
    h.cancel()
    for(const p of members)b.remove(p)
  }
})
