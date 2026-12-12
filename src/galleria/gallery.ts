import type { Block, Estate } from '../district/estate'
import { east, mix, plus, scale } from '../station/build'
import type { XYZ } from '../world-contract'
import { type Lighting, sign } from './lights'
import { bay, front, half, level, paint as p, roof, side, wall } from './plan'
import { banner, direction, wordmark } from './signs'

const faces=new Uint32Array([0,1,2,0,2,3])
const sections=16
function vault(i:number,z:number,drop=0):XYZ {
  const a=1.13*(2*i/sections-1)
  return [side*Math.sin(a)/Math.sin(1.13),roof+8.7*(Math.cos(a)-Math.cos(1.13))/(1-Math.cos(1.13))-drop,z]
}

export function anchor(x:number,z:number):XYZ {
  const section=sections*.5*(Math.asin(x*Math.sin(1.13)/side)/1.13+1)
  const i=Math.floor(section)
  const a=vault(i,z,.84),b=vault(i+1,z,.84)
  return mix(a,b,(x-a[0])/(b[0]-a[0]))
}

function canopy(g:Block) {
  for(let n=0;n<=16;n++) {
    const z=-half+n*6.5
    for(let i=0;i<sections;i++) {
      const a=vault(i,z),b=vault(i+1,z)
      const c=vault(i,z,.84),d=vault(i+1,z,.84)
      g.span(a,b,.18,.16,p.ivory,'coat',true)
      g.span(c,d,.143,.139,p.white)
      g.span(i%2?a:c,i%2?d:b,.083,.086,p.mint)
      if(i%4===0)g.span(a,c,.105,.106,p.teal)
      if(n===16)continue
      const far=z+6.5
      const corners=[a,b,vault(i+1,far),vault(i,far)]
      g.damage.section({role:'pane',strength:.91},()=>{
        g.face(corners,n%4===0&&i%5===1?p.pink:i===0||i===15?p.teal:p.pane,'lantern')
        g.surface.mesh(new Float32Array(corners.flat()),faces)
      })
      g.span(mix(a,c,.04),vault(i,far,.033),.097,.12,i%4?p.tin:p.ivory,'iron')
      g.span(vault(i,z+3.25,.04),vault(i+1,z+3.25,.04),.079,.077,p.alloy,'iron')
    }
    for(const s of [-1,1]) {
      const x=s*side
      g.span([x,roof-.93,z],vault(s<0?1:sections-1,z,.174),.18,.219,p.pine)
      if(n%2)continue
      const a=vault(s<0?4:12,z,.845)
      const base=plus(a,[0,-2.14,0])
      g.pipe(a,base,.043,p.brass,'iron',6)
      g.pipe(base,plus(base,[0,-.34,0]),.18,p.sea,'coat',10,.512)
      g.post(base[0],z,base[1]-.405,.089,.455,p.white,'lamp',12)
    }
  }
  for(const s of [-1,1]) {
    const z=s*half
    for(let i=0;i<sections;i++) {
      const a=vault(i,z),b=vault(i+1,z)
      const pts:XYZ[]=[a,b,[b[0],roof-.18,z],[a[0],roof-.18,z]]
      g.damage.section({role:'pane',strength:1.04},()=>{
        g.face(pts,i%3?p.sky:p.mint,'lantern')
        g.surface.mesh(new Float32Array(pts.flat()),faces)
      })
      if(i>0)g.span(a,[a[0],roof-.22,z],.147,.13,p.ivory)
    }
    g.box([28.4,.43,.6],[0,roof-.13,z],p.pine,'coat',true)
    g.box([28.7,.073,.68],[0,roof+.045,z],p.ice,'cold')
  }
}

export function rail(g:Block,a:XYZ,b:XYZ) {
  const dx=b[0]-a[0],dz=b[2]-a[2]
  const n=Math.ceil(Math.hypot(dx,dz)/2.58)
  g.damage.section({role:'rail',strength:1.61,hinge:a,axis:[dx,0,dz],turn:1.508,seconds:.56},()=>{
    g.span(plus(a,[0,.081,0]),plus(b,[0,.081,0]),.138,.16,p.pine)
    g.span(plus(a,[0,1.083,0]),plus(b,[0,1.083,0]),.129,.105,p.brass,'iron',true)
    for(let i=0;i<=n;i++) {
      const u=mix(a,b,i/n)
      g.box([.084,1.06,.084],plus(u,[0,.53,0]),p.sea)
      if(i===n)continue
      const v=mix(a,b,(i+1)/n)
      g.damage.section({role:'pane',strength:.57},()=>{
        g.face([plus(u,[0,.16,0]),plus(v,[0,.16,0]),plus(v,[0,1.03,0]),plus(u,[0,1.03,0])],p.mint,'lantern')
        g.surface.box([dx?Math.abs(dx)/n:.057,1,dz?Math.abs(dz)/n:.057],plus(mix(u,v,.5),[0,.53,0]))
      })
    }
  })
}

