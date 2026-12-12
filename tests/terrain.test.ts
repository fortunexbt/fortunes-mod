import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferAttribute, BufferGeometry } from 'three'
import { CoastChart } from '../src/scenery/coast.ts'
import { DamageField } from '../src/scenery/damage.ts'
import { ImpactTiles } from '../src/scenery/impactTiles.ts'
import { movingParts } from '../src/scenery/movingParts.ts'
import type { Surface, WorldHit } from '../src/world-contract.ts'

const hit=(x:number,y=0):WorldHit=>({p:[x,y,1],radius:2,energy:1})

test('Tile histories retain duplicate cuts, drop the abandoned future and accept JSON branches',()=>{
  const a={x:0,z:0},b={x:10,z:0}
  const tiles=new ImpactTiles([a,b],()=>10,h=>h.radius)
  const left=hit(1),seam=hit(10),right=hit(18)
  for(const h of [left,seam,seam,right])tiles.strike(h)
  assert.deepEqual(tiles.restore(JSON.parse(JSON.stringify([left,seam,seam,right]))),new Set())
  assert.deepEqual(tiles.restore([left,seam]),new Set([a,b]))
  assert.deepEqual(tiles.get(a),[left,seam])
  assert.deepEqual(tiles.get(b),[seam])
  tiles.strike(right)
  assert.deepEqual(tiles.restore([hit(2),hit(10),hit(18)]),new Set([a]))
  assert.deepEqual(tiles.get(a),[hit(2),seam])
  assert.deepEqual(tiles.restore([hit(2)]),new Set([a,b]))
  assert.deepEqual(tiles.get(b),[])
  tiles.restore([])
  assert.deepEqual(tiles.get(a),[])
})

test('Passing above a district skips collider work but rewinding real damage repairs it',()=>{
  const field=new DamageField(new CoastChart())
  let cuts=0
  const uploads:number[]=[]
  field.register(0,0,10,10,{
    impact(h){if(h.p[1]>2)return false;cuts++;return true},
    sync(){uploads.push(cuts);return false},
    restore(){cuts=0},
  })
  const high=hit(1,20)
  field.impact(high)
  field.restore([])
  field.restore([high])
  assert.deepEqual(uploads,[])
  field.impact(hit(1))
  field.update(1/60)
  field.restore([high])
  assert.deepEqual(uploads,[1,0])
})

test('Moving scenery refreshes only touched chunks, retaining every face and smooth normal',()=>{
  const pos=new Float32Array(514*9)
  const tri=Uint32Array.from({length:514*3},(_,i)=>i)
  const parts=Array.from({length:514},(_,i)=>{
    pos.set([i,0,0,i,1,0,i+1,0,0],i*9)
    return {offset:i*9,startIndex:i*3}
  })
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(pos,3))
  geo.setIndex(new BufferAttribute(tri,1))
  geo.computeVertexNormals()
  const shapes:Float32Array[]=[]
  const calls:number[]=[]
  const surface:Surface={box(){return undefined},cylinder(){return undefined},mesh(vertices,indices,grip){
    const id=shapes.length
    assert.equal(grip,.86)
    assert.deepEqual(indices,Uint32Array.from({length:vertices.length/3},(_,i)=>i))
    shapes.push(vertices.slice())
    return points=>{
      assert.ok(points)
      shapes[id]=points.slice()
      calls.push(id)
    }
  }}
  const motion=movingParts(geo,surface,.86,parts)
  assert.equal(shapes.length,2)
  pos[513*9+2]=.25
  motion.move(513*9)
  motion.sync(false)
  assert.deepEqual(calls,[])
  motion.sync(true)
  assert.deepEqual(calls,[1])
  assert.deepEqual([...shapes[0],...shapes[1]],[...pos])
  const actual=geo.getAttribute('normal').array.slice()
  geo.computeVertexNormals()
  assert.deepEqual(actual,geo.getAttribute('normal').array)
})

test('Surf distance stays circular and refreshes after a coast moves',()=>{
  const chart=new CoastChart()
  const vertices=new Float32Array([0,2,0,8,2,0,0,2,8,8,2,8])
  chart.add(vertices,new Uint32Array([0,2,1,1,2,3]))
  const pixels=chart.finish().image.data
  assert.ok(pixels)
  const foam=(dx:number,dz:number)=>pixels[((512+dz)*1024+512+dx)*4+2]
  for(let i=1;i<=3;i++)for(let j=0;j<=3;j++){
    assert.equal(foam(-i,-j),Math.round(255*(1-Math.sqrt(Math.min(10,i*i+j*j)/10))))
  }
  for(let i=1;i<vertices.length;i+=3)vertices[i]=-20
  chart.dirty(4,4,10)
  chart.update(0,true)
  assert.equal(foam(-1,-1),0)
})
