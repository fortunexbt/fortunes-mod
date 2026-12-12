import type { XYZ } from '../world-contract'
import { bollard, stairs } from './access'
import type { Breakage, Yard } from './build'
import { amber, ash, ink, navy, oxide, pearl, safety, salt, steel } from './finish'
import type { Graphics } from './graphics'

const glass = 0x7ec5cf

// Every member here is owned by the damage simulation. Separate bays have
// their own load paths so one can pancake while its neighbours stay upright.
function section(g:Yard,key:string) {
  return (size:XYZ,p:XYZ,material:Parameters<Breakage>[2],tint:number,rotation?:XYZ) =>
    g.breakable(size,p,material,tint,rotation,key)
}

function checker(g:Yard) {
  const block=section(g,'Impact screen')
  const x=-10.9,z=4
  for(const s of [-1,1]) {
    block([.45,.16,1.08],[x+s*1.615,.08,z],'steel',navy)
    block([.166,3.54,.34],[x+s*1.685,1.93,z],'steel',ink)
  }
  block([3.196,.177,.34],[x,.271,z],'steel',amber)
  block([3.196,.177,.34],[x,3.634,z],'steel',ink)
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
    const n=Math.max(Math.abs(i),Math.abs(j))
    block([.627,.627,n===0?.34:.24],[x+i*.636,1.95+j*.636,z],'brick',n===1?salt:n===2?safety:oxide)
  }
}

function pavilion(g:Yard,art:Graphics) {
  const z=18
  for(let bay=0;bay<3;bay++) {
    const x=-38.6+bay*8.6
    const put=section(g,`Crash hall ${bay+1}`)
    for(const s of [-1,1]) {
      for(const d of [-1,1]) {
        put([.405,3.98,.56],[x+s*3.925,1.99,z+d*6.37],'concrete',pearl)
      }
      put([.48,.46,13.55],[x+s*3.925,4.217,z],'steel',ink)
      put([7.36,.448,.5],[x,4.211,z+s*6.36],'steel',safety)
      put([8.46,.27,6.83],[x,4.59,z+s*3.421],'concrete',ash)
      put([8.46,.47,.14],[x,4.49,z+s*6.93],'steel',pearl)
      if (bay!==1) {
        for(const d of [-1,1]) {
          put([.175,2.52,.245],[x+s*3.95,6,z+d*6.54],'steel',ink)
        }
        put([8.39,.42,6.82],[x,7.475,z+s*3.424],'steel',bay===0?navy:safety)
        put([8.43,.143,.175],[x,7.735,z+s*6.75],'steel',salt)
        for(let i=-1;i<=1;i++) {
          put([2.53,2.475,.122],[x+i*2.568,6,z+s*6.53],'glass',glass)
        }
      } else {
        for(let j=-1;j<=1;j++) put([.105,1.08,.105],[x+j*4,5.27,z+s*6.6],'steel',ink)
        put([8.41,.11,.11],[x,5.851,z+s*6.6],'steel',amber)
      }
    }
    if(bay===2) {
      // The stack is glazed on two floors but the middle bay is a drive-through.
      for(let j=-2;j<=2;j++) {
        const zz=z+j*2.414
        put([.148,3.79,2.38],[x+3.93,2.076,zz],'glass',glass)
        put([.134,2.46,2.38],[x+3.93,6,zz],'glass',glass)
        if(j<2) put([.222,3.98,.051],[x+3.93,1.99,zz+1.207],'steel',ink)
      }
      put([.45,.16,12.12],[x+3.93,.08,z],'concrete',ash)
    }
    if(bay===0) {
      for(const s of [-1,1]) {
        put([7.35,1.08,.22],[x,.54,z+s*6.36],'brick',oxide)
        put([7.35,.105,.36],[x,1.143,z+s*6.36],'steel',ash)
        for(let i=-1;i<=1;i++) put([2.42,2.746,.125],[x+i*2.45,2.582,z+s*6.36],'glass',glass)
      }
    }
  }
  stairs(g,[-45.26,0,29.3],[-45.26,4.725,20.05],2.55)
  g.box([3.66,.35,4.16],[-44.765,4.55,17.97],steel,'iron',true)
  for(const zz of [16.4,19.65]) for(const xx of [-46.19,-43.46]) g.post(xx,zz,0,4.38,.17,ink,'iron',10,true)
  art.ground('03',-21.42,27.7,2.11,1.42)
  for(const x of [-42.6,-34.29,-25.72,-17.4]) {
    for(const zz of [9.97,26.01]) bollard(g,x,zz)
  }
}

function looseBarrier(g:Yard,x:number,z:number,angle:number,n:number) {
  const put=section(g,`Crash rail ${n}`)
  const p=(u:number,y:number,d=0):XYZ => [x+u*Math.cos(angle)+d*Math.sin(angle),y,z-u*Math.sin(angle)+d*Math.cos(angle)]
  const r:XYZ=[0,angle,0]
  for(const s of [-1,1]) {
    put([.56,.19,1.12],p(s*1.49,.095),'concrete',ash,r)
    put([.19,1.07,.19],p(s*1.49,.73),'steel',ink,r)
  }
  put([3.73,.39,.099],p(0,.977,.151),'wood',n%2?safety:amber,r)
  put([3.73,.21,.099],p(0,.56,.151),'wood',salt,r)
}

function impactWall(g:Yard) {
  // A staggered running bond. The half-width end pieces span alternate rows.
  const put=section(g,'South test wall')
  const x=27.54,z=40.5
  for(let row=0;row<5;row++) {
    const n=row%2===0?7:8
    for(let i=0;i<n;i++) {
      const end=n===8&&(i===0||i===7)
      const width=end?.68:1.36
      const xx=x+(i-(n-1)*.5)*1.36+(end?(i===0?.34:-.34):0)
      put([width-.012,.585,.47],[xx,.295+row*.597,z],'brick',row===3?pearl:(i+row)%3===1?0xc9683c:0xb85932)
    }
  }
  for(const s of [-1,1]) {
    put([.48,3.29,.72],[x+s*5.012,1.645,z],'concrete',ash)
    put([.58,.16,.79],[x+s*5.012,3.378,z],'concrete',pearl)
  }
}

export function demolition(g:Yard,art:Graphics) {
  checker(g)
  pavilion(g,art)
  impactWall(g)
  looseBarrier(g,-19.2,35.6,.24,1)
  looseBarrier(g,-23.14,36.16,.06,2)
  looseBarrier(g,-26.91,35.26,-.545,3)
  looseBarrier(g,20.2,6.27,-.23,4)
  looseBarrier(g,24.12,6.77,-.03,5)
  looseBarrier(g,28.04,6.46,.183,6)
  looseBarrier(g,-33,-41.41,-.09,7)
  looseBarrier(g,-29,-41.42,.09,8)
}
