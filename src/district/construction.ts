import { stairs } from '../station/access'
import { plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { type Block, type Estate, paint as p } from './estate'
import { notice, plaque } from './paper'

const x=-70,z=-108,rise=3.59
const steel=0x5d5c56,yellow=0xc59138

function frame(g:Block) {
  // The slab edges bear on the columns below. The simulation owns every
  // floor, joint, and infill block, including shared support at bay edges.
  const key='Extension · frame'
  for(let level=0;level<5;level++) {
    const y=level*rise
    for(let i=0;i<4;i++)for(let j=0;j<3;j++) {
      const px=x-12+8*i,pz=z-8+8*j
      if(level===4&&i===3&&j===2)continue
      g.breakable([.584,rise-.314,.582],[px,y+rise*.5-.155,pz],'concrete',i%2?p.slab:0xa69e90,undefined,key)
      if(j!==1&&i<3&&!(level===4&&i===2&&j===2)) {
        g.breakable([7.391,.397,.558],[px+4,y+rise-.514,pz],'concrete',0x9b9589,undefined,key)
      }
    }
    for(let i=0;i<3;i++)for(let j=0;j<2;j++) {
      if(level===4&&i===2&&j===1)continue
      const center:XYZ=[x-8+i*8,y+rise-.151,z-4+j*8]
      g.breakable([7.979,.297,7.983],center,'concrete',level%2?p.plaster:0xbab5a8,undefined,key)
    }
  }
  for(const s of [-1,1]) {
    const px=x+s*8
    for(let j=0;j<4;j++)for(let i=0;i<6;i++) {
      if(s>0&&j>=2&&i>1)continue
      const xx=px-3+i*1.168+(j%2?.143:0)
      g.breakable([1.147,.571,.287],[xx,.295+j*.581,z+8],'brick',j%2===0?0xb46a46:0x9e5737,undefined,key)
    }
  }
  for(let i=0;i<10;i++) {
    const xx=-79.8+i*2.293
    if(i===4||i===5)continue
    for(const n of [1,2]) {
      g.breakable([2.276,.924,.117],[xx,n*rise+.476,z+7.809],'wood',i%2?p.blue:p.granite,undefined,key)
    }
  }
}

function tower(g:Block) {
  const x=-90.4,z=-123.48,height=25.94
  const at=(dx:number,y:number,dz:number):XYZ=>[x+dx,y,z+dz]
  g.box([5.08,.563,5.08],at(0,.281,0),p.slab,'cement',true)
  g.damage.section({role:'landmark',strength:5.31,hinge:at(-1.18,.52,0),axis:[0,0,1],turn:1.524,
    slide:[-.73,.62,-.13],seconds:2.16},()=>{
    for(const s of [-1,1])for(const q of [-1,1]) {
      g.span(at(s*1.058,.44,q*1.058),at(s*1.058,height,q*1.058),.218,.238,yellow,'coat',true)
      for(let j=0;j<10;j++) {
        const y=.63+j*2.49
        const pt=(a:number,b:number,h:number)=>at(a*1.058,h,b*1.058)
        const end=(h:number)=>s*q>0?pt(s,-q,h):pt(-s,q,h)
        g.span(pt(s,q,y),end(y),.138,.148,p.brown)
        g.span(pt(s,q,y),end(y+2.49),.12,.115,yellow)
      }
    }
    g.box([4.75,.692,4.32],at(0,height+.196,0),steel,'iron',true)
    g.box([1.86,2.447,2.221],at(1.411,height+1.732,1.306),yellow,'coat',true)
    g.box([1.91,1.458,2.269],at(1.411,height+1.909,1.306),0x52636c,'window')
    g.box([2.158,.205,2.473],at(1.411,height+3.028,1.306),p.cream)
    const deck=height+3.47
    g.box([45.72,.15,1.985],at(11.227,deck,0),steel,'iron',true)
    for(const s of [-1,1]) {
      for(let i=0;i<18;i++) {
        const start=-11.63+i*2.538,end=start+2.538
        const lo=at(start,deck+.057,s*.934),hi=at(end,deck+1.821,0)
        g.span(lo,hi,.123,.123,yellow)
        g.span(hi,at(end,deck+.057,s*.934),.125,.125,yellow)
        g.span(lo,at(end,deck+.057,s*.934),.157,.143,yellow)
      }
      g.span(at(-.62,deck,s*.908),at(0,deck+6.114,0),.21,.23,p.ochre)
      for(const dx of [-10.91,14.01,32.62])g.pipe(at(0,deck+6.097,0),at(dx,deck+.094,s*.923),.045,p.frame,'iron',6)
    }
    g.span(at(-11.63,deck+1.821,0),at(34.15,deck+1.821,0),.17,.179,yellow,'coat',true)
    for(let i=0;i<5;i++)g.box([.637,2.908,2.12],at(-11.317+i*.66,deck-.489,0),i===2?p.rust:p.plaster,'cement',true)
    g.box([2.146,.741,2.33],at(24.68,deck-.413,0),p.ochre,'coat',true)
    for(const s of [-1,1])g.pipe(at(24.68+s*.63,deck-.6,0),at(24.68+s*.21,19.41,0),.047,p.black,'iron',6)
    g.box([1.134,.869,.636],at(24.68,19.31,0),yellow,'coat',true)
    for(let i=0;i<11;i++) {
      const pt=(j:number)=>at(24.68+.419*Math.cos(j*.426+1.57),18.356+.436*Math.sin(j*.426+1.57),0)
      g.pipe(pt(i),pt(i+1),.115,p.frame,'iron',7)
    }
    g.post(x,z,deck+6.154,.271,.161,0xffffff,'red')
    g.post(x+34,z,deck+1.937,.272,.128,0xffffff,'red')
  })
}

function scaffolds(g:Block) {
  stairs(g,[-84.35,0,-89.378],[-84.35,rise,-99.98],2.451)
  stairs(g,[-84.35,rise,-104.24],[-84.35,rise*2,-114.84],2.452)
  for(const level of [1,2]) {
    const z=level===1?-102.11:-115.71
    g.damage.section({role:'shed',strength:2.43,slide:[-.379,-rise*.813,0],material:'wood'},()=>{
      g.box([3.81,.248,4.449],[-83.891,level*rise-.125,z],p.brown,'timber',true)
      for(const q of [-1,1])for(const s of [-1,1]) {
        const a:XYZ=[-83.891+q*1.564,0,z+s*1.94]
        g.pipe(a,plus(a,[0,rise*level,0]),.084,p.rust,'iron')
        g.surface.cylinder(.087,rise*level,plus(a,[0,rise*level*.5,0]))
        if(s<0)g.span(a,plus(a,[0,rise*level,3.88]),.088,.086,p.granite,'iron')
      }
    })
  }
  for(const i of [0,3]) {
    const xx=-88.9+i*12.01
    g.damage.section({role:'fixture',strength:1.16,hinge:[xx,0,-81.74],axis:[1,0,0],turn:-1.377,material:'wood'},()=>{
      for(const d of [-4.513,4.513])g.box([.211,2.521,.251],[xx+d,1.261,-81.85],p.brown,'timber',true)
      g.box([11.91,1.919,.108],[xx,1.148,-81.744],p.green,'coat',true)
      for(let k=0;k<57;k++)g.box([.045,1.91,.132],[xx-5.73+k*.204,1.15,-81.695],p.metal,'iron')
      plaque(g,'СТРОЙКА',[xx,1.37,-81.614],3.47,.881,'#882f21')
      notice(g,[xx-3.152,1.136,-81.608],0,.534)
    })
  }
}

export function construction(city:Estate) {
  city.plan(x,z,24.5,16.5,'yard')
  city.block('Unfinished annex',x,z,660,g=>{
    frame(g)
    tower(g)
    scaffolds(g)
  })
  city.prop('bin',[-60,.789,-84.62],-.26,0x806344)
  city.prop('tire',[-80.42,.51,-86.03])
  city.prop('chair',[-80.212,4.22,-106.06])
}
