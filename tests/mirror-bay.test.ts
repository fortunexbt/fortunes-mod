import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, type Vector3 } from 'three'
import { scene } from './scene.ts'
import { construct } from '../src/sim/assembly.ts'
import type { Item } from '../src/sim/catalog.ts'
import { Hand } from '../src/sim/hand.ts'
import { down, heading, randomStream, up, v, vec } from '../src/sim/kit.ts'
import type { Piece } from '../src/sim/types.ts'

// Mirrors only write poses and settle. Queries must still see every move.
test('a mirror bay follows a heavy host by pose writes and one tiny settle',async t=>{
  Math.random=randomStream(4242)
  const host=await scene('district')
  t.after(()=>host.bay.dispose())
  const mirror=await scene('district',{mirror:(b,p)=>new Hand(b,p)})
  t.after(()=>mirror.bay.dispose())
  const {bay,player,controls}=host
  const m=mirror.bay
  assert.ok(m.mirror)
  m.restore(bay.capture())
  m.settle()

  const fwd=()=>vec([-Math.sin(player.yaw),0,-Math.cos(player.yaw)])
  const spot=(d:number,side=0,h=3)=>{
    const f=fwd(),r=vec([-f.z,0,f.x])
    const p=player.position.clone().addScaledVector(f,d).addScaledVector(r,side)
    const hit=bay.cast(p.clone().addScaledVector(up,25),down,80)
    p.y=(hit?.point.y??p.y)+h
    return p
  }
  const drops:Item[]=['crate','ball','monitor','chair','melon','bottle','toilet','cart']
  const written=new Map<number,{p:Vector3;q:Quaternion}>()
  let moved=0,checked=0,drift=0
  const own=(p:Piece)=>(c:{parent():{handle:number}|null})=>c.parent()?.handle===p.body.handle
  for(let i=0;i<=200;i++){
    if(i===2)construct(bay,'tower',spot(14,0,.05))
    if(i===4)construct(bay,'dominoes',spot(9,5,.05))
    if(i===6)construct(bay,'cradle',spot(9,-6,.05))
    if(i===10)construct(bay,'wagon',spot(7,-2,2.5),heading(player.yaw))
    if(i>=12&&i%18===0)bay.make(drops[(i/18)%drops.length],spot(5+(i%5),((i*7)%9)-4,5),heading(i*.3,.4))
    if(i===40)bay.chaos.trigger(bay.make('puck',spot(12,2,.4)))
    if(i>=90&&i<=150&&i%10===0)bay.chaos.cast(0,player.eye.clone(),spot(14,0,1.5).sub(player.eye).normalize())
    if(i===170)bay.chaos.trigger(bay.make('shock',spot(13,-1,.6)),.5)
    controls.forward=i<150?1:0
    host.tick()
    if(i%2)continue

    const w=bay.capture()
    const live=new Set(w.bodies.map(b=>b.spec.id))
    for(const p of [...m.pieces.values()])if(!live.has(p.spec.id))m.remove(p)
    const hits=new Map<number,boolean>()
    const fresh:number[]=[]
    for(const b of w.bodies){
      const s=b.state,id=b.spec.id,p=m.pieces.get(id)
      const pose={p:vec([s[0],s[1],s[2]]),q:new Quaternion().fromArray(s,3)}
      if(!p||p.spec!==b.spec||p.body.isFixed()!==!!s[15]){
        m.adopt(b)
        written.set(id,pose)
        continue
      }
      if(s[15])continue
      const last=written.get(id)
      if(last?.p.equals(pose.p)&&last.q.equals(pose.q))continue
      p.body.setTranslation(pose.p,false)
      p.body.setRotation(pose.q,false)
      p.previous.copy(pose.p)
      p.prevRot.copy(pose.q)
      written.set(id,pose)
      fresh.push(id)
      const h=bay.pieces.get(id)
      if(h)hits.set(id,bay.cast(pose.p,down,.05,undefined,own(h))?.piece===h)
    }
    m.adoptLists({ties:w.ties,marks:w.marks,hits:w.hits,events:w.waves.events,settings:w.settings})
    m.settle()
    for(const b of w.bodies)if(b.state[16]&&!b.state[15])m.pieces.get(b.spec.id)?.body.sleep()
    m.seek(w.time)
    for(const id of fresh){
      const p=m.pieces.get(id)
      assert.ok(p)
      moved++
      const at=written.get(id)?.p
      if(at)drift=Math.max(drift,at.distanceTo(p.body.translation()))
      if(!hits.get(id))continue
      checked++
      assert.equal(m.cast(v(p.body.translation()),down,.05,undefined,own(p))?.piece?.spec.id,id,`Body ${id} at tick ${i}`)
    }
  }
  assert.ok(moved>500,`only ${moved} writes`)
  assert.ok(checked>moved*.5)
  assert.ok(drift<=1e-5,`drift ${drift}`)
  assert.equal(m.pieces.size,bay.pieces.size)
  assert.equal(m.ties.size,bay.ties.size)
  assert.equal(m.world.impulseJoints.len(),0)
  for(const p of m.pieces.values()){
    if(!p.body.isDynamic())continue
    assert.equal(v(p.body.linvel()).length(),0)
    assert.equal(v(p.body.angvel()).length(),0)
  }

  // A predicted pilot walks into crates without pushing them.
  const pilot=mirror.player
  pilot.predicted=true
  assert.ok(!pilot.controller.applyImpulsesToDynamicBodies())
  const crates=[0,1,2].map(k=>m.make('crate',pilot.position.clone().add(pilot.direction.clone().setY(0).normalize().multiplyScalar(2.2)).add(vec([k*1.3-1.3,.2,0]))))
  m.settle()
  const before=crates.map(c=>v(c.body.translation()))
  const walk={forward:1,side:0,jump:false,sprint:true,down:false,brake:false}
  for(let i=0;i<40;i++){
    pilot.view(1)
    pilot.step(walk)
    m.settle()
  }
  for(const [k,c] of crates.entries())assert.equal(v(c.body.translation()).distanceTo(before[k]),0)

  const marks=m.marks
  m.mark('scorch',pilot.position,up,2)
  assert.equal(m.marks,marks)
  const heard:string[]=[]
  mirror.onEffect=e=>heard.push(e.kind)
  m.muted=true
  m.effect('spark',pilot.position)
  m.muted=false
  assert.deepEqual(heard,[])
  m.effect('spark',pilot.position)
  assert.deepEqual(heard,['spark'])
})
