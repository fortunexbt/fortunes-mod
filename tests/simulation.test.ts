import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three'
import { Bay } from '../src/sim/bay.ts'
import { fracture } from '../src/sim/fracture.ts'
import { vec, up, v } from '../src/sim/kit.ts'

before(async()=>{ await R.init() })
const floor=()=>{
  const bay=new Bay()
  bay.surface.box([100,2,100],[0,-1,0])
  bay.step()
  return bay
}
function run(b:Bay,n:number){ for(let i=0;i<n;i++)b.step() }

test('fracture partitions the actual volume, including thin glass',()=>{
  for(const size of [[2,1.2,.09],[1,1,1],[.3,.5,7]] as [number,number,number][]){
    for(const material of ['wood','concrete','glass'] as const){
      const fragments=fracture(size,new Vector3(.3,2.1,-.38),material,7082,10)
      assert.ok(fragments.length>=7,material+' count '+fragments.length)
      const volume=fragments.reduce((sum,p)=>sum+p.volume,0)
      assert.ok(Math.abs(volume-size[0]*size[1]*size[2])<.001,material+' volume '+volume)
      for(const f of fragments)assert.equal(f.triangles.length%9,0)
    }
  }
})

test('rigid bodies land, leave a persistent mark and make real contact sounds',()=>{
  const b=floor()
  const sounds:string[]=[]
  b.emit=e=>sounds.push(e.kind)
  const p=b.make('cube',vec([0,24,0]))
  run(b,240)
  assert.ok(Math.abs(p.body.translation().y-.5)<.05)
  assert.ok(sounds.includes('clink'),sounds.join(','))
  assert.ok(b.marks.length>0)
  assert.ok(p.previous.distanceTo(v(p.body.translation()))<.01)
  b.dispose()
})

test('impact fractures a pane, shoots fragments, drops its unsupported roof and rewinds',()=>{
  const b=floor()
  const pane=b.structure([3,3,.1],[0,1.5,0],'glass',0x66ccdd,undefined,'sample')
  const roof=b.structure([3,.3,2],[0,3.15,0],'steel',0xffcc00,undefined,'sample')
  b.loads.prepare(b.pieces)
  const ball=b.make('bowling',vec([0,2,5]))
  ball.body.setLinvel(vec([0,0,-27]),true)
  const before=b.capture()
  run(b,26)
  assert.ok(!b.pieces.has(pane.spec.id))
  assert.ok(b.rubble.size>2)
  assert.ok(!roof.body.isFixed())
  assert.ok(roof.body.translation().y<3.12)
  b.restore(before)
  assert.equal(b.rubble.size,0)
  assert.ok(b.pieces.get(pane.spec.id)?.body.isFixed())
  assert.ok(roof.body.isFixed())
  assert.equal(ball.body.linvel().z,-27)
  run(b,30)
  assert.ok(!b.pieces.has(pane.spec.id))
  b.dispose()
})

test('ropes, welds and anchors remain connected through a JSON round trip',()=>{
  const b=floor()
  const a=b.make('cube',vec([0,5,0]))
  const c=b.make('cube',vec([1.02,5,0]))
  b.connect(a,c,'weld',vec([.5,5,0]),vec([.52,5,0]))
  b.connect(undefined,a,'cable',vec([0,8,0]),vec([0,5.5,0]),up)
  const save=JSON.parse(JSON.stringify(b.capture()))
  b.restore(save)
  run(b,260)
  const suspended=b.pieces.get(a.spec.id),welded=b.pieces.get(c.spec.id)
  assert.ok(suspended,`Restore lost the suspended cube ${a.spec.id}`)
  assert.ok(welded,`Restore lost the welded cube ${c.spec.id}`)
  const p=v(suspended.body.translation()),q=v(welded.body.translation())
  assert.ok(p.y>4.5)
  assert.ok(Math.abs(p.distanceTo(q)-1.02)<.05)
  assert.equal(b.ties.size,2)
  b.dispose()
})

