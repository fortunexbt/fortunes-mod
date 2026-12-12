import { type Block, type Estate, letter } from '../district/estate'
import { guard, stairs } from '../station/access'
import { mix, plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { paint as p } from './plan'

export const mastBase:XYZ=[53,.04,-86]
const top=44.4

function mast(g:Block) {
  const corner=(y:number,i:number):XYZ=>{
    const angle=Math.PI*2*i/3+.43
    const radius=3.46-2.57*Math.sqrt(y/top)
    return plus(mastBase,[radius*Math.cos(angle),y,radius*Math.sin(angle)])
  }
  g.damage.section({role:'landmark',strength:6.42,hinge:mastBase,axis:[-1,0,.118],turn:1.524,
    slide:[.42,.61,-1.7],seconds:2.68},()=>{
    const tower=g.damage.current
    for(let i=0;i<3;i++) {
      const foot=corner(0,i)
      g.box([1.62,1.56,1.66],plus(foot,[0,.73,0]),p.concrete,'cement',true)
      for(let j=0;j<12;j++) {
        const color=j%4<2?p.red:p.white
        const base=j*top/12,hi=(j+1)*top/12
        const a=corner(base,i),b=corner(base,i+1),c=corner(hi,i+1),d=corner(hi,i)
        const r=.291-j*.009
        g.span(a,d,r,r,color,'coat',true)
        g.span(a,b,.148,.164,color,'coat',true)
        g.span(a,c,.105,.106,color,'iron')
        g.span(b,d,.106,.106,color,'iron')
        g.box([r+.062,.331,r+.062],a,p.steel,'iron')
        if(j===0)g.span(a,c,.146,.139,p.red,'iron',true)
      }
      const guy=plus(mastBase,[24.63*Math.cos(i*2.15),0,-14.5+11.26*Math.sin(i*2.15)])
      g.damage.section({role:'rope',strength:.89},()=>{
        tower.panes.push(g.damage.current)
        for(const y of [22.2,37]){
          const head=corner(y,i)
          const mid=plus(mix(guy,head,.5),[0,-.753,0])
          g.pipe(guy,mid,.031,p.slate,'iron',5,.031,false)
          g.pipe(mid,head,.032,p.slate,'iron',5,.032,false)
          g.pipe(guy,mix(guy,mid,.071),.094,p.steel,'iron')
        }
      })
    }
    const p0=plus(mastBase,[0,top,0])
    g.pipe(p0,plus(p0,[0,7.23,0]),.286,p.slate,'iron',10,.113)
    for(let i=0;i<4;i++){
      const y=top+1.231+i*1.416
      g.pipe([50.96,y,-86],[55.03,y,-86],.082,p.steel)
      for(const s of [-1,1]) {
        const x=53+s*1.899
        g.post(x,-86,y-.41,.858,.104,i%2?p.red:p.white,'coat',8)
        g.post(x,-86,y+.43,.43,.031,p.slate)
      }
    }
    for(const y of [11.1,25.9,37,44.4]) {
      const radius=y===top?1.54:4.7-.077*y
      g.post(53,-86,y,.216,radius,p.slate,'iron',12,true)
      g.post(53,-86,y+.214,.14,radius+.032,p.red,'coat',12)
      for(let i=0;i<8;i++) {
        const ring=(j:number):XYZ=>[53+Math.cos(Math.PI*.25*j)*radius,y+1.289,-86+Math.sin(Math.PI*.25*j)*radius]
        g.span(ring(i),ring(i+1),.072,.072,p.steel,'iron')
        g.span(ring(i),plus(ring(i),[0,-.92,0]),.073,.073,p.steel,'iron')
      }
    }
    for(const [x,y,z,s] of [[51.2,28.46,-84.91,1],[54.39,17.92,-86.68,-1],[53.87,33.42,-86.04,-1]]) {
      const center:XYZ=[x,y,z]
      const tip=plus(center,[0,0,s*.841])
      g.pipe([53,y,-86],center,.168,p.steel,'iron')
      g.pipe(center,tip,.84,p.cream,'coat',16,1.351)
      g.pipe(tip,plus(tip,[0,0,s*.098]),1.331,p.alloy,'iron',16)
      g.pipe(tip,plus(tip,[0,0,s*.137]),1.187,p.cream,'coat',16)
      g.pipe(tip,plus(tip,[0,0,s*.19]),.349,p.red,'coat',9)
    }
    g.post(53,-86,51.57,.607,.219,p.red,'red')
    g.post(53,-86,52.18,1.611,.038,p.steel)
  })
  for(let i=0;i<3;i++) {
    const anchor=plus(mastBase,[24.63*Math.cos(i*2.15),.204,-14.5+11.26*Math.sin(i*2.15)])
    g.box([1.36,.528,1.138],anchor,p.concrete,'cement',true)
  }
}

function studio(g:Block) {
  const x=53,z=-73,w=15.48,d=11.4
  const group='Radio Campo'
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      g.box([.454,4.35,.476],[x+w*.5*s,2.18,z+d*.5*t],p.concrete,'cement',true)
      g.box([.513,.361,.537],[x+w*.5*s,.182,z+d*.5*t],p.brown)
    }
    for(let j=0;j<5;j++) {
      const zz=z+(j-2)*2.172
      const xx=x+w*.5*s
      if(j===3&&s===1)continue
      g.breakable([.233,1.254,2.147],[xx,.641,zz],'brick',p.clay,undefined,group)
      g.breakable([.123,2.037,2.144],[xx,2.313,zz],'glass',p.pane,undefined,group)
      g.breakable([.21,.691,2.143],[xx,3.713,zz],'wood',p.plaster,undefined,group)
    }
    for(let j=0;j<6;j++) {
      const xx=x+(j-2.5)*2.481
      const zz=z+d*.5*s
      if(s>0&&j===4)continue
      g.breakable([2.452,1.093,.261],[xx,.564,zz],'brick',p.brown,undefined,group)
      g.breakable([2.452,2.13,.263],[xx,2.196,zz],'brick',p.plaster,undefined,group)
      g.breakable([2.449,.751,.215],[xx,3.689,zz],'steel',p.cream,undefined,group)
      if(s<0||j===5)continue
      g.damage.section({role:'fixture',strength:1.09,hinge:[xx,1.115,zz+.281],axis:[1,0,0],turn:1.96,material:'wood'},()=>{
        g.box([2.37,2.192,.153],[xx,2.188,zz+.216],p.teal,'timber',true)
        for(let i=0;i<16;i++)g.box([2.174,.102,.107],[xx,1.22+i*.129,zz+.284],i%4?p.jade:p.teal,'timber',false,[-.27,0,0])
        for(const d of [-1,0,1])g.box([.102,2.216,.143],[xx+1.091*d,2.196,zz+.326],p.teal)
        g.box([2.493,.126,.31],[xx,1.041,zz+.229],p.cream,'cement')
      })
    }
  }
  g.damage.section({role:'shed',strength:6.82,hinge:[53,0,-73],axis:[0,0,1],turn:.176,slide:[.116,-3.117,.976],seconds:1.28},()=>{
    g.box([16.56,.566,12.33],[x,4.373,z],p.concrete,'cement',true)
    g.box([16.643,.147,12.519],[x,4.507,z],p.red)
    g.box([16.38,.326,2.517],[x,3.899,z+6.648],p.cream,'cement',true)
    const plate=g.press.plate('Radio Campo',948,132,(c,w,h)=>{
      c.fillStyle='#eee2bd'
      c.fillRect(0,0,w,h)
      c.fillStyle='#913521'; c.fillRect(734,0,214,h)
      letter(c,'RADIO CAMPO',18,12,692,105,'#26473e','900 italic 100px Barlow Condensed,sans-serif')
      letter(c,'99,8',756,26,168,79,'#fff2cb')
    })
    for(const xx of [47.36,56.74])g.box([.18,2.33,.16],[xx,5.63,-67.31],p.slate)
    g.box([12.72,1.968,.312],[52.096,5.98,-67.09],p.red,'coat',true)
    g.put(plate,[52.096,5.98,-66.921],12.51,1.768)
    g.box([11.47,.141,.174],[52.096,6.994,-66.734],p.cream,'lamp')
    g.text('FUORI ONDA DAL 1996',[56.071,3.896,-65.086],2.852,.221,p.red)
    g.glow(52.46,-65.91,10.36,6.873,true)
    for(const s of [-1,1]) {
      const a=56.39+s*1.86
      g.box([3.068,1.31,1.934],[a,5.309,-76.13],p.slate,'iron',true)
      for(let j=0;j<11;j++)g.box([2.834,.076,.146],[a,4.804+j*.103,-75.16],p.alloy,'iron')
      g.box([3.126,.13,2.121],[a,5.982,-76.13],p.steel,'iron')
    }
    guard(g,[60.991,4.659,-67.72],[60.991,4.659,-78.79],p.red)
    guard(g,[45.06,4.659,-78.918],[60.96,4.659,-78.918],p.red)
  })
  stairs(g,[42.576,0,-62.312],[42.576,4.656,-73.72],2.915)
  g.box([3.94,.388,4.99],[42.893,4.462,-76.197],p.stone,'cement',true)
  for(const a of [41.38,44.36])g.box([.232,4.38,.27],[a,2.196,-77.87],p.slate,'iron',true)
  guard(g,[41.146,4.656,-73.64],[41.146,4.656,-78.56])
  guard(g,[41.19,4.656,-78.57],[44.887,4.656,-78.57])
}

