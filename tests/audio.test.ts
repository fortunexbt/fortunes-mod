import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, Vector3 } from 'three'
import { Ambience } from '../src/audio/ambience.ts'
import { Foley } from '../src/audio/foley.ts'
import { ground, hasWater } from '../src/audio/ground.ts'
import type { Mixer } from '../src/audio/mixer.ts'
import { textures } from '../src/audio/textures.ts'
import type { Voice } from '../src/audio/voices.ts'
import type { MapId } from '../src/locations.ts'
import type { Explorer } from '../src/sim/explorer.ts'
import type { Diversion } from '../src/sim/props.ts'
import type { Effect, SoundKind } from '../src/sim/types.ts'

function recorder(map:MapId){
  const spatial:Voice[]=[],direct:Voice[]=[]
  const spot={play(name:Voice){spatial.push(name);return this}}
  const mixer={
    map,time:0,fxOn:true,slow:1,mode:'game',ear:new Vector3(),roof:0,
    pan:()=>0,duck:()=>{},at:()=>spot,outdoors:()=>spot,
    play:(_:unknown,name:Voice)=>direct.push(name),
    sustain:()=>()=>{},
  }
  return {m:mixer as unknown as Mixer,mixer,spatial,direct}
}

test('terrain foley follows the map surface, including the dry garage and submerged test basin',()=>{
  const at=(map:MapId,x:number,y:number,z:number)=>ground(map,{x,y,z})
  assert.equal(at('alpine',0,54,92),'salt')
  assert.equal(at('alpine',-14,54,37),'snow')
  assert.equal(at('alpine',90,0,-212),'ice')
  assert.equal(at('alpine',50.2,54,60),'cloth')
  assert.equal(at('district',-112,0,23),'grass')
  assert.equal(at('district',0,0,25),'concrete')
  assert.equal(at('galleria',-10.2,2,15),'steel')
  assert.equal(at('galleria',29,6,25),'cloth')
  assert.equal(at('galleria',0,0,0),'concrete')
  assert.equal(at('campo',0,0,52),'concrete')
  assert.equal(at('campo',-232,0,116),'concrete')
  assert.equal(at('campo',-110,0,63),'grass')
  assert.equal(hasWater('district',new Vector3(0,-5,96)),false)
  assert.equal(hasWater('campo',new Vector3(141,-5,-103)),true)
  assert.equal(hasWater('campo',new Vector3(0,-5,25)),false)
})

test('port wildlife and surf stay at sea, and snowstorms have no rain or thunder',()=>{
  for(const map of ['bay','district','alpine','campo','galleria'] as const){
    const {m,mixer,spatial,direct}=recorder(map)
    const scene=new Ambience(m)
    const weather={rain:map==='alpine'?1:0,gust:.15,night:0}
    const bay={time:0,settings:weather,surroundings:[],cast:()=>undefined}
    const player={velocity:new Vector3(),bay} as unknown as Explorer
    if(map==='alpine')scene.lightning()
    for(let i=0;i<180;i++){
      bay.time=mixer.time=i*.25
      scene.update(player,0)
    }
    const sounds=new Set([...direct,...spatial])
    assert.equal(sounds.has('gull'),map==='bay')
    assert.equal(sounds.has('harbor'),map==='bay')
    assert.equal(sounds.has('splash'),map==='bay')
    if(map==='district')assert.ok(sounds.has('bogie')&&sounds.has('brake'))
    if(map==='alpine')assert.ok(sounds.has('fissure')&&!sounds.has('spray')&&!sounds.has('thunder'))
    if(map==='galleria'){
      assert.ok(sounds.has('closing')&&!sounds.has('token'))
      mixer.ear.set(28,7,25.5)
      scene.update(player,0)
      assert.ok(spatial.includes('token'))
    }
    if(map==='campo'){
      assert.ok(sounds.has('thrush')||sounds.has('finch'))
      assert.ok(!sounds.has('cricket'))
      weather.night=1
      for(let i=0;i<48;i++){
        bay.time=mixer.time+=.25
        scene.update(player,0)
      }
      assert.ok(spatial.includes('cricket'))
    }
  }
})

test('cable departure follows the visible car and a removed roof uncovers the listener',()=>{
  const {m,mixer,spatial}=recorder('alpine')
  const root=new Group(),cab=new Group()
  cab.name='Cabina 01'
  cab.position.set(-30.54,57.6,48)
  root.add(cab)
  let roof=true
  const bay={time:8,settings:{rain:0,night:.12,gust:0},surroundings:[{root}],cast:()=>roof?{}:undefined}
  const player={bay} as unknown as Explorer
  const scene=new Ambience(m)
  scene.update(player,0)
  assert.equal(mixer.roof,1)
  assert.ok(!spatial.includes('bell'))
  cab.position.z=47.99
  bay.time+=.25
  mixer.time+=.25
  roof=false
  scene.update(player,0)
  assert.equal(mixer.roof,0)
  assert.ok(spatial.includes('bell')&&spatial.includes('cable'))
})

test('every diversion plays in the world and avoids the menu feedback bus',()=>{
  const cases:Record<Diversion,[SoundKind,number,Voice]>={
    billiards:['clink',1.08,'ballClick'],poolBall:['clink',.82,'ballClick'],football:['clink',.82,'ball'],
    horse:['key',1,'spring'],deskFan:['key',1,'relay'],beacon:['beep',.26,'relay'],vending:['clink',.9,'can'],
    soda:['splash',.51,'fizz'],tape:['tear',.66,'rip'],standee:['tear',.59,'cloth'],hopper:['squeak',.84,'hinge'],
    angleLamp:['key',1,'relay'],globe:['key',1,'hinge'],typewriter:['tear',.9,'typebar'],
    turntable:['beep',.26,'groove'],watercooler:['splash',.29,'bubbles'],
  }
  const {m,mixer,spatial,direct}=recorder('district')
  const foley=new Foley(m)
  const point=new Vector3(0,0,-2),normal=new Vector3(0,1,0)
  for(const item of Object.keys(cases) as Diversion[]){
    const [kind,power,voice]=cases[item]
    spatial.length=0
    mixer.time+=.17
    foley.event({kind,item,power,point,normal,material:'plastic'})
    assert.ok(spatial.includes(voice),item)
    assert.equal(direct.length,0,item)
  }
  const foot:Effect={kind:'foot',point:new Vector3(-112,0,23),normal,material:'wood',power:.8}
  foley.event(foot)
  assert.ok(spatial.includes('grass'))
  foley.event({...foot,item:'plate',material:'steel'})
  assert.ok(spatial.includes('steel'))
})

test('the partner’s feet follow the source, without playing a second local boot sound',()=>{
  const {m,spatial,direct}=recorder('district')
  const foley=new Foley(m)
  foley.position=new Vector3(0,.92,25)
  const foot:Effect={kind:'foot',point:new Vector3(11,0,25),normal:new Vector3(0,1,0),material:'concrete',power:.82}
  foley.event(foot)
  assert.ok(spatial.includes('step'))
  assert.ok(!direct.includes('step'))
  foot.point.x=.11
  foley.event(foot)
  assert.ok(direct.includes('step'))
})

test('added procedural sources are finite, peak-safe and small enough for prewarming',()=>{
  let bytes=0
  for(const [name,render] of Object.entries(textures)){
    const data=render().finish()
    bytes+=data.byteLength
    let peak=0
    for(const n of data)peak=Math.max(peak,Math.abs(n))
    assert.ok(peak>.8&&peak<1,name)
  }
  assert.ok(bytes<2_000_000,`added PCM footprint ${bytes} bytes`)
})
