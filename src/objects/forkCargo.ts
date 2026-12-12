import { Works } from './forkFinish'
import { Kit, type P, front, half, sides, top } from './kit'
import { type Skin, dark, paint, rand, rubber, steel, zinc } from './surfaces'

const pine=(color:number|null):Skin=>['pine',color]
const wood=pine(null),nail=steel(0x594b3d)
const zero:P=[0,0,0]

export function pallet(tint=0xc89961){
  const k=new Kit(),print=new Works()
  const rng=rand(705)
  for(const x of [-.615,0,.615]){
    k.box(wood,[x,-.021,0],[1.21,.154,.162],.005,[0,half,0])
    k.box(pine(0x96643d),[x,-.089,0],[1.216,.022,.166],.003,[0,half,0])
    for(const s of sides){
      const rot:P=s>0?zero:front
      for(let j=0;j<7;j++){
        const w=.155-rng()*.042
        k.box(pine(0x94633d),[x,-.067+j*.017,s*.605],[w,.0018,.0016])
      }
      if(x===0)print.decal('wood',[x,-.007,s*.607],.132,.068,rot)
      else k.box(paint(0x317781),[x,-.024,s*.606],[.034,.137,.003])
    }
  }
  for(let i=0;i<8;i++){
    const z=(i-3.5)*.154
    k.box(i%3===0?pine(0xd0a776):wood,[0,.078,z],[1.397,.044,.141],.003)
    for(const x of [-.615,0,.615])for(const s of sides){
      const u=x+.046*s,a=z+.018*(rng()-.5)
      k.pole(nail,[u,.099,a],[u,.1005,a],.007,.007,7)
      k.pole(zinc,[u,.1005,a],[u,.101,a],.004,.0035,6)
    }
    for(const s of sides){
      k.box(pine(0xa6754e),[s*.698,.082,z],[.002,.003,.121])
      if(i===0||i===7)k.box(dark,[s*.561,.0782,z],[.018,.046,.144],.001)
    }
  }
  const group=k.build(tint)
  group.name='pallet'
  group.add(print.part('millStamp'))
  return group
}

export function carton(tint=0xb88552){
  const k=new Works()
  const kraft=rubber(tint),inside=rubber(0x77532e),tape=paint(0xbd995c)
  k.box(kraft,zero,[.65,.607,.567],.009,undefined,2)
  k.box(tape,[0,.3035,0],[.072,.0015,.552])
  k.box(inside,[0,.3044,0],[.002,.001,.549])
  for(const s of sides){
    const face:P=s>0?zero:front
    k.box(tape,[0,0,s*.283],[.072,.583,.002],.0008)
    k.decal('fragile',[-s*.16,.056,s*.284],.21,.11,face)
    k.decal('waybill',[s*.172,-.116,s*.284],.229,.115,face)
    k.decal('waybill',[s*.3256,.021,.015],.354,.174,[0,s*half,-.018])
    for(const y of [-.28,.28]){
      k.box(inside,[s*.3251,y,0],[.0007,.0019,.53])
      k.box(inside,[0,y,s*.2836],[.605,.0012,.0007])
    }
    for(let i=0;i<3;i++)k.box(inside,[s*.318,-.285+i*.015,.283],[.006,.002,.001],0,[0,0,.15])
  }
  k.decal('fragile',[.16,.304,.011],.291,.145,[top[0],0,half])
  k.decal('waybill',[-.163,.304,.026],.35,.174,[top[0],0,-half])
  return k.part('carton')
}
