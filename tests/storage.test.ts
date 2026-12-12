import assert from 'node:assert/strict'
import { test } from 'node:test'
import { construct } from '../src/sim/assembly.ts'
import { HULL_LIMIT, MARK_LIMIT, RUBBLE_LIMIT } from '../src/sim/bay.ts'
import { catalog } from '../src/sim/catalog.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { START, up, v, vec } from '../src/sim/kit.ts'
import { type FieldSave, SAVE_MAPS, Timeline } from '../src/sim/record.ts'
import type { SceneState } from '../src/sim/types.ts'
import { Archive, validSave } from '../src/storage.ts'
import { freshBay, scene, verifySnapshot } from './scene.ts'

test('Empty worlds and every catalog assembly can be saved before the first tick',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay)
  const timeline=new Timeline(bay,player,new Hand(bay,player))
  const initial=timeline.save('alpine')
  assert.equal(initial.map,'alpine')
  assert.equal(initial.data.world.time,0)
  assert.equal(initial.data.world.seq,1)
  assert.equal(initial.data.pilot.ride,0)
  assert.ok(validSave(initial))
  bay.strike(vec([0,0,0]),2,1.5)
  bay.resolve()
  const struck=structuredClone(timeline.save('alpine'))
  const hit=struck.data.world.hits[0]
  assert.equal(hit.time,0)
  assert.ok(validSave(struck))
  for(const time of [NaN,-1,1]){
    hit.time=time
    assert.equal(validSave(struck),false)
  }
  delete hit.time
  assert.ok(validSave(struck))
  for(const [i,item] of catalog.entries()){
    assert.ok(construct(bay,item,vec([i%10*12,6,Math.floor(i/10)*12])).length,item)
  }
  Object.assign(bay.settings,{gravity:2,damage:0,gust:0,night:1,rain:0})
  const saved=JSON.parse(JSON.stringify(timeline.save()))
  assert.ok(validSave(saved))
  const wagon=saved.data.world.bodies.find(b=>b.spec.item==='wagon')
  assert.ok(wagon)
  for(const mask of [-1,.5,65536,NaN]){
    wagon.spec.panels=mask
    assert.equal(validSave(saved),false)
  }
  for(const mask of [0,65535,0x8101]){
    wagon.spec.panels=mask
    assert.ok(validSave(saved))
  }
  timeline.reset(initial.data)
  assert.equal(bay.pieces.size,0)
  timeline.reset(saved.data)
  verifySnapshot(saved.data,timeline.snapshot())
})

