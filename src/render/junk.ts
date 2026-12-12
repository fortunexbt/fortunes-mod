import { paintContext } from '../station/finish'
import * as T from 'three'
import { Kit, type P, top, sides, pi, tau } from '../objects/kit'
import { type Skin, ink, dark, zinc, brass, graphite, steel, alloy, paint, ivory, hero, orange, cyan, lens, light, cloth } from '../objects/surfaces'
import type { Item } from '../sim/catalog'

const ceramic=paint(0xece9df),worn:Skin=['oxidized',null],rust:Skin=['oxidized',0x93553b]
const grey=paint(0xb7bbb4)
const card=new Map<string,T.Mesh>()
function sticker(root:T.Group,text:string,width:number,height:number,at:P,back:string,fg:string,rotation:P=[0,pi,0]){
  const key=[text,width,height,back,fg].join('|')
  let mesh=card.get(key)
  if(!mesh){
    const ctx=paintContext(512,Math.max(48,Math.min(768,Math.round(512*height/width))))
    const c=ctx.canvas
    ctx.fillStyle=back
    ctx.fillRect(0,0,c.width,c.height)
    ctx.fillStyle=fg
    const lines=text.split('|')
    ctx.font='900 100px Arial, sans-serif'
    ctx.textBaseline='middle'
    ctx.textAlign='center'
    for(const [i,l] of lines.entries()){
      ctx.save()
      ctx.translate(c.width*.5,(i+.5)*c.height/lines.length)
      ctx.scale(Math.min(c.width*.89/ctx.measureText(l).width,c.height*.014/lines.length),c.height*.0094/lines.length)
      ctx.fillText(l,0,1)
      ctx.restore()
    }
    const tex=new T.CanvasTexture(c)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map:tex,roughness:.71,alphaTest:.31,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
    card.set(key,mesh)
  }
  const m=mesh.clone()
  m.rotation.set(...rotation)
  m.position.set(...at)
  root.add(m)
  return m
}
function caster(k:Kit,x:number,y:number,z:number,r=.043){
  k.pole(zinc,[x,y+r,z],[x,y+r*2.7,z],r*.36)
  k.pole(ink,[x-r*.61,y+r,z],[x+r*.61,y+r,z],r,r,16)
  k.pole(dark,[x-r*.658,y+r,z],[x+r*.658,y+r,z],r*.56)
  k.pole(alloy,[x-r*.68,y+r,z],[x+r*.68,y+r,z],r*.27)
}
function toilet(tint?:number){
  const k=new Kit()
  const shell:Skin=hero
  k.box(shell,[0,-.402,.026],[.28,.054,.555],.024)
  k.box(shell,[0,-.25,.116],[.232,.306,.313],.092,undefined,3)
  k.orb(shell,[0,-.236,.006],[.141,.186,.24],undefined,30)
  const basin=new T.LatheGeometry([
    [.055,-.387],[.116,-.33],[.132,-.258],[.161,-.206],[.191,-.14],[.194,-.068],[.201,-.047],[.201,-.028],[.185,-.013],[.153,-.016],[.149,-.036],[.145,-.079],[.118,-.132],[.061,-.19],[.018,-.22],[.001,-.225]
  ].map(p=>new T.Vector2(...p)),44)
  k.add(shell,basin,[0,0,-.107],[1,1,1.293])
  k.orb(paint(0x8cadad),[0,-.14,-.111],[.099,.006,.136])
  k.box(shell,[0,.212,.274],[.473,.36,.226],.042,undefined,4)
  k.box(shell,[0,.397,.274],[.475,.065,.236],.023,undefined,3)
  k.pole(alloy,[.147,.307,.163],[.147,.307,.129],.024)
  k.box(alloy,[.177,.306,.133],[.084,.018,.019],.008)
  k.box(ink,[0,.001,.137],[.286,.021,.05],.004)
  k.add(paint(0xd0cdc2),new T.TorusGeometry(.164,.032,11,45),[0,.01,-.11],[1,1.347,.59],top)
  k.orb(ceramic,[0,.028,-.105],[.194,.024,.268],undefined,40)
  for(const s of sides){
    k.pole(alloy,[s*.101,-.39,-.085],[s*.101,-.348,-.085],.015)
    k.box(alloy,[s*.115,.024,.131],[.046,.044,.068],.008)
  }
  const root=k.build(tint??0xece9e0)
  sticker(root,'WATERWORKS',.13,.019,[0,.346,.16],'#00000000','#657577')
  return root
}
function chair(tint?:number){
  const k=new Kit(),seat=cloth(null)
  for(let i=0;i<5;i++){
    k.frame([0,0,0],[0,i*tau/5,0],()=>{
      k.pole(ink,[0,-.4,0],[0,-.467,.286],.045,.027)
      k.pole(zinc,[0,-.387,.04],[0,-.451,.293],.022,.013)
      caster(k,0,-.565,.293,.036)
    })
  }
  k.pole(ink,[0,-.449,0],[0,-.227,0],.053)
  k.pole(alloy,[0,-.231,0],[0,-.081,0],.034)
  k.box(ink,[0,-.155,0],[.341,.076,.336],.021)
  k.box(seat,[0,-.066,-.025],[.54,.138,.495],.068,undefined,3)
  k.box(ink,[0,-.108,-.023],[.542,.061,.491],.028)
  k.box(ink,[0,.011,.217],[.155,.32,.067],.028)
  k.box(ink,[0,.289,.243],[.52,.553,.087],.04,[.092,0,0],3)
  k.box(seat,[0,.284,.198],[.509,.546,.114],.053,[.095,0,0],3)
  for(const s of sides){
    k.path(dark,[[s*.212,-.113,.031],[s*.311,-.089,.016],[s*.307,.126,.017]],.018)
    k.box(ink,[s*.297,.156,0],[.073,.046,.314],.021)
    for(let i=0;i<5;i++)k.box(ink,[s*.165,.253+i*.038,.297+i*.003],[.098,.013,.012],.005)
  }
  k.pole(dark,[0,-.16,-.077],[.32,-.18,-.086],.008)
  k.box(ink,[.313,-.184,-.085],[.067,.014,.047],.006)
  return k.build(tint??0x44464b)
}
function bin(tint?:number) {
  const k=new Kit()
  k.box(worn,[0,-.474,0],[1.99,.093,1.295],.023)
  for(const s of sides){
    k.box(worn,[s*1.012,.079,0],[.064,1.16,1.326],.012)
    k.box(worn,[0,.079,s*.64],[2,1.16,.045],.007)
    for(const d of sides){
      caster(k,s*.77,-.73,d*.515,.09)
      k.box(worn,[s*1.052,.239,d*.316],[.04,.151,.426],.014)
      k.box(ink,[s*1.075,.239,d*.316],[.01,.073,.316])
      k.box(worn,[s*.971,.074,d*.664],[.062,1.17,.06],.014)
    }
    for(let n=-3;n<=3;n++)k.box(worn,[n*.275,-.011,s*.665],[.045,.86,.038],.013)
    k.box(dark,[s*1.017,.691,0],[.093,.082,1.377],.015)
    k.box(dark,[0,.691,s*.664],[2.012,.082,.051],.011)
    for(let n=0;n<21;n++){
      const x=Math.sin(n*73)*.975
      const len=.02+.17*Math.sin(n*3.23)**2
      k.box(rust,[x,.619-len*.5,s*.665],[.007+len*.023,len,.0033])
    }
  }
  const g=k.build(tint??0x326552)
  sticker(g,'MUNICIPAL WASTE|NO HOT ASHES',.78,.285,[0,.251,-.691],'#ded9c8','#242f2c')
  sticker(g,'8–447',.284,.124,[.632,.141,-.694],'#ffffff00','#baae93')
  return g
}
function stop(tint?:number){
  const k=new Kit()
  k.pole(dark,[0,-1.199,0],[0,-1.075,0],.253,.227,26)
  k.pole(zinc,[0,-1.097,0],[0,.981,0],.032,.032,12)
  for(let n=0;n<33;n++)k.orb(ink,[0,-.95+n*.042,-.031],[.007,.007,.002],undefined,6)
  for(const [z,r,skin] of [[-.048,.428,zinc],[-.061,.421,ivory],[-.072,.392,hero]] as const) {
    k.frame([0,.797,z],[0,0,Math.PI/8],()=>k.pole(skin,[0,0,.01],[0,0,-.009],r,r,8))
  }
  const root=k.build(tint??0xa8180e)
  sticker(root,'STOP',.681,.233,[0,.801,-.083],'#00000000','#fff9ec')
  return root
}
function bottle(tint?:number){
  const k=new Kit()
  k.lathe(hero,[0,0,0],[[0,-.157],[.037,-.162],[.048,-.149],[.048,.025],[.045,.042],[.03,.062],[.019,.084],[.018,.142],[.021,.151],[.019,.159],[.011,.159],[.013,.111]],undefined,20)
  k.pole(ivory,[0,-.115,0],[0,-.01,0],.049,.049,20)
  k.pole(orange,[0,-.115,0],[0,-.107,0],.05,.05,20)
  k.pole(brass,[0,.15,0],[0,.163,0],.023,.022,16)
  const g=k.build(tint??0x184228)
  sticker(g,'QUAY|SODA',.067,.065,[0,-.063,-.0491],'#ebe1b9','#952211')
  return g
}
function monitor(tint?:number){
  const k=new Kit()
  k.box(hero,[0,-.203,.031],[.409,.078,.426],.026)
  k.box(hero,[0,.017,-.155],[.565,.457,.191],.026,undefined,3)
  k.box(hero,[0,.029,.052],[.481,.372,.226],.046)
  k.box(hero,[0,.029,.161],[.372,.32,.214],.043)
  k.box(ink,[0,.038,-.247],[.475,.325,.025],.013)
  k.box(lens,[0,.038,-.258],[.457,.308,.02],.01)
  for(let i=0;i<7;i++)k.box(dark,[-.147+i*.019,-.172,-.252],[.009,.013,.011])
  for(let i=0;i<13;i++)k.box(graphite,[-.125+i*.021,.19,.177],[.008,.005,.089])
  k.box(grey,[.183,-.174,-.252],[.053,.022,.015],.004)
  k.box(light(0xc0fe8c),[.131,-.178,-.254],[.011,.009,.011])
  const g=k.build(tint??0xbaaf94)
  sticker(g,'NO SIGNAL',.208,.067,[0,.041,-.272],'#030a13','#c7cbd4').name='off'
  const display=sticker(g,'BAY OS  2.7|CHECKING DISK|PLEASE WAIT|█',.443,.29,[0,.041,-.272],'#0e382f','#a4ffaf')
  display.name='on'
  display.visible=false
  return g
}
function washer(tint?:number){
  const k=new Kit()
  k.box(hero,[0,0,0],[.697,.902,.664],.036,undefined,3)
  k.box(hero,[0,.447,0],[.704,.039,.694],.007)
  k.box(ink,[0,-.402,-.334],[.632,.069,.009])
  k.box(grey,[0,.347,-.336],[.662,.123,.011])
  k.box(ink,[.064,.35,-.347],[.143,.053,.024])
  k.pole(ivory,[.21,.35,-.341],[.21,.35,-.38],.044,.044,24)
  k.box(ivory,[-.19,.347,-.35],[.211,.098,.019],.005)
  k.ring(dark,[0,-.029,-.331],.241,.047,[0,0,0],42)
  k.ring(alloy,[0,-.029,-.374],.227,.023,[0,0,0],50)
  k.pole(ink,[0,-.029,-.34],[0,-.029,-.361],.21,.21,34)
  k.orb(lens,[0,-.029,-.364],[.207,.207,.026])
  for(const s of sides)for(const d of sides)k.pole(ink,[s*.266,-.468,d*.258],[s*.266,-.417,d*.258],.032)
  const g=k.build(tint??0xe1dfd4)
  sticker(g,'43:09',.109,.035,[.065,.352,-.3597],'#101f14','#96e49c')
  return g
}
function cart(tint?:number){
  const k=new Kit()
  const metal=steel(null)
  for(const s of sides){
    for(const d of sides)caster(k,.244*s,-.541,.384*d,.06)
    k.path(metal,[[s*.255,-.403,-.432],[s*.254,-.392,.366],[s*.259,.346,.39],[s*.262,.452,.526]],.017)
    k.pole(metal,[s*.254,-.365,.3],[s*.24,-.05,-.27],.012)
    k.pole(metal,[s*.254,-.4,-.01],[s*.254,-.085,-.37],.013)
    k.pole(metal,[s*.293,.289,-.508],[s*.29,.398,.366],.012)
    k.pole(metal,[s*.262,-.109,-.442],[s*.26,-.109,.33],.012)
    for(let i=0;i<19;i++){
      const f=i/18
      k.pole(metal,[s*.261,-.103,-.442+f*.789],[s*.29,.29+f*.107,-.506+f*.876],.0043,.0043,6)
    }
    for(let i=1;i<8;i++){
      const f=i/8
      k.pole(metal,[s*(.261+f*.031),-.104+f*.396,-.442-f*.065],[s*(.261+f*.031),-.104+f*.506,.347+f*.029],.004,.004,6)
    }
    const back=s>0
    const low=back?.33:-.445,high=back?.372:-.507,h=back?.401:.291
    for(let i=0;i<=12;i++){
      const t=(i-6)/6
      k.pole(metal,[t*.259,-.106,low],[t*.29,h,high],.0046,.0046,6)
      if(back)k.pole(metal,[t*.259,-.11,-.441],[t*.259,-.11,.329],.0046,.0046,6)
    }
    for(let i=0;i<9;i++){
      const f=i/8
      k.pole(metal,[-.258-.031*f,-.106+f*(.106+h),low+(high-low)*f],[.258+.031*f,-.106+f*(.106+h),low+(high-low)*f],i===8?.011:.0043)
    }
  }
  k.pole(paint(0xa82f1e),[-.318,.452,.522],[.318,.452,.522],.025)
  k.box(paint(0xa82f1e),[0,.09,.231],[.482,.032,.222],.012)
  const g=k.build(tint??0xb8c3c4)
  sticker(g,'RETURN TO STORE',.428,.09,[0,.194,-.499],'#923320','#eae1ce')
  return g
}
function printer(tint?:number){
  const k=new Kit()
  k.box(hero,[0,-.149,0],[.694,.76,.659],.021)
  k.box(ink,[0,-.507,0],[.67,.091,.636],.012)
  for(let i=0;i<3;i++){
    k.box(hero,[0,-.402+i*.17,-.329],[.639,.158,.024],.008)
    k.box(graphite,[0,-.345+i*.17,-.345],[.198,.027,.014],.006)
  }
  k.box(ink,[0,.26,.002],[.694,.218,.648],.017)
  k.box(hero,[.214,.274,-.11],[.261,.267,.441],.007)
  k.box(hero,[0,.412,-.001],[.747,.125,.692],.016)
  k.box(hero,[0,.509,.058],[.643,.095,.513],.033)
  k.box(ink,[-.073,.422,-.32],[.312,.063,.078],.012)
  k.box(cyan,[-.107,.419,-.361],[.164,.036,.004])
  k.box(ivory,[-.11,.173,-.084],[.315,.026,.419])
  for(let i=0;i<9;i++)k.box(dark,[.35,.032+i*.016,.03],[.012,.006,.326])
  k.box(dark,[.383,.227,.03],[.044,.228,.492])
  const g=k.build(tint??0xb8b8b2)
  sticker(g,'PAPER JAM',.158,.032,[-.11,.419,-.365],'#6c9a9f','#121d28')
  return g
}
function desk(tint?:number){
  const k=new Kit()
  k.box(['pine',null],[0,.363,0],[1.74,.057,.809],.014)
  k.box(dark,[0,.305,0],[1.695,.056,.776],.007)
  k.box(dark,[-.759,-.046,0],[.069,.692,.692],.012)
  k.box(grey,[.576,-.046,0],[.414,.692,.692],.012)
  k.box(grey,[0,.112,.319],[1.466,.325,.043],.012)
  for(let j=0;j<3;j++){
    k.box(grey,[.578,-.27+j*.216,-.343],[.392,.2,.031],.006)
    k.box(graphite,[.578,-.212+j*.216,-.372],[.149,.028,.039],.007)
  }
  return k.build(tint??0xa36b44)
}
function melon(tint?:number){
  const k=new Kit()
  k.orb(hero,[0,0,0],[.177,.168,.177],undefined,24)
  for(let j=0;j<13;j++){
    const a=j*tau/13
    const points:P[]=[]
    for(let i=0;i<14;i++){
      const u=(i/13-.5)*Math.PI*.926
      const t=a+Math.sin(j*73+i*4)*.034
      points.push([.174*Math.cos(u)*Math.cos(t),.163*Math.sin(u),.174*Math.cos(u)*Math.sin(t)])
    }
    k.path(paint(j%2?0x587325:0x69932c),points,.007,18,4)
  }
  k.pole(paint(0xb5ab62),[0,.164,0],[.01,.181,0],.009)
  return k.build(tint??0x2a5c2a)
}
export const junk:Partial<Record<Item,(tint?:number)=>T.Group>>={toilet,chair,bin,stop,bottle,monitor,washer,cart,printer,desk,melon}
