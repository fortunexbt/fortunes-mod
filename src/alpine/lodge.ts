import { type Block, type Estate, letter } from '../district/estate'
import { random, TAU } from '../scenery/noise'
import { guard, stairs } from '../station/access'
import { east, north, plus, scale } from '../station/build'
import type { Finish } from '../station/finish'
import type { XYZ } from '../world-contract'
import { paint as p } from './plan'

const cx=55.4,cz=50.4
const west=34.7,eastWing=76.1,rear=34.2,front=66.6
const upper=58.6
const lateral:XYZ=[0,0,1]

// A double-height lobby is open to the mezzanine. Frosted kick panels and
// clear glass fracture separately. Two unglazed bays open onto the terrace.
function foyer(g:Block) {
  function facade(side:boolean,sign:number,count:number,step:number,door:number[]) {
    const group=side?'Hotel · terrace':'Hotel · lobby'
    const at=(d:number,y:number):XYZ=>side?[cx+sign*20.7,y,rear+d]:[west+d,y,cz+16.2*sign]
    const size=(span:number,h:number,thickness:number):XYZ=>side?[thickness,h,span]:[span,h,thickness]
    for(let i=0;i<=count;i++) {
      if((!side||i>0&&i<count)&&!(door.includes(i-1)&&door.includes(i))) {
        g.breakable([.216,4.14,.216],at(i*step,56.082),'steel',p.ash,undefined,group)
      }
      if(i===count||door.includes(i))continue
      const d=(i+.5)*step
      g.breakable(size(step-.25,.813,.174),at(d,54.421),'wood',p.larch,undefined,group)
      g.breakable(size(step-.244,3.271,.112),at(d,56.497),'glass',0x84a8ae,undefined,group)
    }
  }
  facade(false,1,12,3.45,[4])
  facade(false,-1,12,3.45,[6])
  facade(true,-1,9,3.6,[5,6])
  facade(true,1,9,3.6,[4])
  // Four slabs around the atrium and a guarded, open-sided stair.
  for(const [x,z,w,d] of [
    [cx,40.31,42.84,12.86],[cx,63.17,42.84,7.77],[37.16,53.01,6.41,12.54],[69.39,53.01,14.82,12.54],
  ])g.box([w,.461,d],[x,upper-.231,z],p.putty,'cement',true)
  stairs(g,[59.72,54,57.22],[59.72,upper,46.725],3.596)
  guard(g,[40.47,upper,46.661],[57.71,upper,46.661],p.larch)
  guard(g,[40.232,upper,46.782],[40.232,upper,59.327],p.larch)
  guard(g,[62.139,upper,46.754],[62.139,upper,59.327],p.larch)
  guard(g,[40.467,upper,59.396],[62.094,upper,59.396],p.larch)
  for(const x of [36.014,40.18,62.145,74.813])for(const z of [35.261,46.38,59.59,65.522]) {
    g.box([.552,8.096,.661],[x,58.004,z],p.stone,'cement',true)
    g.box([.723,.652,.826],[x,54.327,z],p.cocoa,'timber')
    g.box([.659,.216,.74],[x,57.993,z],p.amber)
  }
  for(const z of [36.47,43.939,61.692])for(let i=0;i<5;i++) {
    const x=38.266+i*8.395
    g.box([4.418,.149,.523],[x,58.076,z],p.ash)
    for(const s of [-1,1])g.box([4.045,.066,.132],[x,57.988,z+s*.136],p.white,'lamp')
  }
  for(const s of [-1,1]) {
    const z=cz+s*16.108
    g.box([41.51,3.39,.152],[cx,60.288,z],p.window,'lantern',true)
    g.box([41.85,.221,.313],[cx,59.286,z],p.larch,'timber')
    for(let i=0;i<13;i++)g.box([.186,3.519,.236],[west+3.45*i,60.303,z],p.ash)
    const x=cx+s*20.57
    g.box([.141,3.369,32.19],[x,60.288,cz],p.window,'lantern',true)
    g.box([.296,.194,32.58],[x,59.286,cz],p.larch)
    for(let i=0;i<=9;i++)g.box([.242,3.519,.178],[x,60.304,rear+3.6*i],p.ash)
  }
  // Old marble floor and worn carpet runner, both continuous through the doors.
  g.face([[west,54.018,front],[eastWing,54.018,front],[eastWing,54.018,rear],[west,54.018,rear]],0xb79e80,'cement')
  const runner=g.press.plate('Berber runner',272,781,(c,w,h)=>{
    c.fillStyle='#752b22'
    c.fillRect(0,0,w,h)
    for(let i=0;i<7;i++) {
      const t=6+i*4
      c.strokeStyle=['#a94937','#c08149','#edd89c','#923626'][i%4]
      c.lineWidth=2
      c.strokeRect(t,t,w-t*2,h-t*2)
    }
    const diamond=(cx:number,cy:number,r:number)=>{
      c.beginPath()
      for(let j=0;j<=4;j++)c.lineTo(cx+Math.cos(j*TAU/4)*r,cy+Math.sin(j*TAU/4)*r*1.12)
      c.stroke()
    }
    c.lineWidth=3
    for(let y=70;y<h-21;y+=80)for(let x=66;x<w-47;x+=70) {
      c.strokeStyle='#c6814d'
      diamond(x,y,30)
      diamond(x,y,15)
      c.strokeStyle='#e2c47a'
      diamond(x,y,5)
    }
  },1.35)
  g.put(runner,[50.166,54.034,59.35],4.131,13.78,p.white,east,north)
  const strip=g.press.plate('Terrazzo',256,256,(c,w,h)=>{
    c.strokeStyle='#a1866ac8'
    c.lineWidth=.76
    for(let i=0;i<=12;i++) {
      c.strokeRect(0,0,i*w/12,h)
      c.strokeRect(0,0,w,i*h/12)
    }
  },0)
  for(const x of [41.6,55.4,69.2])for(const z of [42.3,58.5])g.put(strip,[x,54.023,z],13.8,16.2,p.white,east,north)
}

