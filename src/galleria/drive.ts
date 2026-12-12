import type { Block, Estate } from '../district/estate'
import { Batch, east, north, plus, scale } from '../station/build'
import type { XYZ } from '../world-contract'
import type { Lighting } from './lights'
import { level, paint as p, rampX as x } from './plan'
import { direction } from './signs'

export const rampWidth=7.61
export function rampHeight(z:number) {
  const t=Math.max(0,Math.min(1,(99-z)/38))
  return level*t*t*(3-2*t)
}

function deck(g:Block,light:Lighting) {
  const hull=new Batch()
  const at=(s:number,z:number,dy=0):XYZ=>[x+s*rampWidth/2,rampHeight(z)+dy,z]
  const lane=[52,57,61,...Array.from({length:38},(_,k)=>62+k)]
  for(let j=1;j<lane.length;j++) {
    const a=lane[j-1],b=lane[j]
    const top=[at(-1,b),at(1,b),at(1,a),at(-1,a)]
    g.face(top,p.slab,'cement')
    hull.polygon(top,p.slab)
    g.face(top.map(q=>plus(q,[0,-.351,0])).reverse(),p.zinc,'cement')
    for(const s of [-1,1]) {
      const strip=[at(s,a),at(s,b),at(s,b,-.351),at(s,a,-.351)]
      g.face(s<0?strip.reverse():strip,p.pine)
      if(j%2===0)g.face([at(.016,b,.013),at(.016,a,.013),at(-.016,a,.013),at(-.016,b,.013)],p.ivory)
      g.span(at(s,a,.148),at(s,b,.148),.273,.329,j%4<2?p.rose:p.ivory,'coat',true)
      g.span(at(s,a,.947),at(s,b,.947),.129,.134,p.tin,'iron',true)
      if(j%2===1)g.post(x+s*rampWidth*.5,a,rampHeight(a)+.21,.751,.049,p.zinc,'iron',6)
      const u=s*.899,v=s*.938
      const line=[at(u,b,.021),at(v,b,.021),at(v,a,.021),at(u,a,.021)]
      g.face(s<0?line.reverse():line,p.lemon)
    }
  }
  g.surface.mesh(new Float32Array(hull.pos),new Uint32Array(hull.indices),.93)
  for(const z of [57.337,65.82,73.64,81.29,89.41]) {
    const y=rampHeight(z)
    for(const s of [-1,1]) {
      const u=x+s*(rampWidth*.5-.572)
      if(y>.7) {
        g.box([.49,y-.14,.71],[u,(y-.14)*.5,z],p.stone,'cement',true)
        g.box([.594,.312,.79],[u,.156,z],p.pine)
      }
      g.post(x+s*rampWidth*.5,z,y+.927,.21,.115,p.lemon,'lamp',8)
    }
    light.add(g,x,y,z,6.14,6.62,0xeca755)
  }
  for(const s of [-1,1]) {
    const v=x+4.339*s
    g.post(v,97,0,5.301,.116,p.sea,'iron',8,true)
    g.post(v,97,.14,.586,.182,p.rose,'coat',8)
    g.post(v,97,.394,.156,.188,p.white)
  }
  g.damage.section({role:'shed',strength:2.488,hinge:[x+3.89,4.997,97],axis:[0,0,1],turn:.264,slide:[.13,-2.61,-.58]},()=>{
    direction(g,[x,4.981,97],'↑     P1     ·     ACCESSO  RISERVATO',false,8.941)
    g.box([9.16,.116,.42],[x,5.542,97],p.mint,'cold')
  })
}

function launch(g:Block) {
  g.box([7.74,.412,9.21],[x,level-.206,-56.605],p.slab,'cement',true)
  for(const s of [-1,1]) {
    for(const z of [-54.291,-60.45])g.box([.611,5.242,.653],[x+s*3.21,2.611,z],p.stone,'cement',true)
    g.box([.264,.43,9.23],[x+s*3.81,level+.21,-56.61],p.teal,'coat',true)
    g.box([.285,.074,9.23],[x+s*3.81,level+.409,-56.61],p.pink,'red')
  }
  for(let j=0;j<4;j++) {
    const a=x-2.835+1.89*j
    g.breakable([1.857,3.994,.087],[a,level+2.012,-51.991],'glass',p.pane,undefined,'Vetrata nord')
  }
  g.text('STOP',[x,level+.022,-58.179],4.282,1.752,p.ivory,east,north)
  for(let j=0;j<12;j++) {
    g.box([.619,.34,.319],[x+(j-5.5)*.64,level-.176,-61.262],j%2?p.red:p.ivory)
  }
}

export function drive(town:Estate,light:Lighting) {
  town.block('Accesso riservato',x,71,510,g=>{
    deck(g,light)
    launch(g)
    for(let i=0;i<5;i++){
      const z=-81.4-i*5.56
      for(const s of [-1,1]) {
        const a:XYZ=[x+s*3.412,.027,z+1.764],b:XYZ=[x,.027,z]
        const width=scale(north,.579)
        const points=[a,b,plus(b,width),plus(a,width)]
        g.face(s>0?points.reverse():points,p.lemon)
      }
    }
  })
  town.prop('buggy',[x,.997,111])
  town.prop('wagon',[-15.04,.769,87.36],-.066,p.rose)
  town.prop('wagon',[34.14,.771,105.6],3.039,p.pine)
  town.prop('forklift',[-54.167,.971,-42.5],-Math.PI/2)
  town.prop('foreman',[-44.256,.972,-37.32],.973)
  town.prop('bin',[-40.467,.781,-30.68],-.326,p.sea)
  town.prop('cart',[-11.767,.577,62.406],.276)
}
