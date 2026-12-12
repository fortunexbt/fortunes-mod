import type { PerspectiveCamera } from 'three'
import type { MapId } from '../locations'
import type { Explorer } from '../sim/explorer'
import type { Hand } from '../sim/hand'
import type { Effect } from '../sim/types'
import type { Item } from '../sim/catalog'
import { SEA_LEVEL } from '../world-contract'
import { Bank } from './bank'
import { Ambience } from './ambience'
import { hasWater } from './ground'
import { type Cue, Foley } from './foley'
import { Mixer, type Mode } from './mixer'
import { Motion } from './motion'
import { Score } from './score'
import { unit } from './synthesis'

type AudioRig={ctx:AudioContext;mix:Mixer;ambience:Ambience;motion:Motion;foley:Foley;score:Score}

export class Soundscape {
  private rig?:AudioRig
  private readonly bank=new Bank()
  private levels:[number,number,number]=[.76,.38,.92]
  private immersed=0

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
      const mix=new Mixer(ctx,this.bank)
      mix.settings(...this.levels)
      this.rig={ctx,mix,ambience:new Ambience(mix),motion:new Motion(mix),foley:new Foley(mix),score:new Score(mix)}
      document.addEventListener('visibilitychange',this.visibility)
    }
    const {ctx}=this.rig
    // A subsequent trusted input can unlock an interrupted Safari context.
    if(ctx.state!=='running'&&ctx.state!=='closed')void ctx.resume().catch(()=>{})
  }

  settings(master:number,music:number,effects:number){
    this.levels=[master,music,effects]
    this.rig?.mix.settings(...this.levels)
  }

  event(e:Effect){
    const rig=this.rig
    if(!rig)return
    rig.foley.event(e)
    const coast=rig.ambience.coast
    if(e.kind==='pulse'&&coast?.nearWhale(e.point))coast.answer()
  }

  ui(kind:Cue){this.rig?.foley.ui(kind)}
  horn(item:Item){this.rig?.foley.horn(item)}

  lightning(power=1){this.rig?.ambience.lightning(power)}

  update(dt:number,player:Explorer,hand:Hand,camera:PerspectiveCamera,mode:Mode,map:MapId='bay'){
    const rig=this.rig
    if(!rig)return
    const {mix,foley,score}=rig
    if(mix.map!==map){
      mix.changeMap(map)
      rig.ambience=new Ambience(mix)
      rig.motion=new Motion(mix)
      this.immersed=0
    }
    const wet=hasWater(map,camera.position)?unit((SEA_LEVEL+.068-camera.position.y)/.26):0
    this.immersed+=(wet-this.immersed)*(1-Math.exp(-Math.max(0,dt)*26))
    if(!mix.listen(camera,mode,this.immersed,player.cockpit))return
    rig.ambience.update(player,this.immersed)
    foley.rain=map==='alpine'?0:player.bay.settings.rain*(1-mix.roof)
    foley.tool=hand.tool.id
    foley.clock=player.bay
    foley.position=player.position
    rig.motion.update(player,hand)
    score.update(player,this.immersed)
  }

  dispose(){
    this.bank.dispose()
    if(!this.rig)return
    document.removeEventListener('visibilitychange',this.visibility)
    const {ctx}=this.rig
    this.rig=undefined
    this.immersed=0
    if(ctx.state!=='closed')void ctx.close()
  }
}
