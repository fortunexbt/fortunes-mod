import * as T from 'three'
import { Kit, type P, front, half, pi, sides, tau, top } from './kit'
import { alloy, brass, dark, graphite, hero, ink, light, paint, steel, zinc } from './surfaces'
import { Panel, workshopPaint } from './switchgearPrint'

import { opticLens, type Control } from '../sim/circuit'

const zero:P=[0,0,0],face:P=[-half,0,pi]
const cream=paint(0xefe4bf),signal=paint(0xd5361c),amber=paint(0xf6b535)
const nickel=steel(0xe4ddca),black=paint(0x202527),green=light(0x70ff9a)
const slate=0x354f59

function screw(k:Kit,x:number,y:number,z:number,r=.011){
  k.pole(dark,[x,y-.003,z],[x,y+.001,z],r*1.17,r*1.17,10)
  k.pole(nickel,[x,y+.001,z],[x,y+.004,z],r,r*.86,10)
  k.box(ink,[x,y+.004,z],[r*1.34,.0008,r*.25],0,[0,13*x+5*z,0])
}

function feet(k:Kit,x:number,y:number,z:number){
  for(const a of sides)for(const b of sides){
    k.pole(ink,[a*x,y,b*z],[a*x,y+.023,b*z],.034,.038,16)
    k.pole(dark,[a*x,y+.019,b*z],[a*x,y+.028,b*z],.038,.036,16)
  }
}

function terminals(k:Kit,at:P,rot:P){
  k.frame(at,rot,()=>{
    k.box(ink,zero,[.139,.067,.012],.006)
    for(const s of sides){
      const x=s*.034
      k.pole(zinc,[x,0,.005],[x,0,.011],.027,.025,6)
      k.pole(s>0?signal:black,[x,0,.01],[x,0,.024],.022,.02,16)
      k.pole(brass,[x,0,.024],[x,0,.025],.013,.013,16)
      k.pole(ink,[x,0,.025],[x,0,.026],.008,.008,12)
    }
  })
}

function pilot(k:Kit,bulb:Kit,x:number,y:number,z:number,r:number){
  k.pole(ink,[x,y-.002,z],[x,y+r*.24,z],r*1.36,r*1.36,20)
  k.pole(nickel,[x,y+r*.23,z],[x,y+r*.48,z],r*1.26,r*1.15,20)
  k.pole(dark,[x,y+r*.47,z],[x,y+r*.54,z],r*1.06,r*1.06,20)
  bulb.orb(green,[x,y+r*.5,z],[r,r*.65,r],zero,18)
}

function switchbox(k:Panel,bulb:Kit){
  feet(k,.169,-.113,.202)
  k.box(dark,[0,-.076,0],[.46,.036,.58],.014)
  k.box(hero,[0,-.036,0],[.456,.096,.528],.02,zero,2)
  k.box(ink,[0,.009,0],[.44,.012,.561],.005)
  k.box(hero,[0,.015,0],[.444,.016,.564],.007)
  k.box(ink,[0,.024,-.038],[.359,.015,.374],.007)
  k.box(dark,[0,.028,-.038],[.332,.014,.354],.006)
  terminals(k,[0,-.035,-.264],front)
  k.box(black,[-.052,.024,.208],[.225,.007,.065],.003)
  k.decal('switchbox',[-.052,.028,.208],.21,.048,face)
  pilot(k,bulb,.117,.023,.208,.035)
  const hinge=.05444
  for(const s of sides){
    for(const d of sides)screw(k,s*.19,.023,d*.246)
    k.box(hero,[s*.18,.042,-.038],[.039,.044,.338],.016)
    k.box(black,[s*.177,.058,-.038],[.027,.013,.235],.006)
    k.pole(hero,[s*.166,hinge,-.038],[s*.202,hinge,-.038],.03,.026,16)
    k.pole(nickel,[s*.14,hinge,-.038],[s*.21,hinge,-.038],.017,.017,16)
    k.pole(dark,[s*.209,hinge,-.038],[s*.213,hinge,-.038],.012,.011,6)
    const spring:P[]=[]
    for(let i=0;i<=36;i++){
      const a=i*tau/9
      spring.push([s*(.145+.00063*i),hinge+.021*Math.cos(a),-.038+.021*Math.sin(a)])
    }
    k.path(brass,spring,.00245,36,5)
    for(let j=0;j<7;j++)k.box(ink,[s*.228,-.036,.025*j-.086],[.004,.045,.009],.002)
  }

  const rocker=new Panel()
  rocker.box(black,[0,-.012,0],[.285,.044,.309],.011)
  for(const s of sides){
    rocker.frame([0,.001,s*.079],[s*-.118,0,0],()=>{
      rocker.box(s>0?signal:cream,zero,[.284,.034,.157],.012,zero,2)
      if(s>0)rocker.box(cream,[0,.0174,-.014],[.014,.0014,.062])
      else rocker.add(black,new T.RingGeometry(.024,.034,28),[0,.0177,.014],undefined,top)
      for(let j=0;j<3;j++)
        rocker.box(s>0?paint(0x96261b):paint(0xbcaf92),[0,.017,s*(.039+.01*j)],[.192,.003,.004],.001)
    })
  }
  const action=rocker.part('rocker')
  action.position.set(0,hinge,-.038)
  return action
}

