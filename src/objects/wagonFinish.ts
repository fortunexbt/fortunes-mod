import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type P, Kit, front, pi, tau } from './kit'
import { type Skin, rand } from './surfaces'

const dim=1536
const regions={
  coat:[4,4,504,504],grain:[516,4,504,504],seat:[1028,4,504,504],
  plate:[4,516,504,124],taxi:[4,648,504,134],radio:[516,516,504,124],wood:[516,648,504,134],
  dash:[4,790,1016,334],lamp:[1028,790,504,504],permit:[1028,516,504,266],
  script:[4,1132,386,88],island:[4,1230,386,182],meter:[4,1420,386,108],chip:[398,1132,622,163],
  dent:[398,1304,622,198],map:[1028,1303,504,226],
} as const
type Swatch=keyof typeof regions
function region(key:Swatch){
  const [x,y,w,h]=regions[key]
  return [(x+1)/dim,1-(y+h-1)/dim,(w-2)/dim,(h-2)/dim]
}
const cream='#ede8cb', tar='#131716', red='#ef532a'
let atlas:T.CanvasTexture|null=null
function swatches(){
  if(atlas||typeof document==='undefined')return atlas
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=dim
  const c=canvas.getContext('2d')
  if(!c)return null
  const random=rand(5047)
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const text=(message:string,x:number,y:number,size:number,width:number,color=cream,family='Arial')=>{
    c.fillStyle=color
    c.font=`bold ${size}px ${family}`
    c.textAlign='center'
    c.fillText(message,x,y,width)
  }
  const disc=(x:number,y:number,r:number,color:string)=>{
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fillStyle=color
    c.fill()
  }
  const line=(x:number,y:number,a:number,b:number,width:number,color:string)=>{
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(a,b)
    c.stroke()
  }
  const checker=(x:number,y:number,w:number,n:number)=>{
    for(let i=0;i<n;i++)for(let j=0;j<2;j++)if((i+j)%2===0)rect(x+w*i,y+j*w,w,w,tar)
  }
  for(const name of Object.keys(regions) as Swatch[]){
    const [x,y,w,h]=regions[name]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    if(name==='coat'||name==='grain'){
      rect(0,0,w,h,'#f9f8f6')
      const decay=c.createLinearGradient(0,0,0,h)
      decay.addColorStop(0,'rgba(61,41,20,.054)')
      decay.addColorStop(.21,'rgba(61,41,20,0)')
      decay.addColorStop(.75,'rgba(61,41,20,0)')
      decay.addColorStop(1,'rgba(61,41,20,.145)')
      c.fillStyle=decay
      c.fillRect(0,0,w,h)
      for(let j=0;j<130;j++){
        const a=random()*w,b=random()*h
        const reach=2+random()**6*118
        line(a,b,a+reach,b+reach*(random()-.5)*.23,.25+random()*.8,random()<.63?'#c5c2ba':'#ffffff')
      }
    }else if(name==='seat'){
      rect(0,0,w,h,'#8e7556')
      for(let k=0;k<2;k++){
        for(let i=0;i<512;i+=84){
          c.globalAlpha=.43
          rect(i,0,37,h,'#503d2c')
          rect(i+11,0,3,h,'#cab18a')
          rect(i+46,0,2,h,'#453524')
          rect(i+58,0,18,h,'#ebc987')
          rect(i+67,0,2,h,'#402413')
          c.globalAlpha=1
        }
        c.translate(w,0)
        c.rotate(pi/2)
      }
      for(let j=-512;j<512;j+=4)line(j,0,j+512,512,1.3,'rgba(248,218,162,.27)')
    }else if(name==='plate'){
      rect(0,0,w,h,'#dcd6bb')
      rect(4,4,w-8,h-8,'#2b2f2c')
      rect(8,8,w-16,h-16,'#111819')
      text('TB 48-17',246,96,101,399,'#f3ecd4','Arial')
      text('89',467,46,22,32)
      disc(466,74,14,'#923c1f')
      disc(466,74,10,'#d08d37')
    }else if(name==='taxi'){
      rect(0,0,w,h,'#ebbf52')
      text('TAXI',w/2,104,104,262,tar)
      for(const a of [9,w-105])checker(a,44,24,4)
    }else if(name==='dash'){
      rect(0,0,w,h,tar)
      const ticks=(x:number,y:number,r:number,count:number,start:number,arc:number,every:number)=>{
        for(let i=0;i<=count;i++){
          const a=start+arc*i/count
          const d=Math.sin(a),e=-Math.cos(a),big=i%every===0
          const fall=big?.79:.91
          line(x+r*d,y+r*e,x+r*fall*d,y+r*fall*e,big?4.8:2.2,i>count*.85?red:cream)
          if(big&&x===508)text(String(i*4),x+r*.681*d,y+9+r*.681*e,22,44)
        }
      }
      for(const x of [198,508,818]){
        disc(x,168,152,'#5b5547')
        disc(x,168,148,'#111616')
        disc(x,168,144,'#262b28')
        disc(x,168,140,'#111819')
      }
      ticks(508,168,134,40,-2.36,4.72,5)
      text('km/h',508,220,17,82)
      rect(444,111,128,26,'#050705')
      text('3 0 2 4 8 4',508,133,19,119,cream,'Courier New')
      for(const s of [-1,1]){
        const v=168+s*67
        ticks(198,v+30,70,12,-1.13,2.26,3)
        text(s===-1?'E               F':'C               H',198,v+19,19,151)
        line(198,v+30,198+s*18,v-31,5,red)
        disc(198,v+30,7,'#414544')
      }
      ticks(818,168,134,60,0,tau,5)
      for(let j=0;j<12;j++)text(String(j||12),818+89*Math.sin(j*pi/6),177-89*Math.cos(j*pi/6),22,44)
      line(818,168,888,109,6,cream)
      line(818,168,770,139,8,cream)
      line(818,168,802,287,2,red)
      disc(818,168,11,'#928879')
      for(const a of [20,w-30])for(let j=0;j<5;j++){
        rect(a-3,61+44*j,22,27,'#563c24')
        rect(a,65+44*j,16,19,['#792716','#8f5220','#21554a','#a2371f','#43734a'][j])
      }
    }else if(name==='radio'){
      rect(0,0,w,h,'#1c1e19')
      for(let i=0;i<78;i++)rect(16+i*6,10,1.9,i%4===0?19:8,cream)
      for(let i=0;i<11;i++)text(String(88+i*2),28+i*44.6,50,21,38,cream)
      text('MW      600    800    1000    1300     1600    kHz',252,99,21,482,'#efac54')
      rect(182,6,5,109,red)
    }else if(name==='wood'){
      rect(0,0,w,h,'#81502e')
      for(let j=0;j<350;j++){
        const v=random()*h
        c.beginPath()
        c.moveTo(0,v)
        c.bezierCurveTo(160,v+12,241,v-11,w,v+random()*11)
        c.lineWidth=.25+random()*2
        c.strokeStyle=random()<.6?'rgba(246,180,111,.171)':'rgba(23,9,1,.26)'
        c.stroke()
      }
    }else if(name==='lamp'){
      const grad=c.createRadialGradient(232,218,16,252,252,254)
      for(const [a,b] of [[0,'#f3db8e'],[.115,'#928973'],[.19,'#433e39'],[.34,'#c7c1af'],[.51,'#808282'],[.69,'#f5f0d7'],[.86,'#aaa99e'],[1,'#32332f']] as const)grad.addColorStop(a,b)
      c.fillStyle=grad
      c.fillRect(0,0,w,h)
      for(let i=0;i<w;i+=17){
        rect(i,0,2,h,'rgba(17,21,21,.61)')
        rect(i+3,0,5,h,'rgba(255,255,255,.62)')
      }
      for(let j=252;j<h;j+=21)rect(0,j,w,3,'rgba(56,44,27,.29)')
      rect(0,190,w,36,'rgba(255,255,249,.31)')
      rect(0,257,w,9,'rgba(56,44,27,.56)')
      disc(252,252,31,'#706c60')
      disc(246,242,22,'#efe3c9')
      text('12 V  •  55',252,403,19,176,'#514835')
    }else if(name==='permit'){
      rect(0,0,w,h,'#dbbd85')
      rect(8,8,w-16,h-16,'#3a553d')
      rect(15,15,w-30,h-30,'#f2df97')
      text('TUMBLE BAY',252,85,54,455,'#3a553d')
      text('P  0 4 0 4',252,182,93,425,'#9b2516','Courier New')
      text('P A R K I N G     1 9 8 9',252,232,25,409,'#3a553d')
    }else if(name==='island'){
      rect(0,0,w,h,'#f6dab4')
      rect(8,8,w-16,h-16,'#8a301e')
      text('VIA ADRIA',w/2,90,64,339,'#fff4d7','Georgia')
      text('E X P R E S S',w/2,146,34,296,'#ffd77b')
    }else if(name==='map'){
      rect(0,0,w,h,'#e2d9bf')
      for(let j=0;j<23;j++){
        const a=j*14
        line(-18,a,w,a-69,12,'#acb590')
        for(let i=0;i<4;i++){
          const b=random()*w
          line(b,a,b+7,a+19,3,'#765c54')
        }
      }
      line(0,126,w,59,15,'#eeaa31')
      rect(0,0,134,h,'#173835')
      text('BAY',68,86,52,111)
      text('A–Z',68,141,42,99)
    }else if(name==='meter'){
      rect(0,0,w,h,'#332e22')
      rect(4,4,w-8,h-8,'#171819')
      text('FARE',63,46,29,100,'#e1ba7d')
      text('TARIFF 1',63,81,18,104,'#cc9f63')
      for(let j=0;j<4;j++){
        const a=125+59*j
        rect(a,12,54,84,j===3?'#922c16':'#e5d6b7')
        text('0480'[j],a+27,76,61,51,j===3?cream:tar,'Courier New')
        rect(a,53,54,2,'rgba(24,18,9,.35)')
      }
    }else if(name==='script'){
      rect(0,0,w,h,'#29241f')
      text('1500     ESTATE',w/2,65,57,w-31,'#ebe1ce')
    }else{
      const flip=name==='dent'?1:-1
      for(let j=0;j<47;j++){
        const a=random()*w*.78+7,v=h*.48+random()*46+flip*Math.sin(a*.019)*12
        const b=Math.min(w-8,a+random()**2*314)
        const thick=random()**3*4+1
        line(a,v,b,v+flip*.125*(b-a),thick+2,'#64503f')
        line(a,v+1,b,v+flip*.125*(b-a)+1,thick,'#b3afa3')
      }
      for(let j=0;j<256;j++){
        const u=random()*w,v=h*.57+random()*h*.21
        disc(u,v,random()**7*8+1,random()<.6?'#884223':'#64311a')
      }
    }
    c.globalCompositeOperation='source-atop'
    for(let i=0;i<w*h/47;i++){
      c.globalAlpha=random()*.18
      rect(random()*w,random()*h,.65+random()*2,.8+random(),random()>.5?'#5c452b':'#f8eed9')
    }
    c.restore()
  }
  atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  return atlas
}

