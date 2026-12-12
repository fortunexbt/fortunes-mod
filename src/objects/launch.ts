import * as T from 'three'
import { SEA_LEVEL } from '../world-contract'
import type { Ride } from '../sim/vehicles'
import { type P, half, pi, sides, tau, top } from './kit'
import { type Skin, alloy, brass, dark, hero, light, paint, rubber, steel, zinc } from './surfaces'
import { gelcoat, orange, Yard } from './launchFinish'
import { outboard, propeller, screwPoint, stations, transom } from './launchLines'
import { cockpit } from './launchCabin'

export { launchEye, launchSeat } from './launchLines'
type Frame=typeof stations[number]
const zero:P=[0,0,0]
const chrome=steel(0xe4e6d9),tar=rubber(0x20282a),cream=paint(0xffefd0),petrol=paint(0x16434a)
const teak=paint(0x995329),cord=rubber(0xdec99d),orangeRing=rubber(0xed5927)
const hullPaint=[petrol,petrol,petrol,cream,petrol,hero,cream,hero]
const mix=T.MathUtils.lerp

function topside(f:Frame,s:number,t:number):P {
  return [s*mix(f.chine,f.beam,t),mix(f.bilge,f.sheer,t),f.z]
}
function strakes(f:Frame,s:number):P[]{
  const {z,keel,chine,bilge}=f
  return [[0,keel,z],[s*chine*.54,mix(keel,bilge,.45),z],[s*chine,bilge,z],
    ...[.128,.162,.204,.486,.92,1].map(t=>topside(f,s,t))]
}

function lettering(k:Yard,s:number,a:Frame,b:Frame,registration:boolean){
  const u=(f:Frame)=>registration?(f.z+1.88)/.8:(f.z+.68)/1.88
  const p=(f:Frame,t:number):P=>{
    const v=topside(f,s,t)
    v[0]+=s*.004
    return v
  }
  const [l,r]=s>0?[b,a]:[a,b]
  const u0=s>0?1-u(l):u(l),u1=s>0?1-u(r):u(r)
  k.inlay(registration?'number':'office',[p(l,.518),p(r,.518),p(r,.891),p(l,.891)],[u0,0,u1,0,u1,1,u0,1])
}

function hull(k:Yard){
  for(const s of sides){
    const face=(skin:Skin,a:P,b:P,c:P,d:P)=>s>0?k.quad(skin,a,b,c,d):k.quad(skin,d,c,b,a)
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i]
      const prev=strakes(a,s),next=strakes(b,s)
      for(let j=0;j<hullPaint.length;j++)face(hullPaint[j],prev[j],prev[j+1],next[j+1],next[j])
      if(i===5||i===6||i>=8&&i<=10)lettering(k,s,a,b,i<=6)
      const cap=(f:Frame,n:number,h=0):P=>[s*n,f.sheer+h,f.z]
      const rim=(f:Frame)=>cap(f,f.beam)
      const edge=(f:Frame)=>cap(f,f.beam*.921,.014)
      face(cream,rim(a),edge(a),edge(b),rim(b))
      if(i<=7){
        const trim=(f:Frame)=>cap(f,f.beam*.79,.016)
        const center=(f:Frame)=>cap(f,0,.043)
        face(hero,edge(a),trim(a),trim(b),edge(b))
        const points=[trim(a),center(a),center(b),trim(b)]
        if(s<0)points.reverse()
        k.inlay('teak',points,points.flatMap(([x,,z])=>[(z+2.72)/2.04,.01+Math.abs(x)*1.24]))
      }else{
        const lip=(f:Frame)=>cap(f,.815,.013)
        const sill=(f:Frame):P=>[s*.795,-.196,f.z]
        face(teak,edge(a),lip(a),lip(b),edge(b))
        face(cream,lip(a),sill(a),sill(b),lip(b))
      }
    }
    const rail=(width:number,height:number):P[]=>stations.map(f=>[s*(f.beam+width),f.sheer+height,f.z])
    k.path(tar,rail(.002,-.026),.039,41,9)
    k.path(chrome,rail(.038,-.023),.008,41,6)
    k.path(chrome,stations.slice(0,8).map(f=>[s*f.beam*.79,f.sheer+.019,f.z]),.007,22,6)
    k.path(cream,stations.slice(4).map(f=>[s*f.chine,f.bilge,f.z]),.016,24,7)
    k.path(teak,stations.slice(7).map(f=>[s*.811,f.sheer+.012,f.z]),.022,17,7)
    k.path(chrome,stations.slice(7).map(f=>[s*.811,f.sheer+.035,f.z]),.006,16,6)
    for(const z of [-.54,-.07,.42,.89,1.39,1.8]){
      k.box(cream,[s*.792,.066,z],[.048,.517,.049],.01,[0,0,-s*.039])
      k.pole(zinc,[s*.76,.213,z],[s*.782,.213,z],.007,.007,7)
    }
    k.pole(teak,[s*.766,.116,-.557],[s*.766,.116,1.31],.024)
  }
  for(const [f,d] of [[stations[0],-1],[transom,1]] as const){
    const a=strakes(f,-d),b=strakes(f,d)
    for(let j=1;j<hullPaint.length;j++)k.quad(hullPaint[j],a[j],b[j],b[j+1],a[j+1])
    const [center,l,r]=[a[0],a[1],b[1]]
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...center,...r,...l],3))
    g.computeVertexNormals()
    k.add(petrol,g)
  }
  k.pole(chrome,[0,.451,-2.729],[0,.559,-2.729],.024)
  k.path(chrome,stations.slice(0,8).map(f=>[0,f.sheer+.046,f.z]),.012,19,7)
  k.pole(tar,[-.931,.315,1.94],[.931,.315,1.94],.039)
  k.pole(chrome,[-.948,.319,1.977],[.948,.319,1.977],.008)
  k.box(cream,[0,.058,1.802],[1.637,.565,.267],.018)
  k.box(teak,[0,.346,1.811],[1.661,.041,.253],.012)
  k.sign('teak',[0,.368,1.811],1.636,.238,top)
  k.box(cream,[0,.061,-.751],[1.644,.642,.149],.027)
  k.box(tar,[0,-.213,.503],[1.605,.053,2.351],.013)
  k.sign('teak',[0,-.185,.501],2.326,1.586,[-half,0,half])
  k.sign('name',[-.569,.161,1.945],.579,.168)
  k.sign('number',[.559,.148,1.945],.386,.151)
}

