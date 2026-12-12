import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Box3, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { avion, avionEye, poseAvion } from '../src/objects/avion.ts'
import { hub } from '../src/objects/avionFrame.ts'
import { CameraRig } from '../src/render/camera.ts'
import type { Optics } from '../src/render/optics.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { forward, heading, quat, right, STEP, up, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { type Controls, neutral } from '../src/sim/types.ts'
import { validSave } from '../src/storage.ts'
import { freshBay, verifySnapshot } from './scene.ts'

async function strip(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([1300,1.3,1300],[0,-.65,0])
  const player=new Explorer(bay,[-26,.92,119]),hand=new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const plane=bay.make('avion',vec([-24,1.19,116]),heading(0,.19))
  player.enter(plane)
  const ride=player.fleet.current
  assert.ok(ride)
  const controls=neutral()
  bay.onStep=()=>player.step(controls)
  const step=(frames:number,input:Partial<Controls>={},after?:()=>void)=>{
    Object.assign(controls,neutral(),input)
    for(let i=0;i<frames;i++){
      bay.step()
      after?.()
    }
  }
  step(90)
  return {bay,player,hand,timeline,plane,body:plane.body,ride,step}
}

test('A taildragger needs a ground roll. A diagonal stick can lift off, bank and turn',async t=>{
  const {body,ride,step}=await strip(t)
  assert.equal(ride.ground,3)
  assert.ok(Math.abs(body.mass()-735)<.01)
  assert.equal(body.numColliders(),11)
  const stick=Math.SQRT1_2
  step(120,{forward:stick,jump:true})
  assert.ok(ride.ground&&ride.speed>8&&ride.speed<15)
  assert.ok(body.translation().y<1.4&&ride.wheels[0].spin< -10)
  step(570,{forward:stick})
  assert.ok(!ride.ground&&body.translation().y>13&&ride.air>4)
  const at=v(body.translation())
  step(270,{forward:stick,side:stick})
  assert.ok(body.translation().x>at.x+35&&ride.yaw< -1.04)
  assert.ok(v(right).applyQuaternion(body.rotation()).y< -.47)
  assert.ok(body.translation().y>at.y)
})

test('Saved flight branches in both directions. Rewinding restores the pilot and repeats the maneuver',async t=>{
  const {player,timeline,step,body}=await strip(t)
  step(600,{forward:1})
  player.cockpit=true
  const save=timeline.save('campo')
  assert.ok(validSave(save))
  const start=v(body.translation())
  timeline.reset(save.data)
  verifySnapshot(save.data,timeline.snapshot())
  const fly=(side:number)=>{
    step(96,{forward:1,side},()=>timeline.record())
    const ride=player.fleet.current
    assert.ok(ride)
    assert.equal(ride.p.spec.item,'avion')
    assert.ok(player.cockpit)
    const b=ride.p.body
    const bank=v(right).applyQuaternion(b.rotation()).y
    assert.ok(side*bank< -.63&&side*ride.yaw< -.59)
    assert.ok((b.translation().x-start.x)*side>7)
    return {pos:v(b.translation()),vel:v(b.linvel()),rot:quat(b.rotation())}
  }
  const first=fly(1)
  assert.ok(timeline.begin())
  timeline.seek(96*STEP+.01)
  timeline.finish()
  verifySnapshot(save.data,timeline.snapshot())
  const again=fly(1)
  assert.ok(first.pos.distanceTo(again.pos)<.002)
  assert.ok(first.vel.distanceTo(again.vel)<.002&&first.rot.angleTo(again.rot)<.001)
  timeline.reset(save.data)
  const left=fly(-1)
  assert.ok(left.pos.distanceTo(first.pos)>17)
})

