import { type Block, type Estate, letter } from '../district/estate'
import { guard, stairs } from '../station/access'
import { mix, plus, v } from '../station/build'
import type { XYZ } from '../world-contract'
import { basinX, paint as p, slope, takeoff, top } from './plan'

function ribbon(g:Block,dive:boolean) {
  const x=dive?basinX:0
  const w=dive?6.3:8
  const level=dive?slope:takeoff
  const first=dive?116:-68,last=dive?26:-114
  const spans=dive?9:6,step=(last-first)/spans
  const at=(u:number,z:number,rise=0):XYZ=>[x+u,level(z)+rise,z]
  const sideColor=dive?p.teal:p.red
  for(let i=0;i<spans;i++) {
    const near=first+step*i,far=near+step,mid=(near+far)/2,high=level(mid)
    const drop=Math.max(.31,high)
    g.damage.section({role:'shed',strength:dive?6.8:5.7,hinge:at(0,mid),slide:[.02,-drop+.19,.19],
      axis:[1,.013,.126],turn:Math.min(.33,drop*.041)*(i%2?.91:-1),material:'concrete',seconds:.73+Math.sqrt(drop)*.184},()=>{
      const section=g.damage.current
      const verts:number[]=[],triangles:number[]=[]
      const strips=[-w,-w+.66,w-.66,w]
      for(let j=0;j<=8;j++) {
        const a=near+j*step/8,b=a+step/8,k=verts.length/3
        verts.push(...at(-w,a),...at(w,a),...at(-w,a,-.57),...at(w,a,-.57))
        if(j===8)break
        triangles.push(k,k+1,k+4,k+1,k+5,k+4,k+2,k+6,k+3,k+3,k+6,k+7)
        for(let l=0;l<3;l++) {
          const u=strips[l],v=strips[l+1]
          const tone=l===1?(dive?p.ash:p.slate):j<4?sideColor:p.white
          g.face([at(u,a),at(v,a),at(v,b),at(u,b)],tone,'cement')
        }
        g.face([at(-w,b,-.57),at(w,b,-.57),at(w,a,-.57),at(-w,a,-.57)],p.stone,'cement',.67)
        for(const s of [-1,1]) {
          const u=w*s
          const edge=[at(u,a),at(u,a,-.57),at(u,b,-.57),at(u,b)]
          g.face(s>0?edge:edge.reverse(),p.concrete,'cement')
          const q=s*(w-1.6)
          g.face([at(q-.097,a,.012),at(q+.097,a,.012),at(q+.097,b,.012),at(q-.097,b,.012)],dive?p.teal:p.cream)
          if(!dive&&(i===1||i===3||i===5)&&j===4){
            const left=at(0,a-1.14,.043),right=at(4.29*s,a+1.285,.043)
            const chevron=[right,left,at(0,a-2.172,.043),at(4.29*s,a+.253,.043)]
            g.face(s<0?chevron:chevron.reverse(),p.amber)
          }
        }
      }
      g.surface.mesh(new Float32Array(verts),new Uint32Array(triangles),.86)
      if(!dive&&i===spans-1)g.span(at(-w,last,-.214),at(w,last,-.214),.167,.459,p.cream,'coat',true)
      for(const s of [-1,1]) {
        const u=(w-.169)*s
        for(let j=0;j<2;j++) {
          const a=near+j*step/2,b=a+step/2
          const from=at(u,a),to=at(u,b)
          g.damage.section({role:'fixture',strength:1.04,hinge:from,axis:v(to).sub(v(from)).toArray(),
            turn:-s*1.41,seconds:.49},()=>{
            section.panes.push(g.damage.current)
            for(const z of [a,(a+b)*.5]){
              g.box([.154,.95,.131],at(u,z,.436),p.steel,'iron')
              g.box([.193,.148,.213],at(u,z,.907),p.white,'cold')
            }
            g.span(at(u,a,.837),at(u,b,.837),.114,.176,sideColor,'coat',true)
            g.span(at(u,a,.481),at(u,b,.481),.149,.266,p.alloy,'iron',true)
          })
        }
        if(high<1.38)continue
        const base=(w-2.18)*s
        const foot:XYZ=[x+base+s*.53,.23,mid]
        const y=high-1.19
        const cap=at(base,mid,-1.088)
        g.span(foot,cap,1.02,1.38,p.concrete,'cement',true)
        g.box([2.21,.75,2.52],plus(foot,[0,.145,0]),p.stone,'cement',true)
        g.span(at(u*.891,near,-.78),at(u*.891,far,-.78),.288,.53,sideColor,'coat')
        if(y>3.7) {
          g.span(mix(foot,cap,.66),at(u,near,-.644),.24,.354,sideColor)
          g.span(mix(foot,cap,.66),at(u,far,-.644),.24,.354,sideColor)
          if(dive)g.span(mix(foot,cap,.124),at(-base,mid,-1.13),.241,.335,p.steel,'iron')
        }
        if(s<0)g.box([w*2-.92,.672,1.371],at(0,mid,-.944),p.concrete,'cement',true)
      }
    })
  }
}

