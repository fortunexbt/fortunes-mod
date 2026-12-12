import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { construct, copyAssembly } from '../src/sim/assembly.ts'
import { Bay } from '../src/sim/bay.ts'
import { type Blueprint, blueprint, placeBlueprint, validBlueprint } from '../src/sim/blueprint.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { type Gesture, gestureLabel, gestures, nextGesture } from '../src/sim/gestures.ts'
import { Hand } from '../src/sim/hand.ts'
import { forward, heading, up, v, vec } from '../src/sim/kit.ts'
import { type FieldSave, Timeline } from '../src/sim/record.ts'
import { validSave } from '../src/storage.ts'

before(async()=>{await R.init()})

function stage(){
  const bay=new Bay()
  const floor=bay.surface.box([130,2,130],[0,-1,0])
  bay.actors.audience.set(0,1.67,-12)
  bay.step()
  const cast=construct(bay,'auditor',vec([0,.946,0]),heading(0))
  const [hip,chest,head]=cast
  const hands=cast.filter(p=>p.spec.human?.bone==='palm')
  const shoes=cast.filter(p=>p.spec.human?.bone==='shoe')
  const run=(steps:number)=>{for(let i=0;i<steps;i++)bay.step()}
  return {bay,floor,cast,hip,chest,head,hands,shoes,run,actors:bay.actors}
}

test('A complete set of stage directions cycles back to the existing at-ease pose',()=>{
  let next:Gesture|undefined
  const labels=new Set<string>()
  for(const name of gestures){
    next=nextGesture(next)
    assert.equal(next,name)
    labels.add(gestureLabel(name))
  }
  assert.equal(labels.size,gestures.length)
  assert.equal(nextGesture(next),undefined)
  assert.equal(gestureLabel(),'At ease')
})

for(const cue of gestures)test(`Staff perform ${cue} through real joints with both shoes balanced`,t=>{
  const {bay,hip,head,hands,shoes,actors,run}=stage()
  t.after(()=>bay.dispose())
  run(30)
  assert.match(actors.setGesture(hands[1],cue),new RegExp(gestureLabel(cue)))
  assert.equal(actors.gesture(head),cue)
  const [right,left]=hands
  let a=false,b=false,error=0
  for(let i=0;i<420;i++){
    bay.step()
    assert.ok(hip.powered)
    if(i<30)continue
    for(const foot of shoes){
      const p=foot.body.translation()
      assert.ok(p.y>.055&&p.y<.105)
      assert.ok(up.clone().applyQuaternion(foot.body.rotation()).y>.94)
    }
    const pos=hip.body.translation()
    assert.ok(Math.hypot(pos.x,pos.z)<.1)
    const r=right.body.translation(),l=left.body.translation(),h=head.body.translation()
    switch(cue){
      case 'wave':a||=r.y>1.75&&r.x-pos.x>.55&&l.y<1;b||=r.y>1.75&&r.x-pos.x<.34;break
      case 'salute':a||=r.y>h.y&&v(r).distanceTo(h)<.25;b||=r.y<.9;break
      case 'shrug':a||=r.x-l.x>1.08&&Math.min(r.y,l.y)>1.21;b||=Math.max(r.y,l.y)<.95;break
      case 'inspect':a||=r.z-pos.z<-.3&&l.z-pos.z<-.35&&r.y-l.y>.13;b||=forward.clone().applyQuaternion(head.body.rotation()).y<-.45;break
      case 'disco':a||=r.y>1.85&&l.y<1.27;b||=l.y>1.85&&r.y<1.27;break
      case 'cheer':a||=Math.min(r.y,l.y)>1.83;b||=Math.max(r.y,l.y)<1.72;break
    }
    if(i%12===0)for(const {spec} of bay.ties.values()){
      const x=bay.pieces.get(spec.a),y=bay.pieces.get(spec.b)
      assert.ok(x&&y)
      const pa=vec(spec.anchorA).applyQuaternion(x.body.rotation()).add(x.body.translation())
      const pb=vec(spec.anchorB).applyQuaternion(y.body.rotation()).add(y.body.translation())
      error=Math.max(error,pa.distanceTo(pb))
    }
  }
  assert.ok(a&&b,`Expected both beats of ${cue} (${a}, ${b})`)
  assert.ok(error<.006,`Stretched by ${error} m`)
  assert.equal(bay.ties.size,14)
})

test('Staff keep following, yield to hits, lifts and pins, and resume the cue when helped up',t=>{
  const {bay,hip,head,hands,actors,run}=stage()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay,[5,.92,0]),hand=new Hand(bay,player)
  actors.setGesture(head,'disco')
  assert.equal(actors.setFace(hip,.5),.5)
  assert.equal(actors.interact(head),'Following you')
  run(120)
  assert.ok(hip.body.translation().z< -5)
  assert.equal(actors.action(head),'Stay')
  actors.hit(head,v(head.body.translation()),up,.25)
  assert.equal(actors.action(head),'Stand')
  run(115)
  assert.ok(head.body.translation().y<.85)
  assert.match(actors.setGesture(head,'wave'),/Stand/)
  assert.equal(actors.interact(head),'Back on duty')
  run(155)
  assert.equal(actors.gesture(head),'disco')
  assert.equal(head.spec.human?.expression,.5)
  assert.ok(hip.powered&&head.body.translation().y>1.5)
  const palm=hands[0]
  hand.grasp({point:v(palm.body.translation()),distance:3,piece:palm,collider:palm.body.collider(0),normal:up})
  assert.equal(hip.powered,false)
  hand.gripPin(palm)
  assert.match(actors.setGesture(head,'shrug'),/pinned/)
  assert.match(actors.interact(head),/pinned/)
  assert.equal(actors.gesture(palm),'disco')
  bay.pin(palm,false)
  actors.interact(head)
  actors.setGesture(palm)
  assert.equal(actors.gesture(head),undefined)
  assert.equal(actors.action(head),'Stay')
})

