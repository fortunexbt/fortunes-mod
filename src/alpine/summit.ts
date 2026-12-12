import { type Block, type Estate, letter } from '../district/estate'
import { TAU } from '../scenery/noise'
import { guard } from '../station/access'
import { east, plus, scale, up } from '../station/build'
import type { XYZ } from '../world-contract'
import type { Illumination } from './lighting'
import { paint as p, snowline as level } from './plan'

const x=-83,z=-201

function reflector(g:Block,center:XYZ,angle:number,r:number) {
  const facing:XYZ=[Math.sin(angle),0,Math.cos(angle)]
  const right:XYZ=[Math.cos(angle),0,-Math.sin(angle)]
  const step=(t:number,u:number):XYZ=>plus(plus(center,scale(facing,r*.326*u*u)),
    plus(scale(right,Math.cos(t)*r*u),scale(up,Math.sin(t)*r*u)))
  const n=19
  const feed=plus(center,scale(facing,r*.972))
  for(let i=0;i<n;i++) {
    const a=TAU*i/n,b=TAU*(i+1)/n
    const front=[center,step(a,.47),step(b,.47)]
    g.face(front,p.cream)
    g.face(front.reverse(),p.steel,'iron')
    const rim=[step(a,.47),step(a,1),step(b,1),step(b,.47)]
    g.face(rim,p.white)
    g.face(rim.reverse(),p.steel,'iron')
    g.pipe(step(a,1),step(b,1),.061,p.teal,'iron',6)
    if(i%5===0)g.pipe(step(a,.934),feed,.043,p.stone,'iron',6)
    if(i%2===0)g.pipe(plus(center,scale(facing,-.48)),step(a,.972),.059,p.ash,'iron',6)
  }
  g.pipe(plus(center,scale(facing,-1.382)),center,.38,p.ash,'iron',9)
  g.pipe(feed,plus(feed,scale(facing,-.38)),.121,p.red,'coat',10,.194)
  g.surface.box([2*r,2*r,.402],plus(center,scale(facing,.237*r)),[0,angle,0])
}

function relay(g:Block) {
  g.box([13.343,.848,12.112],[x,128.31,z],p.concrete,'cement',true)
  g.box([12.816,.132,11.531],[x,128.759,z],p.snow)
  const count=11
  const pt=(s:number,k:number,t:number):XYZ=>{
    const f=k/count,r=4.651*(1-.862*f)**1.39+.536
    return [x+s*r,128.622+k*4.156,z+t*r]
  }
  g.damage.section({role:'landmark',strength:7.387,hinge:[x,128.736,z],axis:[.432,0,-.887],turn:1.518,
    slide:[1.206,.251,.63],seconds:2.4,material:'steel'},()=>{
    for(const s of [-1,1])for(const q of [-1,1]) {
      const start=pt(s,0,q)
      g.box([1.727,1.836,1.718],plus(start,[0,.337,0]),p.stone,'cement',true)
      for(let j=0;j<count;j++) {
        const a=pt(s,j,q),b=pt(s,j+1,q),tone=j%2?p.cream:p.red
        const c=pt(-s,j,q),d=pt(s,j,-q)
        g.span(a,b,.352,.361,tone,'iron',true)
        g.span(a,s*q>0?c:d,.168,.218,tone,'iron')
        g.span(a,s*q>0?pt(-s,j+1,q):pt(s,j+1,-q),.139,.152,tone,'iron')
        if(j<5)g.span(b,s*q>0?c:d,.147,.162,p.steel,'iron')
      }
    }
    for(const j of [3,7,10]) {
      const y=pt(1,j,1)[1],r=j===3?5.233:3.481
      g.box([r*2,.374,r*2],[x,y,z],p.teal,'iron',true)
      for(const s of [-1,1]) {
        guard(g,[x-r,y+.186,z+s*r],[x+r,y+.186,z+s*r],p.red)
        guard(g,[x+s*r,y+.186,z-r],[x+s*r,y+.186,z+r],p.red)
      }
    }
    for(const s of [-1,1])g.post(x+.581*s,z,128.712,45.702,.064,p.stone,'iron',7)
    for(let i=0;i<75;i++) {
      const y=129.326+i*.592
      g.pipe([x-.572,y,z],[x+.572,y,z],.031,p.steel,'iron',5)
    }
    for(let i=0;i<7;i++) {
      const y=174.166+i*2.081
      g.post(x,z,y,2.095,.478-i*.051,i%2?p.white:p.red,'coat',8,true)
    }
    g.post(x,z,188.729,.577,.296,p.red,'red',8,true)
    for(const s of [-1,1]) {
      g.post(x+s*2.296,z,170.588,.788,.142,p.red,'red')
      for(let j=0;j<3;j++) {
        const y=164.511-j*3.012
        g.box([.637,2.371,.277],[x+s*2.02,y,z+1.929],p.cream,'coat',true)
        g.span([x,y,z],[x+s*2.02,y,z+1.818],.094,.139,p.stone,'iron')
      }
    }
    reflector(g,[x+3.084,155.891,z+2.357],1.041,2.565)
    reflector(g,[x-4.56,144.427,z+1.211],-1.228,2.17)
    reflector(g,[x+1.372,150.96,z+3.406],.24,2.391)
    for(const s of [-1,1]){
      g.pipe(pt(s,5,1),[x+s*17.53,128.687,z+11.777],.047,p.ash,'iron',6)
      g.pipe(pt(s,6,-1),[x+s*15.3,129.411,z-15.81],.043,p.steel,'iron',6)
    }
  })
  for(const s of [-1,1]) {
    const x2=x+s*17.53
    g.box([1.129,.743,1.596],[x2,128.341,z+11.777],p.concrete,'cement',true)
    g.post(x2,z+11.777,128.527,.977,.149,p.red,'iron',7,true)
  }
  const alert=g.press.plate('radio service',508,240,(c,w,h)=>{
    c.fillStyle='#efe2b7'
    c.fillRect(0,0,w,h)
    c.fillStyle='#993328'
    c.fillRect(0,0,w,70)
    letter(c,'SERVIZIO RADIO',15,11,w-30,47,'#e5e3d4')
    letter(c,'ZONA SENZA',31,90,443,47,'#231d18')
    letter(c,'COPERTURA',17,149,471,72,'#231d18')
  },1.093)
  g.box([4.324,2.116,.123],[x,130.732,z+5.411],p.snow)
  g.put(alert,[x,130.732,z+5.491],4.164,1.989)
  for(const s of [-1,1])g.post(x+1.77*s,z+5.411,128.676,2.83,.098,p.steel,'iron',7,true)
}

