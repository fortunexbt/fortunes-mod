import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Box3, Mesh, Vector3 } from 'three'
import { launch, launchEye, launchWash, poseLaunch } from '../src/objects/launch.ts'
import { screwPoint } from '../src/objects/launchLines.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { forward, heading, right, up, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { type Controls, neutral } from '../src/sim/types.ts'
import { Fleet } from '../src/sim/vehicles.ts'
import { SEA_LEVEL } from '../src/world-contract.ts'
import { freshBay, verifySnapshot } from './scene.ts'

async function harbor(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const boat=bay.make('launch',vec([0,SEA_LEVEL+.1,0]))
  const fleet=new Fleet(bay)
  assert.ok(fleet.mount(boat))
  const ride=fleet.current
  assert.ok(ride)
  const controls=neutral()
  bay.onStep=()=>fleet.step(controls)
  const step=(frames:number,input:Partial<Controls>={})=>{
    Object.assign(controls,neutral(),input)
    for(let i=0;i<frames;i++)bay.step()
  }
  return {bay,boat,body:boat.body,fleet,ride,step}
}

test('An unoccupied inverted launch floats upright, even without a Fleet step',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.settings.rain=1
  const {body}=bay.make('launch',vec([0,SEA_LEVEL+.1,0]),heading(0,0,Math.PI))
  assert.ok(Math.abs(body.mass()-690)<.01)
  for(let i=0;i<270;i++)bay.step()
  assert.ok(v(up).applyQuaternion(body.rotation()).y>.94)
  assert.ok(Math.abs(body.translation().y-SEA_LEVEL)<.54)
  assert.ok(v(body.linvel()).length()<1)
})

test('Forward, steering and bank come from water contact. Space arrests headway and S backs down',async t=>{
  const {body,ride,step}=await harbor(t)
  assert.equal(ride.wheels.length,0)
  step(150,{forward:1})
  assert.ok(ride.speed>15&&body.translation().z< -23)
  step(86,{forward:1,side:1})
  assert.ok(ride.yaw< -.54&&body.linvel().x>5)
  assert.ok(v(right).applyQuaternion(body.rotation()).y< -.07)
  step(147,{jump:true})
  assert.ok(ride.speed<.8)
  step(130,{forward:-1})
  assert.ok(ride.reverse&&v(forward).applyQuaternion(body.rotation()).dot(body.linvel())< -5)
  const rate=body.angvel().y
  step(69,{forward:-1,side:1})
  assert.ok(body.angvel().y>rate+.17)
})

test('A launch clears a flooded kick ramp, loses thrust in the air, splashes down and keeps planing',async t=>{
  const {bay,body,ride,step}=await harbor(t)
  bay.make('ramp',vec([0,SEA_LEVEL+.1,-39]),heading(0),undefined,true)
  let splash=false,air=0,height=0
  bay.emit=event=>{if(event.kind==='splash'&&event.item==='launch')splash=true}
  for(let i=0;i<360;i++){
    step(1,{forward:1,sprint:true})
    if(!ride.ground)assert.ok(!ride.boosting)
    height=Math.max(height,body.translation().y-SEA_LEVEL)
    air=Math.max(air,ride.air)
  }
  assert.ok(height>2.7&&air>.4&&splash)
  assert.ok(ride.ground>.7&&ride.speed>20&&body.translation().z< -102)
  assert.ok(v(up).applyQuaternion(body.rotation()).y>.9)
})

test('A dry motor cannot drive, steer or throw a wake',async t=>{
  const {bay,body,ride,step}=await harbor(t)
  bay.surface.box([300,1,300],[0,-.5,0])
  body.setTranslation(vec([0,1,0]),true)
  step(135,{forward:1,sprint:true,side:1})
  assert.ok(!ride.ground&&!ride.boosting)
  assert.ok(Math.abs(body.translation().z)<.26&&Math.abs(ride.yaw)<.09)
  launchWash(ride,()=>assert.fail('wake on land'),()=>assert.fail('spray on land'))
})

