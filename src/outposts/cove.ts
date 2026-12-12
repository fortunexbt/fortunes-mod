import type { XYZ } from '../world-contract'
import { Batch, mix, plus, type Yard } from '../station/build'
import { coal, ink, navy, safety, steel } from '../station/finish'
import { palm } from '../station/garden'
import type { Graphics } from '../station/graphics'
import { cabin, crate, cream, darkOak, marker, point, polar, pylon, red, tau, teak, teal, walkway } from './kit'

const x=-132,y=-1,z=96
const ground:XYZ=[x,y,z]
const p=point(ground)

function skiff(g:Yard) {
  const base=p(-8.26,0,5.63)
  const pos=point(base),n=14
  const lines=(i:number,s:number,k:number)=>{
    const u=i/n,t=2*u-1
    const width=Math.sin(Math.PI*(.17+.83*u))**.81
    const nose=t*t*(.14+.27*u)
    return pos(t*2.71,[.098,.39,.752,.89,.967][k]+nose,s*(.064+width*[.36,.74,.91,.96,1][k]))
  }
  g.damage.section({role:'shed',strength:2.68,material:'wood',hinge:pos(0,.12,.43),axis:[1,0,0],turn:1.55,slide:[-.16,.44,.49]},()=>{
    const hull=new Batch()
    for(let i=0;i<n;i++) {
      const j=i+1
      const floor=[lines(i,-1,0),lines(i,1,0),lines(j,1,0),lines(j,-1,0)]
      g.face(floor,teak,'timber')
      g.face(floor.slice().reverse(),ink,'timber')
      hull.polygon(floor,teak)
      for(const s of [-1,1]) {
        for(let k=0;k<4;k++) {
          const wall=[lines(i,s,k),lines(j,s,k),lines(j,s,k+1),lines(i,s,k+1)]
          if(s<0)wall.reverse()
          g.face(wall,[navy,teal,cream,red][k],'coat')
          hull.polygon(wall,teal)
          g.face(wall.slice().reverse(),k===3?darkOak:teak,'timber')
        }
        g.span(lines(i,s,4),lines(j,s,4),.094,.082,darkOak,'timber')
        if(i%2===1)g.span(lines(i,s,0),lines(i,s,4),.075,.073,darkOak,'timber')
      }
    }
    const ends=[lines(0,1,0),lines(0,-1,0),lines(0,-1,4),lines(0,1,4)]
    g.face(ends,darkOak,'timber')
    g.face(ends.slice().reverse(),red,'coat')
    hull.polygon(ends,teak)
    for(const i of [2,6,10]) {
      const a=lines(i,-1,2),b=lines(i,1,2)
      g.span(a,b,.369,.126,teak,'timber',true)
    }
    g.pipe(pos(-1.96,.97,-.36),pos(2.23,1.21,.38),.044,teak,'timber',8)
    g.span(pos(1.7,1.19,.28),pos(2.53,1.23,.43),.221,.056,cream,'timber')
    g.surface.mesh(new Float32Array(hull.pos),new Uint32Array(hull.indices))
  })
}

function hangingNet(g:Yard,cable:(u:number)=>XYZ,offset:number) {
  const mesh=new Batch()
  const u=(i:number)=>offset+i*.0148
  const p=(i:number,j:number):XYZ=>{
    const t=i/14,k=j/8
    const base=cable(u(i))
    const depth=1.07+.29*Math.sin(Math.PI*t)+t*.11
    return plus(base,[.045*(j%2)-k*.085,-k*depth,k*(.051+.068*Math.sin(12*t))+.11*Math.sin(k*Math.PI)])
  }
  for(let i=0;i<=14;i++) {
    if(i<14) {
      mesh.polygon([p(i,8),p(i+1,8),p(i+1,0),p(i,0)],ink)
      g.pipe(p(i,8),p(i+1,8),.017,darkOak,'timber',5,.017,false)
      if(i%2===0)g.pipe(p(i,0),p(i+.59,0),.059,i%4?cream:safety,'rubber',7)
    }
    for(let j=0;j<8;j++) {
      const col=(i+j)%3===0?0x585f42:0x394135
      g.pipe(p(i,j),p(i,j+1),.01,col,'timber',4,.01,false)
      if(i<14)g.pipe(p(i,j),p(i+1,j+1),.01,col,'timber',4,.01,false)
    }
  }
  g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
}

