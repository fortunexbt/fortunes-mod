import { type Block, type Estate, letter } from '../district/estate'
import { guard, stairs } from '../station/access'
import { east, mix, north, plus, v } from '../station/build'
import type { XYZ } from '../world-contract'
import { height, paint as p, piste } from './plan'

// Integrated smoothstep gives the run-in a continuous grade at both
// transitions. Wheels can stay on the deck even at the bottom of the dip.
function curve(s:number,length:number) {
  const t=Math.max(0,Math.min(1,s/length))
  return length*t**3*(1-.5*t)+Math.max(0,s-length)
}
export function inrun(z:number) {
  const d=21-z
  return 99-.873*(curve(d,26)-curve(d-76,36))+.161*curve(d-82,30)
}
export function shortJump(z:number) {
  const t=Math.max(0,Math.min(1,(19-z)/45))
  return piste(z)+.014+1.44*t*t*(3-2*t)+.01015*Math.max(0,-20-z)**2
}

function launch(g:Block,high:boolean) {
  const x=high?25:0
  const w=high?6.14:5.74
  const y=high?inrun:shortJump
  const top=high?21:19,last=high?-91:-56
  const bridges=high?8:5
  const interval=(last-top)/bridges
  const at=(u:number,z:number,rise=0):XYZ=>[x+u,y(z)+rise,z]
  for(let i=0;i<bridges;i++) {
    const near=top+interval*i,far=near+interval,mid=(near+far)/2
    const base=height(x,mid)
    const drop=Math.max(.31,y(mid)-base)
    const angle=(i%2===0?1:-1)*Math.min(.24,drop*.067)
    g.damage.section({role:'shed',strength:high?7.46:4.29,material:'concrete',
      hinge:at(0,mid),slide:[.13,-drop+.17,.06],axis:[.81,.06,.22],turn:angle,seconds:1.04+drop*.019},()=>{
      const section=g.damage.current
      const verts:number[]=[],triangles:number[]=[]
      const marks=[-w,-w+.41,w-.41,w]
      for(let j=0;j<=7;j++) {
        const a=near+j*interval/7,b=near+(j+1)*interval/7
        const n=verts.length/3
        verts.push(...at(-w,a),...at(w,a))
        if(j===7)break
        triangles.push(n,n+1,n+2,n+1,n+3,n+2)
        for(let l=0;l<3;l++) {
          const u=marks[l],q=marks[l+1]
          const tone=l===1?(high?p.snow:0xb8c3c6):i%2===0?p.red:p.white
          g.face([at(u,a),at(q,a),at(q,b),at(u,b)],tone)
        }
        g.face([at(-w,b,-.64),at(w,b,-.64),at(w,a,-.64),at(-w,a,-.64)],p.stone,'cement',.76)
        for(const s of [-1,1]) {
          const u=w*s
          const edge=[at(u,a),at(u,a,-.64),at(u,b,-.64),at(u,b)]
          g.face(s>0?edge:edge.reverse(),p.putty,'cement')
          const q=s*(high?1.06:2.931)
          g.face([at(q-.089,a,.017),at(q+.089,a,.017),at(q+.089,b,.017),at(q-.089,b,.017)],
            high?p.ice:(j<5?p.white:p.steel))
        }
      }
      g.surface.mesh(new Float32Array(verts),new Uint32Array(triangles),high?.399:.574)
      if(i===bridges-1) {
        g.face([at(-w,far),at(w,far),at(w,far,-.64),at(-w,far,-.64)],p.red)
        g.box([2*w,.093,.149],at(0,far,-.06),p.amber)
      }
      for(const s of [-1,1]) {
        const u=(w-.168)*s
        for(let j=0;j<3;j++) {
          const a=near+j*interval/3,b=a+interval/3
          const from=at(u,a),to=at(u,b)
          g.damage.section({role:'fixture',strength:1.11,hinge:from,axis:v(to).sub(v(from)).toArray(),
            turn:-s*1.41,seconds:.49,material:'wood'},()=>{
            section.panes.push(g.damage.current)
            for(const z of [a,(a+b)*.5]){
              g.box([.149,1.158,.148],at(u,z,.474),p.teal,'iron')
              g.box([.198,.123,.197],at(u,z,1.067),j?p.white:p.red)
            }
            const tone=(j+i)%2?p.cream:p.red
            g.span(at(u,a,.957),at(u,b,.957),.161,.177,tone,'timber',true)
            g.span(at(u,a,.362),at(u,b,.362),.123,.514,high?p.oak:p.ash,'timber',true)
          })
        }
        if(drop<.91)continue
        const u2=(w-1.912)*s
        const ground=height(x+u2,mid)-.61
        const c=at(u2,mid,-.848)
        if(ground<c[1]) {
          const offset=(i%2?1:-1)*Math.min(3.289,drop*.108)
          const foot:XYZ=[x+u2+s*.79,ground,mid+offset]
          g.span(foot,c,.912,1.08,p.concrete,'cement',true)
          g.box([1.98,.817,2.371],plus(foot,[0,.567,0]),p.stone,'cement',true)
          if(high) {
            g.span(c,at(s*w*.847,near,-.67),.191,.323,p.teal,'iron')
            g.span(c,at(s*w*.847,far,-.67),.191,.323,p.teal,'iron')
            g.span(mix(foot,c,.67),at(-u2,mid,-1.34),.288,.362,p.steel,'iron')
          }
        }
      }
      if(drop>.94)g.box([2*w-.33,.81,1.127],at(0,mid,-.924),p.concrete,'cement',true)
    })
  }
}