test('Power, glide, commanded descent and coordinated recovery each have distinct flight paths',async t=>{
  const {player,body,timeline,step}=await strip(t)
  step(600,{forward:1})
  const level=timeline.snapshot()
  const y=body.translation().y
  const run=(input:Partial<Controls>)=>{
    timeline.reset(level)
    step(146,input)
    const ride=player.fleet.current
    assert.ok(ride&&!ride.ground)
    return {y:ride.p.body.translation().y,speed:ride.speed,vertical:ride.p.body.linvel().y}
  }
  const glide=run({}),dive=run({forward:1,down:true}),climb=run({forward:1,jump:true,sprint:true})
  assert.ok(glide.y<y-5&&glide.speed>17&&glide.vertical< -2)
  assert.ok(dive.y<glide.y-2&&dive.speed>glide.speed+4)
  assert.ok(climb.y>y+17&&climb.vertical>8)
  const aircraft=player.fleet.current?.p.body
  assert.ok(aircraft)
  let radius=0,ceiling=0,back=false
  step(2520,{forward:1,sprint:true,jump:true},()=>{
    const p=aircraft.translation()
    const r=Math.hypot(p.x,p.z)
    assert.ok(p.y>23&&v(up).applyQuaternion(aircraft.rotation()).y>.45)
    if(radius>248&&r<166)back=true
    radius=Math.max(radius,r)
    ceiling=Math.max(ceiling,p.y)
  })
  assert.ok(radius<366&&back&&ceiling>152&&ceiling<174)
})

test('The pilot looks through the windscreen. Surfaces, instruments and propeller move independently on cloned airframes',async t=>{
  const {bay,player,hand,ride,body,step}=await strip(t)
  const model=avion(),other=avion(0x548962)
  const bounds=new Box3().setFromObject(model,true),size=bounds.getSize(new Vector3())
  assert.ok(size.x>9.5&&size.x<9.67&&size.z>6.1&&size.y>2.8)
  const original=model.getObjectByName('airframe')?.children[0]
  const clone=other.getObjectByName('airframe')?.children[0]
  assert.ok(original instanceof Mesh&&clone instanceof Mesh)
  assert.equal(original.geometry,clone.geometry)
  assert.notEqual(original.material,clone.material)
  step(600,{forward:1})
  step(84,{forward:1,side:1})
  poseAvion(model,ride)
  const part=(name:string)=>{
    const node=model.getObjectByName(name)
    assert.ok(node,name)
    assert.ok(node.quaternion.toArray().every(Number.isFinite),name)
    return node
  }
  assert.equal(part('propeller').rotation.z,ride.spin-.76)
  assert.equal(other.getObjectByName('propeller')?.rotation.z,-.76)
  assert.ok(part('propeller').position.distanceTo(vec(hub))<1e-5)
  assert.equal(part('aileronL').rotation.x,-part('aileronR').rotation.x)
  assert.ok(part('rudder').rotation.y>.19&&part('yoke').rotation.z< -.2)
  assert.ok(Math.abs(part('elevator').rotation.x)<.321&&part('throttle').rotation.x< -.59)
  assert.ok(part('air').rotation.z<0&&part('rpm').rotation.z< -1.4)
  assert.ok(part('alt').rotation.z<2&&part('compass').rotation.z< -.5)
  const camera=new PerspectiveCamera(76,16/9,.025,740),rig=new CameraRig({camera} as Optics)
  const view=()=>rig.play({player,hand,bay},1,STEP,{motion:1,fov:76,thirdPerson:false})
  view()
  assert.ok(camera.position.distanceTo(v(body.translation()))>9.8)
  player.cockpit=true
  view()
  const cabin=v(camera.position).sub(body.translation()).applyQuaternion(quat(body.rotation()).invert())
  assert.ok(cabin.distanceTo(vec(avionEye))<1e-5)
  const sight=forward.clone().applyQuaternion(camera.quaternion).applyQuaternion(quat(body.rotation()).invert())
  assert.ok(sight.y< -.15&&sight.y> -.22&&Math.abs(sight.x)<.001)
  model.position.copy(body.translation())
  model.quaternion.copy(body.rotation())
  camera.updateMatrixWorld()
  for(const name of ['alt','rpm','air','compass']){
    const dial=part(name).getWorldPosition(new Vector3()).project(camera)
    assert.ok(Math.abs(dial.x)<.84&&dial.y> -.93&&dial.y< -.35&&Math.abs(dial.z)<1)
  }
})
