import { type Block, type Estate, letter } from '../district/estate'
import { TAU } from '../scenery/noise'
import { east, north, scale } from '../station/build'
import type { XYZ } from '../world-contract'
import { height, paint as p } from './plan'

const y=height(-87,-314)
const tile=[0xb35831,0xb46940,0x964528,0xbc6c45]
const walls=[0xc9945e,0xeccd8f,0xba7555,0xe5bc89,0xe9d5a5,0xc28360]

function windowPlate(g:Block,kind:number) {
  return g.press.plate(`persiane ${kind}`,248,218,(c,w,h)=>{
    const trim=['#344936','#5c3c2b','#505443'][kind%3]
    c.fillStyle='#322c21aa'
    c.fillRect(6,5,w-6,h-5)
    c.fillStyle='#d5ccaa'
    c.fillRect(0,0,w-4,9)
    c.fillRect(2,h-15,w-9,11)
    c.fillRect(61,9,119,197)
    c.fillStyle='#43372a'
    c.fillRect(66,11,110,192)
    c.fillStyle=kind===2?'#b59d65':'#233033'
    c.fillRect(71,16,100,182)
    c.fillStyle='#2d211b'
    c.fillRect(117,16,6,182)
    for(const a of [75,144])c.fillRect(69,a,102,4)
    for(const x of kind===4?[68,122]:[9,181]) {
      c.fillStyle=trim
      c.fillRect(x,12,53,191)
      for(let j=0;j<20;j++){
        c.fillStyle='#191f18'
        c.fillRect(x+4,18+j*9,45,4)
        c.fillStyle='#f9efd630'
        c.fillRect(x+4,22+j*9,45,2)
      }
    }
  },1.94)
}

function doorPlate(g:Block) {
  return g.press.plate('portone',198,286,(c,w,h)=>{
    c.beginPath()
    c.arc(w/2,104,89,Math.PI,TAU)
    c.lineTo(188,h);c.lineTo(10,h);c.closePath()
    c.fillStyle='#3f2a1e';c.fill()
    c.lineWidth=17;c.strokeStyle='#cbb68b';c.stroke()
    c.lineWidth=3;c.strokeStyle='#795234';c.stroke()
    c.fillStyle='#1f221e';c.fillRect(21,101,156,9);c.fillRect(96,110,5,176)
    for(const x of [30,110]) {
      c.strokeStyle='#845938';c.lineWidth=6
      c.strokeRect(x,121,59,121);c.strokeRect(x,254,59,19)
      c.fillStyle='#b29249';c.fillRect(x===30?77:116,190,9,9)
    }
    for(let i=0;i<9;i++) {
      const t=Math.PI+i*Math.PI/8
      c.fillStyle='#bfab86'
      c.fillRect(w/2+90*Math.cos(t)-6,99+89*Math.sin(t),12,11)
    }
  })
}

function roof(g:Block,x:number,z:number,w:number,d:number,h:number,i:number) {
  const peak=h+1.43+d*.078
  const side=w*.5,edge=d*.5+.339
  for(const s of [-1,1]) {
    const feet:XYZ=[x,h-.06,z+edge*s]
    const crown:XYZ=[x,peak,z]
    g.span(feet,crown,w+.627,.218,tile[i%4],'cement',true)
    const a=x+s*side
    const tri:XYZ[]=[[a,h-.08,z+d*.5],[a,h-.08,z-d*.5],[a,peak,z]]
    g.face(s<0?tri.reverse():tri,walls[i%6],'cement')
    g.pipe([x-side-.25,h-.088,z+s*edge],[x+side+.25,h-.088,z+s*edge],.094,p.walnut,'iron',6)
    for(let j=0;j<11;j++) {
      const xx=x+w*(j/10-.493)
      g.span([xx,h-.094,z+s*(edge-.391)],[xx,h-.189,z+s*edge],.103,.144,p.walnut,'timber')
    }
    const xx=x-side+.267,zz=z+s*(d*.5+.12)
    g.post(xx,zz,y+.043,h-y-.136,.064,0x5e4836,'iron',5)
  }
  g.pipe([x-side-.32,peak+.091,z],[x+side+.32,peak+.091,z],.15,tile[(i+1)%4],'cement',7)
}

