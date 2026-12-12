import { ImpactTiles, sampleStep } from '../scenery/impactTiles'
import {
  BufferGeometry, Float32BufferAttribute, Group, type IUniform, Mesh,
  type MeshStandardMaterial, type Vector3,
} from 'three'
import { clamp } from '../scenery/noise'
import type { Surface, WorldHit } from '../world-contract'
import { terrainFinish } from './paving'

const quad=new Uint32Array([0,2,1,1,2,3])
type Patch={
  cols:Set<number>;rows:Set<number>
  level:Float32Array;soot:Float32Array
  mesh?:Mesh<BufferGeometry,MeshStandardMaterial>
}
type Cell={
  x:number;z:number;size:number;index:number
  replace:ReturnType<Surface['mesh']>
  rest:Float32Array
  patch?:Patch
}

function grid(x:number,z:number,cols:number[],rows:number[]) {
  const pos:number[]=[],uv:number[]=[],tris:number[]=[]
  for(let j=0;j<rows.length;j++)for(let i=0;i<cols.length;i++) {
    const px=x+cols[i]*.5,pz=z+rows[j]*.5
    pos.push(px,0,pz)
    uv.push(clamp(.5+px/720),clamp(.5-pz/720))
    if(i&&j) {
      const k=j*cols.length+i,l=k-cols.length
      tris.push(l-1,k-1,l,l,k-1,k)
    }
  }
  return {pos,uv,tris}
}

function geometry(pos:number[],uv:number[],indices:number[]) {
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new Float32BufferAttribute(new Float32Array(pos.length).fill(1),3))
  geo.setIndex(indices)
  return geo
}

