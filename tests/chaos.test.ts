import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { emitters, type Device } from '../src/sim/chaos.ts'
import { forward, STEP, vec, v } from '../src/sim/kit.ts'
import type { SoundKind } from '../src/sim/types.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { Timeline } from '../src/sim/record.ts'
import { validSave } from '../src/storage.ts'
import { freshBay } from './scene.ts'

async function yard(t:TestContext){
  const b=await freshBay()
  t.after(()=>b.dispose())
  b.surface.box([512,2,512],[0,-1,0])
  const player=new Explorer(b,[0,1,80])
  const hand=new Hand(b,player)
  const timeline=new Timeline(b,player,hand)
  const run=(n:number)=>{
    for(let i=0;i<n;i++){b.step();timeline.record()}
  }
  const sounds=new Map<SoundKind,number[]>()
  b.emit=e=>{
    if(!sounds.has(e.kind))sounds.set(e.kind,[])
    sounds.get(e.kind)?.push(b.time)
  }
  run(1)
  const start=(id:Device,x=0)=>{
    const part=b.make(id,vec([x,1.56,0]))
    b.chaos.trigger(part)
    return part
  }
  return {b,timeline,sounds,run,start}
}

test('the desk bell can be cancelled, retriggered by a neighboring wave, and rewound',async t=>{
  const {b,sounds,timeline,run,start}=await yard(t)
  const bell=b.make('puck',vec([3,.175,0]))
  b.chaos.cue(bell)
  assert.ok(bell.powered)
  b.chaos.cue(bell)
  assert.ok(!bell.powered)
  run(126)
  assert.equal(b.chaos.events.length,0)
  const before=timeline.save()
  start('shock')
  run(12)
  assert.ok(bell.powered)
  assert.ok(validSave(timeline.save()))
  run(27)
  assert.ok(!bell.body.isValid())
  assert.equal(b.chaos.events.length,2)
  assert.ok(b.marks.some(m=>m.kind==='scorch'))
  const beeps=sounds.get('beep')?.length??0,detonations=sounds.get('detonate')?.length??0
  assert.ok(beeps>=3,`Expected at least three countdown beeps, heard ${beeps}`)
  assert.ok(detonations>=2,`Expected at least two detonations, heard ${detonations}`)
  assert.ok(validSave(timeline.save()))
  assert.ok(timeline.begin())
  timeline.seek(.74)
  timeline.finish()
  assert.ok(b.pieces.has(bell.spec.id))
  assert.equal(b.hits.length,before.data.world.hits.length)
  assert.equal(b.chaos.events.length,0)
  assert.equal(b.pieces.get(bell.spec.id)?.spec.cue,undefined)
})

test('an implosion pulls heavy props in and the popcorn machine makes nine distinct delayed events',async t=>{
  const {b,run,start,timeline}=await yard(t)
  const cube=b.make('cube',vec([5,.52,0]))
  start('flux')
  run(35)
  assert.ok(cube.body.translation().x<4)
  assert.ok(cube.body.linvel().x< -2)
  start('scatter',28)
  const [core,...cluster]=b.chaos.events.slice(1)
  assert.equal(cluster.length,9)
  assert.ok(cluster.every((event,i)=>event.group===core.id&&event.start>core.start+i*.12))
  assert.equal(new Set(cluster.map(w=>w.point.join(' '))).size,9)
  const save=JSON.parse(JSON.stringify(timeline.save()))
  assert.ok(validSave(save))
  run(110)
  assert.ok(b.hits.length>=11)
  timeline.reset(save.data)
  assert.deepEqual(b.chaos.events,save.data.world.waves.events)
  run(110)
  assert.ok(b.hits.length>=11)
})

test('the artificial sun has separate light, delayed sound, terrain, and moving pressure front',async t=>{
  const {b,run,timeline,sounds,start}=await yard(t)
  b.chaos.listener.set(0,1.56,102)
  const near=b.make('cube',vec([11,.52,0]))
  const far=b.make('cube',vec([132,.52,0]))
  const outside=b.make('cube',vec([228,.52,0]))
  start('nova')
  const wave=b.chaos.events[0]
  assert.ok(wave.echo>wave.start+.4)
  run(1)
  assert.equal(b.hits.length,1)
  assert.equal(b.marks[0].kind,'scorch')
  assert.ok(!sounds.has('cataclysm'))
  run(21)
  assert.ok(v(near.body.linvel()).length()>18)
  assert.ok(Math.abs(far.body.translation().x-132)<.01)
  run(20)
  const echo=sounds.get('cataclysm')
  assert.ok(echo,'The delayed sound never reached the listener')
  assert.ok(echo.length===1&&Math.abs(echo[0]-wave.echo)<STEP)
  assert.ok(!sounds.has('aftershock'))
  const save=JSON.parse(JSON.stringify(timeline.save()))
  assert.ok(validSave(save))
  run(90)
  assert.ok(sounds.has('aftershock'))
  assert.ok(far.body.translation().x>133)
  run(85)
  assert.ok(b.hits.length>100)
  assert.ok(Math.abs(outside.body.translation().x-228)<.01)
  assert.ok(validSave(timeline.save()))
  timeline.reset(save.data)
  assert.equal(b.hits.length,save.data.world.hits.length)
  assert.equal(b.chaos.events[0].id,wave.id)
  const restored=b.pieces.get(far.spec.id)
  assert.ok(restored,`Reset lost the distant cube ${far.spec.id}`)
  assert.ok(Math.abs(restored.body.translation().x-132)<.01)
})

test('every emitter crosses the actual scene, leaves a mark or a wave and survives a mid-flight save',async t=>{
  const {b,run,timeline}=await yard(t)
  b.surface.box([40,20,1],[0,2,-13])
  run(1)
  const clean=timeline.snapshot()
  for(const [flavor,mode] of emitters.entries()){
    timeline.reset(clean)
    b.chaos.cast(flavor,vec([0,2,0]),forward)
    run(2)
    assert.equal(b.chaos.bolts.length,mode.group)
    const saved=JSON.parse(JSON.stringify(timeline.save()))
    assert.ok(validSave(saved))
    timeline.reset(saved.data)
    run(21)
    assert.equal(b.chaos.bolts.length,0)
    if(flavor<2)assert.ok(b.marks.some(m=>m.kind==='chip'&&m.point[2]< -11))
    else assert.equal(b.chaos.events[0]?.kind,flavor===2?'implosion':'burst')
    assert.ok(validSave(timeline.save()))
  }
})
