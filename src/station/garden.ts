import type { XYZ } from '../world-contract'
import { along, plus, scale, xyz, type Yard } from './build'
import { ash, ink, pearl, salt, } from './finish'

const leaves=[0x639f58,0x71a348,0x5b9741,0x366f3e,0x849e48,0xabb95b]
const agaves=[0x7d9961,0x40775c,0x91b383,0xb6b75c,0x4c8c69]
const radial=(a:number,l=1):XYZ => [Math.cos(a)*l,0,Math.sin(a)*l]
const addY=(a:XYZ,h:number):XYZ => [a[0],a[1]+h,a[2]]

export function palm(g:Yard,base:XYZ,height:number,bend:XYZ) {
  const rand=g.rand
  const p=(t:number)=>addY(plus(base,scale(bend,Math.sin(t*1.72))),t*height)
  const n=Math.floor(height*5.2)
  for(let i=0;i<n;i++) {
    const t=i/n
    const age=t>.8
    const r=(.187-.047*t+.062*Math.exp(-15*t))*(.97+.1*rand())
    g.pipe(p(t),p((i+1)/n),r,age?0x716437:(i%4===0?0x7f6247:0x947657),'rubber',9,r*.92,false)
    g.pipe(p(t),p(t+.195/n),r*1.055,age?0x615428:0x59493a,'rubber',9,r*.993,false)
  }
  for(let i=0;i<3;i++) {
    const lower=p(i/3),upper=p((i+1)/3)
    const a=xyz(along(lower,upper).z)
    g.surface.cylinder(.166,height/3,scale(plus(lower,upper),.5),[Math.atan2(a[2],a[1]),0,-Math.atan2(a[0],a[1])])
  }
  const origin=p(1)
  g.pipe(addY(origin,-.58),addY(origin,.28),.25,0x64552b,'rubber',10,.125)
  const width=Math.min(1.13,.77+height*.056)
  for(let i=0;i<17;i++) {
    const a=i*2.399+rand()*.215
    const fan=radial(a)
    const dir=radial(a+Math.PI*.5)
    const level=i/17
    const length=width*(1.93+rand()*.81)*(1-level*.33)
    const height=width*(1.23+level*1.4+rand()*.44)
    const dip=width*(2.18+rand()*.63-level*1.53)
    const mid=(t:number)=>addY(plus(origin,scale(fan,length*t)),height*t-dip*t*t+.06*Math.sin(t*3))
    const color=i<3?0x577239:leaves[Math.floor(rand()*leaves.length)]
    for(let k=0;k<6;k++) g.pipe(mid(k/6),mid((k+1)/6),.036-k*.0045,0x849149,'rubber',5,.031-k*.0045,false)
    for(let j=0;j<20;j++) {
      const t=.1+.043*j
      const w=(.3+Math.sin(Math.PI*t)*.66)*width*(.515+rand()*.14)*(1-level*.42)
      for(const s of [-1,1]) {
        const a=mid(t), b=mid(t+.071)
        const end=addY(plus(mid(Math.min(t+.108,1)),scale(dir,w*s)),-w*(.44+rand()*.51))
        const hinge=addY(plus(mid(t+.054),scale(dir,w*s*.55)),-w*.16)
        const ridge=plus(hinge,scale(fan,.122))
        const tone=(.65+rand()*.35)*(1+level*.24)
        g.face([a,b,ridge,hinge],color,'leaf',tone)
        g.face([hinge,ridge,end],color,'leaf',tone*.93)
      }
    }
  }
}

function flax(g:Yard,p:XYZ,size:number) {
  const rand=g.rand
  const color=agaves[Math.floor(rand()*agaves.length)]
  for(let i=0;i<17;i++) {
    const a=i*2.398+rand()*.16
    const angle=i/17
    const w=radial(a+1.57,(.028+rand()*.056)*size)
    const reach=radial(a,(.32+rand()*.46)*(1-angle*.81)*size)
    const h=(.27+angle*.65+rand()*.24)*size
    const end=addY(plus(p,reach),h)
    const knee=addY(plus(p,scale(reach,.35)),h*.74)
    const l=plus(knee,w), r=plus(knee,scale(w,-1))
    const rib=addY(knee,.036)
    const shade=.68+rand()*.35
    g.face([p,l,rib],color,'leaf',shade*.84)
    g.face([p,rib,r],color,'leaf',shade*.66)
    g.face([l,end,rib],color,'leaf',shade*1.12)
    g.face([rib,end,r],color,'leaf',shade)
  }
}

