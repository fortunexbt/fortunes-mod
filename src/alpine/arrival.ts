import { type Block, type Estate, letter } from '../district/estate'
import { random, TAU } from '../scenery/noise'
import { east, mix, plus, scale } from '../station/build'
import type { XYZ } from '../world-contract'
import type { Illumination } from './lighting'
import { height, paint as p } from './plan'

function biglietteria(g:Block,light:Illumination) {
  const x=-43.27,z=62.47,group='Biglietteria'
  for(const s of [-1,1]) {
    const back=z+s*2.514
    for(let i=0;i<5;i++) {
      const px=x+(i-2)*1.856
      if(s>0) {
        g.breakable([1.778,1.169,.186],[px,54.598,back],'wood',p.larch,undefined,group)
        if(i!==1&&i!==2)g.breakable([1.773,1.836,.094],[px,56.147,back],'glass',p.window,undefined,group)
        g.breakable([1.767,.523,.188],[px,57.368,back],'wood',p.teal,undefined,group)
      } else g.breakable([1.784,3.575,.24],[px,55.815,back],'wood',p.oak,undefined,group)
      g.breakable([.078,3.584,.245],[px-.92,55.811,back],'steel',p.ash,undefined,group)
    }
    const a=x+s*4.625
    g.breakable([.142,3.596,.216],[x+4.623,55.811,back],'steel',p.ash,undefined,group)
    for(let i=-1;i<=1;i++)if(i!==0||s<0)g.breakable([.201,3.58,1.566],[a,55.803,z+1.642*i],'wood',p.oak,undefined,group)
  }
  g.damage.section({role:'shed',strength:3.71,hinge:[x-4.71,57.622,z],axis:[0,0,-1],turn:.231,
    slide:[1.452,-1.845,.62],seconds:1.04,material:'wood'},()=>{
    g.box([10.518,.381,6.374],[x,57.834,z+.248],p.teal,'iron',true)
    g.box([10.719,.319,6.536],[x,58.136,z+.248],p.snow)
    g.box([10.534,1.183,.219],[x,57.536,z+3.478],p.red)
    g.text('B I G L I E T T E R I A',[x,57.548,z+3.605],8.39,.556,p.cream)
    for(let i=-2;i<=2;i++)g.box([1.411,.089,.286],[x+1.812*i,57.599,z+2.932],p.white,'lamp')
    light.add(x,54.31,z+3.33,8,7.143,true,g)
  })
  g.box([4.32,.154,.786],[x-.896,55.241,z+2.737],p.birch,'timber',true)
  g.box([3.78,1.178,.716],[x-.887,54.589,z+2.223],p.teal,'iron',true)
  const hours=g.press.plate('hours',354,236,(c,w,h)=>{
    c.fillStyle='#efe1b7'
    c.fillRect(0,0,w,h)
    c.strokeStyle='#9a3626'
    c.lineWidth=7
    c.strokeRect(9,9,w-18,h-18)
    letter(c,'CHIUSO',28,31,297,82,'#9b3323')
    letter(c,'PER NEVE',31,131,291,68,'#732718')
  },1.61)
  g.damage.section({role:'fixture',strength:.63,hinge:[x-.84,55.316,z+2.72],axis:east,turn:1.421,
    slide:[.11,-1.189,.699],material:'wood'},()=>{
    g.box([1.144,.779,.094],[x-.84,55.696,z+2.816],p.oak,'timber',true)
    g.put(hours,[x-.84,55.696,z+2.874],1.103,.739)
  })
  const price=g.press.plate('tariffe',367,391,(c,w,h)=>{
    c.fillStyle='#e2d7b6'
    c.fillRect(0,0,w,h)
    c.fillStyle='#324a48'
    c.fillRect(0,0,w,73)
    letter(c,'T A R I F F E',31,17,303,39,'#f5eede')
    const rows=[['ADULTI','L. 850'],['SCI','L. 200'],['SOLO ANDATA','L. 600'],['RITORNO A PIEDI','GRATIS']]
    for(const [i,[what,cost]] of rows.entries()) {
      letter(c,what,14,94+i*71,what.length*11.74,28,'#333125')
      letter(c,cost,247,94+i*71,104,28,'#80291f')
      c.fillStyle='#a39677'
      c.fillRect(12,134+i*71,343,2)
    }
  },1.12)
  g.box([1.588,1.678,.12],[x+1.873,56.145,z+2.59],p.ash,'iron',true)
  g.put(price,[x+1.873,56.145,z+2.66],1.541,1.619)
  for(const s of [-1,1]){
    const u=x-.856+s*1.891
    g.pipe([u,56.917,z+2.634],[u,57.69,z+3.104],.056,p.steel)
  }
}

