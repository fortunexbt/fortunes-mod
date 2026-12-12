import {
  AdditiveBlending, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, ShaderMaterial,
  TorusGeometry,
} from 'three'
import type { XYZ } from '../world-contract'
import { Batch, plus, type Yard } from '../station/build'
import { amber, ash, coal, ink, navy, pearl, salt, steel } from '../station/finish'
import type { Graphics } from '../station/graphics'
import { cableDrum } from './gear'
import { cabin, crate, cream, marker, point, polar, red, tau } from './kit'

const x=-102.65,y=26,z=-212.91
const base:XYZ=[x,y,z]
const at=polar(base)
const p=point(base)
const radius=(h:number)=>3.37-h*.075

function spiral(g:Yard) {
  const count=82
  const mesh=new Batch()
  const t=(k:number)=>k/count
  const height=(k:number)=>.18+t(k)*13.4
  const angle=(k:number)=>t(k)*tau*1.04-.19
  const path=(k:number,edge:number,dy=0)=>at(radius(height(k))+edge,height(k)+dy,angle(k))
  for(let i=0;i<count;i++) {
    const mid=i+.5
    const a=path(i,.03),b=path(i,1.52),c=path(i+1,1.52),d=path(i+1,.03)
    mesh.polygon([a,b,c,d],salt)
    const side0=path(i,1.49),side1=path(i+1,1.49)
    mesh.polygon([side0,side1,plus(side1,[0,1.014,0]),plus(side0,[0,1.014,0])],salt)
    const dir=angle(mid)
    const run=(radius(height(mid))+1.53)*tau*1.04/count
    g.box([run+.019,.128,1.52],path(mid,.782,-.011),i%4?ink:steel,'iron',false,[0,dir,0])
    g.span(path(i,1.52,-.04),path(i+1,1.52,-.04),.079,.209,navy,'iron')
    if(i%3===0) {
      g.pipe(side0,path(i,1.49,1.063),.043,ink,'coat',6)
      g.span(path(i,-.06,-.6),path(i,1.34,-.1),.093,.131,coal,'iron')
    }
    for(const dy of [.52,1.044]) g.pipe(path(i,1.49,dy),path(i+1,1.49,dy),dy>.7?.047:.031,dy>.7?red:ink,'coat',6,dy>.7?.047:.031,false)
  }
  g.surface.mesh(new Float32Array(mesh.pos),new Uint32Array(mesh.indices))
}

