import type * as T from 'three'
import { type P, sides } from './kit'
import { alloy, brass, cloth, ink, light, paint, rubber, steel, zinc } from './surfaces'
import { Coach } from './wagonFinish'

const zero:P=[0,0,0]
const chrome=steel(0xe4e3d7),pitch=rubber(0x191b1a),mocha=rubber(0x382a22)
const vinyl=rubber(0x5d4533),velour=rubber(0x97795a),fabric=cloth(0xffffff),stitch=rubber(0xceb08b)
const bone=paint(0xcebb95)
const face:P=[-.237,0,0]

function seats(k:Coach){
  for(const s of sides)k.frame([s*.386,0,0],zero,()=>{
    for(const d of sides){
      k.box(pitch,[d*.221,-.35,-.061],[.056,.082,.606],.016)
      k.box(zinc,[d*.225,-.309,-.087],[.04,.025,.572],.007)
    }
    k.box(mocha,[0,-.293,-.061],[.529,.112,.53],.047)
    k.box(velour,[0,-.245,-.065],[.557,.137,.546],.063,undefined,2)
    k.box(fabric,[0,-.197,-.079],[.377,.077,.496],.033,undefined,2)
    k.frame([0,.034,.193],[-.167,0,0],()=>{
      k.box(mocha,[0,.018,.024],[.54,.616,.14],.053,undefined,2)
      k.box(velour,[0,.008,-.022],[.536,.612,.127],.047,undefined,2)
      k.box(fabric,[0,.011,-.065],[.369,.548,.084],.035,undefined,2)
      for(const d of sides){
        k.box(velour,[d*.207,.014,-.073],[.113,.561,.118],.054,undefined,2)
        k.pole(stitch,[d*.166,-.218,-.122],[d*.166,.244,-.123],.003,.003,6)
        k.pole(chrome,[d*.085,.279,0],[d*.085,.394,0],.011)
      }
      for(let j=0;j<6;j++)k.box(vinyl,[0,-.166+.073*j,-.107],[.329,.005,.003],.001)
      k.box(velour,[0,.426,0],[.339,.167,.137],.049,undefined,2)
      k.box(fabric,[0,.426,-.061],[.268,.101,.038],.017,undefined,2)
      k.box(vinyl,[0,.426,-.081],[.232,.004,.002])
    })
    for(const d of sides){
      k.box(velour,[d*.221,-.187,-.104],[.118,.133,.45],.048,undefined,2)
      k.pole(stitch,[d*.178,-.141,-.308],[d*.178,-.144,.097],.003,.003,6)
    }
    k.pole(chrome,[-s*.251,-.277,.081],[-s*.3,-.129,.048],.013)
    k.box(pitch,[-s*.3,-.113,.044],[.049,.091,.064],.011,[.16,0,0])
    k.box(paint(0xa61e12),[-s*.302,-.067,.051],[.034,.009,.044],.003)
  })
  k.box(vinyl,[0,-.223,.696],[1.41,.235,.528],.047)
  k.box(fabric,[0,-.142,.669],[1.292,.102,.456],.04)
  k.frame([0,.062,.987],[-.16,0,0],()=>{
    k.box(velour,zero,[1.382,.583,.172],.077,undefined,2)
    for(const s of sides)k.box(fabric,[s*.332,.004,-.071],[.578,.488,.071],.031,undefined,2)
    for(let i=0;i<5;i++)k.box(vinyl,[0,-.155+.079*i,-.107],[1.196,.006,.003],.001)
    k.box(velour,[0,.016,-.097],[.157,.454,.049],.019)
    k.box(pitch,[0,.176,-.123],[.073,.024,.005],.002)
  })
  k.box(mocha,[0,.006,1.555],[1.212,.049,1.018],.017)
  for(const s of sides)k.box(pitch,[s*.55,.034,1.57],[.011,.008,1],.003)
  k.box(vinyl,[.38,.074,1.684],[.443,.093,.234],.027,[0,.15,0])
  k.stamp('map',[.38,.122,1.684],.414,.2,[-1.571,0,.15])
}

