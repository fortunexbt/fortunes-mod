import * as T from 'three'
import { type P, front, tau } from './kit'
import { type Skin, rand } from './surfaces'
import { Coach, finish } from './wagonFinish'

export const yellow=0xf5ab23
const size=1536
const regions={
  coat:[4,4,504,504],grain:[516,4,504,504],vinyl:[1028,4,504,504],
  works:[4,516,504,248],swing:[516,516,504,248],unit:[1028,516,248,248],
  fuel:[1284,516,248,120],wood:[1284,644,248,120],
  danger:[4,772,248,376],load:[260,772,248,376],gauges:[516,772,504,248],stripe:[1028,772,504,248],
  waybill:[516,1028,504,248],fragile:[1028,1028,504,248],
  scratch:[4,1156,248,376],tear:[260,1156,248,376],plate:[516,1284,504,248],
  lamp:[1028,1284,248,248],service:[1284,1284,248,248],
} as const
type Notice=keyof typeof regions
function region(key:Notice){
  const [x,y,w,h]=regions[key]
  return [(x+1)/size,1-(y+h-1)/size,(w-2)/size,(h-2)/size]
}
const cream='#f7f2db',tar='#20201c',red='#cb351a',gold='#ffbb26'
let sheet:T.CanvasTexture|null=null
function signs(){
  if(sheet||typeof document==='undefined')return sheet
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  if(!c)return null
  const roll=rand(1783)
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const line=(x:number,y:number,u:number,v:number,t:number,color=tar)=>{
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.lineWidth=t
    c.strokeStyle=color
    c.stroke()
  }
  const disc=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  const text=(message:string,x:number,y:number,h:number,w:number,color=tar,font='Arial')=>{
    c.font=`900 ${h}px ${font}`
    c.fillStyle=color
    c.textAlign='center'
    c.fillText(message,x,y,w)
  }
  function chips(x:number,y:number,width:number,height:number,count:number){
    for(let i=0;i<count;i++){
      const angle=roll()*tau,r=roll()**2
      const u=x+Math.sin(angle)*r*width,v=y+Math.cos(angle)*r*height
      const a=.5+roll()**5*8
      disc(u,v+1,a*1.35,'#d79e63')
      disc(u,v,a,roll()<.47?'#5e3d2c':'#834423')
      if(a>3)disc(u+1,v,a*.71,'#453a32')
    }
  }
  const stripes=(y:number,h:number)=>{
    rect(0,y,504,h,gold)
    for(let i=-2;i<10;i++)line(i*104,y+h,i*104+h*.62,y,45,tar)
  }
  const arrow=(x:number,y:number)=>{
    line(x,y,x,y-80,14)
    line(x-29,y-51,x+4,y-87,12)
    line(x+29,y-51,x-4,y-87,12)
  }
  for(const name of Object.keys(regions) as Notice[]){
    const [x,y,w,h]=regions[name]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    switch(name){
      case 'coat':
      case 'grain':
      case 'vinyl':{
        const vinyl=name==='vinyl',coat=name==='coat'
        rect(0,0,w,h,coat?'#fffdf9':'#f3f1e8')
        for(let i=0;i<7200;i++){
          const x=roll()*w,y=roll()*h
          c.globalAlpha=roll()*(vinyl?.13:.075)
          disc(x,y,roll()**4*9+.5,roll()<.65?'#483728':cream)
        }
        c.globalAlpha=1
        if(vinyl)for(let y=0;y<h;y+=5)line(0,y,w,y,.9,'#b3a68a')
        else{
          for(let i=0;i<(coat?49:95);i++){
            const x=roll()*w,y=roll()*h
            const dx=roll()**6*65,dy=roll()*9-4.5
            line(x,y,x+dx,y+dy,1.3,'#a1937e')
            line(x,y+1,x+dx,y+dy+1,.75,'#fffefa')
          }
          if(coat)for(let i=0;i<22;i++)chips(roll()*w,roll()*h,roll()*18,roll()*6,9)
        }
        break
      }
      case 'works':
        rect(0,0,w,h,tar)
        rect(5,5,w-10,h-10,cream)
        rect(12,12,w-24,h-24,tar)
        text('MUNICIPAL',252,102,105,446,cream)
        text('WORKS',252,202,108,447,cream)
        rect(30,214,445,8,gold)
        break
      case 'unit':
        text('17',124,213,248,232,tar)
        break
      case 'fuel':
        rect(0,0,w,h,tar)
        text('DIESEL',124,67,65,219,cream)
        text('NO SMOKING',124,103,30,220,gold)
        break
      case 'wood':
        text('MW / 04',124,54,60,220,'#543627')
        text('H T   •   2 7 8',124,96,33,212,'#543627')
        break
      case 'swing':
        rect(0,0,w,h,cream)
        rect(7,7,w-14,84,red)
        text('STAND CLEAR',252,76,76,455,cream)
        text('REAR SWING',252,170,82,470)
        stripes(192,56)
        break
      case 'danger':
        rect(0,0,w,h,cream)
        rect(6,6,w-12,65,red)
        text('DANGER',124,59,61,216,cream)
        disc(120,119,17,tar)
        rect(105,141,31,66,tar)
        line(111,194,81,251,14)
        line(133,194,153,252,14)
        line(113,153,73,176,12)
        line(132,157,179,128,12)
        rect(19,258,198,13,tar)
        c.strokeStyle=red
        c.lineWidth=16
        c.beginPath()
        c.arc(124,182,89,0,tau)
        c.stroke()
        line(60,119,187,245,16,red)
        text('NO RIDERS',124,333,52,222)
        text('KEEP FEET CLEAR',124,360,22,220)
        break
      case 'load':
        rect(0,0,w,h,'#b8b7a9')
        rect(5,5,w-10,63,tar)
        text('CAPACITY',124,54,48,207,cream)
        text('2.5 t',124,142,76,200)
        text('LOAD CENTRE   500 mm',124,171,18,221)
        for(let j=0;j<6;j++){
          line(10,186+j*27,238,186+j*27,2)
          if(j<5)text(`${1200+j*300}         ${2500-j*125} kg`,124,205+j*27,19,208,tar,'monospace')
        }
        line(108,186,108,320,2)
        text('MW   /   SERVICE   17',124,352,21,213)
        break
      case 'gauges':
        rect(0,0,w,h,'#34302c')
        for(const [x,r,a] of [[85,68,4.23],[250,91,5.51],[419,68,3.8]]){
          disc(x,111,r+7,'#090a09')
          disc(x,111,r+3,'#c7ba9c')
          disc(x,111,r,'#1c201d')
          for(let j=0;j<=32;j++){
            const q=j*.14+2.47
            const d=r*(j%4===0?.71:.82)
            line(x+Math.cos(q)*d,111+Math.sin(q)*d,x+Math.cos(q)*r*.9,111+Math.sin(q)*r*.9,j%4===0?4:2,j>27?red:cream)
          }
          line(x,111,x+Math.cos(a)*r*.68,111+Math.sin(a)*r*.68,5,'#ff522d')
          disc(x,111,10,'#b7b09c')
          text(x===85?'FUEL':x===250?'x100 / min':'TEMP',x,148,15,r*1.25,cream)
        }
        for(const x of [51,90,129,374,413,452]){
          rect(x-14,205,28,21,tar)
          rect(x-10,209,20,13,x===90?'#91c76c':x===413?gold:'#5a2014')
        }
        text('051843',251,178,17,91,cream,'monospace')
        break
      case 'stripe':stripes(0,248);break
      case 'waybill':
        rect(0,0,w,h,cream)
        rect(12,12,328,52,tar)
        text('RECORDS OFFICE',176,52,40,306,cream)
        text('BOX   /   027',422,49,26,135)
        text('REQUEST FORMS',179,122,53,330)
        text('ROOM 108     •     WEST ANNEX',179,156,22,329)
        for(let i=15;i<327;){
          const width=1+Math.floor(roll()*6)
          rect(i,172,width,45,tar)
          i+=width+1+Math.floor(roll()*5)
        }
        text('7B-3021-###-8279',170,237,17,271)
        text('7B',420,207,118,143,red)
        break
      case 'fragile':
        arrow(50,150)
        arrow(115,150)
        rect(13,157,142,10,tar)
        line(251,170,251,53,9)
        disc(251,127,74,tar)
        rect(177,127,148,20,'#b99769')
        line(407,158,407,112,11)
        line(372,161,440,161,11)
        for(let i=0;i<50;i++)line(369+i*.55,59+i,445-i*.55,59+i,2)
        text('KEEP DRY    /    FRAGILE',252,222,39,472)
        break
      case 'scratch':
        for(let i=0;i<94;i++){
          const x=roll()*w,y=205+roll()**3*90
          line(x,y,x+roll()*62-31,y+roll()*7,2+roll()*2,roll()<.35?'#c3aea3':'#744123')
          chips(x,y,11,3,7)
        }
        break
      case 'tear':
        for(let i=0;i<60;i++){
          const y=roll()*h,x=113+Math.sin(y*.025)*32+roll()*40
          disc(x,y,roll()*11,'#231d18')
          disc(x,y,roll()*6,'#ba8347')
        }
        break
      case 'plate':
        rect(0,0,w,h,'#191a19')
        text('W O R K S   D E P T.',252,65,43,451,gold)
        text('FL  017',252,199,142,451,cream)
        break
      case 'service':
        rect(0,0,w,h,'#efd169')
        rect(4,4,w-8,43,tar)
        text('INSPECTION',124,38,33,213,cream)
        text('NEXT SERVICE',124,78,23,214)
        rect(16,87,w-32,59,cream)
        text('OCT   1989',124,131,38,202,'#344e61','monospace')
        text('CHECK BEFORE USE',124,173,21,213)
        line(18,184,230,184,2)
        text('GARAGE  •  05',124,222,28,207)
        break
      case 'lamp':
        rect(0,0,w,h,'#f6edd2')
        for(let i=0;i<34;i++)line(0,i*8,248,i*8,3,'#bea986')
        for(let i=0;i<18;i++)line(i*15,0,i*15,248,3,'#fce5a1')
        break
    }
    c.globalCompositeOperation='source-atop'
    for(let j=0;j<w*h/48;j++){
      c.globalAlpha=roll()*.24
      rect(roll()*w,roll()*h,1+roll()*2,1.5,roll()<.55?'#704e36':cream)
    }
    if(!['coat','grain','vinyl','lamp'].includes(name)){
      c.globalCompositeOperation='destination-out'
      for(let j=0;j<130;j++){
        c.globalAlpha=roll()
        disc(roll()*w,roll()*h,roll()**3*5,'#000')
      }
    }
    c.restore()
  }
  sheet=new T.CanvasTexture(canvas)
  sheet.colorSpace=T.SRGBColorSpace
  sheet.anisotropy=4
  return sheet
}