function tower(g:Yard,art:Graphics) {
  const tint=0xd84730
  const s=new Batch()
  const count=36
  const wall=(k:number,h:number)=>at(radius(h),h,tau*k/count)
  for(let i=0;i<count;i++) {
    const j=i+1
    s.polygon([wall(i,.06),wall(j,.06),wall(j,13.43),wall(i,13.43)],cream)
  }
  g.surface.mesh(new Float32Array(s.pos),new Uint32Array(s.indices))
  const levels=[.06,.58,3.54,5.93,8.56,10.96,12.88,13.44]
  for(let i=0;i<levels.length-1;i++) {
    const a=levels[i],b=levels[i+1],color=[navy,cream,tint,cream,tint,cream,red][i]
    g.pipe(p(0,a,0),p(0,b,0),radius(a),color,'coat',count,radius(b),false)
    g.post(x,z,y+a,.057,radius(a)+.045,i===0?navy:ash,'iron',count)
  }
  for(const [h,theta] of [[2.28,-1.84],[4.77,-.32],[7.24,-1.03],[9.78,.44],[11.74,2.4],[2.98,2.67],[6.79,1.64]]) {
    const r=radius(h)
    g.box([.819,1.38,.235],at(r,h,theta),pearl,'coat',false,[0,theta,0])
    g.box([.642,1.19,.095],at(r+.108,h,theta),navy,'iron',false,[0,theta,0])
    g.box([.49,1.071,.061],at(r+.14,h,theta),0x466476,'window',false,[0,theta,0])
    g.box([.68,.077,.106],at(r+.154,h,theta),ash,'iron',false,[0,theta,0])
    g.box([.932,.091,.322],at(r,h-.69,theta),steel,'iron',false,[0,theta,0])
  }
  const theta=-.84
  g.box([1.66,2.54,.24],at(3.27,1.48,theta),ink,'iron',false,[0,theta,0])
  g.box([1.49,2.49,.142],at(3.38,1.48,theta),red,'coat',false,[0,theta,0])
  g.box([1.83,.123,.68],at(3.46,2.76,theta),navy,'coat',false,[0,theta,0])
  g.box([1.3,.059,.19],at(3.58,2.669,theta),salt,'lamp',false,[0,theta,0])
  art.mark('L–04',at(3.455,1.84,theta),.96,.415,salt,[Math.cos(theta),0,-Math.sin(theta)])
  spiral(g)
  // The stair needs a full head-height opening in the balcony. A solid
  // cylinder would stop the capsule roughly twelve steps below the landing.
  g.post(x,z,y+13.19,.4,2.4,navy,'iron',36,true)
  const platform=new Batch()
  const balcony=(points:XYZ[],color:number)=>{
    g.face(points,color,'coat')
    platform.polygon(points,color)
  }
  const start=tau*.04-.19,end=tau-1.304
  for(let k=0;k<26;k++) {
    const angle=start+(end-start)*k/26,next=start+(end-start)*(k+1)/26
    const a=at(2.36,13.58,angle),b=at(4.09,13.58,angle),c=at(4.09,13.58,next),d=at(2.36,13.58,next)
    const under=(p:XYZ)=>plus(p,[0,-.39,0])
    balcony([a,b,c,d],cream)
    balcony([under(d),under(c),under(b),under(a)],navy)
    balcony([under(b),under(c),c,b],navy)
    g.span(plus(b,[0,-.064,0]),plus(c,[0,-.064,0]),.054,.107,cream)
    if(k===0)balcony([under(a),under(b),b,a],navy)
    if(k===25) {
      balcony([under(c),under(d),d,c],navy)
      g.span(c,plus(c,[0,1.08,0]),.074,.074,ink)
      for(const h of [.48,1.04])g.span(plus(c,[0,h,0]),plus(d,[0,h,0]),.068,.068,h<1?ink:red)
      platform.polygon([c,d,plus(d,[0,1.08,0]),plus(c,[0,1.08,0])],ink)
    }
    const l=at(3.993,13.57,angle),r=at(3.993,13.57,next)
    platform.polygon([l,r,plus(r,[0,1.064,0]),plus(l,[0,1.064,0])],ink)
    g.pipe(l,at(3.993,14.67,angle),.038,ink,'coat',7)
    for(const level of [14.08,14.64]) g.pipe(at(3.993,level,angle),at(3.993,level,next),.037,level>14.1?red:ink,'coat',7)
    if(k%2===0)g.span(at(2.49,12.45,angle),at(3.93,13.32,angle),.113,.168,ink,'iron')
  }
  g.surface.mesh(new Float32Array(platform.pos),new Uint32Array(platform.indices))
}

