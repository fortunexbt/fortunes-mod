import { Group, type Vector3 } from 'three'
import { Yard, type Breakage, } from '../station/build'
import { amber, coal, ink, navy, oxide, pearl, safety, salt, steel } from '../station/finish'
import { Graphics } from '../station/graphics'
import type { Station } from '../station'
import type { Collapse } from '../station/destruction'
import type { Surface, XYZ } from '../world-contract'

function westLink(g:Yard,art:Graphics){
  for(let i=0;i<9;i++){
    const x=-55.2-i*6.4
    const base=i%2===0
    const hinge:XYZ=[x+(base?3.15:-3.15),-.36,0]
    g.damage.section({role:'fixture',strength:2.86,hinge,axis:[0,0,1],turn:i%2===0?1.07:-1.22,slide:[0,-.8,0],seconds:1.04},()=>{
      g.box([6.397,.56,9.7],[x,-.278,0],0x646e73,'cement',true)
      for(const s of [-1,1]){
        g.box([6.38,.026,.172],[x,.001,4.315*s],amber)
        g.box([6.382,.36,.33],[x,-.045,4.714*s],safety,'coat',true)
        g.box([6.34,.075,.4],[x,.165,4.714*s],ink,'iron')
        g.box([6.383,.41,.26],[x,-.62,3.8*s],navy,'iron')
        for(let j=0;j<4;j++)g.box([.63,.092,.424],[x-2.44+j*1.6,.165,s*4.714],salt)
        g.box([.11,.021,3.87],[x+3.095,.003,2.1*s],steel,'iron')
        g.box([.43,.055,.17],[x,.19,4.75*s],0xffffff,'cold')
      }
      g.box([2.62,.02,.128],[x,.002,0],salt)
    })
    for(const s of [-1,1]){
      g.damage.section({role:'rail',strength:.61,hinge:[x,.13,4.72*s],axis:[s,0,0],turn:1.52},()=>{
        for(const z of [-2.84,0,2.84])g.post(x+z,s*4.73,.19,.95,.055,steel,'iron')
        g.span([x-3.18,1.14,4.73*s],[x+3.18,1.14,4.73*s],.105,.096,amber,'iron',true)
        g.pipe([x-3.15,.59,4.73*s],[x+3.15,.59,4.73*s],.036,steel)
      })
    }
    if(i===2||i===6){
      for(const s of [-1,1]) {
        const z=5.28*s
        g.damage.section({role:'fixture',strength:3.85,hinge:[x,-2,z],axis:[s,0,.1],turn:1.31,seconds:1.25},()=>{
          g.box([1.54,16.3,1.24],[x,4.07,z],safety,'coat',true)
          g.box([1.72,1.15,1.35],[x,10.12,z],pearl)
          g.box([1.73,.194,1.39],[x,10.6,z],ink)
          g.box([1.72,.274,1.42],[x,12.24,z],navy)
          g.box([.58,.125,.54],[x,12.46,z],0xffffff,'red')
          for(let j=-2;j<10;j++)g.box([1.561,.024,1.262],[x,j+.2,z],oxide)
          for(const d of [-1,1])for(let n=1;n<4;n++){
            const start:XYZ=[x+.69*d,11-n*.57,z]
            const end:XYZ=[x+(3.8+n*2.83)*d,.17,z*.914]
            g.pipe(start,end,.061,0x354956,'iron')
            g.pipe(start,[x+d*1.31,11-n*.57-.54,z],.085,pearl,'coat')
          }
        })
      }
      g.damage.section({role:'fixture',strength:2.57,slide:[.35,-8.12,.14],seconds:1.3,axis:[1,0,0],turn:.23,hinge:[x,9,0]},()=>{
        g.box([1.26,1.1,10.86],[x,9.2,0],safety,'coat',true)
        g.box([1.38,.24,10.86],[x,8.52,0],ink)
        art.east(i===2?'BREAKWATER':'FREIGHT  02',[x+.641,9.21,0],6.1,.69,salt)
      })
    }
  }
}
function berth(g:Yard,art:Graphics,x:number,z:number,w:number,d:number,tag:string){
  const n=Math.ceil(d/9)
  const segment=d/n
  for(let i=0;i<n;i++){
    const zz=z-d/2+segment*(i+.5)
    g.damage.section({role:'fixture',strength:5.72,slide:[.04,-4.2,0],hinge:[x,0,zz],axis:[0,0,1],turn:(i%2?.13:-.11),seconds:1.97},()=>{
      g.box([w,1.19,segment-.018],[x,-.595,zz],i%2?0xa9aeb0:0xa3a59f,'cement',true)
      for(const sign of [-1,1]){
        const xx=x+sign*(w*.5-.57)
        const gap=x<0&&sign===1&&Math.abs(zz)<8.6
        g.box([.44,.037,segment-.021],[xx,.01,zz],ink)
        for(let l=0;l<6;l++)g.box([.28,.032,segment/11],[xx,.028,zz+(l-2.5)*segment/6],amber)
        g.box([.13,.027,segment-.03],[xx-.54*sign,.011,zz],salt)
        g.box([.22,.35,segment],[xx+.5*sign,-.58,zz],safety)
        if(!gap) {
          g.post(xx,zz,.01,.58,.128,ink,'iron',9,true)
          g.post(xx,zz,.24,.14,.132,amber,'coat')
          g.post(xx,zz,.57,.057,.136,0xffffff,'cold')
        }
        g.box([1.7,3.1,segment-.11],[xx-sign*.56,-2.36,zz],navy,'iron',true)
        g.box([.42,2.59,.48],[xx+sign*.66,-1.76,zz],coal,'rubber')
      }
      if(x===0){
        for(const x of [-4,4])g.box([.18,.024,segment-.1],[x,.006,zz],0xffebaf)
        for(let n=0;n<2;n++)g.box([.15,.022,2.28],[0,.008,zz+(n-.5)*4],salt)
      }
    })
  }
  for(const s of [-1,1]){
    const p:XYZ=[x+s*(w/2+.111),-.57,z]
    art.mark(tag,p,7.44,.555,salt,[0,0,-s])
  }
}

