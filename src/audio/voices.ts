import type { Matter } from '../sim/catalog'
import { Clip } from './synthesis'
import { textures } from './textures'
import { junk } from './salvage'
import { fieldSounds } from './fields'

function solid(frequencies:number[],time:number,contact:number,thud:number) {
  return new Clip(time+.01)
    .modes(.0005,frequencies,.63,time)
    .noise(.0001,.041,.44,contact,.58)
    .noise(.001,time*.46,.18,frequencies[1],1.2,.0016)
    .tone(.0003,.161,.7,thud*2.35,thud,.0007,6,.007)
}

const materials={
  steel:()=>solid([196,349,627,970,1412,2033,3157,4629,7480],.93,4130,103),
  concrete:()=>new Clip(.34).modes(0,[124,218,292,445],.42,.145)
    .noise(0,.09,.62,1540,.52).noise(.002,.21,.53,247,1.12)
    .noise(.018,.3,.22,2930,.88,.015,6,.057).tone(0,.19,.68,185,59),
  brick:()=>solid([372,627,819,1236,1584,2380,2743],.24,2160,133)
    .noise(.006,.21,.46,3490,.72,.003,6,.056),
  wood:()=>solid([184,264,517,748,1157,2081,3620],.31,1860,116)
    .noise(.003,.084,.29,469,.63).noise(.014,.179,.13,2057,1.23,.002,6,.13),
  glass:()=>solid([834,1476,1955,2607,4236,4932,5565,7581],1.04,5620,222),
  plastic:()=>solid([431,633,927,1234,1651,2160,3768],.18,3280,166),
  rubber:()=>new Clip(.28).tone(0,.27,1,306,154,.001,5,.021)
    .tone(.001,.12,.43,571,384).noise(0,.044,.74,957,.68).noise(.005,.126,.28,238,1.24),
  foam:()=>new Clip(.21).noise(0,.149,.48,352,.64,.004).noise(.014,.187,.17,1741,.7,.021,5,.27)
    .tone(0,.118,.3,235,140),
  cloth:()=>new Clip(.34).noise(.002,.239,.65,196,.84,.0032).noise(0,.13,.47,730,.69)
    .tone(.003,.154,.72,142,64).noise(.013,.32,.14,2074,.84,.026,6,.24),
} satisfies Record<Matter,()=>Clip>

function splinters(){
  const s=new Clip(.83)
  for(let i=0;i<26;i++){
    const t=.002+s.random()**2*.56,k=.6+s.random()*1.14
    const l=(.16+.75*s.random())*(1-t*1.22)
    s.modes(t,[548,1154,1427,2783],l,.106,k)
      .noise(t,.064,l*.78,1810*k,.69,.0002,7,.38)
  }
  return s.noise(0,.27,.54,750,.54,.0004,6,.17)
}

function fragments(glass:boolean) {
  const s=new Clip(glass?1.58:1.13,24000)
  for(let i=0;i<(glass?58:38);i++){
    const t=s.random()**2*(glass?1.23:.86)
    const v=(.25+s.random()*.75)/(1+t*3.35)
    const pitch=.69+s.random()*(glass?1.34:1.12)
    if(glass){
      s.modes(t,[1764,2653,3927,5092],v,.134+.28*s.random(),pitch)
        .noise(t,.019,v*.413,pitch*4700,.7)
    }else{
      s.modes(t,[345,719,1017],v,.071,pitch)
        .noise(t,.061,v*.54,pitch*1840,.76)
        .noise(t+.003,.078,v*.83,240*pitch,1.2)
    }
  }
  return s.noise(.027,.91,.33,glass?5900:1040,.79,.081,6,.071)
}

function bubbles() {
  const s=new Clip(1.02,24000)
  for(let i=0;i<34;i++){
    const t=s.random()*.86,f=182+s.random()**2*977
    const v=(.17+.84*s.random())*Math.sin(t*3.45)
    s.tone(t,Math.min(.147,52/f),v,f,f*1.71,.001,5,.035)
  }
  return s
}

