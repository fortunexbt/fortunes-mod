import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { CourseBook } from '../src/courseBook.ts'
import { CourseSession } from '../src/sim/courseSession.ts'
import { construct } from '../src/sim/assembly.ts'
import { COURSE_FORMAT, type Course, type CourseRecord, CourseRun, coursePoint, GATE_LIMIT, gateError, gateNormal, ghostAt, startError, validCourse, validRecord } from '../src/sim/course.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { Hand } from '../src/sim/hand.ts'
import { heading, quat, STEP, v, vec } from '../src/sim/kit.ts'
import { SAVE_MAPS, Timeline } from '../src/sim/record.ts'
import { neutral } from '../src/sim/types.ts'
import { SEA_LEVEL } from '../src/world-contract.ts'
import { freshBay, verifySnapshot } from './scene.ts'

async function practice(t:TestContext){
  const bay=await freshBay()
  t.after(()=>bay.dispose())
  const player=new Explorer(bay,[0,1,0])
  const timeline=new Timeline(bay,player,new Hand(bay,player))
  const course:Course={format:COURSE_FORMAT,name:'Night shift',save:timeline.save(),gates:[[0,1,-5]]}
  const move=(run:CourseRun,x:number,z:number,y=1)=>{
    player.previous.copy(player.position)
    player.position.set(x,y,z)
    run.step(player)
  }
  return {bay,player,timeline,course,move}
}

test('the editor explains invalid starts and rejects tight spacing before saving',async t=>{
  const {course,bay,player,timeline}=await practice(t)
  course.gates=[]
  assert.equal(startError(course.save),'')
  assert.match(gateError(course,[0,1,-4]),/first gate/)
  assert.equal(gateError(course,[0,1,-5]),'')
  player.toggleFlight()
  assert.match(startError(timeline.save()),/free flight/)
  player.toggleFlight()
  player.dive('auditor')
  assert.match(startError(timeline.save()),/Get back up/)
  timeline.reset(course.save.data)
  timeline.split(true)
  assert.match(startError(timeline.save()),/solo/)
  timeline.split(false)
  const buggy=construct(bay,'buggy',vec([0,1,0]))[0]
  player.enter(buggy)
  bay.pin(buggy,true)
  assert.match(startError(timeline.save()),/Unpin/)
})

test('course files carry one validated solo start and ordered gate coordinates',async t=>{
  const {course}=await practice(t)
  for(const map of SAVE_MAPS){
    course.save.map=map
    assert.ok(validCourse(JSON.parse(JSON.stringify(course))))
  }
  const corrupt=(edit:(c:Course)=>void)=>{
    const copy=structuredClone(course)
    edit(copy)
    assert.equal(validCourse(copy),false)
  }
  for(const bad of [null,{},[],{...course,format:'future'},{...course,record:{}},{...course,script:'go'}]){
    assert.equal(validCourse(bad),false)
  }
  for(const name of ['',' ','a'.repeat(49),'two\nlines'])corrupt(c=>c.name=name)
  corrupt(c=>c.save.data.world.seq=0)
  corrupt(c=>c.save.data.guest=c.save.data.pilot)
  corrupt(c=>c.save.data.pilot.ride=999)
  corrupt(c=>c.save.data.pilot.flying=true)
  corrupt(c=>c.save.data.pilot.location[1]=-35)
  corrupt(c=>c.gates=[])
  corrupt(c=>c.gates[0][1]=NaN)
  corrupt(c=>c.gates[0][0]=541)
  corrupt(c=>c.gates[0][1]=-35)
  corrupt(c=>c.gates[0]=[0,10,0])
  corrupt(c=>c.gates.push([0,5,-9.99]))
  corrupt(c=>c.gates.length=3)
  assert.ok(gateError(course,[0,1,-9]))
  assert.equal(gateError(course,[0,1,-10]),'')
  course.gates=Array.from({length:GATE_LIMIT},(_,i)=>[0,1,-5*(i+1)])
  assert.ok(validCourse(course))
  assert.ok(gateError(course,[0,1,-200]))
  corrupt(c=>c.gates.push([0,1,-200]))
})

