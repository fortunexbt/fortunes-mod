import { guard } from '../station/access'
import { Batch, mix, plus, scale, v, xyz } from '../station/build'
import type { XYZ } from '../world-contract'
import { type Block, type Estate, paint as p } from './estate'
import { plaque } from './paper'

function elevated(g:Block,landing:boolean) {
  const count=26
  const mesh=new Batch()
  const run=landing?43:19,h=landing?3.77:4.19,start=landing?-130:-45
  const edge=6.822
  const path=(x:number,t:number):XYZ=>[x,h*(1.5*t*t-.5*t**3),start+run*t*(landing?1:-1)]
  for(let i=0;i<count;i++) {
    const t=i/count,f=(i+1)/count
    const slab=(lo:number,hi:number,y:number,tint:number,visible=true)=>{
      const points=[path(lo,t),path(hi,t),path(hi,f),path(lo,f)].map(q=>plus(q,[0,y,0]))
      if(landing!==(y<0))points.reverse()
      if(visible)g.face(points,tint,y===0?'cement':'coat')
      return points
    }
    const a=slab(-edge,edge,0,p.slab)
    const b=slab(-edge,edge,-.447,p.granite)
    mesh.polygon(a,p.slab)
    mesh.polygon(b,p.granite)
    for(const s of [-1,1]) {
      const c=path(s*edge,t),d=path(s*edge,f)
      const side=[plus(c,[0,-.446,0]),plus(d,[0,-.446,0]),d,c]
      if(landing===(s>0))side.reverse()
      g.face(side,p.granite,'cement')
      mesh.polygon(side,p.slab)
      const u=s*6.14
      slab(u-.086,u+.086,.009,p.cream)
      const pt=(t:number)=>plus(path(s*6.59,t),[0,.122,0])
      g.span(pt(t),pt(f),.47,.24,(i%4<2)?p.limestone:p.granite,'cement')
    }
    if(i%4<2)slab(-.066,.066,.013,p.limestone)
  }
  const cap=landing?1:-1
  const l=path(-edge*cap,1),r=path(edge*cap,1)
  const face=[l,r,plus(r,[0,-.45,0]),plus(l,[0,-.45,0])]
  g.face(face,p.slab)
  mesh.polygon(face,p.slab)
  g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
  for(let i=0;i<(landing?6:3);i++) {
    const t=1-(i+.1)/(landing?7:4)
    const [,height,z]=path(0,t)
    if(height<.81)continue
    for(const s of [-1,1]) {
      g.box([.757,height-.442,.829],[s*3.96,(height-.442)*.5,z],p.slab,'cement',true)
      g.box([.836,.251,.887],[s*3.96,.28,z],p.granite)
    }
    g.box([9.99,.321,.886],[0,height-.566,z],p.plaster,'cement',true)
  }
  for(const s of [-1,1]) {
    const group=landing?'Viaduct north edge':'Viaduct south edge'
    const n=landing?9:5
    for(let i=0;i<n;i++) {
      const a=path(s*6.553,(i+.06)/n),b=path(s*6.553,(i+.97)/n)
      const theta=-Math.atan((b[1]-a[1])/(b[2]-a[2]))
      const length=v(a).distanceTo(v(b))
      g.breakable([.162,.891,.194],plus(a,[0,.658,0]),'steel',p.frame,undefined,group)
      g.breakable([.153,.304,length],plus(mix(a,b,.5),[0,1.005,0]),'steel',p.slab,[theta,0,0],group)
    }
    const u=path(6.301*s,.991)
    g.box([.19,1.29,.17],plus(u,[0,.646,0]),p.limestone,'iron',true)
    g.box([.291,.19,.26],plus(u,[0,1.26,0]),0xffffff,'red')
  }
}

function ramp(g:Block,a:XYZ,b:XYZ,width:number,color:number) {
  const direction=xyz(v(b).sub(v(a)).normalize())
  const n:XYZ=[0,Math.abs(direction[2]),-direction[1]*Math.sign(direction[2])]
  const d=scale(n,-.173)
  g.span(plus(a,d),plus(b,d),width,.345,color,'cement',true)
  for(const s of [-1,1]) {
    const side:XYZ=[s*(width*.5-.231),.009,0]
    g.span(plus(a,side),plus(b,side),.133,.008,p.ochre)
  }
}

