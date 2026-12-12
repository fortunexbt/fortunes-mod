import { Clip, unit } from './synthesis'

function flush(){
  const s=new Clip(2.93,16000)
    .noise(.005,.36,.33,1760,.91,.057,4)
    .noise(.071,2.526,.48,470,.92,.35,1.9)
    .noise(.116,2.39,.29,1738,.78,.62,2.7,.67)
    .noise(.72,1.67,.65,162,1.52,.42,3.8)
    .noise(1.47,.9,.29,229,1.94,.26,3.3)
  for(let i=0;i<35;i++){
    const t=.52+1.79*s.random(),f=71+s.random()**2*403
    s.tone(t,.17,.13+.47*s.random(),f,f*1.72,.008,5,.068)
  }
  for(const [t,f] of [[1.94,101],[2.12,93],[2.19,122],[2.49,314],[2.72,609]]){
    s.tone(t,.185,.41,f,f*1.85,.004,5,.051)
  }
  return s
}

function rattle(){
  const s=new Clip(.72,24000)
  for(let i=0;i<13;i++){
    const t=s.random()**1.21*.51
    const l=1/(.37+t*3.1)
    s.modes(t,[617,952,1863,2991,4370],l,.19,.64+s.random()*.87)
      .noise(t,.042,l*.62,2540,1.3,.0004,6,.25)
  }
  return s
}

function hinge(){
  const s=new Clip(.718,22050)
  let phase=0,rough=0
  for(let i=0;i<s.data.length;i++){
    const t=i/s.data.length
    rough=rough*.94+.06*(s.random()-.5)
    const hz=468+156*Math.sin(3.76*t)-168*t+46*Math.sin(19*t)+718*rough
    phase+=2*Math.PI*hz/s.rate
    const grind=Math.sin(phase)+.68*Math.sin(phase*2.013)+.27*Math.sin(phase*3.04)
    const level=.42+.31*Math.sin(t*23)+.097*Math.sin(t*67)+.129*Math.sin(t*119)
    s.data[i]=grind*level*Math.min(1,t*17,(1-t)*4)
  }
  return s.noise(.007,.67,.23,1137,2.11,.041,3,.18)
}

function feed(){
  const c=new Clip(1.68,16000)
  for(const [t,len,speed] of [[0,.21,.65],[.23,.33,1],[.62,.25,.93],[.91,.56,.58]]){
    c.noise(t,len,.42,1497,1.28,.018,2,.61)
    for(let i=1;i<=5;i++){
      const hz=speed*i*218
      c.tone(t,len,.57/Math.sqrt(i),hz*.71,hz,.014,1.68,.016)
    }
    for(let k=0;k* .041<len;k++){
      c.noise(t+k*.041,.031,.61,700+1000*c.random(),1.15,.0005,6,.32)
    }
  }
  return c.noise(1.46,.209,.44,642,.78)
}

function spin(){
  const c=new Clip(2.41,16000)
  for(let i=1;i<=5;i++){
    c.tone(.01,2.16,.41/i,43*i,92*i,.21,1.93,.74)
  }
  c.noise(.043,2.11,.131,448,1.37,.54,1.42)
  for(let t=.084;t<1.894;t+=.28/(1+t*1.77)){
    c.noise(t,.078,.38,417,.82)
      .modes(t,[101,183,276,457],.41,.148)
      .noise(t+.038,.043,.19,1664,1.34,.0008,6,.29)
  }
  return c.tone(1.937,.42,.34,158,49,.028,5,.094)
}

