import { type Block, type Estate, letter } from '../district/estate'
import { guard, stairs } from '../station/access'
import { east, north, plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { basinX, height, paint as p } from './plan'

function diving(g:Block) {
  const x=106.14,z=-86.44,deck=5.81
  g.damage.section({role:'shed',strength:6.11,hinge:[109.48,.13,z],axis:[0,0,-1],turn:.88,
    slide:[3.92,-3.84,.475],material:'concrete',seconds:1.168},()=>{
    stairs(g,[x,0,-70.27],[x,deck,-84.4],2.96)
    g.box([8.667,.522,4.173],[108.05,deck-.261,z],p.cream,'cement',true)
    for(const s of [-1,1]) {
      const zz=z+s*1.417
      g.span([107.88,.042,zz],[109.12,deck-.522,zz],.817,.833,p.concrete,'cement',true)
      g.span([107.886,.151,zz],[105.13,deck-.522,zz],.741,.702,p.concrete,'cement',true)
      g.span([108.433,1.738,zz],[116.41,deck-.553,z+s*.977],.267,.394,p.teal,'iron',true)
      g.box([3.68,.677,1.291],[107.042,.336,zz],p.stone,'cement',true)
      guard(g,[107.97,deck,z+s*1.975],[112.28,deck,z+s*1.975],p.teal)
      g.span([111.74,deck-.512,z+s*.998],[118.24,deck-.512,z+s*.998],.36,.41,p.slate,'iron')
    }
    guard(g,[103.824,deck,z-1.942],[107.86,deck,z-1.942],p.teal)
    guard(g,[103.825,deck,z-1.942],[103.825,deck,z+1.958],p.teal)
    g.box([12.151,.41,2.411],[118.433,deck-.185,z],p.ash,'cement',true)
    g.box([8.682,.126,1.871],[120.38,deck+.057,z],p.teal,'coat',true)
    g.box([.637,.159,1.91],[124.381,deck+.059,z],p.cream)
    g.box([.156,.161,1.914],[124.031,deck+.063,z],p.orange)
    g.box([5.64,1.262,.178],[109.24,deck-1.038,z+1.997],p.red,'coat',true)
    g.text('TRAMPOLINO',[109.23,deck-1.038,z+2.097],5.226,.651,p.white)
  })
}

function kiosk(g:Block) {
  const x=181.41,z=-119.41,group='Bagnino'
  for(const s of [-1,1]) {
    const xx=x+s*3.761
    for(const d of [-1,1]) {
      g.breakable([.238,4.324,.286],[xx,2.184,z+d*2.813],'steel',p.teal,undefined,group)
    }
    g.breakable([.296,.96,5.301],[xx,.493,z],'brick',p.cream,undefined,group)
    g.breakable([.163,3.257,5.301],[xx,2.635,z],'glass',p.pane,undefined,group)
    g.breakable([3.983,.273,6.43],[x+s*2.015,4.496,z],'steel',p.red,undefined,group)
    for(let i=-1;i<=1;i++) {
      const a=x+2.37*i
      if(i===0&&s>0)continue
      g.breakable([2.338,1.451,.24],[a,.749,z+s*2.813],'wood',p.teal,undefined,group)
      g.breakable([2.338,2.758,.153],[a,2.899,z+s*2.813],'glass',p.pane,undefined,group)
    }
  }
  g.damage.section({role:'fixture',strength:1.71,hinge:[176.16,0,-113.81],axis:[0,0,1],turn:1.48},()=>{
    g.post(176.16,-113.81,0,4,.104,p.steel,'iron',8,true)
    g.box([.15,1.55,5.251],[176.16,3.216,-113.81],p.teal,'coat',true)
    g.text('BAGNINO',[176.071,3.472,-113.81],4.398,.585,p.white,[0,0,1])
    g.text('ORA IN PAUSA',[176.071,2.831,-113.81],3.64,.317,p.cream,[0,0,1])
  })
}

function warning(g:Block,x:number,z:number) {
  const board=g.press.plate('Vasca prove',733,401,(c,w,h)=>{
    c.fillStyle='#efe6c8'
    c.fillRect(0,0,w,h)
    c.fillStyle='#a23d26'
    c.fillRect(0,0,w,118)
    letter(c,'VASCA DI PROVA',27,23,w-54,72,'#efe6c8')
    letter(c,'PROFONDITÀ  4,85 m',31,148,w-68,66,'#213c36')
    c.fillStyle='#a98764'
    c.fillRect(30,239,w-60,4)
    letter(c,'NON IMMERGERE VEICOLI',31,264,w-63,47,'#92331c')
    letter(c,'SENZA TOGLIERE IL TAGLIANDO',32,338,w-69,33,'#2d3636')
  })
  g.damage.section({role:'fixture',strength:1.421,hinge:[x,.014,z],axis:[.94,.08,.105],turn:-1.417},()=>{
    for(const s of [-1,1])g.post(x+1.48*s,z,.01,2.984,.076,p.steel,'iron',8,true)
    g.box([4.32,2.394,.167],[x,2.11,z],p.slate,'iron',true)
    g.put(board,[x,2.11,z+.093],4.2,2.297)
  })
}

function buoy(g:Block,x:number,z:number) {
  const y=height(x,z)
  g.damage.section({role:'fixture',strength:1.66,hinge:[x,y,z],axis:[.251,.11,1],turn:1.548},()=>{
    g.post(x,z,y,1.61-y,.123,p.red,'coat',8,true)
    for(let i=0;i<5;i++){
      const n=-3.7+i*1.05
      g.post(x,z,n,.534,.142,p.cream,'coat',8)
      g.post(x,z,n+.44,.076,.143,p.slate,'coat',8)
    }
    g.post(x,z,1.63,.336,.143,p.cream,'lamp',9)
    g.post(x,z,1.951,.117,.164,p.teal,'coat')
  })
}

function bowl(g:Block) {
  for(const s of [-1,1]) {
    const x=basinX+s*30.12
    for(let i=0;i<6;i++) {
      const a=15-i*7.71,b=a-7.71
      const from:XYZ=[x,height(x,a),a],to:XYZ=[x,height(x,b),b]
      g.damage.section({role:'rail',strength:1.32,hinge:from,axis:[1,0,0],turn:1.41},()=>{
        g.span(plus(from,[0,.111,0]),plus(to,[0,.111,0]),.388,.261,i%2?p.cream:p.red,'coat',true)
        g.span(plus(from,[0,.281,0]),plus(to,[0,.281,0]),.151,.122,p.steel,'iron')
      })
    }
    for(let i=0;i<7;i++) {
      const z=-70.52-i*10.56
      const x=basinX+33.37*s
      if(s>0||i!==1&&i!==2)guard(g,[x,0,z],[x,0,z-10.422],i%2?p.teal:p.cream)
      const xx=basinX+37.84*s
      if(i%2===0)g.put(g.press.type(String(i*10),.73),[xx,.024,z],1.266,2.224,p.white,east,north)
      if(i%2===1&&s<0)g.glow(xx,z,5.47,6.3)
    }
    for(const z of [-71.23,-100.04,-131.517])buoy(g,basinX+s*22.2,z)
    for(let i=0;i<5;i++) {
      const a=basinX+s*(21.28+3.49*i)
      g.breakable([3.462,.751,.618],[a,.389,-153.42],'concrete',i%2?p.white:p.red,undefined,'Sponda nord')
      g.breakable([3.459,.14,.461],[a,.841,-153.42],'steel',p.steel,undefined,'Sponda nord')
    }
  }
  warning(g,119.1,-58.63)
  g.put(g.press.type('05',1.3),[basinX,.023,-55.224],5.83,4.3,p.white,east,north)
}

export function vasca(area:Estate) {
  area.plan(114.1,-86.41,20.72,4.23,'tower')
  area.plan(181.41,-119.41,8.06,6.43,'bar')
  area.block('Vasca di prova',141,-79,487,g=>{
    diving(g)
    bowl(g)
    kiosk(g)
  },17)
  area.prop('chair',[181.52,.62,-120.74],-.291)
  area.prop('duck',[153.5,-3.64,-97.42],.24)
  area.prop('duck',[151.22,-3.68,-95.31],.431)
  area.prop('duck',[154.036,-3.68,-99.98],.763)
  area.prop('ball',[128.33,-3.46,-88.71])
  area.prop('plank',[123.73,-3.63,-101.36],.617)
  area.prop('crate',[126.45,-3.627,-103.47],-.172)
  area.prop('cone',[105.67,.484,-65.97])
}
