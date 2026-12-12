import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { construct, copyAssembly } from '../src/sim/assembly.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { liftLimit } from '../src/sim/forks.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { type Controls, neutral } from '../src/sim/types.ts'
import { validSave } from '../src/storage.ts'
import { freshBay } from './scene.ts'

async function yard(t:TestContext,item:'freight'|'crate'|'pallet'='freight',yaw=0){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([130,2,130],[0,-1,0])
  const player=new Explorer(bay)
  const hand=new Hand(bay,player)
  const tape=new Timeline(bay,player,hand)
  const q=heading(yaw)
  const [truck]=construct(bay,'forklift',vec([0,.76,0]),q)
  const load=construct(bay,item,vec([0,item==='crate'?.63:item==='pallet'?.105:.415,-4.13]).applyQuaternion(q),q)
  const fork=truck.fork
  assert.ok(fork)
  const controls=neutral()
  player.enter(truck)
  bay.onStep=()=>player.step(controls)
  const run=(steps:number,input:Partial<Controls>={})=>{
    Object.assign(controls,neutral(),input)
    for(let i=0;i<steps;i++){
      bay.step()
      tape.record()
    }
  }
  run(72)
  const approach=()=>{
    run(53,{forward:1})
    run(65)
  }
  return {bay,fork,truck,load,player,run,approach,tape}
}

test('Forks pick up four loose cartons and a pallet, carry them, and back away after setting them down',async t=>{
  const {bay,load,truck,fork,run,approach}=await yard(t)
  const [pallet,...boxes]=load
  assert.equal(boxes.length,4)
  assert.equal(bay.ties.size,0)
  approach()
  assert.ok(Math.abs(pallet.body.translation().z+4.13)<.04)
  run(79,{jump:true})
  run(55)
  assert.ok(fork.height>1.45&&fork.height<1.53)
  assert.ok(fork.angle>.04)
  assert.ok(pallet.body.translation().y>1.49)
  for(const box of boxes)assert.ok(box.body.translation().y>1.84)
  run(78,{forward:1})
  run(60)
  const landed=v(pallet.body.translation())
  assert.ok(landed.z<-8&&landed.y>1.44)
  for(const box of boxes){
    const rel=v(box.body.translation()).sub(landed)
    assert.ok(Math.abs(rel.x)<.39&&Math.abs(rel.z)<.42&&rel.y>.34)
  }
  run(90,{down:true})
  run(80)
  run(85,{forward:-1})
  assert.ok(fork.height<.008)
  assert.ok(Math.abs(pallet.body.translation().y-.1)<.01)
  assert.ok(Math.abs(pallet.body.translation().z-landed.z)<.12)
  assert.ok(truck.body.translation().z-pallet.body.translation().z>4.6)
  assert.ok(boxes.every(box=>Math.abs(box.body.translation().y-.505)<.02))
  assert.equal(bay.ties.size,0)
})

test('Bare crates lift from ground level without user-made links and the rear wheels steer',async t=>{
  const {truck,load,player,approach,run}=await yard(t,'crate',.86)
  const box=load[0]
  approach()
  run(86,{jump:true})
  run(35)
  assert.ok(box.body.translation().y>2.14)
  const start=v(box.body.translation())
  run(64,{forward:1,side:.28})
  assert.ok(v(box.body.translation()).distanceTo(start)>1.35)
  assert.ok(box.body.translation().y>2.08)
  const wheels=player.fleet.current?.wheels
  assert.ok(wheels)
  assert.ok(wheels.slice(0,2).every(w=>!w.turn))
  assert.ok(wheels.slice(2).every(w=>w.turn>.12))
  assert.ok(Math.abs(truck.body.angvel().y)>.19)
  run(58)
  run(112,{tip:true})
  assert.ok(truck.fork&&truck.fork.angle<-.76)
  assert.ok(!box.body.isValid()||box.body.translation().y<1.1)
})

test('Mast lift and tilt survive save, rewind, copy, pinning and actuator removal',async t=>{
  const {bay,truck,approach,fork,run,tape,player}=await yard(t)
  approach()
  run(98,{jump:true})
  const save=JSON.parse(JSON.stringify(tape.save()))
  const snapshot=save.data.world.bodies.find((b:{spec:{id:number}})=>b.spec.id===truck.spec.id)
  assert.ok(validSave(save))
  const pose=fork.capture()
  assert.ok(pose[0]>1.65&&pose[2]>.95)
  assert.deepEqual(snapshot.forks,pose)
  run(96,{jump:true})
  assert.ok(Math.abs(fork.height-liftLimit)<.02)
  assert.ok(tape.begin())
  tape.seek(1.6)
  tape.finish()
  assert.ok(Math.abs(fork.height-pose[0])<.13)
  assert.equal(player.fleet.driver,truck.spec.id)
  tape.reset(save.data)
  const restored=bay.pieces.get(truck.spec.id)
  assert.ok(restored?.fork)
  assert.ok(Math.abs(restored.fork.height-pose[0])<.002)
  assert.ok(Math.abs(restored.fork.angle-pose[1])<.002)
  assert.equal(restored.fork.pump,pose[2])
  run(24)
  const [copy]=copyAssembly(bay,restored,vec([7,0,0]))
  assert.ok(copy.fork)
  assert.ok(Math.abs(copy.fork.height-restored.fork.height)<.01)
  const extra=copy.fork.carriage
  assert.equal(bay.bodyPiece(extra.collider(0)),copy)
  bay.pin(copy,true)
  assert.ok(extra.isFixed())
  bay.pin(copy,false)
  assert.ok(extra.isDynamic())
  bay.remove(copy)
  assert.ok(!extra.isValid())
  assert.deepEqual(snapshot.forks,pose)
  for(const invalid of [undefined,[],[0,0,0,0,NaN],[0,2,0,0,0],[4,0,0,0,0],[0,0,9,0,0],[0,0,0,32,0]]){
    snapshot.forks=invalid
    assert.equal(validSave(save),false)
  }
  snapshot.forks=pose
  assert.ok(validSave(save))
})

test('Stacked shipping crates remain stable on their runners and the wooden pallet can break',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([60,2,60],[0,-1,0])
  const stack=construct(bay,'stack',vec([0,3.187,0]))
  const [pallet]=construct(bay,'pallet',vec([8,.115,0]))
  for(let i=0;i<210;i++)bay.step()
  assert.equal(stack.length,15)
  assert.ok(stack.every(p=>p.body.isValid()))
  assert.ok(stack[14].body.translation().y>5.52)
  assert.ok(Math.abs(stack[14].body.translation().x)<.1)
  bay.damage(pallet,1050,v(pallet.body.translation()),vec([0,-1,0]))
  bay.resolve()
  assert.ok(!pallet.body.isValid())
  assert.ok([...bay.pieces.values()].some(p=>p.spec.item==='shard'&&p.spec.material==='wood'))
})
