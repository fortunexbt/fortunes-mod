import type { XYZ } from '../world-contract'
import { guard, stairs } from './access'
import { along, mix, plus, scale, xyz, type Yard } from './build'
import { amber, ash, coal, ink, navy, oxide, pearl, safety, salt, steel } from './finish'
import type { Graphics } from './graphics'

const red=0xd64d22
const pale=0xe37c3a

function railTruck(g:Yard,art:Graphics,x:number,z:number) {
  g.box([1.54,.5,6.45],[x,.91,z],ink,'iron')
  g.box([1.76,.49,6.23],[x,1.31,z],oxide)
  g.box([1.98,.25,6.38],[x,1.68,z],safety)
  g.box([1.82,.3,4.14],[x,1.955,z],coal)
  g.surface.box([1.82,2.1,6.38],[x,1.05,z])
  for(const dz of [-2.28,-1.33,1.33,2.28]) {
    g.pipe([x-.85,.588,z+dz],[x+.85,.588,z+dz],.54,navy,'iron',14)
    for(const s of [-1,1]) {
      g.pipe([x+s*.82,.588,z+dz],[x+s*.935,.588,z+dz],.345,steel,'iron',12)
      g.pipe([x+s*.93,.588,z+dz],[x+s*.976,.588,z+dz],.21,ink,'iron',8)
    }
  }
  for(const s of [-1,1]) {
    g.box([1.86,.34,.23],[x,.89,z+s*3.23],amber)
    g.box([1.51,.45,.21],[x,1.31,z+s*3.2],ink)
    for(const d of [-.54,.54]) g.box([.18,.16,.09],[x+d,1.36,z+s*3.33],salt,'lamp')
  }
  art.mark('hazard',[x,.89,z+3.356],1.81,.32,0xffffff)
  art.east('hazard',[x+.89,1.31,z],5.81,.42,0xffffff)
  art.west('hazard',[x-.89,1.31,z],5.81,.42,0xffffff)
}

function lattice(g:Yard,x1:number,x2:number,y1:number,y2:number,z:number,height:number,depth:number,n:number) {
  const pt=(t:number,k:number,s:number):XYZ => [x1+(x2-x1)*t,y1+(y2-y1)*t+k*height,z+s*depth*.5]
  for(const side of [-1,1]) {
    for(const k of [0,1]) g.span(pt(0,k,side),pt(1,k,side),.31,.32,red,'coat',true)
    for(let i=0;i<n;i++) {
      const t=i/n,u=(i+1)/n
      g.span(pt(t,i%2,side),pt(u,1-i%2,side),.17,.19,pale)
      g.span(pt(t,0,side),pt(t,1,side),.12,.14,red)
      g.span(pt(t,0,side),pt(u,0,-side),.12,.12,oxide)
      g.box([.38,.42,.4],pt(t,i%2,side),red)
    }
  }
  for(let i=0;i<=n;i++) {
    g.span(pt(i/n,1,-1),pt(i/n,1,1),.18,.18,red)
    g.span(pt(i/n,0,-1),pt(i/n,0,1),.18,.17,oxide)
  }
}

function hoist(g:Yard,art:Graphics) {
  const x=-13.8,z=-23.6
  g.box([3.8,.74,4.14],[x,17.33,z],oxide,'coat',true)
  g.box([3.42,1.17,3.83],[x,16.56,z],amber,'coat',true)
  art.mark('hazard',[x,16.56,z+1.929],3.39,.77,0xffffff)
  g.damage.section({role:'sling',strength:1.11},()=>{
    for(const dx of [-1,1]) {
      for(const dz of [-1,1]) {
        g.pipe([x+dx*.83,16.23,z+dz*.73],[x+dx*.48,9.21,z+dz*.21],.036,coal,'iron',7)
      }
    }
  })
  g.damage.section({role:'hook',strength:2.18,hinge:[x,7.19,z],axis:[0,0,1],turn:.96,slide:[.24,-6.69,.75],seconds:1.12},()=>{
    for(const dx of [-1,1]) {
      const p=x+dx*.53
      g.pipe([p,9.36,z-.38],[p,9.36,z+.38],.44,ink,'iron',14)
      g.pipe([p,9.36,z-.42],[p,9.36,z+.42],.24,steel,'iron',12)
    }
    g.shell([x,8.92,z],1.89,.83,.97,.18,amber,'coat',0,true)
    art.mark('12 T',[x,8.94,z+.5],1.12,.38,ink)
    g.post(x,z,8.14,.51,.23,coal,'iron')
    let prev:XYZ=[x,8.18,z]
    for(let i=0;i<=14;i++) {
      const t=-Math.PI*.95+i*.36
      const next:XYZ=[x+Math.cos(t)*.49,7.53+Math.sin(t)*.49,z]
      g.pipe(prev,next,.128,ink,'iron',9,.129)
      prev=next
    }
    g.surface.box([1.14,1.6,.27],[x,7.75,z])
  })
}

