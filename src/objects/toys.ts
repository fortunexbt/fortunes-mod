import * as T from 'three'
import { Kit, type P, pi, sides, tau, top } from './kit'
import { alloy, brass, cloth, cyan, dark, graphite, hero, ink, ivory, light, orange, paint, teal, yellow, zinc } from './surfaces'

export function ball() {
  const k = new Kit()
  const panels = [hero,ivory,paint(0x169bd5),ivory,yellow,ivory]
  const cut = pi/15
  const orient: P = [.13,.37,-.225]
  k.frame([0,0,0],orient,()=>{
    for (let j=0;j<6;j++) {
      const t = tau*j/6
      const g = new T.SphereGeometry(.6,10,26,t,tau/6,cut,pi-2*cut)
      const attr = g.getAttribute('position')
      for (let i=0;i<attr.count;i++) {
        const du = g.getAttribute('uv').getX(i)
        const scale = 1-.011*(2*du-1)**6
        attr.setXYZ(i,attr.getX(i)*scale,attr.getY(i),attr.getZ(i)*scale)
      }
      g.computeVertexNormals()
      k.add(panels[j],g)
    }
    for (const s of sides) {
      k.add(ivory,new T.SphereGeometry(.602,36,6,0,tau,s===1?0:pi-cut,cut+.003))
      k.ring(ivory,[0,.586*s,0],.123,.004,top,32)
    }
    k.pole(paint(0xdad7c2),[0,.599,0],[0,.605,0],.039,.039,18)
    k.pole(ivory,[0,.605,0],[0,.618,0],.024,.023,16)
    k.box(ivory,[0,.62,.017],[.038,.009,.052],.004)
  })
  return k.build(0xf93d32)
}

export function buoy() {
  const k = new Kit()
  const cord = cloth(0x354e53)
  const center= .177
  const shell: [number,number][] = [
    [.093,-.619],[.16,-.562],[.274,-.477],[.412,-.362],[.526,-.219],[.601,-.067],
    [.637,.073],[.645,.193],[.634,.322],[.592,.456],[.52,.579],[.423,.69],
    [.314,.766],[.195,.818],[.102,.841],[0,.847],
  ]
  k.lathe(hero,[0,0,0],shell,undefined,48)
  k.lathe(ivory,[0,0,0],[[.639,.064],[.648,.195],[.641,.279]],undefined,48)
  k.lathe(teal,[0,0,0],[[.643,.118],[.649,.16],[.65,.175]],undefined,48)
  for (let i=0;i<8;i++) {
    const t=i*tau/8+pi/8
    const to=(r:number,y:number):P=>[Math.sin(t)*r,y,Math.cos(t)*r]
    const path = shell.slice(0,-1).map(([r,y])=>to(r+.002,y))
    k.path(i%2===0?cord:ivory,path,.007,30,6)
    k.pole(zinc,to(.097,-.629),to(.207,-.528),.009,.009,7)
    k.box(dark,to(.633,.067),[.046,.058,.02],.006,[0,t,0])
    k.box(alloy,to(.645,.076),[.027,.023,.009],.004,[0,t,0])
  }
  k.ring(ink,[0,.838,0],.085,.009,top,20)
  k.pole(ivory,[0,.828,0],[0,.85,0],.088,.072,20)
  k.pole(graphite,[0,-.685,0],[0,-.567,0],.097,.148,22)
  k.ring(alloy,[0,-.599,0],.14,.017,top,22)
  k.pole(brass,[0,-.712,0],[0,-.637,0],.079,.115,16)
  k.ring(zinc,[0,-.767,0],.066,.017,[0,0,0],20)
  for (const t of [0,pi]) k.wrap('buoy',[0,center+.049,0],.651,.274,.087,t)
  return k.build(0xff6a24)
}