function pressurePad(k:Panel,bulb:Kit){
  k.box(ink,[0,-.052,0],[1.64,.04,1.64],.018)
  k.box(hero,[0,-.016,0],[1.623,.077,1.623],.034)
  k.box(ink,[0,.013,0],[1.372,.031,1.372],.015)
  for(let i=0;i<4;i++)k.frame(zero,[0,i*half,0],()=>{
    for(const s of sides){
      k.box(amber,[s*.424,.023,.728],[.403,.002,.071])
      for(let j=0;j<6;j++)
        k.box(black,[s*(.258+j*.066),.024,.728],[.03,.002,.083],0,[0,.55,0])
      k.box(dark,[s*.163,.023,.729],[.107,.006,.064],.003)
      bulb.frame(zero,[0,i*half,0],()=>bulb.box(green,[s*.163,.027,.729],[.086,.007,.034],.003))
    }
    screw(k,.72,.022,.72,.025)
    k.decal('pressurePad',[0,.0235,.729],.193,.044,top)
  })
  const plate=new Panel()
  plate.box(dark,[0,.028,0],[1.318,.049,1.318],.014)
  plate.box(zinc,[0,.049,0],[1.302,.023,1.302],.011)
  const cleat=new T.OctahedronGeometry()
  for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++){
    if(x*x+z*z<9||Math.abs(x*z)===25)continue
    plate.add(alloy,cleat,[x*.112,.06,z*.112],[.058,.012,.016],[0,(x+z)%2?pi/4:-pi/4,0])
  }
  for(const s of sides)for(const d of sides)screw(plate,s*.57,.061,d*.57,.026)
  plate.pole(dark,[0,.06,0],[0,.065,0],.28,.271,44)
  plate.decal('pedana',[0,.0655,0],.538,.538,face)
  return plate.part('plate')
}

function timer(k:Panel,bulb:Kit){
  feet(k,.208,-.211,.175)
  k.box(dark,[0,-.17,0],[.54,.043,.48],.015)
  k.box(hero,[0,-.047,0],[.522,.268,.428],.035,zero,2)
  k.box(ink,[0,.078,0],[.532,.023,.471],.01)
  k.box(hero,[0,.093,0],[.54,.034,.48],.015)
  k.box(black,[0,-.032,-.218],[.412,.109,.012],.006)
  k.decal('timer',[0,-.032,-.2245],.36,.082)
  terminals(k,[0,-.052,.214],zero)
  for(const s of sides){
    for(const d of sides)screw(k,s*.236,.11,d*.206)
    for(let j=0;j<5;j++){
      const y=-.119+j*.031
      k.box(ink,[s*.26,y,.034],[.005,.014,.252],.002)
      k.box(hero,[s*.263,y+.007,.034],[.012,.01,.262],.004,[0,0,s*.31])
    }
  }
  const dial:P=[-.046,.11,0]
  k.frame(dial,zero,()=>{
    k.lathe(ink,zero,[[.13,0],[.199,-.005],[.203,.01],[.199,.023],[.188,.026],[.13,.026]],zero,52)
    k.lathe(nickel,zero,[[.165,.019],[.195,.017],[.195,.043],[.188,.05],[.176,.05],[.173,.029]],zero,56)
    k.pole(black,[0,.019,0],[0,.033,0],.178,.178,52)
    k.decal('dial',[0,.034,0],.346,.346,face)
    for(let i=0;i<60;i++)k.frame(zero,[0,i*tau/60,0],()=>{
      k.box(dark,[0,.033,.195],[.006,.019,.004])
    })
    k.lathe(black,zero,[[.017,.033],[.04,.034],[.043,.061],[.041,.087],[.032,.094],[0,.094]],zero,32)
    for(let j=0;j<20;j++)k.frame(zero,[0,tau*j/20,0],()=>{
      k.box(graphite,[0,.074,.042],[.007,.03,.004],.0015)
    })
    k.pole(nickel,[0,.093,0],[0,.101,0],.023,.018,22)
    k.box(ink,[0,.1009,0],[.024,.0002,.005],0,[0,.53,0])
  })
  k.box(black,[.201,.112,0],[.09,.009,.33],.004)
  pilot(k,bulb,.201,.117,.095,.029)
  for(const [z,color] of [[-.092,signal],[-.008,cream]] as const){
    k.pole(ink,[.201,.115,z],[.201,.132,z],.034,.031,16)
    k.pole(color,[.201,.131,z],[.201,.145,z],.024,.022,16)
    k.box(black,[.201,.145,z],[.03,.002,.005],0,[0,z*22,0])
  }
  const index=new Panel()
  index.shell(signal,[[-.064,.014,.046,.054],[.023,.014,.046,.054],[.157,.005,.046,.054],[.168,.001,.047,.052]],.001)
  index.box(brass,[0,.05,-.055],[.029,.009,.019],.003)
  const hand=index.part('index')
  hand.position.set(...dial)
  return hand
}

