import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sites as campoSites } from '../src/campo/plan.ts'
import { up, v, vec } from '../src/sim/kit.ts'
import type { FieldSave } from '../src/sim/record.ts'
import { sites, trials, type TestId } from '../src/sim/routes.ts'
import { Trials } from '../src/sim/trials.ts'
import { type Controls, neutral } from '../src/sim/types.ts'
import { scene, verifySnapshot } from './scene.ts'

async function course(map:FieldSave['map']='bay'){
  const {bay,player,hand,timeline,controls,tick,aim}=await scene(map)
  for(let i=1;i<38;i++)tick()
  const run=new Trials(bay,player,hand,timeline,timeline.snapshot())
  const results:string[]=[]
  run.onResult=()=>results.push(run.state)
  const score=()=>run.step()
  const step=(frames:number,keys:Partial<Controls>={})=>{
    Object.assign(controls,neutral(),keys)
    for(let i=0;i<frames&&run.state==='racing';i++){
      tick(score)
      if(!run.current)timeline.record()
    }
  }
  const start=(id:TestId)=>{
    run.start(trials.findIndex(t=>t.id===id))
    assert.equal(run.current?.id,id)
    assert.equal(run.current?.map,map)
    assert.ok(run.waiting)
    assert.equal(timeline.canUndo,false)
    step(30)
    assert.equal(run.scoreTime,0)
    assert.equal(run.score,0)
    if(map!=='bay'||['forms','bounce','ducks','ballast'].includes(id)){
      // The first prop and the center of the target should fit in the
      // initial view at the standard 69-degree vertical lens.
      const {x,y,z}=run.goal.clone().sub(player.eye).applyQuaternion(player.look.clone().invert())
      const halfHeight=-z*Math.tan(69*Math.PI/360)
      assert.ok(Math.abs(y)<halfHeight&&Math.abs(x)<halfHeight*16/9,`${id} target in view`)
    }
    results.length=0
    run.go()
  }
  const won=()=>{
    const trial=run.current
    assert.ok(trial)
    assert.equal(run.state,'won',`${trial.id} ${run.score}/${trial.total} ${run.reason}`)
    assert.equal(run.score,trial.total)
    assert.ok(run.scoreTime>0&&run.scoreTime<=trial.medals[1])
    assert.equal(run.rate,run.scoreTime<=trial.medals[0]?3:2)
    assert.equal(run.best[trial.id],run.scoreTime)
    run.step()
    assert.deepEqual(results,['won'])
  }
  const fly=()=>{
    const ride=player.fleet.current
    assert.ok(ride)
    let rings=0
    const emit=bay.emit
    bay.emit=event=>{if(event.kind==='ring')rings++}
    // Check the approach corridor as well as the actual flight. A ring
    // inside the arch is useless if the next bearing leads into the rock.
    const route=run.current?.route
    assert.ok(route&&run.current)
    let prev=vec(run.current.spot)
    for(const goal of route){
      const path=vec(goal).sub(prev)
      const length=path.length()
      const side=path.normalize().clone().cross(up).normalize()
      for(const offset of [-4,0,4]){
        const origin=prev.clone().addScaledVector(side,offset)
        assert.ok(!bay.cast(origin,path,length,ride.p.body),`Flight path to ${goal}`)
      }
      prev=vec(goal)
    }
    // A keyboard pilot makes one decision every 200 ms. Coast for tight
    // turns, lead the gate by the current momentum and tap altitude keys.
    for(let i=0;i<200&&run.state==='racing';i++){
      const body=ride.p.body
      const velocity=v(body.linvel())
      const d=run.goal.clone().sub(body.translation())
      const dy=d.y-velocity.y*.23
      const ahead=d.addScaledVector(velocity,-.26).addScaledVector(run.normal,-9)
      const angle=Math.atan2(-ahead.x,-ahead.z)-ride.yaw-body.angvel().y*.11
      const error=Math.atan2(Math.sin(angle),Math.cos(angle))
      step(12,{
        forward:Math.abs(error)<.77?1:0,
        side:Math.abs(error)<.125?0:Math.sign(-error),
        jump:dy>1.3,down:dy< -1.3,
      })
    }
    bay.emit=emit
    won()
    assert.equal(rings,route.length)
    assert.equal(ride.p.health,1)
  }
  const retry=()=>{
    assert.equal(run.state,'lost')
    assert.deepEqual(results,['lost'])
    assert.ok(run.reason)
    run.retry()
    assert.ok(run.waiting)
    assert.equal(run.score,0)
    assert.equal(run.reason,'')
    results.length=0
    step(30)
    run.go()
  }
  const sandbox=()=>{
    hand.placing('duck')
    hand.place(false)
    hand.cancel()
    bay.settings.night=.69
    step(8)
    const prior=timeline.snapshot()
    const duration=timeline.duration
    return ()=>{
      run.leave()
      assert.equal(run.current,undefined)
      verifySnapshot(prior,timeline.snapshot())
      assert.equal(timeline.duration,duration)
      assert.ok(timeline.canUndo)
    }
  }
  return {bay,player,hand,timeline,run,results,step,aim,start,won,fly,retry,sandbox}
}