export function duck() {
  const k = new Kit()
  const bill = paint(0xf4651e)
  const cheek = paint(0xf99245)
  const body = new T.SphereGeometry(1,40,28)
  const p = body.getAttribute('position')
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const back = Math.max(0,z)**5
    p.setXYZ(i,x*.593*(1-y*.055-z*.085),Math.max(-.596,-.229+y*.388+.195*back),.052+z*.645+.034*back)
  }
  body.computeVertexNormals()
  k.add(hero,body)
  k.pole(paint(0xf4ac19),[0,-.6,.04],[0,-.58,.04],.237,.261,32)
  k.orb(hero,[0,.213,-.247],[.402,.381,.376],[.022,0,0],36)
  k.orb(hero,[.025,.537,-.19],[.093,.052,.109],[-.17,.23,.26],20)
  for (const s of sides) {
    k.orb(hero,[s*.524,-.173,.114],[.147,.231,.391],[-.237,-s*.058,.076*s],28)
    for (let j=0;j<2;j++) {
      k.orb(hero,[s*(.621-j*.022),-.195+.059*j,.199+j*.051],[.047,.063,.193],[-.313-j*.092,-.088*s,.042*s],18)
    }
    k.orb(paint(0x29272a),[s*.201,.296,-.549],[.065,.077,.055],[-.142,-.481*s,0],22)
    k.orb(light(0xfffeec),[s*.199-.008,.321,-.597],[.015,.017,.007],[0,-.35*s,0],12)
    k.orb(cheek,[s*.289,.185,-.501],[.049,.025,.014],[0,-.804*s,-.067*s],16)
  }
  k.orb(paint(0xe65a1d),[0,.123,-.595],[.181,.06,.134],[.08,0,0],24)
  k.orb(paint(0x85352a),[0,.153,-.603],[.192,.042,.137],[.048,0,0],24)
  k.orb(bill,[0,.181,-.59],[.207,.056,.153],[.075,0,0],28)
  for (const s of sides) k.orb(paint(0x943711),[s*.074,.227,-.652],[.014,.005,.009],[.182,0,0],12)
  return k.build(0xffce22)
}

function turbine() {
  const k = new Kit()
  for (let j=0;j<12;j++) {
    const t = tau*j/12
    const to=(r:number,u:number,v:number):P=>[r*Math.sin(t+u),v,r*Math.cos(t+u)]
    const a=to(.05,-.13,-.023), b=to(.252,-.213,-.034), c=to(.251,.148,.029), d=to(.05,.241,.029)
    k.quad(zinc,a,b,c,d)
    k.quad(dark,d,c,b,a)
    k.pole(alloy,b,c,.006,.006,6)
  }
  k.pole(dark,[0,-.052,0],[0,.077,0],.071,.058,20)
  k.pole(orange,[0,.076,0],[0,.09,0],.055,.046,16)
  k.pole(alloy,[0,.089,0],[0,.097,0],.027,.027,6)
  return k.build()
}

export function thruster() {
  const k = new Kit()
  k.lathe(hero,[0,0,0],[
    [.245,-.278],[.299,-.236],[.321,-.186],[.337,-.07],[.337,.327],[.34,.409],
    [.331,.471],[.31,.483],[.279,.477],[.269,.439],[.266,.364],
  ],undefined,36)
  k.lathe(graphite,[0,0,0],[[.271,.439],[.258,.412],[.258,.286],[0,.276]],undefined,32)
  k.lathe(zinc,[0,0,0],[[.221,-.252],[.225,-.474],[.241,-.49],[.266,-.49],[.27,-.468],[.256,-.31],[.267,-.231]],undefined,32)
  k.pole(ink,[0,-.382,0],[0,-.166,0],.224,.242,32)
  k.ring(cyan,[0,-.39,0],.173,.009,top,28)
  k.ring(alloy,[0,.466,0],.316,.015,top,36)
  k.ring(dark,[0,.451,0],.239,.011,top,36)
  k.ring(ink,[0,.451,0],.115,.008,top,32)
  k.ring(ink,[0,.451,0],.178,.006,top,32)
  for (const y of [-.161,.259]) k.ring(dark,[0,y,0],.337,.016,top,32)
  for (let j=0;j<12;j++) {
    const t=tau*j/12
    const to=(r:number,y:number):P=>[Math.sin(t)*r,y,Math.cos(t)*r]
    k.pole(zinc,to(.083,.454),to(.279,.451),.006,.006,7)
    k.pole(dark,to(.307,.466),to(.307,.485),.015,.015,6)
    k.box(ink,to(.34,.339),[.073,.089,.009],.004,[0,t,0])
    k.box(yellow,to(.347,.343),[.051,.023,.009],.004,[0,t,0])
    k.box(zinc,to(.269,-.375),[.043,.184,.023],.007,[.086,t,0])
    if (j%3===0) {
      k.pole(alloy,to(.338,-.158),to(.338,.262),.021,.021,10)
      for (const y of [-.157,.261]) k.box(dark,to(.338,y),[.07,.062,.047],.009,[0,t,0])
    }
  }
  k.wrap('lift',[0,.065,0],.341,.351,.129,pi*.75)
  k.wrap('warning',[0,.071,0],.341,.315,.117,pi*1.25)
  k.wrap('stripe',[0,.066,0],.341,.296,.107,pi*.25)
  k.wrap('unit',[0,.068,0],.341,.292,.107,-pi*.25)
  const group=k.build(0xf2a622)
  const fan=turbine()
  fan.name='fan'
  fan.position.y=.342
  group.add(fan)
  return group
}
