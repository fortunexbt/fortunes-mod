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
import { neutral, type Controls, type Effect } from './sim/types'
import type { Look } from './sim/partner'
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
export interface World{readonly id:MapId;readonly bay:Bay;readonly player:Explorer;readonly hand:Hand;readonly timeline:Timeline
  readonly controls:Controls;readonly remote:boolean;ear:number;looks:Look[];onEffect?:(e:Effect)=>void;play(e:Effect):void;stopInput(all?:boolean):void}
export class Location implements World {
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
  private readonly views=new Map<number,SecondView>()
  readonly motion:Motion
  readonly fields:Fields
  readonly sites:Site[]
  private chartURL=''
  private readonly origin=new Vector3()
  started=false
  readonly remote:boolean
  // The seat whose ear plays effects addressed to one seat.
  ear=0
  looks:Look[]=[]
  onEffect?:(e:Effect)=>void

  constructor(readonly id:MapId,readonly optics:Optics,private readonly audio:Soundscape,stage=false,mirror?:(b:Bay,p:Explorer)=>Hand) {
    const b=this.bay
    this.remote=!!mirror
    b.mirror=this.remote
    const {parts,terrain,points}=populate(b,id)
    this.terrain=terrain
    this.areas=parts
    this.sites=points
    this.root.add(...parts.map(p=>p.root))
    b.surroundings.push(...parts)
    b.loads.prepare(b.pieces)
    const player=new Explorer(b,points[0].pos)
    this.player=player
    const hand=mirror?mirror(b,player):new Hand(b,player)
    this.hand=hand
    const timeline=new Timeline(b,player,hand)
    this.timeline=timeline
    b.onStep=()=>{
      player.view(1)
      player.step(this.controls)
      hand.step()
      for(const p of timeline.others)p.step()
    }
    player.teleport(vec(points[0].pos),points[0].yaw,id==='bay'?-.073:points[0].pitch)
    if(!mirror)for(let i=0;i<(stage?1:38);i++)b.step()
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
      this.play(e)
      this.onEffect?.(e)
    }
    optics.scene.add(this.root)
    this.active=false
  }

  get name(){return maps[this.id]}
  play(e:Effect){
    if(e.ear!==undefined&&e.ear!==this.ear)return
    if(!this.remote&&!this.trials.current&&!this.courses.active)this.timeline.cue(e)
    this.motion.event(e)
    this.audio.event(e)
  }
  // The couch partner's split view. Online seats share the screen with no view.
  get second(){
    const guest=this.timeline.guest
    return guest&&!guest.online?this.seatView(1):undefined
  }
  seatView(i:number){
    let view=this.views.get(i)
    if(!view){
      const p=this.timeline.seats[i]
      if(!p)throw new RangeError(`Seat ${i} is empty`)
      const {player,hand}=p
      const fields=new Fields(this.optics,hand,this.trials,true)
      const avatar=new Avatar()
      this.root.add(fields.root,avatar.root)
      view={player,hand,fields,avatar,rig:new CameraRig(this.optics),bay:this.bay,thirdPerson:false}
      this.views.set(i,view)
    }
    return view
  }
  // Hide the views of empty seats, or every view.
  hideSeats(all=true){
    for(const [i,view] of this.views){
      if(!all&&this.timeline.seats[i])continue
      view.fields.visible=false
      view.avatar.root.visible=false
    }
  }
  set active(on:boolean){
    this.root.visible=on
    this.fields.visible=on
    if(!on){
      this.hideSeats()
      this.solid.feeds.clear()
    }
    if(on)this.optics.bay=this.bay
  }
  get chart(){
    if(!this.chartURL)this.chartURL=this.terrain.chart().toDataURL('image/webp',.94)
    return this.chartURL
  }
  stopInput(all=true){
    Object.assign(this.controls,neutral())
    const {hand,player}=this
    hand.firing=false
    hand.charge=-1
    hand.release()
    player.grapple=undefined
    this.timeline.finish()
    for(const p of this.timeline.others)if(all||!p.online)p.stop()
  }
  tick(){
    if(this.remote)return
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
    for(const p of this.timeline.others)p.regroup()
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
  dispose(){
    this.optics.scene.remove(this.root)
    this.bay.dispose()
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