function promenade(g:Block,s:number,light:Lighting) {
  const x=s*(side+wall)*.5
  g.box([wall-side,.42,104],[x,level-.21,0],p.ivory,'cement',true)
  g.box([wall-side+.31,.39,104.53],[x,roof-.195,0],p.plaster,'cement',true)
  for(const y of [level,roof]) {
    g.box([.29,.62,104],[s*side,y-.294,0],p.pine)
    g.box([.335,.11,104],[s*side,y-.1,0],p.brass,'iron')
    g.box([.351,.072,104],[s*side,y-.422,0],p.ice,'cold')
    g.box([.33,.105,104],[s*side,y-.531,0],p.coral)
    for(let i=-6;i<=6;i++) {
      const z=bay*i/2,px=s*(side+.641)
      const h=y-level
      g.post(px,z,h,level-.35,.359,p.plaster,'coat',12,true)
      g.post(px,z,h,.36,.469,p.sea,'coat',12)
      g.post(px,z,h+.346,.092,.441,p.brass,'iron',12)
      g.post(px,z,h+4.582,.108,.407,p.brass,'iron',12)
      g.pipe([px,h+4.694,z],[px,h+5.23,z],.389,p.ivory,'coat',12,.717)
      g.box([7.73,.201,.435],[s*18.12,y-.508,z],p.plaster)
      if(i===6)continue
      const line=z+bay*.25
      g.box([.38,.118,5.84],[s*18.27,y-.47,line],p.tin,'iron')
      g.box([.293,.067,5.65],[s*18.27,y-.557,line],p.white,'lamp')
      light.add(g,s*18.27,h,line,6.53,7.36,0xf5c996)
    }
  }
  for(const [a,b] of [[-34,-17.2],[-12.8,s<0?6:42]])rail(g,[s*side,level,a],[s*side,level,b])
  if(s<0)rail(g,[-side,level,10.3],[-side,level,42])
  for(const [a,b] of s<0?[[-52,-48],[-37,52]]:[[-52,52]]) {
    g.box([.452,roof,b-a],[s*wall,roof/2,(a+b)/2],p.plaster,'cement',true)
    g.box([.601,1.01,b-a],[s*wall,.51,(a+b)/2],p.teal)
  }
  if(s<0)g.box([.46,roof-4.33,11],[s*wall,(roof+4.33)/2,-42.5],p.plaster,'cement',true)
  g.box([.56,.64,104],[s*wall,roof+.26,0],p.pine,'coat',true)
  for(let j=0;j<7;j++) {
    const z=(j-3)*bay
    g.box([wall-front,roof-.51,.31],[s*(wall+front)*.5,(roof-.51)/2,z],p.plaster,'cement',true)
    g.box([.511,roof-.38,.56],[s*front,(roof-.38)/2,z],p.sea)
    g.box([.68,.64,.711],[s*front,.326,z],p.brass,'iron')
  }
  for(const z of [-38,-19,0,19,38]) {
    const a=28.7*s
    g.box([3.17,1.06,2.25],[a,roof+.53,z],p.tin,'iron',true)
    g.box([3.33,.162,2.39],[a,roof+1.12,z],p.alloy,'iron')
    for(let k=-4;k<=4;k++)g.box([.104,.87,2.31],[a+k*.32,roof+.512,z],p.graphite,'iron')
  }
}

