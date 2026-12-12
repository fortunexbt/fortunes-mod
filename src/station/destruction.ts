import { Box3, type BufferAttribute, Euler, Group, Matrix4, Quaternion, Vector3, type Mesh } from 'three'
import type { Surface, WorldHit, XYZ } from '../world-contract'
import type { Pavement, RoadPatch } from './pavement'

export type Collapse = (point:Vector3,material:'glass'|'concrete'|'wood'|'steel'|'brick',force:number)=>void

type Role='fixed'|'rail'|'fixture'|'cabinet'|'palm'|'pane'|'leg'|'gantry'|'mast'|'sling'|'rope'|'hook'|'core'|'crown'|'lift'|'jack'|'landmark'|'shed'
export type Failure = {
  role: Role
  strength: number
  hinge?: XYZ
  axis?: XYZ
  turn?: number
  slide?: XYZ
  seconds?: number
  material?: Parameters<Collapse>[1]
}
export type Range = {part: Section, from:number, end:number}

const a=new Vector3(),b=new Vector3(),p=new Vector3()
const shapeRotation=new Quaternion(),euler=new Euler()
const zero:XYZ=[0,0,0]
const spanSize=256*3
// A journal record stores the vertex offset and its prior XYZ and RGB.
const scratch=new Float32Array(spanSize/3*7)

// Several fixed steps can run before a draw. Keep earlier pending writes,
// merge adjacent spans and bound the queue for off-camera meshes.
export function markChanged(attr:BufferAttribute,from:number,end:number) {
  const queue=attr.updateRanges
  const last=queue.at(-1)
  if(last&&(queue.length>=192||from<=last.start+last.count&&end>=last.start)){
    const start=Math.min(last.start,from)
    last.count=Math.max(end,last.start+last.count)-start
    last.start=start
  }else attr.addUpdateRange(from,end-from)
  attr.needsUpdate=true
}

class Storage {
  position:BufferAttribute
  color:BufferAttribute
  normal:BufferAttribute
  initial:Float32Array
  tint:Float32Array
  normals:Float32Array
  deformed:Float32Array
  constructor(mesh:Mesh) {
    const attrs=mesh.geometry.attributes
    this.position=attrs.position as BufferAttribute
    this.color=attrs.color as BufferAttribute
    this.normal=attrs.normal as BufferAttribute
    this.initial=new Float32Array(this.position.array)
    this.tint=new Float32Array(this.color.array)
    this.normals=new Float32Array(this.normal.array)
    this.deformed=this.initial.slice()
  }
}

type Span = {data:Storage,from:number,end:number,box:Box3,dented?:boolean}
type VertexPatch = {span:Span,values:Float32Array}
type Change = {
  previous: {section:Section,spent:number,patches:VertexPatch[]}[]
  failed:Section[]
  gantry:boolean
  tower:boolean
  road?:RoadPatch
  bytes:number
}
// Null means the impact missed every vertex. Undefined means its patch was evicted.
type Entry = {hit:WorldHit,undo?:Change|null}

// All areas of one world share a bounded recent history. A deeper seek can
// always reconstruct from the portable list of hits and pristine vertices.
class Journal {
  private readonly recent=new Set<Entry>()
  private bytes=0
  add(entry:Entry) {
    if(!entry.undo)return
    this.recent.add(entry)
    this.bytes+=entry.undo.bytes
    while(this.recent.size>512||this.bytes>12*1024*1024) {
      const first=this.recent.values().next().value
      if(!first)break
      this.forget(first)
    }
  }
  forget(entry:Entry) {
    if(!entry.undo)return
    this.recent.delete(entry)
    this.bytes-=entry.undo.bytes
    entry.undo=undefined
  }
}
const journals=new WeakMap<Surface,Journal>()

