import assert from 'node:assert/strict'
import { before, test, type TestContext } from 'node:test'
import R from '@dimforge/rapier3d-compat'
import { Box3, Mesh } from 'three'
import { buildingPart } from '../src/objects/construction.ts'
import { assembly, construct } from '../src/sim/assembly.ts'
import { Bay } from '../src/sim/bay.ts'
import { blueprint, placeBlueprint, validBlueprint } from '../src/sim/blueprint.ts'
import { catalog, parts } from '../src/sim/catalog.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { forward, heading, v, vec } from '../src/sim/kit.ts'
import { Timeline } from '../src/sim/record.ts'
import { neutral } from '../src/sim/types.ts'
import { validSave } from '../src/storage.ts'

before(async()=>{await R.init()})

function yard(t:TestContext){
  const bay=new Bay()
  t.after(()=>bay.dispose())
  bay.surface.box([120,1,120],[0,-.5,0])
  const player=new Explorer(bay,[2,.92,5])
  const hand=new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  const controls=neutral()
  bay.onStep=()=>{player.view(1);player.step(controls)}
  const tick=(frames=1)=>{
    for(let i=0;i<frames;i++){bay.step();player.view(1)}
  }
  return {bay,player,hand,timeline,controls,tick}
}

test('Construction meshes fit their catalog bounds and the raised room sleeps on just four piers',t=>{
  for(const id of catalog.filter(id=>parts[id].category==='Construction')){
    for(const {item} of assembly(id).members){
      if(item==='bayGlass')continue
      const model=buildingPart(item)
      const bounds=new Box3().setFromObject(model,true)
      assert.ok(bounds.getSize(v()).distanceTo(vec(parts[item].size))<.004,item)
      assert.ok(bounds.getCenter(v()).length()<.003,item)
      let triangles=0
      model.traverse(m=>{if(m instanceof Mesh)triangles+=m.geometry.index.count/3})
      assert.ok(triangles>0&&triangles<2500,item)
      assert.ok(model.children.length<=5,item)
    }
  }
  const {bay,tick}=yard(t)
  const all=construct(bay,'signalBox',vec([0,3.001,0]))
  const start=all.map(p=>v(p.body.translation()))
  assert.equal(all.filter(p=>p.body.isFixed()).length,4)
  assert.ok(all.length<=30&&bay.ties.size<=32)
  assert.ok(all.reduce((sum,p)=>sum+p.body.numColliders(),0)<=40)
  tick(180)
  for(const [i,p] of all.entries()){
    assert.equal(p.health,1)
    assert.ok(p.body.isFixed()||p.body.isSleeping(),p.spec.item)
    assert.ok(start[i].distanceTo(p.body.translation())<.005,p.spec.item)
  }
})

test('Walk up the stairs without jumping, operate the hinge, undo it and walk inside',t=>{
  const {bay,player,hand,timeline,controls,tick}=yard(t)
  const all=construct(bay,'signalBox',vec([0,3.001,0]))
  const door=all.find(p=>p.spec.item==='bayLeaf')
  assert.ok(door)
  tick(20)
  controls.forward=1
  tick(98)
  controls.forward=0
  tick(30)
  assert.ok(player.grounded&&player.position.y>3.86&&player.position.z< -1.2)
  player.yaw=Math.PI/2
  player.pitch=-.18
  player.view(1)
  hand.target()
  assert.equal(hand.interaction,door)
  hand.interact()
  tick(65)
  assert.ok(door.powered&&door.body.translation().x<.08)
  assert.ok(timeline.undo())
  tick(65)
  assert.ok(!door.powered&&door.body.translation().x>.72)
  hand.target()
  hand.interact()
  tick(65)
  controls.forward=1
  tick(36)
  assert.ok(player.grounded&&player.position.x< -1&&player.position.y>3.86)
})

test('A post aimed at the corner of a rotated deck carries the next storey directly overhead',t=>{
  const {bay,player,hand,tick}=yard(t)
  const q=heading(.34)
  const [floor]=construct(bay,'bayFloor',vec([0,.126,0]),q)
  const eye=vec([0,5,6]).applyQuaternion(q)
  player.teleport(eye,0,0,true)
  hand.snap=true
  tick()
  const place=(item:'bayPost'|'bayFloor',corner:number,y:number)=>{
    const aim=vec([corner,y,corner]).applyQuaternion(q).sub(player.eye)
    player.yaw=Math.atan2(-aim.x,-aim.z)
    player.pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))
    player.view(1)
    hand.placing(item)
    hand.wheel(8)
    hand.primary()
    tick()
  }
  place('bayPost',1.94,.251)
  const post=bay.assembly(floor.spec.id)[1]
  assert.equal(post.spec.item,'bayPost')
  assert.ok(v(post.body.translation()).distanceTo(vec([1.75,1.627,1.75]).applyQuaternion(q))<.004)
  place('bayFloor',1.75,3.002)
  const upper=bay.assembly(floor.spec.id)[2]
  assert.equal(upper.spec.item,'bayFloor')
  assert.ok(v(upper.body.translation()).distanceTo(vec([0,3.128,0]))<.005)
})

