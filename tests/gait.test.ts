import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { freshBay } from './scene.ts'
import { Explorer } from '../src/sim/explorer.ts'
import { neutral } from '../src/sim/types.ts'

async function walk(t:TestContext){
  const b=await freshBay()
  t.after(()=>b.dispose())
  b.surface.box([120,2,120],[0,-1,0])
  // A kerb the controller steps up onto after the hand-over.
  b.surface.box([20,.3,40],[0,.15,-30])
  const p=new Explorer(b,[0,.92,0])
  const c=neutral()
  b.onStep=()=>{p.view(1);p.step(c)}
  return {b,p,c}
}
const script=(i:number,c:ReturnType<typeof neutral>)=>{
  c.forward=1
  c.side=i>90?.4:0
  c.sprint=i>=40&&i<100
  c.jump=i>=64&&i<67||i>=20&&i<22
}

test('a pilot resumed from a capture and its gait replays the same steps',async t=>{
  const a=await walk(t),z=await walk(t)
  let kerb=false
  for(let i=1;i<=120;i++){
    script(i,a.c)
    a.b.step()
    if(i>60)script(i,z.c)
    z.b.step()
    if(i===60){
      z.p.restore(a.p.capture())
      z.p.resume(a.p.gait())
    }
    if(i>60)assert.ok(a.p.position.distanceTo(z.p.position)<1e-9,`tick ${i}: ${a.p.position.distanceTo(z.p.position)}`)
    kerb||=a.p.grounded&&a.p.position.y>1.1
  }
  assert.ok(kerb,'The walk never stepped onto the kerb')
  assert.ok(a.p.position.z< -14)
})
