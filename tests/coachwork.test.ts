import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3 } from 'three'
import { dressWagon, wagon, wagonPart } from '../src/objects/wagon.ts'
import { panels, panes } from '../src/objects/wagonPanels.ts'
import { fromLocal } from '../src/sim/bay.ts'
import { catalog, parts } from '../src/sim/catalog.ts'
import { coachShapes, damageCoach } from '../src/sim/coachwork.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, rotation, up, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { validSave } from '../src/storage.ts'
import { freshBay } from './scene.ts'

test('Wagon glass breaks at the struck pane, once, in vehicle space',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const car=bay.make('wagon',vec([18,4,8]),heading(1.33,.16,.3))
  const original=car.spec
  for(const [i,pane] of panes.entries()){
    const center=pane.corners.reduce((sum,c)=>sum.add(vec(c)),v()).multiplyScalar(.25)
    const point=fromLocal(car,center)
    const impact=vec(pane.normal).negate().applyQuaternion(car.body.rotation())
    const before=car.spec
    damageCoach(bay,car,50,point,impact)
    assert.equal(car.spec,before)
    damageCoach(bay,car,370,point,impact)
    const after=car.spec
    assert.notEqual(after,before)
    assert.equal(after.panels,(before.panels??0)|(256<<i),pane.name)
    damageCoach(bay,car,370,point,impact)
    assert.equal(car.spec,after)
    assert.equal(bay.rubble.size,(i+1)*8)
  }
  assert.equal(original.panels,undefined)
  assert.equal(car.spec.panels,0xff00)
  const pilot=new Explorer(bay)
  const save=new Timeline(bay,pilot,new Hand(bay,pilot)).save()
  assert.ok(validSave(JSON.parse(JSON.stringify(save))))
  for(const piece of bay.pieces.values())if(piece!==car){
    assert.equal(piece.spec.material,'glass')
    assert.ok(piece.spec.triangles?.length)
    assert.ok(piece.body.mass()>0)
    assert.ok(v(piece.body.linvel()).length()>0)
  }
})

test('A side impact releases one empty door, preserving color, motion and rewind history',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const q=heading(Math.PI/2),tint=0x456875
  const car=bay.make('wagon',vec([0,5,0]),q,tint)
  car.body.setLinvel(vec([9,0,0]),true)
  const intact=bay.capture()
  const point=fromLocal(car,vec([-.89,-.14,-.28]))
  const dir=vec([1,0,0]).applyQuaternion(q)
  damageCoach(bay,car,2900,point,dir)
  assert.equal(car.spec.panels,0x101)
  assert.equal(intact.bodies[0].spec.panels,undefined)
  assert.equal(bay.rubble.size,8)
  const door=[...bay.pieces.values()].find(p=>p.spec.item==='estateFL')
  assert.ok(door)
  assert.equal(door.spec.tint,tint)
  assert.ok(door.body.isDynamic())
  const colliders=Array.from({length:door.body.numColliders()},(_,i)=>door.body.collider(i))
  assert.equal(colliders.length,5)
  const window=fromLocal(door,vec([.125,.3,.04]))
  const leaf=fromLocal(door,vec([.055,-.2,0]))
  assert.ok(colliders.every(c=>!c.containsPoint(window)))
  assert.ok(colliders.some(c=>c.containsPoint(leaf)))
  assert.ok(Math.abs(door.body.linvel().x-9)<.001)
  assert.ok(door.body.linvel().z>1)
  assert.ok(door.body.angvel().x!==0)
  damageCoach(bay,car,2900,point,dir)
  assert.equal(bay.pieces.size,10)
  const damaged=JSON.parse(JSON.stringify(bay.capture()))
  bay.restore(intact)
  assert.equal(bay.pieces.size,1)
  assert.equal(bay.pieces.get(car.spec.id)?.spec.panels,undefined)
  bay.restore(damaged)
  assert.equal(bay.pieces.get(car.spec.id)?.spec.panels,0x101)
  assert.equal(bay.pieces.get(door.spec.id)?.spec.item,'estateFL')
  assert.equal(bay.rubble.size,8)
})

