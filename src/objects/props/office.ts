import * as T from 'three'
import { humanPart } from '../../people'
import { type P, front, half, pi, sides, tau, top } from '../kit'
import { alloy, brass, ink, light, paint, rubber, steel, zinc } from '../surfaces'
import { Bench, brown, chrome, cream, iron, oxide, pitch, zero } from './print'

const putty=paint(0xb7ad8a)
const brushed=steel(0xa6a090)
const leather=rubber(0x1b1715)

export function globe(tint=0x66371d){
  const k=new Bench(),sphere=new Bench()
  k.lathe(paint(tint),zero,[[0,-.337],[.154,-.337],[.18,-.331],[.184,-.312],[.174,-.3],
    [.131,-.295],[.112,-.281],[.05,-.27],[.035,-.258],[.035,-.246],[0,-.246]],undefined,34)
  k.ring(brass,[0,-.303,0],.17,.003,top,32)
  k.pole(brass,[0,-.273,0],[0,-.158,0],.022,.017,16)
  const center:P=[0,.067,0]
  k.frame(center,[0,0,.401],()=>{
    k.ring(brass,zero,.247,.009,zero,58,pi)
    k.ring(brass,zero,.247,.009,[0,0,pi],58,pi)
    for(let i=0;i<36;i++)k.frame(zero,[0,0,i*tau/36],()=>{
      k.box(iron,[0,.246,-.009],[.003,i%3===0?.016:.009,.002])
    })
    for(const s of sides)k.pole(brass,[0,s*.225,0],[0,s*.265,0],.018,.011,14)
  })
  k.pole(zinc,[-.043,-.195,0],[-.046,-.158,0],.018,.016)
  sphere.graphic('map',new T.SphereGeometry(.227,48,32),zero,[0,.572,0])
  sphere.ring(brass,zero,.227,.0016,top,46)
  const root=k.part('globe'),axis=new T.Group()
  axis.position.set(...center)
  axis.rotation.z=.401
  axis.add(sphere.part('rotor'))
  root.add(axis)
  return root
}

export function tape(tint=0x586952){
  const k=new Bench(),roll=new Bench(),strip=new Bench()
  const color=paint(tint)
  k.box(pitch,[0,-.122,0],[.207,.021,.371],.009)
  k.box(color,[0,-.082,.001],[.225,.083,.392],.019)
  for(const s of sides){
    const x=s*.098
    k.box(color,[x,-.045,.076],[.026,.108,.223],.01)
    k.box(color,[x,.003,.085],[.026,.068,.126],.009)
    k.box(iron,[x,.022,.088],[.029,.025,.048],.006)
    k.pole(zinc,[s*.105,.018,.091],[s*.115,.018,.091],.016,.016,8)
    k.box(color,[x,-.031,-.139],[.027,.121,.106],.01,[-.12,0,0])
    k.decal('tape',[s*.112,-.059,.072],.081,.077,[0,s*half,0])
  }
  k.box(chrome,[0,.011,-.163],[.167,.02,.048],.004)
  for(let i=-11;i<12;i++)
    k.box(chrome,[i*.0069,.024,-.181],[.005,.014,.004],.001,[0,0,.318])
  k.pole(iron,[-.099,.02,.086],[.099,.02,.086],.032,.032)
  const wrap=paint(0xd0a76a)
  roll.lathe(wrap,zero,[[.048,-.067],[.109,-.067],[.112,-.062],[.112,.062],[.109,.067],[.048,.067],[.048,-.067]],[0,0,half],32)
  for(const s of sides){
    roll.ring(brown,[s*.067,0,0],.05,.006,[0,half,0],30)
    for(let i=0;i<5;i++)roll.ring(putty,[s*.067,0,0],.057+i*.011,.0008,[0,half,0],32)
    roll.box(oxide,[s*.068,.089,0],[.001,.032,.006])
  }
  k.beam(wrap,[0,.117,.032],[0,.027,-.182],.127,.003,.0006)
  strip.box(wrap,[0,0,-.021],[.129,.002,.042])
  const root=k.part('tape'),spool=roll.part('rotor'),tongue=strip.part('action')
  spool.position.set(0,.019,.082)
  tongue.position.set(0,.029,-.174)
  root.add(spool,tongue)
  return root
}

