import { Replay, type Cue, type Take, take } from './replay'
import { Partner } from './partner'
import type { Bay } from './bay'
import type { Explorer, PilotState } from './explorer'
import type { Hand } from './hand'
import type { Effect, SceneState } from './types'

export type Snapshot = {world:SceneState; pilot:PilotState; guest?:PilotState}
export const SAVE_SCHEMA='fortunes-mod/1'
export const SAVE_MAPS=['bay','district','alpine','campo','galleria'] as const
export type FieldSave={schema:typeof SAVE_SCHEMA;map:typeof SAVE_MAPS[number];time:number;data:Snapshot}

export class Timeline {
  private history:Take[]=[]
  private cues:Cue[]=[]
  private edits:Snapshot[]=[]
  private historyTime=0
  private nextStamp=0
  private rewindTime=0
  active=false
  guest?:Partner
  private partner?:Partner
  constructor(readonly bay:Bay,readonly user:Explorer,readonly hand:Hand){
    hand.undoPoint=()=>this.edit()
  }
  get duration(){return this.history.length?this.bay.time-this.history[0].world.time:0}
  get canUndo(){return this.edits.length>0}
  snapshot():Snapshot{
    const frame:Snapshot={world:this.bay.capture(),pilot:this.user.capture()}
    if(this.guest)frame.guest=this.guest.player.capture()
    return frame
  }
  private connect(){
    this.partner??=new Partner(this)
    this.guest=this.partner
    this.guest.connect()
    return this.guest
  }
  private disconnect(){
    this.guest?.disconnect()
    this.guest=undefined
  }
  split(on:boolean){
    if(!!this.guest===on)return
    this.finish()
    if(on)this.connect().regroup()
    else this.disconnect()
    this.reset()
  }
  private restore(frame:Snapshot){
    // A hit can refer to a Rapier body that is about to disappear.
    this.hand.hover=undefined
    if(this.guest){
      this.guest.hand.cancel()
      this.guest.hand.hover=undefined
    }
    // Release seats before restoring either pilot. Rewind can swap drivers.
    this.guest?.player.fleet.leave()
    this.bay.restore(frame.world)
    this.user.restore(frame.pilot)
    if(this.guest){
      if(frame.guest)this.guest.player.restore(frame.guest)
      else{
        this.guest.player.tumble=0
        this.guest.regroup()
      }
    }
  }
  save(map:FieldSave['map']='bay'):FieldSave{return {schema:SAVE_SCHEMA,map,time:Date.now(),data:this.snapshot()}}
  cue(event:Effect){
    if(!this.active&&this.cues.length<96)this.cues.push({time:this.bay.time,event})
  }
  review(){
    const latest=take(this,this.cues.slice())
    const frames=this.history.slice()
    const previous=frames.at(-1)
    if(previous&&previous.world.time>=latest.world.time){
      latest.effects=previous.effects.concat(latest.effects)
      frames.pop()
    }
    return new Replay([...frames,latest])
  }
  project(frame:Snapshot){
    if(frame.guest&&!this.guest)this.connect()
    if(!frame.guest&&this.guest)this.disconnect()
    this.restore(frame)
  }
  record() {
    if(this.bay.time+.00001<this.nextStamp)return
    this.history.push(take(this,this.cues))
    this.cues=[]
    this.nextStamp=this.bay.time+4/60
    if(this.history.length>270)this.history.shift()
  }
  edit(){
    if(this.active)return
    const latest=this.edits.at(-1)
    if(latest&&this.bay.time-latest.world.time<.016&&latest.world.seq===this.bay.seq)return
    this.edits.push(this.snapshot())
    if(this.edits.length>30)this.edits.shift()
  }
  undo() {
    const frame=this.edits.pop()
    if(!frame)return false
    this.hand.cancel()
    this.restore(frame)
    this.cut()
    return true
  }
  private cut() {
    this.cues=this.history.find(f=>f.world.time===this.bay.time)?.effects.slice()??[]
    this.history=this.history.filter(f=>f.world.time<this.bay.time)
    this.edits=this.edits.filter(f=>f.world.time<this.bay.time)
    this.nextStamp=0
    this.record()
  }
  reset(frame?:Snapshot){
    this.hand.cancel()
    this.active=false
    this.cues=[]
    this.edits.length=this.history.length=this.nextStamp=0
    if(frame)this.restore(frame)
    this.record()
  }
  // A test or a custom course borrows the scene without taking the sandbox's
  // tool, vehicle state, guest, undo stack or remaining rewind time.
  suspend(){
    this.finish()
    const frame=this.snapshot()
    const {active,flavor,tintIndex,lastItem,lastTint,lastDesign}=this.hand
    const {fleet}=this.user
    const rides=Array.from(fleet.rides)
    this.disconnect()
    const {history,edits,nextStamp,cues}=this
    this.cues=[]
    this.history=[]
    this.edits=[]
    this.nextStamp=0
    return ()=>{
      if(frame.guest)this.connect()
      this.reset(frame)
      Object.assign(this.hand,{active,flavor,tintIndex,lastItem,lastTint,lastDesign,hover:undefined})
      for(const [id,ride] of rides){
        const p=this.bay.pieces.get(id)
        if(p&&!ride.machine)fleet.rides.set(id,{...ride,p})
      }
      this.cues=cues
      this.history=history
      this.edits=edits
      this.nextStamp=nextStamp
    }
  }
  begin(){
    if(this.history.length<2)return false
    this.hand.cancel()
    this.guest?.hand.cancel()
    this.active=true
    this.historyTime=this.bay.time
    this.rewindTime=0
    return true
  }
  seek(seconds:number) {
    if(!this.active)return
    this.rewindTime+=seconds
    const goal=this.historyTime-this.rewindTime
    let frame:Snapshot|undefined
    while(this.history.length>1&&this.history[this.history.length-1].world.time>goal){
      this.history.pop()
      frame=this.history[this.history.length-1]
    }
    if(frame)this.restore(frame)
  }
  finish(){
    if(!this.active)return
    this.cut()
    this.active=false
  }
}