function checkCorruption(save:FieldSave){
  const world=save.data.world
  const arm=world.bodies.findIndex(b=>b.spec.wounds?.length)
  const shard=world.bodies.findIndex(b=>b.spec.item==='shard')
  const hinge=world.ties.findIndex(t=>t.type==='axle'&&t.internal)
  const timer=world.bodies.findIndex(b=>b.spec.cue!==undefined)
  assert.ok(arm>=0&&shard>=0&&hinge>=0&&timer>=0)
  const reject=(name:string,corrupt:(w:SceneState)=>void)=>{
    const copy=structuredClone(save)
    corrupt(copy.data.world)
    assert.equal(validSave(copy),false,name)
  }

  for(const sample of [null,{},[],false,{...save,map:undefined},{...save,map:'port'},{...save,schema:'future'},{...save,time:-1}]){
    assert.equal(validSave(sample),false)
  }
  for(const fields of [{ride:world.bodies[0].spec.id},{flying:true},{cockpit:0},{velocity:[0,Infinity,0]},{location:[1,2]}]){
    assert.equal(validSave({...save,data:{world,pilot:{...save.data.pilot,...fields}}}),false)
  }
  reject('empty sequence',w=>{w.seq=0})
  reject('duplicate body',w=>{w.bodies.push(w.bodies[0])})
  reject('unknown model',w=>{Object.assign(w.bodies[0].spec,{item:'missing'})})
  reject('lost panels on another model',w=>{w.bodies[arm].spec.panels=1})
  reject('negative mass',w=>{w.bodies[0].spec.mass=-1})
  reject('zero thickness',w=>{w.bodies[0].spec.size[0]=0})
  reject('oversized shape',w=>{w.bodies[0].spec.size[1]=10000})
  reject('undersized cylinder',w=>{w.bodies[timer].spec.size[1]=.003})
  reject('invalid countdown',w=>{w.bodies[timer].spec.cue=Infinity})
  reject('missing coordinates',w=>{w.bodies[0].state=new Array(17)})
  reject('invalid orientation',w=>{w.bodies[0].state.fill(0,3,7)})
  reject('invalid power flag',w=>{w.bodies[0].state[14]=2})
  reject('flat debris',w=>{w.bodies[shard].spec.triangles?.fill(0)})
  reject('fragment beyond bounds',w=>{w.bodies[shard].spec.triangles?.fill(1e6,0,1)})
  reject('partial triangle',w=>{w.bodies[shard].spec.triangles?.pop()})
  reject('invalid injury direction',w=>{w.bodies[arm].spec.wounds?.[0].axis.fill(0)})
  reject('invalid limb length',w=>{w.bodies[arm].spec.size[1]=.01})
  reject('wrong actor',w=>{Object.assign(w.bodies[arm].spec.human??{},{actor:w.bodies[0].spec.id})})
  reject('joint used as actor',w=>{Object.assign(w.bodies[arm].spec.human??{},{actor:w.ties[0].id})})
  reject('unknown anatomy',w=>{Object.assign(w.bodies[arm].spec.human??{},{bone:'missing'})})
  reject('duplicate joint',w=>{w.ties.push(w.ties[0])})
  reject('duplicate limb attachment',w=>{w.ties.push({...w.ties[hinge],id:w.seq++})})
  reject('joint and body share ID',w=>{w.ties[0].id=w.bodies[0].spec.id})
  reject('detached endpoint',w=>{w.ties[0].a=w.seq})
  reject('joint attached to itself',w=>{w.ties[0].a=w.ties[0].b})
  reject('joint attached to joint',w=>{w.ties[0].a=w.ties[1].id})
  reject('zero-length cable',w=>{w.ties[0].length=0})
  reject('missing axis',w=>{w.ties[hinge].axes=undefined})
  reject('invalid axis',w=>{w.ties[hinge].axes?.[0].fill(0)})
  reject('wrong joint for limb',w=>{w.ties[hinge].type='weld'})
  reject('invalid rotation',w=>{w.ties[hinge].rotation.fill(1)})
  reject('missing mark target',w=>{w.marks[0].body=w.seq})
  reject('invalid mark normal',w=>{w.marks[0].normal.fill(0)})
  reject('invalid mark angle',w=>{w.marks[0].angle=Infinity})
  reject('too many marks',w=>{w.marks.length=MARK_LIMIT+1})
  reject('negative impact',w=>{w.hits[0].radius=-1})
  for(const fields of [{cycle:1},{gravity:-1},{night:1.2},{gust:NaN},{rain:2},{damage:4}]){
    reject('invalid settings',w=>{Object.assign(w.settings,fields)})
  }
  reject('invalid effect type',w=>{Object.assign(w.waves.events[0],{kind:'missing'})})
  reject('invalid effect duration',w=>{w.waves.events[0].duration=0})
  reject('invalid effect radius',w=>{w.waves.events[0].radius=1e8})
  reject('unknown emitter',w=>{w.waves.bolts[0].flavor=999})
  reject('invalid trajectory',w=>{w.waves.bolts[0].velocity[0]=Infinity})
  reject('duplicate event ID',w=>{w.waves.bolts[0].id=w.waves.events[0].id})
  reject('body budget',w=>{w.bodies.length=HULL_LIMIT+RUBBLE_LIMIT+1})
}