function thunder() {
  const s=new Clip(5.3,12000)
  s.noise(.001,.85,.85,196,.76,.006)
    .noise(.009,.469,.36,814,.8,.006,6,.27)
    .noise(.058,1.22,.81,88,1.36,.026)
    .noise(.18,5.08,.38,41,1.26,.42,4.2)
  for(let i=0;i<21;i++){
    const t=.08+s.random()**1.35*3.71
    s.noise(t,.465+s.random()*1.49,.81/(1+t),42+s.random()*102,1,.021+s.random()*.137,5)
  }
  return s
}

// Two chirped formants and an irregular beating overtone for a gull's call.
function call(reed:boolean){
  const s=new Clip(reed?.32:.76,24000)
  const {rate,data}=s
  let phase=0,flutter=0
  for(let i=0;i<data.length;i++){
    const t=i/data.length
    const start=1-Math.exp(-t*(reed?25:14))
    const fall=1-Math.exp(-(1-t)*5)
    const pitch=reed
      ? 625+start*180-305*t**4+15*Math.sin(37*t)
      : 852+start*348-492*t*t+30*Math.sin(11*t)+7*Math.cos(81*t)
    phase+=2*Math.PI*pitch/rate
    flutter=flutter*.95+.06*(s.random()-.5)
    const base=phase+flutter*(reed?.38:2.08)
    const sound=Math.sin(base)+.64*Math.sin(2*base+.31)+.35*Math.sin(3*base+flutter*3)+.19*Math.sin(5*base)
    data[i]=sound*start*fall*(1+4*flutter)*(reed?1:.76+.25*Math.sin(t*15))
  }
  return s.noise(.001,s.length*.91,.15,reed?2235:2984,1,.051,3)
}

function upright(){
  const s=new Clip(3.47,24000)
  // Two strings beat against each other. Stiffer high partials decay first.
  for(const cents of [-2.4,2.1])for(let i=1;i<=8;i++){
    const f=220*i*Math.sqrt(1+.00028*i*i)*2**(cents/1200)
    s.tone(.00038*i,3.41/(1+.117*i),[0,1,.59,.46,.18,.23,.123,.082,.051][i],f,undefined,.0018,5.5)
  }
  return s.noise(0,.054,.4,1370,.54).noise(.002,.134,.3,321,1.3)
}

function chime(){
  return new Clip(1.48,24000).tone(0,1.43,.97,440,440,.0035,6)
    .tone(.001,.71,.3,881).tone(.004,.196,.24,2179)
    .tone(.003,1.14,.36,442).noise(0,.053,.18,3170)
}

// A little drive before sampling gives the break, keys and bass the same
// rough edge. The much cleaner effects bus stays well separated from it.
function tape(clip:Clip,drive:number) {
  const {data}=clip
  let head=0
  for(let i=0;i<data.length;i++){
    const x=data[i]*drive
    head+=.72*(x/(1+Math.abs(x))-head)
    data[i]=head
  }
  return clip
}
function tine(){
  return tape(new Clip(2.94,20000).tone(0,2.88,.96,220,220,.013,4.7)
    .tone(.001,2.19,.47,219.16,undefined,.027,4.3)
    .tone(0,1.58,.29,440.36).tone(.004,.83,.36,658.73)
    .tone(.006,.452,.29,1102.18).tone(.002,.096,.27,997,671,.002,6,.01)
    .noise(0,.086,.196,811,1.34,.0006),1.57)
}
function haze(){
  const c=new Clip(5.1,16000)
  for(const [f,v] of [[218.85,.56],[220.33,.68],[219.92,.51],[441,.21],[658.1,.19],[883.5,.093],[1099,.049]]){
    c.tone(0,5.08,v,f,undefined,.39+c.random()*.34,2.6)
  }
  return tape(c.noise(0,5.05,.121,534,1.7,.35,2.3,.52),.82)
}
function bass(){
  return tape(new Clip(1.48,16000).tone(0,1.46,1,118,110,.004,3.8,.019)
    .tone(.001,1.32,.68,228,220,.004,5.4,.021)
    .tone(.002,.83,.36,329.4).tone(.001,.42,.18,441)
    .tone(.003,.396,.13,548.6).tone(.004,.182,.12,771)
    .noise(.001,.089,.147,621,.62,.003),1.88)
}
function kick(){
  return tape(new Clip(.543,16000).tone(0,.537,1,152,55,.0008,6,.013)
    .tone(0,.166,.49,296,106,.001,6,.007).noise(0,.054,.38,1208,.76)
    .noise(.007,.161,.31,163,.93,.002).noise(.04,.31,.06,519,.67,.011),1.68)
}
function snare(){
  return tape(new Clip(.376,20000).tone(0,.212,.84,283,179,.0006,7,.01)
    .modes(.001,[331,393,623,961],.59,.138).noise(.001,.211,.75,1928,.56,.001,6,.7)
    .noise(.007,.296,.48,4045,.84,.005,6,.41).noise(.028,.331,.17,509,.66,.017,5,.31),1.41)
}
function harbor(){
  const c=new Clip(3.84,12000)
  for(const f of [73.32,109.86]){
    for(let i=1;i<=7;i++){
      const v=[0,.85,1,.69,.36,.19,.12,.062][i]
      c.tone(.04+c.random()*.045,3.6,v,f*i*(i===1?.947:1),f*i,.263+i*.019,1.9,.082)
    }
  }
  return c.noise(.115,3.1,.24,311,1.73,.41,2.8)
}

