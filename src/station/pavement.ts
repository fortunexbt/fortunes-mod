import { BufferAttribute, Mesh, PlaneGeometry, Vector3, type MeshStandardMaterial } from 'three'
import type { Surface, WorldHit } from '../world-contract'
import { markChanged } from './destruction'

const edge=52, tile=8, tiles=13, segments=16
const stride=tiles*segments+1, pitch=tile/segments
const vertex=(x:number,z:number)=>x+z*stride
const clip=(x:number)=>Math.max(0,Math.min(stride-1,x))
const normal=new Vector3()
const corners=new Uint32Array([0,2,1,1,2,3])
const triangles=new Uint32Array(segments*segments*6)
for(let z=0;z<segments;z++)for(let x=0;x<segments;x++) {
  const a=z*(segments+1)+x, b=a+segments+1
  triangles.set([a,b,a+1,a+1,b,b+1],6*(z*segments+x))
}

type Replace = ReturnType<Surface['mesh']>
export type RoadPatch = {
  ax:number,az:number,bx:number,bz:number
  values:Float32Array
  cells:{index:number,detailed:boolean}[]
}

// Tiles share the render vertices along their borders. Only impacted tiles
// need a detailed Rapier mesh, and only those tiles are rebuilt on a strike.
export class Pavement {
  readonly floor:Mesh<PlaneGeometry,MeshStandardMaterial>
  private readonly cells:Replace[]=[]
  private readonly changed=new Set<number>()
  private readonly damaged=new Set<number>()
  private readonly heights=new Float32Array(stride*stride)
  private readonly tint=new Float32Array(stride*stride*3).fill(1)
  constructor(surface:Surface,material:MeshStandardMaterial) {
    const geometry=new PlaneGeometry(104,104,stride-1,stride-1)
    geometry.setAttribute('color',new BufferAttribute(this.tint,3))
    material.vertexColors=true
    this.floor=new Mesh(geometry,material)
    this.floor.rotation.x=-Math.PI*.5
    this.floor.receiveShadow=true
    this.floor.name='Airside ∙ cast apron'
    for(let i=0;i<tiles*tiles;i++) this.cells.push(surface.mesh(this.mesh(i,false),corners))
  }
  private mesh(index:number,detailed:boolean) {
    const tx=(index%tiles)*segments,tz=Math.floor(index/tiles)*segments
    const n=detailed?segments:1
    const data=new Float32Array((n+1)*(n+1)*3)
    let j=0
    for(let k=0;k<=n;k++)for(let i=0;i<=n;i++) {
      const x=tx+i*segments/n,z=tz+k*segments/n
      data[j++]=x*pitch-edge
      data[j++]=this.heights[vertex(x,z)]
      data[j++]=z*pitch-edge
    }
    return data
  }
  offset(worldX:number,worldZ:number) {
    const x=clip((worldX+edge)/pitch),z=clip((worldZ+edge)/pitch)
    const i=Math.min(stride-2,Math.floor(x)),j=Math.min(stride-2,Math.floor(z))
    const dx=x-i,dz=z-j
    const k=vertex(i,j),heights=this.heights
    return (heights[k]*(1-dx)+heights[k+1]*dx)*(1-dz)
      +(heights[k+stride]*(1-dx)+heights[k+stride+1]*dx)*dz
  }
  reset() {
    for(const i of this.damaged){
      this.changed.add(i)
      const ax=(i%tiles)*segments,az=Math.floor(i/tiles)*segments
      for(let z=az;z<=az+segments;z++){
        const start=vertex(ax,z),end=start+segments+1
        this.heights.fill(0,start,end)
        this.tint.fill(1,start*3,end*3)
      }
    }
    this.damaged.clear()
  }
  undo({ax,az,bx,bz,values,cells}:RoadPatch) {
    let j=0
    for(let z=az;z<=bz;z++)for(let x=ax;x<=bx;x++){
      const k=vertex(x,z)
      this.heights[k]=values[j++]
      this.tint[k*3]=values[j++]
      this.tint[k*3+1]=values[j++]
      this.tint[k*3+2]=values[j++]
    }
    for(const {index,detailed} of cells) {
      if(!detailed)this.damaged.delete(index)
      this.changed.add(index)
    }
  }
  impact({p:[px,py,pz],energy,radius}:WorldHit) {
    if(Math.abs(px)>edge||Math.abs(pz)>edge)return
    const dist=Math.abs(py-this.offset(px,pz))
    if(dist>=radius)return
    const radiusXZ=Math.max(.78,Math.sqrt(radius*radius-dist*dist)*.81)
    const depth=Math.min(.616,energy*.19*radiusXZ**.31)*(1-dist/radius)**1.31
    if(depth<.006)return
    const ax=clip(Math.floor((px+edge-radiusXZ)/pitch)+1),az=clip(Math.floor((pz+edge-radiusXZ)/pitch)+1)
    const bx=clip(Math.ceil((px+edge+radiusXZ)/pitch)-1),bz=clip(Math.ceil((pz+edge+radiusXZ)/pitch)-1)
    const values=new Float32Array((bx-ax+1)*(bz-az+1)*4)
    const cells:RoadPatch['cells']=[]
    let j=0
    for(let z=az;z<=bz;z++)for(let x=ax;x<=bx;x++) {
      const k=vertex(x,z)
      values[j++]=this.heights[k]
      values[j++]=this.tint[k*3]
      values[j++]=this.tint[k*3+1]
      values[j++]=this.tint[k*3+2]
      const dx=x*pitch-edge-px,dz=z*pitch-edge-pz
      const u=Math.hypot(dx,dz)/radiusXZ
      if(u>=1)continue
      const grain=Math.sin(x*147.71+z*983.31)*Math.cos(x*83.21-z*356.7)
      const pit=Math.max(0,1-u*u*1.72)**1.7
      const lip=Math.max(0,1-Math.abs(u-.76)*4.31)**2
      this.heights[k]=Math.max(-1.04,Math.min(.279,this.heights[k]+depth*(lip*(.189+grain*.173)-pit*(1+grain*.17))))
      const soot=Math.min(.72,depth*(pit*1.16+lip*.56+grain*.16+.32)*(1-u**4))
      this.tint[k*3]*=1-soot
      this.tint[k*3+1]*=1-soot*.978
      this.tint[k*3+2]*=1-soot*.941
    }
    // A vertex on a seam belongs to both collider meshes.
    for(let tz=Math.floor(clip(az-1)/segments);tz<=Math.min(tiles-1,Math.floor(bz/segments));tz++) {
      for(let tx=Math.floor(clip(ax-1)/segments);tx<=Math.min(tiles-1,Math.floor(bx/segments));tx++) {
        const cell=tz*tiles+tx
        cells.push({index:cell,detailed:this.damaged.has(cell)})
        this.damaged.add(cell)
        this.changed.add(cell)
      }
    }
    return {ax,az,bx,bz,values,cells}
  }
  sync() {
    if(!this.changed.size)return
    const {position,normal:shape,color}=this.floor.geometry.attributes
    for(const i of this.changed) {
      const detailed=this.damaged.has(i)
      this.cells[i]?.(this.mesh(i,detailed),detailed?triangles:corners)
      const ax=(i%tiles)*segments,az=Math.floor(i/tiles)*segments
      const left=clip(ax-1),right=clip(ax+segments+1)
      for(let z=clip(az-1);z<=clip(az+segments+1);z++) {
        for(let x=left;x<=right;x++) {
          const k=vertex(x,z)
          const dx=this.heights[vertex(clip(x-1),z)]-this.heights[vertex(clip(x+1),z)]
          const dz=this.heights[vertex(x,clip(z+1))]-this.heights[vertex(x,clip(z-1))]
          normal.set(dx,dz,2*pitch).normalize()
          position.setZ(k,this.heights[k])
          shape.setXYZ(k,normal.x,normal.y,normal.z)
        }
        const from=vertex(left,z)*3,end=(vertex(right,z)+1)*3
        for(const attr of [position,shape,color])markChanged(attr as BufferAttribute,from,end)
      }
    }
    this.changed.clear()
  }
}
