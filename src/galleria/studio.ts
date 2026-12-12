import { letter } from '../district/estate'
import type { Store } from './shops'
import { disc } from './signs'
import { paint as p } from './plan'

export function copyShop(shop:Store){
  const {g}=shop
  const ad=g.press.plate('Copisteria',650,157,(c,w,h)=>{
    c.fillStyle='#efe6d3'
    c.fillRect(0,0,w,h)
    for(const [i,tint] of ['#1496ae','#db296c','#fabc14','#1c1935'].entries()){
      c.fillStyle=tint
      c.fillRect(19+i*21,14,18,h-28)
      disc(c,w-97+i*21,31,9,tint)
    }
    letter(c,'FOTOCOPIE',126,19,351,80,'#212238')
    letter(c,'S T A M P A   A   C O L O R I',128,112,335,19,'#ad1350')
    letter(c,'A3',516,61,103,71,'#212238')
  },.18)
  shop.box(0,2.52,13.63,16.56,5.04,.28,p.sea,'coat',true)
  shop.put(ad,0,3.456,13.459,10.971,2.63)
  for(const s of [-1,1]){
    const u=s*6.86,key=`Carta ${s}`
    // Each shelf, upright and carton can leave the rack independently.
    for(const d of [4.261,7.648,11.035])for(const side of [-.50,.50]){
      g.breakable([.122,3.18,.096],shop.at(u+side,1.59,d),'steel',p.indigo,undefined,key)
    }
    for(let i=0;i<4;i++){
      const y=.171+i*.959
      g.breakable([7.04,.12,.87],shop.at(u,y,7.648),'wood',i%2?p.oak:p.sand,undefined,key)
      if(i===3)continue
      for(let j=0;j<9;j++){
        const d=7.65+(j-4)*.744
        shop.prop('carton',u+.046*Math.sin(i+j),y+.38,d,Math.PI*.5,(i+j)%3===1?p.sand:p.ivory)
      }
    }
    shop.counter(s*4.85,1.87,4.731,s<0?p.indigo:p.rose)
    shop.prop('tape',s*3.31,1.254,1.836,s*.15)
    shop.prop('typewriter',s*4.64,1.295,1.859)
    shop.prop('angleLamp',s*6.34,1.553,1.938,-s*.44)
    for(let j=0;j<3;j++)shop.prop('printer',s*3.493,.592,5.09+j*2.35,s*Math.PI*.5)
    shop.prop('chair',s*1.231,.592,11.628,.139*s)
  }
  shop.prop('overtime',0,.631,9.91)
}

export function studio(shop:Store){
  const {g}=shop
  const onAir=g.press.plate('Diretta',448,94,(c,w,h)=>{
    c.fillStyle='#a71527'
    c.fillRect(0,0,w,h)
    disc(c,49,47,19,'#ffefe1')
    letter(c,'IN ONDA',91,16,334,62,'#fff0d3')
  },.78)
  const mark=g.press.plate('Tele Aurora',560,154,(c,w,h)=>{
    c.fillStyle='#24204a'
    c.fillRect(0,0,w,h)
    for(let j=0;j<18;j++){
      c.fillStyle=['#a53f73','#fb8153','#f9c561','#48b2ad'][j%4]
      c.fillRect(j*32,h-11,32,11)
    }
    letter(c,'Tele',19,43,127,83,'#ffae84','italic bold 80px Georgia')
    letter(c,'Aurora',155,12,294,116,'#fff3c9','italic bold 120px Georgia')
    letter(c,'8',469,9,65,123,'#61dfca')
  },.32)
  shop.box(0,2.495,13.716,16.56,4.957,.188,p.violet,'coat',true)
  shop.put(mark,0,3.526,13.6,7.93,2.15)
  for(const s of [-1,1]){
    // The set can be struck a panel at a time or all at once.
    const key=`Fondale ${s}`
    for(let n=0;n<6;n++){
      const u=s*(4.55+n*.612)
      g.breakable([.25,4.512,.47],shop.at(u,2.261,13.373),'wood',[p.indigo,p.teal,p.mint,p.lemon,p.rose,p.red][n],undefined,key)
    }
    shop.topple(s*4.948,10.63,()=>{
      const [x,y,z]=shop.at(s*4.948,0,10.63)
      g.post(x,z,y,.068,.459,p.ink,'iron',12,true)
      g.post(x,z,y,3.139,.034,p.zinc,'iron',8,true)
      shop.box(s*4.948,3.125,10.63,1.258,.95,.278,p.ink,'iron',true)
      for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){
        shop.box(s*4.948+.396*j,3.125+.275*k,10.476,.352,.243,.049,p.ivory,'lamp')
      }
    },.78)
  }
  for(const k of [-1,1])shop.box(k*2.131,4.488,2.09,.042,1.154,.042,p.tin,'iron')
  shop.box(0,3.89,2.09,4.846,1.07,.15,p.red,'coat',true)
  shop.put(onAir,0,3.89,2,4.68,.939)
  g.put(onAir,shop.at(0,3.89,2.18),4.68,.939,p.white,[0,0,-1])
  shop.counter(-2.187,4.4,2.24,p.ink)
  shop.counter(2.311,4.4,2.95,p.indigo)
  shop.prop('camera',-2.187,1.347,4.4,Math.PI-.371)
  shop.prop('television',2.722,1.423,4.4,-.23)
  shop.prop('television',1.652,1.423,4.4,Math.PI+.24)
  shop.prop('standee',-2.211,.941,10.509,.413)
  shop.prop('chair',0,.585,10.19)
  shop.prop('sofa',2.684,.555,10.337,-.41,p.rose)
  shop.prop('globe',-6.21,.446,4.97)
  shop.prop('deskFan',5.461,.526,3.583,-.251)
  shop.prop('beacon',-2.94,1.326,4.4)
  shop.prop('cart',6.215,.578,8.392,-.201)
}