export const recipes={
  ...materials,...junk,...fieldSounds,...textures,
  drum:()=>solid([112,166,208,301,537,866,1386,2082,3540],.87,2590,72)
    .tone(.005,.698,.82,187,115,.0006,5,.014).noise(.013,.13,.27,808,1.18,.006,5,.35),
  chassis:()=>solid([91,144,234,406,653,828,992,1301,1827],.565,1270,56)
    .noise(.013,.213,.74,342,.75,.004).noise(.046,.43,.28,1536,.62,.006,6,.08),
  ball:()=>new Clip(.41).tone(0,.38,1,252,117,.0011,5,.015).tone(0,.22,.53,367,211,.0007,6,.014)
    .noise(.001,.051,.77,1240,.59).noise(.004,.112,.29,303,1.4,.001),
  pin:()=>solid([419,857,1185,1965,2844],.235,3030,153),
  hit:()=>new Clip(.115).noise(0,.037,.77,2850,.52,.00021).noise(.001,.059,.61,784,.77)
    .tone(.0003,.093,1,612,168,.0007,7,.005),
  weight:()=>new Clip(.585).tone(.002,.47,1.04,141,48,.002,6,.013)
    .tone(.001,.196,.75,237,86,.002,6,.006).noise(0,.419,.53,108,.96,.0026),
  crack:()=>new Clip(.304).noise(0,.054,.92,2170,.61,.0003).noise(.002,.117,.59,394,.68)
    .noise(.024,.234,.52,1434,.58,.003,6,.21).tone(.001,.139,.47,424,129,.00054,6,.005),
  splinters,glassFall:()=>fragments(true),rubble:()=>fragments(false),
  buckle:()=>new Clip(.83).noise(.002,.43,.66,1160,.62,.0017,5,.042)
    .tone(.009,.574,.41,780,211,.019,4,.09).tone(.045,.373,.38,562,340,.012,4,.059)
    .modes(.043,[164,395,620,740,1136,1557],.57,.745).modes(.164,[313,738,919,1570],.39,.55),
  step:()=>new Clip(.26).noise(0,.137,.68,273,.73,.002)
    .tone(0,.146,.72,167,73,.002,6,.008).noise(0,.067,.331,1624,.6,.001)
    .noise(.031,.176,.28,474,.73,.005).tone(.037,.129,.73,162,94,.005,5,.009),
  scuff:()=>new Clip(.25).noise(0,.139,.26,3514,.73,.024,5,.18)
    .noise(.024,.185,.33,1434,.56,.017,5,.37).noise(.081,.139,.21,4601,.91,.028,5,.11),
  spray:()=>new Clip(.527).noise(0,.506,.49,4820,.92,.041,4.4)
    .noise(.007,.242,.53,1810,.82,.018,4.8,.28).noise(.083,.264,.18,7680,1.26,.054,4,.21),
  splash:()=>new Clip(1.185).noise(.002,.33,.79,202,.66,.003)
    .noise(.004,.66,.566,748,.62,.043).noise(.044,1.1,.48,2732,.6,.206,4.8,.23)
    .noise(.11,.84,.28,5079,1.12,.149,5,.036).tone(0,.171,.42,181,64),
  honk:()=>{
    const s=new Clip(.42)
    for(const hz of [339,426]){
      for(const [i,level] of [.36,.47,.29,.12,.064,.031].entries()){
        const base=hz*(i+1)
        s.tone(.002,.25,level,base*.923,base,.012,.27,.005)
        s.tone(.25,.135,level*.18,base,base*.96,.004,6,.037)
      }
    }
    return s.noise(.002,.044,.11,1180,.77).noise(.245,.085,.085,576,.91)
  },
  bubbles,
  click:()=>new Clip(.118).modes(0,[820,1852,2434,5669],.57,.058)
    .noise(0,.029,.67,2911,.74).noise(.014,.044,.41,1171,.63).modes(.015,[482,1213,1704],.38,.083),
  latch:()=>new Clip(.314).modes(0,[381,948,1670,3052],.54,.115).noise(0,.048,.77,2634)
    .noise(.042,.083,.46,1750,.78,.004,6,.13).modes(.063,[221,496,797,1486],.76,.231)
    .noise(.062,.127,.53,714,.56),
  arc:()=>new Clip(.418).noise(0,.33,.61,3844,.67,.007,4,.127)
    .noise(.022,.285,.44,1059,.84,.021,5,.092).tone(.019,.206,.49,131,96,.003,4,.066)
    .noise(.074,.21,.53,7260,.73,.004,6,.039),
  field:()=>new Clip(.784).tone(.001,.64,.66,56,136,.059,3.5,.08)
    .tone(.003,.739,.43,364,275,.006,5,.083).tone(.007,.28,.22,887,547,.004,4,.073)
    .noise(.001,.289,.31,642,.77,.007),
  unwind:()=>new Clip(.637).tone(0,.59,1,161,46,.002,5,.072)
    .tone(.001,.348,.47,322,92,.001,5,.072).noise(.005,.54,.28,843,.84,.059,5),
  sweep:()=>new Clip(.678).noise(.003,.486,.72,521,.76,.079,4.1)
    .noise(.025,.61,.46,2072,.68,.122,5).tone(.008,.53,.42,337,83,.038,5,.136),
  spring:()=>new Clip(.902).tone(0,.59,.68,132,516,.002,6,.096)
    .tone(.015,.66,.36,259,845,.002,5,.084).modes(.051,[393,791,963,1588,2174],.41,.84),
  pressure:()=>new Clip(1.3).tone(0,.907,1,238,39,.001,6,.027).tone(0,.37,.75,642,78,.001,6,.013)
    .noise(0,.295,.85,328,.73,.003).noise(.017,1.21,.51,85,.76,.076)
    .noise(.026,.788,.29,1310,.59,.009),
  squeak:()=>call(true),gull:()=>call(false),upright,chime,harbor,thunder,
  pip:()=>new Clip(.34).tone(0,.138,.77,523,863,.009,3,.038)
    .tone(.098,.224,.87,882,582,.015,3.7,.063).tone(.1,.191,.28,1764,1164,.016,4,.063),
  cable:()=>new Clip(1.75).noise(.001,.235,.78,1830,.63,.003,6,.09)
    .modes(.001,[261,526,802,1108,1411,1907],.58,1.68).tone(.009,.73,.68,731,245,.008,5,.121),
  tine,haze,bass,kick,rim:snare,
  brush:()=>tape(new Clip(.306,24000).noise(0,.27,.54,6910,.92,.003,6,.53)
    .noise(.004,.188,.35,4852,1.22,.007,7,.23)
    .modes(0,[3597,4821,5616,6831,7640],.22,.146),.83),
}
export type Voice=keyof typeof recipes