function house(g:Block,x:number,z:number,w:number,d:number,h:number,i:number) {
  const levels=Math.round(h/3.64),pitch=h/levels
  const eave=y+h
  g.damage.section({role:'shed',strength:6.78,hinge:[x,y,z],axis:[.163,0,1],turn:i%2?.29:-.237,
    slide:[1.37,-h*.83,.683],seconds:1.829,material:'brick'},()=>{
    g.box([w,h+1.28,d],[x,y+(h-1.28)*.5,z],walls[i%6],'cement',true)
    g.box([w+.12,.83,d+.13],[x,y+.321,z],0x8e7960,'cement')
    g.box([w+.273,.314,d+.328],[x,eave-.144,z],p.plaster,'cement')
    if(levels===4)g.box([w+.128,.136,d+.138],[x,y+pitch*2,z],p.plaster,'cement')
    roof(g,x,z,w,d,eave,i)
    const xx=x+w*(i%2?.316:-.28)
    g.box([.671,2.1,.814],[xx,eave+1.944,z+1.32],p.clay,'cement',true)
    for(const a of [-1,1])g.box([.863,.136,.999],[xx,eave+3.183+a*.222,z+1.32],p.brick,'cement')
    for(const a of [-1,1])g.box([.124,.468,.699],[xx+.249*a,eave+3.137,z+1.32],p.plaster,'cement')
    for(const s of [-1,1]) {
      const front=z+s*(d*.5+.023),right=scale(east,s)
      const n=Math.max(2,Math.floor(w/2.865))
      for(let row=0;row<levels;row++)for(let j=0;j<n;j++) {
        const a=x+w*((j+.5)/n-.5)
        if(row===0&&j===1) {
          g.put(doorPlate(g),[a,y+1.472,front+s*.055],2.113,2.951,p.white,right)
          continue
        }
        const b=y+pitch*(row+.536)
        g.put(windowPlate(g,(i+row+j*2)%5),[a,b,front],2.339,1.936,0xffffff,right)
        if(row===1&&s===1&&j%2) {
          g.box([2.624,.173,.81],[a,b-1.103,front+.278],p.plaster,'cement',true)
          for(let k=0;k<11;k++)g.box([.043,.832,.047],[a+(k-5)*.242,b-.613,front+.586],p.slate)
          g.box([2.492,.071,.089],[a,b-.19,front+.586],p.ink)
          g.box([.73,.218,.268],[a+.541,b-.302,front+.681],p.brick)
          g.box([.811,.196,.269],[a+.541,b-.132,front+.697],p.vine)
        }
      }
      for(let row=1;row<levels;row++)for(const b of [-1,1]){
        const a=x+s*(w*.5+.019)
        g.put(windowPlate(g,(i+row+4)%5),[a,y+pitch*(row+.489),z+d*.211*b],2.34,1.93,0xffffff,scale(north,s))
      }
    }
  })
}

function clock(g:Block) {
  return g.press.plate('orologio',288,288,(c,w,h)=>{
    c.translate(w*.5,h*.5)
    for(const [r,tint] of [[142,'#473f32'],[137,'#ccb589'],[126,'#6d4a2d'],[120,'#eee3c5']] as const){
      c.fillStyle=tint;c.beginPath();c.arc(0,0,r,0,TAU);c.fill()
    }
    for(let i=0;i<60;i++) {
      c.fillStyle='#403629'
      if(i%5===0)c.fillRect(-4,-114,8,24)
      else c.fillRect(-1,-114,2,9)
      c.rotate(TAU/60)
    }
    c.rotate(.832)
    c.fillRect(-4,-102,8,112)
    c.rotate(-2.141)
    c.fillRect(-6,-70,12,87)
    c.fillStyle='#866438'
    c.beginPath();c.arc(0,0,12,0,TAU);c.fill()
  })
}