function photocell(k:Panel,bulb:Kit){
  const [,y,z]=opticLens
  k.box(ink,[0,-.2145,.039],[.337,.02,.297],.009)
  k.box(hero,[0,-.19,.039],[.356,.04,.32],.018)
  for(const a of sides)for(const b of sides)screw(k,a*.139,-.17,.039+b*.123,.014)
  k.lathe(dark,[0,0,.033],[[.032,-.174],[.091,-.17],[.091,-.152],[.08,-.143],[.046,-.139],[.046,-.096],[.061,-.09],[.061,-.078]],zero,24)
  k.pole(brass,[0,-.144,.033],[0,-.132,.033],.062,.062,8)
  k.box(hero,[0,-.083,.033],[.316,.034,.107],.014)
  for(const s of sides){
    k.box(hero,[s*.144,-.006,.033],[.03,.185,.107],.014)
    k.pole(dark,[s*.129,y,.033],[s*.165,y,.033],.047,.047,20)
    k.pole(nickel,[s*.164,y,.033],[s*.176,y,.033],.032,.03,6)
    k.pole(ink,[s*.175,y,.033],[s*.177,y,.033],.014,.014,6)
  }
  k.box(hero,[0,y,.033],[.258,.25,.275],.034,zero,2)
  k.box(ink,[0,y,.146],[.257,.244,.017],.008)
  k.box(hero,[0,y,.16],[.258,.245,.026],.012)
  k.decal('photocell',[0,y+.045,.1735],.194,.044,zero)
  terminals(k,[0,y-.038,.173],zero)
  pilot(k,bulb,.071,.19,.093,.03)
  k.box(amber,[-.026,.19,.026],[.107,.003,.195],.001)
  k.box(black,[-.026,.192,.052],[.025,.002,.096])
  k.quad(black,[-.067,.193,.004],[.015,.193,.004],[-.025,.193,-.054],[-.027,.193,-.054])
  for(const s of sides)screw(k,s*.095,.19,-.04)
  k.frame([0,y,0],top,()=>{
    k.lathe(ink,zero,[[.068,.096],[.115,.096],[.115,.116],[.107,.12],[.107,.139],[.095,.148],[.074,.146]],zero,40)
    k.pole(amber,[0,.12,0],[0,.144,0],.109,.109,40)
    for(let i=0;i<36;i++)k.frame(zero,[0,tau*i/36,0],()=>{
      k.box(dark,[0,.131,.109],[.006,.021,.003])
    })
    k.lathe(black,zero,[[.071,.142],[.104,.142],[.104,.181],[.1,.19],[.094,.193],[.079,.193],[.076,.187],[.076,.167],[.071,.142]],zero,48)
    k.ring(nickel,[0,.188,0],.101,.0025,top,40)
    k.ring(brass,[0,.191,0],.081,.002,top,40)
  })
  k.glass([0,y,z+.026],.079,.026,top)
}

const builders={switchbox,pressurePad,timer,photocell}
const templates=new Map<Control,T.Group>()
const live=new T.MeshBasicMaterial({vertexColors:true})
const idle=new T.MeshStandardMaterial({color:0x305045,vertexColors:true,metalness:.28,roughness:.22})
export function switchgear(id:Control,tint=slate):T.Group{
  let template=templates.get(id)
  if(!template){
    const body=new Panel(),bulb=new Kit()
    const moving=builders[id](body,bulb)
    template=body.part(id)
    if(moving)template.add(moving)
    const lamp=bulb.build().children[0] as T.Mesh
    lamp.name='pilot'
    lamp.material=idle
    template.add(lamp)
    poseSwitchgear(template,id,false,0,0)
    templates.set(id,template)
  }
  const root=template.clone()
  root.traverse(o=>{
    if(o instanceof T.Mesh&&o.name!=='pilot')o.material=workshopPaint(tint)
  })
  return root
}

export function poseSwitchgear(root:T.Object3D,id:Control,powered:boolean,time:number,phase:number,inverted=false){
  const lamp=root.getObjectByName('pilot')
  if(lamp instanceof T.Mesh){
    lamp.material=powered?live:idle
    // All energized pilot lamps share the same supply and gentle ripple.
    if(powered)live.color.setScalar(1.7+.12*Math.sin(time*5.2))
  }
  if(id==='switchbox'){
    const rocker=root.getObjectByName('rocker')
    if(rocker)rocker.rotation.x=powered?.232:-.232
  }else if(id==='pressurePad'){
    const plate=root.getObjectByName('plate')
    if(plate)plate.position.y=powered!==inverted?-.025:0
  }else if(id==='timer'){
    const hand=root.getObjectByName('index')
    if(hand)hand.rotation.y=-tau*phase
  }
}
