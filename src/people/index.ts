import { type Group, Mesh } from 'three'
import type { Bone, Person } from '../sim/people'
import { buildHead } from './head'
import { neck, palm, shoe } from './extremities'
import { clamp, paintFabric } from './mesh'
import { tailored } from './tailor'
export { preparePeople } from './mesh'

type Side=-1|1
function construct(person:Person,bone:Bone,side:Side) {
  if(bone==='head'){
    const head=buildHead(person)
    head.add(neck(person))
    return head
  }
  if(bone==='palm')return palm(person,side)
  if(bone==='shoe')return shoe(person,side)
  return tailored(person,bone,side)
}

const library=new Map<string,Group>()
export function humanPart(person:Person,bone:Bone,side:Side,tint?:number) {
  const key=person+bone+side
  let base=library.get(key)
  if(!base) {
    base=construct(person,bone,side)
    base.name=key
    library.set(key,base)
  }
  const part=base.clone()
  if(tint!==undefined)part.traverse(child=>{
    if(child instanceof Mesh && child.userData.uniform)paintFabric(child,tint)
  })
  return part
}

export function setExpression(head:Group,value:number) {
  const amount=clamp(value)
  for(const child of head.children) {
    if(child instanceof Mesh && child.morphTargetInfluences)child.morphTargetInfluences[0]=amount
  }
}
