import { type Block, type Estate, letter } from '../district/estate'
import type { Item } from '../sim/catalog'
import { north, scale } from '../station/build'
import { type Finish, randomSequence } from '../station/finish'
import type { XYZ } from '../world-contract'
import { copyShop, studio } from './studio'
import { arcade, cinema, sports } from './entertainment'
import type { Lighting } from './lights'
import { bay, front, level, paint as p } from './plan'
import { disc, nameplate, poster } from './signs'

type Plate=ReturnType<Block['press']['plate']>

// Store coordinates are measured from the centre of the entrance. The two
// rows face each other, so deeper into the shop is always positive depth.
export class Store {
  readonly across:XYZ
  constructor(readonly g:Block,readonly town:Estate,readonly s:number,readonly floor:number,readonly z:number) {
    this.across=scale(north,-s)
  }
  at(u:number,y:number,d:number):XYZ{return [this.s*(front+d),this.floor+y,this.z+this.s*u]}
  box(u:number,y:number,d:number,w:number,h:number,depth:number,tint:number,t:Finish='coat',solid=false) {
    this.g.box([depth,h,w],this.at(u,y,d),tint,t,solid)
  }
  put(print:Plate,u:number,y:number,d:number,w:number,h:number,tint=0xffffff) {
    this.g.put(print,this.at(u,y,d),w,h,tint,this.across)
  }
  prop(item:Item,u:number,y:number,d:number,angle=0,tint?:number) {
    this.town.prop(item,this.at(u,y,d),this.s*Math.PI*.5+angle,tint)
  }
  topple(u:number,d:number,build:()=>void,strength=1.6,role:'fixture'|'cabinet'='fixture') {
    this.g.damage.section({role,strength,hinge:this.at(u,0,d-.45),axis:[0,0,this.s],turn:1.481,seconds:.787,material:'wood'},build)
  }
  counter(u:number,d:number,w:number,color:number) {
    this.topple(u,d,()=>{
      this.box(u,.517,d,w,.994,1.049,color,'coat',true)
      this.box(u,1.052,d,w+.14,.105,1.234,p.ivory,'coat',true)
      this.box(u,.865,d-.539,w-.1,.036,.061,p.brass,'iron')
      this.box(u,.131,d-.539,w-.1,.122,.061,p.ink)
      for(let j=0;j<Math.floor(w*3);j++)this.box(u-w/2+.198+j*.332,.48,d-.533,.036,.643,.052,p.sand,'timber')
    })
  }
}

function shutters(shop:Store,variant:number) {
  const {g}=shop
  const screen=g.press.plate(`Serranda ${variant}`,366,147,(c,w,h)=>{
    const rand=randomSequence(249+variant)
    c.fillStyle=['#687275','#786464','#476668'][variant]
    c.fillRect(0,0,w,h)
    for(let i=0;i<h;i+=5) {
      c.fillStyle='#192232a9'
      c.fillRect(0,i,w,1.2)
      c.fillStyle='#ffffff45'
      c.fillRect(0,i+1.4,w,1.2)
    }
    for(let i=0;i<32;i++){
      c.fillStyle='#3d22251b'
      c.fillRect(rand()*w,rand()*h,rand()*4,rand()*73)
    }
    c.fillStyle='#cdc6ac'
    c.fillRect(157,69,55,19)
    letter(c,'CHIUSO',162,73,45,11,'#aa3926')
  },.48)
  for(const s of [-1,1]) {
    const u=s*4.12
    shop.topple(u,.25,()=>{
      shop.box(u,1.797,.211,8.084,3.586,.171,p.graphite,'iron',true)
      shop.put(screen,u,1.809,.113,8.042,3.482)
      shop.box(u,.103,.119,8.126,.157,.154,p.brass,'iron')
    },4.23)
  }
  shop.box(0,1.825,.135,.16,3.65,.21,p.sea,'coat',true)
  shop.box(0,2.447,12.93,16.58,4.87,.279,p.zinc,'cement',true)
}

