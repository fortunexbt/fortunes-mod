import { color, integer, list, row, unit, validBody, validJoint, within } from './sim/validate'
import { machineLayout } from './sim/driver'
import { type Blueprint, validBlueprint } from './sim/blueprint'
import { validFork } from './sim/forks'
import { HIT_LIMIT, HULL_LIMIT, MARK_LIMIT, RUBBLE_LIMIT, TIE_LIMIT } from './sim/bay'
import { driveable } from './sim/catalog'
import { emitters } from './sim/chaos'
import { type FieldSave, SAVE_MAPS, SAVE_SCHEMA } from './sim/record'
import type { PilotState } from './sim/explorer'
import type { MarkStyle, Spec } from './sim/types'

export type Pattern={id:string;time:number;image:string;design:Blueprint}
export type Entry={id:string;name:string;time:number;image:string;save:FieldSave}
export type Summary=Omit<Entry,'save'> & {count:number;map:FieldSave['map']}

const marks=new Set<MarkStyle>(['scuff','crack','dent','rubber','scorch','sole','scrape','glass','chip','blood','pool','trail'])

// A save contains values only. Validate every shape before passing any data
// to Rapier, so a failed import leaves the currently loaded world intact.
export function validSave(value:unknown):value is FieldSave {
  try {
    const s=value as FieldSave
    if(s.schema!==SAVE_SCHEMA||!SAVE_MAPS.includes(s.map)||!integer(s.time,0,8.64e15))return false
    const {pilot,guest,world:w}=s.data
    if(!integer(w.seq,1,Number.MAX_SAFE_INTEGER-1)||!within(w.time,0,1e9))return false
    if(!list(w.bodies,HULL_LIMIT+RUBBLE_LIMIT)||!list(w.marks,MARK_LIMIT)||!list(w.ties,TIE_LIMIT)||!list(w.hits,HIT_LIMIT))return false
    const {gravity,night,rain,cycle,gust,damage}=w.settings
    if(!within(gravity,0,2)||!within(night,0,1)||!within(rain,0,1)||typeof cycle!=='boolean'||!within(gust,0,1)||!within(damage,0,3))return false

    // Bodies, constraints and effects share a single sequence. Zero is
    // reserved for the foundation and for a pilot who is travelling on foot.
    const ids=new Set<number>()
    const claim=(id:number)=>{
      if(!integer(id,1,w.seq-1)||ids.has(id))return false
      ids.add(id)
      return true
    }
    const bodies=new Map<number,Spec>()
    let rubble=0
    for(const {spec:p,state,forks} of w.bodies){
      if(p.item==='forklift'?!validFork(forks):forks!==undefined)return false
      if(!claim(p.id)||!validBody(p,w.time,w.seq)||!row(state,17)||!unit(state.slice(3,7),4))return false
      if(!within(state[13],0,1)||!state.slice(14).every(flag=>flag===0||flag===1))return false
      if(p.item==='shard'&&++rubble>RUBBLE_LIMIT)return false
      bodies.set(p.id,p)
    }
    if(bodies.size-rubble>HULL_LIMIT)return false
    const wires=new Set<string>()
    const children=new Set<number>()
    for(const t of w.ties){
      if(!claim(t.id)||!validJoint(t,bodies,wires))return false
      if(!t.internal)continue
      if(children.has(t.b))return false
      children.add(t.b)
    }
    const validPilot=(state:PilotState)=>{
      if(!row(state.location)||!row(state.velocity)||!within(state.yaw,-1e9,1e9)||!within(state.pitch,-Math.PI,Math.PI))return false
      if(typeof state.flying!=='boolean'||typeof state.cockpit!=='boolean')return false
      if(state.tumble!==undefined){
        const human=bodies.get(state.tumble)?.human
        if(state.ride||state.flying||!human||human.bone!=='hips'||human.actor!==state.tumble)return false
      }
      if(state.ride!==0){
        const seat=bodies.get(state.ride)
        if(!seat||state.flying)return false
        if(!driveable(seat.item)&&!machineLayout(seat.id,id=>bodies.get(id)?.item,w.ties))return false
      }
      return true
    }
    if(!validPilot(pilot))return false
    if(guest!==undefined&&(!validPilot(guest)||guest.ride&&guest.ride===pilot.ride||guest.tumble&&guest.tumble===pilot.tumble))return false
    // Only online players fill the other seats, and they do not travel with a file.
    delete s.data.crew
    for(const h of w.hits){
      if(!row(h.p)||!within(h.energy,0,100)||!within(h.radius,.00001,64))return false
      if(h.time!==undefined&&!within(h.time,0,w.time))return false
    }
    for(const m of w.marks){
      if(!marks.has(m.kind)||!row(m.point)||!unit(m.normal)||!row(m.size,2,128)||m.size.some(n=>n<=0))return false
      if(!within(m.angle,-Math.PI,2*Math.PI)||!integer(m.seed,0,7)||!within(m.time,0,w.time))return false
      if(m.body!==undefined&&!bodies.has(m.body))return false
    }
    const {events,bolts}=w.waves
    if(!list(events,60)||!list(bolts,256))return false
    for(const e of events){
      if(!claim(e.id)||!['burst','implosion','nova'].includes(e.kind)||!row(e.point)||!color(e.color))return false
      if(!within(e.radius,.001,256)||!within(e.duration,.001,60)||!within(e.strength,.001,10))return false
      if(!within(e.start,0,w.time+5)||!within(e.echo,e.start,e.start+2))return false
      if(e.group!==undefined&&!integer(e.group,1,e.id-1))return false
    }
    for(const b of bolts){
      if(!claim(b.id)||!integer(b.flavor,0,emitters.length-1)||!row(b.at)||!row(b.velocity,3,256)||!within(b.born,0,w.time))return false
    }
    for(const {human} of bodies.values()){
      // Detached limbs can outlive their root body.
      if(!human||!ids.has(human.actor))continue
      const owner=bodies.get(human.actor)?.human
      if(owner?.job!==human.job||owner.actor!==human.actor)return false
    }
    return true
  }catch{return false}
}

