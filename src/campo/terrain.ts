import { ImpactTiles, sampleStep } from '../scenery/impactTiles'
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, type MeshStandardMaterial, type Vector3 } from 'three'
import type { Surface, WorldHit } from '../world-contract'
import { half, height } from './plan'

const span=36,pitch=2,n=span*pitch+1
const axis=Array.from({length:13},(_,i)=>6*i)
type Tile={
  x:number;z:number;first:number;at:number
  rest:Float32Array;triangles:Uint32Array
  replace:ReturnType<Surface['mesh']>
  dent?:{depth:Float32Array;shade:Float32Array;cols:Set<number>;rows:Set<number>;patch?:Mesh}
}

class Sheet {
  pos:number[]=[]
  norm:number[]=[]
  rgb:number[]=[]
  uv:number[]=[]
  tri:number[]=[]
  add(x:number,z:number,cols:number[],rows:number[],dent?:Tile['dent']) {
    const start=this.pos.length/3,at=this.tri.length
    const sample=(a:number,b:number)=>{
      const h=height(x+a/pitch,z+b/pitch)
      if(!dent||a<0||b<0||a>=n||b>=n)return h
      return h+dent.depth[b*n+a]
    }
    const stride=dent?1:3
    for(const b of rows)for(const a of cols) {
      const px=x+a/pitch,pz=z+b/pitch
      const shade=dent?.shade[b*n+a]??1
      this.pos.push(px,sample(a,b),pz)
      this.uv.push(.5+px/(2*half),.5-pz/(2*half))
      this.rgb.push(shade,shade,shade)
      const dx=sample(a-stride,b)-sample(a+stride,b),dz=sample(a,b-stride)-sample(a,b+stride)
      const m=1/Math.hypot(dx,stride,dz)
      this.norm.push(dx*m,stride*m,dz*m)
      if(a&&b) {
        const i=this.pos.length/3-1,k=i-cols.length
        this.tri.push(k-1,i-1,k,k,i-1,i)
      }
    }
    return {
      rest:new Float32Array(this.pos.slice(start*3)),
      triangles:Uint32Array.from(this.tri.slice(at),i=>i-start),
    }
  }
  asMesh(material:MeshStandardMaterial) {
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.pos,3))
    geo.setAttribute('normal',new Float32BufferAttribute(this.norm,3))
    geo.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.tri)
    const mesh=new Mesh(geo,material)
    mesh.receiveShadow=true
    return mesh
  }
}

// A dent stores displacements, so a sequence of small impacts only revisits
// the soil inside each new footprint. Intact flat paving costs two triangles.
export class Course {
  readonly root=new Group()
  private base:Mesh<BufferGeometry,MeshStandardMaterial>
  private tiles:Tile[]=[]
  private traces=new ImpactTiles(this.tiles,()=>span,({p:[x,y,z],radius,energy})=>{
    const r=Math.max(radius,.9)
    return energy>0&&Math.abs(y-height(x,z))<=r*2.7?r:0
  })
  private dirty=new Set<Tile>()
  constructor(surface:Surface,material:MeshStandardMaterial) {
    const sheet=new Sheet()
    for(let z=-half;z<half;z+=span)for(let x=-half;x<half;x+=span) {
      const first=sheet.pos.length/3,at=sheet.tri.length
      const flat=axis.every(a=>axis.every(b=>height(x+a/pitch,z+b/pitch)===0))
      const knots=flat?[0,n-1]:axis
      const {rest,triangles}=sheet.add(x,z,knots,knots)
      const replace=surface.mesh(rest,triangles,.841)
      this.tiles.push({x,z,first,at,rest,triangles,replace})
    }
    this.base=sheet.asMesh(material)
    this.base.name='Pista di collaudo'
    this.root.add(this.base)
  }
  private include({p:[px,py,pz],energy,radius}:WorldHit,tiles:Tile[]) {
    const r=Math.max(radius,.9)
    const step=sampleStep(r)
    for(const tile of tiles) {
      const dx=px-tile.x,dz=pz-tile.z
      const x0=Math.max(0,Math.floor((dx-r)*pitch)),x1=Math.min(n-1,Math.ceil((dx+r)*pitch))
      const z0=Math.max(0,Math.floor((dz-r)*pitch)),z1=Math.min(n-1,Math.ceil((dz+r)*pitch))
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++) {
        const k=j*n+i
        const base=height(tile.x+i/pitch,tile.z+j/pitch)
        const y=base+(tile.dent?.depth[k]??0)
        const q=((dx-i/pitch)**2+(dz-j/pitch)**2+(py-y)**2)/(r*r)
        if(q>=1)continue
        tile.dent??={depth:new Float32Array(n*n),shade:new Float32Array(n*n).fill(1),cols:new Set(axis),rows:new Set(axis)}
        const dent=tile.dent
        const bowl=Math.max(0,1-q*1.72)**2
        const brim=.146*Math.max(0,1-Math.abs(q-.72)*4.12)**2
        const v=Math.min(.92,energy*r*.103)*(brim-bowl)
        dent.depth[k]=Math.max(-2.2,Math.min(.5,dent.depth[k]+v))
        dent.shade[k]=Math.max(.15,dent.shade[k]*(1-Math.min(.83,(1-q)**2*energy*.43)))
        this.dirty.add(tile)
      }
      if(tile.dent&&step<6){
        for(let i=x0-x0%step;i<=Math.ceil(x1/step)*step;i+=step)tile.dent.cols.add(i)
        for(let j=z0-z0%step;j<=Math.ceil(z1/step)*step;j+=step)tile.dent.rows.add(j)
      }
    }
  }
  private sync() {
    const index=this.base.geometry.index
    if(!index)return
    const sort=(a:number,b:number)=>a-b
    for(const tile of this.dirty) {
      const {dent,at,first}=tile
      if(!dent)continue
      const sheet=new Sheet()
      const {rest,triangles}=sheet.add(tile.x,tile.z,[...dent.cols].sort(sort),[...dent.rows].sort(sort),dent)
      const patch=sheet.asMesh(this.base.material)
      patch.name='Displaced soil'
      if(dent.patch) {
        this.root.remove(dent.patch)
        dent.patch.geometry.dispose()
      } else {
        for(let i=0;i<tile.triangles.length;i++)index.setX(at+i,first)
        index.needsUpdate=true
      }
      this.root.add(patch)
      dent.patch=patch
      tile.replace?.(rest,triangles)
    }
    this.dirty.clear()
  }
  impact(point:Vector3,energy:number,radius:number) {
    const hit={p:point.toArray(),energy,radius}
    this.include(hit,this.traces.strike(hit))
    this.sync()
  }
  restore(hits:WorldHit[]) {
    const index=this.base.geometry.index
    if(!index)return
    for(const tile of this.traces.restore(hits)) {
      const patch=tile.dent?.patch
      if(patch) {
        this.root.remove(patch)
        patch.geometry.dispose()
      }
      tile.dent=undefined
      for(const hit of this.traces.get(tile))this.include(hit,[tile])
      if(!tile.dent&&patch){
        for(let i=0;i<tile.triangles.length;i++)index.setX(tile.at+i,tile.first+tile.triangles[i])
        index.needsUpdate=true
        tile.replace?.(tile.rest,tile.triangles)
      }
    }
    this.sync()
  }
}
