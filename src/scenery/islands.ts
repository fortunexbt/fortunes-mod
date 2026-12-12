import { BufferAttribute, BufferGeometry, Group, Mesh, type Material, type Texture, type Vector3 } from 'three'
import type { Surface } from '../world-contract'
import { BED, type CoastChart } from './coast'
import { erodible, type DamageField } from './damage'
import type { Isle, Terrain } from './elevation'
import { meadow } from './meadow'
import { barkMaterial, forest, pineMaterial } from './forest'
import { rockMaterial } from './geology'
import { outcrops } from './outcrops'
import { clamp, noise, random, smooth, TAU } from './noise'

const islands: Isle[] = [
  { x:-114,z:-226,rx:92,rz:60,h:49,coast:.92,pitch:1.75,pad:[-98,26,-204,18] },
  { x:167,z:-109,rx:62,rz:57,h:41,coast:2.73,pitch:1.68,pad:[154,15,-106,16] },
  { x:-259,z:-38,rx:64,rz:90,h:71,coast:.31,pitch:2.05 },
  { x:-165,z:138,rx:69,rz:68,h:58,coast:-.91,pitch:1.85,pad:[-132,-1,96,13] },
  { x:75,z:199,rx:92,rz:56,h:50,coast:-2.3,pitch:1.98 },
  { x:276,z:36,rx:67,rz:105,h:72,coast:2.82,pitch:2.4 },
  { x:43,z:-359,rx:125,rz:55,h:78,coast:.14,pitch:3.3 },
  { x:-316,z:-241,rx:72,rz:73,h:81,coast:2.04,pitch:3.4 },
  { x:-338,z:168,rx:58,rz:81,h:62,coast:-1.84,pitch:3.1 },
  { x:262,z:-312,rx:73,rz:69,h:67,coast:-1.35,pitch:3.2 },
  { x:252,z:242,rx:80,rz:55,h:58,coast:1.63,pitch:3.0 },
  { x:-99,z:360,rx:163,rz:70,h:75,coast:.75,pitch:3.65 },
]
const stacks: [number,number,number,number,number][] = [
  [-186,-128,19,17,26],[-158,-125,10,8,11],[-189,-104,8,7,9],
  [17,-228,17,14,20],[37,-244,8,7,12],[-16,-236,8,10,14],
  [161,-213,21,24,46],[180,-239,13,16,30],[189,-211,11,9,13],
  [121,38,18,16,22],[140,52,10,8,9],[134,13,8,9,13],
  [-48,130,13,16,24],[-60,116,7,9,12],[166,128,26,18,36],
  [-115,-102,11,8,9],[-121,-118,6,6,6],[-231,78,15,12,16],
]
for (const [x,z,rx,rz,h] of stacks) islands.push({x,z,rx,rz,h,coast:0,pitch:Math.max(.82,Math.min(rx,rz)/14),stack:true})

function height(isle: Isle, x: number, z: number) {
  const dx = (x-isle.x)/isle.rx, dz=(z-isle.z)/isle.rz
  const r = Math.hypot(dx,dz)
  const a = noise(dx*2.7+isle.x,dz*2.7+isle.z)
  const b = noise(dx*6.3+isle.z,dz*6.3)
  const c = noise(dx*15.3,dz*15.3+isle.x)
  const d = noise(x*.46,z*.46)
  const coast = r + a*.136 + b*.087 + c*.039 + d*.022
  const beach = isle.stack ? 0 : smooth(.28,.745,dx*Math.cos(isle.coast)+dz*Math.sin(isle.coast)+b*.15)
  const extent = smooth(1.27,.91,coast)
  const summit = smooth(.961,.6929,coast-.042*c)
  const ridges = .82 + a*.315 + b*.138 + c*.057 + d*.037
  const h = isle.h * ((.49 + .50*smooth(.85,.05,r))*ridges+.08)
  const ledges = summit*h*(1-beach*.93)
  let y = BED + extent*20.55 + ledges
  // Eroded terraces interrupt the vertical drop at the strand line.
  y += smooth(1.12,.88,coast)*(1-summit)*3.36*(1-beach*.88)
  y += (1-beach)*(.77*Math.sin(y*1.35)+.165*Math.sin(y*2.88))*extent
  if (isle.pad) {
    const [px,py,pz,pr] = isle.pad
    const f = smooth(pr+isle.pitch*1.6,pr+16.5,Math.hypot(px-x,pz-z))
    const brokenEdge=Math.min(3.4,Math.abs(y-py)*.24)*(b*.74+c*.59+d*.39)
    y = py+(y-py)*f+Math.sin(f*Math.PI)*brokenEdge
  }
  return { y: Math.max(BED,y), beach }
}

