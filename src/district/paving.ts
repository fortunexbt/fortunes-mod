import { MeshStandardMaterial, type IUniform } from 'three'
import { noise } from '../scenery/noise'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import { type Canvas, type Estate, turn } from './estate'

// Shared coordinates for the ground, planting, traffic paint and street map.
type Strip=[x:number,z:number,width:number,depth:number]
const roads:Strip[]=[
  [-7,-358,14,716],[-358,34,204,13],[-73,34,431,13],[-358,-66,716,12],
  [-358,-161,716,15],[-358,151,716,14],[-358,253,716,13],
  [-358,-267,716,13],[-167,-358,13,716],[149,-358,14,716],
  [-266,-358,12,716],[257,-358,12,716],[52,-150,11,308],
  [-63,-66,10,106],[-54,-153,9,92],[-172,99,148,9],[-159,-10,101,9],
]
const yards:Strip[]=[
  [-54,-32,45,63],[-14,-38,30,75],[12,-34,33,65],
  [-29,43,59,103],[64,-54,44,74],[62,-12,50,24],
  [-97,-136,60,65],[-39,-86,65,41],[-28,-148,65,61],
  [-170,-53,43,38],[77,65,49,66],[162,32,49,37],[-239,28,40,47],
  [-111,100,81,39],[65,-147,69,67],[-96,-238,75,47],
]
const walks:Strip[]=[
  [7.03,-135,4.14,168],[-11.25,-44,4.24,78],
  [-73,31.12,222,2.88],[-73,47,222,3.01],
  [63,12,47,2.44],[84.3,11,5.46,21],[-69,20,19,3.2],
  [41,-37,4.55,67],[44,12,8,3.01],[44,-27,9,2.66],
  [-54,-34,101,2.76],[-121,-67,6,53],[-165,96,217,3.14],
  [-116,62,7,15],[-149,63,77,2.88],[-150,-24,74,2.91],
]
const parks:Strip[]=[
  [-49.4,16.3,19.6,4.36],[-23.7,16.3,9.7,4.36],
  [12.4,9.56,6.21,17.33],[30,11.86,12.41,12.23],
  [-49.22,-31.79,4.18,26.8],[-48.7,-29.64,36.3,4.4],
]
function inside(x:number,z:number,areas:Strip[]) {
  return areas.some(([a,b,w,h])=>x>a&&x<a+w&&z>b&&z<b+h)
}
export function verge(x:number,z:number) {
  return inside(x,z,parks)||(!inside(x,z,roads)&&!inside(x,z,yards)&&!inside(x,z,walks))
}

