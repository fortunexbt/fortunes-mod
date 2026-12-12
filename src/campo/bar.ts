import { type Block, type Estate, letter } from '../district/estate'
import { random, TAU } from '../scenery/noise'
import { Batch, east, north, plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { paint as p } from './plan'

const x=67
function servingRoom(g:Block) {
  const put=g.breakable
  const group='Vetrina del bar'
  const front=10.14,back=-2.24
  g.box([22.74,.16,12.64],[x,-.013,3.951],p.stone,'cement',true)
  const terrazzo=g.press.plate('graniglia',777,451,(c,w,h)=>{
    const rand=random(3287)
    c.fillStyle='#d5c7ab'
    c.fillRect(0,0,w,h)
    for(let i=0;i<14870;i++){
      c.fillStyle=['#7b6952','#998e79','#927767','#fff1d2','#473f32','#e6d9c2'][i%6]
      c.fillRect(rand()*w,rand()*h,rand()*1.7+.51,rand()*1.74+.38)
    }
    c.fillStyle='#405753'
    for(let i=0;i<2;i++) {
      const d=9+11*i
      c.fillRect(d,d,w-2*d,i?1.8:6)
      c.fillRect(d,h-d-6,w-2*d,i?1.8:6)
      c.fillRect(d,d,i?1.8:6,h-2*d)
      c.fillRect(w-d-6,d,i?1.8:6,h-2*d)
    }
  },.37)
  g.put(terrazzo,[67,.073,3.951],22.51,12.41,p.white,east,north)
  for(const s of [-1,1]) {
    const xx=x+s*11.2
    for(let i=0;i<5;i++){
      const z=back+1.238+i*2.476
      if(i===3&&s<0)continue
      put([.263,.82,2.447],[xx,.492,z],'brick',p.clay,undefined,group)
      put([.145,2.4,2.45],[xx,2.131,z],i<2?'wood':'glass',i<2?p.cream:p.pane,undefined,group)
      put([.269,.89,2.446],[xx,3.803,z],'steel',p.teal,undefined,group)
    }
    for(let i=0;i<6;i++)put([.272,4.29,.116],[xx,2.19,back+i*2.476],'steel',p.alloy,undefined,group)
  }
  for(let i=0;i<10;i++) {
    const a=55.8+2.24*(i+.5)
    put([2.211,3.282,.28],[a,1.722,back],'brick',i%3?p.plaster:p.cream,undefined,group)
    put([2.211,.907,.26],[a,3.831,back],'glass',p.pane,undefined,group)
    if(i===3||i===4) {
      put([2.11,1.262,.187],[a,3.602,front],'glass',p.pane,undefined,group)
      put([2.214,.176,.248],[a,2.851,front],'steel',p.teal,undefined,group)
      continue
    }
    put([2.107,.688,.247],[a,.422,front],'brick',p.brown,undefined,group)
    put([2.11,2.49,.129],[a,2.035,front],'glass',p.pane,undefined,group)
    put([2.113,.133,.206],[a,3.373,front],'steel',p.cream,undefined,group)
    put([2.107,.777,.162],[a,3.857,front],'glass',p.pane,undefined,group)
  }
  for(let i=1;i<=9;i++){
    if(i===4)continue
    put([.113,4.18,.216],[55.8+2.24*i,2.166,front],'steel',p.teal,undefined,group)
  }
}

function canopy(g:Block) {
  for(const s of [-1,1]) {
    const at=(d:number,z:number,rise=0):XYZ=>[x+s*d,4.96+d*.116+rise,z]
    const axis:XYZ=[0,0,s]
    g.damage.section({role:'shed',strength:6.14,hinge:at(7.7,4.25),axis,turn:.24,slide:[.28*s,-4.42,.51],
      seconds:1.425,material:'concrete'},()=>{
      for(const z of [-1.34,11.89]) {
        const foot:XYZ=[x+s*8.46,.06,z]
        for(const tip of [4.57,13.83])g.span(foot,at(tip,z,-.247),.474,.453,p.cream,'cement',true)
        g.box([1.13,.53,.772],plus(foot,[0,.236,0]),p.stone,'cement',true)
        g.box([1.177,.136,.774],plus(foot,[0,.598,0]),p.teal)
      }
      g.span(at(0,4.65),at(15.47,4.65),20.31,.409,p.plaster,'cement',true)
      for(let j=0;j<14;j++) {
        const z=-5.14+j*1.49
        g.span(at(.12,z,-.248),at(15.34,z,-.248),.152,.129,p.wood,'timber')
        g.span(at(.14,z,.236),at(15.34,z,.236),.072,.075,p.steel,'iron')
      }
      for(const z of [-5.59,14.85]) {
        g.span(at(0,z),at(15.52,z),.313,.839,p.red)
        g.span(at(0,z,-.377),at(15.52,z,-.377),.338,.164,p.white)
        g.span(at(0,z,.314),at(15.52,z,.314),.336,.08,p.orange)
        g.span(at(0,z,-.243),at(15.52,z,-.243),.324,.056,p.lemon,'lamp')
      }
      g.box([.328,.876,20.78],at(15.49,4.65),p.red)
      g.box([.336,.149,20.83],at(15.49,4.65,-.374),p.cream)
      g.box([.312,.716,12.61],at(11.18,3.91,-1.621),p.teal)
      for(const z of [-2.26,10.135]){
        g.box([11.26,.387,.355],[x+s*5.6,4.423,z],p.teal)
        const a:XYZ=[x,4.52,z],b:XYZ=[x+s*11.22,4.52,z]
        const pane=[a,b,at(11.22,z,-.223),at(0,z,-.223)]
        g.face((z>0)===(s>0)?pane:pane.reverse(),p.olive)
        for(let i=0;i<10;i++)g.box([.074,.34+1.29*i/10,.371],at((i+.5)*1.12,z,-.309-.064*i),p.wood,'timber')
      }
      for(const d of [4,10])for(const z of [1.32,7.86,13.27]){
        g.box([.213,.112,2.48],at(d,z,-.353),p.slate)
        g.box([.175,.062,2.37],at(d,z,-.436),p.white,'lamp')
        g.glow(x+s*d,z,6.81,5.87,true)
      }
      if(s>0) {
        for(const d of [2.41,12.81])g.post(x+d,14.31,5.18,3.38,.096,p.slate)
        const title=g.press.plate('Bar Folle',995,213,(c,w,h)=>{
          c.fillStyle='#f0e2bd'
          c.fillRect(0,0,w,h)
          c.strokeStyle='#9f361f'
          c.lineWidth=7
          c.strokeRect(12,12,w-24,h-24)
          letter(c,'BAR',41,52,279,112,'#2d4d40','900 100px Barlow Condensed, sans-serif')
          letter(c,'Folle',355,22,537,149,'#a8361d','italic bold 100px Georgia, serif')
          c.fillStyle='#a8361d'
          c.beginPath()
          c.moveTo(331,194);c.lineTo(944,178);c.lineTo(361,175);c.fill()
        },.64)
        g.box([12.941,2.783,.364],[74.1,7.969,14.42],p.brown,'iron',true)
        g.put(title,[74.1,7.968,14.612],12.76,2.686)
        g.glow(74.2,15.2,9.3,4.28,true)
      } else {
        for(const d of [4.26,8.52,12.78]) {
          g.post(x-d,4.28,5.03+d*.116,1.09,.284,p.steel,'iron')
          g.post(x-d,4.28,6.018+d*.116,.196,.53,p.ink,'iron')
        }
        g.text('PANINI    ·    GELATI    ·    CAFFÈ',[60.13,4.43,10.328],7.96,.278,p.cream)
      }
    })
  }
}

function espresso(g:Block) {
  const a=68.58,z=2.49,high=1.215
  g.damage.section({role:'fixture',strength:2.81,hinge:[a,.092,z-.571],axis:[1,0,0],turn:-1.394,material:'wood'},()=>{
    g.box([10.2,1.07,1.24],[a,.608,z],p.walnut,'timber',true)
    for(let i=0;i<57;i++)g.box([.138,.825,.093],[a+(i-28)*.173,.574,z+.64],i%4?p.wood:p.walnut,'timber')
    g.box([10.67,.147,1.573],[a,high-.077,z],p.cream,'cement',true)
    g.box([10.61,.045,1.55],[a,high+.008,z],p.stone,'iron')
    g.pipe([a-5.032,.22,z+.87],[a+5.034,.22,z+.87],.041,p.ochre)
    for(let i=-2;i<=2;i++)g.pipe([a+i*2.34,.22,z+.84],[a+i*2.34,.22,z+.61],.035,p.ochre)
    const b=a-2.941
    g.shell([b,1.315,z],1.45,.144,.823,.076,p.alloy,'iron')
    g.box([1.372,.463,.404],[b,1.564,z-.162],p.red,'coat',true)
    g.shell([b,1.817,z],1.491,.217,.826,.07,p.red)
    g.shell([b,1.933,z],1.438,.063,.76,.048,p.alloy,'iron')
    for(let j=0;j<17;j++)g.box([.047,.031,.298],[b+(j-8)*.076,1.393,z+.229],p.slate,'iron')
    for(const s of [-1,1]) {
      const x=b+s*.358
      g.post(x,z+.229,1.64,.114,.139,p.alloy,'iron')
      g.pipe([x,1.641,z+.259],[x+s*.143,1.614,z+.558],.034,p.ink)
      for(let i=-2;i<=2;i++)g.box([.061,.026,.018],[x+i*.081,1.819,z+.424],i===2?p.lemon:p.cream,'lamp')
      g.pipe([b+s*.663,1.727,z+.168],[b+s*.814,1.466,z+.43],.024,p.steel)
    }
    for(let j=0;j<7;j++){
      const y=j<4?1.967:high+.033
      const x=j<4?b+(j-1.6)*.271:b-1.321-.267*(j-4)
      g.post(x,z+.129,y,.031,.137,p.white,'coat',12)
      g.pipe([x,y+.031,z+.129],[x,y+.165,z+.129],.069,p.cream,'coat',12,.102)
      g.post(x,z+.129,y+.163,.006,.087,p.walnut,'timber',12)
      g.box([.068,.064,.043],[x+.094,y+.101,z+.129],p.cream)
    }
    g.box([1.238,.57,.662],[a+3.46,1.54,z-.093],p.teal,'coat',true)
    g.box([1.112,.384,.078],[a+3.46,1.563,z+.241],p.ink)
    g.text('CASSA',[a+3.46,1.56,z+.29],.84,.209,p.lemon)
  })

  const price=g.press.plate('Listino',685,362,(c,w,h)=>{
    c.fillStyle='#28443d'
    c.fillRect(0,0,w,h)
    c.strokeStyle='#e3d9b8'
    c.lineWidth=3
    c.strokeRect(9,9,w-18,h-18)
    letter(c,'LISTINO',29,28,193,39,'#f1deb2')
    const rows=[['Caffè espresso','1,10'],['Cappuccino','1,50'],['Panino con porchetta','4,50'],['Consigli non richiesti','gratis']]
    for(const [j,row] of rows.entries()) {
      letter(c,row[0],31,88+j*62,19.5*row[0].length,31,'#ebe1ce')
      letter(c,row[1],536,88+j*62,113,31,'#f4cd70')
      c.fillStyle='#d3b99a85'
      c.fillRect(35,130+j*62,605,1)
    }
  })
  g.damage.section({role:'fixture',strength:2.67,hinge:[68.6,.09,-1.26],axis:[1,0,0],turn:1.47,material:'wood'},()=>{
    g.box([10.21,3.24,.317],[a,1.702,-1.801],p.walnut,'timber',true)
    for(const s of [-1,1]) {
      const x=a+s*3.47
      for(const level of [1.13,1.86,2.59]){
        g.box([2.925,.091,.444],[x,level,-1.49],p.wood,'timber',true)
        for(let j=0;j<8;j++){
          const xx=x+(j-3.5)*.352
          const color=[p.brown,p.teal,p.ochre,p.lemon][j%4]
          g.post(xx,-1.441,level+.053,.261,.087,color,'coat',6)
          g.post(xx,-1.441,level+.315,.134,.034,color,'coat',6)
          g.post(xx,-1.441,level+.134,.114,.089,p.cream,'coat',6)
        }
      }
    }
    g.put(price,[a,2.032,-1.628],3.964,2.074)
    g.box([10.44,.151,.91],[a,3.47,-1.382],p.teal)
    g.box([9.779,.063,.131],[a,3.382,-1.17],p.cream,'lamp')
    g.glow(a,1.26,8.48,4.921,true)
  })
}

function terrace(g:Block,x:number,z:number,color:number) {
  const peak:XYZ=[x,3.084,z]
  const at=(t:number,d:number,h:number):XYZ=>[x+Math.cos(t)*d,h,z+Math.sin(t)*d]
  g.damage.section({role:'fixture',strength:1.73,hinge:[x,.09,z],axis:[1,0,.32],turn:1.26},()=>{
    g.post(x,z,0,.133,.59,p.concrete,'cement',12,true)
    g.post(x,z,.13,3.09,.057,p.alloy,'iron',8,true)
    g.post(x,z,.764,.095,.934,p.cream,'coat',18,true)
    g.post(x,z,.709,.056,.941,color,'coat',18)
    const hull=new Batch()
    for(let i=0;i<16;i++){
      const a=i/16*TAU,b=(i+1)/16*TAU
      const tint=i%2?p.cream:color
      const q=at(a,2.126,2.469),r=at(b,2.126,2.469)
      g.face([peak,r,q],tint)
      hull.polygon([peak,r,q],tint)
      g.face([peak,q,r],tint,'coat',.631)
      g.pipe(plus(peak,[0,-.093,0]),q,.018,p.alloy,'iron',5)
      const hem=[q,r,at(b,2.126,2.28),at((a+b)*.5,2.083,2.207),at(a,2.126,2.28)]
      g.face(hem,tint)
      g.face(hem.slice().reverse(),tint,'coat',.67)
    }
    g.surface.mesh(new Float32Array(hull.pos),new Uint32Array(hull.indices))
    g.post(x,z,3.09,.22,.076,color,'coat')
  })
  for(let i=0;i<3;i++) {
    const t=i*TAU/3+.21
    const a=at(t,1.48,0)
    g.damage.section({role:'fixture',strength:.52,hinge:a,axis:[Math.sin(t),0,-Math.cos(t)],turn:1.39},()=>{
      g.post(a[0],a[2],.013,.071,.241,p.slate,'iron',10)
      g.post(a[0],a[2],.04,.473,.062,p.alloy,'iron',8,true)
      g.post(a[0],a[2],.508,.138,.312,color,'coat',12,true)
    })
  }
}

function marker(g:Block) {
  const x=52.48,z=24.51
  g.damage.section({role:'fixture',strength:3.26,hinge:[x,0,z],axis:[0,0,.961],turn:1.438,seconds:1.32},()=>{
    for(const a of [-.56,.56]){
      g.post(x+a,z,0,10.68,.125,p.teal,'iron',10,true)
      g.box([.54,.497,.626],[x+a,.247,z],p.stone,'cement',true)
    }
    g.shell([x,7.657,z],2.362,6.266,.513,.172,p.red,'coat',0,true)
    g.shell([x,7.657,z+.264],2.154,6.021,.057,.12,p.brown)
    for(const [j,s] of ['B','A','R'].entries())g.text(s,[x,9.558-1.913*j,z+.307],1.573,1.584,p.cream)
    g.box([2.81,.61,.574],[x,4.116,z],p.teal,'coat',true)
    g.text('SEMPRE APERTO',[x,4.132,z+.296],2.547,.342,p.white)
    g.box([2.622,.082,.644],[x,10.847,z],p.cream,'lamp')
    g.box([2.67,1.03,.413],[x,2.703,z],p.cream,'coat',true)
    g.text('ESCLUSO IL GIOVEDÌ',[x,2.701,z+.217],2.362,.41,p.red)
    g.glow(x,z,5.68,5.93,true)
  })
}

export function espressoBar(area:Estate) {
  area.plan(x,4.65,31,20.46,'bar')
  area.block('Bar Folle',x,6,412,g=>{
    servingRoom(g)
    canopy(g)
    espresso(g)
    marker(g)
    terrace(g,56.67,18.3,p.red)
    terrace(g,74.62,19.32,p.teal)
    terrace(g,69.07,19.42,p.red)
    for(const s of [-1,1]) {
      const cx=x+s*8.31
      g.damage.section({role:'fixture',strength:1.37,hinge:[cx,.113,6.17],axis:[1,0,.23],turn:1.37,material:'wood'},()=>{
        g.box([3.66,.111,1.162],[cx,.856,6.17],p.wood,'timber',true)
        for(const d of [-1,1]){
          g.box([.142,.747,.96],[cx+d*1.49,.438,6.17],p.slate,'iron',true)
          g.box([3.66,.137,.58],[cx,.534,6.17+d*.973],p.teal,'timber',true)
          g.box([3.66,.632,.16],[cx,.863,6.17+d*1.242],p.teal,'timber',true)
        }
      })
    }
  },12)
  area.prop('auditor',[69.869,1.017,4.54],-.117)
  area.prop('fridge',[76.336,1.091,-.922],.143,0x597c69)
  area.prop('cart',[82.19,.562,7.971],1.726)
  area.prop('billiards',[65.28,.487,22.781],.117)
  area.prop('vending',[73.615,1.001,12.693],3.54)
  area.prop('football',[61.44,.184,23.529])
  area.prop('standee',[63.724,.964,13.66],2.985)
  area.prop('bottle',[68.522,1.424,2.938],0,0x426044)
  area.prop('bottle',[56.116,1.056,18.522],0,0x795522)
  area.prop('bottle',[56.287,1.056,18.884],0,0x485c36)
  area.prop('bottle',[75.07,1.056,19.013],0,0x4e6f4a)
  area.prop('wagon',[58.6,.745,33.254],.158,0x8c4a32)
  area.prop('bin',[78.45,.793,-6.94],-.27,0x59645b)
  area.prop('melon',[75.8,1.179,6.071])
}