function steering(){
  const k=new Coach()
  k.ring(pitch,zero,.184,.018,zero,42)
  k.ring(mocha,[0,0,.007],.185,.013,zero,42)
  k.ring(stitch,[0,0,.017],.187,.0013,zero,42)
  for(let i=0;i<34;i++){
    const a=2*Math.PI*i/34
    k.orb(pitch,[.181*Math.sin(a),.181*Math.cos(a),-.014],[.014,.014,.009],zero,7)
  }
  for(const s of sides)k.frame(zero,[0,0,s*.118],()=>{
    k.box(pitch,[s*.11,0,0],[.151,.053,.041],.013)
    k.box(vinyl,[s*.114,.002,.021],[.129,.027,.009],.004)
    k.box(chrome,[s*.119,-.011,.026],[.099,.003,.004],.001)
  })
  k.box(pitch,zero,[.196,.103,.071],.029,undefined,2)
  k.box(mocha,[0,0,.031],[.173,.083,.045],.017)
  k.box(vinyl,[0,0,.054],[.151,.067,.009],.004)
  k.box(tin,[0,0,.06],[.031,.037,.005],.002)
  k.box(paint(0x293f4b),[0,0,.063],[.025,.032,.004],.002)
  for(const s of sides)k.pole(chrome,[0,.009,.067],[s*.008,-.009,.067],.0015,.0015,5)
  const wheel=k.part('steering')
  wheel.position.set(-.39,.098,-.454)
  wheel.rotation.x=-.344
  return wheel
}

const tin=steel(0x989588)
function instruments(k:Coach,root:T.Group) {
  k.box(mocha,[0,-.036,-.74],[1.514,.321,.299],.029,undefined,2)
  k.box(vinyl,[0,.109,-.754],[1.546,.094,.344],.027)
  k.box(pitch,[0,.146,-.749],[1.526,.031,.326],.014)
  k.box(pitch,[0,.076,-.585],[1.492,.094,.036],.012)
  k.stamp('wood',[0,.077,-.565],1.466,.083,zero)
  for(const s of sides)k.box(chrome,[0,.078+s*.043,-.564],[1.48,.004,.006],.001)
  for(const x of [-.696,.006,.655]){
    k.box(pitch,[x,.077,-.551],[.119,.078,.033],.009)
    k.box(ink,[x,.077,-.532],[.109,.064,.007],.003)
    for(let i=0;i<4;i++)k.box(tin,[x,.054+i*.0148,-.53],[.099,.004,.006],.001)
    k.box(pitch,[x+.026,.076,-.524],[.013,.064,.011],.004)
  }
  k.box(mocha,[.358,-.056,-.579],[.496,.153,.045],.011)
  k.box(ink,[.358,-.057,-.554],[.486,.143,.008],.004)
  k.box(vinyl,[.358,-.057,-.545],[.475,.132,.014],.006)
  k.box(chrome,[.358,-.032,-.534],[.097,.03,.021],.007)
  k.pole(ink,[.358,-.032,-.522],[.358,-.032,-.515],.01,.01,8)
  k.box(ink,[.207,.139,-.715],[.239,.008,.102],.003)
  k.stamp('map',[.278,.168,-.718],.311,.123,[-Math.PI/2,0,.117])
  k.box(vinyl,[.009,.16,-.685],[.144,.035,.086],.01)
  k.frame([.009,.213,-.687],[-.103,-.147,0],()=>{
    k.box(pitch,zero,[.221,.084,.093],.014)
    k.box(chrome,[0,.002,.048],[.202,.074,.009],.004)
    k.stamp('meter',[0,.002,.053],.194,.065,zero)
    k.pole(tin,[.096,0,0],[.134,0,0],.011)
    k.pole(paint(0xa32a16),[.13,0,0],[.13,.052,0],.007,.009)
    k.orb(bone,[.13,.055,0],[.013,.013,.013],zero,8)
    k.box(light(0xc1963d),[-.073,.043,0],[.046,.007,.022],.003)
  })
  k.box(pitch,[-.39,.145,-.702],[.557,.195,.25],.044,undefined,2)
  k.box(pitch,[-.39,.232,-.661],[.543,.033,.197],.014)
  k.frame([-.39,.154,-.564],face,()=>{
    k.box(tin,zero,[.511,.178,.033],.015)
    k.box(pitch,[0,0,.017],[.502,.169,.029],.013)
    k.stamp('dash',[0,0,.032],.491,.161,zero)
    for(const d of [-.15,0,.15])k.ring(zinc,[d,0,.034],.0723,.0013,zero,32)
  })
  const needle=new Coach()
  needle.box(paint(0xef4825),[0,.021,0],[.003,.073,.0014],.0006)
  needle.pole(ink,[0,0,-.002],[0,0,.003],.008,.008)
  needle.pole(alloy,[0,0,.002],[0,0,.004],.0036,.0036)
  const indicator=needle.part('speedNeedle')
  indicator.position.set(-.39,.162,-.528)
  indicator.rotation.set(face[0],0,2.36)
  root.add(indicator,steering())
  k.pole(seal,[-.39,.006,-.617],[-.39,.127,-.467],.051,.039)
  for(const s of sides){
    const x=-.39+s*.136
    k.pole(pitch,[-.39,.082,-.514],[x,.113,-.501],.008,.009)
    k.box(pitch,[x,.114,-.501],[.042,.024,.024],.008)
    for(let i=0;i<3;i++)k.box(cream,[x+(i-1)*.008,.127,-.502],[.002,.001,.012])
  }
  k.pole(chrome,[-.336,.013,-.558],[-.31,-.021,-.469],.009)
  k.ring(brass,[-.31,-.037,-.464],.018,.002,zero,16)
  k.box(paint(0xc29d52),[-.31,-.069,-.46],[.028,.051,.007],.003,[0,.17,.182])
  k.frame([0,-.082,-.544],[-.217,0,0],()=>{
    k.box(mocha,[0,-.036,-.004],[.241,.26,.119],.017)
    k.box(tin,[0,.027,.058],[.221,.079,.014],.006)
    k.box(pitch,[0,.026,.067],[.215,.071,.011],.004)
    k.stamp('radio',[0,.034,.073],.158,.032,zero)
    for(let i=0;i<6;i++)k.box(cream,[-.0615+i*.0246,.002,.079],[.021,.014,.011],.003)
    for(const s of sides){
      k.pole(chrome,[s*.092,.023,.072],[s*.092,.023,.091],.016,.016)
      k.pole(pitch,[s*.092,.023,.087],[s*.092,.023,.099],.014,.014,16)
    }
    k.box(ink,[0,-.046,.058],[.216,.056,.019],.009)
    for(let i=0;i<2;i++){
      k.box(chrome,[0,-.036-i*.019,.071],[.163,.006,.009],.002)
      k.box(cream,[.036-i*.057,-.036-i*.019,.078],[.018,.012,.014],.004)
    }
  })
}