function timetable(g:Block) {
  const x=-28.271,z=62.173
  g.damage.section({role:'fixture',strength:2.33,hinge:[x,54.087,z],axis:east,turn:1.524,seconds:.781},()=>{
    for(const s of [-1,1])g.post(x+2.09*s,z,53.885,3.622,.104,p.ash,'iron',7,true)
    g.box([5.428,2.638,.248],[x,56.317,z],p.larch,'timber',true)
    g.box([5.911,.234,.728],[x,57.66,z],p.oak,'timber',true)
    g.box([5.96,.171,.798],[x,57.821,z],p.snow)
    const chart=g.press.plate('cartina',714,338,(c,w,h)=>{
      c.fillStyle='#8eafbe'
      c.fillRect(0,0,w,h)
      c.fillStyle='#f2e7db'
      c.beginPath()
      for(const [u,q] of [[-2,170],[43,117],[76,154],[135,89],[184,123],[202,98],[283,162],[358,58],
        [394,84],[462,9],[483,30],[516,20],[557,76],[599,41],[656,146],[718,115],[719,342],[-2,342]])c.lineTo(u,q)
      c.fill()
      c.fillStyle='#628275'
      c.beginPath()
      for(const [u,q] of [[0,271],[127,207],[223,244],[287,165],[356,232],[468,188],[512,114],[561,166],
        [629,146],[720,194],[720,339],[0,339]])c.lineTo(u,q)
      c.fill()
      c.fillStyle='#344744'
      c.fillRect(0,0,234,61)
      letter(c,'VAL BRINA',17,12,199,34,'#f4eedc')
      const line=(x:number,y:number,a:number,b:number,tone:string)=>{
        c.beginPath()
        c.moveTo(x,y)
        c.lineTo(a,b)
        c.strokeStyle=tone
        c.lineWidth=5
        c.stroke()
      }
      line(185,268,345,177,'#2d3233')
      line(345,177,492,77,'#2d3233')
      line(492,77,582,151,'#af4332')
      line(582,151,372,278,'#af4332')
      line(373,278,185,268,'#af4332')
      for(const [u,v] of [[185,268],[345,177],[492,77]]) {
        c.fillStyle='#f1d89b'
        c.fillRect(u-11,v-11,22,22)
      }
      letter(c,'CIMA SORDA',467,102,142,24,'#283535')
      letter(c,'VOI SIETE QUI',34,281,213,29,'#efe6cb')
      letter(c,'PISTA 7',548,239,109,24,'#f2eadc')
    },1.226)
    g.put(chart,[x,56.317,z+.134],5.226,2.47)
  })
  for(const high of [false,true])for(const s of [-1,1]) {
    const u=-35+8.49*s,Y=high?131.6:57.6,Z=high?-167.42:49.336
    g.damage.section({role:'fixture',strength:1.184,hinge:[u,Y,Z],axis:east,turn:1.493},()=>{
      g.post(u,Z,Y,3.21,.091,p.ash,'iron',8,true)
      g.box([2.569,1.862,.117],[u,Y+2.327,Z],p.teal,'coat',true)
      const title=s>0?'01':'02'
      for(const q of [-1,1])g.text(title,[u,Y+2.33,Z+.071*q],1.616,1.116,p.white,scale(east,q))
      g.box([2.666,.122,.248],[u,Y+3.272,Z],p.snow)
    })
  }
}

