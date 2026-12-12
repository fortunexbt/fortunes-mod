import * as T from 'three'
import { Kit, type P, half, sides, tau, top } from '../objects/kit'
import { alloy, brass, dark, ink, ivory, light, orange, paint, rand, steel } from '../objects/surfaces'
import { atmosphere } from './devices'

const gold=steel(0xffcb76)
const zero:P=[0,0,0]
const rates=[.08,1.56,.86,-1.12]
const colors=[0x72e8ff,0xffcf5a,0xc399ff,0xff673a]

/** All dial dimensions are millimetres, relative to the field origin on the back of the hand. */
function makeDial(mode:number){
  const k=new Kit(),f=new Kit()
  const lit=light(colors[mode])
  const trim=[paint(0x197e86),paint(0xbe361f),paint(0x46316c),orange][mode]
  const edge=mode===0?alloy:gold
  k.lathe(dark,zero,[[42,-12],[49,-12],[51,-8],[51,-3],[47,0],[43,0],[42,-4],[42,-12]],zero,40)
  k.ring(edge,[0,-3,0],49,1.3,top,40)
  k.ring(lit,[0,0,0],44,.95,top,40)
  const count=[4,8,2,6][mode]
  for(let i=0;i<count;i++)k.frame(zero,[0,(i+.5)*tau/count,0],()=>{
    k.box(ink,[0,-6,48],[18,14,12],3)
    k.box(trim,[0,1.5,47],[16,8,13],2)
    k.box(lit,[0,5.5,48],[9,1,2],.4)
    if(mode===0){
      k.pole(brass,[0,3,44],[0,20,37],3.7)
      for(let j=0;j<3;j++){
        const z=42-j*1.6,y=7+j*3.6
        k.pole(ivory,[0,y,z],[0,y+2.6,z-1],5.4,5.4)
      }
      k.orb(edge,[0,22,36],[6.2,6.2,6.2],zero,12)
      k.ring(lit,[0,23,36],6,.86,top,14)
    }else if(mode===1){
      k.pole(gold,[0,5,43],[0,11,43],4.6)
      k.orb(lit,[0,12,43],[3.6,3.8,3.6],zero,8)
    }else if(mode===2){
      k.path(brass,[[0,1,48],[0,14,47],[0,23,38],[0,26,32]],3,9)
      k.pole(dark,[0,26,41],[0,26,30],6)
      k.pole(lit,[0,26,42],[0,26,39],3.5)
    }else{
      k.pole(gold,[0,4,43],[0,17,37],3.2)
      k.box(dark,[0,17,36],[14,7,9],2.6)
      k.box(lit,[0,20,36],[10,1.4,4],.5)
    }
  })
  if(mode===0){
    for(let i=0;i<4;i++)f.frame(zero,[0,tau*(i+.5)/4,0],()=>{
      const bends:P[]=[[0,0,34],[-3,1,24],[3,-2,19],[-2,1.5,9],[0,-1.3,0]]
      for(let j=1;j<bends.length;j++)f.pole(lit,bends[j-1],bends[j],.85,.61,6)
    })
    f.orb(lit,zero,[6,6,6],zero,12)
  }else if(mode===1){
    const random=rand(790)
    const paper=[0xffbd3d,0xf44321,0x68fafe,0xfff0a3,0xecc88c,0x61d7b3]
    for(let j=0;j<29;j++){
      const a=j*2.4,r=9+random()*26
      f.box(light(paper[j%paper.length]),[r*Math.sin(a),random()*18-8,r*Math.cos(a)],
        [2+random()*2,.6,3+random()*4],0,[random()*2,random()*2,random()*2])
    }
    f.ring(lit,zero,8,.95,top,20)
  }else if(mode===2){
    f.ring(gold,zero,31,1.44,[half+.68,0,0],40)
    f.ring(lit,zero,28,.75,[half+.68,0,0],40)
    f.ring(alloy,zero,26,1,[.73,.65,.3],36)
    f.ring(lit,zero,24,.6,[.73,.65,.3],36)
    for(const s of sides)f.orb(edge,[31*s,0,0],[2.5,2.5,2.5],zero,8)
  }else{
    k.ring(gold,[0,16,0],36,1.1,top,40)
    for(let j=0;j<3;j++)f.frame(zero,[0,j*tau/3,0],()=>{
      f.ring(lit,zero,26,.76,top,20,1.61)
      f.orb(lit,[26,0,0],[2.1,2.1,2.1],zero,8)
    })
  }
  const root=k.build(),dial=f.build()
  if(mode>1)dial.add(new T.Mesh(new T.SphereGeometry(mode===2?16:19,28,18),atmosphere(mode===3)))
  root.name=['Static','Confetti','Orbit','Daylight'][mode]
  root.scale.setScalar(.001)
  root.add(dial)
  root.traverse(o=>{o.castShadow=false;o.receiveShadow=false})
  return {root,dial}
}

/** Mount once on createGauntlet().tip. A negative mode parks all four displays. */
export function createDials(tip:T.Object3D) {
  const dials:ReturnType<typeof makeDial>[]=[]
  let active=-1
  return (mode:number,time:number,flash:number)=>{
    if(active!==mode){
      if(dials[active])tip.remove(dials[active].root)
      active=mode
      if(mode>=0&&mode<colors.length){
        dials[mode]??=makeDial(mode)
        tip.add(dials[mode].root)
      }
    }
    if(!dials[active])return
    const dial=dials[active].dial
    const sway=Math.sin(time*2.38)
    const speed=rates[active]
    const angle=active===0?Math.sin(time*46)*speed:time*speed
    dial.rotation.set(active===3?.28*sway:0,angle,0)
    dial.position.y=active===0?22+Math.sin(time*35)*1.6:26+1.5*sway+flash*9
    dial.scale.setScalar(active===0?1+.045*Math.sin(time*54):1+.07*sway+flash*.35)
  }
}
