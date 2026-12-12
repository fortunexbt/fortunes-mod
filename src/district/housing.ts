import { stairs } from '../station/access'
import { east, plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { paint as p, type Block, type Estate } from './estate'
import { bay, type Prefab } from './panels'
import { mural, noticeBoard, plaque } from './paper'

const x=28.58,z=-1.72,w=9*bay,d=6*bay
const landing=3.21,upper=6.42

function roomWindows(g:Block,origin:XYZ,count:number,width:number,side:boolean,label:string,serviceBay=false) {
  const span=width/count
  const part=(s:XYZ,t:XYZ,kind:'concrete'|'glass'|'steel',tint:number)=>{
    const size:XYZ=side?[s[2],s[1],s[0]]:s
    const center=plus(origin,side?[t[2],t[1],t[0]]:t)
    g.breakable(size,center,kind,tint,undefined,label)
  }
  for(let i=0;i<count;i++) {
    const center=(i+.5)*span
    if(serviceBay&&!i) {
      // The stair service bay has an enamel noticeboard instead of a window.
      g.box([span,3.019,.34],plus(origin,[center,1.51,0]),p.limestone,'cement',true)
      continue
    }
    part([span-.009,.851,.31],[center,.43,0],'concrete',i%3?p.plaster:p.limestone)
    part([span-.012,.468,.312],[center,2.77,0],'concrete',p.slab)
    part([.46,1.658,.306],[i*span+.234,1.696,0],'concrete',p.limestone)
    part([span-.478,1.659,.106],[center+.232,1.695,.012],'glass',i%2===0?0x71898a:0x85999c)
    part([.081,1.659,.111],[center+.328,1.695,.134],'steel',p.limestone)
  }
}

function interior(g:Block,base:number) {
  const partition=(x0:number,x1:number,z0:number)=>{
    g.box([x1-x0,3.04,.216],[(x0+x1)/2,base+1.53,z0],p.plaster,'cement',true)
    g.box([x1-x0,1.41,.226],[(x0+x1)/2,base+.706,z0],p.green)
    g.box([x1-x0,.084,.257],[(x0+x1)/2,base+1.42,z0],p.olive)
    g.box([x1-x0,.138,.26],[(x0+x1)/2,base+.079,z0],p.frame)
  }
  for(const [a,b] of [[14.34,18.3],[19.71,22.5],[25.7,28.76],[30.13,35.81],[37.16,42.92]])partition(a,b,-2.14)
  for(const [a,b] of [[14.34,16.3],[17.71,23.3],[24.8,31.61],[33.05,38.52],[40.07,42.92]])partition(a,b,-5.22)
  for(const xx of [22.57,25.64,33.61]) {
    const end=xx===33.61?7.655:5.11
    g.box([.256,3.04,end+2.17],[xx,base+1.525,(end-2.17)*.5],p.limestone,'cement',true)
    g.box([.289,1.36,end+2.16],[xx,base+.686,(end-2.16)*.5],p.green)
    g.box([.312,.122,end+2.16],[xx,base+.063,(end-2.16)*.5],p.frame)
  }
  for(const xx of [21.54,28.16,35.44])g.box([.19,3.04,5.93],[xx,base+1.523,-8.21],p.limestone,'cement',true)
  for(const xx of [18.6,29.3,39.27]) {
    if(!base)g.glow(xx,-3.69,5.34,2.77,true)
    g.box([1.59,.138,.139],[xx,base+2.924,-3.69],p.frame,'iron')
    g.box([1.51,.062,.105],[xx,base+2.835,-3.69],p.cream,'lamp')
  }
  for(const xx of [15.3,27.18,38.99]) {
    const wall=7.538
    for(let j=-5;j<=5;j++)g.box([.077,.609,.18],[xx+j*.123,base+.413,wall],p.limestone,'iron')
    for(const y of [.191,.649])g.pipe([xx-.75,base+y,wall],[xx+.78,base+y,wall],.041,p.slab,'iron')
    g.pipe([xx-.745,base,wall],[xx-.745,base+2.99,wall],.042,p.slab,'iron')
  }
  // Old blue enamel letter boxes around the turn of the stair.
  for(let i=0;i<4;i++)for(let j=0;j<3;j++) {
    const y=base+.866+j*.314,xx=25.432,zz=.52+i*.486
    g.box([.125,.292,.46],[xx,y,zz],i+j===2?p.rust:p.blue,'iron')
    g.box([.043,.056,.34],[xx-.067,y+.074,zz],p.black)
    g.box([.043,.073,.085],[xx-.068,y-.055,zz+.128],p.bone)
  }
}

function lobby(g:Block) {
  for(const [left,width] of [[14,8.52],[25.74,17.42]]) {
    g.box([width,.197,d],[left+width/2,landing-.098,z],p.slab,'cement',true)
  }
  for(const [a,b] of [[-11.44,-1.31],[5.49,8]])g.box([3.22,.197,b-a],[24.13,landing-.098,(a+b)*.5],p.slab,'cement',true)
  g.box([w,.226,d],[x,upper-.106,z],p.granite,'cement',true)
  stairs(g,[24.11,.009,5.32],[24.11,landing,-1.37],2.42)
  for(const h of [0,landing]) {
    interior(g,h)
    roomWindows(g,[14.26,h,7.82],3,8.244,false,`17 · western rooms ${h}`)
    roomWindows(g,[25.87,h,7.82],5,17.04,false,`17 · eastern rooms ${h}`,h===0)
    roomWindows(g,[14.16,h,-11.27],6,18.848,true,`17 · courtyard ${h}`)
  }
  g.box([.37,upper,d],[42.979,upper*.5,z],p.plaster,'cement',true)
  g.box([w,.38,.41],[x,upper-.19,-11.266],p.frame)
  g.box([w,upper,.32],[x,upper*.5,-11.27],p.plaster,'cement',true)
  for(const xx of [22.734,25.51])g.box([.355,upper,.36],[xx,upper*.5,7.806],p.green,'cement',true)
  g.box([2.413,2.991,.29],[24.123,4.729,7.808],p.slab,'cement',true)
  g.box([3.91,.236,2.14],[24.14,2.837,8.75],p.plaster,'cement',true)
  for(const xx of [22.46,25.82])g.span([xx,2.914,9.496],[xx,4.033,7.882],.089,.091,p.metal,'iron')
  g.glow(24.19,8.89,4.29,4.546,true)
  g.box([1.272,.071,.135],[24.19,2.672,8.89],p.cream,'lamp')
  plaque(g,'ДОМ 17',[24.1,3.657,7.983],1.73,.52,'#284651')
  noticeBoard(g,[27.42,1.698,8.03])
  g.box([.22,.639,2.573],[14.071,3.139,5.18],p.frame,'iron')
  plaque(g,'УЛ. МИРА 17',[13.952,3.139,5.18],2.29,.479,'#364c58',[0,0,1])
  g.text('17',[24.18,5.177,7.97],1.66,1.46,p.limestone)
  for(let i=0;i<4;i++)g.box([.173,.974,.22],[25.858+i*.235,2.214,7.906],p.frame,'iron')
}

export function housing(city:Estate,facades:Prefab) {
  city.plan(x,z,w,d)
  city.block('Block 17',x,z,720,g=>{
    lobby(g)
    g.damage.section({role:'landmark',strength:12.9,hinge:[x,upper,z],axis:[0,0,1],turn:.069,slide:[.72,-4.41,-.92],seconds:1.75,material:'concrete'},()=>{
      facades.panelBlock(g,x,z,upper,9,6,8,1,true)
      // Service chase on the blind end, mosaic facing the entrance court.
      g.box([4.56,22.36,.71],[24.04,17.83,8.43],p.slab,'cement',true)
      for(const xx of [21.79,26.29])g.box([.22,22.52,.83],[xx,17.81,8.45],p.limestone)
      for(let j=0;j<6;j++) {
        const yy=8.12+j*2.661
        g.box([2.821,1.731,.102],[24.04,yy,8.807],p.frame,'iron')
        g.box([2.63,1.55,.069],[24.04,yy,8.893],0x384950,'window')
        for(let i=-1;i<2;i++)g.box([.081,1.548,.083],[24.04+i*.7,yy,8.947],p.slab,'iron')
      }
      mural(g,[24.03,26.46,8.824],4.22,4.34)
    })
  })
  for(const [item,pos,yaw] of [
    ['desk',[18.137,.403,5.217],0],['monitor',[18.19,1.044,5.31],Math.PI],['chair',[18.36,.58,4.131],0],
    ['washer',[26.4,.483,.411],Math.PI/2],['toilet',[22.82,.448,-10.59],0],['printer',[32.32,.578,2.16],0],
    ['chair',[17.64,3.81,4.55],1.6],['desk',[15.28,3.633,1.21],1.57],['monitor',[15.22,4.274,1.31],1.57],
    ['bin',[44.95,.749,3.64],1.57],['tire',[45.19,.522,5.919],0],
  ] as const)city.prop(item,[...pos],yaw)
  const rear:XYZ=[-34.4,0,-45.22]
  city.plan(rear[0],rear[2],13*bay,5*bay)
  city.block('Courtyard 4',rear[0],rear[2],720,g=>{
    g.damage.section({role:'landmark',strength:12.35,hinge:rear,axis:[0,0,1],turn:.21,slide:[-1,-3.14,-.27],seconds:1.39,material:'concrete'},()=>{
      facades.panelBlock(g,rear[0],rear[2],0,13,5,9,3,true)
      plaque(g,'УЛ. МИРА 4',[-39.254,2.988,-37.055],1.874,.481,'#364c58')
      const xx=-20.27,zz=-37.121
      g.box([6.17,25.98,.411],[xx,13.07,zz],p.limestone,'cement')
      g.text('4',[xx,21.77,zz+.234],3.24,4.21,p.rust)
      mural(g,[xx,13.47,zz+.239],5.94,9.53,east)
      for(const col of [-49.9,-34.42,-20.56]) {
        g.box([2.27,2.52,.252],[col,1.25,zz+.229],p.green)
        g.box([3.42,.235,2.03],[col,2.74,zz+.887],p.slab,'cement',true)
      }
    })
  })
}