test('A snapped doorway follows its floor, and cutting the join releases the assembly',t=>{
  const {bay,player,hand,tick}=yard(t)
  const [floor]=construct(bay,'bayFloor',vec([0,2,0]))
  player.teleport(vec([0,5,4]),0,-Math.atan2(5+.741-2.125,4),true)
  tick()
  hand.snap=true
  hand.placing('bayDoor')
  hand.wheel(4)
  hand.target()
  assert.equal(hand.stamp?.grid?.support,floor)
  hand.place(false)
  const all=bay.assembly(floor.spec.id)
  assert.equal(all.length,3)
  const wall=all.find(p=>p.spec.item==='bayArch')
  assert.ok(wall)
  assert.ok(wall.body.isDynamic())
  tick(30)
  assert.ok(v(wall.body.translation()).distanceTo(vec([0,3.501,0]))<.005)
  bay.detach(floor.spec.id)
  assert.equal(bay.assembly(wall.spec.id).length,2)
  bay.remove(floor)
  tick(28)
  assert.ok(wall.body.translation().y<2.4)
})

test('A flying block takes out one pane, leaving the other pane and the frame intact through rewind',t=>{
  const {bay,tick,timeline}=yard(t)
  const [frame,left,right]=construct(bay,'bayWindow',vec([0,1.376,0]))
  tick(12)
  timeline.record()
  const block=bay.make('cube',vec([.62,1.84,2.1]))
  block.body.setLinvel({x:0,y:0,z:-18},true)
  tick(10)
  timeline.record()
  assert.ok(left.body.isValid()&&frame.body.isValid()&&!right.body.isValid())
  assert.ok(bay.rubble.size>=8)
  const through=(x:number)=>bay.cast(vec([x,1.626,2]),forward,4,undefined,c=>{
    const id=bay.bodyPiece(c)?.spec.item
    return id==='bayWindow'||id==='bayGlass'
  })?.piece
  assert.equal(through(.62),undefined)
  assert.equal(through(-.62),left)
  assert.ok(timeline.begin())
  timeline.seek(.2)
  timeline.finish()
  tick()
  assert.equal(bay.rubble.size,0)
  assert.equal(through(.62)?.spec.id,right.spec.id)
  assert.equal(bay.assembly(frame.spec.id).length,3)
})

test('A saved room copies clear of its own walls, rotates into a fresh world and falls when its supports break',t=>{
  const {bay,player,hand,timeline,tick}=yard(t)
  const original=construct(bay,'signalBox',vec([0,3.001,0]))
  player.teleport(vec([-1.62,3.88,4]),0,0,true)
  tick(12)
  hand.target()
  assert.equal(hand.hover?.piece?.spec.item,'bayGlass')
  hand.copy()
  assert.equal(bay.pieces.size,2*original.length)
  const copy=Array.from(bay.pieces.values()).slice(original.length)
  assert.ok(copy.every(p=>p.body.translation().x>3.5))
  assert.ok(timeline.undo())
  assert.equal(bay.pieces.size,original.length)
  const design=structuredClone(blueprint(bay,original[0]))
  assert.ok(validBlueprint(design))
  const other=yard(t)
  const rebuilt=placeBlueprint(other.bay,design,vec([16,3.002,0]),heading(Math.PI/2))
  assert.equal(rebuilt.length,original.length)
  assert.equal(other.bay.assembly(rebuilt[0].spec.id).length,original.length)
  other.tick(60)
  const save=JSON.parse(JSON.stringify(other.timeline.save('campo')))
  assert.ok(validSave(save))
  const broken=structuredClone(design)
  broken.components[0].spec.item='signalBox'
  assert.equal(validBlueprint(broken),false)
  const piers=rebuilt.filter(p=>p.body.isFixed())
  assert.equal(piers.length,4)
  for(const post of piers)other.bay.damage(post,1050,v(post.body.translation()),v(forward))
  other.tick(70)
  assert.ok(other.bay.rubble.size>=24)
  assert.ok(!rebuilt[0].body.isValid()||rebuilt[0].body.translation().y<2)
  assert.ok(validSave(other.timeline.save('campo')))
  other.timeline.reset(save.data)
  other.tick(30)
  assert.equal(other.bay.rubble.size,0)
  assert.equal(other.bay.pieces.size,original.length)
  assert.ok((other.bay.pieces.get(rebuilt[0].spec.id)?.body.translation().y??0)>2.8)
})

test('A fractured doorway leaves its opening empty, and a broken stair sheds treads along the incline',t=>{
  const {bay,tick}=yard(t)
  const [arch]=construct(bay,'bayArch',vec([0,1.375,0]))
  const [stairs]=construct(bay,'bayStairs',vec([12,2,0]))
  tick(5)
  for(const p of [arch,stairs])bay.damage(p,2200,v(p.body.translation()),v(forward))
  bay.resolve()
  assert.equal(bay.rubble.size,16)
  for(const id of bay.rubble){
    const piece=bay.pieces.get(id)
    assert.ok(piece)
    const {x,y,z}=piece.body.translation()
    if(piece.spec.material==='steel'){
      assert.ok(Math.abs(y-(1.5-.75*z))<.001)
      assert.ok(piece.spec.size[1]<.2)
    }else{
      const positions=piece.spec.triangles
      assert.ok(positions)
      for(let i=0;i<positions.length;i+=3){
        assert.ok(Math.abs(x+positions[i])>=.749||y+positions[i+1]>=2.249)
      }
    }
  }
})
