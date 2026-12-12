import * as T from 'three'
import { Kit, type P, pi, sides, tau } from '../objects/kit'
import { graphite, ink, paint, rand, zinc } from '../objects/surfaces'
import type { Person } from '../sim/people'
import { Stitch, bell, clamp, ease, mix, profile, type UV } from './mesh'

// Anatomical sections, in the coordinates of the front/profile reference pair.
// Height, half breadth, central plane, temple, occiput and projection of the nose.
const skull = [
  [19,5,938,956,978,0],[24,44,898,953,1033,0],[33,82,858,951,1084,0],
  [52,112,827,954,1124,0],[76,137,803,963,1156,0],[105,156,784,971,1181,0],
  [142,177,765,978,1206,0],[182,189,755,982,1226,0],[219,192,742,985,1236,0],
  [236,189,742,986,1239,3],[251,184,758,985,1240,11],[270,180,768,982,1239,24],
  [290,174,773,981,1235,44],[311,166,775,982,1231,63],[332,159,772,981,1224,78],
  [353,154,767,979,1215,83],[369,152,763,976,1209,85],[379,150,760,974,1206,81],
  [391,148,754,971,1198,64],[399,147,748,970,1191,11],[405,146,743,967,1184,0],
  [421,143,736,958,1169,0],[442,137,737,940,1141,0],[451,132,739,934,1117,0],
  [460,128,742,929,1091,0],[470,123,748,922,1061,0],[482,114,755,911,1022,0],
  [502,103,750,887,986,0],[519,87,750,854,940,0],[535,63,757,821,875,0],
  [544,38,773,805,837,0],[548,6,794,800,807,0],
]
const workerRows = [
  [19,10],[55,38],[110,92],[170,149],[220,205],[251,238],[270,256],[281,271],
  [293,278],[332,305],[368,343],[391,364],[407,383],[435,417],[450,436],
  [468,451],[495,505],[524,544],[548,564],
]
const eyeX=74
const featureRows=[
  19,22,26,32,41,52,64,78,94,112,131,150,168,184,198,211,221,229,236,242,
  248,253,258,263,278,283,288,295,302,312,322,331,340,349,356,363,370,376,
  383,389,394,397,399,401,404,411,418,425,431,436,440,443,447,449,451,454,458,
  462,467,473,480,489,500,509,518,526,534,540,545,548,
]
const halfFace=[0,5,10,15,20,25,30,35,39,44,49,54,59,64,69,74,79,84,89,94,99,104,109,115,121,128,135,142,149,156,162,168,173,177,180]
const columns=[...halfFace.slice(1).reverse().map(x=>-x),...halfFace]

