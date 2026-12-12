import type { District } from '../district/estate'
import type { Site } from '../sim/routes'

export interface Galleria extends District {
  step(seconds:number):void
}

export const level=5.6,roof=11.2,half=52
export const side=14,front=22,wall=36,bay=17
export const pool={x:80,z:-4,w:24,d:44,depth:2.55}
export const rampX=17.8
export const sites:Site[]=[
  {name:'Galleria Aurora',pos:[0,.92,32],yaw:0,pitch:.132,short:'After hours',kind:'Fountain · Escalators'},
  {name:'Fuori Giri',pos:[-18.1,.92,25.5],yaw:Math.PI*.5,pitch:-.017,short:'One last record',kind:'Records · Instruments'},
  {name:'Elettrì',pos:[18.1,.92,8.5],yaw:-Math.PI*.5,pitch:-.03,short:'The appliance sale',kind:'TVs · Washers'},
  {name:'Orbita 84',pos:[20.2,level+.92,25.5],yaw:-Math.PI*.5,pitch:-.066,short:'Insert token',kind:'Upstairs · Arcade'},
  {name:'Terrazza',pos:[0,level+.92,-35.3],yaw:0,pitch:-.043,short:'Lunch for one',kind:'Upstairs · Food court'},
  {name:'Magazzino',pos:[-49,.92,-42.5],yaw:-Math.PI*.5,pitch:.014,short:'Goods in',kind:'Cargo · Forklift'},
  {name:'Lido a secco',pos:[80,.92,22.4],yaw:0,pitch:-.118,short:'No running',kind:'Empty pool · Diving'},
  {name:'Parcheggio',pos:[14.2,.92,111],yaw:-.102,pitch:.082,short:'Direct to the shops',kind:'Parking · Vehicle ramp'},
]

export const paint={
  ink:0x1e2334,night:0x182b3c,plum:0x512d4b,violet:0x654471,rose:0xb54b67,coral:0xdd604f,
  pink:0xff839c,peach:0xe9a081,lime:0xcece75,melon:0xef8556,lemon:0xffcd48,red:0xb93439,
  sea:0x194f54,pine:0x176863,teal:0x288e8c,mint:0x8dd3c4,ice:0xb9e8e4,pane:0x9bd3d9,
  indigo:0x284372,blue:0x376795,sky:0x71a1b7,plaster:0xe5ccbb,sand:0xddb994,
  ivory:0xf4e1c4,white:0xfff7e9,brass:0xc79551,alloy:0xbac7c7,tin:0x778389,
  zinc:0x555e66,graphite:0x303743,oak:0xa7724c,walnut:0x593b35,clay:0xb76a4c,
  slab:0x928e87,stone:0xc7bcb1,brick:0x8b493a,olive:0x5d7650,
}
