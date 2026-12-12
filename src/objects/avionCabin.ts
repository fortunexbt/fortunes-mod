import * as T from 'three'
import { type P, half, sides } from './kit'
import { alloy, brass, cloth, dark, hero, ink, rubber, steel, zinc } from './surfaces'
import { Airframe, blue, leather, stripe, walnut } from './avionFinish'

const zero:P=[0,0,0],thread=cloth(0xc69c67),strap=rubber(0x4b2b1d)
const dials=[
  ['air',-.087,.341,.074],['rpm',.087,.341,.074],['alt',-.236,.317,.055],['compass',.236,.317,.055],
] as const
function panel(k:Airframe,root:T.Group){
  const arc=(z:number,trim=0)=>Array.from({length:15},(_,j):P=>{
    const t=j/7-1
    return [t*(.353-trim),.464-.094*t*t-trim*.5,z]
  })
  const bottom=(z:number,x:number,y:number):P[]=>Array.from({length:15},(_,j)=>[(j/7-1)*x,y,z])
  k.sheet(walnut,[bottom(.067,.353,.142),arc(.067)],false,'wood')
  const brow=(z:number,h:number,bow:number)=>Array.from({length:15},(_,j):P=>{
    const t=j/7-1
    return [t*.353,h-bow*t*t,z]
  })
  k.sheet(hero,[brow(-.435,.518,.151),brow(-.155,.515,.144),arc(.067)],true)
  k.sheet(blue,[bottom(.078,.316,.231),arc(.078,.037)])
  k.path(leather,arc(.067),.012,19,7)
  for(const [dial,x,y,r] of dials){
    k.pole(ink,[x,y,.079],[x,y,.098],r+.012,r+.009,22)
    k.ring(dial==='compass'?brass:alloy,[x,y,.098],r+.004,.004,zero,22)
    k.sign(dial,[x,y,.099],r*2,r*2)
    const n=new Airframe()
    const length=r*.77
    n.box(dial==='compass'?hero:stripe,[0,length*.375,0],[.0045,length*1.25,.002])
    n.pole(brass,[0,0,.001],[0,0,.005],.006,.005,8)
    const needle=n.part(dial)
    needle.position.set(x,y,.103)
    needle.rotation.z=dial==='compass'?0:2.34
    root.add(needle)
  }
  k.sign('brass',[0,.192,.069],.171,.043)
  for(const s of sides){
    for(let i=0;i<3;i++){
      const x=s*(.143+i*.054)
      k.pole(ink,[x,.196,.068],[x,.196,.084],.014,.012,9)
      k.pole(i?brass:alloy,[x,.196,.083],[x,.214,.103],.004,.005,6)
    }
    for(const y of [.196,.364])k.pole(alloy,[s*.307,y,.078],[s*.307,y,.083],.006,.006,6)
    k.pole(iron,[s*.162,-.31,-.158],[s*.162,-.23,-.014],.014,.014,7)
    k.box(zinc,[s*.162,-.23,-.014],[.122,.046,.078],.014)
  }
  const stick=new Airframe()
  stick.pole(iron,[0,-.303,.266],[0,.147,.124],.022,.015,10)
  stick.path(alloy,[[-.165,.191,.124],[-.131,.137,.122],[0,.154,.121],[.131,.137,.122],[.165,.191,.124]],.015,16,8)
  for(const s of sides){
    stick.pole(leather,[s*.165,.164,.122],[s*.175,.264,.126],.023,.022,10)
    stick.pole(brass,[s*.175,.262,.126],[s*.176,.271,.127],.022,.02,10)
  }
  stick.pole(brass,[0,.15,.122],[0,.15,.147],.025,.022,12)
  root.add(stick.part('yoke',[0,.159,.124]))
  k.box(dark,[-.31,.064,.404],[.057,.058,.237],.017)
  const throttle=new Airframe()
  throttle.pole(alloy,[-.311,.088,.425],[-.311,.195,.398],.009,.007,7)
  throttle.orb(hero,[-.311,.195,.398],[.024,.027,.028],zero,10)
  root.add(throttle.part('throttle',[-.311,.088,.425]))
}