// A landing every five metres, with offset flights that leave the tower's
// lower arches open for cars. The top landing shares the start deck.
function tower(g:Block) {
  const x=25
  const legs=[20.51,29.52]
  for(const a of legs)for(const z of [23.38,36.57]){
    const s=a<x?-1:1,sign=z<30?-1:1
    const from:XYZ=[a-s*1.23,53.42,z+sign*2.35]
    const end:XYZ=[a,98.556,z]
    g.span(from,end,1.45,1.981,p.concrete,'cement',true)
    g.box([3.604,1.376,3.951],plus(from,[0,.876,0]),p.stone,'cement',true)
    for(const t of [.032,.313,.604,.866]){
      const mid=mix(from,end,t)
      g.box([1.661,.278,2.185],mid,p.red)
      if(s>0)g.span(plus(mid,[0,.54,0]),[x*2-mid[0],mid[1]+.54,mid[2]],.84,.891,p.stone,'cement',true)
    }
  }
  g.box([12.83,1.017,23],[25,98.4915,32.5],p.concrete,'cement',true)
  g.box([3.074,1.033,19.84],[17.045,98.4835,34.073],p.concrete,'cement',true)
  g.box([3.092,1.033,8.47],[13.977,98.4835,39.762],p.concrete,'cement',true)
  guard(g,[15.594,99,24.34],[15.594,99,35.452],p.red)
  g.box([6.137,1.039,3.153],[15.516,98.48,22.58],p.concrete,'cement',true)
  for(const i of [0,1,2,3,4,5,6,7,8]) {
    const low=54+5*i,high=low+5
    const x=i%2===0?14.011:17.09
    const z=i%2===0?35.632:24.184,to=59.816-z
    stairs(g,[x,low,z],[x,high,to],2.713)
    if(i===8)continue
    const out=i%2===0?-1:1
    g.box([6.125,.366,3.16],[15.516,high-.183,to+out*1.536],p.stone,'cement',true)
    guard(g,[12.501,high,to+out*3.017],[18.532,high,to+out*3.017],p.red)
  }
  for(const a of [12.49,18.483])for(const z of [21.289,38.421]) {
    g.box([.346,45.55,.342],[a,76.52,z],p.teal,'iron',true)
    for(let i=0;i<9;i++) {
      const low=54+5*i
      if(a<13)g.span([a,low,z],[a,low+5,59.71-z],.139,.148,p.steel,'iron')
      if(z>30&&i%2===0)g.span([a,low,z],[30.97-a,low+5,z],.112,.113,p.ash,'iron')
    }
  }
  guard(g,[12.528,99,21.13],[12.528,99,43.866],p.red)
  guard(g,[12.562,99,21.146],[18.862,99,21.146],p.red)
  guard(g,[12.56,99,43.862],[31.26,99,43.862],p.red)
  guard(g,[31.239,99,21],[31.239,99,43.813],p.red)
  g.damage.section({role:'shed',strength:3.37,hinge:[25,93.413,38.08],axis:[1,0,0],turn:1.378,
    slide:[.21,-39.18,7.77],seconds:2.19},()=>{
    g.box([11.447,7.8,.634],[25,89.51,38.08],p.ash,'iron',true)
    g.box([11.631,.208,.931],[25,93.497,38.08],p.snow)
    const board=g.press.plate('timing',704,474,(c,w,h)=>{
      c.fillStyle='#242624'
      c.fillRect(0,0,w,h)
      c.fillStyle='#992a19'
      c.fillRect(0,0,w,118)
      letter(c,'K 90',24,23,204,82,'#e5e0d0')
      letter(c,'V A L  B R I N A',301,38,372,45,'#f1e4ce')
      letter(c,'Nº',35,153,83,44,'#e4d4b8')
      letter(c,'DISTANZA',174,153,277,44,'#e4d4b8')
      letter(c,'VOTO',497,153,158,44,'#e4d4b8')
      for(let j=0;j<2;j++) {
        c.fillStyle='#0d100e'
        c.fillRect(21,224+j*106,655,98)
        const row=j?['22','000.0','0.0']:['21','084.5','8.6']
        for(let i=0;i<3;i++)letter(c,row[i],[38,161,509][i],243+j*106,[77,282,149][i],64,'#e6a650','bold 100px Courier New')
      }
      c.fillStyle='#2c1e138e'
      for(let y=223;y<430;y+=6)c.fillRect(22,y,656,2)
    },.92)
    g.put(board,[25,89.51,38.414],11.13,7.429)
    for(const x of [19.25,30.75])g.box([.298,8.313,.481],[x,89.581,38.025],p.ash,'iron')
  })
  g.box([9.531,1.409,.281],[25,59.394,40.46],p.red,'coat',true)
  g.text('T R A M P O L I N O',[25,59.437,40.615],8.485,.778,p.cream)
  for(const x of [21.46,28.54])g.span([x,59.39,40.29],[x,59.9,38.76],.111,.131,p.ash)
}