// Small fixtures share material batches. Large rigid sections move as groups
// so a failure doesn't require uploading the whole terminal every frame.
class Section {
  readonly spans:Span[]=[]
  readonly group?:Group
  readonly bounds=new Box3()
  readonly shapes:(()=>void)[]=[]
  readonly panes:Section[]=[]
  readonly matrix=new Matrix4()
  readonly inverse=new Matrix4()
  readonly spin=new Quaternion()
  readonly axis:Vector3
  readonly hinge:Vector3
  readonly shift:Vector3
  private bulbs?:Map<Span,Float32Array>
  failed=false
  spent=0
  progress=0
  started?:number
  muted=false
  constructor(readonly spec:Failure) {
    if(['core','crown','leg','gantry','hook','mast','lift','landmark'].includes(spec.role)) {
      this.group=new Group()
      this.group.name=`Structure ∙ ${spec.role}`
      this.group.matrixAutoUpdate=false
    }
    this.axis=new Vector3(...(spec.axis??[0,0,1])).normalize()
    this.hinge=new Vector3(...(spec.hinge??zero))
    this.shift=new Vector3(...(spec.slide??zero))
  }
  get detached(){return ['pane','rope','sling','jack'].includes(this.spec.role)}
  shape<T extends ()=>void>(build:()=>undefined|T,apply:(handle:T,section:Section)=>void) {
    let handle=build()
    if(!handle)return
    this.shapes.push(()=>{
      if(this.failed&&this.detached) {
        handle?.()
        handle=undefined
      } else if(!handle)handle=build()
      else apply(handle,this)
    })
  }
  center(point:XYZ):XYZ { return a.set(...point).applyMatrix4(this.matrix).toArray() }
  rotation(angles?:XYZ):XYZ {
    shapeRotation.setFromEuler(euler.set(...(angles??zero))).premultiply(this.spin)
    euler.setFromQuaternion(shapeRotation)
    return [euler.x,euler.y,euler.z]
  }
  private replace() {
    for(const move of this.shapes)move()
  }
  extinguish(bulbs:Set<BufferAttribute>,level:number){
    for(const span of this.spans){
      const {data:{color},from,end}=span
      if(!bulbs.has(color))continue
      this.bulbs??=new Map()
      if(!this.bulbs.has(span))this.bulbs.set(span,new Float32Array(color.array.subarray(from,end)))
      color.array.fill(level,from,end)
      markChanged(color,from,end)
    }
  }
  repair() {
    if(!this.failed)return
    // Light fixtures often fail at the foot of the pole. The bulb can be
    // outside every dent patch and still needs its colour back on rewind.
    if(this.bulbs){
      for(const [{data:{color},from,end},tint] of this.bulbs){
        color.array.set(tint,from)
        markChanged(color,from,end)
      }
      this.bulbs=undefined
    }
    this.failed=false
    this.started=undefined
    this.pose(0)
  }
  reset() {
    this.repair()
    this.spent=0
    for(const span of this.spans)if(span.dented){
      const {from,end,data}=span
      data.deformed.set(data.initial.subarray(from,end),from)
      data.position.array.set(data.initial.subarray(from,end),from)
      data.color.array.set(data.tint.subarray(from,end),from)
      markChanged(data.position,from,end)
      markChanged(data.color,from,end)
      span.dented=false
    }
  }
  pose(t:number) {
    this.progress=t
    this.spin.setFromAxisAngle(this.axis,(this.spec.turn??0)*t)
    a.copy(this.hinge).applyQuaternion(this.spin).negate().add(this.hinge).addScaledVector(this.shift,t)
    if(this.failed&&this.detached) a.y=-200
    this.matrix.makeRotationFromQuaternion(this.spin).setPosition(a)
    this.inverse.copy(this.matrix).invert()
    if(this.group) {
      this.group.matrix.copy(this.matrix)
      this.group.matrixWorldNeedsUpdate=true
    } else {
      const m=this.matrix.elements
      const {x:qx,y:qy,z:qz,w}=this.spin
      // Stream each moving span once. The transform is affine, so positions
      // need no perspective divide. Keep the rotation order used by applyQuaternion.
      for(const {data,from,end} of this.spans) {
        const {deformed,normals,position,normal}=data
        const dst=position.array,n=normal.array
        for(let j=from;j<end;j+=3) {
          const x=deformed[j],y=deformed[j+1],z=deformed[j+2]
          dst[j]=m[0]*x+m[4]*y+m[8]*z+m[12]
          dst[j+1]=m[1]*x+m[5]*y+m[9]*z+m[13]
          dst[j+2]=m[2]*x+m[6]*y+m[10]*z+m[14]
          const u=normals[j],v=normals[j+1],r=normals[j+2]
          const tx=2*(qy*r-qz*v),ty=2*(qz*u-qx*r),tz=2*(qx*v-qy*u)
          n[j]=u+w*tx+qy*tz-qz*ty
          n[j+1]=v+w*ty+qz*tx-qx*tz
          n[j+2]=r+w*tz+qx*ty-qy*tx
        }
        markChanged(position,from,end)
        markChanged(normal,from,end)
      }
    }
    this.replace()
  }

