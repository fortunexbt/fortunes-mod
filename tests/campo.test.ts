import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { type BufferAttribute, Mesh, Vector3 } from 'three'
import { createCampo } from '../src/campo/index.ts'
import { Bay } from '../src/sim/bay.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { down, heading, quat, vec } from '../src/sim/kit.ts'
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

test('Campo Volo · driving, swimming and demolition',async t=>{
  const bay=new Bay(),effects:string[]=[]
  t.after(()=>bay.dispose())
  const area=createCampo(bay.surface,bay.structure,(_p,material)=>effects.push(material))
  bay.surroundings.push(area)
  const player=new Explorer(bay,area.sites[0].pos)
  bay.loads.prepare(bay.pieces)
  let input=neutral()
  bay.onStep=()=>player.step(input)
  const step=(controls:Partial<typeof input>={})=>{
    input={...neutral(),...controls}
    bay.step()
  }
  step()

  function walk(start:XYZ,to:number,y:number) {
    player.teleport(vec(start))
    step()
    const forward=start[2]>to?1:-1
    for(let n=0;n<460&&forward*(player.position.z-to)>0;n++)step({forward,sprint:true})
    assert.ok(forward*(player.position.z-to)<=0&&Math.abs(player.position.y-y)<.23,
      `Walk from ${start} stopped at ${player.position.toArray()}`)
  }
  function elevation(x:number,z:number,y:number) {
    const hit=bay.cast(new Vector3(x,y,z),down,220,player.body)
    assert.ok(hit,`Missing ground at ${x},${z}`)
    return +hit.point.y.toFixed(3)
  }
  await t.test('Supported construction, clear arrivals and available equipment',()=>{
    assert.ok(bay.pieces.size>=500&&bay.pieces.size<=670)
    const groups=new Set([...bay.pieces.values()].map(q=>q.spec.group))
    for(const group of groups)if(group)assert.deepEqual(bay.loads.unstable(group,bay.pieces),[],group)
    assert.equal(area.sites.length,9)
    for(const {pos:[x,y,z],name} of area.sites)assert.ok(Math.abs(elevation(x,z,y+1.5)-y+.92)<.013,name)
    assert.equal(area.chart().width,1024)
    assert.equal(area.chart().height,1024)
    assert.equal(area.props.filter(q=>q.item==='wagon').length,3)
    assert.equal(area.props.filter(q=>q.item==='buggy').length,3)
    assert.equal(area.props.filter(q=>q.item==='avion').length,1)
    assert.ok(area.props.length<=60)
    let meshes=0,triangles=0
    area.root.traverse(m=>{
      if(!(m instanceof Mesh))return
      meshes++
      triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.geometry.instanceCount??1)
      for(const attribute of Object.values(m.geometry.attributes) as BufferAttribute[]){
        assert.ok(attribute.array.every(Number.isFinite),`Invalid mesh ${m.name}`)
      }
    })
    assert.ok(meshes<240&&triangles<600_000,`Map budgets exceeded with ${meshes} meshes, ${triangles} triangles`)
  })
  await t.test('Walk through the buildings, dive, swim north and climb out',()=>{
    walk([64,.92,28],5,.95)
    walk([-69,.92,12],-16,.87)
    walk([-55.86,.92,-12],-29,5.2)
    walk([56.69,.92,-60.23],-73,.89)
    walk([42.576,.92,-61],-76,5.54)
    walk([181.41,.92,-111],-118,.87)
    walk([106.14,.92,-67],-86.39,6.7)
    for(let i=0;i<180;i++)step({side:1,sprint:true})
    assert.equal(player.swimming,true)
    for(let i=0;i<530;i++)step({forward:1,sprint:true})
    assert.ok(!player.swimming&&player.position.z< -151&&player.position.y>.8)
  })
  await t.test('Reach the landing strip and the water on throttle alone',()=>{
    for(const {pos} of area.props.filter(q=>q.item==='buggy'&&q.pos[0]>=0)){
      const [x,y,z]=pos
      player.teleport(new Vector3(x+3.67,y,z))
      const car=bay.make('buggy',vec(pos),heading(0))
      player.fleet.mount(car)
      let clear=false,landed=false
      for(let i=0;i<765;i++){
        step({forward:1})
        const at=car.body.translation()
        if(x===0) {
          if(at.z< -132&&at.y>19)clear=true
          if(at.z< -176&&at.z> -211&&at.y<1.6)landed=true
        } else {
          if(at.z< -41&&at.y>2.65)clear=true
          if(at.z< -67&&at.z> -123&&at.y< -4)landed=true
        }
        if(landed)break
      }
      assert.ok(clear&&landed,`Launch from ${pos} failed`)
      player.fleet.leave()
      bay.remove(car)
    }
  })
  await t.test('All four banked bends are driveable with keyboard steering',()=>{
    const signal=area.root.getObjectByName('Semaforo di partenza')
    assert.ok(signal instanceof Mesh)
    const lamp=signal.geometry.attributes.color
    area.step(3.51)
    assert.ok(lamp.getX(75)>3)
    area.step(4.01)
    assert.ok(lamp.getY(75)>3)
    const car=bay.make('buggy',new Vector3(-232,.969,157),heading(0))
    player.fleet.mount(car)
    const bends=new Set<string>()
    let pulses=0,finished=false
    for(let i=0;i<3900;i++) {
      const {x,z}=car.body.translation()
      const dx=Math.sign(x)*Math.max(0,Math.abs(x)-158),dz=Math.sign(z)*Math.max(0,Math.abs(z)-173)
      const d=Math.hypot(dx,dz),nx=dx/d,nz=dz/d,error=d-74
      assert.ok(Math.abs(error)<2,`Left centreline at ${x},${z}`)
      const right=new Vector3(1,0,0).applyQuaternion(quat(car.body.rotation()))
      const side=(-nz-nx*error/18)*right.x+(nx-nz*error/18)*right.z
      const curve=Math.abs(nx*nz)>.005
      if(curve)bends.add(`${Math.sign(x)}/${Math.sign(z)}`)
      // The controller can tap left or right, never reposition the vehicle.
      pulses+=Math.max(-1,Math.min(1,side*1.86+(curve?.154:0)))
      const tap=Math.round(pulses)
      pulses-=tap
      step({forward:1,side:tap})
      if(i>1800&&x< -220&&z<150&&z>125){finished=true;break}
    }
    assert.equal(bends.size,4)
    assert.ok(finished&&car.health===1)
    player.fleet.leave()
    bay.remove(car)
  })
  await t.test('Rewind a collapsed radio mast and a crater at four adjoining tiles',()=>{
    player.teleport(vec(area.sites[0].pos))
    step()
    const frame=()=>area.update(bay.time,1/60,player.position,.93)
    const probe=()=>[elevation(53,-86,65),...[-.016,.016].flatMap(x=>[-.016,.016].map(z=>elevation(x,z,3)))]
    const start=bay.capture(),before=probe()
    assert.ok(before[0]>44)
    for(let i=0;i<5;i++)bay.strike(new Vector3(55.98,1.34,-84.55),2.39,3.75)
    bay.strike(new Vector3(),2.23,3.21)
    for(let i=0;i<190;i++){step();frame()}
    const end=bay.capture(),after=probe(),count=effects.length
    assert.ok(after[0]<10&&count>0)
    assert.ok(after.slice(1).every(y=>y<-.06))
    bay.restore(start);step();frame()
    assert.deepEqual(probe(),before)
    bay.restore(JSON.parse(JSON.stringify(end)));step();frame()
    assert.deepEqual(probe(),after)
    assert.equal(effects.length,count)
  })
})