function startHut(g:Block) {
  const group='Giuria'
  for(const s of [-1,1]) {
    const z=s>0?42.974:36.909
    for(let i=0;i<=6;i++) {
      const x=14.32+2.641*i
      g.breakable([.234,3.605,.241],[x,100.816,z],'steel',p.ash,undefined,group)
      if(i===6||s<0&&i===4)continue
      g.breakable([2.387,1.041,.19],[x+1.321,99.538,z],'wood',p.larch,undefined,group)
      g.breakable([2.382,2.322,.11],[x+1.321,101.262,z],'glass',p.window,undefined,group)
    }
    const x=s>0?30.18:14.32
    for(let i=0;i<3;i++) {
      g.breakable([.191,3.586,1.946],[x,100.805,37.924+i*2.001],'wood',p.oak,undefined,group)
    }
  }
  g.damage.section({role:'shed',strength:4.7,hinge:[14.32,102.61,39.77],axis:[0,0,1],
    turn:-.166,slide:[.83,-.93,.139],seconds:1.21},()=>{
    g.box([17.749,.387,7.112],[22.24,102.79,39.948],p.teal,'iron',true)
    g.box([17.913,.259,7.296],[22.24,103.106,39.948],p.snow)
    g.box([17.851,.93,.201],[22.24,102.671,43.493],p.red)
    g.text('G I U R I A',[22.24,102.653,43.618],6.132,.554,p.white)
    for(const x of [17.36,22.23,27.28])g.box([3.01,.087,.24],[x,102.556,39.616],p.cream,'lamp')
  })
  g.box([8.735,.111,.93],[19.293,100.041,37.615],p.birch,'timber',true)
  for(const x of [15.237,19.293,23.42])g.box([.16,1.031,.754],[x,99.511,37.615],p.larch,'timber',true)
  g.box([.842,.561,.587],[21.17,100.376,37.631],p.putty,'coat',true)
  g.box([.657,.369,.113],[21.17,100.38,37.929],p.coal,'window')
  g.text('00.00',[21.17,100.361,37.988],.494,.18,p.amber)
}