function net(g:Yard,base:XYZ,w:number) {
  const pos=point(base)
  const cable=(t:number):XYZ=>pos(t*w,3.98-.97*Math.sin(t*Math.PI),.17*Math.sin(5.1*t))
  g.damage.section({role:'shed',material:'wood',strength:1.85,hinge:base,axis:[1,0,0],turn:1.48,seconds:1.13},()=>{
    for(const dx of [0,w]) {
      g.post(base[0]+dx,base[2],base[1]-.12,4.49,.117,darkOak,'timber',10,true)
      g.post(base[0]+dx,base[2],base[1]+4.15,.22,.134,teal,'coat',10)
    }
    hangingNet(g,cable,.009)
    hangingNet(g,cable,.782)
    for(let j=0;j<20;j++) {
      const a=cable(j/20),b=cable((j+1)/20)
      g.pipe(a,b,.023,darkOak,'timber',6,.023,false)
      if(j<5||j>=15)continue
      const mid=mix(a,b,.5)
      const tint=[0xa78651,cream,0x53756b,0x9d4833][j%4]
      if(j%4===1) {
        g.pipe(mid,plus(mid,[0,-.27,0]),.017,coal,'iron',5)
        g.pipe(plus(mid,[0,-.236,0]),plus(mid,[0,-.31,0]),.066,steel,'iron',9,.18)
        g.pipe(plus(mid,[0,-.31,0]),plus(mid,[0,-.464,0]),.093,0xffe6c6,'lamp',9,.064)
      } else {
        const c=plus(mid,[.063,-.61-g.rand()*.23,.17])
        const flap=[mix(a,b,.11),mix(a,b,.87),c]
        g.face(flap,tint,'coat')
        g.face(flap.slice().reverse(),tint,'coat')
      }
    }
  })
}

function trap(g:Yard,base:XYZ) {
  const at=polar(base)
  g.damage.section({role:'fixture',strength:1.16,hinge:base,axis:[0,0,1],turn:1.53,material:'wood'},()=>{
    for(let i=0;i<16;i++) {
      const a=i/16*tau,b=(i+1)/16*tau
      g.pipe(at(.674,.031,a),at(.567,.89,a),.022,teak,'timber',5)
      g.pipe(at(.567,.89,a),at(.235,.97,a),.018,teak,'timber',5)
      for(let layer=0;layer<3;layer++) {
        const h=.07+layer*.269
        const v=at(.68-h*.113,h,a)
        g.pipe(v,at(.68-(h+.269)*.113,h+.269,b),.009,darkOak,'timber',4,.009,false)
        g.pipe(at(.68-h*.113,h,b),at(.68-(h+.269)*.113,h+.269,a),.009,darkOak,'timber',4,.009,false)
      }
      for(const h of [.05,.34,.64,.89]) {
        const r=.68-h*.113
        g.pipe(at(r,h,a),at(r,h,b),.027,ink,'rubber',5,.027,false)
      }
    }
    g.surface.cylinder(.61,.96,plus(base,[0,.48,0]))
  })
}

function lifeRing(g:Yard,base:XYZ) {
  const ring=(t:number)=>plus(base,[.469*Math.cos(t),.469*Math.sin(t),0])
  for(let i=0;i<24;i++)g.pipe(ring(i*tau/24),ring((i+1)*tau/24),.135,i%6<2?cream:safety,'rubber',8,.135,false)
}

export function cove(g:Yard,art:Graphics) {
  for(const s of [-1,1]) {
    const xx=s*5.09
    const zz=s<0?-1.42:-2.48
    walkway(g,p(xx,0,zz+.34),6.82,s<0?6.6:8.48,.91)
    cabin(g,s<0?'Net loft':'Harbour store',p(xx,.91,zz),6.06,5.24,s<0?teal:0xbe995d,s<0?0xa55741:0x526d69,0xe5dbc6)
  }
  g.damage.section({role:'shed',strength:5.72,slide:[0,-.58,.31],material:'wood',seconds:.42},()=>{
    walkway(g,p(0,0,3.45),16.01,2.61,.91)
  })
  walkway(g,p(0,0,6.01),3.14,2.49,.91)
  for(let j=0;j<3;j++) {
    const h=(j+1)*.233
    g.box([3.17,h,.542],p(0,h/2,8.618-j*.534),teak,'timber',true)
  }
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++)pylon(g,x+s*(2.33+i*2.64),y,z+4.62,1.93+(i%2)*.31)
  }
  net(g,p(-7.279,.91,1.93),14.57)
  marker(g,art,p(6.23,0,6.22),'DRIFTWOOD','COVE   /   01',teal,4.8)
  crate(g,p(-5.32,.93,3.3),'Net loft stock',4)
  crate(g,p(5.07,.93,2.67),'Harbour pots',4)
  trap(g,p(2.784,.93,3.31))
  trap(g,p(7.23,.93,3.24))
  skiff(g)
  for(const [xx,zz,h,bx,bz] of [[-9.16,1.37,5.73,-.69,.13],[9.53,-2.31,5.91,.73,-.08]]) {
    const base=p(xx,0,zz)
    g.damage.section({role:'palm',hinge:base,axis:[bz,0,-bx],turn:1.46,material:'wood',strength:1.68,seconds:1},
      ()=>palm(g,base,h,[bx,0,bz]))
  }
  g.damage.section({role:'fixture',hinge:p(-2.87,.91,2.41),axis:[0,0,1],turn:1.33,strength:1.12},()=>{
    g.post(x-2.87,z+2.41,y+.91,1.74,.073,darkOak,'timber',8,true)
    lifeRing(g,p(-2.87,2.15,2.56))
  })
}
