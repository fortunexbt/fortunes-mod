import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { scene } from './scene.ts'
import { construct } from '../src/sim/assembly.ts'
import { swatches, v, vec, type XYZW } from '../src/sim/kit.ts'
import type { Partner } from '../src/sim/partner.ts'
import type { Effect, Piece } from '../src/sim/types.ts'

async function crewed(t:TestContext,online=true){
  const s=await scene('bay')
  t.after(()=>s.bay.dispose())
  const {bay,timeline}=s
  const base=bay.onStep
  bay.onStep=()=>{
    base()
    for(const p of timeline.others)p.step()
  }
  const crew=[1,2,3].map(i=>timeline.seat(i,true,online)).filter((p):p is Partner=>!!p)
  const effects:Effect[]=[]
  s.onEffect=e=>effects.push(e)
  const run=(n:number)=>{
    for(let i=0;i<n;i++){s.tick();timeline.record()}
  }
  return {...s,crew,effects,run}
}
const face=(p:Partner,at:{x:number;y:number;z:number})=>{
  const d=v(at).sub(p.player.eye)
  p.player.yaw=Math.atan2(-d.x,-d.z)
  p.player.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
  p.player.view(1)
}

test('three partners take seats beside the host and walk on their own',async t=>{
  const {player,timeline,crew,run}=await crewed(t)
  assert.equal(crew.length,3)
  assert.deepEqual(timeline.others.map(p=>p.seat),[1,2,3])
  assert.equal(timeline.guest,crew[0])
  for(const [i,p] of crew.entries()){
    assert.ok(p.online)
    assert.ok(p.player.position.distanceTo(player.position)<6)
    for(const q of crew.slice(i+1))assert.ok(p.player.position.distanceTo(q.player.position)>.6)
  }
  const start=crew.map(p=>p.player.position.clone())
  for(const p of crew)p.controls.forward=1
  run(40)
  for(const [i,p] of crew.entries())assert.ok(p.player.position.distanceTo(start[i])>2,`Seat ${p.seat} did not walk`)
  timeline.seat(2,false)
  assert.equal(timeline.seats[2],undefined)
  assert.equal(timeline.others.length,2)
})

test('snapshots carry the crew, saves leave online seats behind, and rewind restores them',async t=>{
  const {timeline,crew,run}=await crewed(t)
  const [,second,third]=crew
  run(10)
  const frame=timeline.snapshot()
  assert.ok(frame.guest)
  assert.equal(frame.crew?.length,2)
  assert.deepEqual(frame.crew?.[1]?.location,third.player.position.toArray())
  const saved=timeline.snapshot(true)
  assert.equal(saved.guest,undefined)
  assert.equal(saved.crew,undefined)
  assert.equal(timeline.save().data.crew,undefined)
  third.controls.forward=1
  run(30)
  assert.ok(third.player.position.distanceTo(vec(frame.crew?.[1]?.location??[0,0,0]))>1)
  timeline.reset(frame)
  assert.ok(third.player.position.distanceTo(vec(frame.crew?.[1]?.location??[0,0,0]))<1e-6)

  // A seat taken after the frame regroups beside the host on rewind.
  timeline.seat(3,false)
  timeline.reset()
  second.controls.forward=1
  run(30)
  const before=second.player.position.clone()
  second.controls.forward=0
  run(4)
  const late=timeline.seat(3,true,true)
  assert.ok(late)
  late.player.teleport(vec([0,30,0]),0,0,true)
  run(20)
  assert.ok(timeline.begin())
  timeline.seek(.6)
  timeline.finish()
  assert.ok(second.player.position.distanceTo(before)<2.5)
  assert.ok(late.player.position.distanceTo(timeline.user.position)<6)
  assert.ok(!late.player.flying)
})

test('couch split screen still adds and removes the second pilot',async t=>{
  const {bay,timeline}=await crewed(t,false)
  for(const i of [3,2,1])timeline.seat(i,false)
  assert.equal(bay.chaos.guests.size,0)
  timeline.split(true)
  assert.ok(timeline.guest)
  assert.ok(!timeline.guest.online)
  assert.equal(bay.chaos.guests.get(timeline.guest.player),1)
  assert.equal(timeline.user.fleet.crew.size,1)
  timeline.split(false)
  assert.equal(timeline.guest,undefined)
  assert.equal(bay.chaos.guests.size,0)
  assert.equal(timeline.user.fleet.crew.size,0)
  assert.equal(timeline.hand.team.size,0)
})