function facade(shop:Store,title:string,variant:number,opener:Shopfit|undefined,light:Lighting) {
  const {g,s,floor,z}=shop
  const base=[p.pine,p.plum,p.red,p.indigo,p.walnut,p.teal][variant]
  const cargo=opener===warehouse
  if(!opener)shutters(shop,variant%3)
  else if(!cargo) {
    const key=`Vetrina ${title}`
    for(const k of [-1,1]) {
      for(let j=0;j<3;j++) {
        const u=k*(3.25+j*1.98)
        g.breakable([.097,3.285,1.894],shop.at(u,1.859,.063),'glass',p.pane,undefined,key)
        g.breakable([.189,.202,1.906],shop.at(u,.11,.063),'steel',base,undefined,key)
      }
      for(let j=0;j<4;j++)g.breakable([.195,3.51,.086],shop.at(k*(2.263+j*1.98),1.771,.061),'steel',p.brass,undefined,key)
    }
    shop.box(0,3.538,.042,16.56,.122,.261,p.brass,'iron',true)
    shop.box(0,3.612,.04,16.5,.034,.293,p.ivory,'lamp')
  }
  const h=cargo?4.236:3.665
  shop.box(0,(5.17+h)/2,0,16.61,5.17-h,.47,base,'coat',true)
  shop.box(0,h+.067,-.286,16.51,.088,.179,p.white,'lamp')
  const board=nameplate(g,title,variant)
  shop.put(board,0,(5.17+h)/2,-.25,8.162,cargo?.857:1.363)
  for(const k of [-1,1])shop.box(k*6.163,4.632,-.258,3.881,.054,.072,p.brass,'iron')
  if(!cargo) {
    const x=s*(front-1.339)
    const at=z+5.681
    g.damage.section({role:'fixture',strength:1.023,hinge:[x,floor+4.943,at],axis:[0,0,s],turn:-.729,slide:[.12,-3.368,.31]},()=>{
      g.box([2.439,.973,.182],[x,floor+4.042,at],base,'coat',true)
      g.box([2.44,.076,.209],[x,floor+3.553,at],p.ice,'cold')
      for(const q of [-1,1]) {
        g.post(x+q*.861,at,floor+4.514,.681,.029,p.brass)
        g.put(board,[x,floor+4.023,at+q*.099],2.386,.744,0xffffff,[q,0,0])
      }
      light.add(g,s*20.8,floor,at,4.31,5.41,variant%2?0xff5783:0x47cfcc)
    })
  }
  if(!opener)return
  for(const d of [3.19,7.36,11.71]) {
    const [x,,a]=shop.at(0,0,d)
    light.add(g,x,floor,a,6.1,10.36,opener===arcade?0x64367e:0xf3d2a9)
    for(const u of [-4.02,4.02]) {
      shop.box(u,5.023,d,5.41,.173,.317,p.tin,'iron')
      shop.box(u,4.904,d,5.26,.084,.221,opener===arcade?p.pink:p.ice,opener===arcade?'red':'cold')
    }
  }
  opener(shop)
}

function music(shop:Store) {
  const {g}=shop
  const rack=g.press.plate('Dischi',508,219,(c,w,h)=>{
    c.fillStyle='#321e33'
    c.fillRect(0,0,w,h)
    for(let i=0;i<7;i++)for(let j=0;j<3;j++) {
      const x=6+i*72,y=3+j*73
      const color=['#ce4c40','#e6b153','#3c9694','#d790af','#6a5296'][(j*3+i)%5]
      c.fillStyle=color
      c.fillRect(x,y,65,66)
      disc(c,x+35,y+34,25,'#232030')
      disc(c,x+35,y+34,9,color)
      disc(c,x+35,y+34,2,'#efe0ab')
      letter(c,['ORA','TRAM','PLUTO','CALDO'][(i+j)%4],x+3,y+4,30,6,'#fff6d8')
    }
  },.096)
  for(const u of [-5.62,0,5.62]) {
    shop.topple(u,13.114,()=>{
      shop.box(u,1.636,13.12,5.22,3.254,.533,p.walnut,'timber',true)
      shop.put(rack,u,1.818,12.839,5.156,2.22)
      for(let i=0;i<4;i++)shop.box(u,.68+i*.746,12.804,5.267,.067,.312,p.oak,'timber')
    })
  }
  for(const u of [-5.88,5.88])for(const d of [2.41,5.21]) {
    shop.topple(u,d,()=>{
      shop.box(u,.443,d,3.897,.838,1.66,p.oak,'timber',true)
      for(let i=0;i<5;i++) {
        shop.box(u,.999,d-.567+i*.281,3.673,.408,.233,[p.plum,p.rose,p.sea][i%3])
        shop.put(rack,u,1.035,d-.695+i*.281,3.61,.38)
      }
      shop.box(u,.737,d-.809,3.96,.237,.179,p.walnut,'timber')
    })
  }
  const album=g.press.plate('Ascolto libero',437,94,(c,w,h)=>{
    c.fillStyle='#372143'
    c.fillRect(0,0,w,h)
    for(let i=0;i<5;i++){
      c.fillStyle=['#7bd3c2','#f7a16d','#df6471','#e6ce81','#c7b9ff'][i]
      const a=i*13
      c.fillRect(a,16,9,62)
      c.fillRect(w-a-9,16,9,62)
    }
    letter(c,'ASCOLTO LIBERO',84,21,269,32,'#f5dabd')
    letter(c,'VINILI    ·    CD    ·    MUSICASSETTE',93,63,251,11,'#eb9f7d')
  },.044)
  shop.box(0,4.036,13.539,8.264,1.467,.242,p.plum)
  shop.put(album,0,4.033,13.406,8.074,1.362)
  shop.counter(-4.42,9.258,5.48,p.plum)
  shop.prop('turntable',-4.11,1.237,9.148)
  shop.prop('piano',4.649,.733,9.678)
  shop.prop('chair',-3.23,.599,10.714)
  shop.prop('monitor',-6.186,1.384,9.25)
}

