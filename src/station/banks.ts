import type { XYZ } from '../world-contract'
import { guard, stairs } from './access'
import { Batch, north, plus, scale, v, xyz, type Yard } from './build'
import { amber, ash, ink, navy, pearl, safety, salt, steel } from './finish'
import type { Graphics } from './graphics'

const cx=31.5, cz=21, half=8, h=4.8, run=7.06, flat=4.66
const count=76
const cap=flat+run

// A quarter ellipse gives each bank a horizontal entry and a vertical lip.
// Winding is mirrored on the west bank, including both end cheeks.
function bank(g:Yard,art:Graphics,side:number) {
  const shape = new Batch()
  const p=(u:number,y:number,d:number):XYZ => [cx+u*side,y,cz+d]
  const profile=(t:number,d:number,raise=0):XYZ => {
    const theta=Math.PI*t*.5
    return p(flat+run*Math.sin(theta)-raise*Math.sin(theta),h*(1-Math.cos(theta))+raise*Math.cos(theta),d)
  }
  function panel(points:XYZ[],tint:number,finish:'cement'|'coat'='cement',solid=false) {
    if(side<0) points.reverse()
    g.face(points,tint,finish)
    if(solid) shape.polygon(points,tint)
  }
  for(let i=0;i<count;i++) {
    const t=i/count, u=(i+1)/count
    const a=profile(t,half),b=profile(u,half),c=profile(u,-half),d=profile(t,-half)
    const band=Math.floor(i*38/count)
    const col=band<32?0xd4d8d6:band===32||band===34?ink:band===33?salt:band===35?safety:navy
    panel([a,b,c,d],col,band<32?'cement':'coat',true)
    panel([[a[0],-.04,a[2]],[b[0],-.04,b[2]],b,a],ash,'cement',true)
    panel([[c[0],-.04,c[2]],[d[0],-.04,d[2]],d,c],ash,'cement',true)
    for(const s of [-1,1]) {
      const strip = (from:number,to:number,color:number) => {
        const points=[profile(t,from*s,.008),profile(u,from*s,.008),profile(u,to*s,.008),profile(t,to*s,.008)]
        if (s<0) points.reverse()
        panel(points,color,'coat')
      }
      strip(8,7.23,ink)
      strip(7.23,7.04,safety)
      if(i%3!==2) strip(7.71,7.53,amber)
    }
  }
  panel([p(cap,-.04,half),p(cap,-.04,-half),p(cap,h,-half),p(cap,h,half)],ink,'cement',true)
  panel([p(flat,-.04,-half),p(cap,-.04,-half),p(cap,-.04,half),p(flat,-.04,half)],ink,'cement',true)
  g.surface.mesh(new Float32Array(shape.pos),new Uint32Array(shape.indices))
  const outer=14.5
  g.box([outer-cap,h,half*2],p((cap+outer)/2,h/2,0),pearl,'cement',true)
  g.box([outer-cap,.18,half*2],p((cap+outer)/2,h-.085,0),ink,'coat')
  g.pipe(p(cap,h,-half),p(cap,h,half),.083,steel,'iron',12)
  g.box([.21,.26,half*2],p(outer,h-.26,0),safety,'coat')
  for(const s of [-1,1]) {
    const pos=p((outer+cap)/2,2.38,s*(half+.024))
    art.mark('02',pos,2.19,2.12,ink,[s,0,0])
    art.mark('hazard',p((outer+cap)/2,.39,s*(half+.021)),2.73,.42,0xffffff,[s,0,0])
    for(let i=0;i<count;i++) {
      const a=profile(i/count,s*(half+.014)),b=profile((i+1)/count,s*(half+.014))
      g.span(a,b,.055,.12,safety)
    }
    const a=p(outer,0,s*(half-.24))
    g.box([.44,h,.46],plus(a,[0,h/2,0]),ink,'coat',true)
  }
  const r:XYZ=[0,0,-side]
  for(let i=0;i<3;i++) {
    const d=(i-1)*5.07,drop=i===1?2.16:3.76
    art.mark(`#rust${i}`,p(outer+.012,4.4-drop*.5,d),4.99,drop,0xffffff,r)
    art.mark('#damp',p(outer+.017,.57,d),5.08,1.14,0xffffff,r)
  }
  g.box([.12,1.03,1.98],p(outer,2.13,4.52),ink,'iron')
  art.mark('@skate',p(outer+.078,2.13,4.52),1.923,.97,0xffffff,r)
  art.mark('02',p(outer+.022,2.61,-4.73),2.27,2.3,0x53594f,r)
  art.mark('BANK',p(outer+.022,1.13,-4.73),2.19,.47,0x53594f,r)
  if(side<0)art.mark('#fish',p(outer+.026,1.63,.37),3.22,1.58,0xffffff,r)
  for(const z of [-2.72,2.72]) {
    const a=p(outer+.04,.23,z),b=p(outer+.04,4.56,z)
    g.pipe(a,b,.055,steel,'iron')
    for(let i=0;i<4;i++)g.box([.19,.095,.24],p(outer,.44+i*1.24,z),ink,'iron')
  }
  for(let i=0;i<=7;i++) {
    const d=-6.66+i*1.902
    g.box([.29,.49,.21],p(outer,.48,d),steel,'iron')
    g.box([.25,.11,.21],p(outer+.03,4.17,d),salt,'lamp')
  }
  guard(g,p(outer-.11,h,-half),p(outer-.11,h,half),amber)
  const x=cx+side*(outer+cap)/2,dir=-side
  stairs(g,[x,0,cz+dir*17.53],[x,h,cz+dir*half],2.42)
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++) {
      const t=.28+i*.135
      const tangent=xyz(v(profile(t+.001,0)).sub(v(profile(t-.001,0))).normalize())
      art.mark('arrow',profile(t,s*4,.036),2.42,1.1,i===3?safety:salt,scale(north,-side),tangent)
    }
  }
}

export function banks(g:Yard,art:Graphics) {
  bank(g,art,-1)
  bank(g,art,1)
  for(const s of [-1,1]) {
    g.box([flat*2,.011,.77],[cx,.005,cz+s*7.615],ink)
    g.box([flat*2,.011,.19],[cx,.005,cz+s*7.135],safety)
    for(let i=-3;i<=3;i++) g.box([.78,.013,.18],[cx+1.24*i,.007,cz+s*7.62],amber)
  }
  art.ground('KEEP   CLEAR',cx,cz,5.75,.93,ink)
  for(const s of [-1,1]) {
    for(let i=0;i<6;i++) g.box([.102,.015,.87],[cx+s*3.93,.009,cz+i*2.19-5.49],pearl)
  }
}
