import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { type BufferAttribute, Mesh, Vector3 } from 'three'
import { createAlpine } from '../src/alpine/index.ts'
import { carAt,half } from '../src/alpine/cable.ts'
import { height } from '../src/alpine/plan.ts'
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

test('Val Brina · transport, slopes and structures',async t=>{
  const bay=new Bay(),effects:string[]=[]
  t.after(()=>bay.dispose())
  const area=createAlpine(bay.surface,bay.structure,(_p,material)=>effects.push(material))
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
    assert.ok(bay.pieces.size>=560&&bay.pieces.size<=670)
    const groups=new Set([...bay.pieces.values()].map(q=>q.spec.group))
    for(const group of groups)if(group)assert.deepEqual(bay.loads.unstable(group,bay.pieces),[],group)
    assert.equal(area.sites.length,8)
    for(const {pos:[x,y,z],name} of area.sites)assert.ok(Math.abs(elevation(x,z,y+1.5)-y+.92)<.013,name)
    assert.equal(area.chart().width,1024)
    assert.equal(area.chart().height,1024)
    assert.equal(area.props.filter(q=>q.item==='wagon').length,2)
    assert.equal(area.props.filter(q=>q.item==='buggy').length,4)
    assert.ok(area.props.length<=60)
    let meshes=0,triangles=0
    area.root.traverse(m=>{
      if(!(m instanceof Mesh))return
      meshes++
      triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
      for(const attribute of Object.values(m.geometry.attributes) as BufferAttribute[]){
        assert.ok(attribute.array.every(Number.isFinite),`Invalid mesh ${m.name}`)
      }
    })
    assert.ok(meshes<240&&triangles<600_000,`Map budgets exceeded with ${meshes} meshes, ${triangles} triangles`)
  })
  await t.test('Walk on, ride both ways with loose cargo, walk off',()=>{
    const cargo=bay.make('monitor',new Vector3(-30.21,57.98,49.29))
    walk([-35,54.92,71],48.08,58.49)
    for(const at of [half,2*half]) {
      for(let n=0;n<60&&player.position.x< -30.98;n++)step({side:1})
      assert.ok(player.position.x> -31.14,'The cabin threshold must be clear')
      while(bay.time<at+.6) {
        step()
        const [x,y,z]=carAt(1,bay.time)
        assert.ok(Math.abs(player.position.x-x)<.71&&Math.abs(player.position.y-y-.88)<.16&&Math.abs(player.position.z-z)<.91,
          `Passenger left the car at ${bay.time} s`)
      }
      const [,y,z]=carAt(1,bay.time),item=cargo.body.translation()
      assert.ok(Math.abs(item.y-y-.25)<.08&&Math.abs(item.z-z-1.29)<.12,'Unsecured cargo must ride along')
      for(let n=0;n<57&&player.position.x> -34.975;n++)step({side:-1})
      assert.ok(player.position.x< -34.51,'The doors must allow walking off at both terminals')
    }
    bay.remove(cargo)
    walk([-35,132.52,-173],-202,128.89)
    walk([-35,128.92,-202],-166,132.49)
  })
  await t.test('Enter the lobby, dining room, boathouse, rink and all nine tower flights',()=>{
    walk([50.08,54.92,80.8],53.42,54.885)
    walk([59.72,54.92,58.41],42.773,59.485)
    walk([77,.92,-249.566],-258.36,2.2)
    walk([90,.92,-183],-222,.885)
    player.teleport(new Vector3(14.011,54.926,38.673))
    step()
    for(let i=0;i<9;i++){
      const side=i%2===0?1:-1,end=side===1?22.86:36.67
      for(let n=0;n<160&&side*(player.position.z-end)>0;n++)step({forward:side,sprint:true})
      assert.ok(Math.abs(player.position.y-59.885-i*5)<.225,`Flight ${i+1} blocked at ${player.position.toArray()}`)
      const next=side===1?16.93:14.19
      for(let n=0;n<80&&side*(next-player.position.x)>0;n++)step({side})
    }
  })
  await t.test('Drive the slalom, both jumps and the summit launch without boost',()=>{
    for(const {pos,yaw} of area.props.filter(q=>q.item==='buggy')){
      const [x,y,z]=pos
      const summit=y>110
      player.teleport(new Vector3(x,y,z+3.625))
      const car=bay.make('buggy',vec(pos),heading(yaw??0))
      player.fleet.mount(car)
      let air=0
      for(let i=0;i<860;i++){
        step({forward:1})
        const at=car.body.translation()
        if(at.y>height(at.x,at.z)+8)air++
        if(summit?at.x>96:at.z< -190)break
      }
      const at=car.body.translation()
      assert.ok(summit?at.x>96&&at.y>14:at.z< -190&&at.y<2.1,`Vehicle from ${pos} stopped at ${JSON.stringify(at)}`)
      if(x===-14)assert.ok(air===0&&Math.abs(at.x-x)<.25,'The slalom must descend smoothly')
      else assert.ok(air>110,`Jump at ${pos} lost clearance`)
      player.fleet.leave()
      bay.remove(car)
    }
  })
  await t.test('Restore a swinging cabin, failed supports, a fractured summit mast and shared ice edges',()=>{
    player.teleport(vec(area.sites[0].pos))
    const undamaged={...bay.capture(),hits:[],time:18.287}
    bay.restore(undamaged)
    step()
    const frame=()=>area.update(bay.time,1/60,player.position,.93)
    const car=area.root.getObjectByName('Cabina 01'),other=area.root.getObjectByName('Cabina 02')
    assert.ok(car&&other)
    frame()
    const start=bay.capture()
    const tap=car.position.clone().add(new Vector3(0,.71,2.419))
    bay.strike(tap,1.416,2.31)
    step()
    frame()
    const first=bay.capture()
    assert.equal(first.hits[0].time,bay.time,'Impacts resolve at the current cabin pose')
    const tilt=car.rotation.z
    assert.ok(Math.abs(tilt)>.005)
    bay.restore(start)
    frame()
    assert.equal(Math.abs(car.rotation.z),0)
    bay.restore(JSON.parse(JSON.stringify(first)))
    frame()
    assert.ok(Math.abs(car.rotation.z-tilt)<.00001)
    const probe=()=>[elevation(-83,-201,199),
      ...[35.989,36.011].flatMap(x=>[-216.011,-215.989].map(z=>elevation(x,z,3)))]
    const before=probe()
    const effectsAtStart=effects.length
    for(let i=0;i<3;i++)bay.strike(tap,2.361,2.517)
    step()
    for(let i=0;i<20;i++){step();frame()}
    const rightDrop=car.position.clone()
    assert.ok(other.position.distanceTo(vec(carAt(-1,bay.time)))<.001,'The second car keeps moving')
    for(let i=0;i<6;i++) {
      bay.strike(vec([-35,height(-35,-14)+.521,-14]),2.336,3.719)
      bay.strike(vec([-78,129.54,-195.74]),2.257,3.77)
    }
    step()
    assert.equal(effects.length,effectsAtStart,'Debris must wait until after the physics step')
    for(let i=0;i<237;i++){step();frame()}
    bay.strike(vec([36,0,-216]),2.278,3.072)
    step()
    step()
    frame()
    const after=probe(),wreck=car.position.clone(),mate=other.position.clone()
    assert.ok(effects.length>effectsAtStart+2)
    assert.ok(after[0]<before[0]-26,'The fallen mast must no longer block the summit')
    assert.ok(Math.max(...after.slice(1))<-.46&&Math.max(...after.slice(1))-Math.min(...after.slice(1))<.021,
      'The ice crater must straddle all four terrain tiles')
    assert.ok(wreck.y<rightDrop.y-12&&mate.y<carAt(-1,bay.time)[1]-12,'Both cable cars should fall')
    const downedFloor=()=>elevation(wreck.x,wreck.z,wreck.y+.785)
    assert.ok(Math.abs(downedFloor()-wreck.y)<.08,'A fallen car still has a floor')
    const damage=JSON.parse(JSON.stringify(bay.capture()))
    const count=effects.length
    bay.restore(start)
    step()
    frame()
    assert.deepEqual(probe(),before)
    assert.ok(car.position.distanceTo(vec(carAt(1,bay.time)))<.0001)
    bay.restore(damage)
    step()
    frame()
    assert.deepEqual(probe(),after)
    assert.ok(car.position.distanceTo(wreck)<.001&&other.position.distanceTo(mate)<.001,'Replay must retain both release positions')
    assert.ok(Math.abs(downedFloor()-wreck.y)<.08)
    assert.equal(effects.length,count,'Restoring a wreck must not duplicate debris')
  })
})
