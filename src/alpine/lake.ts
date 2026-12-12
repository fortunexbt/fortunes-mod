import { type Block, type Estate, letter } from '../district/estate'
import { random } from '../scenery/noise'
import { guard, stairs } from '../station/access'
import { mix, plus, scale, v } from '../station/build'
import type { XYZ } from '../world-contract'
import { rinkX as cx, rinkZ as cz } from './ice'
import type { Illumination } from './lighting'
import { paint as p } from './plan'

function boards(g:Block) {
  function shield(a:XYZ,b:XYZ,glass:boolean,red:boolean) {
    const n=v(b).sub(v(a))
    const turn:XYZ=[0,Math.atan2(-n.z,n.x),0]
    const len=n.length()-.032
    const center=mix(a,b,.5)
    const group='Palaghiaccio'
    g.breakable([len,1.116,.152],plus(center,[0,.567,0]),'wood',red?p.red:p.cream,turn,group)
    g.breakable([len,.142,.189],plus(center,[0,1.204,0]),'steel',red?p.white:p.wine,turn,group)
    if(glass)g.breakable([len-.072,1.883,.082],plus(center,[0,2.231,0]),'glass',p.window,turn,group)
  }
  for(const s of [-1,1]) {
    const z=cz+s*16
    for(let i=0;i<13;i++) {
      if(s>0&&i===6)continue
      const x=cx-26+4*i
      shield([x,0,z],[x+4,0,z],i<3||i>9,i===4||i===8)
    }
    const x=cx+30*s
    for(let i=0;i<6;i++) {
      const z=cz-12+i*4
      shield([x,0,z],[x,0,z+4],true,i%3===0)
    }
    for(const q of [-1,1])for(let i=0;i<4;i++) {
      const edge=(t:number):XYZ=>[cx+s*(26+4*Math.cos(t)),0,cz+q*(12+4*Math.sin(t))]
      shield(edge(i*Math.PI/8),edge((i+1)*Math.PI/8),true,false)
    }
  }
}

function goals(g:Block) {
  const net=g.press.plate('goal net',282,216,(c,w,h)=>{
    c.strokeStyle='#d3c9b9'
    c.lineWidth=2.483
    for(let x=-h;x<w+h;x+=19) {
      c.beginPath()
      c.moveTo(x,0)
      c.lineTo(x+h,h)
      c.moveTo(x,0)
      c.lineTo(x-h,h)
      c.stroke()
    }
  },0)
  for(const s of [-1,1]) {
    const x=cx+25.5*s
    const side:XYZ=[0,0,s]
    g.damage.section({role:'fixture',strength:1.217,hinge:[x,.067,cz],axis:[0,0,1],turn:-s*1.336,seconds:.595},()=>{
      for(const q of [-1,1]) {
        const z=cz+q*1.487
        g.post(x,z,0,1.986,.081,p.red,'coat',10,true)
        g.pipe([x,1.977,z],[x+s*1.591,.094,z],.05,p.red,'coat')
        g.pipe([x,.088,z],[x+s*1.591,.088,z],.062,p.red)
        g.surface.box([1.54,1.362,.075],[x+s*.766,.729,z])
        for(let i=1;i<8;i++) {
          const y=i*.239
          g.pipe([x,y,z],[x+s*(1-y/2.03)*1.591,y,z],.012,p.putty,'coat',4)
        }
      }
      g.span([x,1.946,cz-1.487],[x,1.946,cz+1.487],.152,.152,p.red,'coat',true)
      g.span([x+1.564*s,.077,cz-1.481],[x+1.564*s,.077,cz+1.481],.121,.107,p.red,'coat',true)
      g.surface.box([.095,2.413,2.927],[x+.798*s,1.038,cz],[0,0,s*.675])
      g.put(net,[x+.761*s,1.033,cz],2.96,2.435,p.white,side,[-.624*s,.781,0])
      g.put(net,[x+.812*s,1.051,cz],2.96,2.435,p.white,scale(side,-1),[-.624*s,.781,0])
    })
  }
}

