import type * as T from 'three'
import { type P, half, pi, sides, tau } from './kit'
import { alloy, brass, dark, hero, rubber, steel, zinc } from './surfaces'
import { Airframe, blue, cord, gold, stripe, walnut } from './avionFinish'
import { gear, hub } from './avionFrame'

const copper=steel(0xb56332),tyre=rubber(0x282827),iron=steel(0x475157)
const plane:P=[0,0,0]
const axis:P=[half,0,0]
function radial(k:Airframe){
  k.lathe(hero,[0,.062,0],[[.467,-2.116],[.549,-2.085],[.563,-2.047],[.555,-1.993],[.498,-1.875]],axis,38)
  k.ring(gold,[0,.062,-2.048],.558,.013,plane,38)
  k.ring(copper,[0,.062,-2.081],.46,.036,plane,36)
  k.pole(dark,[0,.062,-2.318],[0,.062,-1.946],.209,.361,26)
  k.lathe(iron,[0,.062,0],[[.103,-2.47],[.142,-2.44],[.19,-2.389],[.25,-2.31],[.252,-2.188]],axis,28)
  k.ring(alloy,[0,.062,-2.368],.21,.019,plane,29)
  k.pole(brass,[0,.062,-2.508],[0,.062,-2.424],.088,.117,18)
  for(let i=0;i<7;i++)k.frame([0,.062,-2.234],[0,0,i*tau/7],()=>{
    const fins:[number,number][]=[[.086,.164],[.105,.231]]
    for(let i=0;i<10;i++){
      const y=.251+i*.025,r=i<6?.103:.13
      fins.push([r,y],[r+.032,y+.004],[r+.032,y+.012],[r,y+.015])
    }
    fins.push([.134,.506],[.114,.536],[.045,.539])
    k.lathe(iron,plane,fins,plane,12)
    k.pole(zinc,[0,.496,0],[0,.537,0],.149,.124,12)
    k.pole(dark,[0,.534,0],[0,.572,0],.106,.094,10)
    k.pole(brass,[0,.569,0],[0,.591,0],.046,.043,6)
    for(const s of sides){
      k.pole(alloy,[s*.047,.191,-.129],[s*.085,.502,-.121],.013,.012,7)
      k.pole(brass,[s*.085,.481,-.121],[s*.085,.512,-.121],.022,.021,7)
      k.box(zinc,[s*.073,.526,-.059],[.086,.052,.163],.017,[0,0,s*.14])
    }
    k.path(copper,[[-.073,.458,.052],[-.168,.446,.09],[-.172,.427,.155],[-.134,.418,.188]],.033,7,8)
    k.path(tyre,[[.111,.48,-.093],[.162,.361,-.11],[.118,.221,-.166],[.065,.199,-.159]],.008,9,5)
    k.pole(stripe,[.102,.479,-.062],[.121,.481,-.108],.018,.016,7)
    k.pole(brass,[0,.201,-.16],[0,.201,-.128],.019,.02,6)
  })
  for(const s of sides){
    const outlet:P=[s*.47,-.391,-1.261]
    k.path(copper,[[s*.364,-.209,-2.041],[s*.416,-.348,-1.981],[s*.465,-.391,-1.771],outlet],.068,13,11)
    k.pole(iron,[s*.47,-.391,-1.399],outlet,.072,.077,12)
    k.pole(tyre,outlet,[s*.47,-.391,-1.257],.062,.062,12)
  }
}