export class LocalTable {
  private db?:Promise<IDBDatabase>
  constructor(private readonly database:string,private readonly table:string){}
  private open(){
    this.db??=new Promise<IDBDatabase>((resolve,reject)=>{
      const req=indexedDB.open(this.database,1)
      req.onupgradeneeded=()=>req.result.createObjectStore(this.table,{keyPath:'id'})
      req.onsuccess=()=>{
        const db=req.result
        db.onversionchange=()=>{db.close();this.db=undefined}
        resolve(db)
      }
      req.onerror=()=>{this.db=undefined;reject(req.error)}
    })
    return this.db
  }
  protected async request<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
    const db=await this.open()
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(this.table,mode)
      const req=run(tx.objectStore(this.table))
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=()=>reject(tx.error)
      tx.onerror=()=>reject(tx.error)
    })
  }
  delete(id:string){return this.request('readwrite',s=>s.delete(id))}
}

export class Archive extends LocalTable {
  constructor(){super('FortunesMod.Places','scenes')}
  async list():Promise<Summary[]>{
    const items:Entry[]=await this.request('readonly',s=>s.getAll())
    return items.filter(e=>validSave(e?.save)).sort((a,b)=>b.time-a.time).map(({id,name,image,time,save})=>
      ({id,name,image,time,map:save.map,count:save.data.world.bodies.filter(b=>b.spec.item!=='structure'&&b.spec.item!=='shard').length}))
  }
  async get(id:string):Promise<Entry|undefined>{
    const entry:Entry|undefined=await this.request('readonly',s=>s.get(id))
    return entry&&validSave(entry.save)?entry:undefined
  }
  async put(id:string,name:string,image:string,save:FieldSave) {
    if(!validSave(save))throw new Error('Invalid Fortune’s Mod save')
    const data:Entry={id,name,time:save.time,image,save}
    return this.request('readwrite',s=>s.put(data))
  }
}

export class Designs extends LocalTable {
  constructor(){super('FortunesMod.Workshop','designs')}
  async list():Promise<Pattern[]>{
    const entries:Pattern[]=await this.request('readonly',s=>s.getAll())
    return entries.filter(e=>validBlueprint(e?.design)).sort((a,b)=>b.time-a.time)
  }
  async put(design:Blueprint,image:string){
    if(!validBlueprint(design))throw new Error('Invalid machine design')
    const entry:Pattern={design,time:Date.now(),image,id:Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}
    await this.request('readwrite',s=>s.put(entry))
    return entry
  }
}

export function download(blob:Blob,name:string){
  const href=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=href
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(href),3100)
}
export function exportSave(save:FieldSave){
  const short=new Date(save.time).toISOString().slice(0,19).replaceAll(':','-')
  download(new Blob([JSON.stringify(save)],{type:'application/json'}),`Fortunes Mod ${short}.bay`)
}