function campanile(g:Block) {
  const x=-89,z=-325
  const pier=6.91,platform=y+21.622
  g.damage.section({role:'landmark',strength:7.69,hinge:[x,y,z],axis:[1,0,-.153],turn:1.488,
    slide:[-.56,1.57,1.04],seconds:2.387,material:'brick'},()=>{
    g.shell([x,y+10.679,z],pier,21.923,pier,.381,0xbb8356,'cement',-.141,true)
    for(const rise of [1.32,7.36,14.72,21.51]) {
      const w=rise<3?7.53:7.238
      g.box([w,.389,w],[x,y+rise,z],p.plaster,'cement',true)
      g.box([w+.174,.167,w+.174],[x,y+rise+.196,z],0x967152,'cement')
    }
    for(const dx of [-1,1])for(const dz of [-1,1]) {
      const a=x+dx*2.821,b=z+dz*2.821
      g.box([1.051,5.86,1.063],[a,platform+2.78,b],p.clay,'cement',true)
      g.box([1.328,.622,1.334],[a,platform+4.292,b],p.plaster,'cement')
      g.box([1.239,.592,1.292],[a,platform+.37,b],p.plaster,'cement')
      for(let i=0;i<7;i++)g.box([.613,.394,.626],[a+dx*.293,y+2.01+i*3.012,b+dz*.296],0xd3a373,'cement')
    }
    for(const s of [-1,1]) {
      const a=x+s*3.436,b=z+s*3.436
      g.put(clock(g),[x,y+18.28,b],4.558,4.558,0xffffff,scale(east,s))
      g.put(clock(g),[a,y+18.28,z],4.558,4.558,0xffffff,scale(north,s))
      for(const h of [4.71,11.917])for(const d of [-1,1]){
        g.box([.413,1.75,.187],[x+d*.842,y+h,b],p.ink,'timber')
        g.box([.18,1.75,.417],[a,y+h,z+d*.842],p.ink,'timber')
      }
      for(const t of [-1,1]) {
        g.span([a-s*.647,platform+4.17,z+2.76*t],[a-s*.647,platform+5.73,z+1.051*t],.976,.86,p.plaster,'cement')
        g.span([x+2.76*t,platform+4.17,b-s*.647],[x+1.051*t,platform+5.73,b-s*.647],.976,.86,p.plaster,'cement')
      }
    }
    const cap=platform+6.068
    g.box([7.21,1.02,7.21],[x,cap-.311,z],p.plaster,'cement',true)
    g.box([7.922,.422,7.922],[x,cap+.327,z],p.cream,'cement',true)
    g.box([7.647,.206,7.645],[x,cap+.571,z],p.brick,'cement')
    const apex:XYZ=[x,cap+7.13,z]
    const rim:XYZ[]=[]
    for(const [dx,dz] of [[-1,1],[1,1],[1,-1],[-1,-1]])rim.push([x+3.854*dx,cap+.627,z+3.854*dz])
    const peaks=[...rim,apex]
    g.surface.mesh(new Float32Array(peaks.flat()),new Uint32Array([0,1,4,1,2,4,2,3,4,3,0,4]))
    for(let i=0;i<4;i++) {
      g.face([rim[i],rim[(i+1)%4],apex],tile[(i+2)%4],'cement')
      g.pipe(rim[i],apex,.112,p.clay,'cement',7)
    }
    g.post(x,z,cap+6.91,2.114,.061,p.slate)
    g.post(x,z,cap+7.46,.542,.296,p.ochre)
    g.span([x-2.86,cap-1.127,z],[x+2.86,cap-1.127,z],.48,.65,p.walnut,'timber')
    g.post(x,z,platform+1.624,2.14,.28,0x432d19,'iron')
    g.pipe([x,platform+1.62,z],[x,platform+3.871,z],1.26,0x6e5135,'iron',14,.672)
    g.post(x,z,platform+1.477,.178,1.45,0x927341,'iron',14,true)
    g.post(x,z,platform+1.092,.41,.298,p.ink)
    g.put(doorPlate(g),[x,y+1.651,z+3.491],2.28,3.291)
  })
}

