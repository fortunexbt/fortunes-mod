import type { PerspectiveCamera } from 'three'
import type { MapId } from '../locations'
import type { Explorer } from '../sim/explorer'
import type { Hand } from '../sim/hand'
import type { Effect } from '../sim/types'
import type { Item } from '../sim/catalog'
import { SEA_LEVEL } from '../world-contract'
import { arcadeSound } from './arcade'
import { Bank } from './bank'
import { Ambience } from './ambience'
import { hasWater } from './ground'
import { type Cue, Foley } from './foley'
import { Mixer, type Mode } from './mixer'
import { Motion } from './motion'
import { Score } from './score'
import { unit } from './synthesis'

type Levels=[number,number,number]

class AudioRig<C extends BaseAudioContext> {
  readonly mix
  readonly foley
  readonly score
  ambience
  private motion
  private immersed=0

  constructor(readonly ctx:C,bank:Bank,levels:Levels){
    const mix=new Mixer(ctx,bank)
    mix.settings(...levels)
    this.mix=mix
    this.ambience=new Ambience(mix)
    this.motion=new Motion(mix)
    this.foley=new Foley(mix)
    this.score=new Score(mix)
  }

  event(e:Effect){
    if(e.kind==='horn'){
      if(e.item)this.foley.horn(e.item,unit(1-e.point.distanceTo(this.mix.ear)/80))
      return
    }
    this.foley.event(e)
    const coast=this.ambience.coast
    if(e.kind==='pulse'&&coast?.nearWhale(e.point))coast.answer()
  }

  update(dt:number,player:Explorer,hand:Hand,camera:PerspectiveCamera,mode:Mode,map:MapId='bay'){
    const {mix,foley,score}=this
    if(mix.map!==map){
      mix.changeMap(map)
      this.ambience=new Ambience(mix)
      this.motion=new Motion(mix)
      this.immersed=0
    }
    const wet=hasWater(map,camera.position)?unit((SEA_LEVEL+.068-camera.position.y)/.26):0
    this.immersed+=(wet-this.immersed)*(1-Math.exp(-Math.max(0,dt)*26))
    if(!mix.listen(camera,mode,this.immersed,player.cockpit))return
    this.ambience.update(player,this.immersed)
    foley.rain=map==='alpine'?0:player.bay.settings.rain*(1-mix.roof)
    foley.tool=hand.tool.id
    foley.clock=player.bay
    foley.position=player.position
    this.motion.update(player,hand)
    score.update(player,this.immersed)
  }
}

class OfflineSound extends AudioRig<OfflineAudioContext> {
  private rendering?:Promise<AudioBuffer>
  private aborted?:DOMException
  private busy=false

  private check(){
    if(this.aborted)throw this.aborted
    if(this.busy||this.ctx.state==='closed')throw new Error('Offline audio is busy or complete')
  }

  private run(){
    const resume=this.rendering?this.ctx.resume():undefined
    this.rendering??=this.ctx.startRendering()
    return {resume,rendering:this.rendering}
  }

  async advance(elapsed:number){
    this.check()
    const {ctx}=this
    // Stop on a render quantum strictly inside the clip. Suspending past
    // the final partial quantum can leave the suspension promise pending.
    const frame=Math.floor(elapsed*ctx.sampleRate/128)*128
    if(frame<=Math.round(ctx.currentTime*ctx.sampleRate)||frame>=ctx.length)return
    this.busy=true
    try{
      const pause=ctx.suspend(frame/ctx.sampleRate)
      const {resume,rendering}=this.run()
      await Promise.race([Promise.all([pause,resume]),rendering])
      if(this.aborted)throw this.aborted
    }catch(error){
      this.cancel()
      throw error
    }finally{
      this.busy=false
    }
  }

  async finish(){
    this.check()
    this.busy=true
    try{
      const {resume,rendering}=this.run()
      const [buffer]=await Promise.all([rendering,resume])
      if(this.aborted)throw this.aborted
      return buffer
    }finally{
      this.busy=false
    }
  }

  cancel(){
    this.aborted??=new DOMException('Soundtrack cancelled','AbortError')
    // Offline contexts have no close(). Drain the remaining samples without
    // scheduling more stops, even if cancellation raced the last suspend().
    if(this.rendering&&this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{})
  }
}

export class Soundscape {
  private rig?:AudioRig<AudioContext>
  private readonly bank=new Bank()
  private levels:Levels=[.76,.38,.92]

  private readonly visibility=()=>{
    const ctx=this.rig?.ctx
    if(!ctx||ctx.state==='closed')return
    if(document.hidden)void ctx.suspend().catch(()=>{})
    else this.start()
  }

  start(){
    if(typeof AudioContext==='undefined')return
    if(!this.rig){
      const ctx=new AudioContext({latencyHint:'interactive'})
      this.rig=new AudioRig(ctx,this.bank,this.levels)
      document.addEventListener('visibilitychange',this.visibility)
    }
    const {ctx}=this.rig
    // A subsequent trusted input can unlock an interrupted Safari context.
    if(ctx.state!=='running'&&ctx.state!=='closed')void ctx.resume().catch(()=>{})
  }

  offline(duration:number){
    if(typeof OfflineAudioContext==='undefined'||!OfflineAudioContext.prototype.suspend||!OfflineAudioContext.prototype.resume)return
    const ctx=new OfflineAudioContext(2,Math.max(1,Math.round(duration*48000)),48000)
    return new OfflineSound(ctx,this.bank,this.levels)
  }

  settings(master:number,music:number,effects:number){
    this.levels=[master,music,effects]
    this.rig?.mix.settings(...this.levels)
  }

  event(e:Effect){this.rig?.event(e)}
  ui(kind:Cue){this.rig?.foley.ui(kind)}
  arcade(id:string){if(this.rig)arcadeSound(this.rig.mix,id)}
  horn(item:Item){this.rig?.foley.horn(item)}

  lightning(power=1){this.rig?.ambience.lightning(power)}

  update(...args:Parameters<AudioRig<AudioContext>['update']>){this.rig?.update(...args)}

  dispose(){
    this.bank.dispose()
    if(!this.rig)return
    document.removeEventListener('visibilitychange',this.visibility)
    const {ctx}=this.rig
    this.rig=undefined
    if(ctx.state!=='closed')void ctx.close()
  }
}