function cleat(k:Yard,at:P,turn=0){
  k.frame(at,[0,turn,0],()=>{
    k.box(chrome,[0,.007,0],[.191,.018,.062],.008)
    for(const d of sides){
      k.pole(alloy,[d*.044,.01,0],[d*.053,.052,0],.016,.013,8)
      k.pole(dark,[d*.078,.014,0],[d*.078,.021,0],.006,.006,6)
    }
    k.path(chrome,[[-.131,.068,0],[-.074,.055,0],[.072,.055,0],[.131,.068,0]],.014,9,7)
  })
}

function fittings(k:Yard){
  cleat(k,[0,.529,-2.13])
  const turns=4.75
  const lines:P[]=[]
  for(let i=0;i<=80;i++){
    const a=turns*tau*i/80,r=.046+.0029*a
    lines.push([-.297+r*Math.sin(a),.468-.014*Math.cos(a)-.00007*i,-1.272+r*1.41*Math.cos(a)])
  }
  const line=lines[lines.length-1]
  lines.push([line[0]-.05,.482,-1.544],[-.366,.498,-1.793],[-.105,.534,-2.141],
    [-.031,.561,-2.164],[.066,.563,-2.143],[.054,.565,-2.102],[-.063,.57,-2.113],[-.097,.548,-2.242])
  k.path(cord,lines,.01,144,6)
  k.path(rubber(0xb39465),lines.map(([x,y,z])=>[x,y+.009,z]),.0015,144,4)
  for(const s of sides){
    const z=1.503
    cleat(k,[s*.861,.361,z],half)
    const lamp=s<0?light(0xff3820):light(0x31ffae)
    k.frame([s*.722,.444,-1.439],[0,s*.22,0],()=>{
      k.box(chrome,zero,[.123,.023,.198],.011)
      k.box(tar,[0,.017,0],[.106,.02,.172],.009)
      k.orb(lamp,[s*.018,.039,-.019],[.043,.038,.058],zero,12)
      k.orb(chrome,[-s*.016,.05,.011],[.039,.044,.069],zero,12)
      k.box(chrome,[0,.039,.047],[.093,.06,.025],.011)
    })
    const rail:P[]=[[s*.528,.492,-1.995],[s*.555,.589,-1.953],[s*.621,.613,-1.773],
      [s*.77,.596,-1.455],[s*.839,.568,-1.187],[s*.86,.418,-1.082]]
    k.path(chrome,rail,.013,17,7)
    for(const [x,y,z] of [rail[0],rail[5]])k.pole(alloy,[x,y-.012,z],[x,y+.009,z],.032,.024,10)
    k.pole(chrome,[s*.709,.19,1.937],[s*.709,.19,1.991],.012)
    k.ring(chrome,[s*.709,.173,1.996],.026,.006,[0,half,0],13)
  }
  k.box(chrome,[0,.565,-2.421],[.103,.033,.157],.015)
  k.orb(chrome,[0,.579,-2.438],[.051,.039,.064],zero,12)
  k.orb(light(0xffe6a3),[0,.575,-2.488],[.041,.024,.021],zero,12)
  k.pole(chrome,[.715,.35,1.813],[.715,1.002,1.854],.014,.011)
  k.pole(dark,[.715,.353,1.813],[.715,.439,1.819],.029,.021)
  k.pole(tar,[.715,.946,1.85],[.715,.982,1.854],.047,.042)
  k.pole(light(0xffe9bc),[.715,.981,1.854],[.715,1.045,1.858],.039,.036,16)
  k.orb(chrome,[.715,1.047,1.858],[.044,.018,.044],zero,12)
  // Flat double-braid lashing and a tucked-away fender on the port quarter.
  k.path(cord,[[-.812,.36,1.493],[-.872,.424,1.474],[-.979,.383,1.455],[-1.001,.275,1.421]],.008,9,6)
  k.frame([-.996,.122,1.413],[.141,.053,.166],()=>{
    k.lathe(rubber(0xfaf0d2),zero,[[0,-.211],[.039,-.207],[.064,-.166],[.065,.124],[.059,.151],[.026,.179],[0,.184]],zero,16)
    for(const s of sides)k.pole(petrol,[0,s*.114,0],[0,s*.151,0],.067,.064,16)
    k.ring(petrol,[0,.18,0],.022,.008,zero,12)
  })
}

