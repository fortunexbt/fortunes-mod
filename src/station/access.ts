import type { XYZ } from '../world-contract'
import { along, mix, plus, scale, v, xyz, type Yard } from './build'
import { amber, ash, coal, ink, safety, salt, steel } from './finish'

export function guard(g:Yard,a:XYZ,b:XYZ,tint=amber,solid=true) {
  g.damage.section({role:'rail',strength:1.04,hinge:a,axis:xyz(v(b).sub(v(a))),turn:1.474,seconds:.51},()=>{
    const count=Math.ceil(v(a).distanceTo(v(b))/2.15)
    for(let i=0;i<=count;i++) {
      const p=mix(a,b,i/count)
      g.pipe(p,plus(p,[0,1.08,0]),.038,tint,'coat',7)
      g.box([.17,.094,.17],plus(p,[0,.047,0]),ink,'iron')
    }
    for(const yy of [.55,1.055]) {
      const s=plus(a,[0,yy,0]),e=plus(b,[0,yy,0])
      g.pipe(s,e,.04,tint,'coat',8)
      if(solid) g.span(s,e,.078,.079,tint,'coat',true)
    }
    g.span(plus(a,[0,.096,0]),plus(b,[0,.096,0]),.06,.105,steel,'iron')
  })
}

export function stairs(g:Yard,start:XYZ,end:XYZ,width:number) {
  const {x,y,z}=along(start,end)
  const sx=xyz(x), n=xyz(y)
  const stairLength=v(end).distanceTo(v(start))
  const lip=scale(n,-.126)
  const steps=Math.ceil(Math.abs(end[1]-start[1])/.176)
  const walk=stairLength*z.clone().setY(0).length()/steps
  const forward=xyz(z.clone().setY(0).normalize())
  // The collision surface is a smooth stringer underneath the shallow treads.
  g.span(plus(start,lip),plus(end,lip),width,.24,ink,'iron',true)
  for(let i=0;i<steps;i++) {
    const p=mix(start,end,(i+.5)/steps)
    const tread=plus(p,[0,.022,0])
    g.span(plus(tread,scale(sx,-width/2)),plus(tread,scale(sx,width/2)),walk+.006,.12,ash,'iron')
    const edge=plus(plus(tread,scale(forward,-walk*.37)),[0,.061,0])
    g.span(plus(edge,scale(sx,-width/2)),plus(edge,scale(sx,width/2)),walk*.2,.015,i%5===0?amber:salt)
  }
  for(const side of [-1,1]) {
    const off=scale(sx,(width*.5-.05)*side)
    const a=plus(start,off),b=plus(end,off)
    g.span(plus(a,[0,-.035,0]),plus(b,[0,-.035,0]),.16,.33,ink)
    guard(g,a,b)
  }
}

export function bollard(g:Yard,x:number,z:number) {
  g.damage.section({role:'fixture',strength:1.5,hinge:[x,.066,z],axis:[0,0,x<0?1:-1],turn:1.39,seconds:.43},()=>{
    g.box([.5,.095,.5],[x,.048,z],ink,'iron')
    g.post(x,z,0,1.14,.167,amber,'coat',12,true)
    for (const y of [.52,.82]) g.post(x,z,y,.13,.171,coal,'rubber',12)
    g.post(x,z,1.09,.07,.17,salt,'lamp',12)
    g.post(x,z,1.16,.064,.175,ink,'iron',12)
  })
}

export function floodlights(g:Yard,x:number,z:number,height:number,angle=0) {
  g.damage.section({role:'fixture',strength:2.61,hinge:[x,.12,z],axis:[Math.cos(angle),0,-Math.sin(angle)],turn:1.509,seconds:1.14},()=>{
    g.shell([x,.32,z],.86,.64,.86,.12,ash,'cement',0,true)
    g.pipe([x,.64,z],[x,height,z],.17,steel,'iron',12,.078)
    g.surface.cylinder(.14,height,[x,height/2,z])
    g.post(x,z,.64,1,.21,ink,'iron',8)
    const d:XYZ=[Math.cos(angle),0,-Math.sin(angle)]
    const forward:XYZ=[Math.sin(angle),0,Math.cos(angle)]
    const head:XYZ=[x,height,z]
    g.span(plus(head,scale(d,-1.7)),plus(head,scale(d,1.7)),.16,.18,steel,'iron')
    for(let i=-1;i<=1;i++) {
      const p=plus(plus(head,[0,.39,0]),scale(d,1.07*i))
      g.box([.93,.61,.22],p,ink,'iron',false,[0,angle,0])
      for (let j=-1;j<=1;j++) {
        const centre=plus(plus(p,[0,j*.148,0]),scale(forward,.116))
        g.box([.78,.11,.015],centre,salt,'lamp',false,[0,angle,0])
      }
    }
    g.post(x,z,height+.71,.13,.082,safety,'red')
  })
}
