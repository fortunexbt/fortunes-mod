import { Kit, type P, pi, sides, tau } from '../objects/kit'
import { cloth, graphite, ink, rubber, steel, } from '../objects/surfaces'
import type { Person } from '../sim/people'
import { Stitch, type UV, ease, mix } from './mesh'

type Sign=-1|1

export function neck(person:Person) {
  const mesh=new Stitch('skin')
  let previous:number[]=[]
  for(const [h,rx,rz,z] of [[-.048,.067,.071,.016],[-.079,.059,.069,.011],[-.109,.055,.065,.008],[-.131,.06,.067,.006],[-.154,.065,.068,.005]]){
    const row:number[]=[]
    for(let i=0;i<32;i++) {
      const t=(i/32-.25)*tau,u=Math.sin(t),c=Math.cos(t)
      const tendon=.003*Math.cos(8*t)*(1-Math.abs(h+.105)*8)
      const p:P=[-(rx+tendon)*u,h,z-(rz+tendon)*c]
      const v=(-h-.048)/.106
      const off=person==='foreman'?627:0
      const uv:UV=[324+u*90,off+525+v*87]
      const side:UV=[980-71*c,off+432+v*107]
      row.push(mesh.point(p,uv,side,ease(.93,.46,c),.86-.21*ease(.67,1,v)))
    }
    if(previous.length)mesh.join(previous,row,true)
    else mesh.cap(row)
    previous=row
  }
  mesh.cap(previous,true)
  return mesh.finish()
}

export function palm(person:Person,side:Sign) {
  const mesh=new Stitch('skin'), k=new Kit()
  const nails=rubber(person==='auditor'?0xd4a893:0xb98c73)
  function form(sections:number[][]) {
    let previous:number[]=[]
    for (const [j,section] of sections.entries()) {
      const [x,y,z,rx,rz]=section
      const row:number[]=[]
      for(let i=0;i<12;i++){
        const a=tau*i/12
        const sn=Math.sin(a),cs=Math.cos(a)
        const p:P=[(side*x-sn*rx)*.001,y*.001,(z-cs*rz)*.001]
        const uv:UV=person==='auditor'?[299+sn*33,112+j*9]:[304+sn*33,744+j*8.9]
        row.push(mesh.point(p,uv,uv,0,1-.085*Math.cos(4*a)-.13*Number(j===3||j===6)))
      }
      if(previous.length)mesh.join(previous,row,true)
      else mesh.cap(row)
      previous=row
    }
    mesh.cap(previous,true)
  }
  form([[0,94,5,21,28],[0,85,5,25,29],[0,66,2,24,32],[1,48,-1,24,41],[1,28,0,23,45],[1,11,0,21,43],[0,-3,1,16,41],[0,-10,0,9,36]])
  for(let n=0;n<4;n++){
    const z=-30+n*20.8,length=[79,91,85,69][n],r=[10.7,11,10.1,9.3][n]
    const end=-length
    const tipZ=z+1.6*(n-1)
    form([
      [2,8,z,r*1.28,r*1.23],[4,-4,z,r*1.16,r*1.06],[3,-.25*length,z,r*.98,r*.93],
      [0,-.4*length,z,r*1.02,r],[-4,-.54*length,z,r*.94,r*.91],[-8,-.72*length,tipZ,r*.88,r*.9],
      [-12,-.86*length,tipZ,r*.84,r*.79],[-16,end+2,tipZ,r*.68,r*.59],[-17,end,tipZ,r*.31,r*.29],
    ])
    k.orb(nails,[-.006*side,(end+11)*.001,tipZ*.001],[.0018,.007,.0059],[0,0,-.36*side],10)
  }
  form([[-6,61,-22,14,16],[-13,47,-31,15,15],[-19,31,-39,14,13],[-24,17,-43,12,12],[-28,3,-44,11,11],[-28,-11,-42,10,9],[-27,-16,-41,6,6]])
  k.orb(nails,[-.028*side,-.004,-.053],[.006,.008,.0015],undefined,10)
  const group=k.build()
  group.add(mesh.finish())
  return group
}

export function shoe(person:Person,side:Sign) {
  const k=new Kit()
  const worker=person==='foreman'
  const leather=rubber(worker?0x694630:0x362b26)
  const welt=rubber(worker?0x815e3c:0x503b28)
  const lace=cloth(worker?0x423221:0x171210)
  const eyelet=steel(worker?0x9a7952:0x594b40)
  const sections=[
    [-.152,.019,-.031],[-.143,.043,-.021],[-.124,.056,-.015],[-.09,.062,-.01],[-.049,.064,.002],
    [-.016,.059,.022],[.014,.054,.051],[.04,.053,.065],[.073,.056,.069],[.113,.056,.064],
    [.14,.045,.047],[.152,.019,.032],
  ]
  const upper=new Stitch('cloth')
  let previous:number[]=[]
  for(const [i,[z,w,h]] of sections.entries()){
    const row:number[]=[]
    const n=20
    const heel=ease(-.009,.095,z)
    const center=worker?(side>0?925:1065):(side>0?155:277)
    const back=worker?(side>0?1473:1335):(side>0?657:539)
    const toe=.009*(-side)*Math.max(0,-z/.15)
    for(let j=0;j<n;j++){
      const a=j*tau/n,u=Math.cos(a),v=Math.sin(a)
      const width=.947*w*Math.sign(u)*Math.abs(u)**.75
      const height=(h+.05)*(.49+.51*Math.sign(v)*Math.abs(v)**.79)-.048
      const p:P=[width+toe,height,z]
      const uv:UV=[center-width*338,mix(944,910,Math.min(1,i/7))]
      const rear:UV=[back+width*345,946-(height+.048)*236]
      row.push(upper.point(p,uv,rear,heel,worker?.84:.68))
    }
    if(previous.length)upper.join(previous,row,true,true)
    else upper.cap(row,true)
    previous=row
  }
  upper.cap(previous)
  for(const s of sides){
    const edge:P[]=sections.map(([z,w])=>[s*w-.009*side*Math.max(0,-z/.15),-.043,z])
    k.path(welt,edge,.003,30,6)
  }
  for(const [x,z,r,d] of [[-.006*side,-.074,.128,.16],[0,.049,.112,.166],[0,.109,.106,.086]]) {
    k.box(ink,[x,-.054,z],[r,.024,d],.011,undefined,2)
  }
  for (let j=0;j<12;j++) k.box(graphite,[0,-.067,-.124+j*.023],[j===0||j>5?.088:.105,.008,.012],.003)
  k.box(leather,[0,.033,.053],[.106,.084,.093],.04,undefined,3)
  for (let i=0;i<5;i++){
    const y=.009+i*.012,z=-.041+i*.015
    for(const s of sides){
      const x=s*(.028-i*.001)
      k.pole(eyelet,[x,y-.005,z],[x,y+.003,z],.005,.0046,9)
      k.pole(lace,[x,y+.005,z],[0,y+.016,z+.008*s],.0025,.0021,7)
      k.pole(lace,[0,y+.016,z+.008*s],[-x,y+.005,z+.015*s],.0021,.0025,7)
    }
  }
  const cap:P[]=[]
  for(let i=0;i<=12;i++) {
    const t=i*pi/12
    const x=.057*Math.cos(t),y=-.035+.026*Math.sin(t)
    cap.push([x-.005*side,y,-.089+.009*Math.sin(t)])
  }
  k.path(welt,cap,.0019,22,6)
  if(worker)k.box(leather,[0,.046,.069],[.112,.102,.127],.046,undefined,2)
  const group=k.build()
  group.add(upper.finish())
  return group
}