  restorePatches(patches:VertexPatch[]) {
    for(const {span:{from,data},values} of patches){
      const {deformed,color,position}=data
      const transformed=this.failed&&!this.group
      const dst=position.array,rgb=color.array
      for(let k=0;k<values.length;k+=7) {
        const j=from+values[k]
        deformed[j]=values[k+1]
        deformed[j+1]=values[k+2]
        deformed[j+2]=values[k+3]
        if(transformed)a.fromArray(deformed,j).applyMatrix4(this.matrix).toArray(dst,j)
        else {
          dst[j]=deformed[j]
          dst[j+1]=deformed[j+1]
          dst[j+2]=deformed[j+2]
        }
        rgb[j]=values[k+4]
        rgb[j+1]=values[k+5]
        rgb[j+2]=values[k+6]
      }
      const begin=from+values[0],end=from+values[values.length-7]+3
      markChanged(position,begin,end)
      markChanged(color,begin,end)
    }
  }

  dent(hit:WorldHit,change:Change,road?:Pavement) {
    if(this.failed&&this.detached)return
    p.set(...hit.p).applyMatrix4(this.inverse)
    const radius=Math.max(hit.radius,.68)
    const reach=radius+(road&&this.spec.role==='fixed'?1.04:.29)
    if(this.bounds.distanceToPoint(p)>reach)return
    let best=radius*radius
    const near:Span[]=[]
    const direction=new Vector3()
    // Find the contact normal in the rest frame. All duplicated seam vertices
    // must use the same displacement, even on adjacent materials.
    for(const span of this.spans) {
      if(span.box.distanceToPoint(p)>reach) continue
      near.push(span)
      const {from,end,data:{deformed,normals}}=span
      for(let j=from;j<end;j+=3) {
        const d=a.fromArray(deformed,j).distanceToSquared(p)
        if(d<best) {
          direction.fromArray(normals,j)
          best=d
        }
      }
    }
    if(best>=radius*radius)return
    const patches:VertexPatch[]=[]
    change.previous.push({section:this,spent:this.spent,patches})
    this.spent+=hit.energy*(1-best/(radius*radius))
    direction.multiplyScalar(-1)
    direction.y-=.32
    direction.normalize()
    const amount=Math.min(.205,hit.energy*radius*.048)
    for(const span of near) {
      const {from,end,data}=span
      const {deformed,initial,color,position}=data
      let used=0
      for(let j=from;j<end;j+=3) {
        a.fromArray(deformed,j)
        const d2=a.distanceToSquared(p)
        if(d2>=radius*radius)continue
        scratch[used++]=j-from
        scratch[used++]=a.x
        scratch[used++]=a.y
        scratch[used++]=a.z
        scratch[used++]=color.array[j]
        scratch[used++]=color.array[j+1]
        scratch[used++]=color.array[j+2]
        const s=1-d2/(radius*radius)
        b.fromArray(initial,j)
        if(road && b.y>=-.012 && b.y<.163 && this.spec.role==='fixed') {
          a.y=b.y+road.offset(b.x,b.z)
        } else {
          a.addScaledVector(direction,amount*s*s).sub(b).clampLength(0,.29).add(b)
        }
        a.toArray(deformed,j)
        if(this.failed&&!this.group) a.fromArray(deformed,j).applyMatrix4(this.matrix)
        a.toArray(position.array,j)
        const soot=Math.max(.31,1-hit.energy*s*.32)
        color.array[j]*=soot
        color.array[j+1]*=soot
        color.array[j+2]*=soot
      }
      if(used) {
        span.dented=true
        const values=scratch.slice(0,used)
        patches.push({span,values})
        change.bytes+=values.byteLength+96
        const start=from+values[0],stop=from+values[values.length-7]+3
        markChanged(color,start,stop)
        markChanged(position,start,stop)
      }
    }
  }
}

