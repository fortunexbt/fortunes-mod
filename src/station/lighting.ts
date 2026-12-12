import { AdditiveBlending, MeshBasicMaterial } from 'three'
import type { XYZ } from '../world-contract'
import { floodlights } from './access'
import { Batch, east, north, rect, scale, up, type Yard } from './build'
import { ink, paintContext, salt, textureOf } from './finish'

const warm=0xffbc69, cool=0x5bddff

// These are the pools cast by fixed fixtures. Batching the projections keeps
// the number of shader lights constant as the scene changes from day to night.
export function lightApron(g:Yard) {
  const pools=new Batch()
  const wash=(p:XYZ,w:number,h:number,tint:number,power:number,right:XYZ=east,top:XYZ=north)=>{
    pools.polygon(rect(p,scale(right,w),scale(top,h)),tint,power,[0,0,1,0,1,1,0,1])
  }
  for(const [x,z,height,angle] of [
    [-11.87,-47.59,6.21,.55],[11.87,-47.59,6.21,-.55],
    [-47.06,9.3,9.06,1.42],[47.17,-40.07,9.6,-.84],
    [-46.48,44.1,10.12,2.52],[45.76,44.83,10.91,-2.36],
    [-17.19,-34.17,8.48,.65],[48.24,2.43,8.63,-1.34],
  ]) {
    floodlights(g,x,z,height,angle)
    const xx=x+Math.sin(angle)*4.41,zz=z+Math.cos(angle)*4.41
    wash([xx,.019,zz],19,19,warm,.36)
    wash([xx,.019,zz],10,10,0xffeee0,.16)
  }
  for(const s of [-1,1]) {
    const x=s*6.02
    for(let j=-32;j<42;j+=8) wash([x,.026,j],2.65,3.98,cool,.36)
    for(let j=0;j<4;j++) {
      const z=8.14+j*8.15
      g.box([.49,.117,.64],[s*9.54,.06,z],ink,'iron')
      g.box([.18,.024,.52],[s*9.54,.129,z],salt,'lamp')
      wash([s*9.54,.016,z],4.7,4.7,warm,.18)
    }
  }
  for(let i=0;i<5;i++) {
    const z=-8.08-i*5.24
    wash([23,.025,z],11.4,8.31,0xbde6ff,.28)
    wash([27.764,2.49,z],6.3,4.92,0xbde6ff,.09,[0,0,1],up)
  }
  wash([32.53,.022,-7.41],8.96,9.6,0xffdd94,.32)
  wash([32.53,2.28,-12.84],8.55,5.2,0xffdf9a,.33,east,up)
  wash([40.71,.017,-4.47],7.66,6.91,warm,.23)
  for(const s of [-1,1]) {
    const x=-29+8.15*s
    for(const z of [-33.3,-13.9]) {
      wash([x,.022,z+3.9],5.86,7.56,warm,.26)
      wash([x,.022,z-3.9],5.86,7.56,warm,.26)
    }
    const xx=-29+5.25*s
    wash([xx,.028,-23.6],18,19.5,0xb0deff,.31)
  }
  for(const x of [30.74,35.88]) {
    wash([x,13.43,-15.006],7.52,10.62,warm,.29,east,up)
  }
  for(const z of [-14.45,-17.65,-20.85,-24.05]) {
    wash([16.91,2.64,z],7.57,5.15,0x71ddff,.035,[0,0,1],up)
  }
  for(const x of [-21.02,-29.68,-38.28]) {
    wash([x,.012,26.61],7.95,6.7,warm,.21)
  }
  for(const x of [16.74,46.26]) {
    for(let i=0;i<4;i++) wash([x,.018,15.26+i*3.86],7.67,6.28,0xffdca2,.137)
  }
  const ctx=paintContext(128)
  const l=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [position,opacity] of [[0,1],[.21,.89],[.49,.52],[.79,.125],[1,0]]) {
    l.addColorStop(position,`rgba(255,255,255,${opacity})`)
  }
  ctx.fillStyle=l
  ctx.fillRect(0,0,128,128)
  const projection=new MeshBasicMaterial({
    map:textureOf(ctx,false),transparent:true,vertexColors:true,depthWrite:false,
    blending:AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  })
  const mesh=pools.mesh(projection,g.root,'Apron ∙ fixture spill',false)
  mesh.renderOrder=1
  const windows=g.materials.window
  windows.emissive.setHex(0x258bba)
  return (time:number,night:number)=>{
    const amount=night*night*(3-2*night)
    projection.opacity=amount
    mesh.visible=amount>.005
    windows.emissiveIntensity=.012+amount*.49
    g.materials.lamp.color.setHex(0xffefd8).multiplyScalar(1.33+amount*4.32)
    g.materials.cold.color.setHex(0x96edff).multiplyScalar(1.51+amount*4.72)
    g.materials.red.color.setHex(0xff2914).multiplyScalar((time%2<.24?4.5:.68)*(1+amount*1.67))
  }
}