const cream=paint(0xeee1b6),seal=rubber(0x302d28)
export function cabin(k:Coach,root:T.Group){
  seats(k)
  instruments(k,root)
  k.box(mocha,[0,-.339,.007],[.205,.144,1.312],.047)
  k.box(ink,[0,-.257,-.186],[.164,.036,.254],.017)
  for(let j=0;j<5;j++)k.pole(pitch,[0,-.24+.012*j,-.174],[0,-.229+.012*j,-.174],.064-.008*j,.057-.008*j,12)
  k.pole(chrome,[0,-.193,-.18],[0,-.013,-.111],.012,.011)
  k.orb(vinyl,[0,.004,-.101],[.034,.044,.032],zero,16)
  k.orb(pitch,[0,.037,-.104],[.024,.008,.024],zero,12)
  k.pole(pitch,[0,.045,-.104],[0,.046,-.104],.019,.019,16)
  for(let j=-1;j<2;j++)k.box(stitch,[j*.009,.0465,-.104],[.001,.001,.019])
  k.box(stitch,[0,.0465,-.104],[.021,.001,.001])
  k.pole(ink,[.048,-.259,.186],[.048,-.153,.067],.014,.017)
  k.pole(mocha,[.048,-.165,.078],[.048,-.131,-.016],.018,.018)
  for(const x of [-.507,-.391,-.287]){
    k.pole(chrome,[x,-.183,-.722],[x,-.307,-.638],.009)
    k.box(pitch,[x,-.312,-.628],[.073,.074,.026],.009,[-.333,0,0])
  }
  for(const s of sides){
    k.box(bone,[s*.352,.71,-.167],[.424,.033,.141],.013,[-.051,0,0])
    k.pole(chrome,[s*.514,.718,-.22],[s*.557,.726,-.22],.008)
    k.box(vinyl,[s*.536,.721,-.22],[.024,.028,.022],.008)
  }
  k.pole(pitch,[0,.74,-.366],[0,.654,-.47],.011)
  k.frame([0,.65,-.461],[.11,-.195,0],()=>{
    k.box(ink,zero,[.267,.081,.032],.014,undefined,2)
    k.box(chrome,[0,0,.018],[.25,.069,.004],.002)
    k.box(steel(0x78949a),[0,0,.021],[.244,.065,.003],.001)
    k.box(pitch,[0,-.041,.001],[.053,.011,.021],.004)
  })
  k.pole(mocha,[.006,.622,-.457],[.006,.55,-.45],.0013,.0013,5)
  const pine=rubber(0x216049)
  k.box(vinyl,[.006,.498,-.448],[.01,.036,.006],.001)
  for(let j=0;j<3;j++){
    const width=.018+j*.006,y=.55-j*.018
    const a:P=[.006-width,y-.024,-.447],b:P=[.006+width,y-.024,-.447],c:P=[.008,y+.003,-.447],d:P=[.004,y+.003,-.447]
    k.quad(pine,a,b,c,d)
    k.quad(pine,d,c,b,a)
  }
  k.box(cream,[0,.711,.54],[.181,.037,.106],.014)
  k.box(light(0xc89256),[0,.692,.54],[.147,.01,.084],.004)
}
