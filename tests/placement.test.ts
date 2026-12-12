import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import { fromLocal, toLocal } from '../src/sim/bay.ts'
import { blueprint } from '../src/sim/blueprint.ts'
import { catalog, driveable } from '../src/sim/catalog.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, quat, up, v, vec } from '../src/sim/kit.ts'
import type { Piece } from '../src/sim/types.ts'
import { freshBay } from './scene.ts'

async function yard(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  bay.surface.box([130,1,130],[0,-.5,0])
  const player=new Explorer(bay,[0,.92,3.8]),hand=new Hand(bay,player)
  const aim=(p:Vector3)=>{
    const d=v(p).sub(player.eye)
    player.yaw=Math.atan2(-d.x,-d.z)
    player.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
    player.view(1)
    hand.target()
  }
  bay.world.step()
  return {bay,player,hand,aim,floor:new R.HalfSpace(up)}
}

function separation(pieces:Piece[],surface:R.Collider|R.HalfSpace){
  let gap=Infinity
  for(const piece of pieces)for(const body of piece.fork?[piece.body,piece.fork.carriage]:[piece.body]){
    for(let i=0;i<body.numColliders();i++){
      const c=body.collider(i)
      const contact=surface instanceof R.HalfSpace?
        surface.contactShape(v(),quat(),c.shape,c.translation(),c.rotation(),100):c.contactCollider(surface,100)
      if(contact)gap=Math.min(gap,contact.distance)
    }
  }
  return gap
}

test('Free R-drag pitches and turns continuously. Snap preserves the raw angles and applies 15° steps',async t=>{
  const {bay,hand,aim,player,floor}=await yard(t)
  aim(vec([.308,0,-.188]))
  hand.placing('beam')
  assert.equal(hand.snap,false)
  hand.rotate(19,-97)
  hand.target()
  const stamp=hand.stamp,free=heading(player.yaw-19*.009,97*.009)
  assert.ok(stamp)
  assert.ok(stamp.rotation.angleTo(free)<.00001)
  assert.ok(Math.abs(stamp.point.x-.308)<.00001)
  assert.ok(!hand.stamp?.grid)
  hand.snap=true
  hand.target()
  assert.ok(stamp.rotation.angleTo(heading(-Math.PI/12,Math.PI/4))<.00001)
  const grid=stamp.grid
  assert.ok(grid)
  assert.ok(grid.point.distanceTo(vec([.25,0,-.25]))<.00001)
  hand.tapRotate()
  hand.target()
  assert.ok(stamp.rotation.angleTo(heading(Math.PI/6,Math.PI/4))<.00001)
  hand.snap=false
  hand.target()
  assert.equal(stamp.grid,undefined)
  assert.ok(stamp.rotation.angleTo(heading(Math.PI/4).multiply(free))<.00001)
  hand.launch()
  const made=Array.from(bay.pieces.values())
  assert.ok(made[0].body.isFixed())
  assert.ok(Math.abs(separation(made,floor)-.036)<.0001)
})

test('A repeated stamp uses the rotated part as its grid origin and pairs flush faces',async t=>{
  const {bay,hand,aim}=await yard(t)
  const block=bay.make('cube',vec([.136,.5,.172]),heading(.38),undefined,true)
  bay.world.step()
  aim(fromLocal(block,vec([.053,.042,.5])))
  hand.snap=true
  hand.placing('cube')
  const stamp=hand.stamp
  assert.ok(stamp)
  assert.equal(hand.hover?.piece,block)
  assert.ok(stamp.rotation.angleTo(heading(.38))<.001)
  assert.ok(toLocal(block,stamp.point).distanceTo(vec([0,0,1.001]))<.002)
  assert.ok(stamp.grid)
  assert.ok(Math.abs(stamp.grid.axis.dot(stamp.grid.normal))<.00001)
  assert.ok(Math.abs(stamp.grid.axis.length()-1)<.00001)
  hand.place(true,true)
  assert.equal(hand.stamp,stamp)
  const copy=bay.pieces.get(block.spec.id+1)
  assert.ok(copy)
  assert.ok(Math.abs(separation([copy],block.body.collider(0))-.001)<.00025)
  bay.world.step()
  aim(fromLocal(copy,vec([.225,.027,.5])))
  assert.equal(hand.hover?.piece,copy)
  assert.ok(toLocal(copy,stamp.point).distanceTo(vec([.25,0,1.001]))<.002)
})

