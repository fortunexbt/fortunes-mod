import { DoubleSide, MeshLambertMaterial, type CanvasTexture } from 'three'
import { Batch, mix, plus, rect, scale, up } from '../station/build'
import type { Range } from '../station/destruction'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import type { XYZ } from '../world-contract'
import { type Block, type Canvas, type Estate, turn } from './estate'
import { verge } from './paving'
import type { Climate } from './weather'

type Random=()=>number
function leafSpray(c:Canvas,x:number,y:number,r:number,rand:Random) {
  for(let i=0;i<143;i++) {
    const t=rand()*turn,d=Math.sqrt(rand())*r*(i%3?1:1.32)
    const px=x+d*Math.cos(t),py=y+d*Math.sin(t)*.77
    c.fillStyle=['#92915a','#65734a','#818356','#aca569','#778749','#63754a','#949358'][Math.floor(rand()*7)]
    if(i<58)c.fillStyle=rand()<.52?'#31472c':'#49561e'
    c.beginPath()
    c.ellipse(px,py,1+rand()*2.9,1.8+rand()*5.84,t+rand(),0,turn)
    c.fill()
  }
}

function bough() {
  const c=paintContext(512),rand=randomSequence(844)
  const branch=(x:number,y:number,angle:number,len:number,depth:number)=>{
    const nx=x+len*Math.cos(angle),ny=y+len*Math.sin(angle)
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(x+(nx-x)*.64,y+(ny-y)*.34,nx,ny)
    c.lineWidth=.85+depth*1.1
    c.strokeStyle=depth>2?'#514233':'#45432b'
    c.stroke()
    if(depth>0)for(const d of [-1,1])branch(nx,ny,angle+d*(.272+rand()*.5),len*(.69+rand()*.089),depth-1)
    if(depth<2)leafSpray(c,nx,ny,19+rand()*22,rand)
  }
  c.translate(256,439)
  c.scale(.75,.982)
  c.translate(-256,-415)
  for(const a of [-2.341,-1.882,-1.254,-.81])branch(256,415,a,92+rand()*16,4)
  return textureOf(c,false)
}

function grassy() {
  const c=paintContext(256),r=randomSequence(433)
  for(let j=0;j<223;j++) {
    const x=14+r()*228
    const toe=c.canvas.height+r()*8
    const dx=r()*64-32
    const tip=18+r()*189
    c.fillStyle=['#adb166','#b1a260','#716834','#686d31','#97934d','#bda45f'][j%6]
    c.beginPath()
    c.moveTo(x-1.6,toe)
    c.quadraticCurveTo(x-1,(toe+tip)*.5,x+dx,tip)
    c.quadraticCurveTo(x+2,(toe+tip)*.5,x+2,toe)
    c.fill()
    if(r()<.11) {
      c.strokeStyle='#c2ae74'
      c.lineWidth=1.89
      c.beginPath()
      c.moveTo(x+dx,tip)
      c.lineTo(x+dx*1.23,tip-16)
      c.stroke()
    }
  }
  return textureOf(c,false)
}

