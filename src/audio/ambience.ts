import { Vector3 } from 'three'
import type { Explorer } from '../sim/explorer'
import { SEA_LEVEL } from '../world-contract'
import { Coast } from './coast'
import { inland } from './inland'
import { hasWater } from './ground'
import type { Mixer } from './mixer'
import { between, unit } from './synthesis'

const up=new Vector3(0,1,0),left=new Vector3(-.69,.67,.28),right=new Vector3(.69,.67,-.28)

export class Ambience {
  private readonly bed
  readonly coast?:Coast
  private readonly inland?:ReturnType<typeof inland>
  private dropTime=0
  private stormTime=Infinity
  private thunderTime=-10
  private swimTime=0
  private below=false
  private probeTime=0
  private readonly lastProbe=new Vector3()

  constructor(private mix:Mixer){
    const air=(q:number)=>mix.sustain(q)
    this.bed={
      windL:air(.63),windR:air(.74),rainL:air(.84),rainR:air(.93),storm:air(.8),gust:air(3.2),
      water:mix.sustain(.87,mix.ui),current:mix.sustain(1.63,mix.ui),
    }
    if(mix.map==='bay')this.coast=new Coast(mix)
    else this.inland=inland(mix)
  }

  lightning(power=1){
    const m=this.mix,t=m.time
    if(m.map==='alpine'||!m.fxOn||t-this.thunderTime<2.8)return
    this.thunderTime=t
    this.stormTime=t+between(23,39)
    const p=unit(power),pan=between(-.76,.76)
    const when=t+between(.53,1.12)+(1-p)*1.6
    m.play(m.air,'thunder',.17+.28*p,between(.78,1.02),when,pan)
    m.play(m.air,'thunder',.073+.102*p,between(.56,.72),when+between(.52,.92),-.81*pan)
  }

  // The roof may have been destroyed since the last visit. Probe the
  // listener, not every emitter, and sample the sides only under cover.
  private shelter(player:Explorer){
    const m=this.mix,t=m.time
    if(t<this.probeTime&&this.lastProbe.distanceToSquared(m.ear)<100)return
    this.probeTime=t+.18
    this.lastProbe.copy(m.ear)
    const covered=(dir:Vector3)=>{
      const hit=player.bay.cast(m.ear,dir,18,player.body)
      return !!hit&&(!hit.piece||hit.piece.spec.item==='structure'||hit.piece.spec.item==='wall')
    }
    m.roof=covered(up)?.44+(covered(left)?.28:0)+(covered(right)?.28:0):0
  }

  private swimming(under:number,swimming:boolean,speed:number){
    const m=this.mix,b=this.bed,t=m.time,tide=1+.22*Math.sin(t*.83)+.15*Math.sin(t*1.57)
    const stroke=unit(speed/7)
    b.water(under*(.098+.061*stroke),82+19*tide,0,.137)
    b.current(under*(.043+.071*stroke),382+85*tide,.38*Math.sin(t*1.43),.128)
    if(under>.72&&!this.below){
      this.below=true
      m.play(m.ui,'bubbles',.179,.61,t)
      m.play(m.ui,'splash',.111,.46,t)
      this.swimTime=t+.71
    }else if(under<.16&&this.below){
      this.below=false
      m.play(m.ui,'spray',.147,.82,t)
      m.play(m.ui,'splash',.154,1.25,t+.019)
    }
    if((swimming||under>.38)&&t>this.swimTime){
      this.swimTime=t+(stroke>.08?between(.88,1.24)-.41*stroke:between(2.1,4.7))
      const pan=between(-.39,.39)
      if(under>.42)m.play(m.ui,'bubbles',.051+.068*stroke,between(.63,1.38),t,pan)
      m.play(m.world,'splash',.066+.093*stroke,between(.82,1.21),t,pan)
    }
  }

  update(player:Explorer,under:number){
    const m=this.mix,b=this.bed,t=m.time
    this.shelter(player)
    const {x,y,z}=m.ear
    const {night,rain,gust}=player.bay.settings
    const winter=m.map==='alpine',urban=m.map==='district'||m.map==='galleria'
    const breeze=unit(gust*.65),liquid=winter?0:rain
    const low=1-unit((y-SEA_LEVEL-3)/46)
    const height=winter?unit((y-44)/104):1-low
    const wind=.84+.14*Math.sin(.69*t)+.11*Math.sin(1.75*t+.51)+.104*Math.cos(.32*t)
    const air=((urban?.013:winter?.031:.026)+breeze*.045+rain*.041+.038*height)*wind
    b.windL(air,(winter?172:252)+wind*183,-.67,.19)
    b.windR(air*(1+.14*Math.sin(.75*t)),(winter?233:341)+wind*198,.66,.23)
    b.gust((breeze+rain)*.017*wind,573+wind*163,Math.sin(.43*t)*.49,.18)
    b.rainL(liquid*(.045+.006*Math.sin(.89*t)),4064+wind*316,-.77,.2)
    b.rainR(liquid*(.044+.005*Math.cos(.64*t)),3748+wind*419,.77,.24)
    b.storm(.083*liquid,374+wind*184,.083,.32)
    if(liquid>.11&&t>this.dropTime){
      this.dropTime=t+between(.125,.52)/(liquid+.17)
      const pan=between(-.96,.96)
      m.play(m.air,'spray',.05*liquid,between(1.54,2.53),t,pan)
      if(Math.random()<.27)m.play(m.air,'click',.024*liquid,between(1.4,2.5),t,pan)
    }
    if(liquid>.63){
      if(this.stormTime===Infinity)this.stormTime=t+between(12,21)
      if(t>this.stormTime)this.lightning(.34*liquid)
    }else this.stormTime=Infinity
    const day=unit(1-night*1.18)*(1-rain*.94)
    if(this.coast){
      const shore=low*(.19+.81*unit((Math.max(Math.abs(x),Math.abs(z))-29)/29))
      this.coast.ocean(shore,rain)
      this.coast.sky(player.bay.time,day)
    }
    this.inland?.update(player,day,wind)
    if(this.coast||m.map==='campo')this.swimming(under,player.swimming&&hasWater(m.map,m.ear),player.velocity.length())
  }
}
