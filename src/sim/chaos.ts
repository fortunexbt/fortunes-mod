import type { RigidBody } from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three'
import type { Bay } from './bay'
import type { Item } from './catalog'
import { clamp, down, STEP, up, v, vec, randomStream } from './kit'
import type { Piece } from './types'
import type { Eruption } from '../vfx'
import type { Explorer } from './explorer'
import type { XYZ } from '../world-contract'

type Kind=Eruption['kind']
export type Wave=Eruption & {group?:number;strength:number;echo:number}
export type Bolt={at:XYZ;velocity:XYZ;born:number;flavor:number;id:number}
export type Waves={events:Wave[];bolts:Bolt[]}
export type Device='puck'|'flux'|'shock'|'scatter'|'nova'
export const devices:Record<Device,[Kind,number,number,number,number,number]>={
  // Visual kind, game radius, time on screen, color, strength and delay in game seconds.
  puck:['burst',5.2,2.1,0xff963a,1.08,1.8],
  flux:['implosion',15.8,4.2,0xa176ff,1.4,2],
  shock:['burst',22,5.4,0xff8125,1.72,3.8],
  scatter:['burst',11.4,4.7,0xff4922,1.35,3.55],
  nova:['nova',215,23.5,0xff5718,3.35,6.6],
}
export function device(id:Item):id is Device {return Object.hasOwn(devices,id)}
export const emitters=[
  {name:'Arc driver',description:'Continuous bursts of blue sparks kick smaller props around.',color:0x7adfef,cooldown:.116,group:1,velocity:111},
  {name:'Confetti cannon',description:'An expanding fan of hot brass light. Good for a wall of windows.',color:0xffc35d,cooldown:.47,group:9,velocity:90},
  {name:'Gravity caster',description:'A knot in space that drags nearby objects together.',color:0xbb8cff,cooldown:.83,group:1,velocity:56},
  {name:'Meteor press',description:'Lobs a red sun that releases a pressure wave on contact.',color:0xff6038,cooldown:.69,group:1,velocity:64},
] as const

export const waveLife=(e:Eruption)=>e.kind==='nova'?3.2:e.kind==='implosion'?1.1:.46
const seed=randomStream(98971)
const delta=new Vector3()
const path=new Vector3()