test('only forward, in-order crossings inside the vertical ring score, at the swept finish time',async t=>{
  const {course,player,move}=await practice(t)
  course.gates.push([6,2,-5])
  const run=new CourseRun(course)
  run.step(player)
  assert.ok(run.waiting)
  assert.equal(run.scoreTime,0)
  assert.deepEqual(run.normal.toArray(),[0,0,1])
  run.go()
  move(run,2,-3)
  move(run,2,-6) // Touch the rim.
  move(run,0,-6)
  move(run,0,-4) // Backwards.
  move(run,0,-4,4)
  move(run,0,-6,4) // Above the ring.
  move(run,0,-6)
  move(run,0,-4)
  assert.equal(run.score,0)
  move(run,0,-6)
  assert.equal(run.score,1)
  assert.deepEqual(run.goal.toArray(),course.gates[1])
  assert.deepEqual(run.normal.toArray(),[-1,0,0])
  assert.deepEqual(run.normal,gateNormal(course,1))
  move(run,3,-5)
  move(run,5,-5)
  move(run,7,-5)
  assert.equal(run.state,'won')
  assert.equal(run.scoreTime,11.5*STEP)
  assert.equal(run.score,2)
  assert.ok(run.record&&validRecord(run.record))
  const end=v()
  assert.ok(ghostAt(run.record,run.scoreTime,end))
  assert.deepEqual(end.toArray(),[6,1,-5])
  move(run,0,-8)
  assert.equal(run.state,'won')
  assert.equal(run.scoreTime,11.5*STEP)
})

test('a respawn, a jump in position, free flight or a seat change invalidates a run',async t=>{
  const {course,bay,player,timeline,move}=await practice(t)
  for(const cause of ['respawn','jump','fly','seat']){
    timeline.reset(course.save.data)
    const run=new CourseRun(course)
    run.go()
    move(run,0,-3)
    if(cause==='respawn')player.teleport(vec([0,1,-6]))
    if(cause==='fly')player.toggleFlight()
    if(cause==='seat')player.enter(construct(bay,'buggy',vec([0,1,-5]))[0])
    move(run,0,cause==='jump'?-12:-6)
    assert.equal(run.state,'lost',cause)
    assert.equal(run.score,0)
    assert.equal(run.record,undefined)
  }
  const first=construct(bay,'buggy',vec([0,1,0]))[0]
  player.enter(first)
  course.save=timeline.save()
  const run=new CourseRun(course)
  run.go()
  player.enter(construct(bay,'buggy',vec([2,1,-5]))[0])
  run.step(player)
  assert.equal(run.state,'lost')
  assert.equal(run.record,undefined)
})

test('ghost samples interpolate position and heading and stay bounded over a long attempt',async t=>{
  const {course,player,move}=await practice(t)
  const run=new CourseRun(course)
  run.go()
  for(let i=1;i<=6;i++){
    player.yaw=Math.PI*i/12
    move(run,0,-i/2)
  }
  move(run,0,-5)
  const record=run.record
  assert.ok(record&&validRecord(record))
  const p=v(),q=quat()
  assert.ok(ghostAt(record,.05,p,q))
  assert.ok(p.distanceTo(vec([0,1,-1.5]))<1e-6)
  assert.ok(q.angleTo(heading(Math.PI/4))<1e-6)
  assert.equal(ghostAt(record,-.01,p),false)
  assert.equal(ghostAt(record,record.time+.01,p),false)
  assert.equal(ghostAt(record,NaN,p),false)
  assert.equal(validRecord({...record,time:-1}),false)
  assert.equal(validRecord({...record,ghost:[]}),false)
  assert.equal(validRecord({...record,ghost:[...record.ghost].reverse()}),false)
  for(const i of [0,1,4]){
    const bad:CourseRecord=structuredClone(record)
    bad.ghost[1][i]=[0,Infinity,0,0,9][i]
    assert.equal(validRecord(bad),false)
  }
  const long=new CourseRun(course)
  player.teleport(vec([0,1,0]))
  long.go()
  for(let i=0;i<4*60*60;i++)move(long,0,0)
  move(long,0,-3)
  move(long,0,-6)
  assert.ok(long.record&&validRecord(long.record))
  assert.ok(long.record.ghost.length<=2048)
  assert.ok(ghostAt(long.record,0,p))
  assert.deepEqual(p.toArray(),[0,1,0])
  assert.ok(ghostAt(long.record,long.scoreTime,p))
  assert.deepEqual(p.toArray(),[0,1,-5])
})