function blot(c:Canvas,x:number,y:number,rx:number,ry:number,fill:string) {
  c.save()
  c.translate(x,y)
  c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,fill)
  g.addColorStop(1,'#382c1e00')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function layout(c:Canvas,map:boolean) {
  const rand=randomSequence(9222)
  const rect=(x:number,z:number,w:number,d:number,fill:string)=>{
    c.fillStyle=fill
    c.fillRect(x,z,w,d)
  }
  rect(-360,-360,720,720,map?'#778570':'#939057')
  for(let i=0;i<(map?570:2260);i++) {
    const color=map?(i%3?'#384b4229':'#c7c38830'):(i%3?'#44371a42':'#a2aa4d77')
    blot(c,rand()*720-360,rand()*720-360,6+rand()*39,8+rand()*32,color)
  }
  if(!map) {
    // Mown football pitches retain a few washed-out stripes.
    for(let i=0;i<11;i++)rect(-133,2+i*5.48,42,5.48,i%2?'#47553043':'#77783953')
  }
  for(const [x,z,w,d] of yards)rect(x,z,w,d,map?'#888b83':'#989791')
  for(const [x,z,w,d] of roads) {
    const horizontal=w>d
    rect(x-1.6,z-1.6,w+3.2,d+3.2,map?'#a7a998':'#a5a295')
    rect(x-.22,z-.22,w+.44,d+.44,map?'#75796f':'#595952')
    rect(x,z,w,d,map?'#525d60':'#777973')
    if(!map) {
      const n=Math.floor(Math.max(w,d)/5)
      for(let j=0;j<n;j++) {
        const a=horizontal?x+j*5:x+w/2,b=horizontal?z+d/2:z+j*5
        rect(a,b,horizontal?2.54:.17,horizontal?.17:2.54,'#dedacccc')
        for(const s of [-1,1]) {
          const ox=horizontal?0:(w*.5-.48)*s,oz=horizontal?(d*.5-.48)*s:0
          rect(a+ox,b+oz,horizontal?5:.14,horizontal?.14:5,'#c7c7b99b')
        }
      }
    }
  }
  for(const [x,z,w,d] of walks) {
    rect(x,z,w,d,map?'#b8b8a7':'#beb9aa')
    if(map)continue
    for(let i=0;i<w;i+=1.46)rect(x+i,z,.048,d,'#615a4f83')
    for(let j=0;j<d;j+=1.46)rect(x,z+j,w,.048,'#514c4385')
  }
  for(const [x,z,w,d] of parks) {
    rect(x-.161,z-.161,w+.322,d+.322,map?'#b2aa90':'#c6c1af')
    rect(x,z,w,d,map?'#69794d':'#777547')
  }
  if(map)return
  const path=(p:number[],width:number,tint:string)=>{
    c.beginPath()
    c.strokeStyle=tint
    c.lineWidth=width
    c.moveTo(p[0],p[1])
    for(let n=2;n<p.length;n+=2)c.lineTo(p[n],p[n+1])
    c.stroke()
  }
  // Old zebra crossings, a taxi rank and a bent taxi-bay outline.
  for(const z of [-38.67,4.18,29.24,51.58,-143]) {
    for(let j=0;j<14;j++) {
      const x=-6.93+j
      rect(x,z,.55,2.8,'#e1ddcbd6')
      for(let n=0;n<12;n++)rect(x+rand()*.45,z+rand()*2.57,.14,.12+rand()*.32,'#67685f94')
    }
    rect(-6.3,z+3.97,6.4,.33,'#cfccbbce')
  }
  for(let i=0;i<12;i++) {
    const x=-48+i*3.07
    if(i===6||i===5)continue
    path([x,8.64,x,14.23,x+.78,14.23],.101,'#e0dbcbeb')
  }
  path([11,23.68,8.31,20.72,8.31,9.77,11,6.62],.142,'#c69844d7')
  for(let j=0;j<7;j++)path([9.11,9.53+j*1.83,10.48,10.86+j*1.83],.136,'#c59848e5')
  for(const s of [-1,1]) {
    rect(s*6.79-.14,-44,.28,88,'#40392963')
    for(let n=0;n<12;n++)blot(c,s*(6.43+rand()),rand()*88-44,.7+rand(),1+rand()*7,'#40352485')
  }
  for(let i=0;i<95;i++) {
    const x=rand()<.52?rand()*11-5.5:rand()*94-48
    const z=rand()*117-70,w=.51+rand()**2*4.2,d=.3+rand()**2*2.52
    if(verge(x+w/2,z+d/2))continue
    rect(x-.045,z-.045,w+.09,d+.09,'#423d365f')
    rect(x,z,w,d,i%2?'#504f4b77':'#a6a19569')
    for(let j=0;j<32;j++)rect(x+w*rand(),z+d*rand(),.08+rand()*.11,.07,'#3f372d4b')
  }
  // Tar snakes follow the failed edges of the asphalt repairs.
  for(let i=0;i<429;i++) {
    let a=rand()*150-77,b=rand()*150-89
    if(verge(a,b))continue
    const points=[a,b],angle=rand()*turn
    for(let j=0;j<3+rand()*29;j++) {
      a+=Math.cos(angle)*.35+rand()*.55-.28
      b+=Math.sin(angle)*.35+rand()*.55-.28
      points.push(a,b)
      if(rand()<.24)path([a,b,a+rand()-.5,b+rand()-.5],.038,'#221f1c99')
    }
    path(points,.025+rand()*.06,'#342c248e')
  }
  for(let i=0;i<1250;i++) {
    const x=rand()*284-142,z=rand()*306-151
    blot(c,x,z,.52+rand()*4,.41+rand()*6.41,'#29271e30')
    if(i%4===0) {
      for(let n=0;n<12;n++) {
        const r=.043+rand()**4*.411
        blot(c,x+rand()*1.34,z+rand()*1.52,r,r*.79,'#28211bc3')
      }
    }
  }
  for(let i=0;i<135;i++) {
    const x=rand()*11-5.5,z=rand()*94-54
    for(const s of [-1,1])path([x,z,x+.06,z+rand()*29],.047+rand()*.19,s<0?'#161c1b1b':'#c6c4a916')
  }
  for(let i=0;i<14;i++) {
    const x=rand()*41-27,z=rand()*52-20,a=rand()*turn,d=4+rand()*19
    for(const s of [-1,1]) {
      c.beginPath()
      c.arc(x,z,d+s*.86,a,a+.26+rand()*2.03)
      c.lineWidth=.2
      c.strokeStyle='#2629283b'
      c.stroke()
    }
  }
  // The goal mouths and footpaths lose their topsoil long before the pitch.
  for(const z of [1.32,61.32]) {
    blot(c,-112,z,7.36,5.73,'#694631ee')
    for(let i=0;i<36;i++) {
      const px=-112+(rand()-.5)*8.34,pz=z+(rand()-.41)*5.273
      blot(c,px,pz,.31+rand()*1.17,.23+rand()*.78,rand()<.48?'#7048328c':'#ad8856a3')
    }
  }
  for(const [x,z,w,d] of parks) {
    for(let i=0;i<83;i++) {
      const px=x+w*rand(),pz=z+d*rand(),r=.114+rand()**3*1.225
      blot(c,px,pz,r,r*.75,rand()<.44?'#533e1cd4':'#baa3619b')
    }
  }
  for(const [x,z,s] of [[-88,132.54,-1],[103,71.179,1]]) {
    for(let i=0;i<6;i++) {
      const cx=x+(i-2.5)*4.125
      for(const dx of [-.84,.84])path([cx+dx,z,cx+dx,z+s*(5.6+rand()*2.2)],.253,'#342c2351')
      for(let j=0;j<21;j++) {
        const px=cx+rand()*2.38-1.19,pz=z+(rand()*5.13+1.063)*s
        const r=.161+rand()**3*1.127
        blot(c,px,pz,r,r*.75,rand()<.26?'#423329af':'#2f261c77')
      }
      if(i)path([cx-2.06,z+s*4.62,cx-2.06,z+s*10.177,cx-1.33,z+s*10.177],.191,'#ece9d4ae')
    }
  }
  for(const [x,z,w,d] of [[-48.11,-25.15,36.16,23.44],[14.04,-11.27,29.06,19.1],
    [13.52,10.96,4.14,2.77],[-19.08,8.49,6.41,1.99],[-55.5,-53.23,42.17,16.22]]) {
    for(let i=1;i<=13;i++) {
      const a=i/13
      rect(x-a,z-a,w+2*a,d+2*a,'#1c1b170d')
    }
  }
}

