import assert from 'node:assert/strict'
import { cpus } from 'node:os'
import { randomStream, STEP, vec } from '../src/sim/kit.ts'
import { SAVE_MAPS, type FieldSave } from '../src/sim/record.ts'
import { validSave } from '../src/storage.ts'
import { scene } from '../tests/scene.ts'

const requested=process.argv.slice(2)
const maps=requested.length?requested:SAVE_MAPS
const measure=(frames:number,step:()=>void)=>{
  const times:number[]=[]
  const cpu=process.cpuUsage()
  for(let i=0;i<frames;i++){
    const start=performance.now()
    step()
    times.push(performance.now()-start)
  }
  const elapsed=process.cpuUsage(cpu)
  times.sort((a,b)=>a-b)
  const at=(n:number)=>Number(times[Math.floor((frames-1)*n)].toFixed(2))
  return {frames,median:at(.5),p95:at(.95),max:at(1),cpuMs:Math.round((elapsed.user+elapsed.system)/1000)}
}

async function exercise(map:FieldSave['map']){
  Math.random=randomStream(49381)
  const {bay,player,tick,timeline}=await scene(map)
  const advance=()=>{tick();timeline.record()}
  try{
    const baseline=measure(120,advance)
    const start=timeline.snapshot()
    const pos=player.position.clone().add(vec([0,1.05,-10]))
    const event=bay.make('nova',pos)
    bay.make('scatter',pos.clone().add(vec([6,0,-1])))
    bay.make('flux',pos.clone().add(vec([-3,0,-7])))
    bay.chaos.trigger(event)
    const cascade=measure(390,advance)
    const after=timeline.save(map)
    assert.ok(validSave(JSON.parse(JSON.stringify(after))),`${map} could not save the aftermath`)
    assert.ok(after.data.world.hits.length>start.world.hits.length)
    assert.ok(timeline.begin())
    const rewind=measure(186,()=>timeline.seek(STEP*2.7))
    timeline.finish()
    assert.equal(bay.chaos.events.length,0)
    assert.equal(bay.pieces.size,start.world.bodies.length)
    assert.equal(bay.hits.length,start.world.hits.length)
    assert.equal(bay.marks.length,start.world.marks.length)
    assert.ok(validSave(timeline.save(map)))
    console.log(map,{bodies:bay.pieces.size,impacts:after.data.world.hits.length,marks:after.data.world.marks.length})
    console.table({baseline,cascade,rewind})
  }finally{bay.dispose()}
}

console.log(cpus()[0].model,process.version,'· simulation only · wall time in ms per call · total process CPU in ms')
for(const map of maps){
  if(!SAVE_MAPS.some(name=>name===map))throw new Error('Choose a map from '+SAVE_MAPS.join(', '))
  await exercise(map as FieldSave['map'])
}