function tvTest(g:Block,kind:number) {
  return g.press.plate(`Monoscopio ${kind}`,222,162,(c,w,h)=>{
    const colors=['#d4cdc9','#e2c636','#64d9da','#30ac69','#ce507c','#d74b33','#3754a8']
    for(let j=0;j<7;j++) {
      c.fillStyle=colors[(kind+j)%7]
      c.fillRect(j*w/7,0,w/7+1,h)
    }
    c.fillStyle='#232631'
    c.fillRect(0,112,w,50)
    for(let i=0;i<11;i++){
      c.fillStyle=`rgba(255,255,255,${i/11})`
      c.fillRect(i*20,112,20,19)
    }
    c.fillStyle='#1f2230'
    c.fillRect(41,63,140,38)
    letter(c,kind?'PROVE  2':'AURORA  TV',49,73,124,18,'#f1f1db','bold 100px monospace')
    for(let i=0;i<h;i+=3) {
      c.fillStyle='#15152144'
      c.fillRect(0,i,w,1)
    }
  },0)
}

function electric(shop:Store) {
  const {g}=shop
  const board=g.press.plate('Offerta TV',394,97,(c,w,h)=>{
    c.fillStyle='#2d4673'
    c.fillRect(0,0,w,h)
    c.fillStyle='#e29138'
    c.fillRect(0,0,131,h)
    letter(c,'21″',22,15,84,66,'#182c43')
    letter(c,'TELECOLORE',152,12,212,27,'#f6eadb')
    letter(c,'L. 499.000',154,50,207,35,'#f9d174')
  },.06)
  for(let bank=0;bank<3;bank++){
    const u=(bank-1)*5.11
    shop.box(u,4.253,12.437,4.934,1.106,.201,p.indigo)
    shop.put(board,u,4.254,12.327,4.824,1.049)
    shop.topple(u,12.22,()=>{
      shop.box(u,.359,12.22,4.918,.692,1.13,p.blue,'coat',true)
      shop.box(u,2.083,12.435,4.912,2.859,.754,p.graphite,'coat',true)
      for(let j=0;j<4;j++)for(let i=0;i<3;i++){
        const a=u+(j-1.5)*1.201,y=1.169+i*.943
        shop.box(a,y,12.017,1.166,.93,.112,p.ink)
        if((j+2*i+bank)%7===2)shop.box(a,y,11.932,.99,.749,.069,p.night,'window')
        else shop.put(tvTest(g,bank%2),a,y,11.942,.997,.739)
        shop.box(a+.478,y-.421,11.94,.043,.026,.069,p.coral,'red')
      }
    },2.51)
  }
  for(const k of [-1,1]) {
    const u=5.143*k
    shop.counter(u,7.4,5.832,p.blue)
    for(let i=-1;i<=1;i++)shop.prop('monitor',u+i*1.528,1.378,7.325,.039*i)
    shop.prop('fridge',u+1.731,.999,2.44,.076*k,k>0?p.mint:p.ivory)
    shop.prop('washer',u-.272,.503,2.273,.02*k)
    shop.prop('washer',u-1.663,.496,2.233,-.098*k)
  }
}

function furniture(shop:Store) {
  const {g}=shop
  for(const u of [-5.087,5.087]) {
    shop.topple(u,12.593,()=>{
      shop.box(u,1.54,12.593,5.264,3.076,1.116,p.walnut,'timber',true)
      for(let i=-2;i<=2;i++) {
        const a=u+i*1.034
        shop.box(a,1.616,11.987,.986,2.724,.102,p.oak,'timber')
        shop.box(a+.371,1.366,11.888,.053,.541,.103,p.brass,'iron')
      }
    })
  }
  shop.counter(-5.344,3.816,4.71,p.pine)
  shop.prop('angleLamp',-4.31,1.543,3.813)
  shop.prop('globe',-6.33,1.472,3.86)
  shop.prop('sofa',4.381,.564,4.095)
  shop.prop('sofa',5.022,.564,8.734,-.663,p.teal)
  shop.prop('office',-3.876,.798,8.84,-.462)
  for(let i=0;i<3;i++)shop.prop('toilet',3.31+i*1.571,.469,1.546,i*.107)
  const ticket=g.press.plate('Salotto buono',256,106,(c,w,h)=>{
    c.fillStyle='#195348'
    c.fillRect(0,0,w,h)
    letter(c,'SALOTTO  BUONO',11,16,234,28,'#fff3db')
    letter(c,'A PARTIRE DA L. 399.000',18,68,220,17,'#eec260')
  })
  shop.put(ticket,0,2.696,13.727,4.138,1.718)
}