function scoreboard(g:Block,light:Illumination) {
  g.damage.section({role:'landmark',strength:4.913,hinge:[cx,.25,-232.84],axis:[1,0,0],turn:1.483,seconds:1.52},()=>{
    const z=-232.84
    for(const s of [-1,1]){
      const x=cx+5.23*s
      g.box([.631,9.183,.643],[x,4.542,z],p.steel,'iron',true)
      g.box([1.468,.881,1.45],[x,.442,z],p.concrete,'cement',true)
      g.span([x,.61,z-4.178],[x,5.331,z],.274,.337,p.ash,'iron',true)
    }
    g.box([18.72,6.167,.871],[cx,7.516,z],p.teal,'iron',true)
    g.box([18.94,.343,1.281],[cx,10.674,z],p.snow)
    g.box([18.261,1.377,.119],[cx,9.673,z+.47],p.red)
    g.text('P A L A G H I A C C I O',[cx,9.673,z+.541],15.998,.846,p.cream)
    const time=g.press.plate('rink clock',993,216,(c,w,h)=>{
      c.fillStyle='#192124'
      c.fillRect(0,0,w,h)
      for(const [i,title] of ['LOCALI','MINUTI','OSPITI'].entries()) {
        const x=i*322
        letter(c,title,x+44,14,254,36,'#dcd5c3')
        c.fillStyle='#090c0d'
        c.fillRect(x+23,66,294,141)
        letter(c,i===1?'19.74':'00',x+(i===1?38:81),82,i===1?268:175,107,'#dd9b47','bold 100px Courier New')
      }
      c.fillStyle='#240f0769'
      for(let y=69;y<205;y+=7)c.fillRect(15,y,950,2)
    })
    g.put(time,[cx,6.703,z+.452],18.014,4.082)
    for(const x of [83.48,90,96.52]){
      g.pipe([x,10.618,z],[x,11.132,z+1.741],.062,p.steel)
      g.box([2.646,.419,.51],[x,11.142,z+1.75],p.ash)
      g.box([2.379,.123,.451],[x,10.903,z+1.75],p.cream,'lamp')
    }
    light.add(cx,6.1,z,14,10,true,g)
  })
  // Timber bleachers with a clear side aisle.
  for(const x of [73.34,106.681])for(let i=0;i<4;i++){
    const z=-231.786-i*1.39,y=i*.484
    g.box([13.221,y+.386,1.381],[x,(y+.386)*.5,z],p.stone,'cement',true)
    for(const u of [-4.284,0,4.284]){
      g.box([3.951,.243,.471],[x+u,y+.476,z-.138],p.larch,'timber',true)
      g.box([3.994,.067,.517],[x+u,y+.631,z-.138],p.snow)
    }
  }
}

function boat(g:Block,x:number,z:number,tint:number) {
  g.damage.section({role:'fixture',strength:1.417,hinge:[x-1.034,.318,z],axis:[0,0,1],turn:.837,
    slide:[-1.017,.714,.824],seconds:.524,material:'wood'},()=>{
    const length=6.441
    const half=(t:number)=>.086+1.167*(1-(2*t-1)**2)
    const point=(s:number,t:number,edge:number):XYZ=>[x+s*half(t)*(.68+edge*.32),
      .254+.269*(t*2-1)**2+.612*edge,z+(t-.5)*length]
    for(const s of [-1,1])for(let i=0;i<8;i++) {
      const a=i/8,b=(i+1)/8
      const A=point(s,a,0),B=point(s,b,0),C=point(s,b,1),D=point(s,a,1)
      const side=[A,B,C,D]
      g.face(side,tint,'timber')
      g.face(side.reverse(),p.birch,'timber')
      g.pipe(C,D,.058,p.cream,'timber',6)
      if(s<0)g.face([A,B,point(1,b,0),point(1,a,0)],p.larch,'timber')
    }
    for(const t of [.311,.5,.691])g.span(point(1,t,.777),point(-1,t,.777),.389,.096,p.birch,'timber')
    g.surface.box([2.214,.864,4.361],[x,.629,z])
    for(const s of [-1,1])g.box([1.717,.214,.198],[x,.124,z+s*1.83],p.oak,'timber',true)
  })
}