test('Field tests use real controls and preserve the sandbox between runs',async t=>{
  const {bay,player,hand,timeline,run,results,step,aim,start,won,fly}=await course()
  t.after(()=>bay.dispose())

  // Start with a player-built assembly, a crater, different weather and an active driver.
  bay.settings.rain=.35
  bay.strike(vec([30,0,33]),2,2.4)
  step(6)
  aim([9,0,28])
  hand.placing('rig')
  hand.place(false)
  step(12)
  hand.select(5)
  hand.wheel(2)
  const buggy=Array.from(bay.pieces.values()).find(p=>p.spec.item==='buggy')
  assert.ok(buggy)
  aim(v(buggy.body.translation()).toArray())
  hand.interact()
  assert.equal(player.fleet.current?.p,buggy)
  step(9,{forward:1})
  const original=timeline.snapshot()
  const duration=timeline.duration
  assert.ok(timeline.canUndo&&duration>0)

  await t.test('Lift a beach ball, sight through the ring and launch with F',()=>{
    start('basket')
    assert.equal(hand.tool.id,'lift')
    assert.equal(hand.hover?.piece?.spec.item,'ball')
    hand.primary()
    step(24)
    assert.equal(hand.held?.spec.item,'ball')
    aim(run.goal.toArray())
    step(36)
    hand.launch()
    step(90)
    won()
  })

  await t.test('Launch the steel ball and clear the rack',()=>{
    start('strike')
    assert.equal(hand.hover?.piece?.spec.item,'bowling')
    hand.launch()
    step(156)
    assert.ok(run.score>=7)
    if(run.score<10){
      hand.select(1)
      aim(run.goal.toArray())
      hand.primary()
      step(54)
      hand.end()
      step(120)
    }
    won()
  })

  await t.test('Charge and release Pulse at two different sections of Crash Hall',()=>{
    start('demolition')
    assert.equal(hand.tool.id,'pulse')
    assert.ok(hand.hover?.piece?.spec.group?.startsWith('Crash hall'))
    hand.primary()
    step(52)
    hand.end()
    step(26)
    assert.ok(run.score>0)
    aim([-38.6,4.2,24.4])
    hand.primary()
    step(52)
    hand.end()
    step(90)
    won()
  })

  await t.test('Overshoot with boost, retry, jump straight and land on the pier',()=>{
    start('gap')
    step(390,{forward:1,sprint:true})
    assert.equal(run.state,'lost')
    assert.deepEqual(results,['lost'])
    assert.equal(run.best.gap,undefined)
    run.retry()
    results.length=0
    step(30)
    assert.ok(run.waiting)
    run.go()
    step(180,{forward:1})
    const ride=player.fleet.current
    assert.ok(ride)
    assert.ok(Math.abs(ride.p.body.translation().x)<.02)
    assert.ok(Math.abs(ride.yaw)<.001)
    step(84,{forward:1})
    assert.equal(ride.ground,0)
    assert.ok(ride.p.body.translation().y>8)
    step(180,{forward:1})
    won()
    const {x,z}=ride.p.body.translation()
    assert.ok(Math.abs(x)<.3&&z< -90&&z> -125&&ride.ground>1)
    const silver=run.best.gap
    start('gap')
    step(60,{forward:1,sprint:true})
    step(360,{forward:1})
    won()
    assert.ok(run.best.gap<silver)
    assert.equal(run.rate,3)
  })

  await t.test('Fly the gates at keyboard speed through Needle Arch and over Echo Ridge',()=>{
    start('air')
    fly()
  })

  await t.test('A charged Pulse still breaks the delivery crate and ends the run',()=>{
    start('freight')
    const crate=hand.hover?.piece
    assert.ok(crate&&crate.spec.item==='crate')
    hand.select(1)
    hand.primary()
    step(52)
    hand.end()
    step(5)
    assert.equal(crate.body.isValid(),false)
    assert.equal(run.state,'lost')
    assert.match(run.reason,/crate broke/)
    assert.deepEqual(results,['lost'])
    assert.equal(run.best.freight,undefined)
  })

  await t.test('Click both Tether anchors, press E and tow the crate across Breakwater',()=>{
    start('freight')
    assert.equal(hand.tool.id,'cable')
    const crate=hand.hover?.piece
    assert.ok(crate)
    assert.equal(crate.spec.item,'crate')
    hand.primary()
    step(24)
    aim([-21.3,.81,0])
    assert.equal(hand.hover?.piece?.spec.item,'buggy')
    hand.primary()
    step(15)
    hand.interact()
    const car=player.fleet.current?.p
    assert.ok(car&&run.current)
    assert.ok(bay.assembly(car.spec.id).includes(crate))
    step(420,{forward:1})
    won()
    assert.ok(crate.body.isValid())
    assert.ok(v(crate.body.translation()).distanceTo(run.goal)<run.current.radius)
  })

  await t.test('Print three real sheets through the changing hoop with E',()=>{
    start('forms')
    for(const [i,x] of [-124,-127.6,-120.4].entries()){
      if(i)aim([x,1.35,-2.4])
      assert.equal(hand.hover?.piece?.spec.item,'printer')
      hand.interact()
      assert.equal(run.score,i)
      step(44)
      assert.equal(run.score,i+1)
    }
    won()
    assert.equal(Array.from(bay.pieces.values()).filter(p=>p.spec.item==='form').length,3)
  })

  await t.test('Lift Pip’s tray, drop onto the pad and bounce through the hoop',()=>{
    start('bounce')
    const tray=hand.hover?.piece
    assert.ok(tray&&tray.spec.item==='plate')
    const suit=bay.assembly(tray.spec.id).find(p=>p.spec.item==='torso')
    assert.ok(suit)
    hand.primary()
    step(10)
    assert.equal(hand.held,tray)
    aim([0,2.1,-100])
    step(40)
    hand.end()
    step(180)
    won()
    assert.equal(bay.assembly(suit.spec.id).length,7)
    assert.ok(tray.lastBounce>=tray.spec.born)
    assert.ok(suit.body.translation().y>run.goal.y&&suit.body.linvel().y>0)
  })

  await t.test('Miss the duck pen, retry and carry the gravity orb into the circle',()=>{
    start('ducks')
    hand.interact()
    step(300)
    assert.equal(run.state,'lost')
    assert.match(run.reason,/flock scattered/)
    assert.equal(run.best.ducks,undefined)
    run.retry()
    results.length=0
    step(30)
    run.go()
    const orb=hand.hover?.piece
    assert.ok(orb&&orb.spec.item==='flux')
    hand.primary()
    step(12)
    aim([0,1,-13])
    step(33)
    assert.equal(hand.held,orb)
    hand.interact()
    assert.ok(orb.spec.cue&&orb.spec.cue>bay.time)
    step(110)
    assert.equal(run.score,0)
    step(220)
    won()
    assert.equal(orb.body.isValid(),false)
    assert.ok(bay.chaos.events.some(e=>e.kind==='implosion'))
  })

  await t.test('Drive the wagon down Landing Pier and brake for both stops',()=>{
    start('parking')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='wagon')
    for(const [i,z] of [-99,-121].entries()){
      assert.equal(run.goal.z,z)
      for(let j=0;j<40&&ride.p.body.translation().z-z>4.5;j++)step(6,{forward:1})
      assert.ok(ride.speed>10)
      assert.equal(run.score,i)
      step(90,{brake:true})
      assert.ok(ride.speed<.72&&ride.ground>=2)
      assert.equal(run.score,i+1)
    }
    won()
  })

  await t.test('Recycle ballast and let four lift balloons raise the platform',()=>{
    start('ballast')
    assert.equal(hand.tool.id,'erase')
    const weight=hand.hover?.piece
    assert.ok(weight&&weight.spec.item==='cube')
    const deck=bay.assembly(weight.spec.id).find(p=>p.spec.item==='plate')
    assert.ok(deck)
    hand.primary()
    step(20)
    assert.equal(run.score,1)
    aim([-123.46,.74,-1.18])
    assert.equal(hand.hover?.piece?.spec.item,'cube')
    hand.primary()
    step(360)
    won()
    assert.ok(deck.body.translation().y>run.goal.y)
    assert.equal(bay.assembly(deck.spec.id).filter(p=>p.spec.item==='buoy').length,4)
  })

  await t.test('Ask both inspectors to follow and walk them to the bridge entrance',()=>{
    start('tour')
    assert.equal(hand.hover?.piece?.spec.human?.job,'auditor')
    hand.interact()
    step(20)
    assert.equal(run.score,1)
    aim(run.goal.toArray())
    step(144,{forward:1})
    aim([-35.5,1.29,3.3])
    assert.equal(hand.hover?.piece?.spec.human?.job,'foreman')
    hand.interact()
    step(14)
    assert.equal(run.score,2)
    aim(run.goal.toArray())
    step(144,{forward:1})
    step(510)
    won()
    assert.ok(player.position.distanceTo(run.goal)<3)
  })

  await t.test('Take the launch under Breakwater and boost through Needle Arch for gold',()=>{
    start('wake')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='launch')
    const {body}=ride.p
    // Tap A or D every 200 ms, allowing for the turn already under way.
    // Stay off boost until the channel opens out past Landing Pier.
    for(let i=0;i<170&&run.state==='racing';i++){
      const ahead=run.goal.clone().sub(body.translation())
        .addScaledVector(body.linvel(),-.08).addScaledVector(run.normal,-8)
      const angle=Math.atan2(-ahead.x,-ahead.z)-ride.yaw-body.angvel().y*.44
      const error=Math.atan2(Math.sin(angle),Math.cos(angle))
      step(12,{forward:1,side:Math.abs(error)<.08?0:Math.sign(-error),sprint:run.score>=6})
    }
    won()
    assert.equal(run.rate,3)
    assert.equal(ride.p.health,1)
  })

  await t.test('Leaving restores the active ride, scene, weather, tool, undo and rewind',()=>{
    run.leave()
    assert.equal(run.current,undefined)
    assert.equal(run.waiting,false)
    verifySnapshot(original,timeline.snapshot())
    assert.equal(player.fleet.current?.p,bay.pieces.get(original.pilot.ride))
    assert.equal(hand.active,5)
    assert.equal(hand.tintIndex,1)
    assert.equal(timeline.duration,duration)
    assert.ok(timeline.canUndo&&timeline.begin())
    timeline.seek(.12)
    timeline.finish()
    assert.ok(bay.time<original.world.time)
    assert.ok(timeline.undo())
    assert.ok(bay.ties.size<original.world.ties.length)
  })

  await t.test('Both players can board separate launches from the pier without adjusting their aim',()=>{
    const berth=sites.find(s=>s.name==='Launch berth')
    assert.ok(berth)
    timeline.split(true)
    const guest=timeline.guest
    assert.ok(guest)
    const primary=bay.onStep
    bay.onStep=()=>{primary();guest.step()}
    player.teleport(vec(berth.pos),berth.yaw,berth.pitch)
    guest.regroup()
    step(8)
    for(const pilot of [{player,hand},guest]){
      assert.ok(pilot.player.grounded)
      pilot.hand.target()
      const boat=pilot.hand.interaction
      assert.ok(boat&&boat.spec.item==='launch'&&boat.body.isFixed())
      pilot.hand.interact()
      assert.equal(pilot.player.fleet.current?.p,boat)
      assert.ok(boat.body.isDynamic())
    }
    assert.notEqual(player.fleet.driver,guest.player.fleet.driver)
    guest.controls.forward=1
    step(120,{forward:1})
    for(const pilot of [player,guest.player]){
      assert.ok(pilot.position.x>30)
      assert.equal(pilot.fleet.current?.p.health,1)
    }
  })
})

