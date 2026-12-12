import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three'
import { noise } from '../scenery/noise'
import { Batch, east, north, plus, scale } from '../station/build'
import { randomSequence } from '../station/finish'
import type { XYZ } from '../world-contract'
import { type Block, type Estate, paint as p, turn } from './estate'
import { bay, type Prefab } from './panels'
import type { Climate } from './weather'

function stack(g:Block,climate:Climate,x:number,z:number,h:number) {
  g.damage.section({role:'landmark',strength:7.15,hinge:[x,.65,z],axis:[0,0,x<40?-1:1],turn:1.55,
    slide:[0,1.42,.42],seconds:2.16,material:'brick'},()=>{
    const r=(t:number)=>3.69-1.74*t
    for(let i=0;i<10;i++) {
      const t=i*.1,u=(i+1)*.1
      const color=i<5?0x9a6d54:i%2>0?0xa64c38:p.limestone
      g.pipe([x,h*t,z],[x,h*u,z],r(t),color,'cement',18,r(u),false)
      g.post(x,z,h*t,.18,r(t)+.073,p.frame,'iron',18)
    }
    for(let j=0;j<3;j++) {
      const a=j/3
      g.surface.cylinder(r(a+.17),h/3,[x,h*(a+1/6),z])
    }
    g.post(x,z,h-.82,.92,2.088,p.frame,'iron',18)
    g.post(x,z,h+.1,.42,.316,0xffffff,'red',8)
    const group=g.damage.current.group
    if(!group)return
    const points=[]
    for(let i=0;i<34;i++)points.push(x,h+.37,z)
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(points,3))
    geometry.setAttribute('seed',new Float32BufferAttribute(Array.from({length:34},(_,i)=>i/34),1))
    const material=new ShaderMaterial({
      depthWrite:false,transparent:true,uniforms:{...climate,emitting:{value:1}},
      vertexShader:`
        uniform float time;
        attribute float seed;
        varying float rise;
        void main() {
          float t=fract(seed+time*.027);
          vec3 pos=position+vec3(t*(43.+t*48.),sqrt(t)*25.,cos(t*6.)*7.*t);
          rise=t;
          vec4 view=modelViewMatrix*vec4(pos,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp((7.+t*45.)*600./max(4.,-view.z),1.,470.);
        }`,
      fragmentShader:`
        varying float rise;
        uniform sampler2D weatherMap;
        uniform float night,time,emitting;
        void main() {
          vec2 uv=gl_PointCoord;
          float d=length(uv-.5);
          float mass=texture2D(weatherMap,uv*.58+rise*.14+time*.004).r;
          float a=(1.-smoothstep(.15,.43,d))*smoothstep(.21,.57,mass);
          vec3 tint=mix(vec3(.413,.421,.421),vec3(.118,.136,.152),night);
          gl_FragColor=vec4(tint,a*emitting*.24*(1.-rise)*(1.-rise));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const plume=new Points(geometry,material)
    plume.frustumCulled=false
    group.add(plume)
    const section=g.damage.current
    plume.onBeforeRender=()=>{material.uniforms.emitting.value=section.failed?0:1}
    g.root.add(group)
  })
}

function cooling(g:Block,x:number,z:number) {
  const rad=(t:number)=>14.15+11.23*(t-.754)**2
  const pnt=(t:number,a:number):XYZ=>[x+rad(t)*Math.cos(a),4.6+t*39,z+rad(t)*Math.sin(a)]
  g.damage.section({role:'landmark',strength:9.19,hinge:[x,.21,z],axis:[0,0,1],
    turn:.126,slide:[.65,-22.1,.94],material:'concrete',seconds:1.54},()=>{
    const mesh=new Batch()
    for(let i=0;i<32;i++) {
      const a=i/32*turn,b=(i+1)/32*turn
      for(let j=0;j<8;j++) {
        const lo=j/8,hi=(j+1)/8
        const face=[pnt(lo,b),pnt(lo,a),pnt(hi,a),pnt(hi,b)]
        g.face(face,j===7?0xae9584:p.plaster,'cement',i%3===0?.89:1)
        mesh.polygon(face,p.plaster)
      }
      const foot=(t:number):XYZ=>[x+(rad(0)+1.15)*Math.cos(t),0,z+(rad(0)+1.15)*Math.sin(t)]
      for(const s of [-1,1])g.span(foot(a+.15*s),pnt(0,a),.47,.531,p.granite,'cement',true)
      for(const t of [0,.996])g.span(pnt(t,a),pnt(t,b),.686,.701,p.slab,'cement')
    }
    g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
  })
}

function berm(g:Block) {
  const mesh=new Batch(),n=86,m=15
  const rgb=[0x8c854c,0x67693e,0x767343,0x717043,0x808150]
  for(const a of [east,north,scale(east,-1),scale(north,-1)]) {
    const normal:XYZ=[-a[2],0,a[0]]
    const pos=(i:number,j:number):XYZ=>{
      const t=j/m,edge=306+t*144
      const pt=plus(scale(a,edge*(i/n*2-1)),scale(normal,edge))
      const q=noise((pt[0]+4)/59,pt[2]/54)
      const w=noise(pt[0]/12,pt[2]/12)
      pt[1]=t**.83*(23.5+q*17+w*3.1)+Math.sin(t*Math.PI)*(5.82+q*4.64)-.062
      return pt
    }
    for(let j=0;j<m;j++)for(let i=0;i<n;i++) {
      const p1=pos(i,j),p2=pos(i+1,j),p3=pos(i+1,j+1),p4=pos(i,j+1)
      mesh.polygon([p1,p4,p3,p2],rgb[Math.floor(g.rand()*rgb.length)])
    }
  }
  g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
  const draw=mesh.mesh(g.materials.cement,g.root,'Rail cuttings',false)
  draw.receiveShadow=true
  g.damage.bind(draw,[{part:g.damage.current,from:0,end:mesh.pos.length}])
}

export function skyline(city:Estate,facades:Prefab,climate:Climate) {
  const rng=randomSequence(90823)
  // Two-dimensional dimensions are in prefab structural bays. Main streets
  // cross in the gaps, with unbuilt ground reserved for the playing fields.
  const buildings=[
    [-99,-37,14,4,7],[-118,-87,8,4,11],[-124,-122,10,5,8],
    [-83,85,11,4,5],[-128,83,10,5,8],[-59,68,6,9,10],[-43,124,5,8,6],
    [24,-40,9,4,6],[42,-96,4,9,12],[26,-127,6,5,7],
    [-22,-114,5,11,4],[114,-26,4,12,8],[130,12,6,8,9],
    [94,56,11,4,10],[68,121,5,10,8],[111,128,12,4,8],[37,94,5,10,9],
    [128,-106,5,13,9],[91,-123,10,5,11],[91,-81,14,5,6],
    [27,-175,7,4,5],[64,-180,5,8,7],[-137,-185,7,9,5],[-114,-207,5,9,10],
    [93,-214,12,6,7],[135,-228,6,8,11],[-34,-235,12,6,5],
  ]
  for(const s of [-1,1]) {
    for(let i=0;i<11;i++) {
      const u=[-283,-224,-190,-123,-78,-34,48,107,185,225,282][i]
      const levels=5+Math.floor(rng()*8)
      const width=7+Math.floor(rng()*(Math.abs(u)<191?3:2))
      const room=Math.abs(u)>248?4:6
      const z=289+rng()*12
      buildings.push([u,s*z,width,room,levels])
      if(Math.abs(u)<253)buildings.push([s*(291+rng()*8),[-283,-226,-189,-113,-84,-25,15,104,188,222,282][i],room,width,levels-1])
    }
    for(const z of [-227,-189,-113,-82,-31,10,68,121,181,223]) {
      buildings.push([s*(192+rng()*9),z,8,5,Math.round(4+rng()*8)])
      buildings.push([s*(233+rng()*5),z,6,5,Math.round(5+rng()*7)])
    }
  }
  for(const x of [-134,-92,-42,33,83,122]) {
    buildings.push([x,184,8,4,Math.round(7+rng()*5)],[x,222,6,9,Math.round(5+rng()*5)])
  }
  const lots=new Map<number,number[][]>()
  for(const [x,z,nx,nz,h] of buildings) {
    city.plan(x,z,nx*bay,nz*bay)
    const index=Math.floor(x/160)+4*Math.floor(z/160)
    let rows=lots.get(index)
    if(!rows) {
      rows=[]
      lots.set(index,rows)
    }
    rows.push([x,z,nx,nz,h,Math.floor(rng()*6)])
  }
  city.block('Outer estate',0,0,940,g=>{
    for(const rows of lots.values())facades.row(g,rows)
    berm(g)
  },28)
  city.block('Heating plant',0,-209,920,g=>{
    for(const [x,z,h] of [[-8.6,-194.6,64],[20.6,-208,76.4],[36,-220.6,58.4]])stack(g,climate,x,z,h)
    cooling(g,-55,-204)
    for(const [x,z,w,d,h] of [[26.75,-230,39,13,14],[-80,-191,12,33,7],[-79,-223,12,18,8]]) {
      city.plan(x,z,w,d)
      g.box([w,h,d],[x,h/2,z],p.granite,'cement',true)
      g.box([w+.47,.52,d+.46],[x,h+.04,z],p.oxide,'coat')
      for(let i=0;i<6;i++)g.box([w*.112,2.405,.093],[x+(i-2.5)*w/6,h-2.46,z+d/2],p.blue,'window')
    }
  })
}