function flag(g:Block,x:number,z:number,tint:number,s:number) {
  const y=height(x,z)
  g.damage.section({role:'fixture',strength:.61,hinge:[x,y,z],axis:[1,.09,.16],turn:1.395,material:'wood'},()=>{
    g.post(x,z,y-.14,2.624,.058,tint,'coat',6,true)
    g.post(x,z,y+.24,.345,.069,p.white,'coat',6)
    for(let i=0;i<3;i++) {
      const points:XYZ[]=[]
      for(const [a,b] of [[i,0],[i+1,0],[i+1,1],[i,1]]) {
        points.push([x+s*a*.42,y+1.45+b*.824+Math.sin(a*1.75)*.108,z+Math.sin(a*1.78)*.19])
      }
      g.face(points,tint)
      g.face(points.reverse(),tint)
    }
  })
}

function racing(g:Block) {
  for(let i=0;i<14;i++)for(const s of [-1,1]) {
    const z=24-15*i
    const x=-14+s*5.247
    flag(g,x,z,i%2?p.azure:p.red,s)
    if(i%3===0)flag(g,25+s*8.15,z-114,p.red,s)
  }
  for(const s of [-1,1]) {
    const x=-14+5.88*s,z=26
    g.damage.section({role:'fixture',strength:2.73,hinge:[x,54,z],axis:[1,0,0],turn:1.47,seconds:.976},()=>{
      g.box([.343,6.169,.487],[x,57.085,z],p.ash,'iron',true)
      g.box([.622,1.356,.656],[x,54.682,z],p.red,'rubber',true)
      g.box([.492,.573,.531],[x,60.381,z],p.red,'red')
      for(let i=0;i<4;i++)g.box([.383,.214,.511],[x,55.926+i*.418,z],p.white)
      for(let i=0;i<3;i++){
        g.box([.371,.451,.19],[x,57.57+i*.545,z+.331],p.ash)
        g.box([.241,.301,.079],[x,57.57+i*.545,z+.45],p.white,i?'red':'cold')
      }
    })
  }
  g.damage.section({role:'shed',strength:1.98,hinge:[-20,59.85,26],axis:[0,0,1],turn:-.376,
    slide:[.412,-2.36,.191],seconds:.74},()=>{
    g.box([12.197,1.241,.516],[-14,59.96,26],p.azure,'coat',true)
    g.text('P I S T A    7',[-14,59.987,26.279],6.151,.818,p.white)
    for(const s of [-1,1])for(let i=0;i<5;i++)for(let j=0;j<2;j++) {
      g.box([.411,.439,.052],[-14+s*(3.74+i*.411),59.733+j*.438,26.281],(i+j)%2?p.ash:p.cream)
    }
    g.box([12.357,.148,.619],[-14,60.624,26],p.snow)
  })
  g.text('K90',[25,99.018,34.019],4.387,1.819,p.red,east,north)
  for(const s of [-1,1]) {
    const u=s*5.092
    for(let i=0;i<3;i++) {
      const center:XYZ=[u*.453,54.038,32+i*4.615]
      g.face([plus(center,[-1.533,0,.291]),plus(center,[1.533,0,.291]),plus(center,[0,0,-1.711])],p.cream)
    }
    const x=25+s*5.761
    for(let i=0;i<5;i++) {
      const z=25.33+1.968*i
      g.breakable([.214,1.096,1.933],[x,99.56,z],'wood',i%2?p.cream:p.red)
    }
  }
}

export function jumps(town:Estate) {
  town.plan(22,32.56,18.98,22.91)
  town.block('K90 · trestles',22,-24,870,g=>launch(g,true),48)
  town.block('K90 · observation tower',22,33,795,g=>tower(g),48)
  town.block('K90 · judges',22,40,594,g=>startHut(g))
  town.block('Trampolino piccolo',0,-19,638,g=>launch(g,false),26)
  town.block('Slalom · Pista 7',-12,-62,448,racing)
  town.prop('buggy',[25,100.029,25.126],0,p.red)
  town.prop('chair',[18.73,99.62,39.93],-.316)
  town.prop('auditor',[26.04,99.936,39.54],.43)
}