function produce(shop:Store) {
  const {g}=shop
  for(let i=0;i<3;i++)for(const k of [-1,1]){
    const u=4.376*k,d=3.369+i*3.51
    shop.topple(u,d,()=>{
      shop.box(u,.465,d,4.58,.91,1.903,p.pine,'coat',true)
      for(let j=-1;j<=1;j++){
        const a=u+1.47*j
        shop.box(a,.951,d,1.416,.28,1.781,p.oak,'timber')
        for(let l=-1;l<=1;l++)for(let b=-1;b<=1;b++) {
          const [x,y,z]=shop.at(a+l*.431,1.063,d+b*.52)
          g.pipe([x,y,z],[x,y+.239,z],.204,[p.red,p.lemon,p.melon,p.lime][(i+j+2)%4],'coat',6,.119)
        }
      }
      shop.box(u,1.06,d-1.015,2.48,.324,.087,p.ivory)
      shop.put(g.press.type(['PESCHE','MELE','PERE'][i],4.7),u,1.06,d-1.067,1.631,.214,p.pine)
    })
  }
  shop.prop('cart',.767,.576,4.712,-.562)
  shop.prop('cart',-1.281,.576,8.137,.343)
  shop.counter(0,12.61,8.256,p.teal)
  for(let j=-2;j<=2;j++)shop.prop('melon',j*.696,1.319,12.546)
}

function warehouse(shop:Store) {
  const {g}=shop
  for(const k of [-1,1]) {
    shop.box(k*6.79,2,.157,2.99,4,.289,p.sea,'iron',true)
    for(const d of [2.83,6.99,11.18]) {
      const u=k*6.74
      for(const y of [.191,2.11,4.126])shop.box(u,y,d,2.614,.144,3.974,p.lemon,'iron',true)
      for(const t of [-1,1])for(const a of [-1,1])shop.box(u+t*1.273,2.15,d+a*1.915,.137,4.282,.137,p.indigo,'iron',true)
      for(let i=0;i<3;i++)for(let j=0;j<2;j++) {
        for(let l=0;l<2;l++)g.breakable([1.116,1.28,1.075],shop.at(u+(j-.5)*1.173,.912+1.919*l,d+(i-1)*1.219),'wood',
          (i+j+l)%2?p.oak:p.sand,undefined,`Merce ${u} ${d} ${l}`)
      }
    }
  }
  shop.prop('freight',2.24,.473,6.36)
  shop.prop('freight',-2.27,.473,8.91)
  shop.prop('freight',-2.27,.473,4.77)
}

type Shopfit=(shop:Store)=>void
type Unit=[string,number,Shopfit?]
const tenants:Unit[][]=[
  [['RITIRO MERCI',0,warehouse],['Luna & Lino',1],['Piano Quarto',4,furniture],['OTTICA 9',3],['Fuori Giri',2,music],['Stampa Subito',5,copyShop]],
  [['CICLOPISTA',0],['Sotto Casa',2,produce],['Il Nastrino',4],['Elettrì',3,electric],['GIRASOLE',5],['Cuoio Vivo',1]],
  [['La Granita',1],['PRIMO SCATTO',3,studio],['Arcobaleno',2],['DUE PASSI',0],['Millelire',1],['CINEMA IRIDE',2,cinema]],
  [['BISCOTTERIA',4],['Erbe & Spezie',1],['Fuori Pista',5,sports],['ATTICO 7',2],['ORBITA 84',3,arcade],['Viaggi Azzurri',0]],
]

export function shops(town:Estate,light:Lighting) {
  for(const [row,units] of tenants.entries()) {
    const s=row%2?1:-1,y=row<2?0:level
    town.block(`Vetrine ${s>0?'est':'ovest'} · ${row<2?'terra':'primo'}`,s*27,0,232,g=>{
      for(const [i,[title,variant,fit]] of units.entries()) {
        const shop=new Store(g,town,s,y,(i-2.5)*bay)
        facade(shop,title,variant,fit,light)
        if(!fit&&i%2===0)shop.put(poster(g,(i+row)%4),-6.88,1.663,-.027,1.41,2.042)
      }
    })
  }
}
