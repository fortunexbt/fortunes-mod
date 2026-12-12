import { Euler, Quaternion, Vector3 } from 'three'
import type { XYZ } from '../world-contract'
import { stairs } from '../station/access'
import { Batch, mix, plus, scale, type Yard } from '../station/build'
import { amber, ash, coal, ink, navy, oxide, pearl, safety, steel } from '../station/finish'
import type { Graphics } from '../station/graphics'
import { relayCabinet } from './gear'
import { cabin, cream, marker, point, polar, red, tau } from './kit'

const x=158.71,y=15,z=-110.12
const base:XYZ=[x,y,z]
const p=point(base),at=polar(base)
const theta=-.54,elev=.51
const right:XYZ=[Math.cos(theta),0,-Math.sin(theta)]
const up:XYZ=[-Math.sin(theta)*Math.sin(elev),Math.cos(elev),-Math.cos(theta)*Math.sin(elev)]
const axis:XYZ=[Math.sin(theta)*Math.cos(elev),Math.sin(elev),Math.cos(theta)*Math.cos(elev)]
const local=(u:number,v:number,t:number):XYZ=>plus(p(0,12.67,0),plus(scale(right,u),plus(scale(up,v),scale(axis,t))))
const dish=(radius:number,angle:number,lift=0):XYZ => local(radius*Math.cos(angle),radius*Math.sin(angle),radius*radius/19.4+lift)

function reflector(g:Yard) {
  const count=40,radius=7.68
  const mesh=new Batch()
  const colors=[0xe5e4d8,0xe9e9de,0xdedfd8,0xece9df,0xe7e5df]
  for(let i=0;i<count;i++) {
    const a=tau*i/count,b=tau*(i+1)/count
    for(let k=0;k<8;k++) {
      const r0=.68+(radius-.68)*k/8,r1=.68+(radius-.68)*(k+1)/8
      const points=[dish(r0,a),dish(r1,a),dish(r1,b),dish(r0,b)]
      const tone=colors[Math.floor(g.rand()*colors.length)]
      g.face(points,k===7&&i%10===0?safety:tone,'coat')
      mesh.polygon(points,tone)
      g.face(points.slice().reverse(),i%2===0?0x89969b:0x9ea8a8,'iron')
      if(i%2===0) {
        g.pipe(dish(r0,a,.018),dish(r1,a,.018),.019,steel,'iron',5,.019,false)
        g.pipe(dish(r0,a,-.055),dish(r1,a,-.055),.068,navy,'iron',5,.068,false)
      }
    }
    const edge0=dish(radius,a),edge1=dish(radius,b)
    g.span(edge0,edge1,.151,.154,ink,'coat')
    if(i%2===0) {
      const c=tau*(i+2)/count
      const outer=dish(radius,a,-.13),pivot=dish(1.81,a,-1.34)
      g.span(outer,pivot,.15,.145,steel,'iron')
      for(let j=1;j<=4;j++) {
        const r=1.81+(radius-1.81)*j/4
        const a0=mix(pivot,outer,j/4),a1=mix(pivot,outer,(j-1)/4)
        g.span(a0,dish(r,a,-.077),.075,.075,ink,'iron')
        g.span(a1,dish(r,a,-.077),.055,.052,ash,'iron')
      }
      for(const r of [2.41,4.87,6.62])g.span(dish(r,a,-.13),dish(r,c,-.13),.082,.078,steel,'iron')
    }
  }
  g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
  g.pipe(local(0,0,-1.48),local(0,0,.24),1.63,ink,'iron',18,.76)
  const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),new Vector3(...axis))
  const e=new Euler().setFromQuaternion(q)
  g.surface.cylinder(1.12,1.71,local(0,0,-.62),[e.x,e.y,e.z])
  g.pipe(local(0,0,.21),local(0,0,.36),.716,red,'coat',18)
  for(let j=0;j<4;j++) {
    const t=j*tau/4+.785
    const a=dish(6.39,t,.048)
    const b=local(.48*Math.cos(t),.48*Math.sin(t),5.18)
    g.span(a,b,.129,.135,ink,'iron',true)
    g.span(mix(a,b,.82),b,.146,.146,red,'coat')
    g.pipe(dish(7.46,t+.12,.01),local(0,0,5.63),.028,coal,'iron',6)
  }
  g.pipe(local(0,0,4.36),local(0,0,4.85),.608,coal,'iron',14,.34)
  g.pipe(local(0,0,4.85),local(0,0,5.74),.38,safety,'coat',14,.57)
  g.pipe(local(0,0,5.74),local(0,0,5.89),.564,cream,'coat',14)
  g.pipe(local(0,0,5.89),local(0,0,6.24),.186,navy,'iron',10)
  g.pipe(local(0,0,6.24),local(0,0,6.4),.178,0xffffff,'red',10)
}