// Use the wagon's packed per-vertex finish with a separate depot paint and signage atlas.
const materials=new Map<number,T.MeshStandardMaterial>()
export function enamel(tint=yellow){
  let mat=materials.get(tint)
  if(mat)return mat
  const base=finish(tint)
  mat=base.clone()
  mat.name='Depot enamel'
  mat.map=signs()
  mat.onBeforeCompile=base.onBeforeCompile
  materials.set(tint,mat)
  return mat
}

const plane=new T.PlaneGeometry()
const print:Skin=['print',0xffffff]
const zero:P=[0,0,0]
export class Works extends Coach {
  decal(name:Notice,at:P,w:number,h:number,rot:P=front){
    this.add(print,plane,at,[w,h,1],rot,region(name))
  }
  override part(name:string,pivot:P=zero){
    const group=super.part(name,pivot)
    const mesh=group.children[0] as T.Mesh
    const g=mesh.geometry
    const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),coat=g.getAttribute('coating')
    const [x,y,w,h]=region('coat')
    for(let i=0;i<uv.count;i++){
      if(coat.getZ(i)===0)continue
      const X=p.getX(i)+pivot[0],Y=p.getY(i)+pivot[1],Z=p.getZ(i)+pivot[2]
      const u=Math.abs(n.getX(i))>.65?.5+Z/3.15:.5+X/1.76
      const t=Math.abs(n.getY(i))>.65?.5+Z/3.15:(Y+.805)/2.64
      uv.setXY(i,x+T.MathUtils.clamp(u,0,1)*w,y+T.MathUtils.clamp(t,0,1)*h)
      coat.setXY(i,.51,.28)
    }
    mesh.material=enamel()
    return group
  }
}
