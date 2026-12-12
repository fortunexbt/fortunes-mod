import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Mesh, Vector3, type BufferAttribute } from 'three'
import { createDistrict } from '../src/district/index.ts'
import { Bay } from '../src/sim/bay.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { down, heading, vec } from '../src/sim/kit.ts'
import { neutral } from '../src/sim/types.ts'
import type { XYZ } from '../src/world-contract.ts'

// Painting needs an HTML canvas. Everything that can affect a route or
// collision runs in the same Three.js and Rapier objects used by the game.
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

function walk(player:Explorer,bay:Bay,from:XYZ,to:number,expected:number) {
  const forward=from[2]>to?1:-1
  player.teleport(vec(from))
  bay.step()
  for(let n=0;n<1000&&forward*(player.position.z-to)>0;n++){
    player.step({...neutral(),forward,sprint:true})
    bay.step()
  }
  assert.ok(forward*(player.position.z-to)<=0&&Math.abs(player.position.y-expected)<.21,
    `Route from ${from} stopped at ${player.position.toArray()}`)
}

function drive(player:Explorer,bay:Bay,north:boolean,boost:boolean) {
  const direction=north?-1:1,target=north?-133:149
  player.teleport(new Vector3(3.83,1,25))
  const car=bay.make('buggy',new Vector3(0,1.128,north?27:43),heading(north?0:Math.PI))
  player.fleet.mount(car)
  let high=0,low=0,air=0
  for(let i=0;i<535;i++) {
    player.fleet.step({...neutral(),forward:1,sprint:boost})
    bay.step()
    const {y,z}=car.body.translation()
    high=Math.max(high,y)
    low=Math.min(low,y)
    if(z< -64&&z> -87&&y>4.99)air++
    if(direction*(z-target)>=0)break
  }
  const {x,z}=car.body.translation()
  assert.ok(direction*(z-target)>=0&&Math.abs(x)<5.5,`Vehicle stopped at x=${x}, z=${z}`)
  if(north)assert.ok(air>18&&high>(boost?10:6),'Viaduct must launch the vehicle clear of the gap')
  else assert.ok(low< -1.6,'Vehicle must pass beneath the parking roof')
  player.fleet.leave()
  bay.remove(car)
}

