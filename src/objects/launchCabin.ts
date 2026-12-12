import * as T from 'three'
import { type P, half, pi, sides, tau } from './kit'
import { alloy, brass, cloth, dark, ink, paint, rubber, steel, zinc } from './surfaces'
import { Yard } from './launchFinish'
import { launchSeat } from './launchLines'

const zero:P=[0,0,0]
const chrome=steel(0xe4e5d7),teak=paint(0x9f542a),petrol=paint(0x17464a),cream=paint(0xffefd0)
const sea=rubber(0x296061),piping=rubber(0xf6daab),vinyl=cloth(0xf4e1b5),stitch=rubber(0xb2885e)
const [helm,,seatZ]=launchSeat
function seats(k:Yard){
  for(const s of sides)k.frame([s*helm,0,seatZ],zero,()=>{
    k.pole(zinc,[0,-.183,0],[0,-.161,0],.181,.154,16)
    k.pole(chrome,[0,-.172,0],[0,.008,0],.06,.07,14)
    k.pole(zinc,[0,-.048,0],[0,-.012,0],.143,.161,16)
    k.box(petrol,[0,.006,0],[.54,.07,.481],.028)
    k.box(sea,[0,.079,-.027],[.574,.136,.542],.058,undefined,2)
    k.box(vinyl,[0,.113,-.035],[.387,.075,.512],.034,undefined,2)
    for(let i=-2;i<=2;i++)k.box(stitch,[.068*i,.151,-.049],[.003,.002,.432])
    k.frame([0,.346,.216],[.132,0,0],()=>{
      k.box(petrol,[0,.005,.033],[.566,.465,.118],.054,undefined,2)
      k.box(sea,zero,[.574,.461,.139],.056,undefined,2)
      k.box(vinyl,[0,-.006,-.051],[.402,.414,.077],.033,undefined,2)
      for(let i=-2;i<=2;i++)k.box(stitch,[i*.068,-.006,-.09],[.003,.351,.002])
      for(const d of sides){
        k.box(sea,[d*.233,0,-.067],[.119,.433,.114],.05,undefined,2)
        k.pole(piping,[d*.178,-.18,-.103],[d*.178,.174,-.103],.004,.004,6)
        k.box(chrome,[d*.204,-.054,.092],[.038,.299,.022],.008)
        for(const y of [-.159,.062])k.pole(dark,[d*.204,y,.096],[d*.204,y,.108],.007,.007,7)
      }
      k.path(chrome,[[-.191,.112,.084],[-.165,.134,.138],[0,.137,.144],[.165,.134,.138],[.191,.112,.084]],.014,13,7)
      k.pole(sea,[-.108,.137,.144],[.108,.137,.144],.018)
      k.path(piping,[[-.24,.185,.063],[-.212,.215,.062],[0,.219,.062],[.212,.215,.062],[.24,.185,.063]],.004,14,6)
    })
  })
}

function steering(){
  const k=new Yard()
  k.ring(teak,zero,.184,.016,zero,43)
  k.ring(piping,[0,0,.014],.183,.002,zero,43)
  for(let i=0;i<3;i++)k.frame(zero,[0,0,i*tau/3+pi],()=>{
    k.box(chrome,[0,.103,-.002],[.038,.147,.009],.004)
    for(let j=0;j<3;j++){
      const r=.009-j*.001
      k.pole(ink,[0,.079+j*.033,.002],[0,.079+j*.033,.004],r,r,10)
    }
    k.box(brass,[0,.167,.002],[.042,.016,.018],.006)
  })
  k.pole(chrome,[0,0,-.025],[0,0,.017],.052,.049,20)
  k.pole(ink,[0,0,.017],[0,0,.024],.045,.042,20)
  k.orb(petrol,[0,0,.024],[.038,.038,.011],zero,14)
  k.ring(brass,[0,0,.029],.033,.002,zero,21)
  k.path(chrome,[[-.02,.005,.035],[-.01,.006,.035],[0,0,.035],[.01,-.006,.035],[.02,-.005,.035]],.002,9,5)
  const wheel=k.part('steering')
  wheel.position.set(helm,.387,-.26)
  wheel.rotation.x=-.432
  return wheel
}

