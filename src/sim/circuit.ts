import R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import type { Bay } from './bay'
import type { Item } from './catalog'
import { forward, up, v } from './kit'
import { isDiversion, useDiversion } from './props'
import type { Piece, Tie } from './types'

const controls=['switchbox','pressurePad','timer','photocell'] as const satisfies readonly Item[]
export type Control=typeof controls[number]
const switches=new Set<Item>(controls)
export const isControl=(item:Item):item is Control=>switches.has(item)
export const isTuner=(id:Item)=>id==='camera'||id==='television'
const actuators=new Set<Item>([
  'camera','television',
  'washer','thruster','buoy','spring','vortex','horse','deskFan','beacon',
  'angleLamp','globe','turntable','watercooler','vending','typewriter','piano'
])
const intervals=[2,4,8,.5,1]
const ranges=[8,16,32,3]
export const opticLens:[number,number,number]=[0,.065,-.199]
export const settingsCount=(item:Item)=>isTuner(item)?8:item==='timer'?intervals.length:item==='photocell'?ranges.length:item==='pressurePad'?2:0
export const canWire=(from?:Item,to?:Item)=>!!from&&!!to&&isControl(from)&&(actuators.has(to)||to==='timer'&&from!=='timer')

export function controlLabel(p:Piece){
  const n=p.spec.dial??0
  switch(p.spec.item){
    case 'camera':case 'television':return `CH ${n+1}${p.powered?'':' · Off'}`
    case 'timer':return `${intervals[n]} s`
    case 'photocell':return `${ranges[n]} m`
    case 'pressurePad':return n?'On when clear':'On when pressed'
    case 'switchbox':return p.powered?'On':'Off'
  }
}

export function controlAction(p:Piece){
  switch(p.spec.item){
    case 'camera':case 'television':return 'Channel'
    case 'timer':return 'Rate'
    case 'photocell':return 'Range'
    case 'pressurePad':return 'Invert'
    case 'switchbox':return p.powered?'Off':'On'
  }
}

export function phase(p:Piece,time:number){
  const period=intervals[p.spec.dial??0]
  return Math.max(0,time-p.spec.born)/period%1
}

export function adjust(bay:Bay,p:Piece){
  const count=settingsCount(p.spec.item)
  if(count)p.spec={...p.spec,dial:((p.spec.dial??0)+1)%count}
  else p.powered=!p.powered
  bay.effect('key',v(p.body.translation()),p.powered?1:.6,up,p)
}

const active=(body:R.RigidBody|null)=>!!body&&!body.isFixed()
const plunger=new R.Cuboid(.742,.068,.742)
function pressed(bay:Bay,p:Piece){
  const q=p.body.rotation()
  const at=v(up).applyQuaternion(q).multiplyScalar(.135).add(p.body.translation())
  return !!bay.world.intersectionWithShape(at,q,plunger,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,p.body,
    c=>active(c.parent()))
}

type Beam={start:Vector3;end:Vector3}
function scan(bay:Bay,p:Piece,beam:Beam){
  const q=p.body.rotation()
  const range=ranges[p.spec.dial??0]
  beam.start.fromArray(opticLens).applyQuaternion(q).add(p.body.translation())
  const dir=v(forward).applyQuaternion(q)
  const hit=bay.cast(beam.start,dir,range,p.body)
  beam.end.copy(hit?.point??beam.start)
  if(!hit)beam.end.addScaledVector(dir,range)
  return !!hit&&active(hit.collider.parent())
}

// Wires carry state, never force. Only switches and sensors can gate a clock.
// Evaluate the three layers in order so rewinds need no implicit edge queue.
export class Circuits{
  readonly beams=new Map<Piece,Beam>()
  readonly cameras=new Set<Piece>()
  readonly receivers=new Set<Piece>()
  private pads=new Set<Piece>()
  private clocks=new Set<Piece>()
  private inputs=new Map<Piece,Set<Piece>>()
  constructor(private bay:Bay){}
  source(channel:number){
    let signal:Piece|undefined
    for(const p of this.cameras){
      if(p.powered&&(p.spec.dial??0)===channel&&(!signal||signal.spec.id<p.spec.id))signal=p
    }
    return signal
  }
  add(p:Piece){
    switch(p.spec.item){
      case 'camera':this.cameras.add(p);break
      case 'television':this.receivers.add(p);break
      case 'photocell':this.beams.set(p,{start:v(),end:v()});break
      case 'timer':this.clocks.add(p);break
      case 'pressurePad':this.pads.add(p);break
    }
  }
  remove(p:Piece){
    this.cameras.delete(p)
    this.receivers.delete(p)
    this.beams.delete(p)
    this.clocks.delete(p)
    this.pads.delete(p)
  }
  connected(p:Piece){return this.inputs.has(p)}
  linked(a:Piece,b:Piece){return this.inputs.get(b)?.has(a)??false}
  attached(p:Piece){
    if(this.connected(p))return true
    for(const sources of this.inputs.values())if(sources.has(p))return true
    return false
  }
  wire(t:Tie){
    const a=this.bay.pieces.get(t.a),b=this.bay.pieces.get(t.b)
    if(!a||!b||!canWire(a.spec.item,b.spec.item)||t.internal)return false
    const sources=this.inputs.get(b)??new Set<Piece>()
    if(sources.has(a))return false
    sources.add(a)
    this.inputs.set(b,sources)
    return true
  }
  unwire(t:Tie){
    const a=this.bay.pieces.get(t.a),b=this.bay.pieces.get(t.b)
    if(!a||!b)return
    const sources=this.inputs.get(b)
    if(!sources?.delete(a)||sources.size)return
    this.inputs.delete(b)
    if(!b.controlled)b.powered=isTuner(b.spec.item)
  }
  cut(p:Piece){
    let count=0
    for(const [id,{spec}] of this.bay.ties){
      if(spec.type==='wire'&&(spec.a===p.spec.id||spec.b===p.spec.id)){
        this.bay.unlink(id)
        count++
      }
    }
    return count
  }
  private high(p:Piece){
    const sources=this.inputs.get(p)
    if(!sources)return true
    for(const s of sources)if(s.powered)return true
    return false
  }
  private edge(p:Piece,on:boolean){
    if(on===p.powered)return
    p.powered=on
    this.bay.effect('key',v(p.body.translation()),on?.62:.39,up,p)
  }
  update(){
    const b=this.bay
    for(const p of this.pads)this.edge(p,pressed(b,p)!==!!p.spec.dial)
    for(const [p,beam] of this.beams)this.edge(p,scan(b,p,beam))
    for(const p of this.clocks)this.edge(p,this.high(p)&&phase(p,b.time)<.35)
    for(const p of this.inputs.keys()){
      const id=p.spec.item
      if(p.controlled||id==='timer')continue
      const on=this.high(p)
      if(on===p.powered)continue
      if(id==='vending'||id==='typewriter'||id==='piano'){
        // A held contact means one can, page or chord, even after reloading.
        p.powered=on
        if(on){
          if(id==='piano')b.effect('clink',v(p.body.translation()),1.06,up,p)
          else useDiversion(b,p)
        }
      }else if(isDiversion(id))useDiversion(b,p)
      else{
        this.edge(p,on)
        if(p.body.isDynamic())p.body.wakeUp()
      }
    }
  }
}