function stern(k:Yard){
  k.box(cream,[0,-.006,1.43],[1.578,.353,.579],.033)
  k.box(petrol,[0,.19,1.427],[1.588,.083,.582],.037)
  k.box(rubber(0xf4deaf),[0,.239,1.44],[1.54,.064,.561],.03)
  const center:P=[-.391,.318,1.413]
  k.ring(orangeRing,center,.217,.051,top,36)
  for(let j=0;j<4;j++){
    const a=j*half+.173
    k.ring(rubber(0xf5ebca),center,.217,.053,[-half,0,a],6,.372)
    const knots:P[]=[]
    for(let i=0;i<=5;i++){
      const b=a+.166+i*half/5,r=.267+.039*Math.sin(i*pi/5)
      knots.push([center[0]+r*Math.cos(b),.318-.027*Math.sin(i*pi/5),center[2]-r*Math.sin(b)])
    }
    k.path(cord,knots,.007,9,6)
  }
  k.frame([.375,.266,1.429],[0,-.087,0],()=>{
    k.box(dark,[0,.069,0],[.464,.14,.31],.031)
    k.box(paint(0xa6b29a),[0,.077,0],[.465,.114,.312],.024)
    k.box(paint(0xb8c3a9),[0,.159,0],[.479,.064,.326],.024)
    for(const s of sides){
      k.box(brass,[.141*s,.123,.164],[.051,.067,.016],.006)
      k.box(zinc,[.141*s,.114,.178],[.026,.051,.014],.004)
    }
    k.path(tar,[[-.103,.185,0],[-.084,.228,0],[.084,.228,0],[.103,.185,0]],.013,11,7)
    k.sign('permit',[-.138,.192,-.035],.106,.135,[-half,0,.157])
  })
  k.box(tar,[0,.159,1.95],[.533,.41,.054],.017)
  for(const s of sides){
    k.box(zinc,[s*.148,.145,1.995],[.068,.454,.096],.02)
    k.pole(chrome,[s*.148,.289,1.984],[s*.148,.202,2.161],.038)
    k.pole(brass,[s*.148,.288,1.95],[s*.148,.288,2.052],.017,.017,6)
    k.path(tar,[[s*.358,.334,1.839],[s*.334,.439,1.927],[s*.266,.399,2.122],[s*.122,.195,2.142]],.014,12,7)
  }
  k.pole(zinc,[-.19,.216,2.127],[.19,.216,2.127],.046)
}

