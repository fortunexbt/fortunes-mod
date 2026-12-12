import { Box3, Matrix4, Quaternion, Vector3 } from 'three'
import { row, validBody, validJoint } from './validate'
import type { XYZ } from '../world-contract'
import { type Bay, RUBBLE_LIMIT } from './bay'
import { parts } from './catalog'
import { device } from './chaos'
import { heading, type XYZW, quat, v, vec, zero } from './kit'
import type { Piece, Spec, Tie } from './types'

const format='fortunes-mod/blueprint/1'
const capacity=120
const maxLinks=400
const maxDimension=60

type Component={spec:Spec;at:XYZ;rotation:XYZW;fixed:boolean;powered:boolean}
export type Blueprint={format:typeof format;name:string;components:Component[];links:Tie[];size:XYZ}
const one=new Vector3(1,1,1)
function bounds(components:Component[]){
  const box=new Box3(),part=new Box3(),mat=new Matrix4()
  for(const {at,rotation,spec} of components){
    let pivot=zero
    if(spec.item==='forklift')pivot=new Vector3(0,.5,-.74)
    mat.compose(vec(at),new Quaternion(...rotation),one)
    box.union(part.setFromCenterAndSize(pivot,vec(spec.size)).applyMatrix4(mat))
  }
  return box
}

function transform(tie:Tie,remap:(id:number)=>number,index:number,q:Quaternion,offset:Vector3){
  const t={...tie,id:index,a:remap(tie.a),b:remap(tie.b)}
  if(!t.a||!t.b){
    const first=!t.a
    const origin=first?'anchorA':'anchorB'
    t[origin]=vec(t[origin]).applyQuaternion(q).add(offset).toArray()
    const rel=new Quaternion(...t.rotation)
    t.rotation=(first?rel.multiply(q.clone().invert()):rel.premultiply(q)).normalize().toArray()
    if(t.axes){
      const i=first?0:1
      t.axes=[...t.axes]
      t.axes[i]=vec(t.axes[i]).applyQuaternion(q).toArray()
    }
  }
  return t
}

export function blueprint(bay:Bay,root:Piece,yaw=0):Blueprint {
  if(bay.pieces.get(root.spec.id)!==root||!root.body.isValid())throw new Error('Aim at a part to save a design.')
  const members=bay.assembly(root.spec.id,true,true)
  if(members.length>capacity)throw new Error(`Choose a machine with up to ${capacity} parts.`)
  const indices=new Map(members.map((p,i)=>[p.spec.id,i+1]))
  const remap=(id:number)=>indices.get(id)??0
  const q=heading(-yaw)
  const components=members.map((p,i)=>{
    const spec={...p.spec,id:i+1,born:0}
    delete spec.group
    delete spec.cue
    delete spec.wounds
    if(spec.human)spec.human={...spec.human,actor:indices.get(spec.human.actor)??spec.id}
    const at=v(p.body.translation()).applyQuaternion(q).toArray()
    const rotation=quat(p.body.rotation()).premultiply(q).normalize().toArray()
    const powered=device(spec.item)||p.controlled?false:p.powered
    return {at,rotation,spec,powered,fixed:p.body.isFixed()}
  })
  const box=bounds(components)
  const offset=box.getCenter(new Vector3()).negate()
  const size=box.getSize(new Vector3()).toArray()
  if(Math.max(...size)>maxDimension)throw new Error(`Designs must fit inside a ${maxDimension} metre cube.`)
  for(const c of components)c.at=vec(c.at).add(offset).toArray()
  const links:Tie[]=[]
  for(const {spec} of bay.ties.values()){
    if(!indices.has(spec.a)&&!indices.has(spec.b))continue
    links.push(transform(spec,remap,members.length+links.length+1,q,offset))
  }
  if(links.length>maxLinks)throw new Error('Too many links. Try a smaller section.')
  const name=parts[root.spec.human?.job??root.spec.item].label
  return {format,name,components,links,size}
}

export function validBlueprint(value:unknown):value is Blueprint {
  try{
    const b=value as Blueprint
    if(b.format!==format||typeof b.name!=='string'||!b.name.trim()||b.name.length>48)return false
    const {size,components,links}=b
    if(!row(size,3,maxDimension)||size.some(x=>x<=0)||!Array.isArray(components)||!components.length||components.length>capacity)return false
    if(!Array.isArray(links)||links.length>maxLinks)return false
    const specs=new Map<number,Spec>()
    for(const [i,{at,rotation,spec,fixed,powered}] of components.entries()){
      if(!row(at,3,maxDimension)||!row(rotation,4,1.001)||Math.abs(Math.hypot(...rotation)-1)>.0001)return false
      if(typeof fixed!=='boolean'||typeof powered!=='boolean'||spec.id!==i+1||!validBody(spec,0,components.length+1))return false
      if(spec.group!==undefined||spec.cue!==undefined||spec.wounds!==undefined||powered&&device(spec.item))return false
      specs.set(spec.id,spec)
    }
    const wires=new Set<string>()
    const children=new Set<number>(),indices=new Set([1])
    for(const [i,t] of links.entries()){
      if(t.id!==components.length+i+1||!validJoint(t,specs,wires))return false
      if(t.internal){
        if(children.has(t.b))return false
        children.add(t.b)
      }
    }
    for(const {human} of specs.values()){
      if(!human)continue
      const owner=specs.get(human.actor)?.human
      if(!owner||owner.actor!==human.actor||human.job!==owner.job)return false
    }
    for(const i of indices)for(const t of links){
      if(t.a===i&&t.b)indices.add(t.b)
      if(t.b===i&&t.a)indices.add(t.a)
    }
    if(indices.size!==components.length)return false
    const box=bounds(components)
    return box.getCenter(new Vector3()).length()<.001&&box.getSize(new Vector3()).distanceTo(vec(size))<.001
  }catch{return false}
}

export function placeBlueprint(bay:Bay,design:Blueprint,at:Vector3,rotation:Quaternion,fixed=false){
  if(!validBlueprint(design))return []
  const {components,links}=design
  const shards=components.filter(c=>c.spec.item==='shard').length
  if(components.length-shards>bay.budget||shards+bay.rubble.size>RUBBLE_LIMIT||!bay.canLink(links.length))return []
  // Valid designs number components from one. Zero always means the foundation.
  const start=bay.seq-1
  const remap=(id:number)=>id===0?0:start+id
  const copy=components.map(c=>{
    const point=vec(c.at).applyQuaternion(rotation).add(at)
    const orient=new Quaternion(...c.rotation).premultiply(rotation).normalize()
    const spec={...c.spec,id:remap(c.spec.id),born:bay.time}
    if(spec.human)spec.human={...spec.human,actor:remap(spec.human.actor)}
    const part=bay.make(spec.item,point,orient,spec.tint,fixed||c.fixed,spec)
    part.powered=c.powered
    return part
  })
  for(const t of links)bay.link(transform(t,remap,bay.seq++,rotation,at))
  return copy
}
