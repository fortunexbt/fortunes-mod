import * as T from 'three'
import { type P, front, tau } from './kit'
import { rand } from './surfaces'
import { Coach, finish } from './wagonFinish'

const size=768
const patches={
  dial:[4,260,504,504],pedana:[516,4,248,248],iris:[516,516,248,248],
  switchbox:[516,260,248,56],timer:[516,324,248,56],photocell:[516,388,248,56],pressurePad:[516,452,248,56],
} as const
type Patch=keyof typeof patches
function region(key:Patch){
  const [x,y,w,h]=patches[key]
  return [(x+1)/size,1-(y+h-1)/size,(w-2)/size,(h-2)/size]
}
const paper='#f1e4be',tar='#20292a',red='#b6351c',gold='#efad29'
let atlas:T.CanvasTexture|null=null
function transfers(){
  if(atlas||typeof document==='undefined')return atlas
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  if(!c)return null
  // Coach maps enamel and bare metal into the first two thirds of the top row.
  const source=finish().map?.image as HTMLCanvasElement
  c.drawImage(source,0,0,source.width*2/3,source.height/3,0,0,512,256)
  const roll=rand(1987)
  const disc=(x:number,y:number,r:number,color:string|CanvasGradient)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const text=(word:string,x:number,y:number,h:number,w:number,color=tar,font='Arial')=>{
    c.font=`bold ${h}px ${font}`
    c.fillStyle=color
    c.textAlign='center'
    c.fillText(word,x,y,w)
  }
  for(const key of Object.keys(patches) as Patch[]){
    const [x,y,w,h]=patches[key]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    switch(key){
      case 'dial':
        disc(252,252,252,paper)
        disc(252,252,245,tar)
        disc(252,252,242,paper)
        for(let i=0;i<100;i++){
          const a=tau*i/100,major=i%10===0,half=i%5===0
          const color=i>=90||i===0?red:tar
          c.save()
          c.translate(252,252)
          c.rotate(a)
          rect(major?-4:-1.6,-233,major?8:3.2,major?39:half?28:17,color)
          c.restore()
          if(major)text(String(i),252+157*Math.sin(a),264-157*Math.cos(a),40,57,color)
        }
        text('CICLO',252,171,24,107)
        text('× 1%',252,351,26,113,red,'monospace')
        disc(252,252,61,'#b7a688')
        disc(252,252,57,paper)
        break
      case 'pedana':
        disc(124,124,122,tar)
        disc(124,124,114,gold)
        disc(124,124,106,tar)
        c.save()
        c.translate(73,119)
        c.rotate(-.27)
        c.fillStyle=paper
        c.beginPath()
        c.moveTo(-20,17)
        c.bezierCurveTo(-25,-8,-39,-37,-20,-55)
        c.bezierCurveTo(-5,-70,24,-64,27,-37)
        c.bezierCurveTo(32,-10,11,0,15,17)
        c.fill()
        c.beginPath()
        c.roundRect(-20,23,37,35,[2,2,14,14])
        c.fill()
        for(let j=0;j<3;j++)rect(-31,-39+j*14,22,4,tar)
        c.restore()
        rect(114,61,3,118,gold)
        disc(163,119,38,paper)
        disc(163,119,24,tar)
        disc(163,119,10,paper)
        rect(128,162,70,6,paper)
        break
      case 'iris':{
        const glass=c.createRadialGradient(130,131,5,124,124,124)
        for(const [t,col] of [[0,'#000f22'],[.18,'#0e2429'],[.28,'#35829b'],[.38,'#032033'],[.63,'#071c28'],
          [.78,'#126076'],[.91,'#06313d'],[1,'#000d16']] as const)glass.addColorStop(t,col)
        disc(124,124,124,glass)
        c.fillStyle='rgba(155,226,250,.4)'
        c.beginPath()
        c.ellipse(87,58,56,19,-.45,0,tau)
        c.fill()
        disc(56,76,10,'#c1e9ed')
        disc(167,186,8,'#588c9a')
        break
      }
      default:{
        const [title,code]={
          switchbox:['INTERRUTTORE','S1'],timer:['TEMPORIZZATORE','T2'],
          photocell:['FOTOCELLULA','F3'],pressurePad:['PEDANA','P4'],
        }[key]
        rect(0,0,w,h,paper)
        rect(5,5,40,h-10,red)
        text(code,25,36,23,34,paper)
        text(title,145,29,25,185)
        text('OFFICINA  •  1987',145,46,13,181,tar,'monospace')
      }
    }
    c.globalCompositeOperation='source-atop'
    for(let i=0;i<w*h/50;i++){
      c.globalAlpha=roll()*.24
      rect(roll()*w,roll()*h,1+roll()**6*8,1+roll(),roll()<.6?'#5c4124':paper)
    }
    c.restore()
  }
  atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  return atlas
}

const paints=new Map<number,T.MeshStandardMaterial>()
export function workshopPaint(tint:number){
  let mat=paints.get(tint)
  if(mat)return mat
  const base=finish(tint)
  mat=base.clone()
  mat.onBeforeCompile=base.onBeforeCompile
  mat.name='Workshop enamel'
  mat.map=transfers()
  paints.set(tint,mat)
  return mat
}

const plane=new T.PlaneGeometry()
export class Panel extends Coach {
  decal(key:Patch,at:P,w:number,h:number,rot:P=front){
    this.add(['print',0xffffff],plane,at,[w,h,1],rot,region(key))
  }
  glass(at:P,r:number,d:number,rot:P){
    const lens=new T.SphereGeometry(1,36,8,0,tau,0,Math.PI/2)
    const p=lens.getAttribute('position'),uv=lens.getAttribute('uv')
    for(let i=0;i<p.count;i++)uv.setXY(i,.5+.5*p.getX(i),.5+.5*p.getZ(i))
    this.add(['lens',0xffffff],lens,at,[r,d,r],rot,region('iris'))
  }
}
