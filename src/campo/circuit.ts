import { MeshBasicMaterial } from 'three'
import { type Block, type Estate, letter } from '../district/estate'
import { Batch, mix, plus, scale, v } from '../station/build'
import { TAU } from '../scenery/noise'
import type { XYZ } from '../world-contract'
import { apex, bendX, bendZ, finish, height, paint as p, start, straight } from './plan'

export function startSignal(seconds:number) {
  const phase=seconds%16
  return phase<4?1+Math.floor(phase/.8):phase<13?6:0
}

function gate(g:Block,departure:boolean) {
  const x=-straight,z=departure?start-8:finish
  const side=departure?p.teal:p.red
  const title=departure?'PARTENZA':'ARRIVO'
  const lens=new Batch(g.damage)
  const plate=g.press.plate(title,922,145,(c,w,h)=>{
    c.fillStyle=departure?'#195047':'#a93421'
    c.fillRect(0,0,w,h)
    c.fillStyle='#efe5c8'
    for(const a of [9,w-137])for(let i=0;i<4;i++)for(let j=0;j<4;j++) {
      if((j+i)%2===0)c.fillRect(a+i*32,9+32*j,32,32)
    }
    letter(c,title,174,26,574,95,'#f8f2d9')
  })
  const beam=g.damage.section({role:'shed',strength:6.16,hinge:[x,.168,z],axis:[1,0,0],turn:1.524,seconds:1.371},()=>{
    for(const s of [-1,1]) {
      const xx=x+s*16.36
      g.box([1.66,1.31,1.89],[xx,.654,z],p.concrete,'cement',true)
      for(const d of [-1,1]) {
        const zz=z+.56*d
        g.box([.32,7.176,.321],[xx,4.822,zz],side,'iron',true)
        g.span([xx,5.364,zz],[xx-s*3.121,7.26,zz],.178,.23,p.steel,'iron')
        g.box([32.96,.204,.203],[x,7.274,zz],p.slate,'iron',true)
        g.box([32.96,.238,.236],[x,8.52,zz],p.slate,'iron',true)
        for(let i=0;i<22;i++) {
          const a=x-16.33+i*1.484
          g.span([a,i%2===0?7.36:8.44,zz],[a+1.484,i%2===0?8.44:7.36,zz],.102,.106,p.alloy,'iron')
        }
        for(let i=0;i<5;i++) {
          const y=1.38+i*1.36
          g.span([xx,y,z+.51*d],[xx,y+1.36,z-.51*d],.138,.118,p.steel,'iron')
        }
      }
      g.post(xx,z,8.54,.48,.121,p.red,'red')
      for(let j=0;j<5;j++)g.box([1.68,.22,.037],[xx,.139+.241*j,z+.954],j%2?p.ink:p.amber)
      g.box([8.674,1.66,1.38],[x+s*8.637,7.916,z],side,'coat',true)
      g.put(plate,[x+s*8.637,7.91,z+.703],8.36,1.391)
      g.box([.188,.38,.319],[x+s*14.64,6.927,z+.45],p.slate)
      g.box([1.927,.175,.273],[x+s*14.64,6.843,z+.65],p.white,'lamp')
    }
    g.box([8.13,2.38,1.385],[x,7.57,z],p.ink,'iron',true)
    g.box([8.38,.19,1.86],[x,8.818,z+.17],p.steel,'iron')
    if(!departure) {
      g.text('3 0 0  m',[x,7.52,z+.704],6.35,1.295,p.amber)
      return g.damage.current
    }
    g.box([7.73,.46,.104],[x,8.253,z+.731],side)
    g.text('C A M P O   V O L O',[x,8.26,z+.794],5.21,.294,p.white)
    for(let i=0;i<5;i++) {
      const u=x+(i-2)*1.49
      g.pipe([u,7.24,z+.72],[u,7.24,z+.917],.589,p.slate,'iron',14)
      g.box([1.17,.094,.75],[u,7.889,z+1.06],p.ink)
      const points:XYZ[]=[]
      for(let j=0;j<16;j++)points.push([u+Math.cos(j*TAU/16)*.471,7.24+Math.sin(j*TAU/16)*.471,z+.924])
      lens.polygon(points,p.ink)
    }
    return g.damage.current
  })
  if(!departure)return
  const lamps=lens.mesh(new MeshBasicMaterial({vertexColors:true}),g.root,'Semaforo di partenza',false)
  const colors=lamps.geometry.attributes.color
  let previous=-1
  return (time:number)=>{
    const phase=beam.failed?0:startSignal(time)
    if(previous===phase)return
    previous=phase
    for(let i=0;i<5;i++)for(let j=0;j<16;j++){
      const n=i*16+j
      if(phase===6)colors.setXYZ(n,.047,3.8,.287)
      else if(i<phase)colors.setXYZ(n,4.28,.062,.015)
      else colors.setXYZ(n,.019,.027,.039)
    }
    colors.needsUpdate=true
  }
}