function motor(){
  const k=new Yard()
  const graphite=paint(0x233640)
  k.shell(graphite,[[1.991,.146,.119,.479],[2.075,.212,.074,.539],
    [2.474,.234,.074,.531],[2.598,.215,.132,.467]],.046)
  k.shell(cream,[[1.991,.154,.335,.586],[2.089,.234,.333,.688],
    [2.47,.234,.339,.688],[2.599,.218,.348,.637]],.052)
  k.box(tar,[0,.337,2.295],[.481,.031,.629],.015)
  k.box(graphite,[0,.618,2.573],[.268,.091,.092],.025)
  for(const s of sides){
    k.sign('hours',[s*.236,.504,2.279],.371,.146,[0,s*half,0])
    for(let j=0;j<6;j++){
      k.box(tar,[s*.232,.207,2.229+j*.045],[.017,.104,.02],.007,[-.26,0,0])
      k.box(chrome,[s*.236,.208,2.235+j*.045],[.018,.102,.005],.002,[-.26,0,0])
    }
  }
  k.sign('motor',[0,.491,2.602],.365,.143)
  k.box(tar,[0,.198,2.589],[.274,.076,.031],.014)
  for(let i=-1;i<=1;i++)k.box(zinc,[0,.199+i*.021,2.604],[.237,.005,.009],.002)
  k.pole(graphite,[0,.134,2.246],[0,-.422,2.296],.126,.068,14)
  k.box(graphite,[0,-.219,2.315],[.107,.436,.152],.035,[-.094,0,0])
  k.box(zinc,[0,-.288,2.344],[.253,.021,.393],.009)
  k.pole(graphite,[0,-.466,2.062],[0,-.466,2.415],.019,.068,16)
  k.box(graphite,[0,-.552,2.306],[.029,.223,.118],.011,[-.34,0,0])
  k.pole(chrome,[0,-.466,2.392],[0,-.466,2.526],.027)
  const shell=k.part('outboard',outboard)
  const fan=new Yard()
  fan.pole(brass,[0,0,-.046],[0,0,.052],.05,.031,16)
  for(let i=0;i<3;i++)fan.frame(zero,[0,0,i*tau/3],()=>{
    fan.orb(brass,[.016,.103,0],[.054,.086,.011],[.067,-.564,-.328],12)
  })
  const screw=fan.part('propeller')
  screw.position.set(...propeller).sub(new T.Vector3(...outboard))
  shell.add(screw)
  return shell
}

let template:T.Group|undefined
export function launch(tint=orange){
  if(!template){
    const root=new T.Group(),k=new Yard()
    root.name='launch'
    hull(k)
    fittings(k)
    stern(k)
    cockpit(k,root)
    root.add(k.part('hull'),motor())
    template=root
  }
  const copy=template.clone()
  if(tint!==orange)copy.traverse(o=>{
    if(o instanceof T.Mesh&&o.material===gelcoat())o.material=gelcoat(tint)
  })
  return copy
}

export function poseLaunch(root:T.Group,ride:Ride){
  const turn=(name:string,axis:'x'|'y'|'z',angle:number)=>{
    const part=root.getObjectByName(name)
    if(part)part.rotation[axis]=angle
  }
  turn('outboard','y',-ride.steer)
  turn('propeller','z',ride.spin)
  turn('steering','z',ride.steer*3.1)
  turn('throttle','x',-(ride.throttle??0)*.62)
  turn('knots','z',2.32-4.64*Math.min(1,ride.speed*1.943844/70))
  turn('revs','z',2.32-4.64*ride.rpm)
}

export function launchWash(ride:Ride,wake:(point:T.Vector3,strength:number)=>void,
  spray:(point:T.Vector3,along:T.Vector3,power:number)=>void){
  if(!ride.ground)return
  const power=Math.abs(ride.throttle??0)*ride.rpm
  const wash=Math.min(1.3,ride.speed*.039+power*.54)*ride.ground
  if(wash<.09)return
  const {prevRot:q,previous:origin}=ride.p
  const stern=screwPoint(ride.steer).applyQuaternion(q).add(origin)
  const d=(ride.throttle??0)<0?-1:1
  const jet=new T.Vector3(-d*Math.sin(ride.steer),.28,d*Math.cos(ride.steer)).applyQuaternion(q)
  stern.addScaledVector(jet,.33)
  stern.y=SEA_LEVEL+.09
  wake(stern,wash)
  spray(stern,jet,wash*.52)
  if(ride.speed<4)return
  for(const s of sides){
    const chine=new T.Vector3(s*.938,-.221,-.35).applyQuaternion(q).add(origin)
    if(chine.y>SEA_LEVEL+.31)continue
    chine.y=SEA_LEVEL+.059
    spray(chine,new T.Vector3(s*.93,.19,.64).applyQuaternion(q),wash*.32)
  }
}