test('Hands stop against a low ceiling and removing the floor turns off the motors',t=>{
  const {bay,floor,hip,hands,actors,run}=stage()
  t.after(()=>bay.dispose())
  bay.settings.damage=0
  const roof=bay.surface.box([3,.08,3],[0,1.94,0])
  assert.ok(roof&&floor)
  actors.setGesture(hip,'cheer')
  const highest=()=>{
    let high=0
    for(let i=0;i<165;i++){
      bay.step()
      for(const p of hands)high=Math.max(high,p.body.translation().y)
    }
    return high
  }
  const blocked=highest()
  assert.ok(blocked>1.79&&blocked<1.905)
  roof()
  assert.ok(highest()>2)
  floor()
  run(10)
  assert.equal(hip.powered,false)
})

test('Directions survive immutable undo, save, copy and workshop placement with remapped ownership',t=>{
  const {bay,hip,chest,head,hands,actors,run}=stage()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay,[5,.92,0]),line=new Timeline(bay,player,new Hand(bay,player))
  const normal=line.save()
  line.edit()
  actors.setGesture(chest,'salute')
  run(75)
  const saved:FieldSave=JSON.parse(JSON.stringify(line.save()))
  assert.ok(validSave(normal)&&validSave(saved))
  assert.equal(normal.data.world.bodies.find(b=>b.spec.id===hip.spec.id)?.spec.human?.gesture,undefined)
  assert.ok(line.undo())
  assert.equal(actors.gesture(chest),undefined)
  line.reset(saved.data)
  const wrist=bay.pieces.get(hands[0].spec.id)
  assert.ok(wrist)
  assert.equal(actors.gesture(wrist),'salute')
  const pattern:Blueprint=JSON.parse(JSON.stringify(blueprint(bay,wrist)))
  assert.ok(validBlueprint(pattern))
  const made=placeBlueprint(bay,pattern,vec([-4,.95,0]),heading(.7))
  const copied=copyAssembly(bay,wrist,vec([4,0,0]))
  run(105)
  for(const group of [made,copied]){
    const root=group.find(p=>p.spec.human?.bone==='hips')
    assert.ok(root?.powered)
    assert.equal(actors.gesture(group[0]),'salute')
    assert.equal(root.spec.id,root.spec.human?.actor)
    actors.setGesture(root,'wave')
    assert.equal(actors.gesture(wrist),'salute')
  }
  assert.ok(validSave(line.save()))
  for(const value of ['constructor','none',42,null,{},['wave']]){
    const field=structuredClone(saved),design=structuredClone(pattern)
    Object.assign(field.data.world.bodies.find(b=>b.spec.id===hip.spec.id)?.spec.human??{},{gesture:value})
    Object.assign(design.components.find(c=>c.spec.human?.bone==='hips')?.spec.human??{},{gesture:value})
    assert.equal(validSave(field),false)
    assert.equal(validBlueprint(design),false)
  }
  Object.assign(saved.data.world.bodies.find(b=>b.spec.id===head.spec.id)?.spec.human??{},{gesture:'cheer'})
  Object.assign(pattern.components.find(c=>c.spec.human?.bone==='head')?.spec.human??{},{gesture:'cheer'})
  assert.equal(validSave(saved),false)
  assert.equal(validBlueprint(pattern),false)
})

test('Rewind restores a take and a new direction does not mutate its frames',t=>{
  const {bay,hip,head,actors,run}=stage()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay,[5,.92,0]),line=new Timeline(bay,player,new Hand(bay,player))
  line.record()
  actors.setGesture(head,'inspect')
  run(30)
  const before=bay.capture()
  line.record()
  actors.setGesture(hip,'shrug')
  run(30)
  line.record()
  assert.ok(line.begin())
  line.seek(.25)
  line.finish()
  assert.equal(bay.time,before.time)
  assert.equal(actors.gesture(head),'inspect')
  actors.setGesture(hip,'cheer')
  assert.equal(before.bodies.find(p=>p.spec.id===hip.spec.id)?.spec.human?.gesture,'inspect')
  actors.hit(head,v(head.body.translation()),up,1.3)
  actors.resolve()
  assert.equal(actors.action(hip),'Revive')
  assert.match(actors.setGesture(hip,'wave'),/Repair/)
  assert.equal(hip.powered,false)
})

test('The Direct tool cycles a standing actor and leaves get-up and follow controls intact',t=>{
  const {bay,hip,chest,actors}=stage()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay,[5,.92,0]),hand=new Hand(bay,player)
  const timeline=new Timeline(bay,player,hand)
  hand.active=7
  hand.hover={point:v(chest.body.translation()),distance:4,piece:chest,normal:up,collider:chest.body.collider(0)}
  assert.equal(hand.personAction(chest),'Gesture')
  hand.interact()
  assert.equal(actors.gesture(hip),'wave')
  assert.equal(timeline.canUndo,true)
  hand.interact()
  assert.equal(actors.gesture(hip),'salute')
  hand.active=0
  assert.equal(hand.personAction(chest),'Follow')
  hand.interact()
  assert.equal(hand.personAction(chest),'Stay')
  hand.active=7
  actors.stumble(hip)
  assert.equal(hand.personAction(chest),'Stand')
  hand.interact()
  assert.equal(actors.gesture(hip),'salute')
  assert.equal(hand.personAction(chest),'Gesture')
})