// Individual pairs of skis have their own attachments. A hit can scatter
// some across the parking lanes while leaving the rest in the rack.
function rack(g:Block,x:number,z:number,seed:number) {
  const rnd=random(seed),y=height(x,z)
  for(const s of [-1,1]) {
    const a=x+s*2.01
    g.box([.149,1.413,.232],[a,y+.696,z],p.larch,'timber',true)
    g.box([.359,.139,1.081],[a,y+.075,z],p.oak,'timber',true)
  }
  g.box([4.581,.183,.156],[x,y+1.224,z],p.larch,'timber',true)
  for(let i=0;i<7;i++) {
    if(rnd()<.16)continue
    const a=x-1.715+i*.575
    const h=1.68+rnd()*.468,lean=rnd()*.248-.114
    const tint=[p.red,p.azure,p.amber,p.cream,p.wine,p.teal][(i+seed)%6]
    g.damage.section({role:'fixture',strength:.487,hinge:[a,y+.013,z+.349],axis:[1,.143,lean],
      turn:1.583,slide:[.407*lean,.083,.696],seconds:.46,material:'wood'},()=>{
      for(const s of [-1,1]) {
        const base:XYZ=[a+s*.09,y+.044,z+.491]
        const top:XYZ=[a+s*.09+lean,y+h,z-.089]
        g.span(base,top,.147,.05,tint,'coat',true)
        g.span(top,plus(top,[0,.124,.094]),.146,.053,p.cream)
        for(const t of [.284,.476])g.box([.147,.128,.116],plus(mix(base,top,t),[0,0,.056]),p.ash,'rubber')
        for(const t of [.745,.82,.872])g.box([.149,.056,.054],mix(base,top,t),p.white,'coat',false,[-.264,0,0])
      }
      const foot:XYZ=[a+.225,y+.041,z+.382]
      g.pipe(foot,plus(foot,[0,1.467,-.303]),.021,p.ash,'iron',5)
      g.post(a+.225,z+.337,y+.181,.024,.064,p.ash,'rubber',6)
    })
  }
}

function snowbank(g:Block,x:number,z:number,w:number,d:number,h:number) {
  const rand=random((x+180)*62.5+z*79),y=height(x,z)
  const vertices:number[]=[],triangles:number[]=[]
  const n=14
  const samples:{a:XYZ;b:XYZ;c:XYZ}[]=[]
  const top:XYZ=[x,y+h,z]
  vertices.push(...top)
  for(let i=0;i<n;i++) {
    const a=i*TAU/n
    const point=(dilation:number,rise:number):XYZ=>[x+Math.cos(a)*w*dilation,y+rise*h,z+Math.sin(a)*d*dilation]
    const q={a:point(.87+rand()*.183,-.128),b:point(.731+rand()*.123,.293+rand()*.181),c:point(.169+rand()*.353,.742+rand()*.217)}
    samples.push(q)
    vertices.push(...q.a,...q.b,...q.c)
  }
  for(const [i,u] of samples.entries()){
    const k=(i+1)%n,v=samples[k]
    const a=1+i*3,b=1+k*3
    g.face([u.a,u.b,v.b,v.a],rand()<.4?0x9ca5a5:0xb8c3c6,'cement')
    g.face([u.b,u.c,v.c,v.b],0xd4dcdd)
    g.face([v.c,u.c,top],p.snow)
    triangles.push(a,a+1,b+1,a,b+1,b,a+1,a+2,b+2,a+1,b+2,b+1,b+2,a+2,0)
  }
  g.surface.mesh(new Float32Array(vertices),new Uint32Array(triangles),.644)
}

