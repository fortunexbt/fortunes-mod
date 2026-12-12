import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import R from '@dimforge/rapier3d-compat'
import { Bay } from '../src/sim/bay.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { STEP, vec } from '../src/sim/kit.ts'
import { type FieldSave, type Snapshot, Timeline } from '../src/sim/record.ts'
import type { Site } from '../src/sim/routes.ts'
import { neutral } from '../src/sim/types.ts'
import type { World } from '../src/locations.ts'
import type { Station } from '../src/station/index.ts'
import type { XYZ } from '../src/world-contract.ts'

// Only raster painting and inline texture imports need substitutes in Node.
// Terrain, surface damage, assemblies and contacts run the game code.
function createElement(){
  const canvas={width:0,height:0,getContext:()=>context,addEventListener(){},removeEventListener(){}}
  const context:object=new Proxy({
    canvas,
    createImageData:(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}),
    createLinearGradient:()=>({addColorStop:()=>undefined}),
    createRadialGradient:()=>({addColorStop:()=>undefined}),
    measureText:(text:string)=>({width:text.length*42,actualBoundingBoxAscent:72,actualBoundingBoxDescent:2}),
  },{get:(obj,key)=>Reflect.get(obj,key)??(()=>undefined)})
  return canvas
}

let ready:Promise<void>|undefined
export async function freshBay(){
  ready??=R.init()
  await ready
  return new Bay()
}

export async function scene(map:FieldSave['map']='bay',{mirror}:{mirror?:(b:Bay,p:Explorer)=>Hand}={}){
  const bay=await freshBay()
  bay.mirror=!!mirror
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document')
  const hooks=registerHooks({load(url,context,nextLoad){
    if(url.endsWith('.webp?inline'))return {format:'module',source:'export default ""',shortCircuit:true}
    return nextLoad(url,context)
  }})
  const areas:Station[]=[]
  let start:Site
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement,createElementNS:createElement,fonts:{check:()=>true}}})
  try{
    const {populate}=await import('../src/population.ts')
    const {parts,points}=populate(bay,map)
    areas.push(...parts)
    start=points[0]
  }catch(error){
    bay.dispose()
    throw error
  }finally{
    hooks.deregister()
    if(descriptor)Object.defineProperty(globalThis,'document',descriptor)
    else Reflect.deleteProperty(globalThis,'document')
  }
  bay.surroundings.push(...areas)
  bay.loads.prepare(bay.pieces)
  const player=new Explorer(bay,start.pos)
  const hand=mirror?mirror(bay,player):new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const controls=neutral()
  player.teleport(vec(start.pos),start.yaw,map==='bay'?-.073:start.pitch)
  bay.onStep=()=>{player.view(1);player.step(controls);hand.step()}
  const world:World={id:map,bay,player,hand,timeline,controls,remote:!!mirror,ear:0,looks:[],
    play(){},
    stopInput(all=true){
      Object.assign(controls,neutral())
      hand.firing=false
      hand.charge=-1
      hand.release()
      player.grapple=undefined
      timeline.finish()
      for(const p of timeline.others)if(all||!p.online)p.stop()
    }}
  bay.emit=e=>{world.play(e);world.onEffect?.(e)}
  const tick=(afterPhysics?:()=>void)=>{
    bay.step()
    afterPhysics?.()
    player.view(1)
    for(const area of areas)area.update(bay.time,STEP,player.eye,bay.settings.night)
  }
  const aim=(point:XYZ)=>{
    const target=vec(point).sub(player.eye)
    player.yaw=Math.atan2(-target.x,-target.z)
    player.pitch=Math.atan2(target.y,Math.hypot(target.x,target.z))
    player.view(1)
    hand.target()
  }
  // A mirror never steps.
  if(!mirror)tick()
  return Object.assign(world,{areas,tick,aim})
}

export function verifySnapshot(saved:Snapshot,live:Snapshot){
  assert.deepEqual(live.pilot,saved.pilot)
  const {bodies:before,ties:links,...world}=saved.world
  const {bodies:after,ties,...restored}=live.world
  assert.deepEqual(restored,world)
  assert.deepEqual(new Map(ties.map(t=>[t.id,t])),new Map(links.map(t=>[t.id,t])))
  const byId=new Map(after.map(b=>[b.spec.id,b]))
  assert.equal(byId.size,before.length)
  for(const {spec,state} of before){
    const body=byId.get(spec.id)
    assert.deepEqual(body?.spec,spec)
    // Setting a Rapier orientation can renormalize its float32 components.
    assert.ok(body?.state.every((n,i)=>Math.abs(n-state[i])<.000002),`Restored body ${spec.id}`)
  }
}
