import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshBay } from './scene.ts'
import { construct, toggle } from '../src/sim/assembly.ts'
import { v, vec } from '../src/sim/kit.ts'

test('the entire curved line of standing bricks falls from one nudge',async t=>{
  const b=await freshBay()
  t.after(()=>b.dispose())
  b.surface.box([64,1,64],[0,-.5,0])
  const line=construct(b,'dominoes',vec([0,.626,0]))
  for(let i=0;i<60;i++)b.step()
  assert.ok(line.every(p=>p.body.translation().y>.58))
  const first=line[0].body
  first.applyImpulseAtPoint(vec([0,0,-74]),v(first.translation()).add(vec([0,.542,0])),true)
  for(let i=0;i<678;i++)b.step()
  assert.equal(line.filter(p=>p.body.isValid()&&p.body.translation().y<.49).length,24)
})

test('momentum travels to the end of the suspended desk ornament and returns',async t=>{
  const b=await freshBay()
  t.after(()=>b.dispose())
  const group=construct(b,'cradle',vec([0,8,1]))
  const balls=group.filter(p=>p.spec.item==='pendulum')
  for(let i=0;i<160;i++)b.step()
  const a=balls[0].body,z=balls[4].body
  const rest=z.translation().x
  a.applyImpulse(vec([-2650,0,0]),true)
  let outward=0,returning=0
  for(let i=0;i<546;i++){
    b.step()
    outward=Math.max(outward,z.translation().x-rest)
    if(i>300)returning=Math.max(returning,-a.translation().x-rest)
  }
  assert.ok(outward>2.7&&returning>.72,JSON.stringify({outward,returning}))
  assert.equal(b.ties.size,12)
})

test('the office carousel spins under power and a suspended walkway sags between its pins',async t=>{
  const b=await freshBay()
  t.after(()=>b.dispose())
  b.surface.box([80,1,80],[0,-.5,0])
  const group=construct(b,'carousel',vec([0,1.1,0]))
  const bridge=construct(b,'suspension',vec([10,4,0]))
  const tower=construct(b,'tower',vec([-10,.824,0]))
  const swing=construct(b,'swing',vec([0,2.326,8]))
  const motor=group.find(o=>o.spec.item==='thruster')
  assert.ok(motor,'The carousel is missing its thruster')
  toggle(b,motor)
  for(let i=0;i<160;i++)b.step()
  assert.ok(Math.abs(group[1].body.angvel().y)>3)
  const end=bridge.at(-1)
  assert.ok(end,'The suspension bridge has no planks')
  assert.ok(bridge[0].body.isFixed()&&end.body.isFixed(),'Both bridge ends must stay pinned')
  assert.ok(bridge[6].body.translation().y<3.96&&bridge[6].body.translation().y>3.1)
  const top=tower.at(-1)
  assert.ok(top,'The timber tower has no planks')
  assert.ok(top.body.translation().y>1.3)
  assert.ok(swing[1].body.translation().y>1.03)
})