for(const mode of ['foot','buggy','jet','launch','boardroom'] as const){
  test(`JSON course resets a moving ${mode} start and completes twice with the same controls`,async t=>{
    const {course,bay,player,timeline}=await practice(t)
    if(mode!=='launch')bay.surface.box([200,1,200],[0,-.5,0])
    if(mode!=='foot'){
      const y=mode==='jet'?5:mode==='launch'?SEA_LEVEL+.15:1
      player.enter(construct(bay,mode,vec([0,y,0]))[mode==='boardroom'?1:0])
    }
    const keys=neutral()
    keys.forward=1
    bay.onStep=()=>player.step(keys)
    for(let i=0;i<30;i++)bay.step()
    const [x,y,z]=coursePoint(player)
    if(mode!=='foot')assert.notEqual(z,player.position.z)
    course.save=timeline.save('campo')
    course.gates=[[x,y,z-8],[x,y,z-16]]
    const file=JSON.stringify(course)
    const saved=JSON.parse(file) as Course
    assert.ok(validCourse(saved))
    for(let attempt=0;attempt<2;attempt++){
      timeline.reset(saved.save.data)
      verifySnapshot(saved.save.data,timeline.snapshot())
      assert.deepEqual(coursePoint(player),[x,y,z])
      const run=new CourseRun(saved)
      run.go()
      for(let i=0;i<300&&run.state==='racing';i++){
        bay.step()
        run.step(player)
      }
      assert.equal(run.state,'won',run.reason)
      assert.ok(run.record&&validRecord(run.record))
      const start=v()
      assert.ok(ghostAt(run.record,0,start))
      assert.deepEqual(start.toArray(),[x,y,z])
      assert.equal(run.score,2)
      assert.deepEqual(saved,JSON.parse(file))
    }
  })
}

test('a session restores the borrowed sandbox and its edits after a draft, race and retry',async t=>{
  const {bay,player,timeline}=await practice(t)
  const session=new CourseSession(timeline)
  timeline.record()
  timeline.edit()
  const duck=construct(bay,'duck',vec([3,5,0]))[0]
  timeline.hand.select(7)
  const saved=timeline.snapshot()
  assert.equal(session.begin('bay','The ducks arrive'),'')
  assert.ok(session.draft)
  assert.ok(session.begin('bay','Second start'))
  assert.match(session.add(),/first gate/)
  player.position.z=-6
  assert.equal(session.add(),'')
  assert.match(session.add(),/between gates/)
  assert.deepEqual(session.undo(),[0,1,-6])
  player.position.z=-7
  assert.equal(session.add(),'')
  const course=session.draft
  assert.ok(validCourse(course))
  let results=0
  session.onResult=()=>results++
  bay.remove(duck)
  session.race(course)
  assert.ok(session.run?.waiting)
  verifySnapshot(saved,timeline.snapshot())
  session.run.go()
  for(let i=0;i<9;i++){
    player.previous.copy(player.position)
    player.position.z--
    session.step()
  }
  assert.equal(results,1)
  assert.equal(session.run.state,'won')
  assert.ok(validRecord(session.run.record))
  session.race(course)
  assert.equal(session.run.scoreTime,0)
  assert.ok(!timeline.canUndo)
  timeline.hand.select(3)
  session.leave()
  assert.equal(session.active,false)
  assert.equal(timeline.hand.active,7)
  verifySnapshot(saved,timeline.snapshot())
  assert.ok(timeline.undo())
  assert.ok(!bay.pieces.has(duck.spec.id))
})

test('race a shared solo start from a two-player world and return both players',async t=>{
  const {course,timeline}=await practice(t)
  timeline.split(true)
  const before=timeline.snapshot()
  const session=new CourseSession(timeline)
  assert.match(session.begin('bay','Start'),/solo/)
  session.race(course)
  assert.equal(timeline.guest,undefined)
  session.leave()
  assert.deepEqual(timeline.snapshot().guest,before.guest)
  verifySnapshot(before,timeline.snapshot())
})

test('session-only courses keep the faster ghost and share clean start files without a database',async t=>{
  const {course}=await practice(t)
  const book=new CourseBook()
  const [first,second]=await Promise.all([book.add(course),book.read(new File([JSON.stringify(course)],'Test.course'))])
  assert.equal(book.list.length,2)
  assert.ok(book.unavailable&&book.inMemory(first.id))
  assert.notEqual(first.id,second.id)
  book.selected=first
  const run=(time:number):CourseRecord=>({time,ghost:[[0,0,1,0,0,0,0,1],[time,0,1,-5,0,0,0,1]]})
  await book.result(run(5))
  assert.ok(book.improved)
  await book.result(run(6))
  assert.equal(book.previous,5)
  assert.equal(book.improved,false)
  await book.result(run(4))
  assert.equal(book.previous,5)
  assert.ok(book.improved)
  assert.deepEqual(first.record,run(4))
  assert.equal(second.record,undefined)
  assert.ok(!Object.hasOwn(first.course,'record'))
  await book.remove(first.id)
  assert.equal(book.selected,undefined)
  assert.deepEqual(book.list,[second])
  await assert.rejects(book.read(new File(['{}'],'empty.course')))
})