test('All 42 field tests have unique records and stable global indices',()=>{
  assert.equal(new Set(trials.map(t=>t.id)).size,42)
  assert.equal(trials.length,42)
  for(const [i,t] of trials.entries()){
    assert.equal(t.map,i<12?'bay':i<18?'district':i<24?'alpine':i<30?'campo':i<39?'galleria':i===39?'bay':'campo')
    assert.ok(t.medals[0]>0&&t.medals[1]>t.medals[0])
    if(t.route){
      assert.deepEqual(t.target,t.route[0])
      assert.equal(t.total,t.route.length)
    }
  }
})

test('Novy Dvor field tests use the stadium, supermarket, pool, building site and viaduct',async t=>{
  const {bay,player,hand,run,step,aim,start,won,fly,retry,sandbox}=await course('district')
  t.after(()=>bay.dispose())
  const restore=sandbox()

  await t.test('Shoot all three beach balls between the real goalposts',()=>{
    start('penalty')
    assert.equal(hand.hover?.piece?.spec.item,'ball')
    for(const [i,x] of [-112,-113.34,-110.66].entries()){
      aim([x,.6,13])
      assert.equal(hand.hover?.piece?.spec.item,'ball')
      hand.launch()
      step(26)
      assert.equal(run.score,i+1)
    }
    won()
  })

  await t.test('Lift both melons off the stands and settle them in a single basket',()=>{
    start('checkout')
    assert.equal(hand.hover?.piece?.spec.item,'melon')
    for(const sign of [-1,1]){
      aim([-30+sign*1.35,1.18,-9])
      hand.primary()
      step(9)
      const melon=hand.held
      assert.ok(melon&&melon.spec.item==='melon')
      aim([-30+sign*.21,1.22,-9.2])
      step(32)
      assert.ok(melon.body.isValid())
      assert.equal(run.score,sign<0?0:1)
      hand.end()
      step(48)
      assert.equal(run.score,sign<0?1:2)
      assert.ok(melon.body.translation().y>.56)
    }
    won()
  })

  await t.test('Walking off the board fails, jumping at the lip lands in the pool',()=>{
    start('dive')
    step(125,{forward:1})
    retry()
    step(10,{forward:1})
    step(100,{forward:1,jump:true})
    won()
    assert.ok(player.grounded&&player.position.y< -1.6)
  })

  await t.test('Open the annex with a single Pulse and step over the rubble',()=>{
    start('annex')
    assert.equal(hand.tool.id,'pulse')
    assert.equal(hand.hover?.piece?.spec.material,'brick')
    const columns=Array.from(bay.pieces.values()).filter(p=>{
      const {x,y,z}=p.body.translation()
      return p.spec.group==='Extension · frame'&&p.spec.material==='concrete'&&Math.abs(z+100)<.3&&Math.abs(x+78)<4.2&&y<2.6
    })
    assert.equal(columns.length,2)
    hand.primary()
    hand.end()
    step(25)
    assert.equal(run.score,1)
    step(70,{forward:1})
    step(80,{forward:1,jump:true})
    won()
    assert.ok(columns.every(p=>p.body.isValid()&&p.body.isFixed()&&p.health>0))
    assert.ok(player.position.z< -102)
  })

  await t.test('Boost over the viaduct and brake for the terminal stop',()=>{
    start('viaduct')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='wagon')
    for(let i=0;i<32&&ride.p.body.translation().z> -120;i++)
      step(12,{forward:1,sprint:ride.p.body.translation().z> -64})
    assert.equal(run.score,1)
    assert.equal(ride.ground,0)
    assert.ok(ride.p.body.translation().y>4)
    step(155,{brake:true})
    won()
    assert.ok(ride.ground>=2&&ride.speed<.9)
  })

  await t.test('Clear the high rises and turn behind the crane',()=>{
    start('skyline')
    fly()
  })
  restore()
})

