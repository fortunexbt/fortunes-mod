import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import R from '@dimforge/rapier3d-compat'
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { Bay } from '../src/sim/bay.ts'
import { down, STEP, vec } from '../src/sim/kit.ts'
import { Damage, type Range } from '../src/station/destruction.ts'
import { Pavement } from '../src/station/pavement.ts'
import type { Surface, WorldHit, XYZ } from '../src/world-contract.ts'

before(async()=>{await R.init()})

const empty:Surface={box(){return undefined},cylinder(){return undefined},mesh(){return undefined}}
const sample=(x:number,energy=.55):WorldHit=>({p:[x,2,0],energy,radius:.9})

function batch(damage:Damage,points:XYZ[],ranges?:Range[]) {
  const geometry=new BufferGeometry()
  const position=new Float32BufferAttribute(points.flat(),3)
  const color=new Float32BufferAttribute(new Float32Array(points.length*3).fill(1),3)
  const normal=new Float32BufferAttribute(points.flatMap(()=>[0,0,1]),3)
  geometry.setAttribute('position',position).setAttribute('normal',normal).setAttribute('color',color)
  damage.bind(new Mesh(geometry),ranges??[{part:damage.current,from:0,end:points.length*3}])
  const attributes=[position,color,normal]
  return {
    position,color,normal,
    snapshot:()=>attributes.map(attr=>attr.array.slice()),
    flushed:()=>{for(const attr of attributes)attr.clearUpdateRanges()},
  }
}

test('A rewind changes only the touched vertices, preserving overlaid dents and pending uploads',()=>{
  const damage=new Damage(empty)
  const points:XYZ[]=Array.from({length:1000},(_,x)=>[x,2,0])
  const mesh=batch(damage,points)
  const distant=batch(damage,[[0,30,0]])
  const hits=[sample(4),sample(646),sample(4,.91),sample(4,.37)]
  damage.restore(hits.slice(0,2))
  const baseline=mesh.snapshot()
  damage.restore(hits)
  assert.notDeepEqual(mesh.snapshot(),baseline)
  mesh.flushed()
  damage.restore(JSON.parse(JSON.stringify(hits.slice(0,2))))
  assert.deepEqual(mesh.snapshot(),baseline)
  assert.deepEqual(mesh.position.updateRanges,[{start:12,count:3}])
  assert.deepEqual(mesh.color.updateRanges,[{start:12,count:3}])
  assert.equal(mesh.normal.version,0)
  assert.equal(distant.position.version+distant.color.version+distant.normal.version,0)
  const version=mesh.position.version
  damage.restore(hits.slice(0,2))
  assert.equal(mesh.position.version,version)
  damage.restore([hits[0],sample(821)])
  assert.deepEqual(mesh.position.updateRanges,[{start:12,count:3},{start:1938,count:3},{start:2463,count:3}])
  const clean=new Damage(empty)
  const rebuilt=batch(clean,points)
  clean.restore([hits[0],sample(821)])
  assert.deepEqual(mesh.snapshot(),rebuilt.snapshot())
})

test('Deep seeks remain exact after the bounded undo history rolls over',()=>{
  const damage=new Damage(empty)
  const mesh=batch(damage,[[0,2,0],[1,2,0]])
  const start=mesh.snapshot()
  const hits=Array.from({length:540},(_,i)=>sample(i%2,.17))
  damage.restore(hits.slice(0,3))
  const early=mesh.snapshot()
  damage.restore(hits)
  damage.restore(hits.slice(0,3))
  assert.deepEqual(mesh.snapshot(),early)
  damage.restore([])
  assert.deepEqual(mesh.snapshot(),start)
})

function rig() {
  const bay=new Bay()
  const damage=new Damage(bay.surface)
  const effects:string[]=[]
  damage.collapse=(_,material)=>effects.push(material)
  bay.surroundings.push({
    impact:(point,energy,radius)=>damage.impact(point,energy,radius),
    restoreDamage:hits=>damage.restore(hits),
  })
  const {frame,pane}=damage.section({role:'shed',strength:1,slide:[22,0,0],seconds:1},()=>{
    damage.surface.box([1,1,1],[0,2,0])
    const frame=batch(damage,[[0,2,0],[.5,2,0],[0,2.5,0]])
    const pane=damage.section({role:'pane',strength:1},()=>{
      damage.surface.box([.5,1,.25],[2,2,0])
      return batch(damage,[[2,2,0]])
    })
    return {frame,pane}
  })
  function step(count=1) {
    for(let i=0;i<count;i++){
      bay.step()
      damage.update(STEP)
    }
  }
  function hit(x:number,energy:number) {
    bay.strike(vec([x,2,0]),energy,.9)
    step()
  }
  const solid=(x:number)=>!!bay.cast(new Vector3(x,3,0),down,2)
  return {bay,damage,step,hit,frame,pane,effects,solid}
}

