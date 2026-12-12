import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Group, type Material, Matrix4, Mesh, Quaternion, Vector3,
} from 'three'
import type { Surface, XYZ } from '../world-contract'
import { Damage, type Range } from './destruction'
import { finishes, randomSequence, steel, type Finish } from './finish'

export type Breakage = (size: XYZ, center: XYZ, material: 'glass'|'concrete'|'wood'|'steel'|'brick', color: number, rotation?: XYZ, group?: string) => void
export const v = (p: XYZ) => new Vector3(...p)
export const xyz = (p: Vector3): XYZ => [p.x, p.y, p.z]
export const plus = (a: XYZ, b: XYZ): XYZ => [a[0]+b[0], a[1]+b[1], a[2]+b[2]]
export const scale = (a: XYZ, n: number): XYZ => [a[0]*n,a[1]*n,a[2]*n]
export const mix = (a: XYZ,b: XYZ,t: number): XYZ => plus(scale(a,1-t),scale(b,t))
export const up: XYZ = [0,1,0]
export const east: XYZ = [1,0,0]
export const north: XYZ = [0,0,-1]
const color = new Color()
const basis = new Matrix4()
const worldUp = v(up), worldForward = new Vector3(0,0,1)

// Static surfaces are batched by finish. Each face has metric UVs so bolts,
// chips and formwork keep their scale on everything from kerbs to the tower.
export class Batch {
  private ranges:Range[]=[]
  private readonly children=new Map<Group,Batch>()
  constructor(private damage?:Damage,private group?:Group) {}
  pos: number[] = []
  norm: number[] = []
  rgb: number[] = []
  uv: number[] = []
  indices: number[] = []
  get empty() { return !this.pos.length&&!this.children.size }
  polygon(points: XYZ[], tint: number, shade = 1, uv?: number[], repeat = 4) {
    const group=this.damage?.current.group
    if(group&&group!==this.group) {
      let child=this.children.get(group)
      if(!child) {
        child=new Batch(this.damage,group)
        this.children.set(group,child)
      }
      child.polygon(points,tint,shade,uv,repeat)
      return
    }
    const first = this.pos.length / 3
    const origin = v(points[0])
    const x = v(points[1]).sub(origin).normalize()
    const n = new Vector3().crossVectors(x, v(points[points.length - 1]).sub(origin)).normalize()
    const y = new Vector3().crossVectors(n,x)
    color.setHex(tint).multiplyScalar(shade)
    const temp = new Vector3()
    const put=(p:XYZ,u:number,v:number)=>{
      this.pos.push(...p)
      this.norm.push(n.x,n.y,n.z)
      this.rgb.push(color.r,color.g,color.b)
      if (uv) this.uv.push(u,v)
      else {
        temp.set(...p)
        this.uv.push(x.dot(temp)/repeat,y.dot(temp)/repeat)
      }
    }
    const sizeX=origin.distanceTo(v(points[1])),sizeY=origin.distanceTo(v(points[points.length-1]))
    const spacing=uv&&Math.abs(n.y)>.995&&Math.abs(origin.y)<.2?.47:Math.min(sizeX,sizeY)<.18?1.95:1.04
    if(this.damage&&points.length===4&&Math.max(sizeX,sizeY)>spacing*1.17&&Math.max(sizeX,sizeY)<58) {
      const nx=Math.ceil(sizeX/spacing),ny=Math.ceil(sizeY/spacing)
      for(let j=0;j<=ny;j++) {
        const f=j/ny
        const l=mix(points[0],points[3],f),r=mix(points[1],points[2],f)
        for(let i=0;i<=nx;i++) {
          const t=i/nx
          put(mix(l,r,t),uv?uv[0]+(uv[2]-uv[0])*t:0,uv?uv[1]+(uv[7]-uv[1])*f:0)
          if(i&&j) {
            const c=first+j*(nx+1)+i,b=c-nx-1
            this.indices.push(b-1,b,c,b-1,c,c-1)
          }
        }
      }
    } else for (let i=0; i<points.length; i++) {
      put(points[i],uv?.[i*2]??0,uv?.[i*2+1]??0)
      if(i>=2)this.indices.push(first,first+i-1,first+i)
    }
    if(this.damage) {
      const part=this.damage.current,prev=this.ranges.at(-1)
      if(prev&&prev.part===part)prev.end=this.pos.length
      else this.ranges.push({part,from:first*3,end:this.pos.length})
    }
  }

  mesh(material: Material, parent: Group, name: string, shadow = true) {
    for(const [group,child] of this.children) {
      if(!group.parent)parent.add(group)
      const mesh=child.mesh(material,group,name,shadow)
      if(material.alphaTest>0)mesh.receiveShadow=true
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(this.pos,3))
    geometry.setAttribute('normal',new Float32BufferAttribute(this.norm,3))
    geometry.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    geometry.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    geometry.setIndex(this.indices)
    const m = new Mesh(geometry,material)
    m.name = name
    m.castShadow = shadow
    m.receiveShadow = shadow
    m.matrixAutoUpdate = false
    this.damage?.bind(m,this.ranges)
    parent.add(m)
    return m
  }
}

export function rect(center: XYZ, right: XYZ, top: XYZ): XYZ[] {
  const x = scale(right,.5), y = scale(top,.5)
  const l = plus(center,scale(x,-1)), r = plus(center,x)
  return [plus(l,scale(y,-1)),plus(r,scale(y,-1)),plus(r,y),plus(l,y)]
}