// Each intact square costs two triangles. Impacts replace only the local
// square with an excavated mesh, shared by the renderer and Rapier.
export class Ground {
  readonly root=new Group()
  readonly base:Mesh<BufferGeometry,MeshStandardMaterial>
  private cells:Cell[]=[]
  private dirty=new Set<Cell>()
  private traces=new ImpactTiles(this.cells,cell=>cell.size,({p:[,y],radius,energy})=>{
    const r=Math.max(radius,.93)
    return energy>0&&radius>0&&Math.abs(y)<r?Math.sqrt(r*r-y*y):0
  })
  constructor(surface:Surface,wet:IUniform<number>) {
    const pos:number[]=[],uv:number[]=[],indices:number[]=[]
    const add=(x:number,z:number,size:number)=>{
      if(x>=-24&&x<24&&z>=48&&z<144)return
      if(x===72&&z>=-48&&z<0)return
      const limits=[0,size*2],flat=grid(x,z,limits,limits),v=pos.length/3
      const rest=new Float32Array(flat.pos)
      this.cells.push({x,z,size,index:indices.length,rest,replace:surface.mesh(rest,quad)})
      pos.push(...flat.pos)
      uv.push(...flat.uv)
      for(const i of quad)indices.push(i+v)
    }
    for(let x=-384;x<384;x+=48)for(let z=-384;z<384;z+=48) {
      if(x>=-144&&x<144&&z>=-144&&z<144) {
        for(const a of [0,24])for(const b of [0,24])add(x+a,z+b,24)
      } else add(x,z,48)
    }
    this.base=new Mesh(geometry(pos,uv,indices),terrainFinish(wet))
    this.base.geometry.computeVertexNormals()
    this.base.name='Двор · paving and fields'
    this.base.receiveShadow=true
    this.root.add(this.base)
  }
  private drawBase(cell:Cell,visible:boolean) {
    const index=this.base.geometry.index
    if(!index)return
    const v=cell.index/6*4
    for(let j=0;j<6;j++)index.setX(cell.index+j,visible?v+quad[j]:v)
    index.needsUpdate=true
  }
  private excavate(hit:WorldHit,cells:Cell[]) {
    const [x,y,z]=hit.p
    const r=Math.max(hit.radius,.93)
    if(y>=r||y<=-r||hit.radius<=0||hit.energy<=0)return
    const reach=Math.sqrt(r*r-y*y),depth=Math.min(.76,hit.energy*reach*.083)
    for(const cell of cells) {
      const dx=x-cell.x,dz=z-cell.z
      const extent=cell.size*2,n=extent+1
      if(!cell.patch) {
        cell.patch={
          cols:new Set([0,extent]),rows:new Set([0,extent]),
          level:new Float32Array(n*n),soot:new Float32Array(n*n).fill(1),
        }
        this.drawBase(cell,false)
      }
      const {cols,rows,level,soot}=cell.patch
      // Only affected grid lines and their first unbroken neighbours need
      // vertices. Both sides of a cell boundary sample the same 50 cm lattice.
      const left=Math.max(0,Math.floor((dx-reach)*2)),right=Math.min(extent,Math.ceil((dx+reach)*2))
      const top=Math.max(0,Math.floor((dz-reach)*2)),bottom=Math.min(extent,Math.ceil((dz+reach)*2))
      const step=sampleStep(reach)
      for(let i=left-left%step;i<=Math.ceil(right/step)*step;i+=step)cols.add(i)
      for(let j=top-top%step;j<=Math.ceil(bottom/step)*step;j+=step)rows.add(j)
      for(let j=top;j<=bottom;j++) {
        for(let i=left;i<=right;i++) {
          const d=((i*.5-dx)**2+(j*.5-dz)**2)/(reach*reach)
          if(d>1)continue
          const k=j*n+i
          const bowl=Math.max(0,1-1.6*d)**2
          const rim=Math.max(0,1-Math.abs(d-.69)*3.31)**2
          const grit=Math.cos((cell.x+i*.5)*44.13+(cell.z+j*.5)*91.97)
          const lip=.12*rim*(1+grit*.74)
          level[k]=Math.min(.24,Math.max(-1.92,level[k]+depth*(lip-bowl)))
          soot[k]=Math.max(.31,soot[k]*(1-(bowl*.71+rim*.16)*Math.min(1,hit.energy)))
        }
      }
      this.dirty.add(cell)
    }
  }
  private sync() {
    for(const cell of this.dirty) {
      const patch=cell.patch
      if(!patch)continue
      const cols=[...patch.cols].sort((a,b)=>a-b),rows=[...patch.rows].sort((a,b)=>a-b)
      if(patch.mesh?.geometry.attributes.position.count!==cols.length*rows.length) {
        const {pos,uv,tris}=grid(cell.x,cell.z,cols,rows)
        const geo=geometry(pos,uv,tris)
        if(patch.mesh) {
          patch.mesh.geometry.dispose()
          patch.mesh.geometry=geo
        } else {
          const m=new Mesh(geo,this.base.material)
          m.name='Ground contact'
          m.receiveShadow=true
          patch.mesh=m
          this.root.add(m)
        }
      }
      const geo=patch.mesh.geometry
      const {position,color}=geo.attributes
      let i=0
      for(const row of rows)for(const col of cols) {
        const k=row*(cell.size*2+1)+col,c=patch.soot[k]
        position.setY(i,patch.level[k])
        color.setXYZ(i,c,c*.993,c*.981)
        i++
      }
      position.needsUpdate=color.needsUpdate=true
      geo.computeVertexNormals()
      if(geo.index)cell.replace?.(position.array as Float32Array,new Uint32Array(geo.index.array))
    }
    this.dirty.clear()
  }
  impact(point:Vector3,energy:number,radius:number) {
    const hit={p:point.toArray(),energy,radius}
    this.excavate(hit,this.traces.strike(hit))
    this.sync()
  }
  restore(hits:WorldHit[]) {
    for(const cell of this.traces.restore(hits)){
      if(cell.patch?.mesh){
        this.root.remove(cell.patch.mesh)
        cell.patch.mesh.geometry.dispose()
      }
      cell.patch=undefined
      const local=this.traces.get(cell)
      if(!local.length){
        this.drawBase(cell,true)
        cell.replace?.(cell.rest,quad)
      }else for(const hit of local)this.excavate(hit,[cell])
    }
    this.sync()
  }
}