function bridges(g:Block) {
  for(const s of [-1,1]) {
    const z=s<0?-43:47
    g.box([28,.42,s<0?18:10],[0,level-.21,z],p.ivory,'cement',true)
    const edge=s<0?-34:42
    g.box([28,.72,.24],[0,level-.355,edge],p.pine)
    g.box([28,.089,.26],[0,level-.316,edge],p.ice,'cold')
    rail(g,[-14,level,edge],[9,level,edge])
    rail(g,[13,level,edge],[14,level,edge])
    for(const x of [-10.55,10.55])g.post(x,z,0,5.19,.47,p.plaster,'cement',12,true)
    const hinge:XYZ=[s*side,level-.2,-15]
    g.damage.section({role:'shed',strength:4.15,hinge,axis:[0,0,1],turn:s*.382,seconds:1.24,material:'concrete'},()=>{
      g.box([13.99,.371,4.4],[s*7,level-.186,-15],p.ivory,'cement',true)
      for(const d of [-1,1]) {
        const z=-15+d*2.2
        g.box([14,.428,.15],[s*7,level-.262,z],p.pine)
        g.box([14,.128,.176],[s*7,level-.231,z],p.lemon,'lamp')
        rail(g,[s*side,level,z],[s*.071,level,z])
      }
      for(let j=0;j<6;j++)g.box([.262,.225,4.35],[s*(.78+j*2.34),level-.471,-15],p.teal)
    })
  }
}

function doors(g:Block,s:number) {
  const z=s*half
  for(const t of [-1,1]) {
    g.box([14,roof,.42],[t*29,roof*.5,z],p.plaster,'cement',true)
    g.box([12,1.42,.51],[t*29,.71,z],p.pine)
    for(let i=0;i<5;i++) {
      const x=t*(11.2+2.4*i)
      g.breakable([2.31,4.09,.103],[x,2.126,z],'glass',p.pane,undefined,`Porta ${s} ${t}`)
      g.breakable([.085,4.19,.189],[x-t*1.196,2.107,z],'steel',p.teal,undefined,`Porta ${s} ${t}`)
    }
  }
  g.box([20,.24,.34],[0,4.174,z],p.sea,'coat',true)
  g.box([44,1.14,.45],[0,4.717,z],p.pine,'coat',true)
  g.box([44,.087,.537],[0,4.798,z],p.lemon,'lamp')
  g.box([36,5.873,.38],[-4,8.181,z],s<0?p.teal:p.rose,'coat',true)
  g.box([8,1.37,.38],[18,10.494,z],p.pine,'coat',true)
  direction(g,[0,4.741,z-s*.375],s===1?'P   ·   PARCHEGGIO     ↑':'↑    USCITA    NORD',s===1,7.15)
  g.put(wordmark(g),[-2,8.294,z+s*.24],16.83,4.69,0xffffff,scale(east,s))
  if(s>0)g.put(wordmark(g),[-2,8.294,z-.24],16.83,4.69,0xffffff,scale(east,-1))
  for(const t of [-1,1])g.box([35.98,.081,.423],[-4,8.159+t*2.756,z],p.brass,'iron')
  g.text(s>0?'P1    ↑':'USCITA   ↑',[18,10.48,z+.226],4.573,.573,p.ivory)
}

function hanging(g:Block,light:Lighting) {
  const {w,h,y,z}=sign
  for(const a of [-1,1])g.pipe([a*5.5,y+1.85,z],anchor(a*5.5,z),.042,p.zinc,'iron',7)
  g.damage.section({role:'fixture',strength:3.58,hinge:[0,y,z],axis:[1,0,0],turn:1.388,slide:[.65,-10.16,4.08],seconds:1.6},()=>{
    const title=light.logo(g)
    g.shell([0,y,z],w+.14,h+.14,.313,.144,p.night,'coat',0,true)
    for(const s of [-1,1]) {
      g.put(title,[0,y,z+s*.169],w,h,0xffffff,scale(east,s))
      const q=y+s*(h*.5+.083)
      g.box([w-.15,.095,.35],[0,q,z],p.brass,'iron')
      g.box([w-.24,.048,.367],[0,q,z],p.pink,'red')
    }
    light.add(g,0,0,z,9,6,0xc95262)
  })
  for(const [x,z,k] of [[-11.71,0,1],[11.74,13,3],[-11.74,-26,2],[11.74,-13,0],[-11.73,32.5,3]]) {
    for(const t of [-1,1])g.pipe([x+t*1.139,11.23,z],anchor(x+t*1.139,z),.021,p.brass,'iron',5)
    banner(g,x,z,k)
  }
}

export function gallery(place:Estate,light:Lighting) {
  place.block('Portico',0,0,800,g=>light.pavement(g))
  place.block('Lucernario',0,0,800,canopy)
  place.block('Passerelle',0,0,800,g=>{
    for(const s of [-1,1]) {
      promenade(g,s,light)
      doors(g,s)
    }
    bridges(g)
    hanging(g,light)
  },17)
}