function tile(isle: Isle, surface: Surface, chart: CoastChart, material: Material): Terrain {
  const { pitch } = isle
  const halfX = Math.ceil(1.58*isle.rx/pitch), halfZ = Math.ceil(1.58*isle.rz/pitch)
  const sizeX = halfX*2+1, sizeZ = halfZ*2+1
  const x0 = isle.x - halfX*pitch, z0 = isle.z - halfZ*pitch
  const positions = new Float32Array(sizeX*sizeZ*3)
  const biome = new Float32Array(positions.length)
  const diagonals=new Uint8Array(sizeX*sizeZ)
  const index: number[] = []
  for (let j=0; j<sizeZ; j++) for (let i=0; i<sizeX; i++) {
    const x = x0+i*pitch, z = z0+j*pitch
    const sample = height(isle,x,z)
    const p=(j*sizeX+i)*3
    positions[p]=x
    positions[p+1]=sample.y
    positions[p+2]=z
    biome[p]=1
    biome[p+1]=isle.stack ? .35 : 1-sample.beach*.39
    biome[p+2]=.34+sample.beach*.66+.22*noise(x*.16,z*.16)
  }
  const altitude = (x: number,z: number) => positions[(Math.max(0,Math.min(sizeZ-1,z))*sizeX+Math.max(0,Math.min(sizeX-1,x)))*3+1]
  for (let j=0; j<sizeZ-1; j++) for (let i=0; i<sizeX-1; i++) {
    const k=j*sizeX+i, h=positions[k*3+1]
    if (h<=BED && altitude(i+1,j)<=BED && altitude(i,j+1)<=BED && altitude(i+1,j+1)<=BED) continue
    const b = k+sizeX
    if (Math.abs(h-altitude(i+1,j+1))<Math.abs(altitude(i+1,j)-altitude(i,j+1))) {
      diagonals[k]=1
      index.push(k,b,b+1,k,b+1,k+1)
    } else {
      index.push(k,b,k+1,b,b+1,k+1)
    }
    let shadow=0
    for (let t=1;t<=18;t=t<4?t+1:t+3) {
      const dh = altitude(i+t,j-Math.round(t*.78))-h - pitch*t*1.31
      shadow = Math.max(shadow,smooth(0,pitch*t*.41+1.5,dh))
    }
    const above = (altitude(i+2,j)+altitude(i-2,j)+altitude(i,j+2)+altitude(i,j-2))*.25-h
    biome[k*3] = (1-.42*shadow)*(1-.26*clamp(above/3.5))
  }
  const triangles = Uint32Array.from(index)
  const geo = new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(positions,3))
  geo.setAttribute('biome',new BufferAttribute(biome,3))
  geo.setIndex(new BufferAttribute(triangles,1))
  geo.computeVertexNormals()
  const normals = geo.getAttribute('normal').array as Float32Array
  const ground = new Mesh(geo,material)
  ground.name = isle.stack ? 'Sea stack' : 'Headland'
  ground.receiveShadow = true
  const root = new Group()
  root.add(ground)
  const replace=surface.mesh(positions,triangles,.86)
  chart.add(positions,triangles)
  return { island:isle,positions,triangles,normals,biome,diagonals,sizeX,sizeZ,x0,z0,root,ground,replace }
}