const iron=steel(0x343a3b)
function windshield(k:Airframe,root:T.Group){
  const arc=(i:number,t:number):P=>{
    const a=half*(i/6-1)
    const x=Math.sin(a)*(.351-.032*t),y=.473-.155*(x/.351)**2+t*(.353-.119*(x/.351)**2)
    return [x,y,.185-.246*Math.cos(a)+.11*t]
  }
  const edge=(t:number)=>Array.from({length:13},(_,i)=>arc(i,t))
  const bottom=edge(0),upper=edge(1)
  const g=new T.BufferGeometry(),indices:number[]=[]
  for(let i=0;i<12;i++)indices.push(i,i+1,i+14,i+14,i+13,i)
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute([...bottom,...upper].flat(),3))
  g.computeVertexNormals()
  const screen=new T.Mesh(g,new T.MeshStandardMaterial({color:0xb6d5d9,roughness:.245,metalness:.08,
    side:T.DoubleSide,transparent:true,opacity:.185,depthWrite:false,forceSinglePass:true}))
  screen.name='windscreen'
  root.add(screen)
  k.path(leather,bottom,.019,22,8)
  k.path(brass,upper,.008,24,7)
  for(const i of [0,3,9,12]){
    k.pole(iron,bottom[i],upper[i],.011,.008,7)
    k.pole(brass,bottom[i],arc(i,.18),.014,.013,7)
  }
}

function mail(k:Airframe){
  // The satchel is lashed to the hatch, with the day's urgent letter outside.
  const canvas=cloth(0xaa7848),cover=cloth(0xc19158)
  for(const s of sides)for(const d of sides){
    const z=1.438+d*.251
    k.pole(blue,[s*.299,.402,z],[s*.269,.155,z-.04*d],.019,.025,7)
    k.pole(brass,[s*.289,.268,z],[s*.283,.233,z],.024,.027,7)
  }
  k.frame([0,.409,1.438],[.111,0,0],()=>{
    k.box(blue,[0,.017,0],[.689,.068,.673],.032)
    k.box(canvas,[0,.133,0],[.639,.201,.568],.077,zero,2)
    k.box(cover,[0,.207,.012],[.64,.089,.55],.044,zero,2)
    k.box(cover,[0,.169,.258],[.629,.124,.063],.024)
    k.sign('mail',[0,.18,.291],.318,.101)
    k.box(stripe,[0,.246,.027],[.30,.021,.199],.008,[0,-.071,0])
    k.sign('tag',[0,.258,.049],.244,.098,[-half,0,-.071])
    k.pole(hero,[.011,.258,-.047],[.011,.264,-.047],.022,.022,11)
    for(const s of sides){
      const x=s*.219
      k.path(strap,[[x,.03,-.317],[x,.202,-.289],[x,.259,-.186],[x,.264,.17],[x,.213,.29],[x,.028,.318]],.019,15,7)
      k.box(brass,[x,.139,.303],[.074,.063,.021],.006)
      k.box(strap,[x,.139,.314],[.049,.039,.004])
      k.pole(brass,[x,.131,.316],[x,.173,.317],.004,.004,6)
      k.box(leather,[s*.37,-.081,.018],[.058,.175,.064],.011)
    }
    k.path(leather,[[-.087,.242,-.183],[-.065,.302,-.194],[.064,.302,-.194],[.087,.242,-.183]],.014,11,7)
  })
}

export function cockpit(k:Airframe,root:T.Group,rim:P[]){
  const base=rim.map(([x,,z]):P=>[x*.98,-.293,z])
  k.sheet(ink,[base,rim])
  k.path(leather,rim,.032,53,8)
  k.path(thread,rim.map(([x,y,z])=>[x,y+.03,z]),.004,55,5)
  k.box(ink,[0,-.314,.463],[.643,.05,1.08],.022)
  k.box(leather,[0,-.127,.562],[.551,.108,.509],.046)
  k.box(blue,[0,.124,.804],[.578,.496,.083],.041,[.128,0,0])
  for(let i=-2;i<3;i++)k.box(leather,[i*.102,.152,.755],[.101,.471,.106],.048,[.128,0,0])
  for(const s of sides){
    const x=s*.146
    k.path(strap,[[x,.334,.826],[x,.395,.768],[x,.371,.723],[x,.026,.655],[s*.203,-.073,.44]],.025,13,7)
    k.box(brass,[x,.188,.686],[.076,.054,.024],.008)
    k.pole(alloy,[s*.294,.146,.204],[s*.311,.109,.752],.015,.014,7)
  }
  k.box(leather,[0,.412,.914],[.303,.202,.149],.068,[.146,0,0])
  panel(k,root)
  windshield(k,root)
  mail(k)
  k.pole(iron,[-.053,.517,-.797],[-.053,.597,-.797],.026,.018,8)
  k.pole(brass,[-.053,.59,-.797],[-.053,.61,-.797],.061,.058,18)
}