const paints=new Map<number,T.MeshStandardMaterial>()
export const sand=0xd4bf93
export function finish(tint=sand) {
  const cached=paints.get(tint)
  if(cached)return cached
  const mat=new T.MeshStandardMaterial({map:swatches(),vertexColors:true,alphaTest:.39})
  mat.name='Estate trim'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.paintColor={value:new T.Color(tint)}
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\n attribute vec4 coating; varying vec4 vCoat;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vCoat=coating;')
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\n uniform vec3 paintColor; varying vec4 vCoat;')
      .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(vec3(1.),paintColor,vCoat.z);')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vCoat.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vCoat.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vCoat.w;')
  }
  paints.set(tint,mat)
  return mat
}

const plane=new T.PlaneGeometry()
const print:Skin=['print',0xffffff]
const clear:Skin=['lens',0xffffff]
const zero:P=[0,0,0]

/** One indexed draw per moving part. Each vertex retains its finish, including
 * non-painted trim which should stay put when the body is resprayed. */
export class Coach extends Kit {
  stamp(name:Swatch,at:P,w:number,h:number,rot:P=front) {
    this.add(print,plane,at,[w,h,1],rot,region(name))
  }
  lamp(at:P,r:number) {
    this.add(clear,new T.CircleGeometry(r,28),at,undefined,front,region('lamp'))
  }
  part(name:string,pivot:P=zero){
    const geometry:T.BufferGeometry[]=[]
    for(const obj of this.build().children)if(obj instanceof T.Mesh){
      const g=obj.geometry as T.BufferGeometry
      const tag=obj.material.name
      const uv=g.getAttribute('uv'),p=g.getAttribute('position'),n=g.getAttribute('normal')
      const mat=obj.material
      const cloth=tag==='fabric',lamp=tag==='lens',lit=tag==='light'
      const [x,y,w,h]=region(cloth?'seat':tag==='enamel'?'coat':'grain')
      const coat=new T.Uint8BufferAttribute(new Uint8Array(4*uv.count),4,true)
      for(let i=0;i<uv.count;i++){
        if(obj.userData.paint){
          // Project in coach coordinates so pressed curves share a continuous film of paint.
          const u=Math.abs(n.getX(i))>.65?.5+p.getZ(i)/4.59:.5+p.getX(i)/2
          const v=Math.abs(n.getY(i))>.65?.5+p.getZ(i)/4.59:(p.getY(i)+.494)/1.372
          uv.setXY(i,x+u*w,y+v*h)
        }else if(tag!=='print'&&!lamp)uv.setXY(i,x+Math.min(1,Math.max(0,uv.getX(i)))*w,y+Math.min(1,Math.max(0,uv.getY(i)))*h)
        coat.setXYZW(i,lamp?.17:mat.roughness??.44,lamp?.37:mat.metalness??.12,obj.userData.paint?1:0,lit?.66:lamp?.24:0)
      }
      g.setAttribute('coating',coat)
      geometry.push(g)
    }
    const group=new T.Group()
    group.name=name
    group.position.set(...pivot)
    const result=mergeGeometries(geometry)
    result.translate(-pivot[0],-pivot[1],-pivot[2])
    result.computeBoundingBox()
    result.computeBoundingSphere()
    const shell=new T.Mesh(result,finish())
    shell.castShadow=shell.receiveShadow=true
    group.add(shell)
    return group
  }
}