test('Val Brina field tests follow the ice, cableway, hotel and both downhill runs',async t=>{
  const {bay,player,hand,run,step,aim,start,won,fly,retry,sandbox}=await course('alpine')
  t.after(()=>bay.dispose())
  const restore=sandbox()

  await t.test('Take the high jump at normal speed and put the buggy back on its wheels',()=>{
    start('ski')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='buggy')
    step(438,{forward:1})
    assert.equal(run.score,2)
    assert.equal(ride.ground,0)
    assert.ok(ride.p.body.translation().y>21)
    step(160,{forward:1})
    won()
    assert.ok(ride.ground>=2&&ride.p.body.translation().y<2)
  })

  await t.test('Give the chair one spin and let it coast to a stop on the painted house',()=>{
    start('curling')
    const chair=hand.hover?.piece
    assert.ok(chair&&chair.spec.item==='chair')
    hand.interact()
    step(12)
    assert.ok(Math.abs(chair.body.angvel().y)>4)
    assert.ok(chair.body.linvel().z< -4)
    step(424)
    won()
    assert.ok(v(chair.body.linvel()).length()<.7)
    assert.ok(v(chair.body.translation()).distanceTo(run.goal)<4)
  })

  await t.test('Repair the actual hotel fixtures from the front desk',()=>{
    start('repair')
    for(const [i,item] of ['monitor','printer','piano'].entries()){
      if(i)aim(run.goal.toArray())
      const fixture=hand.hover?.piece
      assert.ok(fixture&&fixture.spec.item===item,`Visible ${item}`)
      assert.ok(fixture.health<.6)
      hand.repair()
      step(26)
      assert.equal(fixture.health,1)
      assert.equal(run.score,i+1)
    }
    won()
  })

  await t.test('Weld and hoist both cases after the cable car has left the platform',()=>{
    start('tram')
    assert.equal(hand.tool.id,'weld')
    assert.equal(hand.hover?.piece?.spec.item,'cube')
    step(558)
    assert.ok(run.goal.z<42&&player.position.y>59)
    for(const sign of [-1,1]){
      aim([run.goal.x+.55*sign,run.goal.y-.78,run.goal.z])
      assert.equal(hand.hover?.piece?.spec.item,'cube')
      hand.primary()
      step(14)
    }
    assert.equal(run.score,1)
    hand.select(0)
    aim([run.goal.x-.55,run.goal.y-.78,run.goal.z])
    hand.primary()
    step(10)
    const held=hand.held
    assert.ok(held)
    const cases=bay.assembly(held.spec.id)
    assert.equal(cases.length,2)
    aim([run.goal.x-.52,run.goal.y+.67,run.goal.z])
    step(60)
    won()
    assert.ok(cases.every(p=>p.body.translation().y>run.goal.y))
  })

  await t.test('A straight descent misses a flag. Steer between all five gates on retry.',()=>{
    start('slalom')
    step(260,{forward:1})
    retry()
    const ride=player.fleet.current
    assert.ok(ride)
    // Use 100 ms steering taps and coast at about 20 m/s on the steep grade.
    for(let i=0;i<145&&run.state==='racing';i++){
      const body=ride.p.body
      const ahead=run.goal.clone().sub(body.translation()).addScaledVector(body.linvel(),-.28)
      const error=Math.atan2(-ahead.x,Math.max(-ahead.z,1.3))-ride.yaw-body.angvel().y*.19
      step(6,{
        forward:ride.speed<19?1:0,brake:ride.speed>24,
        side:Math.abs(error)<.074?0:Math.sign(-error),
      })
    }
    won()
    assert.ok(ride.ground>=2&&ride.p.body.translation().z< -149)
  })

  await t.test('Climb beside the moving cableway and turn clear of the summit mast',()=>{
    start('summit')
    fly()
  })
  restore()
})

