import { type Block, type Canvas, letter } from '../district/estate'
import { east, plus, scale } from '../station/build'
import type { XYZ } from '../world-contract'
import { paint as p } from './plan'

const condensed='900 100px Barlow Condensed, sans-serif'
const script='italic bold 100px Georgia, serif'
const geo='900 100px Arial, sans-serif'
const css=(n:number)=>`#${n.toString(16).padStart(6,'0')}`
const styles=[
  [p.pine,p.white,p.lemon],[p.plum,p.pink,p.ice],[p.red,p.ivory,p.lemon],
  [p.indigo,p.ice,p.coral],[p.walnut,p.sand,p.ivory],[p.teal,p.white,p.pink],
]

export function wordmark(g:Block) {
  return g.press.plate('Galleria Aurora',1250,348,(c,w,h)=>{
    const font='italic bold 100px Georgia, serif'
    const text='Aurora'
    c.save()
    c.font=font
    c.textAlign='left'
    c.textBaseline='alphabetic'
    c.translate(81,299)
    c.scale((w-165)/c.measureText(text).width,3.38)
    c.lineJoin='round'
    for(const [color,width] of [['#3b1a3e',9],['#ec3d74',5],['#ffb8ad',1.8]] as const) {
      c.lineWidth=width
      c.strokeStyle=color
      c.strokeText(text,0,0)
    }
    c.fillStyle='#ff765d'
    c.fillText(text,0,0)
    c.restore()
    c.fillStyle='#ffd38a'
    c.beginPath()
    c.moveTo(20,h-3)
    c.quadraticCurveTo(486,303,1222,303)
    c.lineTo(1053,320)
    c.quadraticCurveTo(666,313,20,h-3)
    c.fill()
    letter(c,'G  A  L  L  E  R  I  A',536,20,525,46,'#fff0c2',geo)
  },0)
}

export function nameplate(g:Block,title:string,variant:number) {
  const [back,fore,trim]=styles[variant%styles.length]
  // Four fascias fit side by side, keeping all printed art on two atlas pages.
  return g.press.plate(`Insegna ${title}`,448,108,(c,w,h)=>{
    c.fillStyle=css(back)
    c.fillRect(0,0,w,h)
    c.fillStyle=css(trim)
    if(variant%3===0) {
      for(const x of [18,w-57])for(let i=0;i<5;i++){
        c.fillRect(x+3*i,28+i*11,39-6*i,5)
      }
    } else if(variant%3===1) {
      c.beginPath()
      c.ellipse(w*.5,h*.5,w*.469,h*.43,-.022,0,Math.PI*2)
      c.lineWidth=2.6
      c.strokeStyle=css(trim)
      c.stroke()
    } else {
      for(const s of [-1,1]) {
        c.save()
        c.translate(w*.5+s*191,54)
        c.rotate(Math.PI*.25)
        c.fillRect(-18,-18,36,36)
        c.fillStyle=css(back)
        c.fillRect(-12,-12,24,24)
        c.restore()
      }
    }
    const width=Math.min(314,title.length*38)
    const font=variant%3===0?condensed:variant%3===1?script:geo
    letter(c,title,(w-width)/2,22,width,63,css(fore),font)
  },.035)
}

export function poster(g:Block,kind:number) {
  const titles=['FUORI ORBITA','SENZA RESTO','AGOSTO 95','TUTTO AL 70%']
  const sub=['CINEMA  ·  SALA 1','CINEMA  ·  SALA 2','ABBONAMENTO LIDO','TRANNE LE COSE BELLE']
  return g.press.plate(`Manifesto ${kind}`,204,296,(c,w,h)=>{
    c.fillStyle=['#202249','#752344','#256687','#b82c4c'][kind]
    c.fillRect(0,0,w,h)
    c.fillStyle='#f7a760'
    c.beginPath()
    c.arc(107,128,73,0,Math.PI*2)
    c.fill()
    c.save()
    c.translate(w*.5,146)
    c.rotate(kind===1?.37:-.219)
    if(kind===0) {
      for(let j=0;j<4;j++) {
        c.strokeStyle='#ffeb99'
        c.lineWidth=2+j
        c.beginPath()
        c.ellipse(0,-16,82+j*6,10+j*5,-.35,0,Math.PI*2)
        c.stroke()
      }
      letter(c,'?',-18,-76,45,79,'#272649',script)
    } else if(kind===1) {
      c.fillStyle='#ffefc9'
      c.fillRect(-51,-104,102,181)
      for(let i=0;i<12;i++) {
        c.fillStyle='#553939'
        c.fillRect(-40,-63+i*9,24+(i*29)%27,2)
        c.fillRect(18,-63+i*9,22,2)
      }
      letter(c,'L. 0',-28,47,63,18,'#94122d')
    } else if(kind===2) {
      for(let j=0;j<5;j++) {
        c.fillStyle=j%2?'#8fd4cc':'#357b9a'
        c.fillRect(-142,j*17,284,17)
      }
      c.fillStyle='#fff4ce'
      c.fillRect(-60,-62,129,9)
      c.fillRect(-60,-55,8,105)
    } else letter(c,'%',-61,-84,126,126,'#fff0b6',script)
    c.restore()
    letter(c,titles[kind],11,13,182,23,'#fff1c8',condensed)
    letter(c,sub[kind],14,247,176,15,'#fff3cf',condensed)
    letter(c,'G A L L E R I A    A U R O R A',30,277,144,7,'#f9d8bd')
  },.21)
}

export function banner(g:Block,x:number,z:number,kind:number) {
  const y=9.38
  const print=poster(g,kind)
  g.damage.section({role:'fixture',strength:1.04,hinge:[x,y,z],axis:[1,0,0],turn:1.426,slide:[.31,-8.12,.53],seconds:1.44},()=>{
    g.box([2.46,3.63,.042],[x,y,z],p.ivory,'coat',true)
    for(const s of [-1,1]) {
      g.put(print,[x,y,z+s*.026],2.42,3.57,0xffffff,scale(east,s))
      const q:XYZ=[x,y+s*1.836,z]
      g.pipe(plus(q,[-1.39,0,0]),plus(q,[1.39,0,0]),.054,p.brass)
    }
  })
}

export function direction(g:Block,panel:XYZ,title:string,reverse=false,w=4.8) {
  const plate=g.press.plate(`Freccia ${title}`,365,73,(c,w,h)=>{
    c.fillStyle='#154b4b'
    c.fillRect(0,0,w,h)
    c.fillStyle='#edc378'
    c.fillRect(0,h-4,w,4)
    letter(c,title,18,19,w-36,34,'#fff1ca',condensed)
  },.17)
  const s=reverse?-1:1
  g.box([w,.97,.138],panel,p.brass,'iron',true)
  g.put(plate,plus(panel,[0,0,s*.076]),w-.04,.92,0xffffff,scale(east,s))
}

export function disc(c:Canvas,x:number,y:number,r:number,tint:string) {
  c.fillStyle=tint
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fill()
}
