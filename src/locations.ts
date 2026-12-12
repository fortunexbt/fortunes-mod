import { populate } from './population'
import { Group, Vector3 } from 'three'
import { CameraRig, type Viewpoint } from './render/camera'
import { Avatar } from './render/avatar'
import { SolidView } from './render/solidView'
import { Fields } from './render/fields'
import { Motion } from './render/motion'
import type { Optics } from './render/optics'
import { Bay } from './sim/bay'
import { Explorer } from './sim/explorer'
import { Hand } from './sim/hand'
import { CourseSession } from './sim/courseSession'
import { Trials } from './sim/trials'
import { siteName, type Site } from './sim/routes'
import { Timeline, type Snapshot } from './sim/record'
import { neutral, type Controls } from './sim/types'
import { STEP, vec, up } from './sim/kit'
import type { Soundscape } from './audio'
import type { Outdoor } from './world-contract'

export const maps={bay:'Tumble Bay',district:'Novy Dvor',alpine:'Val Brina',campo:'Campo Volo',galleria:'Galleria Aurora'} as const
export type MapId=keyof typeof maps
type Territory=Outdoor & {
  chart():HTMLCanvasElement
  weather(rain:number,flash:number):void
  wake(p:Vector3,strength:number):void
  aboard?():Vector3
  step?(time:number):void
}

export type SecondView=Viewpoint & {avatar:Avatar;rig:CameraRig;thirdPerson:boolean}
export class Location {
  readonly root=new Group()
  readonly bay=new Bay()
  readonly controls:Controls=neutral()
  readonly terrain:Territory
  readonly areas:Outdoor[]
  readonly player:Explorer
  readonly hand:Hand
  readonly timeline:Timeline
  readonly trials:Trials
  readonly courses:CourseSession
  readonly initial:Snapshot
  readonly solid:SolidView
  readonly avatar=new Avatar()
  private partner?:SecondView
  readonly motion:Motion
  readonly fields:Fields
  readonly sites:Site[]
  private chartURL=''
  private readonly origin=new Vector3()
  started=false

  constructor(readonly id:MapId,readonly optics:Optics,audio:Soundscape,stage=false) {
    const b=this.bay
    const {parts,terrain,points}=populate(b,id)
    this.terrain=terrain
    this.areas=parts
    this.sites=points
    this.root.add(...parts.map(p=>p.root))
    b.surroundings.push(...parts)
    b.loads.prepare(b.pieces)
    const player=new Explorer(b,points[0].pos)
    this.player=player
    const hand=new Hand(b,player)
    this.hand=hand
    const timeline=new Timeline(b,player,hand)
    this.timeline=timeline
    b.onStep=()=>{
      player.view(1)
      player.step(this.controls)
      hand.step()
      timeline.guest?.step()
    }
    player.teleport(vec(points[0].pos),points[0].yaw,id==='bay'?-.073:points[0].pitch)
    for(let i=0;i<(stage?1:38);i++)b.step()
    player.view(1)
    this.initial=timeline.snapshot()
    timeline.record()
    this.trials=new Trials(b,player,hand,timeline,this.initial)
    this.solid=new SolidView(b,player.fleet)
    this.courses=new CourseSession(timeline)
    this.fields=new Fields(optics,hand,this.trials,false,this.courses)
    this.motion=new Motion(optics,b,player,id!=='alpine')
    this.root.add(this.solid.root,this.fields.root,this.motion.root,this.avatar.root)
    b.emit=e=>{
      if(!this.trials.current&&!this.courses.active)timeline.cue(e)
      this.motion.event(e)
      audio.event(e)
    }
    optics.scene.add(this.root)
    this.active=false
  }

  get name(){return maps[this.id]}
  get second(){
    const guest=this.timeline.guest
    if(!guest)return undefined
    if(!this.partner){
      const {player,hand}=guest
      const fields=new Fields(this.optics,hand,this.trials,true)
      const avatar=new Avatar()
      this.root.add(fields.root,avatar.root)
      const rig=new CameraRig(this.optics)
      this.partner={player,hand,fields,avatar,rig,bay:this.bay,thirdPerson:false}
    }
    return this.partner
  }
  hideSecond(){
    if(!this.partner)return
    this.partner.fields.visible=false
    this.partner.avatar.root.visible=false
  }
  set active(on:boolean){
    this.root.visible=on
    this.fields.visible=on
    if(!on){
      this.hideSecond()
      this.solid.feeds.clear()
    }
    if(on)this.optics.bay=this.bay
  }
  get chart(){
    if(!this.chartURL)this.chartURL=this.terrain.chart().toDataURL('image/webp',.94)
    return this.chartURL
  }
  stopInput(){
    Object.assign(this.controls,neutral())
    const {hand,player}=this
    hand.firing=false
    hand.charge=-1
    hand.release()
    player.grapple=undefined
    this.timeline.finish()
    this.timeline.guest?.stop()
  }
  tick(){
    this.bay.step()
    this.trials.step()
    if(this.courses.active)this.courses.step()
    else if(!this.trials.current)this.timeline.record()
  }
  reset(frame=this.initial){
    this.stopInput()
    this.timeline.reset(frame)
    this.motion.clear()
  }
  pointAt(i:number){
    const site=this.sites[i]
    if(this.terrain.aboard&&i===7)return this.terrain.aboard().addScaledVector(up,.96)
    return vec(site.pos)
  }
  move(index:number){
    this.stopInput()
    this.hand.cancel()
    this.timeline.edit()
    const {yaw,pitch}=this.sites[index]
    this.player.teleport(this.pointAt(index),yaw,pitch)
    this.timeline.guest?.regroup()
    this.motion.clear()
  }
  get area(){
    const {position:p}=this.player
    if(this.id==='bay'){
      if(this.terrain.aboard&&this.terrain.aboard().distanceTo(p)<20)return 'Cloud nine'
      return siteName(p.x,p.y,p.z)
    }
    if(this.id==='district'&&p.y<-.4&&p.z>35)return 'Underground parking'
    let label=this.name as string,near=42
    for(const s of this.sites){
      const d=this.origin.fromArray(s.pos).distanceTo(p)
      if(d<near){label=s.name;near=d}
    }
    return label
  }
  draw(alpha:number,seconds:number,elapsed:number,tools:boolean){
    const {optics:o,terrain}=this
    terrain.weather(o.rain,o.strobe)
    for(const area of this.areas)area.update(seconds,elapsed,o.camera.position,o.night)
    this.solid.update(o.camera,alpha)
    this.motion.update(elapsed,seconds,terrain.wake)
    this.fields.update(seconds,elapsed,tools,this.avatar.root.visible?this.avatar.palm:undefined)
  }
}

export function interpolation(current:number,alpha:number){
  return Math.max(0,current-(1-alpha)*STEP)
}