test('a duck floats while a wrecking ball sinks',()=>{
  const b=new Bay()
  b.surface.box([100,2,100],[0,-25,0])
  const duck=b.make('duck',vec([0,2,0]))
  const ball=b.make('bowling',vec([3,2,0]))
  let splashes=0
  b.emit=e=> { if(e.kind==='splash')splashes++ }
  run(b,540)
  assert.ok(Math.abs(duck.body.translation().y+4)<.6)
  assert.ok(ball.body.translation().y<-18)
  assert.ok(splashes>=2)
  b.dispose()
})

import { Fleet } from '../src/sim/vehicles.ts'
import { construct } from '../src/sim/assembly.ts'
import { neutral } from '../src/sim/types.ts'

test('four independent springs support a buggy, accelerate, turn and brake',()=>{
  const b=floor()
  const fleet=new Fleet(b)
  const controls=neutral()
  const p=b.make('buggy',vec([0,.91,18]))
  fleet.mount(p)
  b.onStep=()=>fleet.step(controls)
  run(b,72)
  assert.ok(Math.abs(p.body.translation().y-.85)<.09,String(p.body.translation().y))
  assert.ok(fleet.current,'The buggy lost its driver while settling')
  assert.equal(fleet.current.ground,4)
  controls.forward=1
  run(b,78)
  assert.ok(p.body.linvel().z<-12,String(p.body.linvel().z))
  controls.side=1
  run(b,39)
  assert.ok(p.body.translation().x>1,String(p.body.translation().x))
  controls.forward=controls.side=0
  controls.brake=true
  run(b,115)
  const stopped=fleet.current
  assert.ok(stopped,'The buggy lost its driver while braking')
  assert.ok(stopped.speed<2,`Buggy speed after braking was ${stopped.speed} m/s`)
  assert.ok(b.marks.some(m=>m.kind==='rubber'))
  b.dispose()
})

test('skimmer liftoff, level flight and descent',()=>{
  const b=floor()
  const fleet=new Fleet(b)
  const controls=neutral()
  const p=b.make('jet',vec([0,.91,18]))
  fleet.mount(p)
  b.onStep=()=>fleet.step(controls)
  controls.jump=true
  run(b,90)
  assert.ok(p.body.translation().y>10)
  controls.jump=false
  controls.forward=1
  run(b,85)
  assert.ok(p.body.linvel().z<-15)
  controls.down=true
  run(b,50)
  assert.ok(p.body.linvel().y<-4)
  b.dispose()
})

test('assemblies retain their topology and motion',()=>{
  const b=floor()
  const rig=construct(b,'rig',vec([5,2.5,0]))
  const pip=construct(b,'pip',vec([-5,5,0]))
  run(b,150)
  assert.ok(rig[0].body.translation().y>3)
  assert.equal(b.assembly(pip[1].spec.id).length,6)
  assert.ok(pip.every(p=>v(p.body.translation()).distanceTo(v(pip[0].body.translation()))<1.6))
  b.dispose()
})

import { Explorer } from '../src/sim/explorer.ts'
test('player can jump, walk, climb stairs, fly and return to land',()=>{
  const b=floor()
  const e=new Explorer(b)
  const c=neutral()
  for(let i=0;i<5;i++)b.surface.box([8,.18*(i+1),.6],[0,.09*(i+1),20-i*.6])
  b.onStep=()=>e.step(c)
  run(b,12)
  assert.ok(e.grounded)
  c.jump=true
  run(b,19)
  assert.ok(e.position.y>1.91)
  c.jump=false
  run(b,60)
  c.forward=1
  run(b,78)
  assert.ok(e.position.z<18.4,String(e.position.z))
  e.toggleFlight()
  c.jump=true
  run(b,120)
  assert.ok(e.position.y>12)
  e.toggleFlight()
  c.jump=false
  c.forward=0
  run(b,125)
  assert.ok(e.grounded)
  b.dispose()
})
