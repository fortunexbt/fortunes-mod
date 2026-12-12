import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Rail } from '../src/render/rail.ts'
import type { Optics } from '../src/render/optics.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, STEP, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { freshBay } from './scene.ts'

async function room(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay)
  const hand=new Hand(bay,player)
  const scene=new Timeline(bay,player,hand)
  bay.emit=e=>scene.cue(e)
  return scene
}

test('Review blends body, stride and wrapped heading without stepping the sandbox or consuming undo',async t=>{
  const source=await room(t),stage=await room(t)
  const {bay,user}=source
  const chair=bay.make('chair',vec([11,3,7]))
  user.teleport(vec([0,2,0]),Math.PI-.079)
  user.grounded=true
  user.stride=7
  source.record()
  source.edit()
  chair.body.setTranslation(vec([12,3,7]),true)
  chair.body.setRotation(heading(.678),true)
  user.position.x+=1.2
  user.yaw=-Math.PI+.079
  user.stride=7.6
  bay.time=STEP*4
  source.record()
  const before=source.snapshot()
  const clip=source.review()
  assert.equal(clip.length,4*STEP)
  const middle=clip.seek(stage,2*STEP)
  const p=stage.bay.pieces.get(chair.spec.id)
  assert.ok(p)
  assert.equal(middle.alpha,.5)
  assert.ok(Math.abs(stage.user.yaw-Math.PI)<1e-6)
  assert.equal(stage.user.stride,7.3)
  assert.ok(stage.user.grounded)
  assert.equal(stage.user.eye.x,.6)
  assert.equal(p.previous.x,11)
  assert.equal(p.body.translation().x,12)
  assert.ok(v(p.body.translation()).lerp(p.previous,1-middle.alpha).distanceTo(vec([11.5,3,7]))<1e-6)
  for(const time of [39,0,-1,.014,.026,clip.length])clip.seek(stage,time)
  assert.deepEqual(source.snapshot(),before)
  assert.equal(source.duration,clip.length)
  assert.ok(source.undo())
  assert.equal(chair.body.translation().x,11)
})

test('Unrecorded tail, effect timing, retuning a camera and rewinding to a new branch',async t=>{
  const scene=await room(t),projection=await room(t)
  const {bay}=scene
  const lens=bay.make('camera',vec([0,3,-4]))
  lens.spec={...lens.spec,dial:7}
  lens.powered=true
  scene.record()
  bay.time=2*STEP
  bay.effect('clink',vec([1,0,1]))
  bay.time=4*STEP
  scene.record()
  bay.time=6*STEP
  lens.spec={...lens.spec,dial:2}
  bay.effect('splash',vec([4,1,-1]))
  const clip=scene.review()
  assert.deepEqual(clip.channels,[2,7])
  assert.equal(clip.length,6*STEP)
  const heard:string[]=[]
  for(let i=0;i<6;i++)clip.cues(i*STEP,(i+1)*STEP,e=>heard.push(e.kind))
  assert.deepEqual(heard,['clink','splash'])
  clip.seek(projection,0)
  assert.equal(projection.bay.circuits.source(7)?.spec.id,lens.spec.id)
  clip.seek(projection,clip.length)
  assert.equal(projection.bay.circuits.source(2)?.spec.id,lens.spec.id)
  assert.ok(scene.begin())
  scene.seek(.2)
  scene.finish()
  bay.time+=.1
  bay.effect('ring',vec([0,1,1]))
  assert.deepEqual(scene.review().effects.map(c=>c.event.kind),['ring'])
  assert.deepEqual(clip.effects.map(c=>c.event.kind),['clink','splash'])
  assert.ok(!JSON.stringify(scene.save()).includes('effects'))
})

test('Both drivers, forklift lift and dive remain isolated while replaying out of order',async t=>{
  const scene=await room(t),projection=await room(t)
  const {bay,user}=scene
  scene.split(true)
  const guest=scene.guest
  assert.ok(guest)
  const car=bay.make('buggy',vec([5,1,5]))
  const lift=bay.make('forklift',vec([-5,1,-5]))
  user.enter(car)
  guest.player.enter(lift)
  const ride=user.fleet.current
  assert.ok(ride&&lift.fork)
  bay.time=1
  ride.spin=1
  ride.wheels[0].spin=1
  scene.record()
  bay.time+=4*STEP
  ride.spin=2
  ride.wheels[0].spin=2
  lift.fork.reset([1.2,-.12,.3,.2,0])
  scene.record()
  bay.time+=4*STEP
  assert.ok(guest.player.dive('auditor'))
  const saved=scene.snapshot(),clip=scene.review()
  clip.seek(projection,1+2*STEP)
  assert.equal(projection.user.fleet.driver,car.spec.id)
  assert.equal(projection.guest?.player.fleet.driver,lift.spec.id)
  assert.ok(Math.abs((projection.user.fleet.current?.wheels[0].spin??0)-1.5)<.00001)
  assert.ok(Math.abs(projection.guest?.player.fleet.current?.p.fork?.prevHeight??-3)<.03)
  clip.seek(projection,clip.length)
  assert.equal(projection.guest?.player.tumble,guest.player.tumble)
  clip.seek(projection,.01)
  assert.equal(projection.guest?.player.tumble,0)
  assert.equal(user.fleet.current,ride)
  assert.deepEqual(scene.snapshot(),saved)
})

test('Replays stop at eighteen seconds and avoid travelling between teleports',async t=>{
  const scene=await room(t),stage=await room(t)
  scene.user.teleport(vec([3,5,7]))
  for(let i=0;i<355;i++){
    scene.bay.time=i*4*STEP
    scene.record()
  }
  scene.user.teleport(vec([249,5,7]))
  scene.bay.time+=STEP
  const clip=scene.review()
  assert.ok(clip.length<=18&&clip.length>17.9)
  clip.seek(stage,clip.length-STEP*.5)
  assert.equal(stage.user.eye.x,249)
})

test('The camera path eases between marks, respects the lens, clamps outside, replaces and removes keys',()=>{
  const rig={camera:new PerspectiveCamera(38),focus:6,aperture:1} as Optics
  const rail=new Rail()
  for(const [t,x] of [[1,2],[5,11],[2,12]]){
    rig.camera.position.set(x,0,x)
    rig.camera.fov=30+10*t
    rig.camera.quaternion.copy(heading(t*.6))
    rig.focus=t*2
    rail.mark(t,rig)
  }
  assert.deepEqual(rail.marks.map(m=>m.time),[1,2,5])
  for(let i=-1;i<=180;i++){
    const t=i/30
    rail.apply(t,rig)
    assert.ok(rig.camera.position.x>=2-1e-6&&rig.camera.position.x<=12+1e-6)
    if(t>2)assert.ok(rig.camera.position.x>=11-1e-6)
    assert.ok(Math.abs(rig.camera.quaternion.length()-1)<1e-6)
  }
  rail.apply(1.5,rig)
  assert.equal(rig.camera.fov,45)
  assert.equal(rig.focus,3)
  rail.mark(1.997,rig)
  assert.equal(rail.marks.length,3)
  rail.apply(2,rig)
  assert.equal(rig.camera.fov,45)
  rail.remove(2)
  assert.equal(rail.marks.length,2)
  rail.apply(99,rig)
  assert.equal(rig.camera.position.x,11)
})