// A short nonverbal exertion. Excite the vocal-tract resonances with jittered
// glottal pulses, then close the vowel into a breath instead of cutting it off.
function grunt(low:boolean){
  const c=new Clip(low?.319:.257,16000,low?6381:17391)
  const {rate,data}=c
  const bands=low?[505,1030,2240,3050]:[581,1320,2570,3460]
  const widths=[86,117,166,224],levels=[1,.51,.19,.092]
  const y1=[0,0,0,0],y2=[0,0,0,0],a=[0,0,0,0]
  const radius=widths.map(hz=>Math.exp(-Math.PI*hz/rate))
  let phase=0,glottis=0,jitter=0,air=0
  for(let i=0;i<data.length;i++){
    const t=i/data.length
    const rise=1-Math.exp(-t*19)
    const pitch=(low?88:129)*(1+.44*rise-.73*t+.064*Math.sin(15*t)+jitter)
    phase+=pitch/rate
    if(phase>=1){
      phase-=1
      jitter=.099*(c.random()-.5)
    }
    const opening=.59+.05*Math.sin(t*7)
    const flow=phase<opening?Math.sin(phase/opening*Math.PI)**1.43:0
    const aspiration=(c.random()-.5)*(.012+.076*t**3)
    const source=flow-glottis+aspiration
    glottis=flow
    let sample=0
    for(let j=0;j<4;j++){
      if((i&31)===0){
        const color=j===0?.81+.41*Math.sin(3.7*t):1.046-.09*t
        a[j]=2*radius[j]*Math.cos(2*Math.PI*bands[j]*color/rate)
      }
      const y=source+a[j]*y1[j]-radius[j]**2*y2[j]
      y2[j]=y1[j]
      y1[j]=y
      sample+=y*levels[j]
    }
    air=.62*air+.38*sample
    data[i]=air*rise*unit((1-t)*2.12)*Math.exp(-1.72*t)
  }
  return c.noise(.015,c.length*.91,.091,856,.76,.019,3.8)
}

function rupture(){
  const c=new Clip(.451,24000,33457)
    .tone(.001,.203,.94,172,62,.0017,6,.009)
    .noise(.002,.124,.74,283,.76,.002)
    .noise(.007,.062,.61,1382,.84,.00066,6,.32)
    .noise(.018,.138,.37,821,.93,.002,6,.19)
    .modes(.011,[264,453,712,1092],.54,.085)
  for(let i=0;i<14;i++){
    const t=.027+c.random()**1.45*.29
    const f=114+c.random()*327,level=.34/(1+7*t)
    c.noise(t,.054,level,f*4.2,.72,.001,5,.31)
      .tone(t,.074,level*.91,f,f*1.72,.0023,6,.021)
  }
  return c.noise(.045,.393,.142,2063,.73,.021,5,.032)
}

export const junk={
  flush,rattle,hinge,feed,spin,rupture,
  splat:()=>new Clip(.722,24000).noise(.003,.149,.76,248,.72,.0016,7)
    .tone(.002,.158,.58,232,69,.002,6,.01).noise(.007,.28,.59,978,.65,.002,6,.17)
    .noise(.026,.413,.48,2365,.64,.029,5,.075).noise(.111,.593,.24,480,.66,.041,6,.042),
  grunt:()=>grunt(true),huff:()=>grunt(false),
  ceramic:()=>new Clip(.864).modes(0,[392,736,1227,1621,2213,3382,4681],.71,.85)
    .noise(0,.068,.59,2113,.73).tone(.004,.24,.63,211,137),
  sheet:()=>new Clip(1.3).modes(0,[176,289,492,771,1063,1444,1842,2604],.46,1.22)
    .noise(0,.097,.61,1638,.72).tone(.005,.416,.89,509,257,.002,4,.028)
    .tone(.026,.81,.39,365,188,.019,4,.09),
  degauss:()=>new Clip(.9).tone(0,.61,.57,108,97,.006,5,.04)
    .tone(0,.54,.26,218,191,.008,5,.076).noise(0,.71,.26,3416,.64,.016,5,.147)
    .noise(.003,.232,.69,168,.84,.026).tone(.078,.444,.069,4831,3727,.023,6,.18),
  glug:()=>new Clip(.91,22050).tone(.002,.262,.67,147,217,.005,4,.061)
    .tone(.194,.21,.52,186,277,.009,5,.047).tone(.317,.228,.77,172,251,.004,4,.049)
    .tone(.544,.232,.52,259,441,.007,4,.056).noise(.007,.846,.21,799,.71,.108,3.2,.24),
}
