import type { District } from '../district/estate'
import { noise, smooth } from '../scenery/noise'
import type { Site } from '../sim/routes'

export interface Alpine extends District {
  step(seconds:number):void
}

export const paint={
  snow:0xe4e9e7,cream:0xe7d9be,white:0xf4eee2,concrete:0xaca99f,stone:0x787777,
  ash:0x454947,coal:0x242724,steel:0x72828c,alloy:0xb1baba,teal:0x305458,
  fir:0x29443c,birch:0xc39f74,larch:0x865235,oak:0x623728,cocoa:0x452a24,
  red:0xb63523,wine:0x752824,orange:0xcb5b25,amber:0xe2a843,azure:0x296481,
  window:0x6d8d94,ice:0x95b0c1,putty:0xc5c1b6,rust:0x8b412e,
}
export const plaza=54
export const snowline=128
export const baseDeck=57.6
export const highDeck=131.6
export const lineX=-35
export const lower=48
export const upper=-166
export const lane=4.46

export const sites:Site[]=[
  {name:'Val Brina',pos:[0,54.92,92],yaw:0,pitch:.08,short:'Arrival plaza',kind:'Lodge · Parking'},
  {name:'Funivia',pos:[-35,54.92,71],yaw:0,pitch:.13,short:'Two cars, one cable',kind:'Cableway · Tickets'},
  {name:'Belvedere',pos:[49,54.92,85],yaw:0,pitch:.16,short:'Half board',kind:'Hotel · Dining room'},
  {name:'Trampolino',pos:[25,99.92,31],yaw:0,pitch:-.23,short:'The long drop',kind:'Ski jump · Timing hut'},
  {name:'Pista 7',pos:[-14,54.92,37],yaw:0,pitch:-.14,short:'No snow chains',kind:'Downhill · Driving'},
  {name:'Lago Freddo',pos:[2,.92,-189],yaw:-1.301,pitch:.031,short:'Thin ice',kind:'Lake · Stunts'},
  {name:'Palaghiaccio',pos:[90,.92,-183],yaw:0,pitch:0,short:'Open practice',kind:'Rink · Boathouse'},
  {name:'Cima Sorda',pos:[-35,132.52,-183.8],yaw:1.215,pitch:.293,short:'Out of range',kind:'Summit · Relay mast'},
]

export function piste(z:number) {
  return plaza*smooth(-153,21,z)
}

export function lake(x:number,z:number) {
  return (Math.abs((x-55)/105)**3.5+Math.abs((z+225)/76)**3.5)**(1/3.5)
}

// The two smooth routes follow one height profile. Teeth of eroded granite
// rise either side, leaving a hollow under the cable and a shelf at the top.
function relief(x:number,z:number) {
  const edge=Math.max(smooth(117,347,x),smooth(104,327,-x),smooth(141,356,z),smooth(264,379,-z)*(.51+.31*noise(x*.011,z*.01)))
  const rough=Math.max(
    smooth(98,189,x),smooth(87,155,-x),smooth(132,182,z),
    smooth(232,326,-z),smooth(30,99,x)*smooth(-179,-112,z)*smooth(36,-13,z),
  )
  const bank=smooth(12,40,-x)*smooth(57,-65,z)
  const crest=1-Math.abs(noise(x*.0159+6,z*.014+18))
  const fissure=1-Math.abs(noise(x*.053,z*.046))
  const grain=1-Math.abs(noise(x*.122,z*.117))
  const r=noise(x*.0069+5,z*.0089+11)
  const spurs=crest**1.64*51+fissure*19+grain*6.43+r*72+24
  let y=piste(z)+edge*(94+spurs*1.35)+rough*(5+19*crest+7*fissure+grain*2)
  const high=smooth(14,101,-z)*smooth(274,180,-z)*bank*smooth(-212,-140,x)
  const peak=high*(snowline*smooth(0,174,-z)+crest*12)
  y=Math.max(y,peak)
  const rim=(Math.abs((x+71)/48)**4+Math.abs((z+204)/31)**4)**.25
  const shoulder=smooth(2.07,1,rim+(crest-.6)*.18)
  y=Math.max(y,(snowline-31+14*crest+7*fissure+r*8)*shoulder)
  const saddle=smooth(1.69,.975,rim)*smooth(122,184,-z)
  y=y*(1-saddle)+snowline*saddle
  if(x>=-105&&x<=-30&&z>=-225&&z<=-185)y=snowline
  const channel=smooth(-58,-44,x)*smooth(-15,-24,x)*smooth(-191,-165,z)*smooth(21,-26,z)
  const ceiling=50+58*smooth(-23,-164,z)
  y=Math.min(y,y*(1-channel)+ceiling*channel)
  const basin=smooth(1.37,.929,lake(x,z))*smooth(-28,-11,x)
  y*=1-basin
  if(x>60&&x<139&&z> -275&&z< -172)y=0
  if(z<21&&z>=-303&&x<=30) {
    // The west cliff ends beside the full width of the ice run. Its
    // shoulder tapers onto the lake without a cross-slope at the finish.
    const wall=smooth(-21,-34+4*smooth(165,188,-z),x)**1.318
    const width=smooth(-303,-258,z)
    const blend=(1-wall)*width
    y=y*(1-blend)+piste(z)*blend
  }
  if(x>=-72&&x<=87&&z>=21&&z<=128)y=plaza
  return Math.max(0,y)
}

export const extent=360
const cells=240,side=cells+1
const model=new Float32Array(side*side)
for(let j=0;j<side;j++)for(let i=0;i<side;i++)model[j*side+i]=relief(i*3-extent,j*3-extent)

// The same diagonal as Rapier's terrain triangles, including on steep cuts.
export function height(x:number,z:number) {
  const a=Math.max(0,Math.min(cells,(x+extent)/3))
  const b=Math.max(0,Math.min(cells,(z+extent)/3))
  const i=Math.min(cells-1,Math.floor(a)),j=Math.min(cells-1,Math.floor(b))
  const u=a-i,v=b-j,k=j*side+i
  return u+v<=1?model[k]*(1-u-v)+model[k+1]*u+model[k+side]*v
    :model[k+side+1]*(u+v-1)+model[k+1]*(1-v)+model[k+side]*(1-u)
}