export function angleLamp(tint=0x446557){
  const k=new Bench(),arm=new Bench(),bulb=new Bench()
  const color=paint(tint),axis:P=[0,.055,.091]
  k.lathe(color,[0,0,.121],[[0,-.412],[.167,-.412],[.182,-.397],[.176,-.376],
    [.143,-.361],[.066,-.352],[.055,-.33],[0,-.33]],undefined,31)
  k.ring(pitch,[0,-.408,.121],.164,.007,top,30)
  k.pole(iron,[0,-.348,.121],[0,-.29,.121],.042,.035,16)
  k.box(pitch,[0,-.357,.002],[.057,.017,.041],.007)
  for(const s of sides){
    k.beam(color,[s*.027,-.297,.111],[s*.027,.059,.174],.014,.028)
    k.beam(iron,[s*.027,-.297,.059],[s*.027,.059,.099],.014,.022)
    k.pole(zinc,[s*.027,-.236,.091],[s*.027,-.014,.151],.005)
    for(let j=0;j<20;j++){
      const n=j/20
      k.ring(iron,[s*.027,-.219+n*.195,.093+n*.054],.009,.002,[1.819,0,0],9)
    }
    arm.beam(color,[s*.027,0,.055],[s*.027,.252,-.246],.013,.028)
    arm.beam(iron,[s*.027,-.012,0],[s*.027,.21,-.26],.014,.023)
    arm.pole(chrome,[s*.036,.23,-.243],[s*.05,.23,-.243],.015,.015,8)
  }
  k.pole(iron,[-.057,.05,.127],[.057,.05,.127],.047,.047,16)
  k.pole(zinc,[-.06,.05,.127],[.06,.05,.127],.026,.026,8)
  k.pole(ink,[-.044,-.289,.085],[.044,-.289,.085],.032,.032,12)
  const shade:P=[0,.209,-.256]
  arm.frame(shade,[.385,0,0],()=>{
    arm.lathe(color,zero,[[.039,.074],[.048,.038],[.057,-.002],[.072,-.013],[.14,-.121],
      [.142,-.139],[.153,-.139],[.152,-.128],[.085,-.009],[.064,.006],[.063,.041],
      [.039,.074]],undefined,32)
    arm.lathe(cream,zero,[[0,-.014],[.05,-.014],[.07,-.018],[.137,-.123],[.141,-.137]],undefined,32)
    arm.ring(chrome,[0,-.134,0],.152,.004,top,32)
    arm.pole(pitch,[0,.068,0],[0,.097,0],.037,.033,16)
    arm.orb(cream,[0,-.083,0],[.039,.056,.039],undefined,18)
    bulb.frame(shade,[.385,0,0],()=>{
      bulb.orb(light(0xffe6bd),[0,-.084,0],[.041,.057,.041],undefined,18)
      bulb.pole(light(0xffedb5),[0,-.132,0],[0,-.134,0],.139,.139,28)
    })
  })
  const root=k.part('angleLamp'),moving=arm.part('action'),glow=bulb.part('glow')
  moving.position.set(...axis)
  moving.rotation.x=-.23
  glow.visible=false
  moving.add(glow)
  root.add(moving)
  return root
}

export function turntable(tint=0x76513a){
  const k=new Bench(),disc=new Bench(),needle=new Bench()
  for(const x of sides)for(const z of sides)
    k.pole(pitch,[x*.241,-.106,z*.17],[x*.241,-.058,z*.17],.031,.031,16)
  k.box(paint(tint),[0,-.028,0],[.6,.125,.451],.015,zero,2)
  k.box(iron,[0,.026,0],[.588,.024,.435],.007)
  k.box(ink,[0,-.027,-.226],[.561,.077,.009],.004)
  k.box(brushed,[0,-.025,-.232],[.536,.062,.006],.002)
  for(let i=0;i<6;i++)k.box(i===2?oxide:pitch,[-.042+i*.033,-.027,-.237],[.025,.023,.013],.003)
  for(const x of [-.223,-.164,.225]){
    k.pole(iron,[x,-.024,-.23],[x,-.024,-.25],.021,.021,20)
    k.pole(chrome,[x,-.024,-.25],[x,-.024,-.252],.015,.015,16)
  }
  k.pole(ink,[.065,.038,0],[.065,.058,0],.199,.197,46)
  k.pole(brushed,[.065,.058,0],[.065,.067,0],.196,.196,50)
  disc.pole(leather,[0,-.005,0],zero,.181,.181,52)
  for(let j=0;j<19;j++)disc.ring(j%3===0?iron:pitch,[0,.001,0],.073+j*.0056,.0008,top,48)
  disc.decal('record',[0,.002,0],.138,.138,top)
  disc.pole(alloy,zero,[0,.016,0],.006,.005)
  k.pole(pitch,[-.209,.033,.116],[-.209,.079,.116],.046,.044,18)
  k.pole(brass,[-.209,.068,.116],[-.209,.097,.116],.028,.028,16)
  needle.path(chrome,[[0,0,.064],[0,0,-.057],[.012,0,-.174],[.046,0,-.244]],.006,16,8)
  needle.box(cream,[.048,-.004,-.246],[.026,.018,.056],.003,[0,-.21,0])
  needle.box(ink,[.051,-.015,-.247],[.018,.012,.024],.002)
  needle.pole(iron,[0,0,.024],[0,0,.062],.017,.017,16)
  for(let i=0;i<7;i++)k.box(ink,[-.213+i*.012,.039,-.14],[.003,.003,.066])
  const root=k.part('turntable'),record=disc.part('rotor'),arm=needle.part('action')
  record.position.set(.065,.073,0)
  arm.position.set(-.209,.097,.116)
  arm.rotation.y=.085
  root.add(record,arm)
  return root
}

