import { ImpactTiles, sampleStep } from '../scenery/impactTiles'
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, type MeshStandardMaterial, type Vector3 } from 'three'
import type { Surface, WorldHit } from '../world-contract'
import { extent, height, lake } from './plan'

type Tile={
  x:number;z:number;at:number
  replace:ReturnType<Surface['mesh']>
  rest:Float32Array
  patch?:Mesh<BufferGeometry,MeshStandardMaterial>
}

const span=36
const knots=Array.from({length:13},(_,i)=>i*3)
function triangles(w:number,d:number) {
  const tris:number[]=[]
  for(let j=0;j<d-1;j++)for(let i=0;i<w-1;i++) {
    const k=j*w+i
    tris.push(k,k+w,k+1,k+1,k+w,k+w+1)
  }
  return tris
}
const base=Uint32Array.from(triangles(13,13))

class Snowfield {
  pos:number[]=[]
  normals:number[]=[]
  color:number[]=[]
  uv:number[]=[]
  indices:number[]=[]
  patch(x:number,z:number,cols:number[],rows:number[],hits:WorldHit[]) {
    const first=this.pos.length
    const elevation=(x:number,z:number)=>{
      let y=height(x,z)
      let shade=1
      for(const h of hits) {
        const d=((h.p[0]-x)**2+(h.p[1]-y)**2+(h.p[2]-z)**2)/Math.max(.92,h.radius)**2
        if(d>1)continue
        const bowl=Math.max(0,1-1.42*d)**2
        const rim=.18*Math.max(0,1-Math.abs(.79-d)*4)**2
        y+=Math.min(.83,h.energy*h.radius*.104)*(rim-bowl)
        shade*=1-bowl*.64
      }
      return [Math.max(-1.94,y),Math.max(.23,shade)]
    }
    for(const a of rows)for(const b of cols) {
      const px=x+b,pz=z+a
      const [y,shade]=elevation(px,pz)
      this.pos.push(px,y,pz)
      this.color.push(shade,shade,shade)
      const dx=elevation(px-.48,pz)[0]-elevation(px+.48,pz)[0]
      const dz=elevation(px,pz-.48)[0]-elevation(px,pz+.48)[0]
      const inv=1/Math.hypot(dx,.96,dz)
      this.normals.push(dx*inv,.96*inv,dz*inv)
      this.uv.push(px/6,-pz/6)
    }
    for(const i of hits.length?triangles(cols.length,rows.length):base)this.indices.push(first/3+i)
    return new Float32Array(this.pos.slice(first))
  }
  geometry() {
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new Float32BufferAttribute(this.color,3))
    geo.setAttribute('normal',new Float32BufferAttribute(this.normals,3))
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.indices)
    return geo
  }
}

// A ski edge or a wheel leaves a small hollow without subdividing a whole
// mountainside. The collider and render mesh share the same refined surface.
export class Mountain {
  readonly root=new Group()
  private mesh:Mesh<BufferGeometry,MeshStandardMaterial>
  private tiles:Tile[]=[]
  private traces=new ImpactTiles(this.tiles,()=>span,({p:[x,y,z],radius})=>{
    const r=Math.max(.96,radius)
    return Math.abs(y-height(x,z))<=r*4.2?r:0
  })
  constructor(surface:Surface,material:MeshStandardMaterial) {
    const snow=new Snowfield()
    for(let z=-extent;z<extent;z+=span)for(let x=-extent;x<extent;x+=span) {
      const at=snow.indices.length,rest=snow.patch(x,z,knots,knots,[])
      const grip=lake(x+18,z+18)<1?.091:x>=-36&&x<36&&z<0?.287:.727
      this.tiles.push({x,z,at,rest,replace:surface.mesh(rest,base,grip)})
    }
    this.mesh=new Mesh(snow.geometry(),material)
    this.mesh.receiveShadow=true
    this.mesh.name='Val Brina · snowpack'
    this.root.add(this.mesh)
  }
  private sync(changed:Iterable<Tile>) {
    const indices=this.mesh.geometry.index
    if(!indices)return
    for(const t of changed) {
      const hits=this.traces.get(t)
      if(!hits.length) {
        const first=t.at/base.length*169
        for(let i=0;i<base.length;i++)indices.setX(t.at+i,first+base[i])
        indices.needsUpdate=true
        t.replace?.(t.rest,base)
        if(t.patch) {
          t.patch.geometry.dispose()
          this.root.remove(t.patch)
          t.patch=undefined
        }
        continue
      }
      const xs=new Set(knots),zs=new Set(knots)
      for(const h of hits) {
        const r=Math.max(.96,h.radius)
        const add=(axis:Set<number>,d:number)=>{
          const step=sampleStep(r)
          const a=Math.max(0,Math.floor((d-r)*2/step)*step),b=Math.min(span*2,Math.ceil((d+r)*2/step)*step)
          for(let k=a;k<=b;k+=step)axis.add(k*.5)
        }
        add(xs,h.p[0]-t.x)
        add(zs,h.p[2]-t.z)
      }
      const snow=new Snowfield(),sort=(x:number,y:number)=>x-y
      const vertices=snow.patch(t.x,t.z,[...xs].sort(sort),[...zs].sort(sort),hits)
      const geometry=snow.geometry()
      if(t.patch) {
        t.patch.geometry.dispose()
        t.patch.geometry=geometry
      } else {
        const m=new Mesh(geometry,this.mesh.material)
        m.name='Displaced snow'
        m.receiveShadow=true
        t.patch=m
        this.root.add(m)
        for(let i=0;i<base.length;i++)indices.setX(t.at+i,0)
        indices.needsUpdate=true
      }
      t.replace?.(vertices,Uint32Array.from(snow.indices))
    }
  }
  impact(point:Vector3,energy:number,radius:number) {
    this.sync(this.traces.strike({p:point.toArray(),energy,radius}))
  }
  restore(hits:WorldHit[]) {
    this.sync(this.traces.restore(hits))
  }
}