export function along(a: XYZ,b: XYZ) {
  const z = v(b).sub(v(a)).normalize()
  const x = new Vector3().crossVectors(Math.abs(z.y)>.999 ? worldForward : worldUp,z).normalize()
  const y = new Vector3().crossVectors(z,x)
  const q = new Quaternion().setFromRotationMatrix(basis.makeBasis(x,y,z))
  return {x,y,z,q}
}

export class Yard {
  readonly root = new Group()
  readonly batches = new Map<Finish,Batch>()
  readonly rand = randomSequence(78104)
  readonly materials: ReturnType<typeof finishes>
  readonly damage:Damage
  readonly surface:Surface
  constructor(surface: Surface,readonly breakable: Breakage,materials?: ReturnType<typeof finishes>) {
    this.damage=new Damage(surface)
    this.surface=this.damage.surface
    this.materials = materials ?? finishes()
  }

  batch(finish: Finish) {
    let batch=this.batches.get(finish)
    if(!batch) {
      batch=new Batch(this.damage)
      this.batches.set(finish,batch)
    }
    return batch
  }
  face(points: XYZ[], tint: number, finish: Finish='coat', shade=1) {
    this.batch(finish).polygon(points,tint,shade,undefined,finish==='cement' ? 5.2 : 3.75)
  }

  box(size: XYZ, center: XYZ, tint: number, t: Finish='coat', solid=false, rotation?: XYZ) {
    const q = rotation ? new Quaternion().setFromEuler(new Euler(...rotation)) : undefined
    this.block(size,center,tint,t,q)
    if (solid) this.surface.box(size,center,rotation)
  }
  private block(size: XYZ, center: XYZ, tint:number,t: Finish,q?: Quaternion) {
    const axes = [new Vector3(size[0],0,0),new Vector3(0,size[1],0),new Vector3(0,0,size[2])]
    if(q) for(const axis of axes) axis.applyQuaternion(q)
    for (let i=0;i<3;i++) {
      const right = xyz(axes[(i+1)%3]), top = xyz(axes[(i+2)%3])
      for (const sign of [-1,1]) {
        const c = plus(center,scale(xyz(axes[i]),sign*.5))
        const ao = axes[i].y*sign < 0 && Math.abs(axes[i].y) > size[i]*.72 ? .61 : 1
        this.face(rect(c,scale(right,sign),top),tint,t,ao)
      }
    }
  }
  span(a: XYZ,b: XYZ,width: number,height: number,tint: number,t: Finish='coat',solid=false) {
    const {q} = along(a,b)
    const center = mix(a,b,.5)
    const size: XYZ = [width,height,v(a).distanceTo(v(b))]
    this.block(size,center,tint,t,q)
    if (solid) {
      const e = new Euler().setFromQuaternion(q)
      this.surface.box(size,center,[e.x,e.y,e.z])
    }
  }

  pipe(a: XYZ,b: XYZ,r: number,tint=steel,t: Finish='iron',segments=8,rEnd=r,cap=true) {
    const {x,y} = along(a,b)
    const from: XYZ[] = [], to: XYZ[] = []
    for (let i=0;i<segments;i++) {
      const f = i/segments*Math.PI*2
      const d = xyz(x.clone().multiplyScalar(Math.cos(f)).addScaledVector(y,Math.sin(f)))
      from.push(plus(a,scale(d,r)))
      to.push(plus(b,scale(d,rEnd)))
    }
    for (let i=0;i<segments;i++) {
      const j = (i+1)%segments
      this.face([from[i],from[j],to[j],to[i]],tint,t)
    }
    if (cap) {
      this.face(from.reverse(),tint,t)
      this.face(to,tint,t)
    }
  }
  post(x:number,z:number,y:number,h:number,r:number,tint:number,t: Finish='iron',sides=10,solid=false) {
    this.pipe([x,y,z],[x,y+h,z],r,tint,t,sides)
    if (solid) this.surface.cylinder(r,h,[x,y+h*.5,z])
  }

  rims(center:XYZ,w:number,h:number,d:number,cut:number,flare:number) {
    const [x,y,z] = center
    const ring = (a:number,b:number,k:number,yy:number): XYZ[] => [
      [x-a+k,yy,z+b],[x+a-k,yy,z+b],[x+a,yy,z+b-k],[x+a,yy,z-b+k],
      [x+a-k,yy,z-b],[x-a+k,yy,z-b],[x-a,yy,z-b+k],[x-a,yy,z+b-k],
    ]
    const lower = ring(w/2,d/2,cut,y-h/2)
    const upper = ring(w/2+flare,d/2+flare,cut+flare*.55,y+h/2)
    return {lower,upper}
  }

  // Rectangular building section with chamfered corners and optional flare.
  shell(center: XYZ,w:number,h:number,d:number,cut:number,tint:number,t: Finish='coat',flare=0,solid=false) {
    const {lower,upper}=this.rims(center,w,h,d,cut,flare)
    const hull = new Batch()
    for (let i=0;i<8;i++) {
      const j = (i+1)%8
      const pane = [lower[i],lower[j],upper[j],upper[i]]
      this.face(pane,tint,t)
      if (solid) hull.polygon(pane,0xffffff)
    }
    this.face(upper,tint,t)
    this.face(lower.slice().reverse(),tint,t,.65)
    if (solid) {
      hull.polygon(upper,0xffffff)
      hull.polygon(lower.slice().reverse(),0xffffff)
      this.surface.mesh(new Float32Array(hull.pos),new Uint32Array(hull.indices))
    }
    return {lower,upper}
  }

  bake(name = 'Terminal') {
    for (const [t,b] of this.batches) {
      b.mesh(this.materials[t],this.root,`${name} ∙ ${t}`,!['lamp','cold','red'].includes(t))
    }
    this.batches.clear()
  }
}