function lantern(g:Yard) {
  g.post(x,z,y+13.57,.83,2.46,red,'coat',24,true)
  g.post(x,z,y+14.36,.138,2.56,cream,'coat',24)
  for(let i=0;i<14;i++) {
    const a=tau*i/14,b=tau*(i+1)/14
    g.pipe(at(2.315,14.43,a),at(2.315,17.38,a),.079,ink,'iron',8)
    g.damage.section({role:'pane',strength:.55},()=>{
      const pane=[at(2.315,14.45,a),at(2.315,14.45,b),at(2.315,17.3,b),at(2.315,17.3,a)]
      g.face(pane,0x68bbd4,'lantern')
      g.surface.mesh(new Float32Array(pane.flat()),new Uint32Array([0,1,2,0,2,3]))
    })
    for(const h of [14.72,16.76]) g.pipe(at(2.345,h,a),at(2.345,h,b),.046,ink,'iron',7)
  }
  g.post(x,z,y+14.45,.52,.79,ink,'iron',18,true)
  g.pipe(p(0,14.98,0),p(0,15.37,0),.88,amber,'iron',22,1.05)
  g.post(x,z,y+15.35,1.14,.905,0xffd989,'lamp',24,true)
  for(let i=0;i<9;i++)g.post(x,z,y+15.33+i*.129,.038,1.012,0xfcc85b,'iron',24)
  g.pipe(p(0,16.49,0),p(0,17.06,0),1.03,amber,'iron',22,.68)
  g.post(x,z,y+17.26,.225,2.78,ink,'iron',32,true)
  g.post(x,z,y+17.47,.167,2.81,red,'coat',32)
  g.pipe(p(0,17.634,0),p(0,19.28,0),2.748,red,'coat',32,.38)
  const cone=new Batch()
  for(let i=0;i<16;i++) {
    const a=i/16*tau,b=(i+1)/16*tau
    cone.polygon([at(2.748,17.63,a),at(2.748,17.63,b),p(0,19.52,0)],red)
  }
  g.surface.mesh(new Float32Array(cone.pos),new Uint32Array(cone.indices))
  for(let i=0;i<16;i++) {
    const a=i/16*tau
    g.pipe(at(2.75,17.65,a),at(.37,19.31,a),.044,0x81201c,'iron',6)
  }
  g.post(x,z,y+19.27,.28,.433,ink,'iron',16)
  g.post(x,z,y+19.55,1.22,.086,steel,'iron',10)
  g.post(x,z,y+20.75,.24,.135,0xffffff,'red',12)
}

function searchlight(group:Group) {
  // A soft volume in the glass lantern's rotating frame. Its base and beam
  // follow the tower's hinge, and the light goes dark when the mast gives way.
  const motor=new Group()
  motor.position.set(x,y+15.9,z)
  group.add(motor)
  const geometry=new ConeGeometry(3.95,61,24,1,true)
  geometry.translate(0,-30.5,0)
  geometry.rotateX(-Math.PI*.5)
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,side:DoubleSide,
    uniforms:{power:{value:0}},
    vertexShader:`
      varying float range;
      varying float weight;
      void main() {
        vec4 mv=modelViewMatrix*vec4(position,1.);
        range=clamp(position.z/61.,0.,1.);
        weight=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float power;
      varying float range;
      varying float weight;
      void main(){
        float fade=pow(max(0.,1.-range),1.8);
        gl_FragColor=vec4(vec3(1.,.817,.43),power*fade*(.04+weight*.18));
      }`,
  })
  motor.add(new Mesh(geometry,material))
  const ring=new Mesh(new TorusGeometry(.669,.076,7,24),new MeshBasicMaterial({color:0xffdd97}))
  ring.position.z=1.124
  motor.add(ring)
  return (time:number,night:number,damaged:boolean)=>{
    if(!damaged)motor.rotation.y=time*.61
    material.uniforms.power.value=damaged?0:night**1.42
    motor.visible=!damaged
  }
}

export function northwatch(g:Yard,art:Graphics) {
  g.post(x,z,y-.19,.357,5.04,ash,'cement',36,true)
  const beacon=g.damage.section({role:'landmark',strength:6.42,hinge:p(0,.27,3.47),axis:[1,0,0],turn:1.55,
    slide:[.18,.22,0],seconds:1.82,material:'concrete'},()=>{
    tower(g,art)
    lantern(g)
    const section=g.damage.current
    if(!section.group)throw new Error('Lighthouse needs a rotating beacon mount')
    const turn=searchlight(section.group)
    return (time:number,night:number)=>turn(time,night,section.failed)
  })
  cabin(g,'Northwatch keeper',[-89.54,26,-204.1],8.27,6.6,cream,red,navy)
  marker(g,art,[-93.02,26,-199.39],'NORTHWATCH','LIGHT   /   04',red,4.28)
  crate(g,[-89.8,26,-198.8],'Keeper stores',4)
  cableDrum(g,art,[-102.21,y,-203.68])
  for(let i=0;i<7;i++) {
    g.box([2.77,.066,1.83],[-98.1-i*.125,y+.012,-192.58-i*2.045],i%2?ash:pearl,'cement')
  }
  return beacon
}