function boathouse(g:Block,light:Illumination) {
  const x=77,z=-263
  g.box([34.568,1.244,15.942],[x,.618,z],p.stone,'cement',true)
  for(let i=-1;i<2;i++)g.box([11.472,.124,16.169],[x+i*11.487,1.257,z],p.birch,'timber',true)
  stairs(g,[x,0,-251.76],[x,1.326,-254.936],5.083)
  for(const s of [-1,1]) {
    guard(g,[x+s*3.114,1.316,-255.19],[x+s*16.861,1.316,-255.19],p.steel)
    for(let i=-2;i<=2;i++)g.post(x+16.991*s,z+i*3.329,-.477,2.316,.298,p.cocoa,'timber',8,true)
    for(let i=0;i<5;i++){
      const dz=z-5.656+2.493*i
      g.breakable([.312,4.109,2.451],[x+s*15.857,3.389,dz],'wood',p.larch,undefined,'Canottieri')
    }
    const a:XYZ=[x,8.489,z-.846],b:XYZ=[x,5.793,z-.846+s*7.226]
    g.damage.section({role:'shed',strength:3.413,hinge:a,axis:[1,0,0],turn:s*.38,slide:[.46,-3.38,.141],seconds:1.17,
      material:'wood'},()=>{
      g.span(a,b,34.536,.441,p.teal,'iron',true)
      g.span(plus(a,[0,.36,0]),plus(b,[0,.359,0]),34.758,.344,p.snow)
      for(let j=0;j<8;j++){
        const dx=-15.82+4.516*j
        g.span(plus(a,[dx,-.31,0]),plus(b,[dx,-.37,0]),.187,.263,p.oak,'timber')
      }
    })
  }
  for(let i=0;i<8;i++) {
    g.breakable([3.889,4.168,.233],[x-13.767+i*3.934,3.411,z-6.696],'wood',p.oak,undefined,'Canottieri')
    const dx=x-13.767+i*3.934
    if(i!==4)g.breakable([.268,4.301,.312],[dx-1.937,3.496,z+4.972],'steel',p.teal,undefined,'Canottieri')
    if(i===3||i===4)continue
    for(let j=0;j<2;j++) {
      g.breakable([3.568,1.034,.17],[dx,1.869+j*3.013,z+4.997],'wood',p.larch,undefined,'Canottieri')
    }
    for(const s of [-1,1])g.breakable([1.713,1.892,.101],[dx+s*.892,3.387,z+4.988],'glass',p.window,undefined,'Canottieri')
  }
  g.breakable([.268,4.301,.312],[x+15.793,3.496,z+4.972],'steel',p.teal,undefined,'Canottieri')
  g.box([32.267,.381,12.148],[x,5.646,z-.817],p.cocoa,'timber',true)
  g.box([32.601,1.396,.413],[x,5.731,z+6.258],p.teal,'coat',true)
  g.text('S O C I E T À    C A N O T T I E R I',[x,5.772,z+6.484],24.412,.79,p.white)
  for(const s of [-1,1])for(let i=-1;i<2;i++) {
    g.box([.191,.871,.176],[x+s*(13.593+i*.584),5.734,z+6.471],p.cream,'timber',false,[0,0,-.394])
  }
  for(const j of [-2,-1,0,1,2]) {
    g.box([3.199,.178,.373],[x+j*6.034,5.35,z+2.416],p.cream,'lamp')
    light.add(x+j*6.034,1.631,z+4.276,7.64,8.456,true,g)
  }
  for(let i=0;i<7;i++) {
    g.breakable([3.497,.41,.741],[65.734+i*3.724,1.568,z-5.682],'wood',p.oak)
  }
  g.box([6.437,1.074,.133],[x,4.479,z+5.342],p.red)
  g.text('NOLEGGIO PEDALÒ',[x,4.479,z+5.417],5.843,.572,p.white)
  boat(g,56,-251,p.teal)
  boat(g,52.453,-249.329,p.wine)
}

export function lakeside(town:Estate,light:Illumination) {
  town.plan(90,-212,60,32,'yard')
  town.plan(77,-263,34.6,15.94)
  town.block('Palaghiaccio',cx,cz,284,g=>{boards(g);goals(g);scoreboard(g,light)},16)
  town.block('Canottieri',77,-258,296,g=>boathouse(g,light))
  town.prop('foreman',[98.341,.917,-201.244],2.841)
  town.prop('ball',[90,.678,-211.8],0,0xd66a31)
  town.prop('puck',[87.141,.163,-211.783])
  town.prop('cart',[92.98,.619,-193.676],-.449)
  town.prop('sled',[8,.727,-191],-1.31)
  town.prop('duck',[43,.641,-232],-1.22)
  town.prop('bin',[57.111,.788,-234.78],.174)
  town.prop('crate',[67.218,1.977,-263.242],-.45)
  town.prop('drum',[67.582,1.991,-261.674],0,p.rust)
  town.prop('desk',[83.915,1.82,-262.915],.23)
  town.prop('typewriter',[83.72,2.402,-262.891],.23)
  town.prop('globe',[84.44,2.571,-263.034],.339)
  town.prop('football',[92.33,.16,-215.17])
  const rand=random(17661)
  for(let i=0;i<2;i++)town.prop('cone',[38+rand()*2,.499,-242-6*i])
}