function mixer(g:Block) {
  g.damage.section({role:'fixture',strength:1.83,hinge:[50,.07,-74],axis:[1,.11,0],turn:1.41},()=>{
    for(const x of [47.58,52.42])g.box([.26,.841,1.36],[x,.424,-74],p.teal,'iron',true)
    g.box([5.56,.147,1.644],[50,.87,-74],p.wood,'timber',true)
    g.box([4.76,.286,1.04],[50,1.107,-74.18],p.slate,'iron',true,[-.161,0,0])
    for(let i=0;i<19;i++){
      const x=47.83+i*.236,z=-74.016+Math.sin(i*3.661)*.13
      g.box([.152,.107,.079],[x,1.341,z],i%5?p.white:p.red)
      g.post(x,-74.426,1.24,.104,.062,p.teal,'coat',6)
      g.box([.137,.044,.052],[x,1.264,-73.734],i%7?p.ochre:p.jade,'lamp')
    }
    g.box([1.138,.46,.165],[50,1.635,-74.781],p.ink)
    g.text('IN ONDA',[50,1.641,-74.689],.976,.224,p.red)
    for(const x of [48.19,51.811]) {
      g.pipe([x,1.24,-74.49],[x,1.76,-74.37],.041,p.slate)
      g.pipe([x,1.76,-74.37],[x+.293,1.829,-73.652],.034,p.steel)
      g.pipe([x+.292,1.822,-73.652],[x+.311,1.799,-73.415],.112,p.ink,'rubber')
    }
  })
}

export function relay(area:Estate) {
  area.plan(53,-73,16.56,12.33,'bar')
  area.plan(53,-86,6.331,6.341,'tower')
  area.block('Radio Campo',53,-79,636,g=>{
    mast(g)
    studio(g)
    mixer(g)
  },56)
  area.prop('chair',[50,.579,-72.461],.12)
  area.prop('printer',[59.441,.603,-76.943],.617)
  area.prop('sofa',[53.612,.627,-77.198],.105,0x985442)
}