function seaGrass(g:Yard,p:XYZ,size:number) {
  const rand=g.rand
  for(let i=0;i<38;i++) {
    const a=rand()*6.28
    const start=plus(p,radial(a,rand()*.27))
    const len=(.19+rand()*.44)*size
    const blade=radial(a,rand()*.44*size)
    const lift=addY(plus(start,scale(blade,.39)),len*.79)
    const w=radial(a+1.57,.013+rand()*.017)
    const color=leaves[Math.floor(rand()*leaves.length)]
    const l=plus(lift,w), r=plus(lift,scale(w,-1))
    g.face([plus(start,w),l,r,plus(start,scale(w,-1))],color,'leaf',.77)
    const tip=addY(plus(start,blade),len*.96)
    g.face([l,tip,r],color,'leaf',1.22)
    if(i%13===0) {
      const panicle=plus(tip,[.034,.23,0])
      g.face([l,r,panicle],0xe8c679,'leaf')
    }
  }
}

function planter(g:Yard,x:number,y:number,z:number,w:number,d:number,trees: [number,number,number,number,number][]) {
  g.shell([x,y+.42,z],w,.84,d,.19,pearl,'cement',0,true)
  g.shell([x,y+.21,z],w+.014,.16,d+.014,.19,ink)
  g.shell([x,y+.829,z],w+.093,.116,d+.093,.216,ash,'coat')
  g.shell([x,y+.89,z],w-.38,.059,d-.38,.14,0x423e31,'rubber')
  for(const [dx,dz,h,bx,bz] of trees) {
    const base:XYZ=[x+dx,y+.89,z+dz]
    g.damage.section({role:'palm',strength:1.76,hinge:base,axis:[bz,0,-bx],turn:1.36,seconds:.87},
      ()=>palm(g,base,h,[bx,0,bz]))
  }
  for(const s of [-1,1]) {
    const sx=x+s*(w/2-.49)
    for(const sz of [-1,1]) {
      g.box([.49,.21,.062],[sx,y+.62,z+sz*(d/2+.011)],ink,'iron')
      g.box([.34,.075,.069],[sx,y+.62,z+sz*(d/2+.023)],salt,'lamp')
    }
  }
  for(let i=0;i<Math.floor(w*d*1.63);i++) {
    const xx=x+(g.rand()-.5)*(w-.59),zz=z+(g.rand()-.5)*(d-.61)
    const k=.48+g.rand()*.67
    if(i%2===0) flax(g,[xx,y+.88,zz],k)
    else seaGrass(g,[xx,y+.88,zz],k)
  }
  for(let i=0;i<Math.floor(w*d*2.1);i++) {
    const xx=x+(g.rand()-.5)*(w-.52),zz=z+(g.rand()-.5)*(d-.52)
    const r=.055+g.rand()*.15
    g.pipe([xx,y+.911,zz],[xx,y+.929+r*.27,zz],r,i%4===0?0x6a6859:0x45473c,'rubber',6,r*.67,false)
  }
}

export function gardens(g:Yard) {
  planter(g,15.46,0,-3.39,2.4,5.48,[[.17,-.55,5.74,-.62,-.13],[-.27,1.66,3.54,.64,.38]])
  planter(g,32.73,6.27,-7.46,8.34,2.86,[[3.1,-.38,2.88,.75,.12]])
  planter(g,43.23,0,-36.79,7.4,2.35,[[1.55,0,5.1,.89,.26]])
  planter(g,-27.45,0,-8.51,6.41,2.32,[[-.39,.19,4.41,-.67,-.39]])
  planter(g,-39.27,0,7.43,6.81,2.13,[[.86,.11,4.68,.64,.15]])
  planter(g,39.73,0,35.18,7.48,2.25,[[1.6,-.13,4.76,.66,-.14],[-1.88,.18,3.52,-.72,.52]])
  planter(g,-16.13,0,28.76,2.33,4.21,[[0,0,5.71,-.51,0]])
  const time={value:0}
  g.materials.leaf.onBeforeCompile=shader=>{
    shader.uniforms.stationWind=time
    shader.vertexShader=`uniform float stationWind;\n${shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x += .046 * sin(position.y*1.77 + position.z*.66 + stationWind*1.86)
        + .019 * sin(position.x*1.59 + position.z + stationWind*3.1);
      transformed.z += .021 * sin(position.y*2.42 + position.x*1.71 + stationWind*2.1);
    `)}`
  }
  return time
}
