import { east, plus } from '../station/build'
import { randomSequence } from '../station/finish'
import type { XYZ } from '../world-contract'
import { type Block, type Canvas, letter, paint as p } from './estate'

export function notice(g:Block,center:XYZ,kind:number,w=.445,x:XYZ=east) {
  const panel=g.press.plate(`classified ${kind}`,166,216,(c,a,b)=>{
    const rand=randomSequence(1933+kind)
    c.fillStyle=['#ddcfa9','#c9cbc7','#e8dd92','#cfc8a8','#dcd5c9'][kind]
    c.fillRect(0,0,a,b)
    const title=['РЕМОНТ','ПРОПАЛ КОТ','СДАЮ','ДИСКОТЕКА','КУПЛЮ'][kind]
    const sub=['ТЕЛЕВИЗОРОВ','ПЁТР','КОМНАТУ','В СУББОТУ','ГАРАЖ'][kind]
    letter(c,title,7,9,a-14,21,'#242622')
    letter(c,sub,9,38,a-18,12,kind===3?'#7d231c':'#242622')
    c.fillStyle='#242622'
    c.fillRect(8,58,150,2)
    if(kind===1) {
      c.beginPath()
      c.moveTo(50,81)
      c.lineTo(45,64)
      c.lineTo(69,76)
      c.lineTo(99,76)
      c.lineTo(120,64)
      c.lineTo(115,89)
      c.bezierCurveTo(124,130,44,130,50,81)
      c.fill()
      c.fillStyle='#d3c8a9'
      for(const q of [-1,1])c.fillRect(77+q*13,91,9,4)
    } else for(let j=0;j<7;j++)c.fillRect(9,69+7*j,99+47*rand(),3)
    letter(c,`41  08  0${4+kind}`,15,128,134,17,'#21251c')
    for(let i=0;i<9;i++) {
      c.fillStyle='#312e21'
      c.fillRect(i*18+2,152,1,65)
      c.fillRect(i*18+6,157,2,47)
      c.fillRect(i*18+11,157,3,33)
      if(rand()<.43)c.clearRect(i*18+2,152+rand()*12,18,65)
    }
  },1.3)
  g.put(panel,center,w,w*1.3,0xffffff,x)
}

export function plaque(g:Block,title:string,center:XYZ,width:number,height:number,color:string,x:XYZ=east) {
  const art=g.press.plate(`plaque ${title}`,412,128,(c,w,h)=>{
    c.fillStyle=color
    c.fillRect(0,0,w,h)
    c.lineWidth=3
    c.strokeStyle='#e2dfca'
    c.strokeRect(7,7,w-14,h-14)
    letter(c,title,23,36,w-46,56,'#ede6d9')
    c.fillStyle='#605c52'
    for(const xx of [17,w-17])for(const yy of [16,h-16])c.fillRect(xx-4,yy-4,8,7)
  },1.22)
  g.put(art,center,width,height,0xffffff,x)
}

function grain(c:Canvas,x:number,y:number,seed:number) {
  const rand=randomSequence(seed)
  for(let j=0;j<1400;j++) {
    c.fillStyle=rand()<.63?'#39332c2e':'#f4f3e134'
    c.fillRect(x+rand()*512,y+rand()*256,rand()*4,rand()*3)
  }
}

export function mural(g:Block,p:XYZ,w:number,h:number,axis:XYZ=east) {
  const plate=g.press.plate('Birds of the district',512,256,(c,w,h)=>{
    c.fillStyle='#ac9c73'
    c.fillRect(0,0,w,h)
    c.fillStyle='#365c5b'
    c.fillRect(0,145,w,111)
    c.fillStyle='#a14d2c'
    c.beginPath()
    c.arc(143,106,82,0,Math.PI*2)
    c.fill()
    for(const [x,y,s] of [[292,93,1.28],[161,171,.72],[427,143,.8]]) {
      c.save()
      c.translate(x,y)
      c.scale(s,s)
      c.fillStyle='#e1dac6'
      c.beginPath()
      c.moveTo(-92,-49)
      c.lineTo(-16,-11)
      c.lineTo(83,-51)
      c.lineTo(24,7)
      c.lineTo(82,12)
      c.lineTo(2,29)
      c.lineTo(-42,65)
      c.lineTo(-20,17)
      c.closePath()
      c.fill()
      c.restore()
    }
    for(let i=0;i<w;i+=8) {
      c.fillStyle='#443d3333'
      c.fillRect(i,0,.69,h)
      c.fillRect(0,i,w,.69)
    }
    grain(c,0,0,181)
  },1.6)
  g.put(plate,p,w,h,0xffffff,axis)
}

export function noticeBoard(g:Block,center:XYZ) {
  g.box([1.62,1.04,.087],center,p.frame,'iron')
  g.box([1.53,.968,.073],plus(center,[0,0,.028]),p.brown,'timber')
  for(let i=0;i<4;i++)notice(g,plus(center,[-.54+i*.36,.11*(i%2),.079+i*.003]),i,.354)
  g.text('ОБЪЯВЛЕНИЯ',plus(center,[0,.385,.079]),1.26,.105,p.cream)
}