test('A beam turned upright against a low wall clears both the wall and floor',async t=>{
  const {bay,hand,aim,floor}=await yard(t)
  bay.surface.box([5,2,.8],[0,1,0])
  bay.world.step()
  aim(vec([.271,.16,.4]))
  hand.snap=true
  hand.placing('beam')
  hand.rotate(0,-Math.PI/2/.009)
  hand.target()
  const preview=hand.stamp
  assert.ok(preview)
  assert.ok(preview.point.distanceTo(vec([.25,1.501,.551]))<.0001)
  assert.ok(preview.grid)
  assert.ok(preview.grid.point.distanceTo(vec([.25,1.501,.4]))<.0001)
  hand.primary()
  const made=Array.from(bay.pieces.values())
  assert.ok(Math.abs(separation(made,bay.foundation.collider(1))-.001)<.0001)
  assert.ok(Math.abs(separation(made,floor)-.001)<.0001)
})

test('On a slope the ghost, guide and fixed body all agree with the inclined plane',async t=>{
  const {bay,hand,aim}=await yard(t)
  const ramp=bay.make('ramp',vec([0,.79,0]),quat(),undefined,true)
  bay.world.step()
  aim(vec([.27,.79,0]))
  hand.snap=true
  hand.placing('plank')
  assert.ok(hand.stamp)
  const {grid,rotation,point}=hand.stamp
  assert.ok(grid)
  assert.ok(grid.normal.y<.99&&grid.normal.y>.9)
  assert.ok(v(up).applyQuaternion(rotation).distanceTo(grid.normal)<.00001)
  assert.ok(v(point).sub(grid.point).distanceTo(v(grid.normal).multiplyScalar(.086))<.00001)
  hand.launch()
  const plank=bay.pieces.get(ramp.spec.id+1)
  assert.ok(plank)
  assert.ok(v(plank.body.translation()).distanceTo(point)<.00001)
  assert.ok(Math.abs(separation([plank],ramp.body.collider(0))-.001)<.0002)
})

test('A saved pair projects its actual parts onto the wall and keeps its weld, yaw and fixed state',async t=>{
  const {bay,hand,aim}=await yard(t)
  const a=bay.make('cube',vec([21,3,7]),quat(),undefined,true)
  const b=bay.make('cube',vec([22,3,8]),quat(),undefined,true)
  const joint=vec([21.5,3,7.5])
  bay.connect(a,b,'weld',joint,joint)
  const plan=blueprint(bay,a)
  bay.surface.box([15,10,.4],[0,5,0])
  bay.world.step()
  aim(vec([0,2,.2]))
  hand.snap=true
  hand.placing('crate',undefined,plan)
  hand.tapRotate()
  hand.rotate(0,-175)
  hand.target()
  const preview=hand.stamp
  assert.ok(preview)
  assert.ok(preview.rotation.angleTo(heading(Math.PI/4))<.00001)
  const id=bay.seq
  hand.launch()
  const pair=bay.assembly(id)
  assert.equal(pair.length,2)
  assert.ok(pair.every(p=>p.body.isFixed()))
  assert.ok(Math.abs(separation(pair,bay.foundation.collider(1))-.001)<.0002)
  for(const [i,c] of plan.components.entries()){
    const copy=bay.pieces.get(id+i)
    assert.ok(copy)
    const point=vec(c.at).applyQuaternion(preview.rotation).add(preview.point)
    assert.ok(point.distanceTo(copy.body.translation())<.00001)
  }
})

test('Every catalog stamp clears the deck, including pitched compound props and upright machines',async t=>{
  const {bay,hand,aim,floor}=await yard(t)
  aim(vec([0,0,0]))
  hand.snap=true
  for(const id of catalog){
    hand.placing(id)
    hand.rotate(31,-87)
    hand.target()
    const stamp=hand.stamp
    assert.ok(stamp)
    hand.place(false,true)
    bay.world.step()
    const pieces=Array.from(bay.pieces.values())
    assert.ok(pieces.length,id)
    const gap=separation(pieces,floor)
    assert.ok(gap>=-.0001&&gap<=(driveable(id)?.66:.0013),`${id} clearance ${gap}`)
    if(driveable(id)||pieces.length>1)assert.ok(v(up).applyQuaternion(stamp.rotation).distanceTo(up)<.00001,id)
    for(const piece of pieces)bay.remove(piece)
  }
})

test('Depth fallback follows the ground, flight clears the guide and a second hand has its own setting',async t=>{
  const {bay,hand,player}=await yard(t)
  const guest=new Hand(bay,new Explorer(bay,[9,.92,2],player))
  hand.snap=true
  hand.placing('beam')
  hand.rotate(0,-175)
  hand.wheel(4)
  hand.target()
  const stamp=hand.stamp
  assert.ok(stamp)
  assert.ok(stamp.grid)
  assert.ok(stamp.point.distanceTo(vec([0,1.501,-4]))<.0001)
  player.toggleFlight()
  hand.target()
  assert.equal(stamp.grid,undefined)
  assert.equal(guest.snap,false)
  assert.equal(hand.snap,true)
})