function chalet(g:Block,light:Illumination) {
  const x=-64.27,z=-218.216
  const port='Cima Sorda'
  // Radio operators' refuge, with an improvised espresso bar on the south side.
  for(const s of [-1,1]) {
    const a=x+s*11.031
    for(let i=0;i<4;i++){
      const dz=z-4.116+2.771*i
      g.breakable([.274,3.737,2.743],[a,129.866,dz],'wood',p.larch,undefined,port)
    }
    for(let j=0;j<8;j++){
      const u=x-9.648+j*2.757
      const dz=z+5.576*s
      if(s>0&&j===5)continue
      if(s<0)g.breakable([2.702,3.754,.251],[u,129.892,dz],'brick',p.putty,undefined,port)
      else {
        g.breakable([2.707,1.091,.221],[u,128.557,dz],'wood',p.larch,undefined,port)
        if(j!==1&&j!==2)g.breakable([2.63,2.513,.088],[u,130.412,dz],'glass',p.window,undefined,port)
      }
    }
    const a0:XYZ=[x,134.857,z],a1:XYZ=[x,132.014,z+6.85*s]
    g.damage.section({role:'shed',strength:4.318,hinge:a0,axis:[1,0,0],turn:.362*s,slide:[.11,-2.14,.017],
      seconds:.971,material:'wood'},()=>{
      g.span(a0,a1,24.775,.459,p.oak,'timber',true)
      g.span(plus(a0,[0,.419,0]),plus(a1,[0,.42,0]),24.999,.432,p.snow)
      for(let i=0;i<9;i++) {
        const dx=(i-4)*2.917
        g.span(plus(a0,[dx,-.331,0]),plus(a1,[dx,-.335,0]),.237,.257,p.larch,'timber')
      }
    })
  }
  for(let j=0;j<=8;j++) {
    const a=x-11.026+j*2.757
    g.breakable([.156,3.904,.29],[a,129.976,z+5.675],'steel',p.ash,undefined,port)
  }
  g.box([22.379,.277,11.446],[x,131.894,z],p.larch,'timber',true)
  g.box([13.81,1.421,.264],[x-4.54,131.746,z+6.683],p.red,'coat',true)
  g.text('BAR   R I F U G I O',[x-4.54,131.749,z+6.826],11.894,.879,p.cream)
  g.box([8.761,.673,.136],[x+6.713,131.543,z+6.959],p.teal)
  g.text('CIMA SORDA    2480 m',[x+6.713,131.545,z+7.035],8.133,.347,p.white)
  for(const dx of [-8,-2,4,8.5]){
    g.box([2.141,.088,.312],[x+dx,131.702,z+3.162],p.cream,'lamp')
    light.add(x+dx,128.233,z+3.971,7.36,8.429,true,g)
  }
  g.box([6.161,.164,1.046],[x-5.571,129.133,z+5.623],p.birch,'timber',true)
  g.box([5.833,1.103,.836],[x-5.623,128.569,z+3.841],p.oak,'timber',true)
  for(let i=0;i<7;i++) {
    const u=x-7.889+i*.692
    g.post(u,z+3.826,129.147,.581,.227,i%2?p.orange:p.steel,'iron',7)
    g.post(u,z+3.826,129.724,.061,.229,p.coal,'rubber',7)
  }
  for(let i=0;i<3;i++) {
    const u=x-8.76+i*5.92
    g.breakable([4.155,.145,1.313],[u,128.798,z+8.743],'wood',p.birch,undefined,port)
    for(const q of [-1,1]){
      g.breakable([.173,.742,1.278],[u+1.576*q,128.376,z+8.743],'wood',p.oak,undefined,port)
      g.breakable([3.954,.456,.534],[u,128.235,z+8.743+q*1.11],'wood',p.larch,undefined,port)
    }
  }
}

