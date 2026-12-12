import { ImpactTiles } from './impactTiles'
import type { BufferGeometry } from 'three'
import type { Surface, WorldHit } from '../world-contract'
import { BED, type CoastChart } from './coast'
import { clamp, noise, smooth } from './noise'

type Replace = ReturnType<Surface['mesh']>
interface Response {
  impact(hit:WorldHit):boolean
  // Return true while an animation still needs simulation time.
  sync(dt:number,settle:boolean):boolean
  restore():void
}
interface District {
  x:number
  z:number
  width:number
  depth:number
  response:Response
  damaged:boolean
}

export class DamageField {
  private districts:District[]=[]
  private traces=new ImpactTiles(this.districts,d=>d.width,h=>h.energy<.035?0:h.radius,d=>d.depth)
  private active=new Set<Response>()
  constructor(readonly chart:CoastChart) {}

  register(x:number,z:number,width:number,depth:number,response:Response) {
    this.districts.push({x:x-width,z:z-depth,width:width*2,depth:depth*2,response,damaged:false})
  }

  impact(hit:WorldHit) {
    for(const district of this.traces.strike(hit)){
      if(!district.response.impact(hit))continue
      district.damaged=true
      this.active.add(district.response)
    }
  }

  update(dt:number,settle=false) {
    for(const response of this.active) {
      if(!response.sync(dt,settle))this.active.delete(response)
    }
    this.chart.update(dt,settle)
  }

  restore(hits:WorldHit[]) {
    for(const district of this.traces.restore(hits)){
      // A sweep can cross an island's bounds without touching a single vertex.
      const {response,damaged}=district
      if(damaged)response.restore()
      district.damaged=false
      for(const hit of this.traces.get(district))if(response.impact(hit))district.damaged=true
      if(damaged||district.damaged)this.active.add(response)
    }
    this.update(0,true)
  }
}

// Lazy snapshots keep untouched islands free of extra collision and vertex copies.
// Use the original normal for each cut, so replay is independent of frame rate.
export function erodible(field:DamageField,geo:BufferGeometry,replace:Replace,pitch:number,arch=false) {
  const pos=geo.getAttribute('position').array as Float32Array
  const color=geo.getAttribute('biome').array as Float32Array
  const normals=geo.getAttribute('normal').array as Float32Array
  const indices=geo.getIndex()
  geo.computeBoundingBox()
  if(!indices||!geo.boundingBox)throw new Error('Erodible surfaces require indexed geometry')
  const tri=indices.array as Uint32Array
  const {min,max}=geo.boundingBox
  const cx=(min.x+max.x)*.5,cz=(min.z+max.z)*.5
  const width=(max.x-min.x)*.5,depth=(max.z-min.z)*.5
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  let original:{positions:Float32Array,paint:Float32Array,direction:Float32Array}|undefined
  field.register(cx,cz,width+2,depth+2,{
    impact({p:[x,y,z],energy,radius}) {
      const reach=Math.max(pitch*1.29,radius*1.48)
      const depth=Math.min(4.8,energy**1.23*(.23+.32*radius))*(arch?.69:1)
      if(y>max.y+reach+3.5 || y<min.y-reach)return false
      let touched=false
      for(let k=0;k<pos.length;k+=3) {
        const dx=pos[k]-x,dz=pos[k+2]-z,dy=pos[k+1]-y
        if(Math.abs(dx)>reach || Math.abs(dz)>reach || Math.abs(dy)>reach*1.72 || pos[k+1]<=BED+.05)continue
        const d=Math.hypot(dx,dy*(arch?1:.64),dz)/reach
        if(d>1)continue
        original??={positions:pos.slice(),paint:color.slice(),direction:normals.slice()}
        const profile=(1-smooth(.11,.84,d))-.146*smooth(.52,.81,d)*(1-smooth(.81,1,d))
        const chip=depth*profile*(1+.28*noise(pos[k]*2.3,pos[k+2]*2.1))
        if(arch) {
          pos[k]-=original.direction[k]*chip
          pos[k+1]-=original.direction[k+1]*chip
          pos[k+2]-=original.direction[k+2]*chip
        } else {
          pos[k+1]=Math.max(BED+.01,pos[k+1]-chip)
        }
        const loss=clamp(energy*(1-smooth(.13,1,d)))
        color[k]=Math.max(.19,color[k]*(1-loss*.53))
        color[k+1]*=1-loss
        color[k+2]=Math.max(0,color[k+2]-loss*.46)
        touched=true
      }
      if(touched) {
        const pad=reach+Math.max(7,pitch*2)
        x0=Math.min(x0,x-pad)
        x1=Math.max(x1,x+pad)
        z0=Math.min(z0,z-pad)
        z1=Math.max(z1,z+pad)
        field.chart.dirty(x,z,pad)
      }
      return touched
    },
    sync() {
      geo.setIndex(indices)
      geo.getAttribute('position').needsUpdate=true
      geo.getAttribute('biome').needsUpdate=true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      replace?.(pos,tri)
      return false
    },
    restore() {
      if(!original)return
      pos.set(original.positions)
      color.set(original.paint)
      field.chart.dirty((x0+x1)*.5,(z0+z1)*.5,Math.max(x1-x0,z1-z0)*.5)
      x0=z0=Infinity
      x1=z1=-Infinity
    },
  })
}