test('Mid-fall seeks with identical hit lists align Rapier and the mesh and never replay debris',t=>{
  const {bay,step,hit,frame,pane,effects,solid}=rig()
  t.after(()=>bay.dispose())
  step()
  hit(0,.61)
  const bruised=bay.capture()
  const dent=frame.snapshot()
  hit(0,.61)
  step(29)
  const midway=bay.capture()
  const x=frame.position.getX(0)
  assert.ok(x>4&&x<10)
  assert.ok(pane.position.getY(0)<-100)
  step(49)
  const end=bay.capture()
  const count=effects.length
  assert.ok(count>=2)
  assert.equal(frame.position.getX(0),22)
  assert.ok(solid(22))
  bay.restore(midway)
  assert.equal(frame.position.getX(0),x)
  bay.step()
  assert.ok(solid(x)&&!solid(22)&&!solid(2))
  step(60)
  assert.equal(frame.position.getX(0),22)
  assert.equal(effects.length,count)
  bay.restore(end)
  bay.restore(bruised)
  bay.step()
  assert.deepEqual(frame.snapshot(),dent)
  assert.equal(pane.position.getY(0),2)
  assert.ok(solid(0)&&solid(2)&&!solid(22))
  hit(0,.17)
  step(3)
  assert.equal(frame.position.getX(0),0)
  hit(0,.33)
  step(60)
  assert.equal(frame.position.getX(0),22)
  assert.ok(effects.length>count,'A new failure after repair should produce fresh debris')
})

test('Fresh loads retain later strikes on a moving and then a fully displaced section',t=>{
  const original=rig(),fresh=rig()
  t.after(()=>{original.bay.dispose();fresh.bay.dispose()})
  original.hit(0,2)
  original.step(25)
  original.hit(original.frame.position.getX(0),.82)
  const mid=original.bay.capture()
  const dent=original.frame.snapshot()
  original.step(40)
  original.hit(22,1.56)
  const saved=JSON.parse(JSON.stringify(original.bay.capture()))
  fresh.bay.restore(saved)
  assert.deepEqual(fresh.frame.snapshot(),original.frame.snapshot())
  fresh.bay.restore(mid)
  assert.deepEqual(fresh.frame.snapshot(),dent)
  fresh.step(68)
  assert.equal(fresh.effects.length,0)
  fresh.bay.restore(saved)
  assert.deepEqual(fresh.frame.snapshot(),original.frame.snapshot())
})

test('Apron seam repairs preserve shared elevations, normals, tint and detailed colliders on both sides',()=>{
  const cells:Float32Array[]=[]
  const changed=new Set<number>()
  const surface:Surface={...empty,mesh(vertices) {
    const index=cells.push(vertices)-1
    return next=>{assert.ok(next);cells[index]=next;changed.add(index)}
  }}
  const damage=new Damage(surface)
  const road=new Pavement(surface,new MeshStandardMaterial())
  damage.road=road
  const attributes=Object.values(road.floor.geometry.attributes)
  const snapshot=()=>attributes.map(a=>a.array.slice())
  const initial=snapshot()
  const first:WorldHit={p:[4.36,0,4.36],radius:.9,energy:1.55}
  const second:WorldHit={p:[4.2,0,4.2],radius:1.16,energy:1.6}
  damage.restore([first])
  assert.deepEqual([...changed],[84,85,97,98])
  const level=road.offset(4,4)
  const common=[288,272,16,0].map((vertex,i)=>cells[[84,85,97,98][i]][3*vertex+1])
  assert.ok(level!==0)
  assert.deepEqual(common,[level,level,level,level])
  const before=snapshot()
  damage.restore([first,second])
  assert.notEqual(road.offset(4,4),level)
  changed.clear()
  for(const attr of attributes)if('clearUpdateRanges' in attr)attr.clearUpdateRanges()
  damage.restore([first])
  assert.equal(road.offset(4,4),level)
  assert.deepEqual(snapshot(),before)
  assert.deepEqual([...changed],[84,85,97,98])
  for(const attr of attributes)if('updateRanges' in attr&&attr.updateRanges.length){
    assert.ok(attr.updateRanges.every(r=>r.count<attr.array.length*.01))
  }
  damage.restore([])
  assert.deepEqual(snapshot(),initial)
  assert.ok(cells.every(mesh=>mesh.length===12))
})

test('A turning fixture keeps precise positions, normals and independent rewind patches across full spans',()=>{
  const damage=new Damage(empty)
  const points:XYZ[]=Array.from({length:521},(_,i)=>[Math.cos(i)*.45,2+Math.sin(i)*.36,i/600])
  const part=damage.section({role:'fixture',strength:.1,axis:[.72,.09,.43],hinge:[.3,1,.4],turn:-1.6,slide:[.32,-1.052,.101]},()=>damage.current)
  const mesh=batch(damage,points,[{part,from:0,end:points.length*3}])
  const pristine=mesh.snapshot()
  damage.impact(new Vector3(0,2,0),2,2)
  const dent=mesh.position.array.slice()
  assert.ok(part.failed)
  damage.update(.23)
  const expected=dent.slice(),normal=pristine[2].slice()
  for(let i=0;i<dent.length;i+=3){
    new Vector3().fromArray(dent,i).applyMatrix4(part.matrix).toArray(expected,i)
    new Vector3().fromArray(normal,i).applyQuaternion(part.spin).toArray(normal,i)
  }
  assert.deepEqual(mesh.position.array,expected)
  assert.deepEqual(mesh.normal.array,normal)
  damage.impact(new Vector3(.1,2,.1),.7,1.3)
  damage.restore([])
  assert.deepEqual(mesh.snapshot(),pristine)
})
