import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three'
import { createOutposts } from '../src/outposts/index.ts'
import { Bay } from '../src/sim/bay.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { down, STEP, vec } from '../src/sim/kit.ts'
import { neutral } from '../src/sim/types.ts'
import { createStation, type Station } from '../src/station/index.ts'
import type { XYZ } from '../src/world-contract.ts'

// Only raster painting needs a browser. The meshes, load paths, capsule,
// contacts, collider handles and world snapshots use the game code.
const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document')
before(async()=>{
  await R.init()
  function createElement() {
    const canvas={width:0,height:0,getContext:()=>context}
    const context:object=new Proxy({
      canvas,
      createImageData:(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}),
      createLinearGradient:()=>({addColorStop:()=>undefined}),
      createRadialGradient:()=>({addColorStop:()=>undefined}),
      measureText:(text:string)=>({width:text.length*42,actualBoundingBoxAscent:72,actualBoundingBoxDescent:2}),
    },{get:(obj,key)=>Reflect.get(obj,key)??(()=>undefined)})
    return canvas
  }
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement,fonts:{check:()=>true}}})
})
after(()=>{
  if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument)
  else Reflect.deleteProperty(globalThis,'document')
})

function fixture(outer=false) {
  const bay=new Bay()
  const effects:string[]=[]
  const area=(outer?createOutposts:createStation)(bay.surface,bay.structure,(_p,material)=>{effects.push(material)})
  bay.surroundings.push(area)
  if(outer) {
    // Match the flat pads provided by the scenery at each of the three sites.
    for(const [x,y,z] of [[-98,26,-204],[154,15,-106],[-132,-1,96]])bay.surface.box([36,1,36],[x,y-.5,z])
  }
  const player=new Explorer(bay)
  bay.loads.prepare(bay.pieces)
  bay.step()
  const height=(x:number,z:number,y=55)=>{
    const hit=bay.cast(new Vector3(x,y,z),down,80,player.body)
    assert.ok(hit,`Open collision surface at ${x}, ${z}`)
    return +hit.point.y.toFixed(4)
  }
  function traverse(from:XYZ,toZ:number,minHeight:number) {
    const forward=from[2]>toZ?1:-1
    player.teleport(vec(from))
    bay.step()
    for(let i=0;i<380&&forward*(player.position.z-toZ)>0;i++) {
      player.step({...neutral(),forward,sprint:true})
      bay.step()
    }
    assert.ok(forward*(player.position.z-toZ)<=0&&player.position.y>=minHeight,
      `Route from ${from} stopped at ${player.position.toArray()}`)
  }
  return {bay,area,effects,player,height,traverse}
}

function verifyReplay(world:ReturnType<typeof fixture>,probe:()=>number[],strike:()=>void) {
  const {bay,area,effects,player}=world
  const start=bay.capture(), initial=probe()
  strike()
  bay.step()
  assert.equal(effects.length,0,'Structural effects must run outside the physics step')
  advance(area,bay,player)
  const collapsed=probe()
  const count=effects.length
  assert.ok(count>0,'Expected at least one failure effect')
  const saved=JSON.parse(JSON.stringify(bay.capture()))
  bay.restore(start)
  bay.step()
  assert.deepEqual(probe(),initial,'Repair restores original colliders')
  bay.restore(saved)
  bay.step()
  area.update(3,.016,player.position,0)
  assert.deepEqual(probe(),collapsed,'Loading reinstates displaced colliders')
  assert.equal(effects.length,count,'Restoration must not spawn extra debris')
  return {initial,collapsed}
}

function advance(area:Station,bay:Bay,player:Explorer) {
  // Let both clocks run for 2.2 s, past the longest (1.96 s) mast fall.
  for(let i=0;i<Math.ceil(2.2/STEP);i++) {
    area.update(bay.time,STEP,player.position,0)
    bay.step()
  }
}

