import { type Block, type Estate, letter } from '../district/estate'
import { guard, stairs } from '../station/access'
import { Batch, east, north, plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { paint as p } from './plan'

const x=-69,front=-9.36,rear=-42.64,span=(front-rear)/4
const half=19.8
const h=(u:number)=>8.66+7.61*(1-(u/half)**2)

function door(g:Block,sign:number) {
  const group=sign<0?'Portone ovest':'Portone est'
  const center=x+sign*14.622
  for(let i=0;i<13;i++) {
    const xx=center+(i-6)*.758
    const tone=[p.teal,0x32685f,0x356861,0x3d7066][i%4]
    g.breakable([.744,5.17,.179],[xx,2.597,front+.441],'steel',tone,undefined,group)
    g.breakable([.742,1.71,.133],[xx,6.066,front+.458],'glass',p.pane,undefined,group)
    g.breakable([.748,1.089,.179],[xx,7.514,front+.441],'steel',tone,undefined,group)
  }
  g.damage.section({role:'fixture',strength:2.46,hinge:[center,0,front+.541],axis:[1,0,0],turn:1.291},()=>{
    const a=x+sign*9.642
    g.box([.193,8.06,.308],[a,4.041,front+.525],p.ochre,'iron',true)
    for(let i=0;i<9;i++)g.box([.196,.29,.315],[a,.354+i*.731,front+.525],p.ink)
    g.box([.137,.85,.132],[a,1.28,front+.81],p.steel,'iron')
    for(const y of [.893,1.67])g.box([.15,.095,.244],[a,y,front+.759],p.ink)
  })
}

function arch(g:Block,z:number,frontEnd:boolean) {
  const dz=frontEnd?.12:-.12
  const count=20
  for(let i=0;i<count;i++) {
    const l=-half+2*half*i/count,r=l+2*half/count
    const a:XYZ=[x+l,h(l)-.341,z],b:XYZ=[x+r,h(r)-.341,z]
    const c:XYZ=[x+r,8.34,z],d:XYZ=[x+l,8.34,z]
    const face=[d,c,b,a]
    const rim=[x+l,8.42,z] as XYZ
    if(i>0)g.span(rim,a,.283,.143,p.teal,'iron',true)
    const sheet=frontEnd?face:face.reverse()
    g.damage.section({role:'pane',strength:1.08},()=>{
      const batch=new Batch()
      batch.polygon(sheet,p.pane)
      g.face(sheet,p.pane,'window')
      g.face(sheet.slice().reverse(),p.pane,'window')
      g.surface.mesh(new Float32Array(batch.pos),new Uint32Array(batch.indices))
    })
    for(const rise of [9.91,11.67,13.43,15.191]) {
      if(Math.min(a[1],b[1])<rise)continue
      g.span([x+l,rise,z+dz],[x+r,rise,z+dz],.113,.113,p.cream)
    }
  }
  g.box([40.67,.497,.893],[x,8.31,z+.19],p.teal,'iron',true)
  g.box([40.632,.166,1.16],[x,8.491,z+.19],p.alloy,'iron')
  if(!frontEnd)return
  const print=g.press.plate('Officina 3',948,174,(c,w,h)=>{
    c.fillStyle='#eee3c5'
    c.fillRect(0,0,w,h)
    c.fillStyle='#245749'
    c.fillRect(9,8,757,158)
    letter(c,'OFFICINA',34,31,702,108,'#eae6d2','900 100px Barlow Condensed, sans-serif')
    c.fillStyle='#ab4723'
    c.fillRect(773,8,166,158)
    letter(c,'3',817,28,84,114,'#eee8d8')
  },1.21)
  g.box([16.51,3.126,.336],[x,10.692,z+.387],p.slate,'iron',true)
  g.put(print,[x,10.692,z+.564],16.371,3.014)
  for(const a of [-6.96,0,6.96]) {
    g.box([.151,.168,1.126],[x+a,12.58,z+.68],p.steel,'iron')
    g.box([2.247,.24,.619],[x+a,12.57,z+1.236],p.slate,'iron')
    g.box([2.113,.091,.544],[x+a,12.413,z+1.256],p.cream,'lamp')
  }
}

function bay(g:Block,j:number) {
  const z=rear+span*(j+.5)
  const a=z-span/2,b=z+span/2
  g.damage.section({role:'shed',strength:6.42,hinge:[x,8,z],axis:[.3,0,j%2?1:-1],turn:.169,
    slide:[j%2?1.933:-1.391,-7.3,.831],seconds:1.73},()=>{
    const count=20
    const pt=(i:number,v:number,offset=0):XYZ=>{
      const u=-half+2*half*i/count
      return [x+u,h(u)+offset,v]
    }
    for(let i=0;i<count;i++) {
      const first=pt(i,a),last=pt(i+1,a)
      const glass=(i===5||i===14)&&j>0&&j<3
      const color=glass?p.pane:i%2?p.ash:p.alloy
      const roof=[first,last,pt(i+1,b),pt(i,b)]
      g.face(roof.slice().reverse(),color,glass?'window':'iron')
      g.face(roof.map(q=>plus(q,[0,-.254,0])),glass?p.pane:p.concrete,glass?'window':'cement',.64)
      const skin=new Batch()
      skin.polygon(roof.slice().reverse(),color)
      g.surface.mesh(new Float32Array(skin.pos),new Uint32Array(skin.indices))
      g.span(first,pt(i,b),.082,.141,p.steel,'iron')
      for(const end of j===3?[a,b]:[a]) {
        const d=pt(i,end,-.174),e=pt(i+1,end,-.174)
        g.span(d,e,.483,.394,p.teal,'iron')
        g.span(pt(i,end,-1.152),pt(i+1,end,-1.152),.26,.224,p.teal,'iron',true)
        g.span(pt(i,end,i%2?-.268:-1.124),pt(i+1,end,i%2?-1.124:-.268),.139,.148,p.steel,'iron')
      }
    }
    if(j===0)arch(g,rear,false)
    if(j===3)arch(g,front,true)
    for(const s of [-1,1]) {
      const xx=x+s*half
      g.box([.52,.72,span],[xx,8.427,z],p.teal,'iron',true)
      for(const q of j===3?[a,b]:[a]){
        g.box([.667,8.29,.681],[xx,4.154,q],p.concrete,'cement',true)
        g.box([1.13,.572,1.105],[xx,.291,q],p.stone,'cement',true)
        g.span([xx,5.48,q],[xx-s*3.59,9.34,q],.331,.479,p.steel,'iron')
        g.pipe([xx+s*.41,.37,q],[xx+s*.41,8.33,q],.119,p.steel,'iron',6)
        g.box([.713,.571,.712],[xx,1.39,q],p.ochre)
      }
      for(const u of [5.14,12.88]){
        const ref=x+s*u
        g.pipe([ref,h(u)-.267,z],[ref,7.46,z],.037,p.steel,'iron',5)
        g.box([.53,.152,3.624],[ref,7.442,z],p.ink)
        g.box([.477,.084,3.52],[ref,7.326,z],p.white,'cold')
        g.glow(ref,z,7.15,7.81)
      }
    }
  })
  for(const s of [-1,1]){
    const xx=x+s*half
    const group=(s<0?'Ovest ':'Est ')+(j+1)
    for(const d of [-1,1]) {
      const zz=z+d*1.912
      for(let i=0;i<3;i++) {
        const material=i===1?'glass':'brick'
        const y=[1.57,4.503,6.992][i]
        const ht=[3.107,2.688,2.248][i]
        g.breakable([.238,ht,3.792],[xx,y,zz],material,i===0?p.plaster:i===1?p.pane:p.cream,undefined,group)
      }
    }
    g.breakable([.25,8.092,.133],[xx,4.062,z],'steel',p.teal,undefined,group)
    for(const y of [3.15,5.853])g.breakable([.266,.193,7.562],[xx+s*.27,y,z],'steel',p.teal,undefined,group)
  }
}

function bench(g:Block) {
  const x=-81.22,z=-39.97
  g.damage.section({role:'fixture',strength:2.3,hinge:[x,0,z+.46],axis:[1,.11,0],turn:1.319},()=>{
    for(const s of [-1,1]) {
      const a=x+s*2.016
      g.box([1.983,.96,.985],[a,.488,z],p.teal,'coat',true)
      for(let j=0;j<4;j++) {
        const y=.18+.219*j
        g.box([1.861,.19,.076],[a,y,z+.503],p.jade)
        g.box([.605,.06,.114],[a,y+.013,z+.585],p.ink,'iron')
      }
      g.box([.188,2.69,.13],[a,1.352,z-.473],p.teal,'iron')
    }
    g.box([6.36,.137,1.31],[x,1.028,z],p.wood,'timber',true)
    g.box([6.258,1.298,.155],[x,1.882,z-.471],p.olive,'iron',true)
    for(let i=0;i<12;i++) {
      const u=x+(i-5.5)*.49
      const length=.342+(i%6)*.084
      g.post(u,z-.305,2.253-length,length,.028,p.alloy,'iron',6)
      const color=i%3?p.red:p.teal
      g.post(u,z-.302,2.203-length,.168,.049,color,'coat',6)
      g.pipe([u,2.268,z-.362],[u,2.268,z-.196],.042,p.slate)
    }
    g.box([6.44,.151,.621],[x,2.654,z-.265],p.red)
    g.box([5.961,.047,.298],[x,2.553,z-.155],p.cream,'lamp')
    g.glow(x,z+1.08,4.21,3.28,true)
    g.box([1.42,.51,.522],[x+1.434,1.369,z+.222],p.red,'coat',true)
    g.box([1.426,.064,.527],[x+1.434,1.422,z+.222],p.brown)
    g.text('VITI AVANZATE',[x+1.434,1.289,z+.502],1.18,.174,p.cream)
  })
}

function office(g:Block) {
  stairs(g,[-55.86,0,-13.21],[-55.86,4.31,-24.76],2.81)
  g.box([9.11,.411,15.27],[-54.91,4.106,-32.367],p.ash,'cement',true)
  for(const a of [-59.18,-51.23]){
    for(const z of [-25.1,-39.62])g.box([.371,3.94,.37],[a,1.977,z],p.teal,'iron',true)
  }
  guard(g,[-59.341,4.31,-24.99],[-59.34,4.31,-39.9],p.ochre)
  guard(g,[-50.59,4.31,-24.99],[-50.59,4.31,-39.9],p.ochre)
  guard(g,[-50.72,4.31,-24.872],[-54.21,4.31,-24.872],p.ochre)
  const group='Ufficio tecnico',z=-32.56
  for(const s of [-1,1]) {
    g.breakable([.236,3.123,6.541],[-54.894+3.46*s,5.902,z-3.07],'wood',p.teal,undefined,group)
    for(let i=-1;i<=1;i++) {
      if(s>0&&i===0)continue
      const xx=-54.894+i*2.216
      g.breakable([2.185,1.093,.16],[xx,4.891,z-3.07+3.061*s],'wood',p.cream,undefined,group)
      g.breakable([2.19,1.927,.138],[xx,6.442,z-3.07+3.061*s],'glass',p.pane,undefined,group)
    }
    g.breakable([3.81,.231,6.734],[-54.89+s*1.932,7.594,z-3.07],'steel',p.jade,undefined,group)
  }
  const clock=g.press.plate('Segnatempo',236,236,(c,w,h)=>{
    c.fillStyle='#ede1c5'
    c.beginPath()
    c.arc(w/2,h/2,115,0,Math.PI*2)
    c.fill()
    c.translate(118,118)
    for(let i=0;i<60;i++) {
      c.rotate(Math.PI/30)
      c.fillStyle='#293932'
      const d=i%5?2.36:6.4
      c.fillRect(-d/2,-110,d,d*2.87)
    }
    c.fillRect(-4.3,-87,8.6,94)
    c.rotate(-Math.PI/6)
    c.fillRect(-5.71,0,11.42,62)
    c.fillStyle='#952e1e'
    c.fillRect(-7,-7,14,14)
  },.48)
  g.damage.section({role:'fixture',strength:2.46,hinge:[-57.17,4.31,-31.54],axis:[1,0,0],turn:1.28,material:'wood'},()=>{
    g.box([.12,3.23,.135],[-57.17,5.919,-31.54],p.teal)
    g.pipe([-57.17,7.311,-31.69],[-57.17,7.311,-31.38],.619,p.ink,'iron',24)
    g.put(clock,[-57.17,7.311,-31.363],1.191,1.191)
    g.box([2.76,.622,.143],[-57.17,5.716,-31.44],p.red)
    g.text('CHIUSO',[-57.17,5.727,-31.352],2.354,.43,p.cream)
  })
  g.box([6.37,.68,.271],[-54.69,3.691,-24.721],p.teal)
  g.text('UFFICIO TECNICO',[-54.69,3.702,-24.56],5.79,.379,p.cream)
}

function service(g:Block) {
  for(const x of [-76.39,-67.16]) {
    const key=x< -70?'Sinistra':'Destra'
    for(const s of [-1,1])for(const d of [-1,1]) {
      const xx=x+s*1.42,z=-24.63+d*2.628
      g.breakable([.266,2.21,.294],[xx,1.109,z],'steel',p.blue,undefined,key)
      g.breakable([.322,.547,.398],[xx,2.51,z],'steel',p.amber,undefined,key)
    }
    for(const s of [-1,1]) {
      g.breakable([.607,.203,5.871],[x+s*1.42,2.907,-24.63],'steel',p.red,undefined,key)
      g.breakable([2.248,.166,.484],[x,2.925,-24.63+s*2.603],'steel',p.amber,undefined,key)
    }
    g.breakable([2.766,.317,4.67],[x,3.201,-24.63],'wood',p.wood,undefined,key)
  }
  for(const x of [-83.81,-63.17]) {
    const group=`Scaffale ${x}`
    for(const s of [-1,1])for(const d of [-1,1])g.breakable([.101,3.54,.102],[x+1.82*s,1.771,-33.32+.72*d],
      'steel',p.teal,undefined,group)
    for(const h of [.147,1.784,3.482]) {
      g.breakable([3.428,.128,1.4],[x,h,-33.32],'steel',p.ochre,undefined,group)
      for(let i=0;i<3;i++)g.breakable([1.037,.963,1.18],[x+(i-1)*1.107,h+.56,-33.32],'wood',
        [p.wheat,p.wood,p.plaster][i],undefined,group)
    }
  }
}

export function hangar(area:Estate) {
  area.plan(x,-26,39.6,33.28,'hangar')
  area.block('Officina 3',x,-26,504,g=>{
    for(let i=0;i<4;i++)bay(g,i)
    door(g,-1)
    door(g,1)
    for(let i=0;i<12;i++) {
      const a=x+(i-5.5)*3.243,group='Fondo officina'
      g.breakable([3.209,3.582,.313],[a,1.805,rear],'brick',i%3?p.plaster:p.ash,undefined,group)
      g.breakable([3.209,2.768,.15],[a,5.026,rear],'glass',p.pane,undefined,group)
      g.breakable([3.209,1.536,.271],[a,7.218,rear],'steel',p.teal,undefined,group)
    }
    bench(g)
    office(g)
    service(g)
    g.box([.255,1.69,16.33],[-48.711,8.216,-26.44],p.red)
    g.text('REVISIONI',[-48.572,8.216,-26.44],13.97,1.163,p.cream,north)
    for(const x of [-76.39,-67.16]){
      for(const s of [-1,1])g.ground('III',x+s*1.43,-20.56,1.36,.95,p.ochre)
      g.put(g.press.type('ATTENZIONE',5.38),[x,.017,-18.95],4.22,.68,p.ochre,east,north)
    }
  },16)
  area.prop('forklift',[-75.46,.76,7.25])
  area.prop('freight',[-75.46,.415,3.12])
  area.prop('pallet',[-79.57,.108,2.48],.147)
  area.prop('crate',[-79.57,.851,2.48],.147)
  area.prop('container',[-85.146,1.37,-19.831],.041,0x596f62)
  area.prop('tire',[-78.7,.52,-12.16],-.52)
  area.prop('tire',[-78.3,.52,-12.86],-.48)
  area.prop('foreman',[-60.94,.952,-6.183],1.03)
  area.prop('drum',[-63.91,.652,-13.62],0,0x916337)
  area.prop('desk',[-55.48,4.716,-36.57],Math.PI)
  area.prop('monitor',[-55.87,5.364,-36.508],Math.PI)
  area.prop('deskFan',[-55.024,5.613,-36.515],2.87)
  area.prop('beacon',[-71.37,.243,3.29])
  area.prop('watercooler',[-66.85,.816,-13.21],-1.25)
  area.prop('chair',[-55.709,4.919,-35.13],-1.11)
  area.prop('stop',[-80.194,1.219,-6.355],.312)
}
