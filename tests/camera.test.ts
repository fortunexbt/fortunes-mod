import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { CameraRig } from '../src/render/camera.ts'
import type { Optics } from '../src/render/optics.ts'
import { STEP } from '../src/sim/kit.ts'
import { trials } from '../src/sim/routes.ts'
import { Trials } from '../src/sim/trials.ts'
import { scene } from './scene.ts'

test('the chase camera keeps the road visible from the summit through the ski jump',async t=>{
  const view=await scene('alpine')
  const {bay,player,hand,timeline,controls}=view
  t.after(()=>bay.dispose())
  const camera=new PerspectiveCamera(65,16/9,.035,900)
  const rig=new CameraRig({camera} as Optics)
  const run=new Trials(bay,player,hand,timeline,timeline.snapshot())
  const prev=new Vector3()
  run.start(trials.findIndex(t=>t.id==='ski'))
  const update=()=>run.step()
  for(let i=0;i<30;i++)view.tick(update)
  run.go()
  controls.forward=1
  const ride=player.fleet.current
  assert.ok(ride)
  for(let i=0;i<438;i++){
    view.tick(update)
    rig.play(view,1,STEP,{motion:.56,fov:66,thirdPerson:false})
    if(i)assert.ok(prev.distanceTo(camera.position)<1,`Camera jumped on frame ${i}`)
    prev.copy(camera.position)
    assert.ok(camera.position.distanceTo(ride.p.body.translation())>5.8,`Rear bodywork obscured the road on frame ${i}`)
    if(i>188&&i<306)assert.ok(player.pitch<-.59,`Lost sight of the ramp on frame ${i}`)
  }
  assert.equal(run.score,2)
})
