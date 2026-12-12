import type { District } from '../district/estate'
import { noise, smooth } from '../scenery/noise'
import type { Site } from '../sim/routes'

export interface Campo extends District {
  step(seconds:number):void
}

export const paint={
  cream:0xe9dfbf,white:0xf5eddc,concrete:0xaba99b,stone:0x89857a,clay:0xb5663c,
  ink:0x202829,slate:0x485153,steel:0x767f82,alloy:0xbabbb3,teal:0x286158,
  vine:0x42573a,jade:0x589084,ochre:0xd19c48,wheat:0xd7be87,ash:0xb7b8ac,
  wood:0x805136,walnut:0x543728,plaster:0xe0c697,brick:0x9b472f,olive:0x747549,
  red:0xb23721,brown:0x733226,orange:0xcc541e,amber:0xe6a43b,blue:0x365e79,
  tile:0x79a599,pane:0x6a9698,pool:0x418792,canvas:0xece7cd,lemon:0xe5ca6d,
}

export const half=360
export const top=34.8
export const basinX=141
export const start=150
export const finish=-150
export const apex=74
export const bendX=158,bendZ=173
export const straight=bendX+apex
export const north=bendZ+apex
export const sites:Site[]=[
  {name:'Campo Volo',pos:[0,.92,52],yaw:0,pitch:.028,short:'The proving ground',kind:'Build apron · Grass'},
  {name:'Officina 3',pos:[-64,.92,21],yaw:.186,pitch:.104,short:'Service due',kind:'Hangar · Freight'},
  {name:'Bar Folle',pos:[64,.92,32],yaw:-.091,pitch:.076,short:'A quick espresso',kind:'Counter · Terrace'},
  {name:'Rettilineo',pos:[-straight,.92,168.43],yaw:0,pitch:.031,short:'Three hundred metres',kind:'Drag strip · Circuit'},
  {name:'Salto lungo',pos:[0,.92,-36],yaw:0,pitch:.099,short:'The long jump',kind:'Takeoff · Landing'},
  {name:'Discesa',pos:[basinX,top+.92,139],yaw:0,pitch:-.177,short:'No snow required',kind:'Downhill · Bowl'},
  {name:'La Vasca',pos:[113,.92,-51],yaw:-.49,pitch:-.085,short:'Proof of buoyancy',kind:'Basin · Diving board'},
  {name:'Radio Campo',pos:[53,.92,-53],yaw:0,pitch:.242,short:'Off the air',kind:'Relay · Control room'},
  {name:'Air mail',pos:[-29.95,.92,120.52],yaw:-.921,pitch:-.049,short:'Posta Lenta',kind:'Mail biplane · Grass strip'},
]

// Distance from the centre of the asphalt ribbon. The straights are flat
// through the start gates and the road rolls into a 15 degree cant on bends.
export function circuit(x:number,z:number) {
  return Math.hypot(Math.max(0,Math.abs(x)-bendX),Math.max(0,Math.abs(z)-bendZ))-apex
}

export function tank(x:number,z:number) {
  const a=Math.abs(x-basinX)-21,b=Math.abs(z+103)-34
  return Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b))-10
}

export function lane(t:number) {
  return -314+85*(1-t)*Math.exp(-t*3)+9.23*Math.sin(t*Math.PI*2)
}

export function borough(x:number,z:number) {
  const r=Math.hypot((x+87)/47,(z+314)/24)
  return smooth(2.46,.94,r)
}

function heights(x:number,z:number) {
  const a=Math.abs(x),b=Math.abs(z),d=circuit(x,z)
  const corner=smooth(136,198,a)*smooth(168,215,b)
  const banking=Math.max(0,d+15.2)*.274*corner*(1-smooth(15,35,d))
  if(d>18) {
    const hills=noise(x*.0082+27,z*.0123+4)
    const orchard=noise(x*.021,z*.024)
    const rough=noise(x*.054,z*.048)+.5*noise(x*.16,z*.15)
    const crest=smooth(18,134,d)
    let y=banking+(36+51*hills+13*orchard+3.1*rough)*crest
    y=Math.max(banking,y)
    if(z< -202) {
      const t=Math.max(0,Math.min(1,(-x+138)/225))
      const trail=smooth(23,6.8,Math.abs(z-lane(t)))*smooth(-.06,.02,(-x+138)/225)*smooth(1.37,.94,(-x+138)/225)
      const road=smooth(.122,.956,t)*38.5
      const town=borough(x,z)
      y=y*(1-trail)+road*trail
      y=y*(1-town)+38.5*town
    }
    return banking+(y-banking)*smooth(18,35,d)
  }
  if(Math.abs(x-basinX)>56||z>32||z< -163)return banking
  const tankD=tank(x,z)
  const depth=8.85*Math.min(smooth(.28,-11.72,tankD),smooth(-151,-129,z))
  const lateral=Math.abs(x-basinX)
  const side=smooth(9.81,31,lateral)
  const dip=smooth(26,-2,z)*smooth(-39,-17,z)
  const bowl=-3.37*dip*(1-side)
  const wall=3.63*side*smooth(38,30,lateral)*smooth(29,13,z)*smooth(-47,-30,z)
  const lip=1.38*smooth(-19,-38,z)*smooth(-50,-39,z)*smooth(31,13,lateral)
  return bowl+wall+lip-depth
}

const pitch=3,n=half*2/pitch,side=n+1
const model=new Float32Array(side*side)
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)model[j*side+i]=heights(i*pitch-half,j*pitch-half)

// Match the diagonal shared by the rendered triangles and the road collider.
export function height(x:number,z:number) {
  const a=Math.max(0,Math.min(n,(x+half)/pitch))
  const b=Math.max(0,Math.min(n,(z+half)/pitch))
  const i=Math.min(n-1,Math.floor(a)),j=Math.min(n-1,Math.floor(b))
  const u=a-i,v=b-j,k=j*side+i
  return u+v<=1?model[k]*(1-u-v)+model[k+1]*u+model[k+side]*v
    :model[k+side+1]*(u+v-1)+model[k+1]*(1-v)+model[k+side]*(1-u)
}

export const takeoff=(z:number)=>.006+14*Math.max(0,Math.min(1,(-68-z)/46))**2
export function slope(z:number) {
  return .011+(top-.011)*smooth(26,116,z)
}