function piles(g:Yard){
  const put=g.breakable
  for(let bay=0;bay<2;bay++){
    const z=bay===0?-12:12
    const key='Freight bay '+(bay+1)
    for(const s of [-1,1]){
      for(const d of [-1,1]){
        put([.38,4.36,.42],[-127.4+6*s,2.18,z+3.2*d],'steel',safety,undefined,key)
      }
      put([12.45,.42,.4],[-127.4,4.54,z+3.2*s],'steel',amber,undefined,key)
      put([.32,.42,6.17],[-127.4+6*s,4.54,z],'steel',navy,undefined,key)
      for(let j=-2;j<=2;j++)put([2.3,2.04,.121],[-127.4+2.35*j,3.21,z+3.21*s],'glass',0x66c6d6,undefined,key)
    }
    for(let i=0;i<4;i++)put([3.32,.21,7.75],[-127.4+(i-1.5)*3.33,4.855,z],'steel',i%2?pearl:salt,undefined,key)
    for(let i=0;i<3;i++)put([.21,4.29,1.98],[-133.35,2.145,z+(i-1)*2.027],'wood',0x9a7454,undefined,key)
  }
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
    const h=.68
    put([1.71,h,.39],[-4.325+1.73*i,h/2+j*(h+.009),-130.5],'brick',(i+j)%3===0?salt:safety,undefined,'Brake wall')
  }
}
export function createHarbor(surface:Surface,breakable:Breakage,collapse?:Collapse):Station {
  const g=new Yard(surface,breakable),art=new Graphics(g)
  g.damage.collapse=collapse
  g.root.name='Breakwater · freight docks'
  westLink(g,art)
  berth(g,art,-124.9,0,31,37.5,'FREIGHT   ◢   02')
  berth(g,art,0,-108.5,26,57,'LANDING   ◢   01')
  piles(g)
  for(const side of [-1,1]){
    for(const z of [-89,-107,-128]){
      const x=side*11.88
      g.damage.section({role:'fixture',strength:1.08,hinge:[x,0,z],turn:1.51,axis:[0,0,-side]},()=>{
        g.post(x,z,0,5.74,.095,steel,'iron',10,true)
        g.post(x,z,0,.91,.19,ink)
        g.box([.032,2.94,1.045],[x,4.27,z+.51],safety)
        art.mark('01',[x,4.18,z+1.064],.61,1.18,salt)
        g.box([.175,.12,.17],[x,5.82,z],0xffffff,'lamp')
      })
    }
  }
  g.bake('Outer harbour')
  art.bake(g)
  const dummy=new Group()
  return {
    root:g.root,
    impact:pulse,
    restoreDamage(hits){g.damage.restore(hits.filter(h=>h.p[0]<-49||h.p[2]<-76))},
    update(t,dt){g.damage.update(dt,dummy,t)}
  }
  function pulse(point:Vector3,energy:number,radius:number){
    if(point.x< -49||point.z< -76)g.damage.impact(point,energy,radius)
  }
}
