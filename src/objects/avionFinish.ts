import * as T from 'three'
import { type P, tau } from './kit'
import { type Skin, cloth, paint, rand, rubber, steel } from './surfaces'
import { Coach, finish } from './wagonFinish'

export const lacquer=0xbc3e27
export const linen=cloth(0xefd9a8),stripe=paint(0xffedc4),blue=paint(0x163544),gold=paint(0xe3aa45)
export const leather=rubber(0x713b25),walnut=paint(0x924e27),cord=steel(0x75624e)
const panels={
  coat:[4,4,504,504],grain:[516,4,504,504],weave:[1028,4,504,504],
  posta:[4,516,758,218],lenta:[774,516,758,218],
  snail:[4,742,324,268],serial:[336,742,238,268],service:[582,742,950,163],
  label:[582,913,544,97],brass:[1134,913,398,97],
  air:[4,1018,365,365],rpm:[377,1018,365,365],alt:[750,1018,365,365],compass:[1123,1018,365,365],
  wood:[4,1391,720,141],tag:[732,1391,350,141],mail:[1090,1391,442,141],
} as const
type Panel=keyof typeof panels
const size=1536
function region(key:Panel){
  const [x,y,w,h]=panels[key]
  return [(x+1)/size,1-(y+h-1)/size,(w-2)/size,(h-2)/size]
}
const cream='#f9ecc6',ink='#143442',red='#a32b1e',ochre='#e4a344'
let sheet:T.CanvasTexture|null=null
function atlas(){
  if(sheet||typeof document==='undefined')return sheet
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  if(!c)return null
  const random=rand(17091934)
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const dot=(x:number,y:number,r:number,color:string)=>{
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fillStyle=color
    c.fill()
  }
  const line=(x:number,y:number,a:number,b:number,t:number,color:string)=>{
    c.strokeStyle=color
    c.lineWidth=t
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(a,b)
    c.stroke()
  }
  const text=(message:string,x:number,y:number,h:number,w:number,color:string,font='900',family='Arial')=>{
    c.fillStyle=color
    c.font=`${font} ${h}px ${family}`
    c.textAlign='center'
    c.fillText(message,x,y,w)
  }
  const dial=(w:number,name:string,units:string,top:number)=>{
    const r=w*.5
    dot(r,r,r-2,'#443e35')
    dot(r,r,r-8,cream)
    dot(r,r,r-11,'#182527')
    for(let i=0;i<=40;i++){
      const a=i/40*4.68-2.34,x=Math.sin(a),y=-Math.cos(a)
      const length=i%5?10:24
      const color=i>34&&name!=='QUOTA'?'#ff7754':cream
      line(r+x*161,r+y*161,r+x*(161-length),r+y*(161-length),i%5?2.5:5,color)
      if(i%5===0)text(String(Math.round(top*i/40)),r+x*112,r+10+y*112,29,69,color)
    }
    text(name,r,r-42,20,147,cream)
    text(units,r,r+53,20,105,ochre)
    text('Nº  0017',r,r+121,15,104,cream)
    dot(r,r,15,ochre)
  }
  for(const key of Object.keys(panels) as Panel[]){
    const [x,y,w,h]=panels[key]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    switch(key){
      case 'coat':case 'grain':case 'weave':
        rect(0,0,w,h,'#fffcf6')
        for(let i=0;i<190;i++){
          const a=random()*w,b=random()*h
          line(a,b,a+4+random()**3*71,b+random()*11-5,.4+random()*.91,random()<.63?'#d7cdb5':'#fff')
        }
        if(key==='weave')for(let j=0;j<w;j+=4){
          line(0,j,w,j,.8,'#c9bda4')
          line(j,0,j,h,.7,'#e3dac2')
        }
        break
      case 'posta':case 'lenta':{
        const letters=key==='posta'?'POSTA':'LENTA'
        for(let i=0;i<letters.length;i++){
          const x=75+i*150,y=177
          text(letters[i],x+5,y+5,213,147,ochre)
          text(letters[i],x,y,213,147,ink)
        }
        break
      }
      case 'snail':{
        // A winged garden snail, the postal cooperative's unofficial seal.
        dot(162,134,126,cream)
        dot(162,134,121,ink)
        dot(162,134,112,cream)
        dot(162,134,105,ochre)
        for(let i=0;i<3;i++){
          line(164,139-i*13,14+i*19,61+i*29,28,ink)
          line(164,139-i*13,14+i*19,61+i*29,19,cream)
        }
        c.lineCap='round'
        line(95,174,207,174,20,ink)
        line(207,174,237,147,20,ink)
        dot(234,146,17,ink)
        for(const a of [-1,1]){
          line(236,143,239+a*15,112,4,ink)
          dot(239+a*15,112,6,ink)
        }
        dot(159,128,55,ink)
        dot(159,128,47,red)
        let a=160,b=128
        for(let i=0;i<=72;i++){
          const t=i*.153,r=i*.533,next=160+Math.sin(t)*r,z=128+Math.cos(t)*r
          line(a,b,next,z,7,cream)
          a=next
          b=z
        }
        text('17',163,224,43,66,ink)
        break
      }
      case 'serial':
        text('17',w*.5+7,215,246,w-9,ink)
        text('17',w*.5,207,246,w-9,cream)
        break
      case 'service':
        text('POSTA LENTA',w/2+4,127,148,w-29,ochre,'italic 900')
        text('POSTA LENTA',w/2,120,148,w-29,ink,'italic 900')
        break
      case 'brass':
        rect(0,0,w,h,'#c9944c')
        text('V O L O    1 7',w/2,42,37,w*.89,ink)
        text('TUMBLE BAY   •   1934',w/2,79,27,w*.91,ink)
        break
      case 'label':
        text('CONSEGNA     IERI',w/2,71,68,w-16,cream,'italic 900')
        break
      case 'air':dial(w,'VELOCITÀ','km/h',160);break
      case 'rpm':dial(w,'GIRI','× 100',24);break
      case 'alt':dial(w,'QUOTA','metri',200);break
      case 'compass':{
        const r=w/2
        dot(r,r,r-2,ink)
        dot(r,r,r-11,cream)
        for(let i=0;i<36;i++){
          const a=i*tau/36,u=Math.sin(a),v=-Math.cos(a)
          const b=i%9===0?135:152
          line(r+u*164,r+v*164,r+u*b,r+v*b,4,ink)
          if(i%9===0)text('NESO'[i/9],r+u*102,r+17+v*102,47,60,i?ink:red)
        }
        dot(r,r,18,red)
        break
      }
      case 'wood':
        rect(0,0,w,h,'#965528')
        for(let i=0;i<83;i++){
          const n=random()*h
          c.beginPath()
          c.moveTo(0,n)
          c.bezierCurveTo(194,n-33,497,n+19,w,n+7)
          c.strokeStyle=random()>.5?'#b66931':'#753f21'
          c.lineWidth=.4+random()**3*2
          c.stroke()
        }
        break
      case 'tag':
        rect(0,0,w,h,cream)
        text('URGENTE',w/2,71,68,w*.88,red)
        text('SOLO IL MARTEDÌ',w/2,111,30,w*.86,ink)
        break
      case 'mail':
        rect(0,0,w,h,'#dcc18b')
        for(let i=0;i<w;i+=24)for(const y of [2,h-15])line(i,y,i+13,y+12,9,i%48?red:ink)
        text('POSTA',w*.5,104,97,w*.82,ink)
        break
    }
    c.globalCompositeOperation='source-atop'
    for(let i=0;i<w*h/62;i++){
      c.globalAlpha=.07+random()*.18
      rect(random()*w,random()*h,.5+random()*2,.6+random()*1.9,random()>.5?'#533c23':'#fff5d5')
    }
    if(['posta','lenta','service','serial','snail'].includes(key)){
      c.globalCompositeOperation='destination-out'
      for(let i=0;i<w*h/450;i++){
        c.globalAlpha=random()
        dot(random()*w,random()*h,random()**2*4.1,ink)
      }
    }
    c.restore()
  }
  sheet=new T.CanvasTexture(canvas)
  sheet.colorSpace=T.SRGBColorSpace
  sheet.anisotropy=4
  return sheet
}