function upper(g:Block) {
  const x=basinX
  for(const s of [-1,1])for(const z of [120,139]){
    const a:XYZ=[x+s*6.96,.19,z+(z>130?1.87:-1.87)]
    const b:XYZ=[x+s*4.881,top-.84,z]
    g.damage.section({role:'leg',strength:5.45,hinge:a,axis:[0,0,s],turn:1.49,material:'concrete',seconds:2.31},()=>{
      g.span(a,b,1.637,1.787,p.concrete,'cement',true)
      g.box([3.51,1.36,3.892],plus(a,[0,.43,0]),p.stone,'cement',true)
      for(const k of [.198,.4,.605,.81]) {
        const u=mix(a,b,k)
        g.box([2.04,.421,2.01],u,p.teal)
        g.box([2.054,.126,2.021],plus(u,[0,.217,0]),p.white)
        if(s<0)g.span(u,[2*x-u[0],u[1],u[2]],.94,.634,p.stone,'cement',true)
        else g.span(u,[u[0],u[1],259-u[2]],.36,.42,p.teal,'iron')
      }
    })
  }
  g.damage.section({role:'gantry',strength:Infinity,hinge:[x,top-1,128],slide:[2.13,-top+2.3,1.44],
    turn:-.126,axis:[.134,0,1],seconds:2.3,material:'concrete'},()=>{
    g.box([12.6,.951,27.6],[x,top-.4755,129.8],p.ash,'cement',true)
    g.box([12.67,.318,27.69],[x,top-.741,129.8],p.teal)
    for(const z of [120,139])g.box([12.26,1.37,2.04],[x,top-1.31,z],p.concrete,'cement',true)
    guard(g,[x-6.12,top,143.46],[x+6.11,top,143.46],p.teal)
    guard(g,[x+6.11,top,143.46],[x+6.11,top,116],p.teal)
    guard(g,[x-6.12,top,143.46],[x-6.12,top,120.26],p.teal)
    for(const s of [-1,1]) {
      g.box([.16,.018,26.8],[x+s*4.69,top+.011,129.8],p.teal)
      g.post(x+s*5.73,116.82,top,4.38,.104,p.steel)
      g.box([.734,1.46,.136],[x+s*5.73,top+3.46,116.82],p.orange)
      g.post(x+s*5.73,116.82,top+4.38,.223,.126,p.white,'lamp')
    }
    const sign=g.press.plate('marked fall',661,231,(c,w,h)=>{
      c.fillStyle='#175b52'
      c.fillRect(0,0,w,h)
      letter(c,'DISCESA',19,14,442,97,'#eee8d7')
      letter(c,'4',508,18,119,189,'#e1a236')
      letter(c,'VEICOLI SENZA ASSICURAZIONE',24,145,418,38,'#eee8d7')
      c.fillStyle='#c2baa4'
      c.fillRect(479,16,5,199)
    })
    g.box([10.01,3.61,.62],[x,top-3.47,142.81],p.slate,'iron',true)
    g.put(sign,[x,top-3.47,143.13],9.84,3.42)
    g.box([.391,3.6,11.02],[147.21,top-3.84,129.8],p.red)
    g.text('34.8 m',[147.42,top-3.84,129.8],9.87,2.23,p.cream,[0,0,-1])
  })
  // Stairwell has its own piers and stays up if the launch deck falls.
  for(let i=0;i<6;i++) {
    const near=i%2===0
    const a=near?120:135.4,b=near?135.4:120
    const y=i*top/6,xx=near?128.86:131.95
    stairs(g,[xx,y,a],[xx,y+top/6,b],2.713)
    const final=i===5,cx=final?131.03:130.408
    g.box([final?7.46:6.11,.417,3.28],[cx,y+top/6-.2085,b+(near?1:-1)*1.627],p.ash,'cement',true)
    guard(g,[127.42,y+top/6,b+(near?1:-1)*3.198],[final?134.8:133.39,y+top/6,b+(near?1:-1)*3.198],p.red)
  }
  for(const xx of [127.37,133.432])for(const z of [116.786,138.6]) {
    g.box([.38,top+.138,.393],[xx,top*.5,z],p.teal,'iron',true)
    if(xx>130)continue
    for(let i=0;i<6;i++)g.span([xx,i*top/6,z],[xx,(i+1)*top/6,255.386-z],.146,.21,p.slate,'iron')
  }
}

export function ramps(area:Estate) {
  area.block('Salto lungo',0,-93,510,g=>ribbon(g,false),13)
  area.plan(0,-91,16,46,'up')
  area.block('Discesa',basinX,92,592,g=>{
    ribbon(g,true)
    upper(g)
  },37)
  area.plan(basinX,71,12.6,90,'down')
  area.plan(basinX-3,130,19,27.6,'tower')
  area.prop('buggy',[basinX,top+.96,132])
  area.prop('buggy',[0,.969,42])
  area.prop('wagon',[8.89,.744,57.82],.103,0xd4bf8a)
  area.prop('avion',[-24,1.4,116])
  area.prop('jet',[-11.26,.911,63.41],-.211)
  area.prop('foreman',[-4.22,.93,44.68],2.56)
  area.prop('cone',[3.16,.469,40])
  area.prop('cone',[4.5,.469,43])
  area.prop('cone',[5.91,.469,46])
}