function eyeCurve(x:number) {
  const u=(Math.abs(x)-eyeX)/35
  const iris=Math.max(0,1-u*u)
  return [272.1-1.3*u-10.2*iris**.71,272.1-1.3*u+8.8*iris**.83,iris]
}
function mouthCurve(x:number) {
  const t=x/59
  return 450+1.1*Math.sin(t*5)+3.6*t*t
}
function mandible(x:number) {
  return Math.max(0,1-(x/59)**2)**.64
}
function rowAt(x:number,row:number) {
  const a=Math.abs(x)
  if(row>=248 && row<=295 && a>=39 && a<=109) {
    const [top,base]=eyeCurve(x)
    if(row<=263)return mix(242,top,(row-242)/21)
    return mix(base,302,(row-278)/24)
  }
  if(row>=431&&row<=473&&a<74) {
    const neutral=mouthCurve(x)
    const gap=mandible(x)*.92
    const y=row<=449 ? mix(425,neutral-gap,(row-425)/24) : mix(neutral+gap,480,(row-451)/29)
    return mix(y,row,ease(59,74,a))
  }
  return row
}
function blinkDepth(x:number,y:number) {
  const dx=Math.abs(x)-eyeX
  return 767+dx*.42+.0138*(dx*dx+(y-270)**2)
}
function relief(x:number,y:number) {
  const a=Math.abs(x)
  const [w,plane,temple,,nose]=profile(skull,y)
  const u=clamp(a/w)
  let z=plane+(temple-plane)*(1-Math.sqrt(1-u*u))
  const fade=1-ease(.8,1,u)
  const bridge=17+bell(y-369,33)*15
  const orbital=bell(a-73,46)*bell(y-269,29)
  const brow=bell(a-72,49)*bell(y-237,18)
  const cheek=bell(a-100,47)*bell(y-327,53)
  const noseWing=bell(a-28,16)*bell(y-378,19)
  const groove=bell(a-39-.34*(y-389),6)*bell(y-413,39)
  const lip=bell(a,51)*bell(y-448,26)
  const fold=bell(a-53,15)*bell(y-447,13)
  z+=fade*(10*orbital-13*brow-20*cheek-nose*bell(a,bridge)-22*noseWing+4*groove-6*lip+4*fold)
  z+=3.1*bell(x,5)*bell(y-419,13)
  z+=8*bell(y-451,5.4)*bell(a,48)*fade
  const socket=bell((a-eyeX)/46,1.31)*bell(y-270,40)
  if(socket>.33)z=Math.min(z,blinkDepth(x,y)-1.3)
  return z
}
function surprise(x:number,y:number,z:number,row:number):P {
  const a=Math.abs(x)
  const jaw=ease(418,479,y)*(1-ease(50,165,a))
  const slack=mandible(x)
  const lip=row<=449?-9.2*ease(420,449,y):mix(62,41,ease(451,504,y))
  const [,,socket]=eyeCurve(x)
  let lift=0
  if(row<=263)lift=-14.1*socket**.64*ease(185,245,y)
  else if(row>=278)lift=9.6*socket**.8*(1-ease(274,307,y))
  lift-=bell(a-74,65)*bell(y-225,34)*13
  const lower=mix(jaw*40,lip,slack)
  return [
    x*(1-.042*bell(y-452,58)*bell(x,72)),
    y+lower+lift,
    z+12*jaw+5.4*bell(a-60,24)*bell(y-454,38)-3*socket*bell(y-240,30),
  ]
}
class Studio {
  worker:boolean
  constructor(person:Person) {
    this.worker=person==='foreman'
  }
  world(x:number,y:number,z:number):P {
    const f=this.worker?1.025:1
    return [-x*.000462*f,(293-y)*.000476,(z-970)*.000414]
  }
  v(y:number) { return this.worker ? 627+profile(workerRows,y)[0]:y }
  uv(x:number,y:number):UV {
    const a=Math.abs(x)
    const center=this.worker?322:324+4.4*bell(y-385,78)
    const skew=this.worker?1.085:1
    const s=mix(skew,1,ease(90,168,a))
    const crown=1-ease(50,148,y)
    return [center+x*s*(1-.12*crown)-7*crown,this.v(Math.max(34,y))]
  }
}

function skullMesh(s:Studio) {
  const skin=new Stitch('skin')
  let previous:number[]=[]
  for(const row of featureRows) {
    const [w,,side,back]=profile(skull,row)
    const loop:number[]=[]
    for(const basis of columns) {
      const t=Math.abs(basis)
      const core=Math.min(w*.8,109)
      const x=Math.sign(basis)*(t<=109?t*core/109:core+(t-109)/71*(w-core))
      const y=rowAt(x,row)
      const z=relief(x,y)
      const uv=s.uv(x,y)
      let blend=ease(844,946,z)
      if(y<155)blend=ease(.67,.961,t/180)
      if(y>432)blend=ease(.68,.95,t/180)*(.95-.62*ease(470,530,y))
      if(t===180)blend=1
      const sideU=s.worker?mix(z,z-19,ease(290,423,y)):z
      const profileU=mix(sideU,960,ease(930,995,z)*.4*bell(y-349,80))
      const [x2,y2,z2]=surprise(x,y,z,row)
      const lid=bell(Math.abs(x)-eyeX,35)*bell(y-265,19)
      const edge=1-.055*ease(.82,1,t/180)-.2*lid
      loop.push(skin.point(s.world(x,y,z),uv,[profileU,s.v(Math.max(y,38))],blend,edge,s.world(x2,y2,z2)))
    }
    const rearSegments=25
    for(let i=1;i<rearSegments;i++){
      const a=i*pi/rearSegments
      const x=w*Math.cos(a),z=side+(back-side)*Math.sin(a)
      const crown=1-ease(54,128,row)
      const sideY=s.v(Math.max(row,36)+crown*(14+12*Math.sin(a)))
      // Tuck the far projection inside the hairline, away from the neutral backdrop.
      const u=z-Math.sin(a)*((s.worker?25:14)+crown*29)
      const earZone=1-ease(.78,1.3,Math.hypot((u-1047)/82,(row-348)/97))
      const neckZone=ease(384,446,row)*ease(1007,1122,u)
      const replacement:UV=neckZone>.52?
        [989+.52*(u-1113),s.v(453+Math.max(0,row-415)*.44)]:
        [1140+.19*(u-1041),s.v(Math.min(412,row+7))]
      const shade=.945-.18*ease(325,445,row)
      loop.push(skin.point(s.world(x,row,z),replacement,[u,sideY],1-Math.max(earZone,neckZone),shade))
    }
    if(!previous.length)skin.cap(loop)
    if(previous.length)skin.join(previous,loop,true,false,i=>{
      if(i>=columns.length-1)return false
      const m=Math.abs((columns[i]+columns[i+1])*.5)
      return (row===278&&m>=39&&m<=109)||(row===451&&m<59)
    })
    previous=loop
  }
  skin.cap(previous,true)
  return skin.finish()
}