export function typewriter(tint=0x496b66){
  const k=new Bench(),car=new Bench()
  const body=paint(tint)
  k.box(ink,[0,-.143,0],[.493,.036,.424],.011)
  k.shell(body,[[-.227,.247,-.13,-.09],[-.197,.253,-.132,-.094],[.031,.253,-.132,-.03],[.047,.253,-.132,.022],
    [.142,.254,-.132,.05],[.212,.234,-.113,.047]],.019)
  k.box(pitch,[0,-.056,-.08],[.446,.021,.218],.007,[-.295,0,0])
  let index=0
  for(const [row,count] of [10,10,9,7].entries()){
    const z=.012-row*.05
    const y=.014-row*.015
    for(let i=0;i<count;i++){
      const x=((count-1)*.5-i)*.0417
      k.pole(chrome,[x,y-.054,z],[x,y-.012,z],.005,.006,7)
      k.pole(brass,[x,y-.014,z],[x,y,z],.018,.018,12)
      k.pole(ink,[x,y,z],[x,y+.003,z],.016,.016,12)
      k.glyph('keys',index++,[x,y+.0035,z],.032,[-half,0,pi])
    }
  }
  k.box(pitch,[0,-.054,-.188],[.28,.018,.032],.006)
  for(const x of [-.088,.088])k.pole(chrome,[x,-.096,-.188],[x,-.058,-.188],.008,.008,8)
  for(const s of sides){
    k.box(body,[s*.235,-.042,-.075],[.029,.045,.23],.008,[-.311,0,0])
    k.box(body,[s*.202,.026,.097],[.079,.062,.114],.014)
    car.pole(ink,[s*.211,0,0],[s*.262,0,0],.038,.036,17)
    car.pole(chrome,[s*.26,0,0],[s*.263,0,0],.026,.026,15)
  }
  for(let i=-14;i<=14;i++){
    const a=i*.074
    k.pole(iron,[Math.sin(a)*.161,.043,.144-Math.cos(a)*.109],[Math.sin(a)*.022,.088,.085],.002,.002,6)
  }
  k.pole(zinc,[-.227,.028,.064],[.227,.028,.064],.011,.011)
  car.pole(leather,[-.221,0,0],[.221,0,0],.039,.039,23)
  car.pole(zinc,[-.219,.004,-.039],[.219,.004,-.039],.005)
  car.box(putty,[0,.026,.024],[.318,.143,.003],.001,[.22,0,0])
  car.decal('paper',[0,.028,.021],.308,.136,[.22,pi,0])
  car.box(ink,[0,.002,-.046],[.396,.013,.008],.002)
  for(let j=-15;j<=15;j++)car.box(cream,[j*.012,.003,-.05],[.001,.007,.002])
  const root=k.part('typewriter'),roller=car.part('action')
  roller.position.set(0,.064,.125)
  root.add(roller)
  return root
}

export function standee(tint=0xae8656){
  const k=new Bench(),board=rubber(tint)
  k.box(board,[0,-.901,0],[.654,.041,.457],.004)
  k.box(brown,[0,-.917,0],[.659,.012,.46],.002)
  k.beam(board,[0,-.882,.202],[0,.24,-.034],.213,.011)
  for(const y of [-.261,.237])k.box(cream,[0,y,-.032],[.23,.035,.005])
  const outline=[
    [117,961],[101,953],[104,928],[123,892],[114,839],[109,814],[111,724],[102,642],
    [96,538],[88,527],[99,414],[89,498],[83,561],[71,566],[74,587],[60,597],
    [35,564],[28,527],[31,448],[51,330],[81,224],[87,191],[165,151],[172,144],
    [168,124],[151,93],[155,59],[177,22],[207,12],[245,18],[271,42],[278,93],
    [267,123],[256,141],[267,157],[333,182],[346,198],[374,326],[399,480],[392,556],
    [361,595],[345,593],[347,566],[334,557],[335,508],[320,444],[335,526],[327,562],
    [322,731],[331,829],[317,875],[313,909],[332,941],[329,962],[238,963],[227,928],
    [224,838],[231,712],[216,645],[201,727],[197,847],[207,889],[189,927],[184,960],
  ]
  const path=new T.Shape(outline.map(([x,y])=>new T.Vector2((x-213)*.001812,(491-y)*.001902)))
  k.add(board,new T.ExtrudeGeometry(path,{depth:.014,bevelEnabled:false}),[0,0,-.04],undefined,front)
  k.box(board,[0,-.333,-.064],[.554,.144,.012],.004)
  k.decal('award',[0,-.334,-.071],.54,.132)
  const root=k.part('standee')
  // Reuse the preloaded wardrobe photograph so the cardboard employee matches the actor.
  const jacket=humanPart('auditor','chest',1)
  let map:T.Texture|null=null
  jacket.traverse(n=>{
    if(n instanceof T.Mesh&&n.material.name==='fabric')map=n.material.map
  })
  const g=new T.ShapeGeometry(path)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    uv.setXY(i,(p.getX(i)/.001812+213)/1610,1-(491-p.getY(i)/.001902)/977)
  }
  const print=new T.MeshStandardMaterial({map,roughness:.93,color:0xefdfca})
  const face=new T.Mesh(g,print)
  face.position.z=-.055
  face.rotation.y=pi
  face.castShadow=face.receiveShadow=true
  root.add(face)
  return root
}
