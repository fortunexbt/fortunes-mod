import { MeshStandardMaterial } from 'three'
import { guard, stairs } from '../station/access'
import { Batch, east, scale } from '../station/build'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import type { XYZ } from '../world-contract'
import { type Block, type Estate, letter, paint as p } from './estate'
import { mural, plaque } from './paper'

function glaze() {
  const c=paintContext(512),rand=randomSequence(3683)
  c.fillStyle='#645e50'
  c.fillRect(0,0,512,512)
  for(let i=0;i<16;i++)for(let j=0;j<16;j++) {
    const x=i*32,y=j*32,t=Math.round(200+rand()*43)
    c.fillStyle=rand()<.036?'#868578':`rgb(${t-13},${t},${t+1})`
    c.fillRect(x+.68,y+.68,30.93,30.93)
    c.fillStyle='#fff7e477'
    c.fillRect(x+1,y+1,30,1.44)
    c.fillStyle='#352b202b'
    c.fillRect(x+1,y+29.42,30,1.91)
    for(let k=0;k<12;k++) {
      c.fillStyle='#3c352424'
      c.fillRect(x+rand()*30,y+rand()*30,1+rand()*2.2,1.4)
    }
  }
  const tile=textureOf(c)
  return new MeshStandardMaterial({map:tile,bumpMap:tile,bumpScale:.011,roughness:.472,vertexColors:true})
}

function basin(g:Block) {
  const mesh=new Batch(),walls=new Batch(g.damage)
  const section=(points:XYZ[],tint:number,solid=true)=>{
    walls.polygon(points,tint,1,undefined,2.42)
    if(solid) mesh.polygon(points,tint)
  }
  const h=(z:number)=>-2.658*Math.sin(Math.min(1,Math.min(-z,z+48)/6.7)*Math.PI/2)
  const pos=(x:number,z:number,rise=0):XYZ=>[x,h(z)+rise,z]
  const profile=[0]
  for(let k=1;k<=12;k++)profile.push(-6.7*k/12)
  for(let k=1;k<=12;k++)profile.push(-6.7-34.6*k/12)
  for(let k=1;k<=12;k++)profile.push(-41.3-6.7*k/12)
  for(let j=0;j<profile.length-1;j++) {
    const a=profile[j],b=profile[j+1]
    section([pos(72,a),pos(96,a),pos(96,b),pos(72,b)],0x96b4ac)
    for(const s of [-1,1]) {
      const x=84+12*s
      const points:XYZ[]=[pos(x,a),pos(x,b),[x,0,b],[x,0,a]]
      if(s>0)points.reverse()
      section(points,0xb4c4b8)
    }
    for(let i=0;i<7;i++) {
      const x=74.1+i*3.3
      section([pos(x-.147,a,.014),pos(x+.147,a,.014),pos(x+.147,b,.014),pos(x-.147,b,.014)],0x2d5156,false)
    }
  }
  for(const z of [-8.751,-39.29])for(let i=0;i<7;i++) {
    const x=74.1+i*3.3
    g.box([1.51,.02,.294],[x,-2.647,z],p.blue)
  }
  g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
  walls.mesh(glaze(),g.root,'Tiled basin',false).receiveShadow=true
  for(const s of [-1,1]) {
    const x=84+s*12.165
    g.box([.35,.181,48],[x,.067,-24],p.limestone,'cement',true)
    for(let i=0;i<6;i++) {
      const z=-3.969-i*8
      g.box([.407,.031,7.867],[x,.168,z],i%2?p.green:p.blue)
    }
  }
  for(let i=0;i<7;i++) {
    const x=74.1+i*3.3
    if(i===4)continue
    g.damage.section({role:'fixture',strength:1.04,hinge:[x,.048,.314],axis:[1,0,0],turn:-1.641},()=>{
      g.box([.57,.601,.539],[x,.301,.576],p.limestone,'cement',true)
      g.box([.762,.143,.851],[x,.643,.583],p.turquoise,'coat',true)
      g.text(String(i+1),[x,.321,.865],.256,.295,p.blue)
    })
  }
}

function diving(g:Block) {
  stairs(g,[68.93,0,-27.78],[68.93,4.24,-37.82],2.055)
  g.damage.section({role:'landmark',strength:4.29,hinge:[72,.104,-40],axis:[0,0,1],turn:-.283,slide:[1.48,-3.17,.423],seconds:1.25,material:'concrete'},()=>{
    for(const x of [68.32,71.25])for(const z of [-38.55,-41.41])g.box([.51,4.18,.54],[x,2.091,z],p.plaster,'cement',true)
    g.box([9.16,.33,4.136],[72.108,4.063,-39.786],p.slab,'cement',true)
    g.box([1.986,.171,5.732],[75.352,4.268,-35.92],p.green,'coat',true)
    guard(g,[67.7,4.233,-41.64],[76.5,4.233,-41.64],p.green)
    guard(g,[67.7,4.233,-41.65],[67.7,4.233,-37.814],p.green)
    guard(g,[76.481,4.233,-41.65],[76.481,4.233,-37.814],p.green)
    guard(g,[70.123,4.233,-37.814],[74.119,4.233,-37.814],p.green)
    g.text('4 М',[72.17,4.037,-37.68],.835,.172,p.bone)
  })
}