test('Campo Volo field tests exercise the workshop, cargo apron, circuit and basin',async t=>{
  const {bay,player,hand,run,step,aim,start,won,retry,sandbox}=await course('campo')
  t.after(()=>bay.dispose())
  const restore=sandbox()

  await t.test('Move the loaded pallet with the working forks and set it down intact',()=>{
    start('loading')
    const truck=player.fleet.current?.p
    assert.ok(truck?.fork)
    const cargo=Array.from(bay.pieces.values()).filter(p=>{
      const {x,z}=p.body.translation()
      return Math.hypot(x+69,z-13.87)<1.2
    })
    const pallet=cargo.find(p=>p.spec.item==='pallet')
    const cartons=cargo.filter(p=>p.spec.item==='carton')
    assert.ok(pallet)
    assert.equal(cartons.length,4)
    step(53,{forward:1})
    step(65)
    assert.equal(run.score,0)
    step(79,{jump:true})
    step(55)
    assert.equal(run.score,1)
    assert.ok(truck.fork.height>1.3&&pallet.body.translation().y>1.3)
    step(78,{forward:1})
    step(60)
    assert.equal(run.score,2)
    assert.ok(cartons.every(p=>p.body.translation().y>1.62))
    step(135,{down:true})
    won()
    assert.ok(cartons.every(p=>p.body.isValid()&&Math.abs(p.body.translation().y-.505)<.03))
    assert.ok(v(pallet.body.translation()).distanceTo(run.goal)<2)
  })

  await t.test('Axle the deck to its plinth and power two revolutions',()=>{
    start('fan')
    assert.equal(hand.tool.id,'axle')
    const deck=hand.hover?.piece
    assert.ok(deck&&deck.spec.item==='plate')
    assert.ok(hand.hover&&hand.hover.normal.y>.95)
    hand.primary()
    step(14)
    aim([29,.51,6.5])
    assert.equal(hand.hover?.piece?.spec.item,'cube')
    hand.primary()
    step(20)
    assert.equal(run.score,1)
    aim([27.88,1.57,6])
    assert.equal(hand.hover?.piece?.spec.item,'thruster')
    hand.interact()
    step(115)
    won()
    assert.ok(Math.abs(deck.body.angvel().y)>10)
  })

  await t.test('Steer the north bend without leaving the banking',()=>{
    start('bank')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='wagon')
    let crest=0
    for(let i=0;i<165&&run.state==='racing';i++){
      const body=ride.p.body
      const ahead=run.goal.clone().sub(body.translation()).addScaledVector(body.linvel(),-.16).addScaledVector(run.normal,-7)
      const error=Math.atan2(-ahead.x,-ahead.z)-ride.yaw-body.angvel().y*.21
      step(6,{forward:ride.speed<24?1:0,side:Math.abs(error)<.095?0:Math.sign(-error)})
      const {x,y,z}=body.translation()
      crest=Math.max(crest,y)
      const bend=Math.hypot(Math.max(0,Math.abs(x)-158),Math.max(0,Math.abs(z)-173))
      assert.ok(Math.abs(bend-74)<13)
    }
    won()
    assert.ok(crest>4&&ride.ground>=2&&Math.abs(ride.yaw+Math.PI/2)<.3)
  })

  await t.test('A loose fan spoils the run. Weld it on and send the sled through the gate.',()=>{
    start('sled')
    assert.equal(hand.tool.id,'weld')
    assert.equal(hand.hover?.piece?.spec.item,'thruster')
    hand.interact()
    step(3)
    retry()
    const motor=hand.hover?.piece
    assert.ok(motor&&motor.spec.item==='thruster')
    hand.primary()
    step(12)
    aim([-27,.16,21.6])
    const deck=hand.hover?.piece
    assert.ok(deck&&deck.spec.item==='plate')
    hand.primary()
    step(14)
    assert.equal(run.score,1)
    aim(v(motor.body.translation()).toArray())
    hand.interact()
    step(160)
    won()
    assert.equal(bay.assembly(deck.spec.id).filter(p=>p.spec.item==='thruster'&&p.powered).length,2)
    assert.ok(deck.body.linvel().z< -25)
  })

  await t.test('Tether a third balloon and lift the steel deck through open water',()=>{
    start('salvage')
    assert.equal(hand.tool.id,'cable')
    const orange=hand.hover?.piece
    assert.ok(orange&&orange.spec.item==='buoy'&&!orange.powered)
    hand.primary()
    step(14)
    aim([139.35,-4.32,-72])
    const blue=hand.hover?.piece
    assert.ok(blue&&blue.spec.item==='buoy'&&blue!==orange)
    hand.primary()
    step(12)
    assert.equal(run.score,1)
    const deck=bay.assembly(orange.spec.id).find(p=>p.spec.item==='plate')
    assert.ok(deck&&deck.body.translation().y< -8)
    hand.interact()
    assert.ok(blue.powered&&orange.powered)
    step(330)
    won()
    assert.ok(deck.body.translation().y>=run.goal.y)
  })

  await t.test('Trim the run-up and land on the inner painted circle at Salto lungo',()=>{
    start('landing')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='buggy')
    step(420,{forward:1})
    assert.equal(ride.ground,0)
    assert.equal(run.score,1)
    assert.ok(ride.p.body.translation().y>21)
    step(185,{forward:1})
    won()
    const {x,z}=ride.p.body.translation()
    assert.ok(Math.hypot(x,z+191)<12&&ride.ground>=2)
  })

  await t.test('Take off, hear the chime and brake to a three-wheel stop in the landing ring',()=>{
    start('solo')
    const ride=player.fleet.current
    assert.ok(ride&&ride.p.spec.item==='avion')
    step(540,{forward:1})
    assert.equal(run.score,1)
    assert.ok(!ride.ground&&ride.air>4&&ride.p.body.translation().y>17)
    step(560,{forward:-1})
    won()
    const {x,z}=ride.p.body.translation()
    assert.ok(ride.ground===3&&ride.speed<.7&&Math.hypot(x-run.goal.x,z-run.goal.z)<12)
    assert.equal(run.rate,3)
    assert.equal(ride.p.health,1)
  })

  await t.test('Bank around the radio mast, dip over the pool and cross the hangar on the mail run',()=>{
    start('postale')
    const ride=player.fleet.current,route=run.current?.route
    assert.ok(ride&&ride.p.spec.item==='avion'&&route)
    const {body}=ride.p
    // A keyboard pilot looks ahead into the next turn every 200 ms.
    for(let i=0;i<200&&run.state==='racing';i++){
      const delta=run.goal.clone().sub(body.translation())
      const next=vec(route[run.score+1]??route[run.score]).sub(run.goal).normalize()
      delta.addScaledVector(next,Math.max(0,34-delta.length()*.54))
      const angle=Math.atan2(-delta.x,-delta.z)-ride.yaw-body.angvel().y*.43
      const error=Math.atan2(Math.sin(angle),Math.cos(angle))
      const climb=delta.y-body.linvel().y*.67
      step(12,{forward:1,side:Math.abs(error)<.096?0:Math.sign(-error),jump:climb>4&&run.score>0,down:climb< -3})
    }
    won()
    assert.equal(run.rate,3)
    assert.equal(ride.p.health,1)
  })
  restore()

  await t.test('Air mail puts the pilot within boarding range without adjusting the view',()=>{
    const post=campoSites.find(s=>s.name==='Air mail')
    assert.ok(post)
    player.teleport(vec(post.pos),post.yaw,post.pitch)
    step(8)
    hand.target()
    assert.ok(player.grounded&&hand.interaction?.spec.item==='avion')
    hand.interact()
    assert.equal(player.fleet.current?.p.spec.item,'avion')
  })
})

