import { east, scale } from '../station/build'
import type { XYZ } from '../world-contract'
import { paint as p, type Block, type Estate } from './estate'
import { notice } from './paper'

const bay=4.125,depth=6.441
const paint=[0x526962,0x80685a,0x655545,0x576370,0x8e4d35,0x4e6263]

function doors(g:Block,x:number,z:number,front:number,index:number,open:boolean) {
  for(const s of [-1,1]) {
    const pivot:XYZ=[x+1.832*s,.088,z+front*3.12]
    const angle=open?s*front*(s===1?1.827:1.295):0
    const u=Math.cos(angle),v=Math.sin(angle)
    const axis:XYZ=[front*u,0,-front*v]
    const at=(d:number,h:number,b=0):XYZ=>[pivot[0]-s*d*u+b*front*v,h,pivot[2]+s*d*v+b*front*u]
    const panel=(d:number,h:number,b:number,w:number,height:number,t:number,color:number,solid=false)=>{
      g.box([w,height,t],at(d,h,b),color,'iron',solid,[0,angle,0])
    }
    const color=paint[index%paint.length]
    g.damage.section({role:'fixture',strength:1.26,hinge:pivot,axis:[0,1,0],
      seconds:.62,turn:front*s*(open?.867:1.627)},()=>{
      panel(.909,1.327,0,1.804,2.55,.105,color,true)
      for(const h of [.111,2.542])panel(.902,h,.067,1.811,.09,.062,p.frame)
      for(const h of [.351,2.225])panel(.027,h,.098,.142,.257,.112,p.granite)
      for(let j=1;j<7;j++)panel(j*.25,1.331,.072,.036,2.318,.038,color)
      panel(1.748,1.197,.114,.044,.288,.053,p.frame)
      if(s===front) {
        panel(.921,2.148,.09,.871,.485,.053,color)
        g.text(String(277+index),at(.933,2.138,.127),.743,.319,p.limestone,axis)
        if(index%3===0)notice(g,at(.791,1.404,.11),4,.383,axis)
      }
    })
  }
}

// Steel leaves pivot independently. The divider walls, roof slabs and flashing
// form one physical load path along each row of rented garage bays.
function row(city:Estate,x:number,z:number,front:number,offset:number) {
  const name=front===1?'East lockups':'West lockups'
  city.plan(x,z,bay*6,depth,'yard')
  city.block(name,x,z,530,g=>{
    for(let i=0;i<7;i++) {
      const wall=x+(i-3)*bay
      const center=wall+bay*.5
      const c=offset?p.slab:0x9d684e
      const wallType=offset?'concrete':'brick'
      g.breakable([.259,2.691,depth],[wall,1.349,z],wallType,c,undefined,name)
      if(i===6)break
      g.breakable([bay-.273,2.691,.235],[center,1.349,z-3.096*front],wallType,c,undefined,name)
      g.breakable([bay-.016,.274,6.993],[center,2.839,z],'concrete',p.slab,undefined,name)
      g.breakable([bay-.029,.188,.107],[center,2.946,z+3.481*front],'steel',p.frame,undefined,name)
      doors(g,center,z,front,i+offset,i===2||i===5)
    }
    const mark=front>0?'МЕСТА  НЕТ':'АРЕНДА'
    g.damage.section({role:'fixture',strength:1.3,hinge:[x-7.5,0,z+4.4*front],axis:east,turn:front*1.482},()=>{
      const pt:XYZ=[x-7.5,2.117,z+4.4*front]
      g.post(pt[0],pt[2],.01,2.83,.054,p.rust,'iron',8,true)
      g.box([1.466,.57,.091],[pt[0],pt[1],pt[2]+front*.094],p.limestone,'iron',true)
      g.text(mark,[pt[0],pt[1],pt[2]+front*.155],1.311,.242,p.oxide,scale(east,front))
    })
  })
  for(const [item,dx,y,d,yaw] of [
    ['drum',-3.093,.654,.538,.13],['crate',-2.032,.644,-1.281,-.133],
    ['tire',-1.687,.492,2.14,.741],['washer',10.69,.506,-1.74,.613],
    ['chair',9.316,.593,2.137,.728],
  ] as const)city.prop(item,[x+dx,y,z+d*front],yaw)
}

export function lockups(city:Estate) {
  row(city,-88,132.54,-1,0)
  row(city,103,71.179,1,6)
}
