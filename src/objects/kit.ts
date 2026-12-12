import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { type Mark, stickerUv } from './markings'
import { type Skin, type Finish, surface } from './surfaces'

export type P = [number,number,number]
type Rotation = P | T.Quaternion
export const pi = Math.PI
export const half = Math.PI/2
export const tau = 2*pi
export const sides = [-1,1]
export const front: P = [0,pi,0]
export const top: P = [-half,0,0]
const origin: P = [0,0,0]
const Y = new T.Vector3(0,1,0)
const unit: P = [1,1,1]
const cube = new T.BoxGeometry()
const plane = new T.PlaneGeometry()
const print: Skin = ['print',0xffffff]
const spheres = new Map<number,T.SphereGeometry>()
const cylinders = new Map<number,T.CylinderGeometry>()

const scratch = new T.Matrix4(), normal = new T.Matrix3(), rot = new T.Quaternion()
const vertex = new T.Vector3(), direction = new T.Vector3(), scale = new T.Vector3()
const pigment = new T.Color()
const angles = new T.Euler()


/** A small chamfer needs only the 24 vertices of the six inset faces.
 * Join adjacent face corners with twelve bevel strips and eight triangular caps.
 */
function chamferTemplate() {
  const geo=cube.clone()
  const p=geo.getAttribute('position'), n=geo.getAttribute('normal')
  const corners=Array.from({length:8},()=>new Array<number>(3))
  const indices=Array.from(geo.getIndex()?.array??[])
  for (let i=0;i<24;i++) {
    const xyz=new T.Vector3().fromBufferAttribute(p,i)
    const axis=new T.Vector3().fromBufferAttribute(n,i)
    const corner=Number(xyz.x>0)+2*Number(xyz.y>0)+4*Number(xyz.z>0)
    corners[corner][axis.x?0:axis.y?1:2]=i
    xyz.multiplyScalar(.8).addScaledVector(axis,.1)
    p.setXYZ(i,xyz.x,xyz.y,xyz.z)
  }
  const pos=(i:number)=>new T.Vector3().fromBufferAttribute(p,i)
  function face(i:number,j:number,k:number) {
    const a=pos(i), normal=pos(j).sub(a).cross(pos(k).sub(a))
    if(normal.dot(a)>0) indices.push(i,j,k)
    else indices.push(i,k,j)
  }
  for (const [i,c] of corners.entries()) {
    face(c[0],c[1],c[2])
    for (let axis=0;axis<3;axis++) {
      if(i & (1<<axis)) continue
      const d=corners[i | (1<<axis)], a=(axis+1)%3, b=(axis+2)%3
      face(c[a],c[b],d[b])
      face(c[a],d[b],d[a])
    }
  }
  geo.setIndex(indices)
  return geo
}
const chamfer=chamferTemplate()
function smallBox([x,y,z]:P,r:number) {
  const base=cube.getAttribute('position'), n=chamfer.getAttribute('normal')
  const p=chamfer.getAttribute('position')
  const b=Math.min(.495*x,.495*y,.495*z,r)
  for(let i=0;i<24;i++) {
    p.setXYZ(i,base.getX(i)*(x-b*2)+n.getX(i)*b,base.getY(i)*(y-b*2)+n.getY(i)*b,base.getZ(i)*(z-b*2)+n.getZ(i)*b)
  }
  return chamfer
}

class Batch {
  pos: number[] = []
  norm: number[] = []
  uv: number[] = []
  rgb: number[] = []
  indices: number[] = []
  finish: Finish
  tinted: boolean
  constructor([finish,color]:Skin) {
    this.finish = finish
    this.tinted = color === null
  }
  mesh(color:number) {
    const geo = new T.BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.setAttribute('color',new T.Uint8BufferAttribute(this.rgb,3,true))
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    const mesh = new T.Mesh(geo,surface(this.finish,this.tinted?color:0xffffff))
    mesh.receiveShadow = true
    mesh.castShadow = this.finish !== 'print' && this.finish !== 'light'
    if (this.tinted) mesh.userData.paint = this.finish
    return mesh
  }
}

/** Build directly into shared material batches. A mesh is needed per finish, never per rivet. */
export class Kit {
  private batches = new Map<string,Batch>()
  private local = new T.Matrix4()