test('Galleria Aurora field tests use the building, the machines and the beams',async t=>{
  const {bay,player,run,hand,step,aim,start,won,retry,sandbox}=await course('galleria')
  t.after(()=>bay.dispose())
  const restore=sandbox()
  await t.test('Take the drive-through route from the parking ramp to the north lot',()=>{
    start('express')
    const car=player.fleet.current
    assert.ok(car?.p.spec.item==='buggy')
    step(840,{forward:1})
    won()
    assert.ok(car.p.body.translation().z< -81)
    assert.ok(bay.hits.length>0||bay.rubble.size>0)
  })

  await t.test('Wire the interval timer and get three real cans out of the soda machine',()=>{
    start('refectory')
    assert.equal(hand.tool.id,'wire')
    assert.equal(hand.hover?.piece?.spec.item,'timer')
    for(let i=0;i<3;i++)hand.interact()
    hand.primary()
    aim(run.goal.toArray())
    assert.equal(hand.hover?.piece?.spec.item,'vending')
    const before=[...bay.pieces.values()].filter(p=>p.spec.item==='soda').length
    hand.primary()
    step(150)
    won()
    assert.equal([...bay.pieces.values()].filter(p=>p.spec.item==='soda').length,before+3)
  })

  await t.test('The four crossing beams actually ring the pianos in order',()=>{
    start('matinee')
    const emit=bay.emit
    const keys:number[]=[]
    bay.emit=e=>{if(e.kind==='clink'&&e.item==='piano')keys.push(e.point.z)}
    try{step(220,{sprint:true,forward:1})}finally{bay.emit=emit}
    won()
    assert.deepEqual(keys,[-19,-25,-31,-37])
  })

  await t.test('Carry a parcel on the moving stairs and put it on the landing',()=>{
    start('upstairs')
    const parcel=hand.hover?.piece
    assert.ok(parcel?.spec.item==='carton')
    hand.primary()
    aim(run.goal.toArray())
    step(18)
    step(146,{forward:1})
    assert.equal(hand.held,parcel)
    aim(run.goal.toArray())
    step(25)
    assert.ok(v(parcel.body.translation()).distanceTo(run.goal)<1)
    hand.end()
    step(90)
    won()
    assert.equal(run.rate,3)
    assert.ok(parcel.body.isValid()&&player.position.y>5)
    assert.ok(Math.abs(parcel.body.translation().y-5.905)<.06)
  })

  await t.test('Unpin a heavy ball above the dry flume and let it follow the bend',()=>{
    start('flume')
    const ball=hand.hover?.piece
    assert.equal(ball?.spec.item,'bowling')
    hand.primary(true)
    step(560)
    won()
    assert.ok(ball&&ball.body.translation().y<0)
  })

  await t.test('All six panes on either side of the door respond to charged pulses',()=>{
    start('clearance')
    for(const z of [3.27,13.73,1.29,11.75,5.25,15.71]){
      if(run.state==='won')break
      aim([22.06,1.71,z])
      hand.primary()
      step(45)
      hand.end()
      step(12)
    }
    won()
  })

  await t.test('Set a crate down and leave the pressure pad powered',()=>{
    start('nightShift')
    const crate=hand.hover?.piece
    assert.ok(crate&&crate.spec.item==='crate')
    hand.primary()
    aim(run.goal.clone().setY(.89).toArray())
    hand.wheel(3.2)
    step(49)
    hand.end()
    step(150)
    won()
    assert.equal(crate.health,1)
  })

  await t.test('Breaking the wrong side loses the round. Retry with precision',()=>{
    start('bridge')
    const knock=(x:number)=>{
      aim([x,5.23,-15])
      for(let i=0;i<3&&run.state==='racing';i++){
        hand.primary()
        step(45)
        hand.end()
        step(28)
      }
      step(117)
    }
    knock(3.2)
    retry()
    knock(-3.2)
    won()
  })

  await t.test('Dive in a full sprint before losing footing at the edge',()=>{
    start('plunge')
    step(34,{forward:1,sprint:true})
    assert.ok(player.dive('foreman'))
    step(98)
    won()
    assert.ok(player.tumbling)
  })
  restore()
})