function enclosure(g:Block) {
  const trim=0x465f5c
  g.box([38.32,6.617,.59],[84.3,3.301,-51.14],p.plaster,'cement',true)
  g.box([37.99,1.422,.15],[84.3,.715,-50.82],trim)
  g.box([38.67,.337,.941],[84.3,6.683,-51.14],p.granite,'iron')
  mural(g,[84,3.563,-50.761],10.62,5.01)
  g.text('1982',[95,3.885,-50.81],4.387,2.775,p.blue)
  for(let i=0;i<5;i++) {
    const h=(i+1)*.517
    g.box([1.136,h,34.19],[97.676+i*1.133,h*.5,-22.05],p.plaster,'cement',true)
    for(let j=0;j<14;j++) {
      if((j+i*5)%11===2)continue
      g.box([.457,.113,2.071],[97.462+i*1.133,h+.041,-37.59+j*2.381],i%2?p.green:p.blue)
    }
  }
  for(const x of [65.3,103.07]) {
    g.box([.538,1.677,58.03],[x,.827,-21.95],p.slab,'cement',true)
    for(let i=0;i<8;i++) {
      const zz=5.39-7.921*i
      g.box([.691,6.241,.691],[x,3.118,zz],p.plaster,'cement',true)
      g.box([.756,.527,.749],[x,5.897,zz],trim)
      if(i<7) {
        const name=x<70?'Pool west windows':'Pool east windows'
        g.breakable([.232,3.912,.173],[x,3.631,zz-3.962],'steel',trim,undefined,name)
        for(const s of [-1,1]) {
          if((i%3===0&&s>0)||(i===4&&s<0))continue
          g.breakable([.134,3.893,3.491],[x,3.631,zz-3.962+1.844*s],'glass',0x789692,undefined,name)
        }
        g.breakable([.332,.229,7.313],[x,5.712,zz-3.962],'steel',trim,undefined,name)
      }
    }
  }
  for(let i=0;i<4;i++) {
    const z=5.38-i*15.842
    g.damage.section({role:'shed',strength:2.31,hinge:[84,6.294,z],axis:[1,0,0],turn:.642,slide:[.116,-6.58,-.34],seconds:1.14},()=>{
      for(const s of [-1,1]) {
        const edge:XYZ=[84.175+s*18.978,6.203,z],peak:XYZ=[84.175,8.885,z]
        g.span(edge,peak,.327,.368,p.green,'iron',true)
        g.span(edge,[84.175,6.195,z],.234,.216,trim,'iron',true)
        for(let j=0;j<10;j++) {
          const pt=(n:number,h:number):XYZ=>[84.175+s*18.978*(1-n*.1),6.204+n*.266*h,z]
          g.span(pt(j,j%2),pt(j+1,1-j%2),.119,.118,p.frame,'iron')
          g.span(pt(j+1,0),pt(j+1,1),.072,.072,p.slab,'iron')
        }
        g.glow(84.175+s*9.39,z,10.36,9.69)
        g.box([4.75,.194,.41],[84.175+s*9.39,5.929,z],p.granite)
        g.box([4.41,.066,.34],[84.175+s*9.39,5.811,z],p.bone,'cold')
      }
    })
  }
  for(const [a,b] of [[65.12,82.943],[90.832,103.36]]) {
    g.box([b-a,4.881,1.42],[(a+b)/2,2.44,6.271],p.slab,'cement',true)
    g.box([b-a+.031,1.2,1.472],[(a+b)/2,.6,6.271],p.turquoise)
  }
  g.box([38.231,1.744,1.42],[84.237,5.324,6.273],p.turquoise,'coat',true)
  g.box([38.613,.269,2.13],[84.237,6.271,6.472],p.limestone,'cement')
  g.text('Б А С С Е Й Н',[85.527,5.397,7.021],15.173,1.171,p.bone)
  plaque(g,'ЗАКРЫТО',[80.619,2.071,7.02],2.621,.82,'#743833')
  const board=g.press.plate('Lanes',514,211,(c,w,h)=>{
    c.fillStyle='#2e3b39'
    c.fillRect(0,0,w,h)
    letter(c,'ДОРОЖКА',19,12,126,22,'#f1e8ce')
    letter(c,'ВРЕМЯ',330,12,105,22,'#f1e8ce')
    for(let i=0;i<4;i++) {
      letter(c,`0${i+1}`,33,48+i*39,42,26,'#dcd5c3')
      letter(c,i===2?'01   36   72':'– –   – –   – –',281,48+i*39,188,23,'#d3a454','100px monospace')
    }
  })
  g.put(board,[72.94,3.08,7.02],6.21,2.56)
  g.put(board,[93,4.183,5.523],5.78,2.361,0xffffff,scale(east,-1))
}

export function baths(city:Estate) {
  city.plan(84,-22,38,58,'yard')
  city.plan(84,-24,24,48,'pool')
  city.block('Baths',84,-21,510,g=>{
    basin(g)
    enclosure(g)
    diving(g)
  })
  city.prop('chair',[90.51,.59,3.82],-.36)
  city.prop('ball',[81.143,-2.01,-32.35])
  city.prop('duck',[88.516,-1.912,-13.237],1.28)
}