function hotel(g:Block) {
  const rand=random(627)
  const wing=g.damage.section({role:'landmark',strength:10.85,hinge:[34.44,62.08,33.87],axis:[.32,0,-1],
    turn:.123,slide:[.612,-1.72,.34],material:'concrete',seconds:1.946},()=>{
    g.box([43.19,.416,34.036],[cx,62.142,cz],p.concrete,'cement',true)
    g.surface.box([41.391,7.45,32.413],[cx,66.06,cz])
    // Shaded balcony recesses. The dark panes sit behind real rails, shutters
    // and isolated warm windows instead of a flat repeated façade texture.
    for(const sign of [-1,1])for(const side of [false,true]) {
      const n=side?9:12,step=side?3.6:3.45
      const at=(d:number,y:number,f:number):XYZ=>side?[cx+sign*(20.7+f),y,rear+d]:[west+d,y,cz+sign*(16.2+f)]
      const beam=(d:number,y:number,f:number,w:number,h:number,t:number,tint:number,finish:Finish='timber',solid=false)=>{
        g.box(side?[t,h,w]:[w,h,t],at(d,y,f),tint,finish,solid)
      }
      for(let k=0;k<2;k++) {
        const y=62.36+3.691*k
        const w=n*step
        beam(w/2,y-.194,.868,w+3.432,.363,1.959,p.concrete,'cement',true)
        beam(w/2,y+.016,1.711,w+3.283,.072,.264,p.snow,'coat')
        beam(w/2,y+1.102,1.618,w+3.134,.136,.174,p.oak)
        beam(w/2,y+.191,1.618,w+3.134,.135,.13,p.oak)
        beam(w/2,y+.634,1.612,w+3.101,.739,.091,p.larch)
        beam(w/2,y+3.176,0,w,.943,.259,p.cocoa)
        for(let i=0;i<n;i++) {
          const d=(i+.5)*step,lit=rand()<.22
          const t=rand()<.4?p.larch:p.oak
          beam(d,y+1.412,-.023,step-.019,2.833,.217,lit?0xc38a4a:p.window,lit?'lamp':'window')
          beam(d-.324,y+1.476,.131,.094,2.856,.094,p.birch)
          beam(d+.584,y+1.82,.146,1.689,.079,.12,p.birch)
          beam(d-1.534,y+1.793,.213,.318,3.553,.564,t)
          if(rand()<.37)beam(d+.82,y+1.372,.156,1.244,2.758,.137,rand()<.66?p.larch:p.cocoa)
          for(let j=0;j<4;j++)beam(d-1.416+j*.926,y+.621,1.673,.129,1.018,.14,t)
          if(i%4===0)beam(d+.229,y+.679,1.77,1.677,.356,.24,p.fir)
        }
      }
    }
    return g.damage.current
  })
  g.damage.section({role:'landmark',strength:7.74,hinge:[cx,69.51,29.89],axis:[1,0,.105],
    turn:.255,slide:[1.1,-3.04,2.126],seconds:1.417,material:'wood'},()=>{
    wing.panes.push(g.damage.current)
    for(const s of [-1,1]) {
      const a:XYZ=[cx,81.29,cz],b:XYZ=[cx,69.639,cz+s*19.619]
      g.span(a,b,47.628,.746,p.oak,'timber',true)
      g.span(plus(a,[0,.672,0]),plus(b,[0,.654,0]),48.108,.583,p.snow,'coat',true)
      g.box([48.13,.221,.417],[cx,69.489,b[2]+s*.101],p.steel,'iron')
      for(let j=-9;j<=9;j++) {
        const x=cx+2.555*j
        g.span([x,80.983,cz],[x,69.052,b[2]],.228,.525,p.cocoa,'timber')
        if(j%2===0)g.span([x,69.054,b[2]],[x,66.673,cz+s*16.154],.19,.28,p.larch,'timber')
      }
      const x=cx+20.778*s
      const ends:XYZ[]=[[x,69.545,cz-18.497],[x,80.791,cz],[x,69.545,cz+18.497]]
      g.face(s>0?ends:ends.reverse(),p.larch,'timber')
      for(let j=-9;j<=9;j++) {
        const h=10.871-Math.abs(j)*1.047
        g.box([.22,h,.148],[x+.11*s,69.559+h*.5,cz+j*1.699],p.cocoa,'timber')
        if(Math.abs(j)<5) {
          const h2=h-3.586
          g.box([.123,h2,1.439],[x+.148*s,72.622+h2*.5,cz+j*1.699],p.window,'window')
        }
      }
      g.box([.312,2.158,26.288],[x+.311*s,71.337,cz],p.wine)
      g.text('B E L V E D E R E',[x+.499*s,71.337,cz],22.385,1.294,p.cream,scale(lateral,-s))
      for(const q of [-1,1])g.span([x+.243*s,69.356,cz+q*18.837],[x+.243*s,80.932,cz],.39,.621,p.cocoa,'timber')
    }
    for(const x of [39.34,68.456]) {
      g.box([1.748,6.756,1.622],[x,80.176,46.98],p.stone,'cement',true)
      g.box([2.048,.364,1.998],[x,83.495,46.98],p.ash)
      for(let i=0;i<2;i++)g.post(x-.446+i*.881,46.98,83.56,.84,.336,p.rust,'iron',9)
    }
  })
}