  frame(at:P,rotation:P,build:()=>void) {
    const parent=this.local
    this.local=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)).setPosition(...at).premultiply(parent)
    build()
    this.local=parent
  }

  add(skin: Skin,g:T.BufferGeometry,at:P=origin,size:P=unit,rotation:Rotation=origin,uv?:number[]) {
    const key = skin[0]+(skin[1]===null?'*':'')
    let batch = this.batches.get(key)
    if (!batch) {
      batch = new Batch(skin)
      this.batches.set(key,batch)
    }
    const offset = batch.pos.length/3
    const shift = (skin[0]==='pine'||skin[0]==='oxidized')?(offset*.0131337)%1:0
    const q = Array.isArray(rotation)?rot.setFromEuler(angles.set(...rotation)):rotation
    scratch.compose(vertex.set(...at),q,scale.set(...size)).premultiply(this.local)
    normal.getNormalMatrix(scratch)
    pigment.setHex(skin[1]??0xffffff)
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('uv')
    for (let i=0;i<p.count;i++) {
      vertex.fromBufferAttribute(p,i).applyMatrix4(scratch)
      direction.fromBufferAttribute(n,i).applyNormalMatrix(normal)
      const u = t?t.getX(i):0, v = t?t.getY(i):0
      batch.pos.push(vertex.x,vertex.y,vertex.z)
      batch.norm.push(direction.x,direction.y,direction.z)
      if (uv) batch.uv.push(uv[0]+u*uv[2],uv[1]+v*uv[3])
      else batch.uv.push(u+shift,v+shift*.577)
      const shade = skin[0]==='light'?255:255*(1+.165*Math.min(direction.y,0))
      batch.rgb.push(Math.round(shade*pigment.r),Math.round(shade*pigment.g),Math.round(shade*pigment.b))
    }
    if (g.index) {
      for (let i=0;i<g.index.count;i++) batch.indices.push(offset+g.index.getX(i))
    } else {
      for (let i=0;i<p.count;i++) batch.indices.push(offset+i)
    }
  }

  box(skin: Skin,at:P,size:P,r=0,rotation:Rotation=origin,detail=1) {
    if (r>0) this.add(skin,detail===1?smallBox(size,r):new RoundedBoxGeometry(...size,detail,r),at,unit,rotation)
    else this.add(skin,cube,at,size,rotation)
  }

  orb(skin:Skin,at:P,radii:P,rotation:Rotation=origin,steps=20) {
    let geo = spheres.get(steps)
    if (!geo) {
      geo = new T.SphereGeometry(1,steps,Math.ceil(steps*.64))
      spheres.set(steps,geo)
    }
    this.add(skin,geo,at,radii,rotation)
  }

  pole(skin:Skin,a:P,b:P,r:number,tip=r,count=12) {
    const to = new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const length = to.length()
    const axis = new T.Quaternion().setFromUnitVectors(Y,to.normalize())
    let tube: T.CylinderGeometry
    if (tip === r) {
      tube=cylinders.get(count)??new T.CylinderGeometry(1,1,1,count)
      cylinders.set(count,tube)
    } else tube = new T.CylinderGeometry(tip/r,1,1,count)
    this.add(skin,tube,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r,length,r],axis)
  }

  path(skin:Skin,points:P[],r:number,segments=points.length*3,sides=8) {
    const line = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    this.add(skin,new T.TubeGeometry(line,segments,r,sides))
  }

  ring(skin:Skin,at:P,r:number,t:number,rotation:Rotation=top,segments=32,arc=tau) {
    this.add(skin,new T.TorusGeometry(r,t,7,segments,arc),at,unit,rotation)
  }

  lathe(skin:Skin,at:P,points:[number,number][],rotation:Rotation=origin,segments=40) {
    this.add(skin,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),segments),at,unit,rotation)
  }

  label(mark:Mark,at:P,w:number,h:number,rotation:Rotation=front) {
    this.add(print,plane,at,[w,h,1],rotation,stickerUv(mark))
  }

  wrap(mark:Mark,at:P,r:number,w:number,h:number,angle=pi) {
    this.add(print,new T.CylinderGeometry(r,r,h,18,1,true,angle-w/r/2,w/r),at,unit,origin,stickerUv(mark))
  }

  quad(skin:Skin,a:P,b:P,c:P,d:P,stamp?:Mark) {
    const g = new T.BufferGeometry()
    g.setIndex([0,1,2,2,3,0])
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3))
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    g.computeVertexNormals()
    this.add(skin,g,origin,unit,origin,stamp?stickerUv(stamp):undefined)
  }

  /** Bevelled, tapering vehicle panels, described by [z, half width, floor, top] sections. */
  shell(skin:Skin,sections:[number,number,number,number][],bevel:number,belly?:Skin) {
    const loops = sections.map(([z,w,b,t])=>{
      const r = Math.min(bevel,w*.45,(t-b)*.47)
      return [[-w+r,b,z],[w-r,b,z],[w,b+r,z],[w,t-r,z],[w-r,t,z],[-w+r,t,z],[-w,t-r,z],[-w,b+r,z]] as P[]
    })
    for (let j=1;j<loops.length;j++) {
      const a = loops[j-1], b = loops[j]
      for (let n=0;n<8;n++) {
        const k = (n+1)%8
        this.quad(belly && (n<2 || n===7)?belly:skin,a[n],a[k],b[k],b[n])
      }
    }
    for (const [j,loop] of [loops[0],loops[loops.length-1]].entries()) {
      const a = j===0?[...loop].reverse():loop
      this.quad(skin,a[0],a[1],a[2],a[3])
      this.quad(skin,a[0],a[3],a[4],a[5])
      this.quad(skin,a[0],a[5],a[6],a[7])
    }
  }

  build(color=0xffffff) {
    const group = new T.Group()
    for (const batch of this.batches.values()) group.add(batch.mesh(color))
    return group
  }
}