test('Launch, roof and skate routes remain traversable before a structural failure, repair and reload',t=>{
  const world=fixture()
  const {bay,player,height,traverse}=world
  t.after(()=>bay.dispose())
  for(let i=0;i<24;i++) {
    const u=(i+.5)/24
    assert.ok(Math.abs(height(0,-34-15*u)-4.2*(1.5*u*u-.5*u*u*u))<.004)
    const a=u*Math.PI*.5
    for(const s of [-1,1]) {
      const expected=4.8*(1-Math.cos(a))
      assert.ok(Math.abs(height(31.5+s*(4.66+7.06*Math.sin(a)),21)-expected)<.025)
    }
  }
  traverse([0,.92,1],-48.7,4.9)
  traverse([23,.92,-3],-30,.8)
  traverse([15.21,.92,-7.2],-21.5,6.94)
  traverse([22.31,.92,-49.4],-30,6.95)
  traverse([-45.26,.92,30],19.5,5.55)
  traverse([-42.55,.92,-14.5],-25.9,5.8)
  traverse([18.39,.92,39.2],28.5,5.6)
  traverse([44.61,.92,2.4],13.2,5.6)
  traverse([31.5,.92,35],10,.8)
  traverse([42.31,7.15,-13.7],-20.71,10)
  const probe=()=>[
    height(1,3),height(-28,-23.6),height(33.4,-20.6),height(11.87,-47.59),
    bay.cast(vec([33.4,22.2,-9]),vec([0,0,-1]),32,player.body)?.distance??32,
  ]
  const {initial,collapsed}=verifyReplay(world,probe,()=>{
    bay.strike(vec([1,0,3]),2,2.8)
    bay.strike(vec([33.4,22.2,-13.1]),1.66,1.3)
    for(let i=0;i<2;i++) {
      bay.strike(vec([11.87,1.4,-47.59]),2,2.8)
      bay.strike(vec([-20.85,3.2,-14.5]),2,2.8)
      bay.strike(vec([-37.15,3.2,-14.5]),2,2.8)
    }
    for(let i=0;i<6;i++)bay.strike(vec([33.4,11,-15.1]),2,3.2)
  })
  assert.ok(collapsed[0]<-.3,'Apron crater must change ground contact')
  assert.ok(collapsed[1]<initial[1]-7,'Crane must fall after losing two legs')
  assert.ok(collapsed[2]<initial[2]-7,'Tower must collapse')
  assert.ok(collapsed[3]<initial[3]-3,'Floodlight must tip over')
  assert.ok(collapsed[4]>initial[4]+1,'Broken panes must leave an opening')
})

function climbLighthouse({bay,player}:ReturnType<typeof fixture>) {
  // Follow the centre of 82 treads, then continue onto the outer balcony.
  function target(step:number) {
    const t=step/82,theta=t*Math.PI*2*1.04-.19
    const h=.18+Math.min(t,1)*13.4,r=4.12-.075*h
    return new Vector3(-102.65+r*Math.sin(theta),26+h+.898,-212.91+r*Math.cos(theta))
  }
  player.teleport(target(.5))
  bay.step()
  let step=1
  for(let i=0;i<750&&step<=89;i++) {
    const dir=target(step).sub(player.position).setY(0)
    if(dir.length()<.24){step++;continue}
    dir.normalize()
    player.step({...neutral(),forward:-dir.z,side:dir.x})
    bay.step()
  }
  assert.ok(step>89&&player.position.y>40.25,`Lighthouse balcony blocked at stair ${step}`)
}

test('Island entrances and landmark failures survive a saved-world round trip',t=>{
  const world=fixture(true)
  const {bay,height,traverse}=world
  t.after(()=>bay.dispose())
  traverse([-98,26.92,-190],-203,26.8)
  traverse([154,15.92,-94],-103,15.8)
  traverse([158.71,15.92,-95],-106.14,20.95)
  traverse([-132,-.08,105.5],98.8,.65)
  climbLighthouse(world)
  const probe=()=>[height(-102.65,-212.91),height(158.71,-110.12),height(-132,99.5)]
  const {initial,collapsed}=verifyReplay(world,probe,()=>{
    for(let i=0;i<4;i++) {
      bay.strike(vec([-102.65,32,-209.92]),2.16,3.35)
      bay.strike(vec([160.63,23.33,-110.12]),2.16,3.35)
      bay.strike(vec([-132,-.08,99.5]),2.16,3.35)
    }
  })
  assert.ok(collapsed[0]<initial[0]-7,'Lighthouse must topple')
  assert.ok(Math.abs(collapsed[1]-initial[1])>1,'Reflector must tip off its bearing')
  assert.ok(collapsed[2]<initial[2]-.38,'Boardwalk must give way')
})
