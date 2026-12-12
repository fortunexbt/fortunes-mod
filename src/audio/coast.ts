import { Vector3 } from 'three'
import type { Mixer } from './mixer'
import { between } from './synthesis'

const gantry=new Vector3(-29,16,-23.6)
const birds=[[-14,-64],[72,-87],[-83,-24],[-43,77],[74,47],[12,-157]]

export class Coast {
  private readonly bed
  private readonly whale=new Vector3(0,40,-120)
  private birdTime:number
  private hornTime:number
  private craneTime:number
  private surfTime:number

  constructor(private mix:Mixer){
    this.birdTime=mix.time+between(1.7,4.3)
    this.hornTime=mix.time+between(18,31)
    this.craneTime=mix.time+between(6,14)
    this.surfTime=mix.time+1.41
    this.bed={
      sprayL:mix.sustain(.88),sprayR:mix.sustain(.94),swell:mix.sustain(.92),
      whale:mix.sustain([1,.39,.2,.125,.23,.04,.16]),propeller:mix.sustain(2.1),
    }
  }

  answer(){
    const m=this.mix
    m.at(this.whale,.186,47,.51,.28,true)?.play('harbor',1,1.52).play('cable',.35,.67,.06)
    this.hornTime=m.time+between(36,74)
  }
  nearWhale(point:Vector3){return this.whale.distanceToSquared(point)<48*48}

  sky(time:number,day:number) {
    const m=this.mix,t=m.time
    // Same orbit as the Survey Whale's two propellers.
    const a=time/72-.145,z=-120*Math.cos(a)
    this.whale.set(162*Math.sin(a),40.5+Math.sin(time*.201)*1.32+Math.cos(time*.094)*1.5+Math.max(0,z)*.35,z)
    const pan=m.pan(this.whale),d=this.whale.distanceTo(m.ear)
    const thrust=.067/(1+(d/42)**2)
    const rotor=(1+.122*Math.sin(time*16.92))*.93
    this.bed.whale(thrust*rotor,54.8+.65*Math.sin(a)+.21*Math.sin(t*.8),pan,.163)
    this.bed.propeller(thrust*1.48*rotor,154+12*Math.sin(t*1.4),pan,.083)
    if(t>this.hornTime){
      this.hornTime=t+between(41,81)
      m.outdoors(this.whale,.121,67,.53)?.play('harbor',1,between(.91,1.06))
    }
    if(t>this.birdTime){
      this.birdTime=t+between(7,18)
      if(day>.09){
        const [x,bz]=birds[Math.floor(Math.random()*birds.length)]
        const pos=new Vector3(x+between(-18,18),between(10,18),bz+between(-14,14))
        const f=between(.84,1.14)
        const gull=m.outdoors(pos,.063*day,33,.47)
        gull?.play('gull',1,f)
        if(Math.random()<.67)gull?.play('gull',.78,f*between(.92,1.09),between(.43,.64))
        if(Math.random()<.34){
          pos.x+=between(-16,21)
          m.outdoors(pos,.049*day,28,.46)?.play('gull',.83,f*1.17,between(1.17,2.4))
        }
      }
    }
    if(t>this.craneTime){
      this.craneTime=t+between(11,26)
      const crane=m.outdoors(gantry,.09,21,.58)
      if(Math.random()<.42){
        crane?.play('cable',.74,between(.42,.56)).play('latch',.47,.72,.49)
      }else{
        crane?.play('steel',.58,.81).play('drum',.4,.63,.24).play('steel',.27,1.14,.67)
      }
    }
  }

  ocean(shore:number,rain:number){
    const m=this.mix,t=m.time,b=this.bed
    const tide=1+.22*Math.sin(t*.83+.51*Math.sin(t*.36))+.15*Math.sin(t*1.57)
    const swell=(.014+.064*shore+.037*rain)*tide
    b.swell(swell,128+tide*51,.16*Math.sin(.73*t),.31)
    b.sprayL(swell*(.33+.14*Math.sin(.93*t)),979+tide*219,-.72,.24)
    b.sprayR(swell*(.35+.147*Math.sin(1.11*t)),1591-tide*206,.71,.24)
    if(t>this.surfTime){
      this.surfTime=t+between(2.74,6.12)
      const pan=between(-.93,.93),v=.023+.115*shore
      m.play(m.air,'splash',v,between(.37,.52),t,pan)
      m.play(m.air,'spray',v*.68,between(.3,.51),t+.56,pan*.63)
    }
  }
}