function azimuth(g:Yard,art:Graphics) {
  g.post(x,z,y-.14,.54,4.96,ash,'cement',28,true)
  g.post(x,z,y+.4,.24,4.6,navy,'iron',28,true)
  g.pipe(p(0,.64,0),p(0,5.02,0),3.12,pearl,'cement',24,2.19)
  g.surface.cylinder(2.64,4.41,p(0,2.84,0))
  for(let i=0;i<16;i++) {
    const a=tau*i/16
    g.span(at(3.21,.64,a),at(2.39,4.93,a),.23,.31,i%4===0?red:ash,'coat')
    g.post(at(4.21,0,a)[0],at(4.21,0,a)[2],y+.57,.17,.127,steel,'iron',6)
  }
  g.post(x,z,y+4.71,.42,4.26,ink,'iron',28,true)
  g.post(x,z,y+5.036,.15,4.31,amber,'coat',28)
  g.post(x,z,y+5.167,.47,2.38,steel,'iron',24,true)
  g.post(x,z,y+5.64,.52,2.67,oxide,'coat',24,true)
  g.post(x,z,y+6.16,.19,2.78,navy,'iron',24,true)
  const n=24
  const rail=new Batch()
  for(let i=1;i<n-1;i++) {
    const a=tau*i/n,b=tau*(i+1)/n
    const a0=at(4.146,5.14,a),a1=at(4.146,6.18,a)
    const b0=at(4.146,5.14,b),b1=at(4.146,6.18,b)
    g.pipe(a0,a1,.037,ink,'iron',6)
    g.pipe(a1,b1,.044,amber,'coat',6)
    g.pipe(mix(a0,a1,.53),mix(b0,b1,.53),.032,steel,'iron',6)
    rail.polygon([a0,b0,b1,a1],amber)
  }
  g.surface.mesh(new Float32Array(rail.pos),new Uint32Array(rail.indices))
  stairs(g,p(0,0,13.89),p(0,5.137,4.04),2.01)
  g.box([3.62,.49,.25],p(0,4.82,4.16),ink,'iron')
  art.mark('ARRAY   /   02',p(0,4.83,4.29),3.08,.283,amber)
  g.damage.section({role:'landmark',strength:5.07,hinge:p(0,6.23,0),axis:right,
    turn:1.04,slide:[.23,-2.16,-.1],seconds:1.63,material:'steel'},()=>{
    for(const sign of [-1,1]) {
      const lower=p(sign*1.95,6.32,0)
      const upper=plus(local(0,0,-1.38),scale(right,sign*1.83))
      g.span(lower,upper,.72,.68,pearl,'coat',true)
      for(const q of [-1,1])g.span(p(sign*1.75,6.38,q*1.46),upper,.317,.321,ink,'iron')
      for(let k=0;k<4;k++)g.span(mix(lower,upper,.14+k*.15),mix(lower,upper,.19+k*.15),.79,.74,k%2===0?red:steel)
      g.pipe(plus(upper,scale(right,-.36)),plus(upper,scale(right,.36)),.96,oxide,'coat',14)
      g.pipe(plus(upper,scale(right,-.42)),plus(upper,scale(right,.42)),.59,steel,'iron',12)
    }
    const a=plus(local(0,0,-1.38),scale(right,-2.64))
    const b=plus(local(0,0,-1.38),scale(right,2.64))
    g.pipe(a,b,.46,navy,'iron',16)
    reflector(g)
  })
}

function latticeMast(g:Yard) {
  const x=145.7,z=-114
  const origin:XYZ=[x,y,z],a=polar(origin)
  g.damage.section({role:'fixture',strength:2.33,hinge:origin,axis:[1,0,0],turn:1.52,seconds:1.29},()=>{
    const strut=(j:number,t:number)=>a(.98-.54*t,13.3*t,j*tau/3)
    for(let j=0;j<3;j++) {
      const low=strut(j,0),top=strut(j,1)
      g.span(low,top,.133,.137,red,'coat',true)
      for(let i=0;i<9;i++) {
        const p=strut(j,i/9)
        const q=strut(j+1,i/9)
        const col=i%4<2?cream:red
        g.span(p,q,.072,.077,col)
        g.span(p,strut(j+1,(i+1)/9),.056,.058,col)
        g.span(p,strut(j,(i+1)/9),.147,.144,col)
      }
    }
    for(const h of [6.8,9.78,12.59]) {
      const r=.68
      g.pipe([x-r,y+h,z],[x+r,y+h,z],.086,steel,'iron',7)
      for(const s of [-1,1])g.box([.37,1.83,.21],[x+s*r,y+h,z],cream)
    }
    g.post(x,z,y+13.28,1.72,.071,steel,'iron',8)
    g.post(x,z,y+14.98,.24,.14,0xffffff,'red',10)
  })
}

export function echoRidge(g:Yard,art:Graphics) {
  azimuth(g,art)
  latticeMast(g)
  relayCabinet(g,art,[156.31,y,-101.36])
  cabin(g,'Echo relay',[145.72,y,-105.4],7.04,6.52,0xacb5af,0x456372,0x3f515a)
  marker(g,art,[150.48,y,-101.38],'ECHO RIDGE','LINK   /   02',ink,4.46)
  for(let i=0;i<3;i++) {
    const sx=150.46+i*2.35,key=`Solar ${i}`,sz=-114.2
    for(const s of [-1,1])g.breakable([.169,1.263,.178],[sx+s*.756,y+.635,sz],'steel',steel,undefined,key)
    g.breakable([2.31,.128,3.54],[sx,y+1.357,sz],'glass',0x234d69,[.39,0,0],key)
    g.breakable([2.32,.174,.139],[sx,y+.714,sz+1.664],'steel',ash,[.39,0,0],key)
  }
}
