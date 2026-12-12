import type { Effect } from '../sim/types'
import type { Mixer } from './mixer'
import { between, Clip, unit } from './synthesis'

function frost(){
  const c=new Clip(.861,24000)
  for(let i=0;i<19;i++){
    const t=.019*c.random()+i*.014
    const base=411*2**([0,5,7,10,14][i%5]/12)*(1+.52*i/19)
    const v=.51*(1-i/24)
    c.tone(t,.476,v,base*1.14,base,.002,6,.019)
      .tone(t,.27,v*.58,base*2.813).noise(t,.041,v*.49,4380,1.17,.001,5,.31)
  }
  return c.noise(.001,.492,.29,3268,.68,.007)
}

function twist(){
  const c=new Clip(.96,22050)
  c.tone(.002,.537,.87,346,66,.006,5,.049)
    .tone(.021,.609,.55,636,138,.006,5,.078)
    .noise(.003,.71,.37,683,.87,.022)
  for(let i=0;i<6;i++) {
    c.tone(.025*i,.641,.36-i*.044,77+i*14,483+i*167,.059,5,.147)
  }
  return c
}

function ripple(){
  const c=new Clip(1.53,24000)
  c.tone(0,.66,1.26,366,58,.001,5,.015).tone(.014,.659,.94,173,81,.003,6,.036)
    .tone(.057,.837,.457,82,102,.021,6,.14)
    .noise(.001,.083,.86,1537,.68,.0004,6,.41).noise(.007,.236,.84,379,.66)
    .noise(.035,.527,.61,154,1.12,.024).noise(.094,1.382,.46,78,1.35,.04)
  for(let i=0;i<7;i++){
    const t=.012+c.random()**2*.26
    c.noise(t,.052,.39/(1+t*5),913+1752*c.random(),.78,.001,5,.36)
  }
  return c
}

function gust(){
  const c=new Clip(2.48,16000)
    .noise(.002,.62,.56,122,.78,.051)
    .noise(.069,1.61,.39,521,.77,.186)
    .noise(.143,1.78,.176,1923,.81,.328)
    .noise(.121,2.29,.49,78,.97,.318)
  for(let i=0;i<7;i++){
    c.noise(.032+i*.079,.56,.27,371/(1+i*.37),1.53,.1,4.7,.67)
  }
  return c
}

function gravityWave(){
  return new Clip(3.61,12000)
    .tone(.002,1.13,1.16,241,47,.003,5,.038)
    .tone(.011,1.49,.78,148,74,.006,5,.071)
    .tone(.239,2.22,.67,73,39,.154,4.6,.24)
    .tone(.281,2.05,.34,146,78,.119,5,.25)
    .noise(.002,.52,.62,242,.85,.006)
    .noise(.066,2.62,.65,93,1.06,.118)
    .noise(.48,3.05,.47,54,1.16,.47,4.2)
}

function halo(){
  // Soft, beating glass and a filtered breath give the brief sense of
  // suspension without a sharp, sustained high-frequency whistle.
  return new Clip(3.73,16000).tone(0,3.65,.69,996,878,.106,4,.228)
    .tone(.007,3.526,.57,1004,881,.174,4.1,.234)
    .tone(.011,2.73,.27,677,588,.12,3.6,.21)
    .noise(.026,3.55,.18,1573,2.78,.317,4.1)
}

export const fieldSounds={frost,twist,ripple,gust,gravityWave,halo}

export class FieldAudio {
  private nextCast=-1
  private nextWave=-1
  private waveEnd=-1
  private bursts=0
  private shocks=0

  constructor(private mix:Mixer){}

  private cast(e:Effect){
    const m=this.mix,t=m.time
    if(t<this.nextCast)return
    this.nextCast=t+.053
    const rate=between(.94,1.08)*m.slow,pan=.117
    m.play(m.feature,'latch',.123,rate*1.31,t,pan)
    m.play(m.feature,'weight',.094,rate*1.63,t+.005,pan)
    switch(e.tint){
      case 0x7adfef:
        m.play(m.feature,'frost',.151,rate*1.21,t+.003,pan)
        m.play(m.feature,'spray',.089,rate*1.19,t+.012,-.11)
        break
      case 0xbb8cff:
        m.play(m.feature,'twist',.172,rate,t,pan)
        m.play(m.feature,'sweep',.111,-rate*1.86,t,-.27)
        break
      case 0xff6038:
        m.play(m.feature,'arc',.178,rate*1.25,t+.002,pan)
        m.play(m.feature,'unwind',.191,rate*1.52,t+.014,-.14)
        break
      case 0xffc35d:
        m.play(m.feature,'ball',.17,rate*.86,t+.003,pan)
        m.play(m.feature,'sweep',.14,rate*1.82,t+.014,-.076)
    }
  }

  private collapse(e:Effect){
    const m=this.mix,t=m.time
    if(t<this.nextWave)return
    this.nextWave=t+2.36
    m.transition()
    const side=m.pan(e.point)
    const reach=.62+.38/(1+e.point.distanceToSquared(m.ear)/38900)
    // The local wave reaches every listener. The original source stays
    // locked to the skyline as the camera turns through its longer decay.
    m.play(m.feature,'crack',.31*reach,.86,t,.25*side)
    m.play(m.feature,'gravityWave',.508*reach,1,t+.009)
    m.play(m.feature,'gust',.216*reach,.86,t+.062,-.44)
    m.play(m.feature,'halo',.039*reach,.956,t+.224)
    m.play(m.feature,'thunder',.253*reach,.76,t+.61,.36)
    m.play(m.feature,'gust',.148*reach,.594,t+1.57,-.56)
    m.play(m.feature,'rubble',.124*reach,.59,t+2.05,.42)
    m.play(m.feature,'thunder',.114*reach,.694,t+2.64,-.42)
    m.at(e.point,.481,214,.66,'now')
      ?.play('ripple',1.14,.818).play('buckle',.48,.69,.055)
      .play('rubble',.56,.86,.491).play('thunder',.64,.844,.77)
      .play('gust',.5,.59,1.39)
  }

  event(e:Effect){
    const m=this.mix,t=m.time
    if(e.kind==='cast')return this.cast(e)
    if(e.kind==='cataclysm')return this.collapse(e)
    if(t>this.waveEnd){
      this.waveEnd=t+.127
      this.bursts=this.shocks=0
    }
    const p=Math.min(2.7,Math.max(.15,e.power))
    const rate=between(.91,1.114)/(1+.093*p)
    if(e.kind==='aftershock'){
      if(this.shocks>=3)return
      const level=(.092+.147*p)/(1+this.shocks*.74)
      this.shocks++
      m.at(e.point,level,82,.31,'now')?.play('gust',1.06,rate)
        .play('weight',.89,rate*.94,.013).play('rubble',.39,rate*.86,.114)
      return
    }
    if(this.bursts>=4)return
    const level=(.188+.186*Math.sqrt(p))/(1+.47*this.bursts)
    this.bursts++
    const spot=m.at(e.point,level,42+22*p,.46,'now')
    if(!spot)return
    spot.play('ripple',1.16,rate).play('crack',.79,rate*1.07,.006)
      .play('sheet',.261,rate*.86,.013).play('gust',.53,rate*1.23,.046)
    if(p>1&&this.bursts<3){
      spot.play('rubble',.43,rate,.137).play('weight',.67,rate,.041)
    }
    const force=unit(p*.69)/(1+e.point.distanceTo(m.ear)/94)
    if(force>.21)m.duck(.19+.49*force)
  }
}