function timekeeper(g:Block) {
  const x=-205,z=141,unit='Cronometristi'
  for(const s of [-1,1])for(const d of [-1,1]){
    const a=x+s*4.48,b=z+3.16*d
    g.breakable([.312,3.47,.314],[a,1.735,b],'steel',p.teal,undefined,unit)
    g.breakable([.32,3.68,.34],[a,5.548,b],'steel',p.cream,undefined,unit)
  }
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++) {
      const a=x+i*2.841
      g.breakable([2.814,2.271,.112],[a,5.483,z+s*3.16],'glass',p.pane,undefined,unit)
      g.breakable([2.816,.624,.214],[a,4.025,z+s*3.16],'wood',p.teal,undefined,unit)
      g.breakable([2.817,.732,.198],[a,7.018,z+s*3.16],'steel',p.white,undefined,unit)
    }
    for(const d of [-1,1]){
      const zz=z+d*1.464
      g.breakable([.099,2.27,2.884],[x+s*4.48,5.492,zz],'glass',p.pane,undefined,unit)
      g.breakable([.23,.624,2.884],[x+s*4.48,4.025,zz],'wood',p.teal,undefined,unit)
      g.breakable([.211,.735,2.884],[x+s*4.48,7.017,zz],'steel',p.white,undefined,unit)
    }
    g.breakable([4.858,.22,7.12],[x+s*2.45,3.59,z],'concrete',p.concrete,undefined,unit)
    g.breakable([5.29,.265,8.11],[x+s*2.66,7.531,z],'steel',p.teal,undefined,unit)
    g.breakable([5.29,.135,8.11],[x+s*2.66,7.75,z],'steel',p.cream,undefined,unit)
  }
  g.damage.section({role:'fixture',strength:1.35,hinge:[x-7.71,0,z+4.08],axis:[1,0,0],turn:1.39},()=>{
    for(const a of [-1,1])g.post(x-7.71,z+4.08+a*2.561,0,2.74,.095,p.steel,'iron',8,true)
    g.box([.251,1.458,6.49],[x-7.71,2.56,z+4.08],p.ink,'coat',true)
    g.text('TEMPI UFFICIOSI',[x-7.843,2.57,z+4.08],6.08,.731,p.cream,[0,0,1])
  })
}

function curve(g:Block,sx:number,sz:number) {
  const at=(t:number,d:number,rise:number):XYZ=>{
    const angle=Math.PI*.5*t
    const a=(bendX+(apex+d)*Math.sin(angle))*sx
    const z=(bendZ+(apex+d)*Math.cos(angle))*sz
    return [a,height(a,z)+rise,z]
  }
  const spans=16
  for(let i=0;i<spans;i++) {
    const t=i/spans,u=(i+1)/spans
    const a=at(t,16.9,.09),b=at(u,16.9,.086)
    g.damage.section({role:'rail',strength:1.53,hinge:a,axis:v(b).sub(v(a)).toArray(),turn:sx*sz*1.372},()=>{
      for(const k of [.126,.5,.882])g.span(mix(a,b,k),plus(mix(a,b,k),[0,1.02,0]),.107,.194,p.steel,'iron')
      for(const h of [.446,.74]) {
        g.span(plus(a,[0,h,0]),plus(b,[0,h,0]),.146,.274,p.alloy,'iron',h>.5)
      }
      g.span(plus(a,[0,.64,0]),plus(b,[0,.64,0]),.176,.089,p.steel,'iron')
      if(i%2!==0)return
      const center=at((t+u)*.5,17.26,2.13)
      const right=v(b).sub(v(a)).setY(0).normalize().multiplyScalar(-sx*sz).toArray()
      const toward:XYZ=[-right[2],0,right[0]]
      const c=plus(center,scale(toward,.118))
      g.post(center[0],center[2],center[1]-1.99,2.43,.066,p.steel,'iron',6)
      const left=plus(center,scale(right,-1.47)),end=plus(center,scale(right,1.47))
      g.span(left,end,.157,1.3,p.ink,'coat',true)
      for(const d of [-.7,.54]) {
        const tip=plus(c,scale(right,d+.32))
        for(const y of [-.443,.443])g.span(tip,plus(plus(c,scale(right,d-.25)),[0,y,0]),.071,.209,p.lemon)
      }
      g.box([.112,.226,.199],plus(mix(a,b,.071),[0,1,.02]),p.white,'lamp')
    })
  }
}

export function circuit(area:Estate) {
  let signal:ReturnType<typeof gate>
  area.block('Partenza',-straight,143,505,g=>{
    signal=gate(g,true)
    timekeeper(g)
  },12)
  area.block('Arrivo',-straight,-150,492,g=>gate(g,false),11)
  for(const s of [-1,1])for(const d of [-1,1]) {
    area.block('Parabolica',s*200,d*216,408,g=>curve(g,s,d),8)
  }
  area.plan(-205,141,10.64,8.11,'tower')
  area.plan(-straight,142,33.6,2.3,'tower')
  area.plan(-straight,finish,33.6,2.3,'bar')
  area.prop('buggy',[-226,.963,159.11])
  area.prop('wagon',[-238,.75,159.12],0,0x939657)
  area.prop('auditor',[-212,.922,153.22],.317)
  area.prop('chair',[-203,.6,141])
  area.prop('desk',[-205,.411,140])
  area.prop('cone',[-214,.47,146.52])
  area.prop('cone',[-213,.47,149.02])
  return (t:number)=>signal?.(t)
}