function leap(g:Block) {
  const z=-206.38
  const at=(t:number,u:number,h=0):XYZ=>[-51.974+t*24.072,level+.017+3.416*t**2+h,z+u]
  const vertices:number[]=[],triangles:number[]=[]
  for(let i=0;i<=12;i++) {
    const a=i/12,b=(i+1)/12
    vertices.push(...at(a,-3.47),...at(a,3.47))
    if(i===12)break
    const k=2*i
    triangles.push(k,k+1,k+2,k+1,k+3,k+2)
    g.face([at(a,-3.47),at(a,3.47),at(b,3.47),at(b,-3.47)],p.stone,'cement')
    for(const s of [-1,1]) {
      const u=3.26*s
      g.face([at(a,u-.204,.021),at(a,u+.204,.021),at(b,u+.204,.021),at(b,u-.204,.021)],i%2?p.red:p.cream)
      const apron=[at(a,3.47*s),at(a,3.47*s,-.694),at(b,3.47*s,-.694),at(b,3.47*s)]
      g.face(s>0?apron:apron.reverse(),p.putty,'cement')
    }
  }
  g.surface.mesh(new Float32Array(vertices),new Uint32Array(triangles),.542)
  for(const t of [.4,.64,.887]) {
    for(const s of [-1,1]){
      const a=at(t,3.21*s)
      const base:XYZ=[a[0],126.674,a[2]]
      g.span(base,plus(a,[0,-.339,0]),.471,.586,p.teal,'iron',true)
    }
    g.box([.621,.57,6.79],at(t,0,-.46),p.teal,'iron')
  }
  for(const s of [-1,1]) {
    const a=at(1,3.87*s)
    g.damage.section({role:'fixture',strength:1.09,hinge:a,axis:east,turn:1.36*s},()=>{
      g.post(a[0],a[2],a[1]-.421,3.541,.089,p.red,'coat',8,true)
      g.post(a[0],a[2],a[1]+2.831,.271,.133,p.red,'red',8)
      for(let j=0;j<5;j++)g.post(a[0],a[2],a[1]+j*.486,.213,.091,p.cream,'coat',8)
      g.span(at(.973,2.81*s,-.47),plus(a,[0,-.352,0]),.26,.27,p.steel)
    })
  }
}

export function cimaSorda(town:Estate,light:Illumination) {
  town.plan(x,z,13.34,12.11)
  town.plan(-64.27,-218.2,24.11,12.73)
  town.plan(-39.938,-206.38,24.15,6.94,'yard')
  town.block('Cima Sorda · UHF',x,z,790,relay,65)
  town.block('Cima Sorda · rifugio',-64,-218.2,321,g=>chalet(g,light))
  town.block('Cima Sorda · ski-flying',-39,-206.38,366,leap)
  town.prop('buggy',[-64.742,129.036,-206.38],-Math.PI/2,p.teal)
  town.prop('foreman',[-73.616,128.962,-204.49],1.54)
  town.prop('monitor',[-68.273,129.434,-212.71],.29)
  town.prop('chair',[-57.433,128.617,-218.569],-.38)
  town.prop('fridge',[-73.493,129.112,-221.846],.03)
  town.prop('bottle',[-65.239,129.045,-209.46],0,0x597156)
  town.prop('crate',[-87.148,128.678,-212.42])
}