export class Damage {
  private readonly fixed=new Section({role:'fixed',strength:Infinity})
  private readonly sections=[this.fixed]
  private readonly history:Entry[]=[]
  private readonly journal:Journal
  private readonly bounds=new Box3()
  private readonly falling=new Map<Section,number>()
  private readonly timed=new Set<Section>()
  private readonly debris:Parameters<Collapse>[]=[]
  collapse?:Collapse
  private gantryDown=false
  private towerDown=false
  current=this.fixed
  readonly surface:Surface
  road?:Pavement

  constructor(readonly original:Surface) {
    this.journal=journals.get(original)??new Journal()
    journals.set(original,this.journal)
    original.onRestore?.(time=>this.seek(time))
    // Movement and debris belong to the simulation. Split screen may draw
    // twice per step, and a busy machine can advance several steps per draw.
    original.onStep?.(dt=>this.step(dt))
    this.surface={
      box:(size,center,rotation,grip)=>{
        if(this.current===this.fixed) return original.box(size,center,rotation,grip)
        this.current.shape(()=>original.box(size,center,rotation,grip)??undefined,(move,s)=>move(s.center(center),s.rotation(rotation)))
      },
      cylinder:(r,h,center,rotation,grip)=>{
        if(this.current===this.fixed) return original.cylinder(r,h,center,rotation,grip)
        this.current.shape(()=>original.cylinder(r,h,center,rotation,grip)??undefined,(move,s)=>move(s.center(center),s.rotation(rotation)))
      },
      mesh:(vertices,indices,grip)=>{
        if(this.current===this.fixed)return original.mesh(vertices,indices,grip)
        const transformed=vertices.slice()
        this.current.shape(()=>original.mesh(vertices,indices,grip)??undefined,(replace,s)=>{
          for(let j=0;j<vertices.length;j+=3) a.fromArray(vertices,j).applyMatrix4(s.matrix).toArray(transformed,j)
          replace(transformed,indices)
        })
      },
    }
  }

  section<T>(spec:Failure,build:()=>T) {
    const parent=this.current
    if(parent!==this.fixed&&spec.role==='rail')return build()
    this.current=new Section(spec)
    this.sections.push(this.current)
    if(parent!==this.fixed&&spec.role==='pane')parent.panes.push(this.current)
    try {return build()} finally {this.current=parent}
  }
  bind(mesh:Mesh,ranges:Range[]) {
    const data=new Storage(mesh)
    for(const range of ranges) {
      const part=range.part
      for(let from=range.from;from<range.end;from+=spanSize) {
        const end=Math.min(range.end,from+spanSize)
        const box=new Box3()
        for(let j=from;j<end;j+=3) box.expandByPoint(a.fromArray(data.initial,j))
        part.spans.push({from,end,box,data})
        part.bounds.union(box)
      }
    }
    // Use a time-independent envelope. On a fresh load a later strike may be
    // entirely outside the standing section but inside its path as it falls.
    for(const part of new Set(ranges.map(r=>r.part))) {
      const {bounds,hinge,shift,spec}=part
      this.bounds.union(bounds)
      if(part===this.fixed||part.detached||bounds.isEmpty())continue
      const distance=Math.hypot(
        Math.max(Math.abs(bounds.min.x-hinge.x),Math.abs(bounds.max.x-hinge.x)),
        Math.max(Math.abs(bounds.min.y-hinge.y),Math.abs(bounds.max.y-hinge.y)),
        Math.max(Math.abs(bounds.min.z-hinge.z),Math.abs(bounds.max.z-hinge.z)),
      )
      const swing=distance*Math.min(2,Math.abs(spec.turn??0))
      const envelope=bounds.clone().expandByScalar(swing)
      this.bounds.union(envelope).union(envelope.translate(shift))
    }
    mesh.geometry.computeBoundingSphere()
    if(mesh.geometry.boundingSphere)mesh.geometry.boundingSphere.radius+=22
  }