// A swept, asymmetrical, wave-cut arch. Collision follows the inside of the
// vault, leaving the central channel open to a swimmer or boat.
function arch(root: Group, material: Material, surface: Surface, damage: DamageField, x: number, z: number, angle: number, scale: number) {
  const positions: number[] = [], biome: number[] = [], indices: number[] = []
  const sections=73, slices=36
  const randomShape = random(3543)
  for (let i=0; i<=sections; i++) {
    const u=i/sections, a=u*Math.PI
    const v=Math.sin(a)
    const axisX=-Math.cos(a)*25.8
    const axisY=-19.5+Math.pow(v,.85)*44.6
    const tilt=Math.atan2(37.91*Math.cos(a)/Math.pow(Math.max(.005,v),.15),25.8*v)
    const thick=7.1 + (1.-v)*8.8 + 4.3*noise(u*6.3,1.14) + 1.26*Math.sin(u*19.45)
    for (let j=0; j<slices; j++) {
      const ring=j/slices*TAU
      const outer=Math.cos(ring)
      const depth=Math.sin(ring)
      const detail=noise(u*23+depth*1.43,outer*4.93+3.1)*1.3+noise(u*9+4,depth*2.74)*2.22
      const r=thick+detail+randomShape()*.63
      const dx=axisX-Math.sin(tilt)*outer*r
      const dy=axisY+Math.cos(tilt)*outer*r
      const dz=depth*r*1.23 + Math.sin(u*7.69)*2.45
      positions.push(x+scale*(dx*Math.cos(angle)-dz*Math.sin(angle)),dy*scale,z+scale*(dz*Math.cos(angle)+dx*Math.sin(angle)))
      biome.push(.70+outer*.26,.76,.44+detail*.055)
      if (i===sections) continue
      const h=i*slices+j,k=i*slices+(j+1)%slices
      indices.push(h,k,h+slices,k,k+slices,h+slices)
    }
  }
  const geo = new BufferGeometry()
  const verts = Float32Array.from(positions), tri = Uint32Array.from(indices)
  geo.setAttribute('position',new BufferAttribute(verts,3))
  geo.setAttribute('biome',new BufferAttribute(Float32Array.from(biome),3))
  geo.setIndex(new BufferAttribute(tri,1))
  geo.computeVertexNormals()
  const m = new Mesh(geo,material)
  m.name='Needle arch'
  m.receiveShadow=true
  root.add(m)
  damage.chart.add(verts,tri,true)
  erodible(damage,geo,surface.mesh(verts,tri,.92),1.85,true)
}

function farIndex(land:Terrain) {
  const {sizeX,sizeZ,positions}=land
  const index:number[]=[]
  for(let j=0;j<sizeZ-2;j+=2)for(let i=0;i<sizeX-2;i+=2){
    const a=j*sizeX+i,b=a+sizeX*2
    if(positions[a*3+1]===BED&&positions[(a+2)*3+1]===BED&&positions[b*3+1]===BED&&positions[(b+2)*3+1]===BED)continue
    index.push(a,b,b+2,a,b+2,a+2)
  }
  return new BufferAttribute(Uint32Array.from(index),1)
}

export function makeIslands(root: Group, surface: Surface, damage: DamageField, detail: Texture, time:{value:number}) {
  const chart=damage.chart
  const material=rockMaterial(detail,time)
  const trees=pineMaterial(time)
  const bark=barkMaterial(detail)
  const grass=meadow(root,time)
  const sectors = islands.map(isle => {
    const land = tile(isle,surface,chart,material)
    erodible(damage,land.ground.geometry,land.replace,isle.pitch)
    const rock=outcrops(land,material,surface,damage)
    const stems=isle.stack?undefined:forest(land,surface,trees,damage,bark)
    root.add(land.root)
    const full=land.ground.geometry.getIndex()
    if(!full)throw new Error('Missing island surface indices')
    const distant=farIndex(land)
    return {land,rock,stems,full,distant}
  })
  arch(root,material,surface,damage,77,-171,.32,1.07)
  arch(root,material,surface,damage,-196,38,1.62,.76)
  return (eye:Vector3) => {
    let nearest:Terrain|undefined, range=Infinity
    for(const {land,rock,stems,full,distant} of sectors) {
      const {island:isle,root:region,ground}=land
      const dx=eye.x-isle.x,dz=eye.z-isle.z
      const distance=Math.hypot(dx,dz,eye.y-isle.h*.5)
      const radius=Math.max(isle.rx,isle.rz)
      region.visible=distance<715+radius
      if(!region.visible)continue
      if(rock)rock.visible=distance<453+radius
      if(stems)stems.visible=distance<97+radius
      const lod=distance>274+radius*.8?distant:full
      if(ground.geometry.index!==lod)ground.geometry.setIndex(lod)
      if(isle.stack)continue
      const edge=Math.hypot(dx/isle.rx,dz/isle.rz)
      if(edge<1.34 && edge<range) { nearest=land; range=edge }
    }
    grass(eye,nearest)
  }
}
