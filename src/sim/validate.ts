import { gestures } from './gestures'
import { Vector3 } from 'three'
import { parts, type Matter } from './catalog'
import { canWire, settingsCount } from './circuit'
import { device } from './chaos'
import { anatomy, paired, people, pivots } from './people'
import type { Join, Spec, Tie } from './types'

const materials=new Set<Matter>(['glass','steel','concrete','brick','wood','foam','rubber','cloth','plastic'])
const joints=new Set<Join>(['weld','cable','elastic','axle','socket','wire'])
export const within=(n:unknown,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max
export const integer=(n:unknown,min:number,max:number)=>Number.isSafeInteger(n)&&within(n,min,max)
export const color=(n:unknown)=>integer(n,0,0xffffff)
export const list=(a:unknown,max:number)=>Array.isArray(a)&&a.length<=max

export function row(a:unknown,len=3,max=4096):a is number[]{
  if(!Array.isArray(a)||a.length!==len)return false
  for(const n of a)if(!within(n,-max,max))return false
  return true
}
export function unit(a:unknown,len=3){
  return row(a,len,1.01)&&Math.abs(Math.hypot(...a)-1)<.001
}

function shard({triangles:t,size}:Spec){
  if(!t||!Array.isArray(t)||t.length<36||t.length>8000||t.length%9!==0)return false
  for(let i=0;i<t.length;i++)if(!within(t[i],-size[i%3]/2,size[i%3]/2))return false
  // At least one face and an off-plane vertex must enclose a volume.
  const origin=new Vector3().fromArray(t),a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(let i=9;i<t.length;i+=9){
    a.fromArray(t,i).sub(origin)
    b.fromArray(t,i+3).sub(origin)
    c.fromArray(t,i+6).sub(origin)
    if(Math.abs(a.dot(b.cross(c)))>1e-12)return true
  }
  return false
}

export function validBody(p:Spec,time:number,seq:number){
  if(typeof p.item!=='string'||!Object.hasOwn(parts,p.item)||!materials.has(p.material))return false
  if(parts[p.item].category==='Assemblies'||p.item==='signalBox'||p.item==='bayDoor'||p.item==='auditor'||p.item==='foreman'||p.item==='pip')return false
  if(!row(p.size)||!p.size.every(n=>within(n,.00001,210))||!within(p.mass,.001,5000))return false
  if(!within(p.born,0,time)||p.strength!==undefined&&!within(p.strength,.001,100000))return false
  if(p.tint!==undefined&&!color(p.tint))return false
  if(p.panels!==undefined&&(p.item!=='wagon'||!integer(p.panels,0,0xffff)))return false
  for(const text of [p.group,p.name])if(text!==undefined&&(typeof text!=='string'||text.length>256))return false
  if(p.dial!==undefined&&!integer(p.dial,0,settingsCount(p.item)-1))return false
  if(p.cue!==undefined&&(!device(p.item)||!within(p.cue,0,time+60)))return false
  if(p.item==='shard'?!shard(p):p.triangles!==undefined)return false
  if(p.dents!==undefined){
    if(!list(p.dents,32))return false
    for(const d of p.dents)if(!row(d.at)||!unit(d.direction)||!within(d.radius,.001,10)||!within(d.depth,.001,2))return false
  }
  const h=p.human
  if(!h){
    if(h!==undefined||p.wounds!==undefined||['auditHead','workerHead','limb'].includes(p.item))return false
    // The catalog defines the collider dimensions. Only structures and
    // fragments have a custom size in a snapshot.
    return p.item==='structure'||p.item==='shard'||p.size.every((n,i)=>n===parts[p.item].size[i])
  }
  if(typeof h.bone!=='string'||!Object.hasOwn(anatomy,h.bone)||!people.includes(h.job))return false
  if(!p.size.every((n,i)=>n===anatomy[h.bone].size[i]))return false
  const item=h.bone==='head'?(h.job==='auditor'?'auditHead':'workerHead'):'limb'
  if(p.item!==item||!integer(h.actor,1,seq-1)||h.side!==1&&!(paired(h.bone)&&h.side===-1))return false
  if(h.expression!==undefined&&(h.bone!=='head'||!within(h.expression,0,1)))return false
  if(h.gesture!==undefined&&(h.bone!=='hips'||h.actor!==p.id||!gestures.includes(h.gesture)))return false
  if(p.wounds!==undefined){
    if(!list(p.wounds,16))return false
    for(const w of p.wounds)if(!row(w.at,3,2)||!unit(w.axis)||!within(w.radius,.001,1)||!within(w.time,0,time))return false
  }
  return true
}

export function validJoint(t:Tie,bodies:Map<number,Spec>,wires:Set<string>){
  if(!joints.has(t.type)||t.a===t.b||t.a!==0&&!bodies.has(t.a)||t.b!==0&&!bodies.has(t.b))return false
  if(!row(t.anchorA)||!row(t.anchorB)||!unit(t.rotation,4)||!within(t.length,.001,4096))return false
  if(t.type==='axle'||t.axes!==undefined){
    if(!Array.isArray(t.axes)||t.axes.length!==2||!unit(t.axes[0])||!unit(t.axes[1]))return false
  }
  if(t.internal!==undefined&&typeof t.internal!=='boolean')return false
  if(t.type==='wire'){
    const key=t.a+'>'+t.b
    if(t.internal||wires.has(key)||!canWire(bodies.get(t.a)?.item,bodies.get(t.b)?.item))return false
    wires.add(key)
    return true
  }
  if(!t.internal)return true
  if(bodies.get(t.a)?.item==='torso'){
    const child=bodies.get(t.b)
    return !!child&&t.type==='socket'&&['head','arm','leg'].includes(child.item)
  }
  const parent=bodies.get(t.a)?.human,child=bodies.get(t.b)?.human
  if(!parent||!child||parent.job!==child.job)return false
  // A copied, detached chain of limbs may have no hips. In that case the
  // copy operation assigns each part its own ID as owner.
  if(parent.actor!==child.actor&&(parent.actor!==t.a||child.actor!==t.b))return false
  const pivot=pivots[child.bone]
  return pivot?.from===parent.bone&&t.type===(pivot.hinge?'axle':'socket')&&(!paired(parent.bone)||parent.side===child.side)
}