export class Chaos{
  events:Wave[]=[]
  bolts:Bolt[]=[]
  readonly listener=new Vector3()
  pilot?:RigidBody
  readonly guests=new Map<Explorer,number>()
  jolt:(strength:Vector3)=>void=()=>{}
  constructor(readonly bay:Bay){}
  capture():Waves {
    return {events:this.events.slice(),bolts:this.bolts.slice()}
  }
  restore(s?:Waves){
    this.events=s?.events?.slice()??[]
    this.bolts=s?.bolts?.slice()??[]
  }
  cue(p:Piece,chain=false){
    const id=p.spec.item
    if(!device(id))return
    const delay=chain?(id==='nova'?1.47:.18+seed()*.24):devices[id][5]
    const when=p.spec.cue
    if(chain&&when!==undefined&&when<=this.bay.time+delay)return
    p.spec={...p.spec,cue:(!chain&&when!==undefined)?undefined:this.bay.time+delay}
    p.powered=p.spec.cue!==undefined
    this.bay.effect('beep',v(p.body.translation()),p.powered?1:.45,up,p)
    if(p.body.isDynamic())p.body.wakeUp()
  }
  private newWave(pos:Vector3,kind:Kind,radius:number,duration:number,color:number,strength:number,delay=0,group?:number){
    if(this.events.length>=60){
      const quiet=this.events.findIndex(e=>e.radius<=12)
      this.events.splice(Math.max(0,quiet),1)
    }
    const start=this.bay.time+delay
    const echo=start+clamp(pos.distanceTo(this.listener)*.0053,0,1.65)
    const event:Wave={id:this.bay.seq++,point:pos.toArray(),kind,radius,start,duration,strength,color,echo,group}
    this.events.push(event)
    return event
  }
  trigger(p:Piece,delay=STEP) {
    const id=p.spec.item
    if(!device(id)||!p.body.isValid())return
    const [kind,size,life,color,strength]=devices[id]
    const point=v(p.body.translation())
    this.bay.remove(p)
    const core=this.newWave(point,kind,size,life,color,strength,delay)
    if(id==='scatter'){
      const rand=randomStream(core.id)
      for(let i=0;i<9;i++){
        const a=i/9*Math.PI*2+rand()*.41
        const reach=7.6+rand()*12
        const spot=point.clone().add(new Vector3(Math.sin(a)*reach,8,Math.cos(a)*reach))
        const land=this.bay.cast(spot,down,21)
        spot.y=(land?.point.y??point.y)+.41
        this.newWave(spot,'burst',5.7+rand()*4,2.8,color,1.2,delay+.43+i*.132,core.id)
      }
    }
  }
  cast(flavor:number,pos:Vector3,dir:Vector3){
    const {group,velocity,color}=emitters[flavor]
    const origin=pos.clone().addScaledVector(dir,.52)
    this.bay.effect('cast',origin,.96,dir,undefined,'steel',color)
    for(let i=0;i<group;i++){
      const d=dir.clone()
      if(group>1&&i>0)d.addScaledVector(new Vector3().randomDirection(),.067+seed()*.1).normalize()
      this.bolts.push({at:origin.toArray(),velocity:d.multiplyScalar(velocity*(1-.056*seed())).toArray(),
        born:this.bay.time,flavor,id:this.bay.seq++})
    }
    return origin
  }
  private travel(shot:Bolt):Bolt|undefined{
    const b=this.bay
    const src=vec(shot.at),vel=vec(shot.velocity)
    const big=shot.flavor===3,well=shot.flavor===2,arc=shot.flavor===0
    if(big)vel.y+=b.world.gravity.y*STEP
    const dir=path.copy(vel).normalize()
    const hit=b.cast(src,dir,vel.length()*STEP+.021,this.pilot)
    const gone=b.time-shot.born>2.91||src.lengthSq()>545*545
    if(!hit&&!gone)return {...shot,at:src.addScaledVector(vel,STEP).toArray(),velocity:vel.toArray()}
    const point=hit?.point??src,part=hit?.piece,n=hit?.normal??up
    if(big||well){
      this.newWave(point.clone().addScaledVector(n,.084),big?'burst':'implosion',big?8.2:10.8,big?2.45:2.81,emitters[shot.flavor].color,big?1.27:1.04)
    }else if(hit){
      const power=arc?.88:.51
      b.effect('spark',point,power,n,part)
      b.mark(part?.spec.material==='glass'?'glass':part?.spec.material==='steel'?'dent':'chip',point,n,arc?.36:.24,arc?.36:.24,undefined,part)
      if(part){
        if(device(part.spec.item))this.cue(part,true)
        else b.damage(part,(arc?434:270),point,dir)
        if(part.spec.human)b.actors.hit(part,point,dir,arc?.73:.54)
        if(part.body.isDynamic())part.body.applyImpulseAtPoint(dir.clone().multiplyScalar(clamp(part.spec.mass,1,25)*power*9.1),point,true)
      }else b.strike(point,power*.48,power*.52)
    }
  }
  private stamp(e:Wave,point:Vector3){
    const b=this.bay
    const huge=e.kind==='nova'
    const strength=e.strength
    b.strike(point,strength,Math.min(32,Math.max(1.81,e.radius*.68)))
    const floor=b.cast(point.clone().addScaledVector(up,1.31),down,Math.min(26,e.radius+3.16),undefined,
      c=>!!c.parent()?.isFixed())
    const size=clamp(e.radius*(huge?.24:1.03),2,59)
    if(floor)b.mark('scorch',floor.point,floor.normal,size,size,undefined,floor.piece)
    if(e.kind==='implosion')b.effect('pull',point,strength,up)
    else b.effect('spark',point,Math.min(2,strength),up)
  }
  private wave(e:Wave){
    const b=this.bay
    const t=b.time-e.start
    if(t<-.00001)return
    const point=vec(e.point)
    const huge=e.kind==='nova',pull=e.kind==='implosion'
    if(t<STEP-.00001)this.stamp(e,point)
    if(b.time+.00001>=e.echo&&b.time-e.echo<STEP-.00001){
      b.effect(huge?'cataclysm':'detonate',point,huge?3:e.strength,up)
    }
    const span=waveLife(e)
    if(t>span+STEP)return
    const r=e.radius*Math.max(0,t/span)
    const old=e.radius*(t-STEP)/span
    if(huge){
      // A golden-angle spiral keeps the damage front moving across the terrain
      // without re-tessellating an entire circle of colliders in one tick.
      const count=(d:number)=>Math.floor(112*clamp(d/e.radius,0,1)**2)
      for(let i=count(old)+1;i<=count(r);i++){
        const a=i*2.39996323+e.id
        const reach=e.radius*Math.sqrt(i/112)
        const x=point.x+Math.sin(a)*reach,z=point.z+Math.cos(a)*reach
        const floor=b.cast(new Vector3(x,155,z),down,175,undefined,c=>!!c.parent()?.isFixed())
        if(floor)b.strike(floor.point,clamp(2.48-reach*.0093,.27,2),19)
      }
    }
    const push=(ear:Vector3,jolt:(strength:Vector3)=>void,seat:number)=>{
      const distance=ear.distanceTo(point)
      if(distance>r||distance<=old||distance>e.radius)return
      const power=e.strength*(.38+.62*(1-distance/e.radius))
      if(huge||e.radius>11)b.effect('aftershock',ear,clamp(power,.25,1.6),up,undefined,undefined,undefined,seat)
      const direction=delta.copy(ear).sub(point).normalize()
      direction.y=Math.max(.31,direction.y)
      jolt(direction.multiplyScalar(power*(huge?14:7.8)*(pull?-1:1)))
    }
    push(this.listener,this.jolt,0)
    for(const [guest,seat] of this.guests)push(guest.eye,guest.jolt,seat)
    for(const p of b.pieces.values()){
      if(p.spec.item==='shard')continue
      const {body,spec}=p
      const center=body.translation()
      const d=delta.copy(center).sub(point)
      const dist=d.length()
      const depth=Math.max(0,dist-Math.min(1.9,Math.max(...spec.size)*.47))
      if(depth>e.radius||depth>r||(!pull&&depth<=old))continue
      const attenuation=clamp(1-depth/e.radius,0,1)
      const strength=e.strength*attenuation**(huge?.78:1.05)
      if(!strength)continue
      d.normalize()
      if(pull){
        if(depth>old&&device(spec.item))this.cue(p,true)
        if(body.isFixed()){
          if(depth>old&&spec.item==='structure')b.damage(p,823*strength,v(center),d)
          continue
        }
        if(spec.human)b.actors.stumble(p)
        const force=desired.copy(d).multiplyScalar(-3.3*strength).addScaledVector(up,.33).addScaledVector(body.linvel(),-.065)
        body.applyImpulse(force.multiplyScalar(spec.mass),true)
        continue
      }
      if(device(spec.item)){this.cue(p,true);continue}
      const q=d.clone().addScaledVector(up,.23+.35*attenuation).normalize()
      const where=v(center).addScaledVector(d,-Math.min(dist,.38*Math.max(...spec.size)))
      if(spec.human)b.actors.hit(p,where,q,strength*1.52)
      else b.damage(p,(huge?1930:1260)*strength,where,q)
      if(body.isDynamic()){
        const push=clamp((huge?27:23)*strength*(74/spec.mass)**.165,0,78)
        body.applyImpulseAtPoint(q.multiplyScalar(push*spec.mass),v(center).lerp(where,.17),true)
      }
    }
  }
  step(){
    const b=this.bay
    for(const p of b.pieces.values()){
      if(p.spec.cue===undefined)continue
      const wait=p.spec.cue-b.time
      if(wait<.00001)this.trigger(p,0)
      else if(Math.floor(wait*2)!==Math.floor((wait+STEP)*2))b.effect('beep',v(p.body.translation()),wait<1?1.3:.52,up,p)
    }
    if(this.bolts.length)this.bolts=this.bolts.map(shot=>this.travel(shot)).filter((s):s is Bolt=>!!s)
    if(!this.events.length)return
    this.events=this.events.filter(e=>b.time<e.start+e.duration)
    for(const event of this.events)this.wave(event)
  }
}
const desired=new Vector3()