test('Novy Dvor routes, vehicle clearance, deformation and structural history',async t=>{
  const bay=new Bay(),effects:string[]=[]
  t.after(()=>bay.dispose())
  const area=createDistrict(bay.surface,bay.structure,(_p,material)=>effects.push(material))
  bay.surroundings.push(area)
  const player=new Explorer(bay)
  bay.loads.prepare(bay.pieces)
  bay.step()
  const height=(x:number,z:number,y=55)=>{
    const hit=bay.cast(new Vector3(x,y,z),down,80,player.body)
    assert.ok(hit,`Open surface at ${x}, ${z}`)
    return +hit.point.y.toFixed(4)
  }
  await t.test('Clear arrivals and supported structures',()=>{
    assert.ok(bay.pieces.size>=500&&bay.pieces.size<=710)
    const groups=new Set([...bay.pieces.values()].map(p=>p.spec.group))
    for(const group of groups)if(group)assert.equal(bay.loads.unstable(group,bay.pieces).length,0,group)
    assert.equal(area.sites.length,8)
    for(const {pos:[x,,z]} of area.sites)assert.equal(Math.abs(height(x,z,2.4)),0)
    for(const x of [-9.8,-7.113,-5,0,5,7.113,9.8])for(const z of [10,15,20,25,30,32.96]) {
      assert.equal(Math.abs(height(x,z,2.4)),0,`Spawn pad blocked at ${x}, ${z}`)
    }
    assert.equal(area.chart().width,1024)
    assert.equal(area.chart().height,1024)
    let meshes=0,triangles=0
    area.root.traverse(m=>{
      if(!(m instanceof Mesh))return
      meshes++
      triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
      for(const field of ['position','normal','color','uv']) {
        const channel:BufferAttribute|undefined=m.geometry.attributes[field]
        if(channel)assert.ok(channel.array.every(Number.isFinite),`Invalid ${field} on ${m.name}`)
      }
    })
    assert.ok(meshes<160&&triangles<600_000,`Map budgets exceeded with ${meshes} meshes, ${triangles} triangles`)
  })
  await t.test('Walk through the market, flat, garage, pool, building site and pitch',()=>{
    walk(player,bay,[-30,.92,15],-18.48,.88)
    walk(player,bay,[24,.92,17],-2.61,4.1)
    walk(player,bay,[0,.92,43],145,.88)
    walk(player,bay,[87,.92,17],-22.2,-1.77)
    walk(player,bay,[68.93,.92,-26.44],-39.16,5.12)
    walk(player,bay,[-70,.92,-72],-121.4,.89)
    walk(player,bay,[-84.35,.92,-87.29],-114.99,8.06)
    walk(player,bay,[-112,.92,65],20,.89)
    walk(player,bay,[0,.92,25],-63.72,5)
  })
  await t.test('Clear the viaduct with and without boost, then drive through the parking garage',()=>{
    drive(player,bay,true,false)
    drive(player,bay,true,true)
    drive(player,bay,false,false)
  })
  await t.test('Repair and reload crater, crane, power pole, shelving and kiosk colliders',()=>{
    const lamps=area.root.getObjectByName('Street fixtures ∙ lamp')
    assert.ok(lamps instanceof Mesh)
    const power=()=>Math.min(...lamps.geometry.attributes.color.array)
    const probe=()=>[
      height(1,20),height(-90.4,-123.48),height(8.451,6.686,10),height(-34.32,-12.33,2.52),height(15.56,12.31,7),
      bay.cast(vec([-82.38,1.36,126.06]),vec([0,0,1]),13,player.body)?.distance??13,power(),
      height(143.99,-48.01,2.4),height(144.01,-48.01,2.4),height(144.01,-47.99,2.4),height(143.99,-47.99,2.4),
    ]
    const start=bay.capture(),initial=probe()
    bay.strike(vec([1,0,20]),2,2.6)
    bay.strike(vec([144,0,-48]),2.21,2.373)
    for(let i=0;i<5;i++){
      bay.strike(vec([-90.4,2.1,-122.42]),2.25,3.2)
      bay.strike(vec([8.451,1.4,6.686]),2.25,2.89)
      bay.strike(vec([-34.32,1.05,-12.33]),2.16,1.68)
      bay.strike(vec([15.56,1,12.31]),2.25,3.2)
      bay.strike(vec([-81.813,1.39,129.39]),2.16,2.51)
    }
    bay.step()
    assert.equal(effects.length,0,'Defer debris until the physics step has finished')
    // Draw at 30 Hz against the 60 Hz simulation. At the halfway point
    // the long boom is crossing the ray, well before it hits the ground.
    for(let i=0;i<80;i++) {
      bay.step()
      bay.step()
      area.update((i+1)/30,1/30,player.position,.82)
      if(i===39){
        const halfway=probe()
        assert.ok(Math.abs(halfway[1]-initial[1])>2,'Crane has not started turning')
        area.update((i+1)/30,1/30,player.position,.82)
        assert.deepEqual(probe(),halfway,'An extra draw must not advance the collapse')
      }
    }
    const count=effects.length,displaced=probe()
    assert.ok(count>=4)
    for(const [i,drop] of [.31,15,4,1.22,2.16].entries())assert.ok(displaced[i]<initial[i]-drop,`No movement at probe ${i}`)
    assert.ok(displaced[5]>initial[5]+4,'Garage doors must swing clear')
    assert.ok(initial[6]>.15&&displaced[6]<.02,'Fallen lamps must go dark')
    const seam=displaced.slice(7)
    assert.ok(Math.max(...seam)<-.38&&Math.max(...seam)-Math.min(...seam)<.01,'Crater must span all four cell corners')
    let roadside=0
    area.root.traverse(m=>{
      if(m instanceof Mesh&&m.name==='Ground contact')roadside+=m.geometry.index.count/3
    })
    assert.ok(roadside>100&&roadside<4800,`Damage produced ${roadside} road triangles`)
    const damaged=JSON.parse(JSON.stringify(bay.capture()))
    bay.restore(start)
    bay.step()
    assert.deepEqual(probe(),initial)
    bay.restore(damaged)
    bay.step()
    area.update(3,.016,player.position,0)
    assert.deepEqual(probe(),displaced)
    assert.equal(effects.length,count,'Loading must not duplicate debris')
  })
})
