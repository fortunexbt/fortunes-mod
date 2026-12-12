import { Vector3 } from 'three'
import { arcade as cartridge, type GameId, titles } from '../arcade'
import { letter } from '../district/estate'
import type { Hit } from '../sim/types'
import type { Range } from '../station/destruction'
import type { Surface } from '../world-contract'
import { level, paint as p } from './plan'
import type { Store } from './shops'
import { disc, poster } from './signs'

type Cabinet={id:GameId,part:Range['part'],body:Vector3,deck:Vector3}
const cabinets=new WeakMap<Surface,Cabinet[]>()
const games:GameId[]=['salto','blocco','saturno']

// Both solid boxes share the foundation with every other fixture. Test the
// actual hit collider in its rest pose so occluders, falls and rewinds work.
export function cabinetAt(surface:Surface,hit?:Hit):GameId|undefined {
  const bank=cabinets.get(surface)
  if(!bank||!hit||hit.piece)return
  const p=new Vector3(),center=hit.collider.translation()
  for(const {id,part,body,deck} of bank) {
    p.copy(center).applyMatrix4(part.inverse)
    if(p.distanceToSquared(body)<.00001||p.distanceToSquared(deck)<.00001)return id
  }
}

function cabinet(shop:Store,u:number,d:number,kind:number) {
  const {g}=shop,id=games[kind]
  const screen=g.press.plate(`Gioco ${kind}`,170,134,(c,w,h)=>{
    c.scale(w/320,h/240)
    cartridge(id,125+kind).draw(c)
  },0)
  // This case falls in one piece. A second shattered copy would cover the controls.
  shop.topple(u,d,()=>{
    const surface=g.damage.original
    let bank=cabinets.get(surface)
    if(!bank){bank=[];cabinets.set(surface,bank)}
    bank.push({id,part:g.damage.current,body:new Vector3(...shop.at(u,1.035,d)),deck:new Vector3(...shop.at(u,1.086,d-.675))})
    const color=[p.rose,p.blue,p.teal][kind]
    shop.box(u,1.035,d,1.134,2.053,.88,p.ink,'coat',true)
    shop.box(u,.614,d-.47,1.157,.931,.322,color)
    for(const s of [-1,1]) {
      shop.box(u+s*.551,1.156,d-.327,.074,1.83,.444,color)
      shop.box(u+s*.551,1.298,d-.556,.081,1.588,.027,p.mint,'cold')
    }
    shop.put(screen,u,1.504,d-.449,.95,.731)
    shop.box(u,2.031,d-.532,1.18,.27,.25,color)
    shop.put(g.press.type(titles[id].toUpperCase(),5.42),u,2.036,d-.665,.977,.165)
    shop.box(u,1.086,d-.675,1.212,.17,.637,p.graphite,'iron',true)
    const [x,y,z]=shop.at(u-.298,1.179,d-.749)
    g.post(x,z,y,.161,.032,p.tin,'iron',6)
    g.post(x,z,y+.136,.087,.067,p.red,'coat',7)
    for(let i=0;i<3;i++) {
      const [x,y,z]=shop.at(u+.11+i*.129,1.173,d-.77+i*.04)
      g.post(x,z,y,.034,.054,i?p.coral:p.lemon,'lamp',8)
    }
    shop.box(u,.593,d-.661,.247,.405,.064,p.ink)
    shop.box(u,.717,d-.708,.104,.051,.041,p.coral,'red')
  },1.21,'cabinet')
}

export function arcade(shop:Store) {
  const {g}=shop
  shop.box(0,2.486,13.71,16.524,4.969,.092,p.indigo)
  shop.box(0,.015,6.83,16.484,.025,13.641,p.plum,'rubber')
  for(let i=0;i<10;i++) {
    cabinet(shop,(i-4.5)*1.463,12.784,i%3)
    shop.box(0,3.012+i*.138,13.64,16.454,.061,.084,i%3?p.pink:p.ice,i%3?'red':'cold')
  }
  for(const s of [-1,1])for(let i=0;i<3;i++)cabinet(shop,s*(3.681+i*1.573),3.49,(i+1)%3)
  shop.prop('billiards',-4.31,.506,8.118)
  shop.prop('billiards',4.213,.506,8.217)
  shop.prop('horse',-5.727,.619,1.384,.267)
  shop.prop('vending',6.893,1.014,1.314,-.186)
  shop.prop('hopper',4.194,.522,1.413)
  g.text('SALA GIOCHI',[35.537,level+3.686,25.5],7.268,.712,p.ice,shop.across)
}