function propeller(){
  const k=new Airframe()
  const blade=[
    [.069,.054,.041],[.168,.066,.044],[.33,.092,.037],[.578,.111,.032],
    [.783,.103,.024],[.936,.093,.017],[.973,.087,.015],[1.006,.082,.014],
    [1.052,.065,.012],[1.092,.039,.009],[1.107,.002,.003],
  ]
  const at=(i:number,j:number):P=>{
    const [r,w,t]=blade[i],a=tau*j/10,twist=.61-.49*r
    const x=Math.cos(a)*w,z=Math.sin(a)*t
    return [x*Math.cos(twist)+z*Math.sin(twist)+.046*r*r,r,z*Math.cos(twist)-x*Math.sin(twist)]
  }
  for(const angle of [0,pi])k.frame(plane,[0,0,angle],()=>{
    for(let i=0;i<blade.length-1;i++){
      const skin=i>=7?gold:i===6?stripe:i===5?hero:walnut
      k.sheet(skin,[i,i+1].map(n=>Array.from({length:11},(_,j)=>at(n,j))),true)
    }
    for(const j of [1,4,6,9])k.path(j%2?copper:cord,blade.slice(0,7).map((_,i)=>at(i,j)),.003,10,5)
    k.pole(brass,[0,.096,0],[.002,.215,0],.077,.066,14)
  })
  k.pole(iron,[0,0,-.064],[0,0,.081],.143,.133,24)
  k.pole(brass,[0,0,-.079],[0,0,-.062],.13,.14,24)
  k.orb(alloy,[0,0,-.082],[.076,.067,.094],undefined,14)
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.cos(a)*.108,y=Math.sin(a)*.108
    k.pole(iron,[x,y,-.101],[x,y,-.078],.014,.016,6)
  }
  const prop=k.part('propeller')
  prop.position.set(...hub)
  prop.rotation.z=-.76
  return prop
}

function wheel(x:number,y:number,z:number,r:number){
  const k=new Airframe()
  const profile:[number,number][]=[[.48,-.214],[.68,-.281],[.857,-.269],[.977,-.18],[1,0],[.977,.18],[.857,.269],[.68,.281],[.48,.214]]
  k.lathe(tyre,plane,profile.map(([u,v])=>[u*r,v*r]),[0,0,half],x?26:14)
  k.pole(dark,[-r*.241,0,0],[r*.241,0,0],r*.574,r*.574,18)
  for(const s of sides){
    const end=s*r
    k.pole(x?hero:alloy,[end*.235,0,0],[end*.321,0,0],r*.523,r*.44,18)
    k.pole(alloy,[end*.314,0,0],[end*.357,0,0],r*.173,r*.156,10)
    k.pole(brass,[end*.352,0,0],[end*.393,0,0],r*.093,r*.079,6)
    if(x&&s===Math.sign(x)){
      k.ring(stripe,[end*.313,0,0],r*.419,.007,[0,half,0],23)
      k.ring(iron,[end*.266,0,0],r*.731,.006,[0,half,0],24)
      for(let j=0;j<6;j++){
        const a=tau*j/6,u=Math.sin(a)*r*.283,v=Math.cos(a)*r*.283
        k.pole(zinc,[end*.322,u,v],[end*.334,u,v],.011,.011,6)
      }
    }
  }
  const part=k.part(x<0?'wheelL':x>0?'wheelR':'tailwheel')
  part.position.set(x,y,z)
  return part
}

export function runningGear(k:Airframe,root:T.Group){
  radial(k)
  root.add(propeller())
  for(const {x,y,z,r} of gear){
    root.add(wheel(x,y,z,r))
    if(x){
      const s=Math.sign(x),a:P=[x,y,z]
      const b:P=[s*.398,-.308,-1.187],d:P=[s*.382,-.307,.347]
      k.pole(blue,a,b,.044,.052,10)
      k.pole(blue,a,d,.037,.039,10)
      k.pole(dark,a,[-x*.413,-.231,-.677],.011,.011,6)
      k.pole(zinc,[s*.839,-.94,-.787],[s*.62,-.592,-1.024],.058,.064,9)
      k.pole(brass,[s*.62,-.592,-1.024],[s*.609,-.57,-1.039],.064,.063,9)
      k.pole(blue,[0,y+.021,z],[x,y,z],.042,.037,10)
      for(let i=0;i<4;i++)k.pole(rubber(0x493328),[s*(.746+i*.016),y+.002,z],[s*(.758+i*.016),y+.002,z],.059,.059,10)
    }else{
      k.pole(dark,[0,-.128,2.727],[0,-.322,2.962],.046,.029,9)
      for(const s of sides)k.pole(zinc,[0,-.292,2.941],[s*.067,y,z],.017,.02,7)
    }
  }
}
