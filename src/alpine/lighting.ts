import { type BufferAttribute, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import type { Block, Estate } from '../district/estate'
import type { Range } from '../station/destruction'
import type { XYZ } from '../world-contract'
import { height, paint as p } from './plan'

type Spill={
  x:number;y:number;z:number;rx:number;rz:number;amber:boolean
  circuit?:Range['part'];on?:boolean
}
const n=576,w=408,d=478,west=-199,north=-311

// Store amber and fluorescent spill in separate channels. The third is the
// elevation of the brightest nearby pool. This keeps high catwalks and
// treetops out of the street lights with one texture lookup per fragment.
export class Illumination {
  private bulbs=new Set<BufferAttribute>()
  private glows:Spill[]=[]
  private pixels=new Uint8Array(n*n*4)
  private map=new DataTexture(this.pixels,n,n)
  private shade=new Uint8Array(n*n)
  private dark={value:0}
  add(x:number,y:number,z:number,rx:number,rz:number,amber=true,g?:Block) {
    this.glows.push({x,y,z,rx,rz,amber,circuit:g?.damage.current})
  }
  contact(x:number,z:number,rx:number,rz:number,strength=.67) {
    const a=(x-west)*n/w,b=(z-north)*n/d,u=rx*n/w,v=rz*n/d
    const x0=Math.max(1,Math.floor(a-u)),x1=Math.min(n-1,Math.ceil(a+u))
    const z0=Math.max(1,Math.floor(b-v)),z1=Math.min(n-1,Math.ceil(b+v))
    for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++) {
      const gain=Math.max(0,1-((i+.5-a)/u)**2-((j+.5-b)/v)**2)**2
      this.shade[j*n+i]=Math.max(this.shade[j*n+i],gain*255*strength)
    }
  }
  reset(){for(const light of this.glows)light.on=undefined}
  tick(night:number) {
    this.dark.value=.059+night**1.59*1.58
    if(!this.glows.some(a=>a.on===undefined||a.on===!!a.circuit?.failed))return
    const px=this.pixels
    px.fill(0)
    for(const light of this.glows) {
      const {x,y,z,rx,rz,circuit}=light,ch=light.amber?0:1
      light.on=!circuit?.failed
      if(!light.on) {
        circuit?.extinguish(this.bulbs,.007)
        continue
      }
      const a=(x-west)*n/w,b=(z-north)*n/d,u=rx*n/w,v=rz*n/d
      const x0=Math.max(0,Math.floor(a-u)),x1=Math.min(n,Math.ceil(a+u))
      const z0=Math.max(0,Math.floor(b-v)),z1=Math.min(n,Math.ceil(b+v))
      for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++) {
        const gain=Math.max(0,1-((i+.5-a)/u)**2-((j+.5-b)/v)**2)**2
        if(gain<.002)continue
        const k=(j*n+i)*4
        if(gain*255>px[k+3]) {
          px[k+2]=Math.round((y+1.371)/164*255)
          px[k+3]=Math.round(gain*255)
        }
        px[k+ch]=Math.min(255,px[k+ch]+gain*253)
      }
    }
    for(let i=0;i<this.shade.length;i++)px[4*i+3]=this.shade[i]
    this.map.needsUpdate=true
  }
  install(town:Estate,ground:MeshStandardMaterial) {
    for(const plot of town.plans)if(plot.kind!=='yard'){
      this.contact(plot.x,plot.z,plot.w*.757,plot.d*.837,.723)
    }
    for(const [x,z,rx,rz] of [
      [-12,76.45,3.8,1.31],[12.12,76.32,3.8,1.31],[39.13,68.72,3.8,1.31],[-27.25,66.91,3.8,1.31],
      [-35,65.48,3.48,4.52],[-35,57.232,3.68,6.991],[-43.28,64.931,7.238,2.973],
      [-28.27,62.17,4.21,1.533],[50.24,68.473,10.321,5.579],[25,38.83,10.947,5.473],
      [-83,-201,11.1,10.167],[90,-233,14.23,9.264],[56,-251,2.15,3.78],[52.45,-249.329,2.17,3.74],
    ])this.contact(x,z,rx,rz)

    this.map.minFilter=this.map.magFilter=LinearFilter
    const seen=new Set<MeshStandardMaterial>()
    town.root.traverse(object=>{
      if(!(object instanceof Mesh))return
      const m=object.material
      if(m instanceof MeshBasicMaterial)this.bulbs.add(object.geometry.attributes.color)
      if(!(m instanceof MeshStandardMaterial)||seen.has(m))return
      seen.add(m)
      const key=m.customProgramCacheKey(),base=m.onBeforeCompile.bind(m)
      m.customProgramCacheKey=()=>`${key}-winter-illumination`
      m.onBeforeCompile=(shader,renderer)=>{
        base(shader,renderer)
        shader.uniforms.pools={value:this.map}
        shader.uniforms.darkness=this.dark
        shader.vertexShader=`varying vec3 street;\n${shader.vertexShader.replace(
          '#include <project_vertex>','#include <project_vertex>\n street=(modelMatrix*vec4(transformed,1.)).xyz;')}`
        shader.fragmentShader=`varying vec3 street; uniform sampler2D pools;uniform float darkness;\n${shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          vec2 uvLight=(street.xz-vec2(${west}.,${north}.))/vec2(${w}.,${d}.);
          vec4 lamp=texture2D(pools,uvLight);
          ${m===ground?'diffuseColor.rgb*=1.-lamp.a*.821;':''}
          float vertical=1.-smoothstep(1.7,9.43,abs(street.y-lamp.b*164.));
          vec3 glow=lamp.r*vec3(1.,.51,.196)+lamp.g*vec3(.486,.734,.889);
          totalEmissiveRadiance+=glow*diffuseColor.rgb*vertical*darkness;`,
        )}`
      }
    })
  }
}

export function lights(town:Estate,light:Illumination) {
  function post(g:Block,x:number,z:number,direction:number,flood=false) {
    const y=height(x,z),h=flood?13.85:7.34
    light.contact(x,z,1.61,1.612,.935)
    const axis:XYZ=[Math.cos(direction),0,-Math.sin(direction)]
    const xx=Math.sin(direction),zz=Math.cos(direction)
    g.damage.section({role:'fixture',strength:flood?3.13:1.689,hinge:[x,y,z],axis,
      turn:1.521,seconds:flood?1.61:1.086},()=>{
      g.post(x,z,y-.266,.698,.427,p.stone,'cement',8,true)
      g.pipe([x,y+.361,z],[x,y+h,z],flood?.226:.144,p.steel,'iron',8,flood?.106:.076)
      g.surface.cylinder(flood?.188:.112,h,[x,y+h*.5,z])
      g.post(x,z,y+.33,1.016,.226,p.teal,'coat',8)
      for(const q of [.511,.979])g.post(x,z,y+q,.129,.232,p.white,'coat',8)
      if(flood) {
        g.span([x-axis[0]*2.33,y+h,z-axis[2]*2.33],[x+axis[0]*2.33,y+h,z+axis[2]*2.33],.181,.242,p.ash,'iron')
        for(let i=-1;i<=1;i++) {
          const X=x+axis[0]*i*1.53,Z=z+axis[2]*i*1.53
          g.box([1.323,1.276,.451],[X,y+h+.46,Z],p.steel,'iron',false,[.44,direction,0])
          for(let k=0;k<4;k++)g.box([1.151,.132,.095],[X+.388*xx,y+h+.096+k*.234,Z+.388*zz],p.white,'cold',false,[0,direction,0])
        }
        light.add(x+xx*7.7,y,z+zz*7.7,23.41,23.24,false,g)
      } else {
        const X=x+xx*1.85,Z=z+zz*1.85
        g.pipe([x,y+h-.193,z],[X,y+h+.546,Z],.089,p.steel,'iron',7)
        g.pipe([x,y+h-.82,z],[X-xx*.588,y+h+.243,Z-zz*.588],.052,p.steel,'iron',6)
        g.shell([X,y+h+.522,Z],1.037,.29,1.182,.297,p.teal,'coat')
        g.shell([X,y+h+.326,Z],.745,.182,.92,.238,p.cream,'lamp')
        g.shell([X,y+h+.711,Z],1.052,.124,1.214,.319,p.snow)
        light.add(X,y,Z,11.31,12.76,true,g)
      }
    })
  }
  town.block('Piazzale · streetlights',0,80,487,g=>{
    for(const [x,z,a] of [
      [-60,72,1.577],[-24.617,72.11,.031],[19.561,72.15,0],[59.637,74.153,-.356],
      [-56.861,104,3.124],[-11.514,95.037,2.139],[10.61,93.773,-1.833],[50.407,108.893,3.23],
      [-7.422,46.533,.741],[8.627,43.411,-.846],
    ])post(g,x,z,a)
    post(g,33.442,1.483,-1.63,true)
    post(g,-22.38,1.211,1.643,true)
  },15)
  town.block('Ghiaccio · floodlights',84,-213,286,g=>{
    for(const [x,z,a] of [[62,-194,2.61],[116,-194,-2.61],[63,-231,.706],[117,-231,-.706]])post(g,x,z,a,true)
  },18)
  for(const [x,y,z,rx,rz,amber] of [
    [-35,57.6,51,13,13,1],[-35,54,67,13,11,0],[-35,131.6,-168,13,16,1],
    [50,54,69,12,8,1],[50,54,54,12,11,1],[40,54,63,8,9,1],[66,54,57,14,12,1],
    [51,58.6,42,19,10,1],[68,58.6,39,9,8,1],[24,54,38,10,11,0],[25,99,36,9,10,1],
    [90,0,-214,19,21,0],[-35,128,-198,11,9,0],
  ])light.add(x,y,z,rx,rz,!!amber)
}