function checkIn(g:Block) {
  const x=50.02
  g.damage.section({role:'shed',strength:2.86,hinge:[x,54.01,51.58],axis:[1,0,0],turn:1.396,
    material:'wood',seconds:.727},()=>{
    g.box([10.724,1.136,1.163],[x,54.574,51.318],p.oak,'timber',true)
    g.box([10.999,.167,1.387],[x,55.167,51.318],p.birch,'timber',true)
    g.box([10.583,.123,.114],[x,54.152,51.948],p.cocoa)
    for(let j=-9;j<=9;j++)g.box([.072,.874,.068],[x+j*.546,54.656,51.915],p.larch,'timber')
    g.box([5.946,.674,.116],[x,54.707,52.017],p.teal)
    g.text('R I C E V I M E N T O',[x,54.725,52.086],4.863,.314,p.cream)
    const desk=g.press.plate('available rooms',328,177,(c,w,h)=>{
      c.fillStyle='#dbcda6'
      c.fillRect(0,0,w,h)
      c.strokeStyle='#6b2721'
      c.lineWidth=5
      c.strokeRect(6,6,w-12,h-12)
      letter(c,'CAMERE',43,29,245,36,'#6b2721')
      letter(c,'ESAURITE',26,81,276,66,'#6b2721')
    })
    g.box([1.032,.581,.13],[x,55.556,51.66],p.cocoa)
    g.put(desk,[x,55.556,51.734],.973,.529)
    g.post(51.614,51.73,55.259,.116,.176,p.ash,'iron')
    g.pipe([51.614,55.373,51.73],[51.614,55.467,51.73],.161,p.amber,'iron',10,.078)
  })
  const board=g.press.plate('keys',777,267,(c,w,h)=>{
    c.fillStyle='#4b261b'
    c.fillRect(0,0,w,h)
    const rnd=random(28)
    for(let k=0;k<4;k++)for(let j=0;j<12;j++) {
      const x=j*64+7,y=k*65+5
      c.fillStyle='#241710'
      c.fillRect(x,y,59,61)
      c.fillStyle='#cba56b'
      c.fillRect(x+8,y+5,43,16)
      letter(c,String(101+k*100+j),x+11,y+7,36,12,'#604421')
      if(rnd()<.42)continue
      c.fillStyle='#ceae69'
      c.fillRect(x+24,y+26,6,25)
      c.fillStyle=rnd()<.54?'#cb5132':'#397a67'
      c.fillRect(x+13,y+32,16,24)
    }
  })
  g.damage.section({role:'shed',strength:3.627,hinge:[x,54.02,47.42],axis:[1,0,.14],turn:-1.43,
    material:'wood',seconds:1.07},()=>{
    g.box([8.097,4.12,.683],[x,56.072,47.42],p.larch,'timber',true)
    g.put(board,[x,56.146,47.781],6.84,2.412)
    g.text('H O T E L    B E L V E D E R E',[x,57.681,47.791],6.667,.261,p.cream)
    for(const a of [-1,1])g.box([.081,3.813,.094],[x+3.752*a,56.112,47.776],p.amber)
  })
  // Pendant lobby lamp, hung in two concentric rows over the runner.
  g.damage.section({role:'shed',strength:1.611,hinge:[50,61.92,55.481],axis:[0,0,1],turn:.453,slide:[.11,-4.41,.2],seconds:.977},()=>{
    for(const r of [1.341,2.239]) {
      const y=58.09+r*.531
      for(let i=0;i<16;i++) {
        const a=i/16*TAU,b=a+TAU/16
        const x=50+r*Math.cos(a),z=55.481+r*Math.sin(a)
        g.pipe([x,y,z],[50+r*Math.cos(b),y,55.481+r*Math.sin(b)],.064,p.amber,'iron',6)
        g.post(x,z,y-.232,.637,.115,p.cream,'lamp',6)
        if(i%4===0)g.pipe([x,y,z],[50,61.968,55.481],.026,p.ash,'iron',5)
      }
    }
    g.surface.cylinder(2.281,1.381,[50,59.101,55.481])
  })
}