function parking(g:Block) {
  // Short pre-cast wheel stops buckle one by one at the end of each bay.
  for(const x of [-59.36,-56.1,-52.84,-49.58,-46.32,-43.06,-39.8,-36.54,-33.28,-30.02,-26.76,-23.5,-20.24]) {
    for(const z of [101.61,110.72])g.breakable([2.614,.261,.387],[x,54.143,z],'concrete',p.concrete)
  }
  for(const [x,z,n] of [[-58,31.61,8],[23.41,117.35,7],[79.12,102.23,1]]) {
    for(let i=0;i<n;i++) {
      const group=`Parking ${x}-${i}`
      const u=x+i*3.721
      for(const q of [-1,1])g.breakable([.149,1.141,.186],[u+1.641*q,54.581,z],'steel',p.steel,undefined,group)
      g.breakable([3.685,.374,.159],[u,54.841,z+.159],'wood',i%3?p.cream:p.red,undefined,group)
    }
  }
  for(const [x,z] of [[-26.622,94.747],[25.346,94.438],[-61.96,86.11],[56.645,108.43]]) {
    g.damage.section({role:'fixture',strength:1.381,hinge:[x,54,z],axis:east,turn:1.462,seconds:.841},()=>{
      g.post(x,z,53.917,3.324,.071,p.steel,'iron',8,true)
      g.box([1.27,1.491,.111],[x,56.471,z],p.cream,'coat',true)
      for(const s of [-1,1]) {
        g.box([1.148,1.365,.037],[x,56.472,z+.065*s],p.azure)
        g.text('P',[x,56.448,z+.092*s],.741,.945,p.white,scale(east,s))
      }
      g.box([1.78,.626,.144],[x,55.41,z],p.cream,'coat',true)
      g.text('A PAGAMENTO',[x,55.419,z+.086],1.557,.23,p.coal)
    })
  }
}

export function arrival(town:Estate,light:Illumination) {
  town.plan(-43.27,62.47,10.36,6.314)
  town.block('Biglietteria',-38,64,273,g=>{biglietteria(g,light);timetable(g)})
  town.block('Parcheggio',-8,99,289,parking)
  town.block('Sci',0,72,173,g=>{
    rack(g,-12.021,76.46,43)
    rack(g,12.12,76.327,47)
    rack(g,39.13,68.72,81)
    rack(g,-27.254,66.903,162)
  })
  town.block('Drifts',0,67,392,g=>{
    for(const [x,z,w,d,h] of [
      [-20.94,70.83,4.561,4.11,1.098],[13.318,67.386,4.736,4.114,1.376],
      [-50.862,72.519,4.194,2.617,.861],[28.71,72.244,4.142,3.232,1.338],[67.19,70.982,7.96,3.641,1.438],
      [-13.03,102.511,5.138,2.337,.893],[14.046,106.231,4.814,5.678,1.531],[-39.492,122.314,14.691,2.061,.751],
      [-61.862,44.212,5.091,9.811,1.81],[36.122,24.51,4.631,6.871,1.37],
    ])snowbank(g,x,z,w,d,h)
  })
  town.prop('auditor',[-44.494,54.974,63.481],3.08)
  town.prop('chair',[-40.913,54.606,62.292],-.361)
  town.prop('cone',[-2.622,54.473,82.619])
  town.prop('cone',[2.412,54.476,82.473])
  town.prop('cart',[-5.755,54.61,85.728],-.39)
  town.prop('stop',[-9.851,55.28,74.393],.185)
  town.prop('bin',[-54.155,54.794,83.701],-.173,0x405e56)
  town.prop('crate',[-31.129,54.701,61.473],.329)
  town.prop('drum',[-29.546,54.705,60.551],-.36,p.rust)
  town.prop('washer',[31.493,54.573,53.417],-.47)
  town.prop('container',[-44.713,55.369,105.893],Math.PI/2,p.teal)
  town.prop('tire',[-43.319,54.594,108.618],.907)
}
