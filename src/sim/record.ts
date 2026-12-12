import { Replay, type Cue, type Take, take } from './replay'
import { Partner } from './partner'
import type { Bay } from './bay'
import type { Explorer, PilotState } from './explorer'
import type { Hand } from './hand'
import type { Effect, SceneState } from './types'

export type Snapshot = {world:SceneState; pilot:PilotState; guest?:PilotState; crew?:(PilotState|null)[]}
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
  // Seat 0 is the user. Seat 1 is the couch or first online partner.
  readonly seats:(Partner|undefined)[]=[]
  readonly onRestore:(()=>void)[]=[]
  private readonly pool:Partner[]=[]
  constructor(readonly bay:Bay,readonly user:Explorer,readonly hand:Hand){
    hand.undoPoint=()=>this.edit()
  }
  get guest(){return this.seats[1]}
  get others(){return this.seats.filter((p):p is Partner=>!!p)}
  get duration(){return this.history.length?this.bay.time-this.history[0].world.time:0}
  get canUndo(){return this.edits.length>0}
  snapshot(save=false):Snapshot{
    const frame:Snapshot={world:this.bay.capture(),pilot:this.user.capture()}
    const kept=(i:number)=>{
      const p=this.seats[i]
      return p&&!(save&&p.online)?p.player.capture():null
    }
    const guest=kept(1)
    if(guest)frame.guest=guest
    const crew=[kept(2),kept(3)]
    if(crew.some(Boolean))frame.crew=crew
    return frame
  }
  private connect(i:number){
    this.pool[i]??=new Partner(this,i)
    const p=this.pool[i]
    this.seats[i]=p
    p.connect()
    return p
  }
  private disconnect(i:number){
    this.seats[i]?.disconnect()
    this.seats[i]=undefined
  }
  seat(i:number,on:boolean,online=false){
    const p=this.seats[i]
    if(!on){
      this.disconnect(i)
      return
    }
    if(p){
      p.online=online
      return p
    }
    const added=this.connect(i)
    added.online=online
    added.regroup()
    return added
  }
  split(on:boolean){
    if(!!this.guest===on)return
    this.finish()
    this.seat(1,on)
    this.reset()
  }
  private pilot(frame:Snapshot,i:number){
    return i===1?frame.guest:frame.crew?.[i-2]??undefined
  }
  private restore(frame:Snapshot){
    const others=this.others
    // A hit can refer to a Rapier body that is about to disappear.
    this.hand.hover=undefined
    for(const p of others){
      p.hand.cancel()
      p.hand.hover=undefined
    }
    // Release seats before restoring any pilot. Rewind can swap drivers.
    for(const p of others)p.player.fleet.leave()
    this.bay.restore(frame.world)
    this.user.restore(frame.pilot)
    for(const p of others){
      const pilot=this.pilot(frame,p.seat)
      if(pilot)p.player.restore(pilot)
      else{
        p.player.tumble=0
        p.regroup()
      }
    }
    for(const f of this.onRestore)f()
  }
  save(map:FieldSave['map']='bay'):FieldSave{return {schema:SAVE_SCHEMA,map,time:Date.now(),data:this.snapshot(true)}}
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
    for(let i=1;i<4;i++){
      const want=!!this.pilot(frame,i)
      if(want&&!this.seats[i])this.connect(i)
      if(!want&&this.seats[i])this.disconnect(i)
    }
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
  // tool, vehicle state, partners, undo stack or remaining rewind time.
  suspend(){
    this.finish()
    const frame=this.snapshot()
    const {active,flavor,tintIndex,lastItem,lastTint,lastDesign}=this.hand
    const {fleet}=this.user
    const rides=Array.from(fleet.rides)
    const seated=this.others.map(p=>[p.seat,p.online] as const)
    for(const [i] of seated)this.disconnect(i)
    const {history,edits,nextStamp,cues}=this
    this.cues=[]
    this.history=[]
    this.edits=[]
    this.nextStamp=0
    return ()=>{
      for(const [i,online] of seated)this.connect(i).online=online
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
    for(const p of this.others)p.hand.cancel()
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