function aggregate() {
  const n=512,c=paintContext(n),out=c.createImageData(n,n),rand=randomSequence(432)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const k=(y*n+x)*4
    const a=194+noise(x/64,y/64,7)*15+noise(x/16,y/16,31)*15+noise(x/4,y/4,127)*21
    const v=a+rand()*41-(rand()<.091?rand()*94:0)
    out.data[k]=v
    out.data[k+1]=v
    out.data[k+2]=v-3
    out.data[k+3]=255
  }
  c.putImageData(out,0,0)
  for(let i=0;i<31;i++) {
    const x=rand()*n,y=rand()*n
    for(let j=0;j<32;j++) {
      c.fillStyle=rand()<.43?'#362d237e':'#f6eed994'
      c.fillRect(x+(rand()-.5)*17,y+(rand()-.5)*21,rand()*2.1,rand()*1.76)
    }
  }
  return textureOf(c)
}

export function terrainFinish(wet:IUniform<number>) {
  const n=2048,c=paintContext(n)
  c.scale(n/720,n/720)
  c.translate(360,360)
  layout(c,false)
  const base=textureOf(c,false)
  const near=paintContext(n)
  near.scale(n/128,n/128)
  near.translate(64,64)
  layout(near,false)
  const close=textureOf(near,false)
  const fine=aggregate()
  fine.repeat.set(139,139)
  const mat=new MeshStandardMaterial({map:fine,bumpMap:fine,bumpScale:.023,vertexColors:true,roughness:.89})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.streetPlan={value:base}
    shader.uniforms.streetDetail={value:close}
    shader.uniforms.wet=wet
    shader.fragmentShader=`uniform sampler2D streetPlan;uniform sampler2D streetDetail;uniform float wet;\n${shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 st = vMapUv/139.;
        vec3 paving = texture2D(streetPlan,st).rgb;
        vec2 place=(st-.5)*vec2(720.,-720.);
        float nearRoad=1.-smoothstep(59.,63.9,max(abs(place.x),abs(place.y)));
        paving=mix(paving,texture2D(streetDetail,(st-.5)*5.625+.5).rgb,nearRoad);
        bool inShop=place.x>=-48.1&&place.x<=-11.9&&place.y> -25.1&&place.y< -1.623;
        bool inFlat=place.x>14.1&&place.x<43.12&&place.y> -11.42&&place.y<7.8;
        if(inShop||inFlat) {
          vec2 tiling=place*(inShop?2.16:2.86);
          vec2 id=floor(tiling);
          vec2 joint=abs(fract(tiling+.5)-.5);
          float seam=smoothstep(.002,.021+fwidth(tiling.x)*.31,min(joint.x,joint.y));
          float chess=mod(id.x+id.y,2.);
          vec3 tile=inShop?mix(vec3(.535,.516,.421),vec3(.417,.433,.36),chess):mix(vec3(.297,.248,.18),vec3(.239,.199,.15),chess);
          paving=tile*(.68+.32*seam);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77),.74);
        }
        float turf = smoothstep(.015,.058,paving.g-paving.b);
        vec3 grit = texture2D(map,vMapUv*.1271).rgb;
        if(abs(place.x+112.)<21.&&abs(place.y-31.3)<31.) {
          vec2 absPos=abs(place-vec2(-112.,31.3));
          float edge=max(absPos.x-20.5,absPos.y-30.);
          float marking=min(abs(edge),min(abs(length(absPos)-7.2),absPos.y));
          if(absPos.y>20.)marking=min(marking,abs(max(absPos.x-9.17,20.18-absPos.y)));
          float chalk=(1.-smoothstep(.043,.106+min(.19,fwidth(place.y)*.15),marking));
          float fade=smoothstep(.22,.66,grit.r)*smoothstep(.3,.55,diffuseColor.g);
          paving=mix(paving,vec3(.69,.634,.43),chalk*fade*.91);
        }
        float puddle = (1.-turf)*smoothstep(.26,.64,grit.r)*wet;
        diffuseColor.rgb *= paving * mix(vec3(1.02),grit*1.67,.31) * (1.-puddle*.46);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(inShop?.52:.87,.111,puddle);`)}`
  }
  return mat
}

export function streetMap(city:Estate) {
  const n=1024,c=paintContext(n)
  c.scale(n/720,n/720)
  c.translate(360,360)
  layout(c,true)
  for(const {x,z,w,d,kind} of city.plans) {
    c.fillStyle='#19212566'
    c.fillRect(x-w*.5+2,z-d*.5+2,w,d)
    c.fillStyle=kind==='pool'?'#598888':kind==='yard'?'#a0927d':'#c1baa9'
    c.fillRect(x-w*.5,z-d*.5,w,d)
    c.lineWidth=.72
    c.strokeStyle='#504f48'
    c.strokeRect(x-w*.5,z-d*.5,w,d)
  }
  c.lineWidth=.92
  c.strokeStyle='#d5d9bb'
  c.fillStyle='#748756'
  c.fillRect(-132.5,1.3,41,60)
  c.strokeRect(-132.5,1.3,41,60)
  c.strokeRect(-132.5,1.3,41,30)
  c.beginPath()
  c.arc(-112,31.3,7.23,0,turn)
  c.stroke()
  for(const [x,z,r] of [[-8.6,-194.6,4.2],[20.6,-208,4.2],[36,-220.6,4.2],[-55,-204,19.7]]) {
    c.fillStyle=r>5?'#969486':'#875a48'
    c.strokeStyle='#58584e'
    c.beginPath()
    c.arc(x,z,r,0,turn)
    c.fill()
    c.stroke()
    c.fillStyle='#5e6057'
    c.beginPath()
    c.arc(x,z,r*.57,0,turn)
    c.fill()
  }
  c.setLineDash([2.4,2.4])
  c.lineWidth=1.42
  c.strokeStyle='#d1c9a9'
  for(const x of [-5.91,5.91]) {
    c.beginPath()
    c.moveTo(x,45)
    c.lineTo(x,146)
    c.stroke()
  }
  return c.canvas
}
