import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Bay } from '../src/sim/bay.ts'
import { blueprint, placeBlueprint } from '../src/sim/blueprint.ts'
import { construct, copyAssembly } from '../src/sim/assembly.ts'
import { vec, v, heading, down, up } from '../src/sim/kit.ts'

before(async()=>{ await R.init() })
function deck(){
  const b=new Bay()
  b.surface.box([130,2,130],[0,-1,0])
  b.actors.audience.set(0,1.67,-12)
  b.step()
  const people=construct(b,'auditor',vec([0,.946,0]),heading(0))
  const run=(n:number)=>{for(let i=0;i<n;i++)b.step()}
  return {b,people,run}
}

test('fifteen-part clerk stays upright and follows, then flops on request',()=>{
  const {b,people,run}=deck()
  const [hip,chest,head]=people
  assert.equal(people.length,15)
  assert.equal(b.ties.size,14)
  run(150)
  assert(hip.powered)
  assert(Math.abs(head.body.translation().y-1.66)<.09)
  assert(v(hip.body.translation()).distanceTo(vec([0,.94,0]))<.25)
  assert.equal(b.actors.action(head),'Follow')
  b.actors.interact(chest)
  assert.equal(b.actors.action(hip),'Stay')
  run(180)
  assert(hip.powered)
  assert(hip.body.translation().z< -5,'distance '+hip.body.translation().z)
  b.actors.stumble(hip)
  run(187)
  assert(!hip.powered)
  assert(head.body.translation().y<.85)
  assert.equal(b.ties.size,14)
  assert.equal(b.actors.action(head),'Stand')
  b.actors.interact(chest)
  run(150)
  assert(hip.powered)
  assert(head.body.translation().y>1.5)
  b.dispose()
})

test('dragging a wrist has a bounded joint error and preserves the whole rig',()=>{
  const {b,people,run}=deck()
  run(17)
  const palm=people.find(p=>p.spec.human?.bone==='palm')
  assert(palm,'The clerk needs a palm to drag')
  b.actors.stumble(palm)
  palm.body.setLinvel(vec([0,5,0]),true)
  for(let i=0;i<80;i++){
    const p=v(palm.body.translation())
    palm.body.setLinvel(vec([1.3,2.1,1]).sub(p).multiplyScalar(15),true)
    run(1)
  }
  assert.equal(b.assembly(palm.spec.id).length,15)
  for(const {spec} of b.ties.values()){
    const a=b.pieces.get(spec.a),c=b.pieces.get(spec.b)
    assert(a,`Joint ${spec.id} lost body ${spec.a} while dragging the wrist`)
    assert(c,`Joint ${spec.id} lost body ${spec.b} while dragging the wrist`)
    const d=vec(spec.anchorA).applyQuaternion(a.body.rotation()).add(a.body.translation())
      .distanceTo(vec(spec.anchorB).applyQuaternion(c.body.rotation()).add(c.body.translation()))
    assert(d<.09,'Stretched joint '+d)
  }
  b.dispose()
})

test('ordinary falls preserve joints, severe contacts can detach, stain, save and rewind',()=>{
  const {b,people,run}=deck()
  const hip=people[0]
  b.actors.stumble(hip)
  for(const p of people)p.body.setTranslation(v(p.body.translation()).addScaledVector(up,1.5),true)
  run(110)
  assert.equal(b.ties.size,14)
  const start=b.capture()
  for(const p of people){
    p.body.setTranslation(v(p.body.translation()).addScaledVector(up,3),true)
    p.body.setLinvel(down.clone().multiplyScalar(51),true)
  }
  run(65)
  assert(b.ties.size<14)
  assert(b.marks.some(m=>['pool','blood','trail'].includes(m.kind)))
  assert(people.some(p=>p.spec.wounds))
  assert.equal(b.actors.action(hip),'Revive')
  const ruined=JSON.parse(JSON.stringify(b.capture()))
  b.restore(start)
  assert.equal(b.ties.size,14)
  assert(!Array.from(b.pieces.values()).some(p=>p.spec.wounds))
  assert(!b.marks.some(m=>m.kind==='blood'))
  assert.equal(b.actors.drops.length,0)
  b.restore(ruined)
  assert(Array.from(b.pieces.values()).some(p=>p.spec.wounds))
  assert(b.ties.size<14)
  b.dispose()
})

test('copying a pose remaps ownership and disabling gore preserves joints',()=>{
  const {b,people,run}=deck()
  run(4)
  const copied=copyAssembly(b,people[5],vec([4,0,0]))
  assert.equal(copied.length,15)
  const hips=copied.find(p=>p.spec.human?.bone==='hips')
  assert(hips,'The copied pose is missing its hips')
  assert(copied.every(p=>p.spec.human?.actor===hips.spec.id))
  b.actors.gore=false
  b.pulse(v(people[1].body.translation()),up,2.4,false,people[1])
  run(30)
  assert.equal(b.ties.size,28)
  assert(!b.marks.some(m=>['pool','blood','trail'].includes(m.kind)))
  assert(!copied.some(p=>p.spec.wounds))
  b.dispose()
})

test('staff copied from a head or saved through a sleeve can still stand and walk',t=>{
  const {b,people,run}=deck()
  t.after(()=>b.dispose())
  run(18)
  const copied=copyAssembly(b,people[2],vec([4,0,0]))
  const placed=placeBlueprint(b,blueprint(b,people[4]),vec([-4,.95,0]),heading(0))
  run(150)
  function check(group:typeof people,walking=false){
    const hips=group.find(p=>p.spec.human?.bone==='hips')
    const head=group.find(p=>p.spec.human?.bone==='head')
    assert.ok(hips&&head)
    assert.ok(hips.powered)
    assert.ok(head.body.translation().y>1.45)
    if(walking)assert.ok(hips.body.translation().z< -5)
    else assert.equal(b.actors.interact(head),'Following you')
  }
  check(copied)
  check(placed)
  run(180)
  check(copied,true)
  check(placed,true)
})
