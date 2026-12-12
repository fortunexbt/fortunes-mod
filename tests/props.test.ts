import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { fromLocal, toLocal } from '../src/sim/bay.ts'
import { catalog, parts } from '../src/sim/catalog.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { forward, heading, up, v, vec } from '../src/sim/kit.ts'
import { isDiversion, useDiversion, whiteBall } from '../src/sim/props.ts'
import { Timeline } from '../src/sim/record.ts'
import { validSave } from '../src/storage.ts'
import { freshBay } from './scene.ts'

async function room(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([84,2,84],[0,-1,0])
  const player=new Explorer(bay)
  const hand=new Hand(bay,player)
  const tape=new Timeline(bay,player,hand)
  const run=(n:number)=>{for(let i=0;i<n;i++)bay.step()}
  return {bay,player,hand,tape,run}
}

test('A pool table racks a cue and ten balls, breaks the rack and reuses the set after loading',async t=>{
  const {bay,run,tape}=await room(t)
  const table=bay.make('billiards',vec([0,.462,0]),heading(.45))
  run(24)
  useDiversion(bay,table)
  const balls=[...bay.pieces.values()].filter(p=>p.spec.item==='poolBall')
  assert.equal(balls.length,11)
  const cue=balls.find(p=>p.spec.tint===whiteBall)
  assert.ok(cue)
  run(40)
  const pos=balls.map(p=>v(p.body.translation()))
  assert.ok(pos.every(x=>Math.abs(toLocal(table,x).y-.387)<.012))
  const save=JSON.parse(JSON.stringify(tape.save()))
  assert.ok(validSave(save))
  useDiversion(bay,table)
  assert.ok(v(cue.body.linvel()).length()>6)
  run(65)
  assert.ok(balls.filter((p,i)=>v(p.body.translation()).distanceTo(pos[i])>.12).length>=6)
  useDiversion(bay,table)
  assert.equal(bay.pieces.size,12)
  tape.reset(save.data)
  const restored=bay.pieces.get(table.spec.id)
  assert.ok(restored?.powered)
  useDiversion(bay,restored)
  assert.ok(bay.pieces.get(cue.spec.id)?.body.linvel().z)
  assert.equal(bay.pieces.size,12)
})

test('Balls can drop through all six pool pockets while the cloth supports a rolling ball',async t=>{
  const {bay,run}=await room(t)
  const table=bay.make('billiards',vec([0,.462,0]),heading(-.64),undefined,true)
  const balls=[]
  for(const s of [-1,1])for(const z of [-1.322,0,1.322]){
    const pos=fromLocal(table,vec([s*.674,.503,z]))
    balls.push(bay.make('poolBall',pos))
  }
  run(212)
  for(const ball of balls){
    assert.ok(toLocal(table,v(ball.body.translation())).y<.219)
    bay.remove(ball)
  }
  const moving=bay.make('poolBall',fromLocal(table,vec([.299,.392,0])))
  moving.body.setLinvel(vec([1.3,0,0]).applyQuaternion(table.body.rotation()),true)
  run(12)
  assert.ok(toLocal(table,v(moving.body.translation())).y>.36)
  run(148)
  const pocket=toLocal(table,v(moving.body.translation()))
  assert.ok(pocket.y<.219&&Math.abs(pocket.x-.675)<.115)
})

test('A powered desk fan pushes light objects along its axis, respecting walls, off-axis objects and the switch',async t=>{
  const {bay,run}=await room(t)
  const fan=bay.make('deskFan',vec([0,.455,0]),heading(-Math.PI*.5),undefined,true)
  const target=bay.make('football',vec([1.19,.13,0]))
  const beside=bay.make('football',vec([1.14,.13,2.4]))
  bay.surface.box([.17,2,1.22],[3,1,0])
  const blocked=bay.make('football',vec([4,.13,0]))
  run(24)
  useDiversion(bay,fan)
  run(25)
  assert.ok(target.body.translation().x>2)
  assert.ok(Math.abs(blocked.body.translation().x-4)<.02)
  assert.ok(Math.abs(beside.body.translation().x-1.14)<.02)
  useDiversion(bay,fan)
  bay.remove(target)
  const still=bay.make('football',vec([1.2,.13,0]))
  run(25)
  assert.ok(Math.abs(still.body.translation().x-1.2)<.02)
})