function irisTexture(worker:boolean) {
  const n=192, pixels=new Uint8Array(n*n*4), rnd=rand(481)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const dx=(x/n-.5)*79,dy=(y/n-.5)*92
    const r=Math.hypot(dx,dy),t=Math.atan2(dy,dx)
    const ray=Math.sin(t*47+Math.sin(t*18)*3)+.36*Math.sin(t*87+r*.4)
    const edge=ease(8,41,r)
    const upper=ease(0,20,dy)
    const corner=ease(7,35,Math.abs(dx))
    const lid=27*ease(3,14,Math.abs(dy))+21*upper
    let red=169-35*edge-lid-19*corner,green=153-42*edge-lid-23*corner,blue=143-50*edge-lid-24*corner
    if(r<14.8) {
      const line=1+ray*.15+rnd()*.14
      const f=line*(1-.57*ease(11.5,14.4,r))
      red=(worker?93:90)*f
      green=(worker?63:102)*f
      blue=(worker?39:102)*f
      if(r<6.95){red=15;green=14;blue=16}
    }
    if(Math.hypot(dx+3,dy-4)<1.9||Math.hypot(dx-4,dy-3)<.8) {
      red=green=blue=252
    }
    const i=4*(y*n+x)
    pixels[i]=Math.min(255,red)
    pixels[i+1]=Math.min(255,green)
    pixels[i+2]=Math.min(255,blue)
    pixels[i+3]=255
  }
  const map=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function eyes(s:Studio) {
  const pos:number[]=[],uv:number[]=[],indices:number[]=[]
  for(const side of sides) {
    const start=pos.length/3,cols=24,rows=18
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      const x=side*eyeX+(u-.5)*77,y=270+(v-.5)*80
      pos.push(...s.world(x,y,blinkDepth(x,y)+.7))
      uv.push(u,(.5-v)*80/92+.501)
      if(i<cols&&j<rows){
        const a=start+j*(cols+1)+i,b=a+cols+1
        indices.push(a,b,a+1,a+1,b,b+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const material=new T.MeshStandardMaterial({map:irisTexture(s.worker),roughness:.27,metalness:0})
  material.name='cornea'
  return new T.Mesh(g,material)
}

function mouth(s:Studio) {
  const inner=new Stitch('skin')
  const cavity:UV=[320,455],enamel:UV=[213,601]
  function oralVertex(x:number,v:number,depth:number,shade:number,tooth=false) {
    const y=mouthCurve(x), a=mandible(x)
    const z=relief(x,y)+depth
    const upper=surprise(x,y-a,z,449), lower=surprise(x,y+a,z,451)
    const tx=mix(upper[0],lower[0],v),ty=mix(upper[1],lower[1],v)
    const tz=mix(upper[2],lower[2],v)+Math.sin(pi*clamp(v))*5
    const close=s.world(x,y+(v-.5)*(tooth?.23:6),z)
    return inner.point(close,cavity,enamel,tooth?1:0,shade,s.world(tx,ty,tz))
  }
  let previous:number[]=[]
  for(const v of [-.2,0,.13,.35,.54,.69,.8,.91,1,1.2]) {
    const row:number[]=[]
    for(let i=-22;i<=22;i++) {
      const x=i*3.1
      const shade=.057+.39*bell(v-.77,.14)*bell(x,39)+.062*v
      row.push(oralVertex(x,v,7,shade))
    }
    if(previous.length)inner.join(previous,row)
    previous=row
  }
  for(const lower of [false,true]) {
    const bounds=lower?[-46,-37,-27,-14,-2,11,24,36,45]:[-51,-42,-30,-16,1,17,31,42,51]
    for(let j=1;j<bounds.length;j++) {
      const left=bounds[j-1],right=bounds[j],cx=(left+right)*.5
      const length=(lower?.145:.186)+.019*Math.sin(j*4.63)-.045*ease(20,50,Math.abs(cx))
      let outer:number[]=[]
      for(const r of [0,.35,.76,.95,1]){
        const row:number[]=[]
        for(const u of [0,.06,.27,.68,.94,1]) {
          const t=lower?1-r:r
          const rounded=ease(.73,1,t)*Math.abs(2*u-1)**3
          const x=mix(left+.17,right-.17,u)
          const line=.018+length*t-.029*rounded
          const v=lower?1-line:line
          const light=(lower?.58:1.04)*(.48+.48*ease(0,.64,t))*(1-.37*ease(23,47,Math.abs(x)))
          const intensity=light*(.74+.26*Math.sin(pi*u))*(1-.26*rounded)
          row.push(oralVertex(x,v,3.8+1.6*rounded,intensity,true))
        }
        if(outer.length)inner.join(outer,row)
        outer=row
      }
    }
  }
  return inner.finish()
}

function skinMaterialForEars(original:T.MeshStandardMaterial) {
  const copy=original.clone()
  copy.onBeforeCompile=original.onBeforeCompile
  copy.side=T.DoubleSide
  return copy
}
function ears(s:Studio) {
  const skin=new Stitch('skin')
  const earProfile=[[0,0],[.18,-4],[.32,2],[.49,11],[.65,7],[.78,14],[.9,17],[1,8],[1.015,-3],[.97,-11],[.81,-18],[.52,-25],[.18,-32],[0,-37]]
  for (const side of sides) {
    let previous:number[]=[]
    for(const [r,raise] of earProfile) {
      const row:number[]=[]
      for(let j=0;j<28;j++) {
        const a=j*tau/28
        const dy=Math.cos(a)*r, dx=Math.sin(a)*r
        const y=347+80*dy
        const z=1052+53*dx*(1-.14*dy)-17*dy
        const x=side*(166+17*dx-10*dy+raise)
        const u=(s.worker?1057:1052)+51*dx*(1-.09*dy)-15*dy
        const v=(s.worker?967:344)+79*dy
        const reverse:UV=[952+26*dx,(s.worker?627:0)+408+37*dy]
        row.push(skin.point(s.world(x,y,z),[u,v],reverse,ease(-3,-17,raise),1-.14*ease(.9,1.04,r)))
      }
      if(previous.length)skin.join(previous,row,true,side===1)
      previous=row
    }
  }
  const node=skin.finish()
  node.material=skinMaterialForEars(node.material)
  return node
}

function helmet() {
  const k=new Kit()
  const yellow=paint(0xdfa71d)
  const dome=new Stitch('cloth')
  let previous:number[]=[]
  for(const [h,r,v,back] of [
    [.155,.004,16,16],[.153,.03,19,21],[.144,.061,24,30],[.129,.078,30,39],
    [.108,.09,36,51],[.089,.096,43,61],[.062,.1,51,74],[.045,.099,54,76],
  ]) {
    const row:number[]=[]
    for(let j=0;j<44;j++){
      const a=(j/44-.25)*tau,u=Math.sin(a),c=Math.cos(a)
      const reach=r*405
      const p:P=[-u*r,h,.008-c*r*1.083]
      row.push(dome.point(p,[1000+reach*u,v],[1405-reach*u,back],ease(.35,-.35,c),1.24))
    }
    if(previous.length)dome.join(previous,row,true)
    else dome.cap(row)
    previous=row
  }
  dome.cap(previous,true)
  const cap=dome.finish()
  const mat=cap.material.clone()
  mat.onBeforeCompile=cap.material.onBeforeCompile
  mat.roughness=.43
  mat.metalness=.08
  cap.material=mat
  k.orb(yellow,[0,.05,-.009],[.11,.008,.132],[.024,0,0],32)
  k.orb(ink,[0,.044,-.009],[.106,.004,.127],[.024,0,0],30)
  const strap:P[]=[]
  for(let n=0;n<=12;n++){
    const a=pi*(n/12-.5)
    strap.push([.092*Math.sin(a),.035-.011*Math.cos(a),.017+.101*Math.cos(a)])
  }
  k.path(graphite,strap,.007,24,6)
  k.box(ink,[0,.023,.118],[.057,.025,.012],.006)
  k.box(graphite,[0,.023,.125],[.048,.018,.006],.003)
  k.pole(ink,[0,.023,.127],[0,.023,.133],.0125,.0118,16)
  k.pole(zinc,[0,.023,.133],[0,.023,.135],.005,.0046,8)
  for(const side of sides){
    const x=side*.028
    k.path(yellow,[[x,.055,-.095],[x,.096,-.086],[x,.136,-.057],[x,.155,0],[x,.143,.061],[x,.102,.095],[x,.056,.112]],.0048,28)
    k.pole(zinc,[side*.09,.065,.022],[side*.101,.065,.022],.0042,.0042,8)
    for(let j=0;j<3;j++)k.box(ink,[side*(.097-j*.0006),.075,.006+j*.012],[.004,.0035,.008],.001)
  }
  const group=k.build()
  group.add(cap)
  group.name='Hard hat'
  return group
}

export function buildHead(person:Person) {
  const s=new Studio(person), group=new T.Group()
  group.add(skullMesh(s),eyes(s),ears(s),mouth(s))
  if(s.worker)group.add(helmet())
  return group
}