const paints=new Map<number,T.MeshStandardMaterial>()
export function enamel(tint=lacquer){
  const old=paints.get(tint)
  if(old)return old
  const base=finish(tint),mat=base.clone()
  mat.onBeforeCompile=base.onBeforeCompile
  mat.name='Posta Lenta • enamel and linen'
  mat.map=atlas()
  paints.set(tint,mat)
  return mat
}

const zero:P=[0,0,0],plane=new T.PlaneGeometry()
const print:Skin=['print',0xffffff]
export class Airframe extends Coach{
  sign(name:Panel,at:P,w:number,h:number,rot:P=zero){
    this.add(print,plane,at,[w,h,1],rot,region(name))
  }
  // Loft measured sections while retaining a continuous UV field for paint.
  sheet(skin:Skin,rows:P[][],reverse=false,panel?:Panel,texture?:(i:number,j:number)=>[number,number]){
    const g=new T.BufferGeometry(),indices:number[]=[],uv:number[]=[]
    const nx=rows[0].length,ny=rows.length
    for(let i=0;i<ny;i++)for(let j=0;j<nx;j++){
      const k=i*nx+j
      uv.push(...(texture?.(i,j)??[j/(nx-1),i/(ny-1)]))
      if(i&&j){
        const a=k-nx-1,b=k-nx,c=k,d=k-1
        if(reverse)indices.push(a,c,b,a,d,c)
        else indices.push(a,b,c,a,c,d)
      }
    }
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    this.add(panel?print:skin,g,zero,undefined,zero,panel?region(panel):undefined)
  }
  override part(name:string,pivot:P=zero){
    const group=super.part(name,pivot)
    const mesh=group.children[0] as T.Mesh
    const g=mesh.geometry
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),map=g.getAttribute('uv'),coat=g.getAttribute('coating')
    const [x,y,w,h]=region('coat')
    for(let i=0;i<map.count;i++){
      if(!coat.getZ(i))continue
      const u=Math.abs(n.getX(i))>.65?.5+(p.getZ(i)+pivot[2])/7.1:.5+(p.getX(i)+pivot[0])/9.7
      const v=Math.abs(n.getY(i))>.65?.5+(p.getZ(i)+pivot[2])/7.1:.5+(p.getY(i)+pivot[1])/3.2
      map.setXY(i,x+u*w,y+v*h)
      coat.setXY(i,.46,.075)
    }
    mesh.material=enamel()
    return group
  }
}