test('The helm, gauges, outboard and wake agree with the drivetrain on each independently cloned launch',async t=>{
  const {ride,step}=await harbor(t)
  step(96,{forward:1,side:1})
  const model=launch(),other=launch(0x938271)
  poseLaunch(model,ride)
  assert.equal(model.getObjectByName('steering')?.rotation.z,ride.steer*3.1)
  assert.equal(model.getObjectByName('propeller')?.rotation.z,ride.spin)
  assert.ok(other.getObjectByName('propeller')?.rotation.z===0)
  assert.equal(model.getObjectByName('throttle')?.rotation.x,-.62)
  assert.ok((model.getObjectByName('knots')?.rotation.z??9)<1.5)
  assert.ok((model.getObjectByName('revs')?.rotation.z??9)<0)
  const actual=model.getObjectByName('propeller')?.getWorldPosition(new Vector3())
  assert.ok(actual&&actual.distanceTo(screwPoint(ride.steer))<.00001)
  assert.ok(new Box3().setFromObject(model,true).containsPoint(vec(launchEye)))
  const hull=model.getObjectByName('hull')?.children[0]
  const copy=other.getObjectByName('hull')?.children[0]
  assert.ok(hull instanceof Mesh&&copy instanceof Mesh)
  assert.equal(hull.geometry,copy.geometry)
  assert.notEqual(hull.material,copy.material)
  const wake:Vector3[]=[]
  launchWash(ride,(at,power)=>{if(power>.1)wake.push(at)},()=>{})
  assert.equal(wake.length,1)
  const stern=wake[0].sub(ride.p.previous).applyQuaternion(ride.p.prevRot.clone().invert())
  assert.ok(stern.z>2.5&&stern.x>0)
})

test('Righting at sea stays local and a restored launch remains drivable',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay,[5,.92,3])
  const hand=new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const boat=bay.make('launch',vec([81,SEA_LEVEL-.6,-61]),heading(.4,0,Math.PI))
  player.enter(boat)
  hand.flip()
  assert.ok(boat.body.translation().y>SEA_LEVEL)
  assert.equal(boat.body.translation().x,81)
  assert.equal(boat.body.translation().z,-61)
  const input={...neutral(),forward:1}
  bay.onStep=()=>player.step(input)
  for(let i=0;i<109;i++)bay.step()
  const snapshot=timeline.snapshot()
  for(let i=0;i<36;i++)bay.step()
  timeline.reset(snapshot)
  verifySnapshot(snapshot,timeline.snapshot())
  assert.equal(player.fleet.current?.p.spec.item,'launch')
  for(let i=0;i<45;i++)bay.step()
  assert.ok((player.fleet.current?.speed??0)>11)
})

test('Looking down from a swim puts the launch on the waterline and keeps it within reach to board',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([60,.4,60],[0,SEA_LEVEL-9,0])
  const player=new Explorer(bay)
  const hand=new Hand(bay,player)
  player.teleport(vec([0,SEA_LEVEL-.365,4]),.3,-1.47)
  player.view(1)
  bay.world.step()
  hand.placing('launch')
  assert.ok(hand.stamp)
  assert.ok(hand.stamp.point.y>SEA_LEVEL&&hand.stamp.point.y<SEA_LEVEL+.2)
  assert.ok(hand.stamp.point.distanceTo(player.position)>4)
  hand.primary()
  const boat=Array.from(bay.pieces.values())[0]
  assert.equal(boat.spec.item,'launch')
  for(let i=0;i<120;i++){
    bay.step()
    assert.ok(boat.body.translation().y<SEA_LEVEL+.65)
  }
  player.pitch=-.035
  player.view(1)
  hand.target()
  assert.equal(hand.interaction?.spec.id,boat.spec.id)
  hand.interact()
  assert.equal(player.fleet.current?.p,boat)
})
