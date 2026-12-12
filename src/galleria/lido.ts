import { MeshStandardMaterial } from 'three'
import { type Block, type Estate, letter } from '../district/estate'
import { guard, stairs } from '../station/access'
import { Batch, east, north, plus } from '../station/build'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import type { XYZ } from '../world-contract'
import type { Lighting } from './lights'
import { paint as p, pool } from './plan'
import { nameplate, poster } from './signs'

const {x,z,w,d,depth}=pool
const a=x-w*.5,b=x+w*.5,start=z-d*.5,end=z+d*.5
function profile(t:number) {
  const u=Math.min(1,Math.max(0,Math.min(end-t,t-start)/7.6))
  return -depth*u*u*(3-2*u)
}

function ceramic() {
  const rand=randomSequence(6784),c=paintContext(256)
  c.fillStyle='#748688'
  c.fillRect(0,0,256,256)
  for(let i=0;i<16;i++)for(let j=0;j<16;j++) {
    c.fillStyle=['#ceeee3','#cbe0dc','#dbe7db','#d6e0d9','#eaf0e2'][Math.floor(rand()*5)]
    c.fillRect(i*16+.5,j*16+.5,15,15)
    c.fillStyle='#fcffef92'
    c.fillRect(i*16+1,j*16+1,13,1)
  }
  const map=textureOf(c)
  return new MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.0018,roughness:.48})
}

function bowl(g:Block) {
  const hull=new Batch(),tiles=new Batch(g.damage)
  const put=(pts:XYZ[],tint:number)=>{
    hull.polygon(pts,tint)
    tiles.polygon(pts,tint,1,undefined,2.553)
  }
  for(let j=0;j<44;j++) {
    const v=start+j,y=profile(v),h=profile(v+1)
    put([[a,y,v],[a,h,v+1],[b,h,v+1],[b,y,v]],p.ice)
    for(const s of [-1,1]) {
      const px=x+s*w*.5
      const points:XYZ[]=[[px,y,v],[px,h,v+1],[px,0,v+1],[px,0,v]]
      if(s<0)points.reverse()
      put(points,j%6<3?p.mint:p.pane)
    }
    for(let i=-3;i<=3;i++) {
      const u=x+i*3.145
      g.face([[u-.14,y+.019,v],[u-.14,h+.019,v+1],[u+.14,h+.019,v+1],[u+.14,y+.019,v]],p.indigo)
    }
  }
  g.surface.mesh(new Float32Array(hull.pos),new Uint32Array(hull.indices))
  tiles.mesh(ceramic(),g.root,'Piastrelle',false).receiveShadow=true
  for(const s of [-1,1]) {
    const u=x+s*(w*.5+.171)
    g.box([.337,.199,d],[u,.036,z],p.ivory,'coat',true)
    for(let j=0;j<11;j++)g.box([.338,.042,3.98],[u,.146,start+2+4*j],j%2?p.teal:p.rose)
  }
  for(let i=-3;i<=3;i++){
    const u=x+i*3.145
    for(const s of [-1,1])g.box([1.76,.034,.331],[u,-depth+.017,z+s*13.486],p.indigo)
    if(i===0)continue
    g.damage.section({role:'fixture',strength:1.04,hinge:[u,0,end+.822],axis:[1,0,0],turn:-1.577,material:'concrete'},()=>{
      g.box([.591,.551,.629],[u,.276,end+.83],p.stone,'cement',true)
      g.box([.849,.169,.895],[u,.626,end+.83],p.teal,'coat',true)
      g.text(String(i+4),[u,.285,end+1.153],.201,.259,p.white)
    })
  }
  g.text('ACQUA NON DISPONIBILE',[x,-depth+.032,-11.929],14.145,.826,p.pine,east,north)
}