function piazza(g:Block) {
  const x=-96,z=-312
  g.damage.section({role:'fixture',strength:3.34,hinge:[x,y,z],turn:.462,material:'concrete'},()=>{
    g.post(x,z,y,.163,3.11,p.stone,'cement',12,true)
    g.post(x,z,y+.162,.603,2.637,p.concrete,'cement',12,true)
    g.post(x,z,y+.763,.076,2.452,0x496966,'coat',12)
    for(let j=0;j<12;j++) {
      const edge=(i:number):XYZ=>[x+Math.cos(i*TAU/12)*2.534,y+.841,z+Math.sin(i*TAU/12)*2.534]
      g.span(edge(j),edge(j+1),.333,.263,p.plaster,'cement')
    }
    g.pipe([x,y+.758,z],[x,y+2.023,z],.619,p.stone,'cement',8,.347)
    g.pipe([x,y+1.86,z],[x,y+2.31,z],.367,p.plaster,'cement',12,1.341)
    g.pipe([x,y+2.216,z],[x,y+3.178,z],.232,p.stone,'cement',12,.116)
    g.post(x,z,y+3.126,.396,.256,p.ochre,'iron',10)
    g.post(x,z,y+.89,1.345,.451,p.stone,'cement',8,true)
  })
  const title=g.press.plate('poggio',781,166,(c,w,h)=>{
    c.fillStyle='#f9efcb'
    c.fillRect(0,0,w,h)
    c.lineWidth=7;c.strokeStyle='#493b2c';c.strokeRect(8,8,w-16,h-16)
    letter(c,'POGGIO PIEGATO',30,37,w-60,94,'#352e24')
  })
  for(const s of [-1,1]){
    const a=-46.85,b=-320+s*6.013
    g.damage.section({role:'fixture',strength:1.244,hinge:[a,y,b],turn:-1.492},()=>{
      for(const k of [-1,1])g.post(a,b+k*1.54,y-.49,3.124,.075,p.slate,'iron',8,true)
      g.box([.129,1.064,4.697],[a,y+2.186,b],p.steel,'iron',true)
      g.put(title,[a+.071,y+2.18,b],4.627,.977,p.white,north)
    })
  }
}

// The hill road ends in a real piazza. Each row house settles independently,
// while the hollow belfry can topple across the square in a single piece.
export function borgo(area:Estate) {
  const lots=[
    [-106.3,-302.39,10.43,8.36,10.69],[-96.27,-301.8,9.59,8.8,7.11],
    [-78.41,-301.57,8.93,8.1,10.16],[-68.91,-302.8,10.11,8.24,13.13],
    [-58.92,-306.47,9.783,7.393,8.61],[-116.89,-306.64,10.69,7.12,12.41],
    [-124.51,-314.99,7.431,9.272,7.23],[-114.59,-321.29,11.498,9.123,7.616],
    [-104.16,-326.286,9.38,7.856,12.764],[-96.554,-326.526,5.82,7.716,9.47],
    [-78.08,-325.702,12.01,10.91,13.27],[-67.28,-327.461,9.422,7.483,8.78],
    [-57.81,-326.891,9.336,6.11,7.16],
  ]
  area.block('Poggio Piegato',-87,-314,493,g=>{
    for(const [i,[x,z,w,d,h]] of lots.entries()){
      area.plan(x,z,w,d,'tile')
      house(g,x,z,w,d,h,i)
    }
    campanile(g)
    piazza(g)
    for(let i=0;i<13;i++) {
      const a=-117+i*5.01,b=-295.8+1.81*Math.cos((i-6)*.362)
      const ground=height(a,b)
      g.damage.section({role:'rail',strength:1.63,hinge:[a,ground,b],axis:[1,0,0],turn:1.394,material:'brick'},()=>{
        g.box([4.982,1.529,.562],[a,ground+.128,b],0x91674a,'cement',true)
        g.box([5,.158,.639],[a,ground+.952,b],p.plaster,'cement')
      })
    }
  },16)
  area.plan(-89,-325,7.7,7.7,'tower')
  area.plan(-96,-312,5.44,5.44,'tower')
  area.prop('auditor',[-87.86,y+.942,-316.362],-2.361)
  area.prop('chair',[-99.37,y+.516,-314.06],-.754)
}