  private fracture(s:Section,force:number) {
    if(!this.collapse||this.debris.length>=8)return
    const {role}=s.spec
    if(role==='rope'||role==='sling'||role==='jack')return
    const point=s.bounds.getCenter(new Vector3()).applyMatrix4(s.matrix)
    const material=s.spec.material??(role==='pane'?'glass':role==='core'?'concrete':role==='palm'?'wood':'steel')
    if(material==='glass'&&this.debris.filter(d=>d[1]==='glass').length>=2)return
    if(this.debris.some(d=>d[0].distanceToSquared(point)<4))return
    this.debris.push([point,material,force])
  }
  private fail(s:Section,change:Change,replay:boolean,time?:number) {
    if(s.failed)return
    change.failed.push(s)
    s.failed=true
    for(const pane of s.panes)this.fail(pane,change,replay,time)
    if(!replay&&(!this.towerDown||s.spec.role!=='pane')) {
      const role=s.spec.role
      if(['pane','rail','fixture','palm','hook','lift'].includes(role))this.fracture(s,role==='pane'?.65:.94)
      if(['leg','core','landmark','shed'].includes(role))this.fracture(s,1.52)
    }
    if(s.detached||replay&&(time===undefined||!this.original.time))s.pose(1)
    else {
      s.started=time
      s.muted=replay
      if(time!==undefined)this.timed.add(s)
      this.falling.set(s,0)
    }
  }
  private apply(hit:WorldHit,replay=false) {
    if(hit.time!==undefined&&this.falling.size)this.advance(0,hit.time,replay)
    const road=this.road?.impact(hit)
    const change:Change={previous:[],failed:[],gantry:this.gantryDown,tower:this.towerDown,road,
      bytes:192+(road?.values.byteLength??0)}
    const fail=(s:Section)=>this.fail(s,change,replay,hit.time)
    let legs=0,beam=0,spine=0
    for(const s of this.sections) {
      s.dent(hit,change,this.road)
      const {role,strength}=s.spec
      if(role==='gantry'||role==='mast')beam+=s.spent
      else if(role==='core'||role==='crown')spine+=s.spent
      else if(s.spent>=strength)fail(s)
      if(role==='leg'&&s.failed)legs++
    }
    for(const pair of [['sling','hook'],['jack','lift']]) {
      if(this.sections.some(s=>s.failed&&pair.includes(s.spec.role))) {
        for(const s of this.sections) if(pair.includes(s.spec.role)) fail(s)
      }
    }
    if(!this.gantryDown&&(legs>=2||beam>=8.25)) {
      this.gantryDown=true
      for(const s of this.sections) if(['leg','gantry','hook','mast','rope','sling'].includes(s.spec.role)) fail(s)
    }
    if(!this.towerDown&&spine>=9.3) {
      this.towerDown=true
      for(const s of this.sections) if(['core','crown','pane'].includes(s.spec.role))fail(s)
    }
    const entry={hit,undo:road||change.previous.length||change.failed.length?change:null}
    this.history.push(entry)
    this.journal.add(entry)
    if(!replay)this.road?.sync()
  }
  private near(point:Vector3,radius:number){
    if(this.road&&Math.abs(point.x)<=52&&Math.abs(point.z)<=52&&Math.abs(point.y)<radius+1.1)return true
    return this.bounds.distanceToPoint(point)<=Math.max(.68,radius)+(this.road?1.04:.29)
  }
  impact(point:Vector3,energy:number,radius:number) {
    if(energy<=0||radius<=0||!this.near(point,radius))return
    this.apply({p:point.toArray(),energy,radius,time:this.original.time?.()})
  }
  private undo(change:Change) {
    this.gantryDown=change.gantry
    this.towerDown=change.tower
    for(const s of change.failed) {
      this.falling.delete(s)
      this.timed.delete(s)
      s.repair()
    }
    for(const {section,spent,patches} of change.previous){
      section.spent=spent
      section.restorePatches(patches)
    }
    if(change.road)this.road?.undo(change.road)
  }
  private reset() {
    for(const entry of this.history)this.journal.forget(entry)
    this.history.length=0
    this.falling.clear()
    this.timed.clear()
    this.gantryDown=this.towerDown=false
    for(const s of this.sections)s.reset()
    this.road?.reset()
  }
  restore(hits:WorldHit[]) {
    this.debris.length=0
    const local=hits.filter(h=>this.near(p.set(...h.p),h.radius))
    let prefix=0
    while(prefix<local.length&&prefix<this.history.length) {
      const h=local[prefix],other=this.history[prefix].hit
      if(h!==other&&(h.energy!==other.energy||h.radius!==other.radius||h.time!==other.time||
        h.p[0]!==other.p[0]||h.p[1]!==other.p[1]||h.p[2]!==other.p[2]))break
      prefix++
    }
    while(this.history.length>prefix){
      const entry=this.history.pop()
      if(entry?.undo===undefined){
        this.reset()
        prefix=0
        break
      }
      if(entry.undo===null)continue
      this.undo(entry.undo)
      this.journal.forget(entry)
    }
    // A new branch may hit a section before the old branch finished falling.
    if(prefix<local.length)this.seek(local[prefix].time)
    for(let i=prefix;i<local.length;i++)this.apply(local[i],true)
    this.seek(this.original.time?.())
    this.road?.sync()
  }
  private seek(time?:number) {
    this.debris.length=0
    for(const section of this.timed) {
      if(section.progress===1&&section.started!==undefined&&time!==undefined&&
        time>=section.started+(section.spec.seconds??.68))continue
      section.muted=true
      this.falling.set(section,0)
    }
    if(this.falling.size)this.advance(0,time,true)
  }
  private advance(dt:number,time:number|undefined,replay:boolean) {
    for(const [section,age] of this.falling) {
      const seconds=section.spec.seconds??.68
      const t=time!==undefined&&section.started!==undefined?
        Math.max(0,Math.min(1,(time-section.started)/seconds)):
        replay?1:Math.min(1,age+Math.max(0,dt)/seconds)
      const q=t<.86?(t/.86)**2:1-.024*Math.sin((t-.86)/.14*Math.PI)
      if(section.progress!==q)section.pose(q)
      if(t===1) {
        this.falling.delete(section)
        if(!replay&&!section.muted&&['crown','gantry','core','landmark','shed'].includes(section.spec.role)) this.fracture(section,2.4)
      }
      else this.falling.set(section,t)
    }
  }
  private step(dt:number) {
    if(this.falling.size)this.advance(dt,this.original.time?.(),false)
    if(this.collapse&&this.debris.length&&dt>0) {
      const events=this.debris.splice(0,2)
      for(const effect of events)this.collapse(...effect)
    }
  }
  update(dt:number,radar?:{position:Vector3,quaternion:Quaternion},spin=0) {
    if(!this.original.onStep)this.step(dt)
    if(!radar)return
    const crown=this.sections.find(s=>s.spec.role==='crown')
    if(crown) {
      radar.position.set(33.4,27.53,-20.6).applyMatrix4(crown.matrix)
      radar.quaternion.setFromAxisAngle(a.set(0,1,0),spin).premultiply(crown.spin)
    }
  }
}