function reception(g:Block) {
  const sign=g.press.plate('Hotel wordmark',967,120,(c,w,h)=>{
    c.fillStyle='#702f24'
    c.fillRect(0,0,w,h)
    letter(c,'GRAND HOTEL',31,37,267,47,'#e7cc88','bold 100px Georgia')
    letter(c,'BELVEDERE',348,21,579,75,'#f4eacb','bold 100px Georgia')
    c.fillStyle='#c8995a'
    c.fillRect(319,14,4,91)
  },.48)
  g.damage.section({role:'shed',strength:4.71,hinge:[50.2,58.124,66.678],axis:[1,0,0],turn:.518,
    slide:[.087,-1.37,.29],seconds:.836,material:'wood'},()=>{
    g.box([16.434,.33,6.052],[50.2,58.662,69.014],p.larch,'timber',true)
    g.box([16.574,.331,6.221],[50.2,58.976,69.014],p.snow)
    g.box([16.759,1.883,.29],[50.2,58.944,72.052],p.cocoa,'timber',true)
    g.put(sign,[50.2,58.944,72.212],16.482,1.818)
    for(let j=0;j<5;j++)g.box([2.198,.161,.307],[44.194+j*3,58.478,69.671],p.cream,'lamp')
  })
  for(const x of [42.79,57.61]) {
    g.breakable([.42,4.426,.429],[x,56.226,70.976],'wood',p.oak)
    g.box([.831,.424,.835],[x,54.217,70.976],p.stone,'cement',true)
  }
  g.box([4.067,.316,.48],[50.242,57.925,66.728],p.wine)
  g.text('INGRESSO',[50.246,57.931,66.987],2.485,.189,p.cream)
  // Terrace furniture and the abandoned breakfast buffet.
  for(let i=0;i<5;i++) {
    const x=41.583+i*6.047
    g.breakable([3.698,.088,1.546],[x,59.485,40.068],'wood',p.birch)
    for(const s of [-1,1]) {
      g.breakable([.148,.863,1.133],[x+1.33*s,59.035,40.068],'wood',p.oak)
      g.breakable([3.337,.473,.44],[x,58.85,40.068+1.149*s],'wood',p.larch)
    }
  }
  for(const x of [66.151,71.17])for(const z of [45.21,52.271,59.72]) {
    g.breakable([2.926,.124,1.338],[x,54.878,z],'wood',p.birch)
    for(const d of [-1,1])g.breakable([.18,.814,.876],[x+d,54.419,z],'wood',p.oak)
  }
  for(const z of [48.641,52.775,56.909]) {
    g.breakable([1.483,2.347,3.81],[74.512,55.19,z],'brick',p.larch)
    g.breakable([1.549,.146,4.039],[74.512,56.422,z],'wood',p.cocoa)
  }
}

