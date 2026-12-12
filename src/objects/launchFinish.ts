import * as T from 'three'
import { type P, tau } from './kit'
import { rand, type Skin } from './surfaces'
import { Coach, finish } from './wagonFinish'

export const orange=0xe66732
const size=1536
// The first row uses the same finish channels as the estate.
const panels={
  coat:[4,4,504,504],grain:[516,4,504,504],vinyl:[1028,4,504,504],
  office:[4,516,1080,180],number:[1092,516,440,180],
  knots:[4,704,372,372],revs:[384,704,372,372],motor:[764,704,456,172],
  hours:[764,884,456,192],permit:[1228,704,304,372],
  teak:[4,1084,1016,448],warning:[1028,1084,504,133],
  name:[1028,1225,504,156],shift:[1028,1389,504,143],
} as const
type Panel=keyof typeof panels
function uv(key:Panel){
  const [x,y,w,h]=panels[key]
  return [(x+1)/size,1-(y+h-1)/size,(w-2)/size,(h-2)/size]
}
const cream='#f7e9c5',navy='#102f39',coral='#ca4222',gold='#e89b37'
let atlas:T.CanvasTexture|null=null
function signs(){
  if(atlas||typeof document==='undefined')return atlas
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  if(!c)return null
  const random=rand(77107)
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const disc=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  const line=(x:number,y:number,a:number,b:number,w:number,color:string)=>{
    c.strokeStyle=color
    c.lineWidth=w
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(a,b)
    c.stroke()
  }
  const text=(message:string,x:number,y:number,h:number,w:number,color=cream,font='900',family='Arial')=>{
    c.fillStyle=color
    c.font=`${font} ${h}px ${family}`
    c.textAlign='center'
    c.fillText(message,x,y,w)
  }
  for(const key of Object.keys(panels) as Panel[]){
    const [x,y,w,h]=panels[key]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    switch(key){
      case 'coat':case 'grain':case 'vinyl':{
        rect(0,0,w,h,'#fbfaf6')
        for(let i=0;i<172;i++){
          const a=random()*w,b=random()*h
          line(a,b,a+random()**3*109,b+random()*14-7,.4+random(),random()>.5?'#dbd3c4':'#fff')
        }
        if(key==='vinyl')for(let j=0;j<h;j+=5){
          line(0,j,w,j,.8,'#beb6a5')
          line(j,0,j,h,.7,'#e3dac6')
        }
        break
      }
      case 'office':{
        // A town seal painted by the same hand that did the lettering.
        disc(87,88,81,navy)
        disc(87,88,73,cream)
        disc(87,88,65,navy)
        disc(87,87,40,gold)
        for(let i=0;i<3;i++){
          const a=85+i*15
          c.beginPath()
          c.moveTo(32,a)
          c.bezierCurveTo(58,a-24,87,a+21,119,a-2)
          c.lineTo(141,a-5)
          c.strokeStyle=navy
          c.lineWidth=17
          c.stroke()
          c.strokeStyle=cream
          c.lineWidth=6
          c.stroke()
        }
        line(43,61,73,70,6,cream)
        line(73,70,94,52,6,cream)
        const message='UFFICIO ONDE'
        let cursor=191
        for(const letter of message){
          const width=letter==='I'?43:letter===' '?47:82
          c.save()
          c.translate(cursor+width/2,112+random()*5)
          c.transform(1,random()*.038-.019,-.063,1,0,0)
          text(letter,2,3,135,width,gold)
          text(letter,0,0,135,width,navy)
          c.restore()
          cursor+=width
        }
        line(194,145,361,145,4,coral)
        line(880,145,1049,145,4,coral)
        text('C O M U N E   D I   T U M B L E   B A Y',620,160,29,486,navy)
        break
      }
      case 'number':
        text('TB  07',221,148,169,415,navy,'bold','Georgia')
        disc(223,87,9,coral)
        break
      case 'knots':case 'revs':{
        disc(186,186,186,'#161f21')
        disc(186,186,179,'#2b4240')
        disc(186,186,175,'#172525')
        for(let i=0;i<=35;i++){
          const a=-2.32+i*4.64/35
          const d=Math.sin(a),e=-Math.cos(a),big=i%5===0
          const inner=big?133:147
          line(186+d*161,186+e*161,186+d*inner,186+e*inner,big?6:3,i>29?'#ff633b':cream)
          if(big)text(String(key==='knots'?i*2:i/5),186+d*111,197+e*111,33,48)
        }
        text(key==='knots'?'NODI':'GIRI',186,242,24,107)
        text(key==='knots'?'MARE':'× 1000',186,272,18,87,gold)
        for(const a of [-1,1])line(186+a*18,134,186,144,3,gold)
        break
      }
      case 'motor':
        rect(0,0,w,h,navy)
        rect(0,112,w,33,coral)
        rect(0,145,w,12,gold)
        text('115',174,136,157,256,cream,'italic 900')
        text('CV',361,104,51,86)
        break
      case 'hours':
        rect(0,0,w,h,navy)
        rect(0,139,w,17,coral)
        rect(0,156,w,11,gold)
        text('Fuoriorario',227,119,84,w-24,cream,'italic bold','Georgia')
        break
      case 'permit':
        rect(0,0,w,h,'#f9d99b')
        rect(9,8,w-18,h-16,'#226058')
        rect(14,13,w-28,h-26,'#edd5a1')
        text('CAPITANERIA',152,52,31,243,navy)
        text('DI PORTO',152,83,27,249,navy)
        line(29,93,275,93,3,navy)
        text('1977',152,184,102,243,coral)
        text('BOLLO  •  N. 007',152,222,25,244,navy)
        for(let i=0;i<7;i++)line(36,240+i*13,259-i%3*23,240+i*13,3,navy)
        c.translate(185,279)
        c.rotate(-.27)
        rect(-97,-26,194,52,'#bd3520')
        text('SCADUTO',0,15,37,177)
        break
      case 'teak':
        rect(0,0,w,h,'#ac5930')
        for(let i=0;i<1250;i++){
          const b=random()*h
          c.lineWidth=.25+random()**3*3
          c.strokeStyle=random()<.6?'rgba(75,23,3,.26)':'rgba(255,208,112,.25)'
          c.beginPath()
          c.moveTo(0,b)
          c.bezierCurveTo(233,b+random()*12,698,b-random()*17,w,b+random()*15)
          c.stroke()
        }
        for(let i=0;i<9;i++){
          const a=i*56
          rect(0,a,w,3.8,'#522b19')
          rect(0,a+3.8,w,2.8,'#e7be79')
        }
        break
      case 'name':
        text('Pausa Pranzo',252,110,88,486,navy,'italic bold','Georgia')
        line(82,133,427,124,3,coral)
        break
      case 'warning':
        rect(0,0,w,h,navy)
        rect(6,6,w-12,h-12,gold)
        rect(10,10,w-20,h-20,navy)
        text('VIETATO FARE ONDE',252,87,57,457)
        break
      case 'shift':
        rect(0,0,w,h,navy)
        text('A V A N T I      N      I N D I E T R O',252,91,36,461)
        break
    }
    c.globalCompositeOperation='source-atop'
    for(let i=0;i<w*h/53;i++){
      c.globalAlpha=random()*.18
      rect(random()*w,random()*h,.7+random()*3,1+random(),random()>.52?'#55341f':cream)
    }
    if(key==='office'||key==='number'||key==='name'){
      c.globalCompositeOperation='destination-out'
      for(let j=0;j<175;j++){
        c.globalAlpha=random()
        disc(random()*w,random()*h,random()**2*4,navy)
      }
    }
    c.restore()
  }
  atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  return atlas
}