function controls(k:Yard,root:T.Group){
  k.box(petrol,[.727,.124,-.01],[.153,.219,.319],.023)
  k.box(chrome,[.727,.231,-.01],[.158,.032,.321],.013)
  k.box(ink,[.704,.247,-.01],[.043,.005,.227],.002)
  k.sign('shift',[.755,.248,-.01],.26,.051,[-half,0,-half])
  const lever=new Yard()
  lever.pole(chrome,zero,[0,.23,0],.013,.01)
  lever.pole(dark,[-.038,.215,0],[.018,.215,0],.022)
  lever.orb(rubber(0xc03c20),[-.047,.215,0],[.043,.036,.034],zero,13)
  const handle=lever.part('throttle')
  handle.position.set(.704,.157,-.01)
  root.add(handle,steering())
  k.pole(ink,[helm,.248,-.591],[helm,.382,-.278],.059,.04,18)
  k.pole(chrome,[helm,.351,-.345],[helm,.374,-.285],.043,.039,18)
  k.box(petrol,[0,.261,-.682],[1.637,.318,.24],.045)
  k.box(teak,[0,.262,-.569],[1.589,.274,.05],.021)
  k.sign('teak',[0,.262,-.542],1.554,.258)
  k.box(ink,[-.41,.262,-.537],[.589,.202,.019],.009)
  k.box(cream,[-.41,.262,-.527],[.572,.189,.019],.009)
  k.sign('warning',[-.414,.257,-.516],.397,.103)
  for(const x of [-.621,-.209])k.box(chrome,[x,.168,-.516],[.081,.017,.024],.004)
  k.box(chrome,[-.407,.337,-.504],[.124,.024,.044],.01)
  k.pole(chrome,[.094,.265,-.54],[.094,.265,-.512],.039,.035,16)
  k.pole(ink,[.094,.265,-.512],[.094,.265,-.505],.023)
  k.pole(brass,[.094,.265,-.505],[.088,.248,-.448],.006,.009,7)
  k.ring(brass,[.088,.237,-.448],.018,.003,zero,15)
  k.orb(rubber(0xe96732),[.088,.185,-.448],[.022,.041,.013],[0,.33,-.073],12)
  k.box(sea,[0,.417,-.679],[1.604,.048,.282],.021)
  const tilt=-.335
  const pod:P=[helm,.487,-.575]
  k.box(petrol,[helm,.46,-.664],[.491,.208,.229],.066,undefined,2)
  k.frame(pod,[tilt,0,0],()=>{
    k.box(ink,zero,[.443,.193,.062],.029)
    k.box(chrome,[0,0,.029],[.424,.174,.017],.008)
    k.box(petrol,[0,0,.037],[.416,.167,.014],.006)
    for(const s of sides){
      const x=s*.104
      const name=s<0?'knots':'revs'
      k.pole(dark,[x,0,.041],[x,0,.053],.079,.077,30)
      k.ring(chrome,[x,0,.054],.075,.004,zero,32)
      k.sign(name,[x,0,.054],.145,.145)
      const needle=new Yard()
      needle.box(paint(0xff6134),[0,.021,0],[.004,.078,.002],.0008)
      needle.pole(brass,[0,0,-.002],[0,0,.004],.008,.007,10)
      const hand=needle.part(name)
      hand.position.set(x,0,.057).applyAxisAngle(new T.Vector3(1,0,0),tilt).add(new T.Vector3(...pod))
      hand.rotation.set(tilt,0,2.32)
      root.add(hand)
    }
  })
}

function windshield(k:Yard,root:T.Group){
  const vertices:number[]=[],faces:number[]=[]
  const pane=(a:P,b:P,c:P,d?:P)=>{
    const start=vertices.length/3
    vertices.push(...a,...b,...c)
    faces.push(start,start+1,start+2)
    if(d){
      vertices.push(...d)
      faces.push(start,start+2,start+3)
    }
  }
  const sill:P=[0,.439,-.899],crown:P=[0,.961,-.601]
  for(const s of sides){
    const lower:P=[s*.875,.405,-.679],upper:P=[s*.785,.887,-.418],tip:P=[s*.868,.389,.132]
    pane(sill,lower,upper,crown)
    pane(lower,tip,upper)
    k.pole(chrome,crown,upper,.019,.019,10)
    k.pole(chrome,upper,tip,.017,.017,9)
    k.pole(chrome,upper,lower,.021,.021,9)
    k.pole(ink,sill,lower,.022,.022,10)
    k.pole(chrome,tip,lower,.017,.017,9)
    k.pole(alloy,[s*.866,.37,.132],tip,.027,.02,10)
    k.orb(chrome,upper,[.024,.024,.024],zero,9)
  }
  k.pole(chrome,sill,crown,.017,.017,10)
  k.pole(dark,[.624,.425,-.741],[.624,.453,-.761],.017)
  k.pole(zinc,[.624,.453,-.761],[.396,.563,-.749],.006,.004,6)
  k.pole(ink,[.221,.574,-.782],[.571,.545,-.716],.009,.009,7)
  const g=new T.BufferGeometry()
  g.setIndex(faces)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.computeVertexNormals()
  const glass=new T.Mesh(g,new T.MeshStandardMaterial({color:0x669ca3,metalness:.32,roughness:.13,
    side:T.DoubleSide,transparent:true,opacity:.22,depthWrite:false,forceSinglePass:true,envMapIntensity:1.55}))
  glass.name='Windscreen'
  root.add(glass)
}

export function cockpit(k:Yard,root:T.Group){
  seats(k)
  controls(k,root)
  windshield(k,root)
}
