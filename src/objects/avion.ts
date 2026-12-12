import * as T from 'three'
import type { Ride } from '../sim/vehicles'
import { type P, half, sides, tau } from './kit'
import { alloy, brass, dark, hero, steel } from './surfaces'
import { Airframe, blue, enamel, gold, lacquer, stripe } from './avionFinish'
import { cockpit } from './avionCabin'
import { runningGear } from './avionEngine'
import { ribs } from './avionFrame'
import { wings } from './avionWings'

export { avionEye, avionSeat } from './avionFrame'
type Rib=typeof ribs[number]

function station(f:Rib,t:number):P{
  const {z,width,y,height}=f
  const aperture=z<=-.38||z>=1.025?0:z<.205?Math.sqrt(1-((z-.205)/.585)**2):1-((z-.205)/.82)**4
  const gap=Math.asin(.371*aperture/width)
  const a=gap+(tau-gap*2)*t
  return [width*Math.sin(a),y+height*Math.cos(a),z]
}
function side(f:Rib,s:number,t:number,lift=.006):P{
  return [(f.width*Math.sqrt(1-t*t)+lift)*s,f.y+f.height*t,f.z]
}
function fuselage(k:Airframe){
  const sections=ribs.map(f=>Array.from({length:37},(_,j)=>station(f,j/36)))
  k.sheet(hero,sections,true)
  const opening=ribs.slice(4,12)
  const rim=[...opening.map(f=>station(f,0)),...opening.slice(0,-1).reverse().map(f=>station(f,1))]
  for(const s of sides){
    const skin=(t:number,a:number,n=1)=>ribs.map(f=>Array.from({length:n+1},(_,i)=>side(f,s,t+(a-t)*i/n)))
    k.sheet(stripe,skin(-.23,.288,7),s<0)
    k.sheet(gold,skin(.32,.357),s<0)
    k.sheet(blue,skin(-.313,-.264),s<0)
    // The paint follows the tapered longerons on both sides.
    const mark=(a:number,b:number,low:number,high:number,text:'service'|'snail'|'label')=>{
      const row=ribs.slice(a,b+1)
      const points=Array.from({length:8},(_,j)=>row.map(f=>side(f,s,low+(high-low)*j/7,.014)))
      k.sheet(stripe,points,s>0,text,(i,j)=>{
        const t=(row[j].z-row[0].z)/(row[row.length-1].z-row[0].z)
        return [s>0?1-t:t,i/7]
      })
    }
    mark(1,8,-.211,.251,'service')
    mark(9,12,-.606,.667,'snail')
    mark(12,16,-.72,-.422,'label')
    for(let i=2;i<=5;i++){
      const f=ribs[i]
      for(const a of [-.61,.547,.752]){
        const x=side(f,s,a,.004)
        k.pole(brass,x,[x[0]+s*.008,x[1],x[2]],.012,.011,6)
      }
    }
    for(let j=0;j<5;j++){
      const z=-1.613+j*.093
      k.box(dark,[s*.425,.353,z],[.026,.129,.022],.008,[.212,0,-s*.673])
      k.box(alloy,[s*.427,.36,z-.009],[.025,.136,.013],.005,[.212,0,-s*.673])
    }
    k.pole(steel(0x756453),[s*.428,-.049,.838],[s*.109,.014,3.073],.005,.005,5)
    k.pole(alloy,[s*.177,.029,2.733],[s*.095,.018,3.074],.012,.01,7)
    k.path(dark,[[s*.358,-.179,.759],[s*.507,-.317,.733],[s*.583,-.369,.713]],.019,9,7)
    k.pole(zincFinish,[s*.582,-.367,.609],[s*.582,-.367,.824],.023,.024,8)
    for(const z of [-1.814,-.864]){
      k.box(brass,[s*.396,-.229,z],[.062,.081,.038],.008,[0,0,s*.533])
    }
  }
  for(const i of [1,3,5,12]){
    const f=ribs[i]
    k.path(i===1?gold:brass,Array.from({length:31},(_,j)=>station(f,j/30)),i===1?.013:.005,34,6)
  }
  k.pole(blue,[0,.494,-1.554],[0,.54,-1.554],.047,.048,11)
  k.pole(brass,[0,.534,-1.554],[0,.56,-1.554],.057,.059,10)
  k.pole(dark,[0,.219,2.39],[0,.312,2.375],.019,.014,8)
  k.ring(brass,[0,.322,2.375],.023,.005,[0,half,0],16)
  return rim
}
const zincFinish=steel(0xbab9a8)
let template:T.Group|undefined
export function avion(tint=lacquer){
  if(!template){
    const root=new T.Group(),k=new Airframe()
    root.name='avion'
    const rim=fuselage(k)
    wings(k,root)
    runningGear(k,root)
    cockpit(k,root,rim)
    root.add(k.part('airframe'))
    template=root
  }
  const copy=template.clone()
  if(tint!==lacquer)copy.traverse(o=>{
    if(o instanceof T.Mesh&&o.material===enamel())o.material=enamel(tint)
  })
  return copy
}

const tires=['wheelL','wheelR','tailwheel']
export function poseAvion(root:T.Group,ride:Ride){
  const rotate=(name:string,axis:'x'|'y'|'z',angle:number)=>{
    const part=root.getObjectByName(name)
    if(part)part.rotation[axis]=angle
  }
  const roll=ride.steer,elevator=ride.elevator??0
  rotate('propeller','z',-.76+ride.spin)
  rotate('aileronL','x',roll*.291)
  rotate('aileronR','x',-roll*.291)
  rotate('rudder','y',roll*.34)
  rotate('elevator','x',-elevator*.32)
  rotate('yoke','z',-roll*.31)
  rotate('yoke','x',elevator*.23)
  rotate('throttle','x',-(ride.throttle??0)*.62)
  rotate('air','z',2.34-4.68*Math.min(1,ride.speed*3.6/160))
  rotate('rpm','z',2.34-4.68*ride.rpm)
  rotate('alt','z',2.34-4.68*T.MathUtils.clamp(ride.p.previous.y/200,0,1))
  rotate('compass','z',ride.yaw)
  for(const [i,w] of ride.wheels.entries()){
    const tire=root.getObjectByName(tires[i])
    if(tire)tire.rotation.set(w.spin,w.turn,0,'YXZ')
  }
}