export function cinema(shop:Store) {
  const {g}=shop
  shop.box(0,2.41,13.515,16.61,4.81,.239,p.plum,'coat',true)
  shop.box(0,.023,6.672,16.534,.038,13.345,p.red,'rubber')
  const film=g.press.plate('Intervallo',580,225,(c,w,h)=>{
    const sun=c.createLinearGradient(0,0,0,225)
    sun.addColorStop(0,'#26214a')
    sun.addColorStop(.64,'#df734f')
    sun.addColorStop(1,'#53395b')
    c.fillStyle=sun
    c.fillRect(0,0,w,h)
    disc(c,418,107,77,'#ffc471')
    for(let i=0;i<2;i++) {
      c.fillStyle=i?'#28223f':'#784266'
      c.beginPath()
      c.moveTo(0,h)
      for(let x=0;x<=w;x+=5)c.lineTo(x,132+i*44+Math.sin(x*.021+i*7)*22+Math.sin(x*.039)*12)
      c.lineTo(w,h)
      c.fill()
    }
    letter(c,'Intervallo',48,53,314,63,'#fff0c7','italic bold 100px Georgia, serif')
    letter(c,'IL SECONDO TEMPO È IN RITARDO',54,139,292,10,'#f1e4ce')
    for(let i=0;i<h;i+=4) {
      c.fillStyle='#27183934'
      c.fillRect(0,i,w,1)
    }
  },.012)
  shop.box(0,2.714,13.201,10.421,4.114,.176,p.ink,'iron',true)
  shop.put(film,0,2.712,13.103,10.062,3.91)
  for(const s of [-1,1]) {
    shop.put(poster(g,s>0?1:0),s*6.616,2.17,13.377,2.143,3.121)
    for(let row=0;row<4;row++) {
      const d=2.67+row*2.087
      shop.topple(s*4.143,d,()=>{
        shop.box(s*4.143,.22,d,5.336,.437,.647,p.ink,'iron',true)
        shop.box(s*4.143,.747,d-.37,5.334,.943,.192,p.plum,'coat',true)
        for(let i=0;i<6;i++) {
          const u=s*(1.962+.881*i)
          shop.box(u,.53,d,.808,.232,.781,p.rose,'rubber')
          shop.box(u,.916,d-.374,.788,.913,.225,p.red,'rubber')
          shop.box(u,.932,d-.497,.687,.713,.052,p.rose,'rubber')
          shop.box(u,.973,d-.538,.122,.103,.023,p.brass,'iron')
          shop.box(u+s*.403,.651,d,.087,.271,.746,p.walnut,'timber')
        }
      },1.77)
      shop.box(s*7.634,.049,d,.35,.066,.094,p.lemon,'lamp')
    }
  }
  shop.prop('soda',-.512,.108,8.413)
  shop.prop('standee',6.971,.958,1.465,.127)
}

export function sports(shop:Store) {
  const {g}=shop
  for(const s of [-1,1]) {
    const u=s*4.716
    shop.box(u,.026,7.194,5.856,.04,12.118,p.sand,'timber')
    for(const k of [-1,1])shop.box(u+k*2.764,.065,7.194,.254,.123,12.119,p.pine,'coat',true)
    for(let i=0;i<4;i++)shop.box(u+(i-1.5)*1.18,.058,4.641,.052,.025,5.586,p.walnut,'timber')
    shop.box(u,1.47,13.364,5.942,2.938,.311,p.indigo,'coat',true)
    shop.put(g.press.type(s<0?'PISTA   1':'PISTA   2',5),u,2.259,13.183,3.629,.69)
    for(let j=0;j<3;j++)for(let k=0;k<=j;k++)shop.prop('pin',u+(k-j*.5)*.873,.806,10.281+j*.798)
    shop.prop('bowling',u,.739,2.134)
  }
  shop.prop('football',-.165,.19,7.038)
  shop.prop('ball',.107,.688,10.843)
}