function slide(g:Block) {
  const xx=87.914
  const path=(j:number):XYZ=>{
    const f=j/32
    return [xx-4.137*(f-Math.sin(f*Math.PI*2)/(Math.PI*2)),4.763-(depth+4.668)*(f*f*(3-2*f)),-19.487+22.734*f]
  }
  const pass=new Batch()
  for(let i=0;i<32;i++) {
    const from=path(i),to=path(i+1)
    for(let j=-4;j<4;j++) {
      const ring=(p:XYZ,k:number):XYZ=>plus(p,[1.221*Math.sin(k*.329),1.221*(1-Math.cos(k*.329)),0])
      const points=[ring(from,j),ring(to,j),ring(to,j+1),ring(from,j+1)]
      const color=Math.abs(j+.5)<1?p.ivory:Math.abs(j+.5)>3?p.rose:p.melon
      pass.polygon(points,color)
      g.face(points,color)
      g.face(points.reverse(),p.red,'coat',.77)
    }
    if(i%6===0&&i!==30) {
      const [u,h,t]=from
      g.post(u,t,profile(t),h-profile(t),.16,p.sea,'iron',8,true)
    }
  }
  g.surface.mesh(new Float32Array(pass.pos),new Uint32Array(pass.indices),.146)
  stairs(g,[94.838,0,-7.244],[94.838,4.76,-19.487],2.332)
  g.box([9.616,.352,3.717],[91.354,4.588,-21.344],p.ivory,'cement',true)
  for(const u of [88.173,94.913]) {
    const h=profile(-22)
    const floor=u>b?0:h
    g.post(u,-22,floor,4.43-floor,.309,p.pine,'iron',10,true)
  }
  guard(g,[86.627,4.767,-23.14],[96.112,4.767,-23.14],p.teal)
  guard(g,[96.112,4.767,-23.14],[96.112,4.767,-19.548],p.teal)
  guard(g,[89.173,4.767,-19.554],[93.716,4.767,-19.554],p.teal)
  guard(g,[86.627,4.767,-23.14],[86.627,4.767,-19.554],p.teal)
}

function office(g:Block,light:Lighting) {
  const notice=g.press.plate('Chiusura piscina',397,164,(c,w,h)=>{
    c.fillStyle='#eedccd'
    c.fillRect(0,0,w,h)
    letter(c,'PISCINA CHIUSA',18,18,361,42,'#953d3b')
    letter(c,'PER MANCANZA DI ACQUA',19,77,358,19,'#29566b')
    letter(c,'RESTANO VALIDI GLI ABBONAMENTI',19,124,358,16,'#29566b')
  },.36)
  g.box([37.776,4.529,.468],[x,2.261,-31.663],p.teal,'coat',true)
  g.box([38.19,.359,4.036],[x,4.481,-30.168],p.coral,'coat',true)
  g.put(nameplate(g,'LIDO A SECCO',0),[x,3.451,-31.416],9.412,1.817)
  g.put(notice,[x,1.648,-31.411],5.14,2.116)
  for(const s of [-1,1]){
    for(let j=0;j<5;j++) {
      const a=x+s*(6.23+j*2.581)
      g.box([2.267,2.961,.166],[a,1.502,-31.347],j%2?p.rose:p.mint)
      g.box([1.969,2.721,.143],[a,1.381,-31.229],p.ivory)
      g.text(String(j+(s>0?6:1)),[a,2.158,-31.141],.477,.581,p.pine)
      g.box([.094,.367,.118],[a+.709,1.221,-31.141],p.brass,'iron')
    }
    g.post(x+s*18.337,-28.413,0,4.439,.169,p.sea,'iron',10,true)
    g.box([11.873,.081,.217],[x+s*11.152,4.253,-28.963],p.ice,'cold')
    g.put(poster(g,2),[x+s*4.144,1.612,-31.402],1.474,2.116)
    light.add(g,x+s*11.263,0,-27.721,10.741,8.465,0x88dde7)
  }
}

export function lido(town:Estate,light:Lighting) {
  town.block('Lido a secco',x,z,347,g=>{
    bowl(g)
    slide(g)
    office(g,light)
    for(const u of [65.285,94.925])for(const v of [13.341,-2.644]) {
      g.post(u,v,0,5.818,.113,p.pine,'iron',8,true)
      g.box([1.987,.335,.591],[u,5.621,v],p.teal)
      g.box([1.824,.092,.457],[u,5.421,v],p.white,'cold')
      light.add(g,u,0,v,10.794,13.61,0x6cbfc9)
    }
  })
  town.prop('duck',[73.635,-depth+.717,-5.27],-.546)
  town.prop('ball',[79.371,-depth+.678,4.063])
  town.prop('hopper',[89.238,5.337,-20.761])
  town.prop('chair',[66.063,.59,4.531],1.495)
}