const paints=new Map<number,T.MeshStandardMaterial>()
export function gelcoat(color=orange){
  let mat=paints.get(color)
  if(mat)return mat
  const base=finish(color)
  mat=base.clone()
  mat.map=signs()
  mat.name='Launch gelcoat'
  mat.onBeforeCompile=base.onBeforeCompile
  paints.set(color,mat)
  return mat
}

const zero:P=[0,0,0],plane=new T.PlaneGeometry()
const print:Skin=['print',0xffffff]
export class Yard extends Coach{
  sign(name:Panel,at:P,w:number,h:number,rot:P=zero){
    this.add(print,plane,at,[w,h,1],rot,uv(name))
  }
  inlay(name:Panel,points:P[],coords:number[]){
    const g=new T.BufferGeometry()
    g.setIndex([0,1,2,0,2,3])
    g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
    g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
    g.computeVertexNormals()
    this.add(print,g,zero,undefined,zero,uv(name))
  }
  override part(name:string,pivot:P=zero){
    const group=super.part(name,pivot)
    const mesh=group.children[0] as T.Mesh
    const g=mesh.geometry
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),map=g.getAttribute('uv'),coat=g.getAttribute('coating')
    const [x,y,w,h]=uv('coat')
    for(let i=0;i<map.count;i++){
      if(!coat.getZ(i))continue
      const u=Math.abs(n.getX(i))>.65?.5+(p.getZ(i)+pivot[2])/5.6:.5+(p.getX(i)+pivot[0])/2.18
      map.setXY(i,x+u*w,y+(.5+(p.getY(i)+pivot[1])/2.2)*h)
      coat.setXY(i,.32,.11)
    }
    mesh.material=gelcoat()
    return group
  }
}