test('the host fleet leaves a crew ride alone and every seat sees it taken',async t=>{
  const {bay,player,crew,run}=await crewed(t)
  const third=crew[2]
  const [lift]=construct(bay,'forklift',third.player.position.clone().add(vec([4,1.4,0])))
  run(20)
  assert.ok(lift.fork)
  third.player.enter(lift)
  assert.equal(third.player.fleet.driver,lift.spec.id)
  assert.ok(player.fleet.occupied(lift.spec.id))
  assert.ok(crew[0].player.fleet.occupied(lift.spec.id))
  assert.ok(!third.player.fleet.occupied(lift.spec.id))
  const fork=lift.fork,step=fork.step.bind(fork),seen:boolean[]=[]
  fork.step=c=>{seen.push(c.jump);step(c)}
  third.controls.jump=true
  run(3)
  assert.deepEqual(seen,[true,true,true])
})

test('a teammate can help up any tumbling seat and waves shake each partner separately',async t=>{
  const {bay,hand,player,crew,effects,run,timeline}=await crewed(t)
  const second=crew[1]
  assert.ok(second.player.dive('auditor'))
  run(30)
  const hips=bay.pieces.get(second.player.tumble)
  assert.ok(hips)
  assert.equal(hand.teammate(second.player.tumble),second.hand)
  assert.equal(crew[2].hand.teammate(second.player.tumble),second.hand)
  assert.equal(hand.personAction(hips),'Help up')
  second.player.recover()
  assert.notEqual(hand.personAction(hips),'Help up')

  effects.length=0
  const at=player.position.clone().add(vec([0,0,-9]))
  bay.chaos.trigger(bay.make('shock',at))
  run(60)
  const shocks=effects.filter(e=>e.kind==='aftershock')
  for(const p of timeline.others)assert.equal(shocks.filter(e=>e.ear===p.seat).length,1,`Seat ${p.seat}`)
  assert.equal(shocks.filter(e=>e.ear===0).length,1)
  assert.equal(shocks.length,4)
})

test('Partner.act places, throws, dives and adopts a close stamp like a local player',async t=>{
  const {bay,crew,effects,run}=await crewed(t)
  const p=crew[0]
  const count=bay.pieces.size
  bay.deed=7
  p.act({verb:'spawn',item:'crate'})
  assert.ok(p.hand.stamp)
  p.act({verb:'primary'})
  bay.deed=undefined
  assert.equal(bay.pieces.size,count+1)
  const spawn=effects.find(e=>e.kind==='spawn')
  assert.equal(spawn?.by,1)
  assert.equal(spawn?.act,7)
  const crate=[...bay.pieces.values()].at(-1)
  assert.equal(crate?.spec.item,'crate')
  run(30)

  // Footsteps inside a partner's tick carry the seat but no deed.
  effects.length=0
  p.controls.forward=1
  run(40)
  p.controls.forward=0
  const step=effects.find(e=>e.kind==='foot'&&e.by===1)
  assert.ok(step)
  assert.equal(step.act,undefined)
  assert.ok(effects.every(e=>e.act===undefined))

  assert.ok(crate)
  face(p,crate.body.translation())
  p.act({verb:'primary'})
  assert.equal(p.hand.held,crate)
  p.act({verb:'throw'})
  assert.equal(p.hand.held,undefined)
  assert.ok(v(crate.body.linvel()).length()>20)
  assert.equal(p.hand.lock,undefined)

  p.look={avatar:'auditor',outfit:2}
  assert.deepEqual(p.act({verb:'stunt'}),{clear:true})
  assert.ok(p.player.tumbling)
  const body=[...bay.pieces.values()].filter(x=>x.spec.human?.actor===p.player.tumble)
  assert.ok(body.length>1)
  assert.ok(body.every(x=>x.spec.human?.job==='auditor'))
  assert.ok(body.some(x=>x.spec.tint===swatches[2]))
  p.act({verb:'stunt'})
  assert.ok(!p.player.tumbling)
  run(10)

  const place=(shift:number,turn:number)=>{
    p.act({verb:'spawn',item:'crate'})
    const s=p.hand.stamp
    assert.ok(s)
    p.player.view(1)
    p.hand.target()
    const point=s.point.clone(),rotation=s.rotation.clone()
    const at=point.clone().add(vec([shift,0,0]))
    const rot=rotation.clone().multiply(new Quaternion().setFromAxisAngle(vec([0,1,0]),turn))
    const made:Piece[]=[]
    bay.onMake=x=>made.push(x)
    p.act({verb:'primary',place:{at:at.toArray(),rot:rot.toArray() as XYZW}})
    bay.onMake=undefined
    assert.equal(made.length,1)
    const [piece]=made
    run(1)
    return {piece,point,rotation,at,rot}
  }
  const near=place(.5,.15)
  assert.ok(v(near.piece.body.translation()).distanceTo(near.at)<.05)
  assert.ok(near.piece.prevRot.angleTo(near.rot)<.05)
  const far=place(1,0)
  assert.ok(v(far.piece.body.translation()).distanceTo(far.point)<.05)
  const twisted=place(0,.3)
  assert.ok(twisted.piece.prevRot.angleTo(twisted.rotation)<.05)
})
