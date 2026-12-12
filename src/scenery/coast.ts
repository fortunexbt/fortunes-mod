import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { SEA_LEVEL } from '../world-contract'
import { harborChart } from './harborChart'
import { reliefChart } from './map'

export const BED = -24
export const CHART_SPAN = 896
const N = 1024
const convert = (v: number) => v * (N / CHART_SPAN) + N * .5 - .5
interface Rect { x0:number; x1:number; z0:number; z1:number }
interface CoastShape extends Rect {
  vertices: Float32Array
  triangles: Uint32Array
  cliff:boolean
}
const world:Rect={x0:0,x1:N-1,z0:0,z1:N-1}

// Rasterize the actual triangulations in world space. Damage only re-rasterizes
// the changed footprint, so inundated craters and displaced rocks get new surf.
export class CoastChart {
  private canvas?:HTMLCanvasElement

  relief() {
    this.update(0,true)
    this.canvas??=harborChart(reliefChart(this.pixels,N,CHART_SPAN))
    return this.canvas
  }

  private pixels = new Uint8ClampedArray(N*N*4)
  private geometry:CoastShape[]=[]
  private pending:Rect|null=null
  private cooldown=0
  private map=new DataTexture(new Uint8Array(this.pixels.buffer),N,N)

  add(vertices:Float32Array,triangles:Uint32Array,cliff=false) {
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
    for(let i=0;i<vertices.length;i+=3) {
      x0=Math.min(x0,vertices[i]); x1=Math.max(x1,vertices[i])
      z0=Math.min(z0,vertices[i+2]); z1=Math.max(z1,vertices[i+2])
    }
    const shape={vertices,triangles,cliff,x0:convert(x0-32),z0:convert(z0-32),x1:convert(x1+32),z1:convert(z1+32)}
    this.geometry.push(shape)
    this.raster(shape,world)
  }

  private raster({vertices,triangles,cliff}:CoastShape,area:Rect) {
    for (let k=0;k<triangles.length;k+=3) {
      const i=triangles[k]*3,j=triangles[k+1]*3,l=triangles[k+2]*3
      const ax=convert(vertices[i]),az=convert(vertices[i+2])
      const bx=convert(vertices[j]),bz=convert(vertices[j+2])
      const cx=convert(vertices[l]),cz=convert(vertices[l+2])
      const ay=vertices[i+1],by=vertices[j+1],cy=vertices[l+1]
      const x0=Math.max(area.x0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(area.x1,Math.floor(Math.max(ax,bx,cx)))
      const z0=Math.max(area.z0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(area.z1,Math.floor(Math.max(az,bz,cz)))
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
      if(Math.abs(det)<1e-6 || x0>x1 || z0>z1)continue
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det
        const b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det
        if(a<0||b<0||a+b>1)continue
        const h=a*ay+b*by+(1-a-b)*cy
        const p=(z*N+x)*4
        if(!cliff || Math.min(ay,by,cy)<SEA_LEVEL+2) this.pixels[p]=Math.max(this.pixels[p],(h-BED)*8)
        this.pixels[p+1]=Math.max(this.pixels[p+1],(h-SEA_LEVEL)*3)
      }
    }
  }

  // The squared distance to land separates into horizontal and vertical
  // passes. Seven rolling rows cover the original three-pixel surf radius.
  private shore=Array.from({length:7},()=>new Uint8Array(N))
  private foam(area:Rect) {
    const {pixels,shore}=this
    const x0=Math.max(3,area.x0-3),x1=Math.min(N-4,area.x1+3)
    const z0=Math.max(3,area.z0-3),z1=Math.min(N-4,area.z1+3)
    for(let z=z0-3;z<=z1+3;z++){
      const row=shore[z%7]
      for(let x=x0;x<=x1;x++){
        const p=(z*N+x)*4
        row[x]=pixels[p]>=159?0:
          pixels[p-4]>=159||pixels[p+4]>=159?1:
          pixels[p-8]>=159||pixels[p+8]>=159?4:
          pixels[p-12]>=159||pixels[p+12]>=159?9:10
      }
      if(z<z0+3)continue
      const center=shore[(z-3)%7]
      for(let x=x0;x<=x1;x++){
        if(center[x]===0)continue
        let nearest=center[x]
        for(let d=1;d*d<nearest;d++){
          nearest=Math.min(nearest,d*d+Math.min(shore[(z-3-d)%7][x],shore[(z-3+d)%7][x]))
        }
        pixels[((z-3)*N+x)*4+2]=(1-Math.sqrt(nearest/10))*255
      }
    }
  }

  dirty(x:number,z:number,r:number) {
    const x0=Math.max(0,Math.floor(convert(x-r))),x1=Math.min(N-1,Math.ceil(convert(x+r)))
    const z0=Math.max(0,Math.floor(convert(z-r))),z1=Math.min(N-1,Math.ceil(convert(z+r)))
    if(x0>x1 || z0>z1)return
    const a=this.pending
    if(!a)this.pending={x0,x1,z0,z1}
    else {
      a.x0=Math.min(x0,a.x0); a.x1=Math.max(x1,a.x1)
      a.z0=Math.min(z0,a.z0); a.z1=Math.max(z1,a.z1)
    }
  }

  update(dt:number,settle:boolean) {
    this.cooldown-=dt
    const area=this.pending
    if(!area || (this.cooldown>0&&!settle))return
    this.pending=null
    this.canvas=undefined
    this.cooldown=.18
    for(let z=area.z0;z<=area.z1;z++)this.pixels.fill(0,(z*N+area.x0)*4,(z*N+area.x1+1)*4)
    for(const shape of this.geometry) {
      if(shape.x1<area.x0 || shape.z1<area.z0 || shape.x0>area.x1 || shape.z0>area.z1)continue
      this.raster(shape,area)
    }
    this.foam(area)
    this.map.needsUpdate=true
  }

  finish() {
    this.foam(world)
    this.map.magFilter=LinearFilter
    this.map.minFilter=LinearMipmapLinearFilter
    this.map.generateMipmaps=true
    this.map.needsUpdate=true
    return this.map
  }
}