export function belvedere(town:Estate) {
  town.plan(cx,cz,43.73,34.23)
  town.block('Belvedere · tower',cx,cz,781,hotel)
  town.block('Belvedere · lobby',cx,cz,386,foyer)
  town.block('Belvedere · reception',cx,cz,272,g=>{checkIn(g);reception(g)})
  town.prop('foreman',[47.114,54.956,49.525],3.12)
  town.prop('monitor',[47.065,55.531,51.23],-.073)
  town.prop('chair',[48.28,54.605,49.228],1.921)
  town.prop('printer',[53.789,54.633,49.469],-.562)
  town.prop('watercooler',[52.32,54.896,48.98],1.919)
  town.prop('billiards',[46.882,54.537,58.524],1.467)
  town.prop('horse',[41.32,54.667,61.124],.285)
  town.prop('piano',[39.683,54.753,63.139],-2.614)
  town.prop('sofa',[41.584,54.611,56.907],1.456,0x844225)
  town.prop('sofa',[45.117,54.603,62.986],-2.621,0x475850)
  town.prop('chair',[67.742,54.605,58.286],1.321)
  town.prop('chair',[65.671,54.605,61.18],2.516)
  town.prop('bottle',[66.331,55.116,59.81],0,0x486254)
  town.prop('melon',[70.728,55.133,52.23])
  town.prop('fridge',[73.63,55.065,43.428],-1.479,0xd4caae)
  town.prop('auditor',[47.125,59.55,45.13],-2.71)
  town.prop('toilet',[63.03,59.073,38.44],.31)
}