async function checkCableCar(game:Awaited<ReturnType<typeof scene>>,fresh:FieldSave){
  const {areas,bay,player,tick,timeline}=game
  const {carAt,dwell,run}=await import('../src/alpine/cable.ts')
  const alpine=areas[0]
  const cabin=alpine.root.getObjectByName('Cabina 01')
  assert.ok(cabin)
  // Load a mid-trip clock so we can test the moving cabin without simulating
  // the entire boarding interval. The hit and fall run in the live world.
  timeline.reset({...fresh.data,world:{...fresh.data.world,time:dwell+run/2}})
  tick()
  bay.strike(vec(carAt(1,bay.time)),8,1.42)
  bay.resolve()
  assert.equal(bay.hits.at(-1)?.time,bay.time)
  for(let i=0;i<18;i++)tick()
  const falling=cabin.position.clone()
  assert.ok(falling.distanceTo(vec(carAt(1,bay.time)))>2)
  const saved=JSON.parse(JSON.stringify(timeline.save('alpine')))
  assert.ok(validSave(saved))
  timeline.reset(fresh.data)
  alpine.update(bay.time,0,player.eye,bay.settings.night)
  assert.ok(cabin.position.distanceTo(vec(carAt(1,bay.time)))<.001)
  timeline.reset(saved.data)
  alpine.update(bay.time,0,player.eye,bay.settings.night)
  assert.ok(cabin.position.distanceTo(falling)<.001)
}

for(const map of SAVE_MAPS){
  test(`${map} saves preserve a populated world through JSON and structured cloning`,async t=>{
    const game=await scene(map)
    const {bay,player,tick,timeline}=game
    t.after(()=>bay.dispose())
    const offset=vec(player.origin).sub(vec(START))
    const point=(x:number,y:number,z:number)=>vec([x,y,z]).add(offset)
    const pane=map==='alpine'?bay.make('pane',point(12,5,21)):undefined
    for(let i=0;i<9;i++)tick()
    const fresh=map==='bay'?timeline.save():timeline.save(map)
    assert.ok(validSave(fresh))
    assert.equal(fresh.map,map)
    assert.equal(fresh.data.pilot.ride,0)
    assert.ok(fresh.data.world.bodies.length>(map==='alpine'?15:500))

    const all=Array.from(bay.pieces.values())
    const buggy=all.find(p=>p.spec.item==='buggy')
    const glass=pane??all.find(p=>p.spec.material==='glass'&&p.spec.item==='structure')
    const arm=all.find(p=>p.spec.human?.bone==='upper')
    assert.ok(buggy&&glass&&arm)
    player.enter(buggy)
    bay.damage(buggy,1800,v(buggy.body.translation()),up)
    bay.damage(glass,8100,v(glass.body.translation()),up)
    bay.actors.hit(arm,v(arm.body.translation()),up,1.3)
    bay.strike(point(10,0,20),2,2.4)
    const box=bay.make('crate',point(3,5,21))
    bay.connect(undefined,box,'cable',point(3,8,21),point(3,5.5,21))
    bay.make('form',point(8,2,17))
    bay.chaos.cue(bay.make('puck',point(15,2,21)))
    bay.chaos.trigger(bay.make('scatter',point(13,15,20)))
    bay.chaos.cast(0,point(12,10,5),up)
    tick()
    tick()
    Object.assign(bay.settings,{rain:1,gust:1,night:0,gravity:0,damage:3})
    const damaged=timeline.save(map)
    const {world}=damaged.data
    assert.ok(world.bodies.some(b=>b.spec.item==='shard'))
    assert.ok(world.bodies.some(b=>b.spec.wounds?.length))
    assert.ok(world.bodies.some(b=>b.spec.dents?.length))
    assert.ok(world.ties.some(link=>link.a===0))
    assert.ok(world.waves.events.length>1&&world.waves.bolts.length>0)
    assert.ok(world.hits.length&&world.marks.length)
    assert.ok(validSave(damaged))
    if(map==='bay'){
      checkCorruption(damaged)
      await assert.rejects(new Archive().put('slot','Test','',{...damaged,time:-1}),/Invalid Fortune’s Mod save/)
    }
    for(const save of [JSON.parse(JSON.stringify(damaged)),structuredClone(damaged)]){
      assert.ok(validSave(save))
      timeline.reset(fresh.data)
      assert.equal(bay.rubble.size,fresh.data.world.bodies.filter(b=>b.spec.item==='shard').length)
      tick()
      timeline.reset(save.data)
      verifySnapshot(save.data,timeline.snapshot())
      tick()
      assert.equal(player.fleet.current?.p.spec.id,buggy.spec.id)
      assert.ok(validSave(timeline.save(map)))
    }
    if(map==='alpine')await checkCableCar(game,fresh)
  })
}
