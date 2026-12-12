import * as T from 'three'
import type { P } from '../objects/kit'
import portraits from './portraits.webp?inline'
import workwear from './workwear.webp?inline'

export type UV = [number,number]
type MapName = 'skin' | 'cloth'
const maps = new Map<MapName,T.Texture>()
const materials = new Map<string,T.MeshStandardMaterial>()
const ready:Promise<void>[]=[]

function atlas(name:MapName) {
  let map=maps.get(name)
  if (map) return map
  const image=new Image()
  image.src=name==='skin'?portraits:workwear
  const texture=new T.Texture(image)
  ready.push(image.decode().then(()=>{texture.needsUpdate=true}))
  map=texture
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  maps.set(name,map)
  return map
}

export async function preparePeople() {
  atlas('skin')
  atlas('cloth')
  await Promise.all(ready)
}

/** Interpolate front and profile (or back) projections in linear light.
 * The two UV sets share an atlas, so wrinkles track the mesh through every pose. */
function projectedMaterial(name: MapName, tint?:number) {
  const key=name+(tint??'')
  const existing=materials.get(key)
  if(existing) return existing
  const mat=new T.MeshStandardMaterial({
    map:atlas(name),vertexColors:true,roughness:name==='skin'?.66:.87,
    metalness:0,color:0xffffff,
  })
  mat.name=name==='skin'?'skin':'fabric'
  if(tint!==undefined) mat.color.setHex(tint).lerp(new T.Color(0xffffff),.15).multiplyScalar(1.55)
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 secondary; varying vec3 other;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\n other = secondary;')
    shader.fragmentShader='varying vec3 other;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec4 frontSample=texture2D(map,vMapUv);
      vec4 backSample=texture2D(map,other.xy);
      diffuseColor*=mix(frontSample,backSample,clamp(other.z,0.,1.));`)
  }
  materials.set(key,mat)
  return mat
}

export const clamp=(t:number)=>Math.max(0,Math.min(1,t))
export function ease(a:number,b:number,x:number) {
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const bell=(x:number,width:number)=>Math.exp(-x*x/(width*width))

/** Sample measurements at nonuniform heights. Clamp interpolation at silhouette extremes. */
export function profile(rows:number[][],y:number) {
  let j=0
  while(j<rows.length-2 && y>rows[j+1][0]) j++
  const a=rows[j],b=rows[j+1],p=rows[Math.max(0,j-1)],q=rows[Math.min(j+2,rows.length-1)]
  const t=clamp((y-a[0])/(b[0]-a[0]))
  const out=[]
  for(let i=1;i<a.length;i++) {
    const span=b[0]-a[0]
    const v0=(b[i]-p[i])*span/(b[0]-p[0])
    const v1=(q[i]-a[i])*span/(q[0]-a[0])
    const sample=mix(a[i],b[i],t*t*(3-2*t))+t*(1-t)*((1-t)*v0-t*v1)
    out.push(Math.max(Math.min(a[i],b[i]),Math.min(sample,Math.max(a[i],b[i]))))
  }
  return out
}

export class Stitch {
  private xyz:number[]=[]
  private uv:number[]=[]
  private other:number[]=[]
  private rgb:number[]=[]
  private posed:number[]=[]
  private indices:number[]=[]
  private hasPose=false
  private w:number
  private h:number
  private kind:MapName
  constructor(kind:MapName) {
    this.kind=kind
    this.w=kind==='skin'?1254:1610
    this.h=kind==='skin'?1254:977
  }
  point(p:P,uv:UV,other:UV=uv,weight=0,light=1,target?:P) {
    const i=this.xyz.length/3
    this.xyz.push(...p)
    this.posed.push(...(target??p))
    if(target)this.hasPose=true
    this.uv.push(uv[0]/this.w,1-uv[1]/this.h)
    this.other.push(other[0]/this.w,1-other[1]/this.h,weight)
    this.rgb.push(light,light,light)
    return i
  }
  /** Both rows run left-to-right as seen facing the character. */
  join(a:number[],b:number[],closed=false,reverse=false,skip?:(i:number)=>boolean) {
    const count=a.length
    for(let i=0;i<(closed?count:count-1);i++) {
      if(skip?.(i))continue
      const j=(i+1)%count
      if(reverse)this.indices.push(a[i],a[j],b[i],a[j],b[j],b[i])
      else this.indices.push(a[i],b[i],a[j],a[j],b[i],b[j])
    }
  }
  cap(row:number[],reverse=false) {
    for(let i=1;i<row.length-1;i++){
      if(reverse)this.indices.push(row[0],row[i+1],row[i])
      else this.indices.push(row[0],row[i],row[i+1])
    }
  }
  finish(tint?:number) {
    const geometry=new T.BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geometry.setAttribute('secondary',new T.Float32BufferAttribute(this.other,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geometry.computeVertexNormals()
    if(this.hasPose) {
      const posed=new T.BufferGeometry()
      posed.setIndex(geometry.index)
      const position=new T.Float32BufferAttribute(this.posed,3)
      posed.setAttribute('position',position)
      posed.computeVertexNormals()
      geometry.morphAttributes.position=[position]
      geometry.morphAttributes.normal=[posed.getAttribute('normal') as T.BufferAttribute]
    }
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const result=new T.Mesh(geometry,projectedMaterial(this.kind,tint))
    result.castShadow=true
    result.receiveShadow=true
    return result
  }
}

export function paintFabric(mesh:T.Mesh,tint:number) {
  mesh.material=projectedMaterial('cloth',tint)
}