function loft(g:Yard,art:Graphics) {
  // Machine house, screened cable drum and suspended signalman's cab.
  g.shell([-29,17.15,-23.6],16.2,.56,7.4,.51,ink,'coat',0,true)
  g.shell([-31.9,19.12,-23.7],8,3.45,5.67,.42,pearl,'coat',0,true)
  g.shell([-31.9,20.78,-23.7],8.3,.52,5.9,.45,red)
  g.box([7.24,.17,.1],[-31.9,17.98,-20.84],red)
  for(let i=0;i<17;i++) g.box([.097,1.6,.13],[-35+i*.144,19.16,-20.82],navy,'iron')
  art.mark('Q—08',[-30.49,19.28,-20.82],4,1.49,ink)
  art.mark('#rust2',[-31.9,19.23,-20.839],7.07,2.52,0xffffff)
  art.mark('#damp',[-31.9,17.74,-20.839],6.99,.64,0xffffff)
  g.box([5.6,.2,2.2],[-24.32,17.5,-21.6],ash,'iron')
  g.pipe([-27.1,18.79,-23.2],[-21.29,18.79,-23.2],.99,steel,'iron',20)
  for(let j=0;j<20;j++) {
    const x=-26.97+j*.281
    g.pipe([x,18.79,-23.2],[x+.18,18.79,-23.2],1.03,j===0||j===19?red:coal,'iron',18)
  }
  guard(g,[-37,17.43,-20.06],[-21,17.43,-20.06],amber)
  guard(g,[-37,17.43,-27.14],[-21,17.43,-27.14],amber)
  guard(g,[-36,21.04,-21],[-28,21.04,-21],steel)
  const x=-21.8,z=-19.9
  g.box([3.8,.38,3],[x,16.86,z],oxide)
  g.shell([x,15.14,z],3.2,2.69,2.66,.35,ink,'coat',.13,true)
  g.shell([x,15.27,z],3.26,1.93,2.72,.35,0x366273,'window',.13)
  g.shell([x,14.01,z],3.5,.64,2.92,.38,amber)
  g.shell([x,16.36,z],3.97,.27,3.18,.42,amber)
  for(const dx of [-1.25,0,1.25]) g.span([x+dx,14.29,z+1.38],[x+dx,16.24,z+1.52],.092,.1,coal)
  g.box([2.77,.099,.085],[x,16.24,z+1.53],salt,'lamp')
  art.mark('08',[x,14.03,z+1.48],.7,.39,ink)
  g.post(x+1.08,z,16.57,.26,.092,safety,'red')
}