function foliage(map:CanvasTexture,climate:Climate,grass=false) {
  const mat=new MeshLambertMaterial({map,alphaTest:grass?.384:.448,side:DoubleSide,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    // Both sides of a leaf card represent the same softly shaded crown.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;')
    shader.uniforms.streetTime=climate.time
    shader.uniforms.buffet=climate.gust
    shader.vertexShader=`uniform float streetTime;
      uniform vec4 buffet;\n${shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 delta=position.xz-buffet.xy;
      float pressure=exp(-length(delta)*.22-abs(streetTime-buffet.z)*2.)*buffet.w;
      float lift=uv.y*uv.y;
      float noiseWind=sin(dot(position.xz,vec2(.197,.211))+streetTime*1.418);
      transformed.x+=(noiseWind*.044+sin(streetTime*.823)*.028)*lift;
      transformed.xz+=delta*lift*pressure*.177;
      transformed.y-=lift*pressure*.239;`)}`
  }
  return mat
}

const uv=[0,0,1,0,1,1,0,1]
const horizontal=(angle:number):XYZ=>[Math.cos(angle),0,Math.sin(angle)]
const tuftColor=[0xbabe92,0xb0a783,0xbdb578,0xd3c58d,0xc0ad86]
const tints=[0xc4cdb2,0xdad7b1,0xb7bd9e,0xc3b885,0xcad3ba,0xb9c48e]

function crown(g:Block,branches:Batch,base:XYZ,h:number,r:Random,detail:boolean) {
  const lean=scale(horizontal(r()*turn),.192+r()*.73)
  const trunk=(t:number)=>plus(plus(base,[0,h*t,0]),scale(lean,t*t))
  const width=h*.0271,color=r()<.5?0x655646:0x594d42
  const leaf=tints[Math.floor(r()*tints.length)]
  g.pipe(trunk(-.011),trunk(.39),width,color,'timber',detail?8:5,width*.64,false)
  g.pipe(trunk(.39),trunk(.93),width*.64,color,'timber',detail?7:5,.038,false)
  g.surface.cylinder(width*.78,h*.67,trunk(.335))
  for(let j=0;j<(detail?12:5);j++) {
    const angle=j*2.399+r()*.861,dir=horizontal(angle)
    const t=j/(detail?12:5),root=trunk(.227+t*.525)
    const end=plus(trunk(.543+t*.362),scale(dir,h*(.107+r()*.098)*(1.37-.82*t)))
    const crook=plus(mix(root,end,.53),scale(dir,.06*h))
    if(detail) {
      g.pipe(root,crook,width*.414,color,'timber',6,.05,false)
      g.pipe(crook,end,.051,color,'timber',5,.025,false)
    }
    const diameter=h*(detail?.495:.652)*(.982+r()*.27)
    for(let k=0;k<(detail?5:3);k++) {
      const along=horizontal(angle+k*1.047)
      const normal=horizontal(angle+k*1.047+Math.PI*.5)
      const column=plus(scale(up,diameter*(.79+r()*.28)),scale(normal,(r()-.5)*diameter*1.141))
      const face=rect(plus(end,scale(normal,(r()-.5)*.8)),scale(along,diameter),column)
      branches.polygon(face,leaf,.643+t*.483+r()*.101,uv)
    }
  }
}

function keepClear(city:Estate,x:number,z:number) {
  if(!verge(x,z))return true
  if(x> -149&&x< -75&&z> -1&&z<69)return true
  if(city.plans.some(b=>Math.abs(x-b.x)<b.w*.5+1.12&&Math.abs(z-b.z)<b.d*.5+1.12))return true
  return false
}

export function verges(city:Estate,climate:Climate) {
  const rng=randomSequence(15517)
  const trees=[
    [-18.49,18.16,7.36],[-34.619,18.842,6.31],[-45.959,18.52,9.3],
    [13.67,19.584,8.48],[31.81,15.77,9.482],[38.751,22.367,7.113],
    [-12.72,-31.37,9.418],[-30.217,-29.159,7.623],[-44.373,-29.454,7.104],
    [16.41,-24.12,8.01],[27.83,-23.26,9.11],[40.34,-25.23,7.97],
    [47.42,8.08,11.19],[48.52,-15.58,10.32],[-52.276,23.725,9.667],
    [-65.327,11.353,10.83],[-66.18,26.98,7.39],[-71.667,-5.398,8.819],
    [-97.229,65.819,10.611],[-132.559,69.177,8.1],[76.172,25.39,9.73],[103.574,22.53,7.24],
  ]
  const detail=trees.length
  for(let j=0;j<1440&&trees.length<316;j++) {
    const x=rng()*602-301,z=rng()*602-301
    if(keepClear(city,x,z)||trees.some(([a,b])=>(a-x)**2+(b-z)**2<27))continue
    trees.push([x,z,6.33+rng()*8.27])
  }
  city.block('Poplars',0,0,834,g=>{
    const mesh=new Batch(),ranges:Range[]=[]
    for(const [i,[x,z,h]] of trees.entries()) {
      const base:XYZ=[x,0,z]
      const axis=horizontal(rng()*turn)
      g.damage.section({role:'palm',strength:.946+h*.101,hinge:base,axis,turn:1.524,seconds:.84+h*.035,material:'wood'},()=>{
        const from=mesh.pos.length
        crown(g,mesh,base,h,rng,i<detail)
        ranges.push({part:g.damage.current,from,end:mesh.pos.length})
      })
    }
    for(let i=0;i<mesh.norm.length;i+=3) {
      mesh.norm[i]*=.34
      mesh.norm[i+1]=.91
      mesh.norm[i+2]*=.34
    }
    const m=mesh.mesh(foliage(bough(),climate),g.root,'Aspen and linden')
    g.damage.bind(m,ranges)
  },17)
  city.block('Grasses',0,0,364,g=>{
    const mesh=new Batch()
    for(let i=0;i<2200;i++) {
      const x=rng()*340-170,z=rng()*306-148
      if(keepClear(city,x,z))continue
      const color=tuftColor[Math.floor(rng()*tuftColor.length)]
      for(let j=0;j<7;j++) {
        const px=x+(rng()-.5)*5,pz=z+(rng()-.5)*4.18
        const w=.784+rng()*.887,h=.118+rng()*.462
        const angle=rng()*turn
        for(let k=0;k<2;k++)mesh.polygon(rect([px,h*.5-.014,pz],scale(horizontal(angle+k*Math.PI*.5),w),[0,h,0]),color,.91+rng()*.24,uv)
      }
    }
    for(const [x,z,r] of [[13.53,19.605,1.77],[16.29,20.73,2.4],[32.15,15.77,1.88],[38.7,22.43,1.46],[-18.49,18.16,1.122],
      [-34.58,18.84,1.3],[-45.9,18.43,1.72],[13.375,13.07,.59],[-21.81,10.531,.91],[-12.68,-31.37,1.17],
      [-137.118,31.624,1.746],[-127.19,1.76,1.621],[-88.67,28.655,1.491],[76.172,25.39,1.58]]) {
      for(let j=0;j<52;j++) {
        const a=rng()*turn,d=r*(.33+rng()*1.23)
        const px=x+d*Math.cos(a),pz=z+d*Math.sin(a)
        const h=.116+rng()**2*.31,w=.379+rng()*.52
        const color=tuftColor[Math.floor(rng()*tuftColor.length)]
        for(const n of [0,1.57])mesh.polygon(rect([px,h*.5-.011,pz],scale(horizontal(a+n),w),[0,h,0]),color,.93,uv)
      }
    }
    for(let i=0;i<mesh.norm.length;i+=3)mesh.norm[i+1]=.938
    const m=mesh.mesh(foliage(grassy(),climate,true),g.root,'Uncut verges',false)
    m.receiveShadow=true
    g.damage.bind(m,[{part:g.damage.current,from:0,end:mesh.pos.length}])
  })
}