test('Hand interaction dispenses physical soda, ejects paperwork and supports undo',async t=>{
  const {bay,run,hand,tape}=await room(t)
  const machine=bay.make('vending',vec([0,.955,2.43]),heading(Math.PI),undefined,true)
  run(10)
  hand.hover=bay.cast(vec([0,1,5]),forward,5)
  assert.equal(hand.interaction,machine)
  hand.interact()
  const can=[...bay.pieces.values()].find(p=>p.spec.item==='soda')
  assert.ok(can)
  assert.ok(can.body.linvel().z>1.5)
  run(12)
  assert.ok(tape.undo())
  assert.equal(bay.pieces.size,1)
  const typewriter=bay.make('typewriter',vec([3,.163,0]))
  useDiversion(bay,typewriter)
  assert.ok([...bay.pieces.values()].some(p=>p.spec.item==='form'&&p.body.linvel().y>1))
  assert.ok(validSave(JSON.parse(JSON.stringify(tape.save()))))
})

test('All office and recreation props respond and retain finite mass, rotation and saved state',async t=>{
  const {bay,run,tape}=await room(t)
  const items=catalog.filter(isDiversion)
  assert.equal(items.length,16)
  const props=items.map((id,i)=>bay.make(id,vec([i%4*5,parts[id].size[1]*.5+.007,Math.floor(i/4)*6])))
  run(25)
  for(const p of props){
    assert.ok(Math.abs(p.spec.mass-p.body.mass())<.01,p.spec.item)
    useDiversion(bay,p)
  }
  run(72)
  const horse=props.find(p=>p.spec.item==='horse')
  const standee=props.find(p=>p.spec.item==='standee')
  assert.ok(horse?.powered&&Math.abs(horse.body.angvel().x)>.12)
  assert.ok(standee)
  assert.ok(v(up).applyQuaternion(standee.body.rotation()).y<.35)
  useDiversion(bay,standee)
  run(45)
  assert.ok(v(up).applyQuaternion(standee.body.rotation()).y>.88)
  assert.ok(validSave(JSON.parse(JSON.stringify(tape.save()))))
})

test('Re-racking keeps player paint and leaves anchored or linked balls with their contraptions',async t=>{
  const {bay,run}=await room(t)
  const table=bay.make('billiards',vec([0,.462,0]),heading(0),undefined,true)
  useDiversion(bay,table)
  const [cue,blue,loose,fixed]=[...bay.pieces.values()].filter(p=>p.spec.item==='poolBall')
  cue.spec={...cue.spec,tint:0xff0087}
  blue.spec={...blue.spec,tint:0xff0087}
  useDiversion(bay,table)
  assert.ok(cue.body.linvel().z< -6)
  run(40)
  useDiversion(bay,table)
  assert.equal(bay.pieces.size,12)
  assert.equal(cue.spec.tint,0xff0087)
  assert.equal(blue.spec.tint,0xff0087)
  assert.ok(v(cue.body.translation()).distanceTo(v(blue.body.translation()))>.12)
  useDiversion(bay,table)
  const one=vec([3,.08,0]),two=vec([4,.08,0])
  loose.body.setTranslation(one,true)
  fixed.body.setTranslation(two,true)
  bay.connect(loose,undefined,'weld',one,one)
  bay.pin(fixed,true)
  useDiversion(bay,table)
  assert.equal(bay.pieces.size,14)
  assert.ok(v(loose.body.translation()).distanceTo(one)<.01)
  assert.ok(v(fixed.body.translation()).distanceTo(two)<.01)
})

test('Powered turntables and road beacons keep distinct clocked sounds and go quiet when stopped',async t=>{
  const {bay,run}=await room(t)
  const vinyl=bay.make('turntable',vec([0,.12,0]),heading(0),undefined,true)
  const lamp=bay.make('beacon',vec([2,.22,0]),heading(0),undefined,true)
  const notes:string[]=[]
  bay.emit=e=>{
    if(e.kind==='beep'&&e.item)notes.push(e.item)
    assert.notEqual(e.kind,'ring')
  }
  useDiversion(bay,vinyl)
  useDiversion(bay,lamp)
  run(120)
  assert.equal(notes.filter(n=>n==='turntable').length,Math.floor(bay.time/.364))
  assert.equal(notes.filter(n=>n==='beacon').length,Math.floor(bay.time/1.13))
  const count=notes.length
  useDiversion(bay,vinyl)
  useDiversion(bay,lamp)
  run(120)
  assert.equal(notes.length,count)
})