export function crane(g:Yard,art:Graphics) {
  const z=-23.6
  for(const sx of [-1,1]) {
    const x=-29+sx*8.15
    for(const dx of [-.84,.84]) {
      g.box([.17,.062,37.22],[x+dx,.031,-26.18],steel,'iron')
      g.box([.27,.018,37.28],[x+dx,.01,-26.18],ink,'rubber')
      for(let j=0;j<36;j++) g.box([.35,.034,.105],[x+dx,.024,-44.3+j],coal,'iron')
    }
    for(const e of [-44.36,-7.91]) {
      g.box([2.22,.44,.55],[x,.22,e],ink,'iron',true)
      art.mark('hazard',[x,.22,e+.284],2.08,.38,0xffffff)
    }
    for(const sz of [-1,1]) {
      const footZ=z+sz*9.7
      railTruck(g,art,x,footZ)
      g.damage.section({role:'leg',strength:2.9,hinge:[x,2.1,footZ],axis:[-sz,0,0],turn:1.11,slide:[-sx*.65,-.87,0],seconds:1.19},()=>{
        const low:XYZ=[x,2.1,footZ],high:XYZ=[-29+sx*5.84,16.91,z+sz*2.35]
        g.span(low,high,1.16,1.43,red,'coat',true)
        const frame=along(low,high)
        const right=scale(xyz(frame.x),-1),alongLeg=xyz(frame.z),normal=xyz(frame.y)
        for(const [i,t] of [.512,.883].entries()) {
          const point=mix(low,high,t-.113)
          art.mark(`#rust${i}`,plus(point,scale(normal,.733)),1.12,3.8,0xffffff,right,alongLeg)
          art.mark('#rust2',plus(point,scale(normal,-.733)),1.12,3.8,0xffffff,xyz(frame.x),alongLeg)
        }
        // Paired lines and bolted clamps run to the brake on each bogie.
        for(const dx of [-.35,-.196]) {
          const pt=(t:number)=>plus(mix(low,high,t),plus(scale(right,dx),scale(normal,.893)))
          g.pipe(pt(.048),pt(.956),.042,dx<-.2?coal:steel,'iron')
          for(let j=0;j<=8;j++) {
            const a=pt(.049+j*.111)
            g.pipe(a,plus(a,scale(normal,-.197)),.064,steel,'iron',6)
          }
        }
        for(const k of [-1,1]) {
          const d:XYZ=[k*.64,0,0]
          g.span(plus(low,d),plus(high,d),.16,1.6,pale)
          g.span(plus(low,[k*.206,0,0]),plus(high,[k*.206,0,0]),.12,1.5,oxide)
        }
        for(const f of [.06,.21,.53,.9]) {
          g.span(mix(low,high,f-.019),mix(low,high,f+.019),1.63,1.68,f===.21?pearl:oxide)
        }
        g.span(mix(low,high,.095),mix(low,high,.173),1.61,1.63,pearl)
        g.span(mix(low,high,.112),mix(low,high,.143),1.64,1.67,red)
        g.pipe(plus(low,[-.56,.74,0]),plus(low,[.56,.74,0]),.59,oxide,'coat',14)
        for(const k of [-1,1]) g.pipe(plus(low,[k*.59,.74,0]),plus(low,[k*.79,.74,0]),.38,steel,'iron',12)
      })
    }
    g.damage.section({role:'gantry',strength:Infinity,slide:[0,-3.82,0],seconds:1.13},()=>{
      g.span([x,4.36,z-8.6],[x,4.36,z+8.6],.68,.78,red,'coat',true)
      g.span([x,4.88,z-8.6],[x,4.88,z+8.6],1.67,.21,steel,'iron',true)
      guard(g,[x+.74*sx,4.99,z-8.25],[x+.74*sx,4.99,z+8.25])
      for(let j=0;j<3;j++)art.mark(`#rust${j}`,[x+.353*sx,4.38,z+(j-1)*5.35],5.33,.68,0xffffff,[0,0,-sx])
    })
    g.damage.section({role:'mast',strength:Infinity,hinge:[-32.21,17,z],axis:[1,0,0],turn:-1.38,slide:[.67,-11.65,-.87],seconds:1.96},()=>{
      const apex:XYZ=[-32.21,28.72,z+sx*2.05]
      for(const lower of [[-36.34,17,z+sx*3.3],[-24.2,17,z+sx*3.3]] as XYZ[]) {
        g.span(lower,apex,.55,.69,red,'coat',true)
        g.span(mix(lower,apex,.84),mix(lower,apex,.955),.57,.71,pearl)
        g.span(mix(lower,apex,.69),mix(lower,apex,.75),.57,.72,pearl)
      }
      g.damage.section({role:'rope',strength:1.15},()=>{
        for(const dest of [[-50,20.5,z+sx*1.35],[-6.3,21.9,z+sx*1.35],[-15,20.8,z+sx*1.35]] as XYZ[]) {
          g.pipe(apex,dest,.062,ink,'iron',8)
          g.pipe(plus(apex,[.12,.21,0]),plus(dest,[0,.19,0]),.047,steel,'iron',8)
        }
      })
      g.pipe(plus(apex,[0,0,-.31]),plus(apex,[0,0,.31]),.71,oxide,'coat',16)
      g.pipe(plus(apex,[0,0,-.38]),plus(apex,[0,0,.38]),.42,steel,'iron',16)
    })
  }
  stairs(g,[-42.55,0,z+7.86],[-42.55,4.99,z-1.6],2.05)
  g.box([6.73,.34,3.04],[-40.21,4.82,z-3.1],steel,'iron',true)
  guard(g,[-43.49,4.99,z-4.54],[-37.8,4.99,z-4.54])
  for(const x of [-43.17,-40.86]) g.post(x,z-3.84,0,4.66,.19,ink,'iron',8,true)
  g.damage.section({role:'gantry',strength:Infinity,hinge:[-29,16.9,z],axis:[0,0,1],turn:-.058,slide:[.67,-11.65,-.87],seconds:1.57},()=>{
    for(const zz of [z+2.32,z-2.32]) {
      g.span([-35.4,16.03,zz],[-22.6,16.03,zz],.84,1.46,red,'coat',true)
      for(const x of [-34.4,-23.6]) g.span([x,15.65,zz],[x< -30?x+3.8:x-3.8,16.9,zz],.48,.68,pale)
    }
    g.box([13.84,1.54,.47],[-29,15.98,z+2.89],red)
    art.mark('//',[-33.83,15.98,z+3.15],1.65,.86,salt)
    art.mark('TUMBLE   BAY',[-28.95,15.98,z+3.15],7.52,.85,salt)
    art.mark('#rust1',[-29,15.98,z+3.163],13.74,1.51,0xffffff)
    for(let i=0;i<5;i++) {
      const px=-20.96+i*1.52
      const pt=(t:number):XYZ=>[px+1.52*t,17.68-4*t*(1-t)*(1.08+i*.094),z+1.55]
      g.box([.17,.24,.39],[px,17.72,z+1.42],steel,'iron')
      for(let k=0;k<12;k++)g.pipe(pt(k/12),pt((k+1)/12),.046,coal,'rubber',6,.046,false)
    }
    lattice(g,-50,-36,17.95,17.95,z,2.46,2.69,6)
    lattice(g,-22,-6.3,17.95,19.42,z,2.46,2.69,7)
    g.box([29,.32,2.87],[-21.2,17.83,z],oxide,'coat',true)
    g.box([3.8,.85,3.16],[-48,17.48,z],navy,'iron',true)
    for(let i=0;i<4;i++) g.box([3.54,.54,3.03],[-48,16.79-i*.57,z],ash,'cement',true)
    g.box([4.1,.17,3.32],[-48,14.78,z],oxide)
    art.mark('hazard',[-48,16.05,z+1.53],3.35,.66,0xffffff)
    g.damage.section({role:'mast',strength:Infinity,hinge:[-32.21,17,z],axis:[1,0,0],turn:-1.38,slide:[.67,-11.65,-.87],seconds:1.96},()=>{
      g.span([-32.21,28.68,z-2.06],[-32.21,28.68,z+2.06],.92,.92,red,'coat',true)
      g.post(-32.21,z,29.13,1.16,.12,steel,'iron')
      g.post(-32.21,z,30.29,.34,.21,0xffffff,'red')
    })
    g.post(-6.48,z,21.9,.52,.18,0xffffff,'red')
    for(const x of [-34.25,-23.75]) {
      g.box([1.66,.35,.72],[x,15.31,-23.6],ink,'iron')
      g.box([1.46,.13,.54],[x,15.117,-23.6],salt,'lamp')
    }
    loft(g,art)
    hoist(g,art)
  })
}