const floor=-2.736
function portal(g:Block,end:number,s:number) {
  // Entrance axes stay clear, with a second route onto the roof on both sides.
  const behind=end+22*s
  ramp(g,[0,0,end],[0,floor,behind],12.94,p.slab)
  for(const q of [-1,1]) {
    const x=15.234*q
    g.box([17.57,.29,22],[x,-.145,end+s*11],p.plaster,'cement',true)
    g.box([.418,3.54,22],[q*6.678,-1.092,end+s*11],p.slab,'cement',true)
    g.box([.459,.216,21.98],[q*6.678,.603,end+s*11],p.limestone)
    for(let i=0;i<5;i++) {
      const z=end+(i+.5)*4.4*s
      g.box([.067,.215,2.1],[q*6.437,.611,z],p.granite)
    }
    ramp(g,[x,0,end+3.16*s],[x,1.511,behind],10.07,p.slab)
    g.box([17.43,1.451,.431],[x,.722,behind+.179*s],p.slab,'cement',true)
    g.box([.47,1.33,.415],[q*6.727,.666,end+.25*s],p.granite,'iron',true)
    g.box([.375,.207,.28],[q*6.727,1.26,end-.003*s],p.cream,'lamp')
  }
  const axis:XYZ=[-s,0,0]
  g.box([13.58,.837,.48],[0,1.107,behind-.049*s],p.green,'coat',true)
  g.text('П А Р К И Н Г',[0,1.127,behind-.318*s],5.49,.491,p.bone,axis)
  for(const q of [-1,1]) {
    g.box([1.13,.731,.17],[q*5.86,1.116,behind-.304*s],p.blue)
    g.text('P',[q*5.86,1.123,behind-.411*s],.441,.531,p.bone,axis)
  }
}

function carPark(city:Estate,g:Block) {
  portal(g,48,1)
  portal(g,144,-1)
  g.box([48,.36,52.13],[0,floor-.18,96],p.granite,'cement',true)
  for(const s of [-1,1]) {
    g.box([.47,3.948,52],[s*23.788,-.796,96],p.slab,'cement',true)
    g.box([.556,.682,52],[s*23.77,-1.621,96],p.green)
    for(const q of [-1,1])g.box([17.52,3.23,.422],[s*15.22,-1.202,96+25.79*q],p.plaster,'cement',true)
    g.box([17.534,.456,52],[s*15.237,1.283,96],p.plaster,'cement',true)
  }
  for(const [a,b] of [[70,80.8],[84.3,94.25],[97.75,107.7],[111.2,122]]) {
    g.box([12.948,.453,b-a],[0,1.283,(a+b)*.5],p.slab,'cement',true)
  }
  const dark=0x323532
  for(let k=0;k<3;k++) {
    const zz=82.55+k*13.45
    const key=`Skylight ${k}`
    for(let i=0;i<7;i++) {
      const x=-5.547+i*1.849
      g.breakable([1.811,.12,3.37],[x,1.454,zz],'glass',0x6a8f92,undefined,key)
      g.breakable([.091,.163,3.39],[x+.925,1.347,zz],'steel',dark,undefined,key)
    }
  }
  for(const row of [-1,1])for(let i=0;i<5;i++) {
    const x=row*6.31,z=75.96+i*10.023
    for(const xx of [x,row*17.229]) {
      g.box([.731,3.806,.754],[xx,-.835,z],p.plaster,'cement',true)
      g.box([.78,1.52,.796],[xx,-1.98,z],p.green)
      g.box([.804,.195,.825],[xx,-1.152,z],p.ochre)
      for(const s of [-1,1])g.text(`${row<0?'A':'B'}${i+1}`,[xx,-.699,z+.39*s],.633,.391,p.frame,[s,0,0])
    }
    g.box([22.86,.258,.476],[row*12.01,.961,z],p.granite,'cement',true)
    for(const d of [4.25,12.76,20.64]) {
      const xx=d*row
      if(i!==3||d<8)g.glow(xx,z,6.4,6.81)
      g.box([3.68,.112,.41],[xx,.764,z],dark)
      g.box([3.51,.059,.237],[xx,.697,z],p.cream,i===3&&d>8?'coat':'cold')
      g.box([.068,.022,6.011],[xx,floor+.008,z],p.limestone)
    }
    g.box([2.641,.136,.308],[row*2.613,floor+.083,z],p.granite,'cement')
  }
  for(const s of [-1,1]) {
    for(let i=0;i<14;i++) {
      const z=73.41+i*3.39
      g.box([6.026,.012,.098],[s*19.494,1.516,z],p.limestone)
    }
    guard(g,[s*23.48,1.51,70.22],[s*23.48,1.51,121.8],p.green)
    for(let j=0;j<2;j++) {
      const xx=s*(8.18+j*.24)
      g.pipe([xx,.658,70.07],[xx,.658,121.88],.083,j?p.oxide:p.granite,'iron',8)
    }
  }
  for(const [xx,zz] of [[-13,74.9],[14.79,102.23],[-15.72,110.59]])city.prop('bin',[xx,floor+.763,zz],.09,0x405e56)
  city.prop('cart',[-2.65,floor+.565,100.63],.37)
  city.prop('chair',[16.04,floor+.59,94.41],1.22)
  city.prop('toilet',[-19.06,floor+.452,118.03],0)
  plaque(g,'ВЫЕЗД',[8.89,-1.01,70.447],2.65,.877,'#225844')
}

export function roads(city:Estate) {
  city.plan(0,96,48,52,'yard')
  city.plan(0,-54.5,13.64,19,'yard')
  city.plan(0,-108.5,13.64,43,'yard')
  city.block('North viaduct',0,-87,690,g=>{
    elevated(g,false)
    elevated(g,true)
    g.ground('40',0,-38.99,2.04,3.43,p.limestone)
  })
  city.block('Parking 03',0,96,640,g=>carPark(city,g))
}
