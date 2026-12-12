import assert from 'node:assert/strict'
import { test } from 'node:test'
import R from '@dimforge/rapier3d-compat'
import { type BufferAttribute, InstancedMesh, Mesh, Vector3 } from 'three'
import { cabinetAt } from '../src/galleria/entertainment.ts'
import type { Galleria } from '../src/galleria/index.ts'
import { down, quat, vec } from '../src/sim/kit.ts'
import type { XYZ } from '../src/world-contract.ts'
import { scene } from './scene.ts'

test('Galleria Aurora · after closing',async t=>{
  const {bay,player,areas,tick,controls}=await scene('galleria')
  t.after(()=>bay.dispose())
  const mall=areas[0] as Galleria
  for(let i=1;i<38;i++)tick()

  function height(x:number,y:number,z:number) {
    // Loose fragments continue to settle on the fallen deck during a restore.
    const hit=bay.cast(new Vector3(x,y,z),down,40,player.body,c=>!!c.parent()?.isFixed())
    assert.ok(hit,`Missing surface at ${x},${z}`)
    return +hit.point.y.toFixed(3)
  }
  await t.test('Clear arrivals, supported glass and populated map budget',()=>{
    assert.equal(bay.hits.length,0)
    assert.equal(bay.rubble.size,0)
    assert.equal(mall.sites.length,8)
    for(const {pos,name} of mall.sites){
      const [x,y,z]=pos
      assert.ok(Math.abs(height(x,y+1.5,z)-y+.92)<.013,name)
      const collision=bay.world.intersectionWithShape(vec(pos),quat(),player.capsule.shape,
        R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,player.body)
      assert.ok(!collision,name)
    }
    const groups=new Set([...bay.pieces.values()].map(q=>q.spec.group))
    for(const key of groups)if(key)assert.deepEqual(bay.loads.unstable(key,bay.pieces),[],key)
    let meshes=0,triangles=0
    mall.root.traverse(m=>{
      if(!(m instanceof Mesh))return
      meshes++
      triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m instanceof InstancedMesh?m.count:1)
      for(const attr of Object.values(m.geometry.attributes) as BufferAttribute[]){
        assert.ok(attr.array.every(Number.isFinite),m.name)
      }
    })
    assert.ok(meshes<200&&triangles<550_000,`Map geometry: ${meshes} meshes, ${triangles} triangles`)
    assert.ok(bay.world.colliders.len()<3000)
  })

  await t.test('Both escalators carry a stationary player onto the landing',()=>{
    for(const [x,y,z,up] of [[-11.61,6.158,11.284,true],[-9.074,1.562,21.312,false]] as const) {
      player.teleport(new Vector3(x,y,z))
      for(let i=0;i<148;i++)bay.step()
      tick()
      const p=player.position
      assert.ok(up?p.y>6.36&&p.z<10.22:p.y<1.01&&p.z>22.35,`Ride from ${x} stopped at ${p.toArray()}`)
    }
  })

  await t.test('Walk and sprint on both escalators without snagging a riser or crossing the rail',()=>{
    for(const sprint of [false,true])for(const up of [true,false]){
      player.teleport(up?new Vector3(-11.61,.92,27.8):new Vector3(-9.074,6.52,7.2),up?0:Math.PI)
      controls.forward=1
      controls.sprint=sprint
      const p=player.position
      for(let i=0;i<(sprint?115:185);i++){
        const z=p.z
        bay.step()
        if(z<21.9&&z>10.7)assert.ok((p.z-z)*(up?-1:1)>.05,`Snagged at ${p.toArray()}`)
        if(up?p.z<10.15:p.z>23.2)break
      }
      assert.ok(up?p.y>6.36&&p.z<10.15:p.y<1.01&&p.z>23.2)
    }
    controls.forward=0
    controls.sprint=false
    player.teleport(new Vector3(-11.61,3.8,16.3))
    for(let i=0;i<20;i++)bay.step()
    controls.side=1
    for(let i=0;i<36;i++)bay.step()
    controls.side=0
    assert.ok(player.position.x< -10.8)
  })

  await t.test('Cabinets follow physical hits, occlusion, tipping and rewind',()=>{
    const id=(x:number,y:number,z:number,down=false)=>{
      const hit=bay.cast(new Vector3(x,y,z),down?new Vector3(0,-1,0):new Vector3(1,0,0),3,player.body)
      return cabinetAt(bay.surface,hit)
    }
    const games=['salto','blocco','saturno']
    for(let i=0;i<10;i++)for(const y of [7.1,6.686]){
      assert.equal(id(32.78,y,25.5+(i-4.5)*1.463),games[i%3])
    }
    for(const s of [-1,1])for(let i=0;i<3;i++)for(const y of [7.1,6.686]){
      assert.equal(id(24.26,y,25.5+s*(3.681+i*1.573)),games[(i+1)%3])
    }
    const z=25.5+.5*1.463
    const pose=()=>[id(32.45,7.1,z),id(33.34,8.2,z,true)]
    const from=bay.capture()
    assert.deepEqual(pose(),['saturno',undefined])
    bay.make('crate',new Vector3(33.46,7.1,z),quat(),undefined,true)
    tick()
    assert.equal(id(32.45,7.1,z),undefined)
    bay.restore(from);tick()
    assert.deepEqual(pose(),['saturno',undefined])
    const debris=bay.rubble.size
    bay.strike(new Vector3(34.344,7.1,z),4,.72)
    for(let i=0;i<70;i++)bay.step()
    tick()
    const to=bay.capture()
    assert.equal(bay.rubble.size,debris)
    assert.deepEqual(pose(),[undefined,'saturno'])
    bay.restore(from);tick()
    assert.deepEqual(pose(),['saturno',undefined])
    bay.restore(JSON.parse(JSON.stringify(to)));tick()
    assert.deepEqual(pose(),[undefined,'saturno'])
    bay.restore(from);tick()
  })

  await t.test('Rewind the bridge, tile crater, fountain and suspended sign',()=>{
    player.teleport(vec(mall.sites[0].pos))
    tick()
    const sample=()=>[height(-3,7,-15),height(3,7,-15),height(2.5,3,28),height(0,8,1.5),height(0,15,6.51)]
    const start=bay.capture(),before=sample()
    for(const p of [[-3,5.51,-15],[2.5,0,28],[0,2.52,1.5],[0,10.26,6.51]] as XYZ[]){
      for(let j=0;j<3;j++)bay.strike(vec(p),2.86,2.36)
    }
    for(let i=0;i<112;i++)bay.step()
    tick()
    const end=bay.capture(),after=sample()
    assert.ok(after[0]<2&&after[1]===before[1]&&after[2]<-.05&&after[3]<2&&after[4]<1)
    bay.restore(start);tick()
    assert.deepEqual(sample(),before)
    bay.restore(JSON.parse(JSON.stringify(end)));tick()
    assert.deepEqual(sample(),after)
  })
})