test('Roof impacts shear luggage, rear impacts release the rear bumper, landings spare the glass',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const car=bay.make('wagon',vec([0,5,0]))
  damageCoach(bay,car,7800,fromLocal(car,vec([0,-.39,1.94])),up)
  assert.equal(car.spec.panels,undefined)
  damageCoach(bay,car,3700,fromLocal(car,vec([0,-.21,2.2])),vec([0,0,-1]))
  assert.equal(car.spec.panels,0x2040)
  car.body.setRotation(rotation([0,0,Math.PI]),true)
  damageCoach(bay,car,1800,fromLocal(car,vec([0,.81,.48])),up)
  assert.equal(car.spec.panels,0x20c0)
  const load=[...bay.pieces.values()].find(p=>p.spec.item==='estateLoad')
  assert.ok(load)
  assert.ok(Math.abs(load.body.translation().x)>1.4)
  assert.ok(Math.abs(load.body.linvel().x)>1)
})

test('Every hidden assembly matches its rigid body and dressWagon can restore any bit',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const body=wagon()
  assert.equal(wagonPart('wagon'),undefined)
  for(const [i,panel] of panels.entries()){
    const model=wagonPart(panel.id,0x486878)
    assert.ok(model)
    assert.equal(catalog.includes(panel.id),false)
    if(i<4)assert.equal(model.getObjectByName(panes[i].name),undefined)
    const bounds=new Box3().setFromObject(model,true)
    assert.ok(bounds.getCenter(v()).length()<.002,panel.id)
    assert.ok(bounds.getSize(v()).distanceTo(vec(parts[panel.id].size))<.003,panel.id)
    const shapes=coachShapes(panel.id)
    if(shapes){
      assert.ok(Math.abs(shapes.reduce((sum,[,mass])=>sum+mass,0)-1)<1e-6)
      const part=bay.make(panel.id,vec([0,i*3,0]))
      assert.ok(Math.abs(part.body.mass()-parts[panel.id].mass)<.002)
    }
  }
  const names=[...panels,...panes].map(p=>p.name)
  for(let i=0;i<names.length;i++){
    dressWagon(body,1<<i)
    for(const [j,name] of names.entries())assert.equal(body.getObjectByName(name)?.visible,i!==j,name)
  }
  dressWagon(body,0)
  for(const name of names)assert.equal(body.getObjectByName(name)?.visible,true,name)
})

test('A high-speed wall collision through Bay.step tears off front hardware and survives save and repair',async t=>{
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.settings.gravity=0
  bay.surface.box([12,8,.7],[0,5,-8])
  const car=bay.make('wagon',vec([0,5,0]))
  car.body.setLinvel(vec([0,0,-20]),true)
  for(let i=0;i<34&&!car.spec.panels;i++)bay.step()
  const cases=[...bay.pieces.values()].find(p=>p.spec.item==='estateLoad')
  assert.ok(cases)
  assert.ok(cases.body.linvel().z<-12)
  for(let i=0;i<18;i++)bay.step()
  const items=[...bay.pieces.values()].map(p=>p.spec.item)
  for(const name of ['estateNose','estateHood','estateLoad'])assert.equal(items.filter(item=>item===name).length,1,name)
  assert.equal(items.includes('estateTail'),false)
  assert.ok((car.spec.panels??0)&0x1000)
  assert.ok(bay.rubble.size>=8)
  const pilot=new Explorer(bay)
  const timeline=new Timeline(bay,pilot,new Hand(bay,pilot))
  const save=JSON.parse(JSON.stringify(timeline.save()))
  assert.ok(validSave(save))
  const previous=car.spec
  bay.repair(car)
  assert.equal(car.spec.panels,undefined)
  assert.ok(previous.panels)
  bay.restore(save.data.world)
  assert.equal(bay.pieces.get(car.spec.id)?.spec.panels,previous.panels)
  for(let i=0;i<8;i++)bay.step()
  assert.ok(validSave(JSON.parse(JSON.stringify(timeline.save()))))
})
