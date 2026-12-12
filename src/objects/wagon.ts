import * as T from 'three'
import { type P, front, half, pi, sides, tau } from './kit'
import { type Skin, alloy, brass, dark, hero, ink, ivory, paint, rubber, steel, zinc } from './surfaces'
import type { Item } from '../sim/catalog'
import { cabin } from './wagonCabin'
import { panels, panes, sidePoint } from './wagonPanels'
import { Coach, finish, sand } from './wagonFinish'

export const wagonEye:P=[-.39,.51,-.015]
const zero:P=[0,0,0]
const chrome=steel(0xe4e3d7),tin=steel(0x9e9c94),iron=steel(0x4a4741)
const pitch=rubber(0x1b1b19),seal=rubber(0x292823),hide=rubber(0x49382d),mocha=rubber(0x362b24)
const tan=rubber(0x867058),hessian=rubber(0xb9a584)
const vermilion=paint(0xbd2514),amber=paint(0xe87911),straw=paint(0xf1d17e)
const up=new T.Vector3(0,1,0)
const side=(s:number):P=>[0,s*half,0]
const add=(a:P,b:P):P=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const vec=(p:P)=>new T.Vector3(...p)

function spar(k:Coach,skin:Skin,a:P,b:P,w:number,d:number,r=.003){
  const dir=vec(b).sub(vec(a))
  const length=dir.length()
  const q=new T.Quaternion().setFromUnitVectors(up,dir.normalize())
  k.box(skin,vec(a).lerp(vec(b),.5).toArray(),[w,length,d],r,q)
}

// The same cross-sections form left- and right-hand sills, quarter panels, lid and roof.
// Orient each strip from its own section center so mirrored arches keep their outer normals.
function press(k:Coach,skin:Skin,profiles:P[][]){
  const centers=profiles.map(section=>section.reduce((p,a)=>p.add(vec(a)),new T.Vector3()).divideScalar(section.length))
  for(let i=1;i<profiles.length;i++){
    const prev=profiles[i-1],next=profiles[i]
    for(let j=0;j<prev.length;j++){
      const n=(j+1)%prev.length
      const a=prev[j],b=prev[n],c=next[n],d=next[j]
      const outward=vec(a).lerp(vec(b),.5).sub(centers[i-1])
      const normal=vec(b).sub(vec(a)).cross(vec(c).sub(vec(a)))
      if(normal.dot(outward)<0)k.quad(skin,b,a,d,c)
      else k.quad(skin,a,b,c,d)
    }
  }
  for(const i of [0,profiles.length-1]){
    const p=profiles[i]
    const g=new T.BufferGeometry()
    const outline=p.map(([x,y])=>new T.Vector2(x,y))
    const faces=T.ShapeUtils.triangulateShape(outline,[])
    const winding=i===0?-1:1
    for(const f of faces){
      const [a,b,c]=f.map(n=>vec(p[n]))
      if(b.sub(a).cross(c.sub(a)).z*winding<0)f.reverse()
    }
    g.setIndex(faces.flat())
    g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3))
    g.setAttribute('uv',new T.Float32BufferAttribute(outline.flatMap(v=>[v.x*.5+.5,v.y*.5+.5]),2))
    g.computeVertexNormals()
    k.add(skin,g)
  }
}

function lid(k:Coach,skin:Skin,sections:[number,number,number,number][],radius:number){
  press(k,skin,sections.map(([z,w,y,t])=>{
    const f=Math.min(radius,(t-y)*.39)
    return [[-w+f,y,z],[w-f,y,z],[w,y+f,z],[w,t-f,z],[w-f*2,t,z],
      [w*.55,t+f*.42,z],[0,t+f*.52,z],[-w*.55,t+f*.42,z],[-w+f*2,t,z],[-w,t-f,z],[-w,y+f,z]]
  }))
}

const windows=new T.MeshStandardMaterial({color:0x879e99,metalness:.47,roughness:.124,
  transparent:true,opacity:.22,depthWrite:false,envMapIntensity:1.75,side:T.DoubleSide,forceSinglePass:true})
windows.name='Safety glass'
windows.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader
    .replace('#include <common>','#include <common>\n varying vec2 vGlass;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\n vGlass=uv;')
  s.fragmentShader=s.fragmentShader
    .replace('#include <common>','#include <common>\n varying vec2 vGlass;')
    .replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    float edge=1.-smoothstep(.0,.06,min(min(vGlass.x,1.-vGlass.x),min(vGlass.y,1.-vGlass.y)));
    diffuseColor.a=(gl_FrontFacing?.326:.113)+.45*grazing*grazing+edge*.096;
    #ifdef REAR_GRID
      float y=vGlass.y*12.;
      float wire=1.-smoothstep(.0,max(.012,fwidth(y)*.88),abs(fract(y)-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.06,.02),wire*.57);
      diffuseColor.a+=wire*.32;
    #endif
  `)
}

const heated=windows.clone()
heated.defines={...windows.defines,REAR_GRID:1}
heated.onBeforeCompile=windows.onBeforeCompile
function glass(name:string,outline:P[],normal:P,parent:P=zero){
  const center=outline.reduce((v,p)=>v.add(vec(p)),new T.Vector3()).divideScalar(outline.length)
  const g=new T.BufferGeometry()
  const points=outline.map(p=>vec(p).sub(center))
  const a=points[1].clone().sub(points[0]),b=points[2].clone().sub(points[0])
  g.setIndex(a.cross(b).dot(vec(normal))>0?[0,1,2,2,3,0]:[2,1,0,0,3,2])
  g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(p=>p.toArray()),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  g.computeVertexNormals()
  const group=new T.Group()
  group.name=name
  group.position.copy(center).sub(vec(parent))
  group.add(new T.Mesh(g,name==='glassRear'?heated:windows))
  return group
}

function weatherstrip(k:Coach,outline:P[],r:number,offset:P) {
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length]
    k.pole(pitch,a,b,r,r,8)
    k.pole(chrome,add(a,offset),add(b,offset),r*.21,r*.21,6)
  }
}

function tire(){
  const k=new Coach()
  const axle:P=[0,0,-half],rim:P=[0,half,0]
  const wall=rubber(0x343432),tread=rubber(0x292a28)
  k.lathe(wall,zero,[
    [.169,-.067],[.182,-.082],[.219,-.096],[.267,-.098],[.303,-.089],[.317,-.074],
    [.323,-.065],[.323,.065],[.317,.074],[.303,.089],[.267,.098],[.219,.096],[.182,.082],[.169,.067]
  ],axle,40)
  for(const d of sides){
    for(let j=0;j<38;j++){
      const angle=(j+(d>.1?.5:0))*tau/38
      k.frame(zero,[angle,0,0],()=>{
        k.box(tread,[d*.044,.319,0],[.056,.012,.034],0,[0,d*.253,0])
        k.box(tread,[d*.078,.31,0],[.02,.011,.036],0,[0,d*.148,-.412*d])
      })
    }
    k.ring(pitch,[d*.096,0,0],.248,.002,rim,34)
    k.ring(seal,[d*.092,0,0],.289,.0022,rim,36)
    k.ring(pitch,[d*.08,0,0],.193,.007,rim,30)
    k.ring(pitch,[d*.0285,0,0],.319,.005,rim,40)
  }
  k.pole(iron,[-.072,0,0],[.048,0,0],.181,.181,28)
  k.lathe(steel(0xd0c8b0),zero,[[.169,.063],[.184,.079],[.184,.088],[.173,.094],[.162,.083],[.149,.071],[.108,.071],[.093,.071],[.06,.087],[0,.087]],axle,32)
  k.ring(chrome,[.091,0,0],.179,.005,rim,32)
  k.ring(chrome,[.065,0,0],.118,.004,rim,28)
  k.orb(chrome,[.078,0,0],[.034,.077,.077],zero,18)
  k.ring(iron,[.108,0,0],.029,.003,rim,20)
  for(let j=0;j<12;j++)k.frame(zero,[j*tau/12,0,0],()=>{
    k.box(pitch,[.074,.136,0],[.003,.024,.046],.0014)
    if(j%3===0){
      k.pole(dark,[.072,.09,0],[.085,.09,0],.015,.015,8)
      k.pole(alloy,[.083,.09,0],[.093,.09,0],.011,.011,6)
    }
  })
  k.pole(ink,[.077,-.16,0],[.105,-.157,0],.005,.004,6)
  return k.part('wheel')
}

function hoodLine(z:number){return .069+(z+2.118)*.095}
function fender(k:Coach,s:number,fwd:boolean){
  const zc=fwd?-1.35:1.35
  const path:P[]=[]
  const cut=(z:number,low:number):P[]=>{
    const edge=fwd?hoodLine(z):.205-.016*Math.max(0,z-1.6)
    const w=.896-Math.max(0,Math.abs(z)-1.894)*.123
    const f=low+.016
    return [[s*.598,low,z],[s*(w-.036),low,z],[s*(w-.008),f,z],[s*w,edge-.047,z],
      [s*(w-.01),edge-.021,z],[s*(w-.066),edge,z],[s*(fwd?.716:.577),edge-.004,z]]
  }
  const start=fwd?-2.119:.946,end=fwd?-.919:2.101
  const profile=[cut(start,-.426),cut(zc-.399,-.442)]
  for(let j=0;j<=18;j++){
    const a=pi*j/18,y=-.351+.39*Math.sin(a),z=zc-.39*Math.cos(a)
    profile.push(cut(z,y))
    path.push([s*.891,y+.008,z])
  }
  profile.push(cut(zc+.399,-.442),cut(end,-.426))
  press(k,hero,profile)
  k.path(seal,path,.023,22,7)
  k.path(chrome,path.map(([x,y,z])=>[x+s*.018,y+.004,z]),.005,22,6)
  k.path(pitch,path.map(([,y,z])=>[s*.627,y-.009,z]),.037,20,6)
  for(let j=1;j<path.length;j++){
    const [,ay,az]=path[j-1],[,by,bz]=path[j]
    const a:P=[s*.557,ay-.014,az],b:P=[s*.89,ay-.014,az],c:P=[s*.89,by-.014,bz],d:P=[s*.557,by-.014,bz]
    if(s>0)k.quad(pitch,a,b,c,d)
    else k.quad(pitch,b,a,d,c)
  }
  const overhang=fwd?-1:1
  const tail=overhang*1.939
  k.box(pitch,[s*.886,-.173,tail],[.018,.051,.365],.007,[0,-.091*s*overhang,0])
  k.box(chrome,[s*.896,-.164,tail],[.006,.009,.351],.002,[0,-.091*s*overhang,0])
  k.box(pitch,[s*.748,-.466,zc+.34],[.234,.252,.024],.008,[-.119,0,0])
  k.box(tin,[s*.748,-.405,zc+.355],[.239,.024,.014],.006)
  if(fwd){
    k.box(blackTrim,[s*.889,-.036,-1.93],[.026,.061,.118],.012,[0,.081*s,0])
    k.box(amber,[s*.905,-.036,-1.93],[.018,.044,.095],.006,[0,.081*s,0])
  }else if(s>0){
    k.box(ink,[s*.895,.064,1.826],[.011,.148,.156],.005)
    k.box(hero,[s*.901,.064,1.826],[.01,.14,.146],.004)
    k.pole(tin,[s*.902,.067,1.875],[s*.911,.067,1.875],.012,.012)
    k.box(seal,[s*.893,.066,1.875],[.012,.004,.014])
  }
}

const blackTrim=paint(0x242521)
const suffix=(s:number)=>s<0?'L':'R'
function door(s:number,frontDoor:boolean){
  const k=new Coach()
  const id=(frontDoor?'F':'R')+suffix(s)
  const from=frontDoor?-.887:.183,to=frontDoor?.153:.935
  const a=frontDoor?-.908:.172,b=frontDoor?.164:.941
  const len=b-a,mid=(a+b)*.5
  const pivot:P=[s*.856,-.112,from]
  press(k,hero,[a,a+.004,b-.004,b].map((z,i)=>{
    const x=(i===0||i===3)?.003:0
    return [[s*.764,-.394,z],[s*(.869-x),-.394,z],[s*(.887-x),-.337,z],[s*(.897-x),-.148,z],
      [s*(.897-x),.123,z],[s*(.889-x),.157,z],[s*(.851-x),.194,z],[s*.756,.193,z]]
  }))
  k.box(pitch,[s*.9,-.173,mid],[.024,.055,len-.012],.008)
  k.box(chrome,[s*.913,-.163,mid],[.004,.009,len-.019],.001)
  k.box(chrome,[s*.896,.128,mid],[.008,.014,len-.024],.003)
  k.box(seal,[s*.818,.203,mid],[.05,.026,len-.009],.006)
  k.box(chrome,[s*.842,.205,mid],[.011,.026,len-.011],.004)
  const handle=to-.185
  k.box(ink,[s*.898,.041,handle],[.02,.066,.186],.01)
  k.box(chrome,[s*.912,.051,handle],[.033,.036,.166],.009)
  k.box(pitch,[s*.924,.038,handle],[.009,.013,.126],.003)
  k.pole(chrome,[s*.896,-.007,handle+.044],[s*.908,-.007,handle+.044],.016,.016)
  k.box(pitch,[s*.909,-.007,handle+.044],[.002,.016,.004])
  if(s<0&&frontDoor)k.stamp('chip',[s*.898,-.073,-.38],.494,.136,side(s))
  if(s>0&&!frontDoor)k.stamp('dent',[s*.898,-.099,.657],.389,.116,side(s))
  const pane=panes[(frontDoor?0:2)+(s<0?0:1)]
  const window=pane.corners
  for(let j=1;j<4;j++)spar(k,hero,window[j],window[(j+1)%4],.039,.044,.008)
  weatherstrip(k,window,.017,[s*.016,0,0])
  if(frontDoor){
    const vent=[sidePoint(s,.223,-.549),sidePoint(s,.51,-.546)]
    spar(k,seal,vent[0],vent[1],.017,.026)
    spar(k,chrome,add(vent[0],[s*.01,0,0]),add(vent[1],[s*.01,0,0]),.005,.012)
    k.box(ink,[s*.846,.266,-.722],[.066,.116,.127],.017,[.225,0,-s*.174])
    k.pole(blackTrim,[s*.853,.254,-.732],[s*.985,.285,-.742],.027,.023,8)
    k.frame([s*1.004,.311,-.753],[0,-s*.201,-s*.026],()=>{
      k.box(pitch,zero,[.203,.132,.066],.021,undefined,2)
      k.box(iron,[0,0,.033],[.184,.112,.006],.003)
      k.box(steel(0x9eaead),[0,0,.037],[.171,.099,.003],.0013)
    })
  }
  // Upholstered card, chrome lever, pull and window crank.
  k.box(mocha,[s*.757,-.094,mid],[.032,.543,len-.044],.013)
  k.box(tan,[s*.736,-.087,mid],[.021,.319,len-.078],.009)
  k.box(hide,[s*.731,-.236,mid],[.034,.161,len-.071],.011)
  for(let n=0;n<6;n++)k.box(hide,[s*.724,-.121+n*.029,mid],[.009,.005,len-.122],.002)
  k.box(seal,[s*.733,.137,mid],[.064,.083,len-.032],.014)
  k.box(chrome,[s*.702,.114,mid],[.004,.012,len-.077],.001)
  k.box(hide,[s*.692,-.063,mid+.045],[.104,.065,len*.486],.021)
  k.box(chrome,[s*.639,-.059,mid+.041],[.007,.014,len*.365],.002)
  k.box(pitch,[s*.721,.071,from+.175],[.023,.048,.134],.01)
  k.box(chrome,[s*.702,.067,from+.17],[.022,.028,.102],.005)
  k.pole(seal,[s*.725,-.029,from+.196],[s*.68,-.029,from+.196],.023,.021)
  k.pole(chrome,[s*.682,-.029,from+.196],[s*.681,-.096,from+.146],.012,.009)
  k.pole(pitch,[s*.681,-.096,from+.146],[s*.648,-.096,from+.146],.016,.016)
  k.pole(ink,[s*.768,.179,to-.096],[s*.768,.227,to-.096],.007)
  const part=k.part(`door${id}`,pivot)
  part.add(glass(pane.name,window,pane.normal,pivot))
  return part
}

const wind=panes[4].corners,back=panes[5].corners

function frame(k:Coach,root:T.Group){
  k.box(pitch,[0,-.441,.012],[1.592,.083,1.954],.026)
  k.box(hide,[0,-.394,.027],[1.472,.037,1.911],.017)
  k.box(iron,[0,-.383,-1.47],[1.142,.133,1.212],.022)
  k.box(iron,[0,-.311,1.478],[1.164,.238,1.165],.048)
  k.box(mocha,[0,-.154,1.487],[1.495,.097,1.214],.018)
  for(const s of sides){
    k.box(iron,[s*.454,-.471,-.012],[.107,.067,3.966],.016)
    k.box(pitch,[s*.809,-.417,.025],[.185,.071,1.972],.015)
    k.box(hero,[s*.848,-.415,.025],[.113,.068,1.939],.011)
    k.box(chrome,[s*.906,-.403,.026],[.006,.014,1.938],.002)
    k.stamp('dent',[s*.906,-.426,-s*.663],.337,.039,side(s))
    k.box(mocha,[s*.711,.028,1.512],[.18,.337,1.122],.023)
    k.box(hero,[s*.81,.187,1.508],[.125,.065,1.146],.012)
    k.box(chrome,[s*.878,.128,1.499],[.039,.014,1.11],.004)
    k.box(chrome,[s*.841,.206,1.506],[.014,.021,1.141],.005)
    k.box(hide,[s*.802,-.102,.168],[.091,.591,.048],.013)
    k.box(seal,[s*.812,-.102,-.9],[.068,.593,.034],.008)
    k.box(seal,[s*.812,-.102,.947],[.068,.593,.038],.007)
    for(const z of [.168,.96]){
      spar(k,hero,sidePoint(s,.175,z),sidePoint(s,.775,z),.087,.078,.014)
      spar(k,mocha,[s*.733,.099,z],[s*.626,.743,z],.05,.081,.009)
      k.pole(tin,[s*.673,.718,z],[s*.584,.718,z],.012)
      k.path(pitch,[[s*.589,.718,z],[s*.61,.66,z],[s*.713,.327,z],[s*.737,-.231,z]],.019,8,6)
    }
    spar(k,hero,[s*.804,.171,-.895],[s*.68,.785,-.397],.084,.092,.012)
    spar(k,mocha,[s*.746,.176,-.83],[s*.616,.769,-.36],.059,.063,.011)
    spar(k,hero,[s*.793,.178,2.061],[s*.677,.799,1.908],.106,.094,.018)
    spar(k,hessian,[s*.725,.19,2.017],[s*.61,.767,1.867],.047,.082,.009)
    const quarter=panes[s<0?6:7]
    weatherstrip(k,quarter.corners,.022,[s*.02,0,0])
    root.add(glass(quarter.name,quarter.corners,quarter.normal))
    fender(k,s,true)
    fender(k,s,false)
    for(const z of [-1.35,1.35]){
      k.pole(dark,[0,-.372,z],[s*.696,-.365,z],.037)
      k.pole(tin,[s*.355,-.435,z-.194],[s*.652,-.38,z],.031)
      k.pole(iron,[s*.619,-.345,z],[s*.583,-.037,z],.046)
    }
  }
  k.path(tin,[[.349,-.471,-1.34],[.298,-.489,-.05],[.361,-.481,.633],[.352,-.382,1.351],[.46,-.436,1.794],[.466,-.485,2.161]],.031,21)
  k.orb(zinc,[.423,-.445,1.761],[.104,.071,.211],zero,12)
  k.pole(pitch,[.466,-.484,2.159],[.466,-.485,2.164],.025)
  k.box(mocha,[0,-.099,-.86],[1.647,.597,.102],.019)
  k.box(hero,[0,.15,-.929],[1.635,.082,.168],.016)
  k.box(seal,[0,.191,-.944],[1.31,.015,.07],.006)
  for(let i=-22;i<23;i++)k.box(blackTrim,[.026*i,.201,-.947],[.013,.004,.046],.001)
  k.box(pitch,[0,-.137,-1.477],[1.132,.206,.791],.041)
  k.box(tin,[.065,.038,-1.487],[.556,.096,.615],.026)
  for(let i=0;i<5;i++)k.box(iron,[.063,.09,-1.73+i*.118],[.454,.014,.028],.004)
  k.pole(iron,[-.306,-.044,-1.517],[-.306,.081,-1.517],.221,.221,28)
  k.pole(seal,[-.306,.079,-1.517],[-.306,.094,-1.517],.228,.228,28)
  k.ring(zinc,[-.306,.094,-1.517],.193,.007)
  k.ring(tin,[-.306,.094,-1.517],.061,.005)
  k.pole(brass,[-.306,.094,-1.517],[-.306,.106,-1.517],.019,.019,6)
  k.pole(iron,[-.393,.023,-1.61],[-.45,.013,-1.921],.052,.042)
  k.box(pitch,[0,-.078,-1.979],[1.265,.221,.111],.023)
  for(let i=-16;i<=16;i++)k.box(iron,[i*.036,.034,-1.972],[.015,.009,.084],.004)
  k.pole(tin,[.32,.031,-1.974],[.32,.054,-1.974],.038)
  for(let i=0;i<4;i++){
    const z=-1.582+i*.097
    k.pole(mocha,[.341,-.013,z],[.34,.056,z],.017)
    k.path(rubber(0x653822),[[.34,.056,z],[.362,.08,z],[.44,.047,z-.039],[.49,.065,-1.558],[.499,.045,-1.619]],.009,10,5)
  }
  k.box(ink,[.416,-.046,-1.757],[.235,.169,.294],.012)
  k.box(iron,[.414,.043,-1.757],[.224,.022,.284],.008)
  for(const s of sides)k.pole(s>0?vermilion:tin,[.414,.051,-1.757+s*.103],[.414,.074,-1.757+s*.103],.019)
  k.box(creamPlastic,[.433,.072,-1.079],[.236,.118,.145],.026)
  k.pole(blackTrim,[.453,.118,-1.116],[.453,.136,-1.116],.037)
  for(const s of sides)k.path(ink,[[s*.47,.019,-1.07],[s*.42,.067,-1.349],[s*.351,.047,-1.68],[s*.26,.006,-2.083]],.023,12)
  weatherstrip(k,wind,.021,[0,.012,-.015])
  const screen=glass(panes[4].name,wind,panes[4].normal)
  const ticket=new Coach()
  ticket.stamp('permit',[.527,.289,-.8],.176,.09,[-.736,0,0])
  const sticker=ticket.part('permit',screen.position.toArray())
  sticker.position.setScalar(0)
  screen.add(sticker)
  root.add(screen)
  for(const s of sides){
    const x=s*.367
    k.pole(chrome,[x+.125,.191,-.904],[x+.125,.236,-.918],.022,.013)
    k.pole(pitch,[x+.125,.236,-.918],[x-.034,.266,-.855],.008)
    k.pole(seal,[x-.31,.252,-.853],[x+.266,.276,-.831],.009,.008,7)
    k.pole(tin,[x-.196,.267,-.862],[x+.138,.282,-.848],.004)
  }
  lid(k,hero,[[-.442,.644,.736,.771],[-.373,.709,.743,.806],[-.122,.731,.747,.829],
    [.771,.74,.752,.837],[1.611,.735,.752,.833],[1.908,.718,.743,.807],[1.983,.651,.723,.772]],.021)
  k.box(hessian,[0,.748,.764],[1.351,.044,2.227],.021)
  for(const s of sides){
    k.box(hero,[s*.691,.744,.749],[.086,.062,2.353],.022)
    k.box(chrome,[s*.74,.764,.754],[.02,.022,2.363],.006)
    k.box(seal,[s*.711,.724,.761],[.028,.018,2.344],.004)
  }
  k.path(chrome,[[.785,.164,-.994],[.789,.219,-.997],[.81,.734,-.791],[.833,1.158,-.638]],.0041,10,5)
  k.orb(pitch,[.833,1.158,-.638],[.008,.011,.008],zero,7)
}
const creamPlastic=paint(0xdbd1a6)

function bonnet(){
  const k=new Coach()
  lid(k,hero,[[-2.121,.697,.027,.063],[-2.075,.722,.034,.075],[-1.81,.722,.048,.101],
    [-1.405,.723,.092,.141],[-1.014,.728,.136,.178],[-.998,.708,.144,.171]],.012)
  for(const s of sides){
    k.pole(pitch,[s*.725,.069,-2.072],[s*.729,.175,-1.001],.0035,.0035,6)
    spar(k,hero,[s*.473,.085,-2.045],[s*.544,.185,-1.011],.022,.014)
    k.box(blackTrim,[s*.369,.187,-1.086],[.021,.009,.023],.003)
    k.pole(iron,[s*.582,.039,-2.037],[s*.506,.128,-1.049],.019)
  }
  k.stamp('chip',[.581,.1,-1.894],.214,.062,[-half-.093,0,0])
  return k.part('hood',[0,.154,-.994])
}

function nose(k:Coach){
  k.box(hero,[0,-.179,-2.062],[1.724,.476,.144],.036)
  k.box(blackTrim,[0,-.094,-2.14],[1.67,.268,.044],.016)
  k.box(chrome,[0,.04,-2.163],[1.677,.026,.027],.008)
  k.box(chrome,[0,-.224,-2.163],[1.673,.018,.021],.006)
  k.box(ink,[0,-.091,-2.162],[.836,.239,.024],.01)
  for(let i=0;i<8;i++){
    const y=.009-i*.0288
    k.box(iron,[0,y,-2.178],[.819,.014,.018],.003)
    k.box(chrome,[0,y+.004,-2.189],[.816,.005,.006],.002)
  }
  for(const s of sides){
    for(let i=0;i<3;i++)k.box(pitch,[s*(.109+.113*i),-.093,-2.174],[.012,.218,.019],.003)
    k.box(chrome,[s*.431,-.091,-2.168],[.016,.246,.032],.006)
    for(const x of [.534,.743]){
      const r=x>.6?.096:.085
      k.pole(seal,[s*x,-.09,-2.146],[s*x,-.09,-2.173],r+.013,r+.013,26)
      k.ring(chrome,[s*x,-.09,-2.189],r,.012,zero,28)
      k.ring(iron,[s*x,-.09,-2.191],r-.011,.004,zero,28)
      k.lamp([s*x,-.09,-2.195],r-.011)
    }
    k.box(pitch,[s*.606,-.384,-2.133],[.328,.062,.025],.007)
    k.box(amber,[s*.65,-.384,-2.153],[.223,.049,.026],.006)
    k.box(creamPlastic,[s*.506,-.384,-2.149],[.064,.049,.023],.008)
    k.pole(chrome,[s*.718,-.384,-2.161],[s*.718,-.384,-2.168],.006)
  }
  k.box(chrome,[0,-.084,-2.198],[.074,.089,.015],.006)
  k.box(steel(0x285064),[0,-.084,-2.208],[.063,.079,.011],.005)
  for(const s of sides)k.pole(chrome,[0,-.065,-2.217],[s*.019,-.098,-2.217],.004,.003,6)
}

function plate(k:Coach,z:number,y:number,d:number){
  k.box(pitch,[0,y,z],[.535,.143,.024],.011)
  k.box(chrome,[0,y,z+.013*d],[.514,.129,.012],.005)
  k.stamp('plate',[0,y,z+.02*d],.507,.122,d===1?zero:front)
  for(const s of sides)k.pole(zinc,[s*.235,y,z+.02*d],[s*.235,y,z+.024*d],.005)
}

function bumper(d:number) {
  const k=new Coach()
  const z=d*2.166
  k.box(ink,[0,-.279,z],[1.809,.126,.118],.029)
  k.box(chrome,[0,-.26,d*2.19],[1.815,.076,.099],.023)
  k.box(seal,[0,-.29,d*2.23],[1.788,.042,.034],.012)
  for(const s of sides){
    k.box(pitch,[s*.853,-.276,d*2.062],[.124,.142,.34],.027)
    k.box(chrome,[s*.91,-.251,d*2.049],[.009,.033,.284],.004)
    k.box(seal,[s*.405,-.28,d*2.201],[.066,.174,.118],.017)
    k.box(iron,[s*.403,-.29,d*2.061],[.074,.088,.28],.012)
    k.box(pitch,[s*.708,-.281,d*2.22],[.061,.117,.052],.008)
  }
  if(d<0)plate(k,-2.235,-.294,-1)
  else k.stamp('island',[-.633,-.278,2.249],.177,.075,zero)
  return k.part(d<0?'bumperF':'bumperR',[0,-.279,d*2.143])
}

function tail(k:Coach){
  k.box(hero,[0,-.318,2.054],[1.687,.192,.157],.034)
  for(const s of sides){
    k.box(hero,[s*.783,-.019,2.053],[.177,.444,.133],.028)
    k.box(seal,[s*.777,-.017,2.132],[.153,.402,.055],.015)
    for(const [y,h,skin] of [[.109,.112,amber],[-.014,.111,vermilion],[-.104,.051,ivory],[-.163,.049,vermilion]] as const){
      k.box(skin,[s*.777,y,2.164],[.133,h,.028],.014)
      for(let j=0;j<5;j++)k.box(skin,[s*.777,y+h*(j/5-.405),2.178],[.124,.004,.004],.001)
    }
    k.box(ink,[s*.477,-.387,2.133],[.2,.049,.021],.009)
    k.box(vermilion,[s*.477,-.387,2.145],[.184,.039,.017],.006)
    k.box(hide,[s*.65,-.037,2.003],[.206,.371,.038],.017)
    k.box(brass,[s*.412,.752,1.947],[.145,.052,.098],.009)
  }
}

function hatch(){
  const k=new Coach(),pivot:P=[0,.744,1.936]
  k.box(hero,[0,-.007,2.064],[1.393,.416,.113],.035)
  k.box(mocha,[0,-.005,2.009],[1.346,.362,.063],.024)
  k.box(chrome,[0,.175,2.122],[1.397,.017,.024],.005)
  k.box(seal,[0,.091,2.122],[1.358,.065,.021],.007)
  k.box(chrome,[0,.094,2.136],[.369,.048,.029],.008)
  k.box(tin,[0,.073,2.147],[.32,.014,.021],.004)
  plate(k,2.128,-.053,1)
  k.stamp('script',[.498,.093,2.135],.264,.049,zero)
  for(const s of sides)spar(k,hero,[s*.721,.167,2.081],[s*.677,.751,1.918],.081,.068,.011)
  weatherstrip(k,back,.019,[0,.005,.019])
  k.pole(ink,[.311,.199,2.079],[.311,.228,2.117],.021,.018)
  k.pole(iron,[.311,.228,2.117],[.018,.344,2.064],.011,.009)
  k.pole(pitch,[-.212,.372,2.046],[.219,.31,2.054],.009)
  const part=k.part('hatch',pivot)
  part.add(glass(panes[5].name,back,panes[5].normal,pivot))
  return part
}

function rack(){
  const k=new Coach()
  for(const s of sides){
    for(const z of [.386,1.067,1.737]){
      k.box(pitch,[s*.679,.797,z],[.147,.056,.084],.014)
      k.pole(tin,[s*.718,.794,z],[s*.588,.894,z],.016)
      k.box(chrome,[s*.741,.78,z],[.021,.067,.068],.008)
      k.box(brass,[s*.721,.817,z],[.023,.018,.062],.004)
      k.pole(iron,[s*.603,.894,z],[s*.603,.954,z],.011)
    }
    k.pole(tin,[s*.603,.893,.302],[s*.603,.893,1.799],.018)
    k.path(chrome,[[s*.603,.893,.291],[s*.603,.948,.333],[s*.603,.965,.454],
      [s*.603,.965,1.642],[s*.603,.946,1.731],[s*.603,.891,1.799]],.014,15,7)
  }
  for(let i=0;i<8;i++){
    const z=.326+i*.206
    k.box(alloy,[0,.889,z],[1.226,.022,.061],.007)
    k.box(pitch,[0,.901,z],[1.193,.009,.039],.003)
  }
  return k.part('rack',[0,.863,1.047])
}

function cases(){
  const k=new Coach()
  const leather=rubber(0x935633),navy=paint(0x346065),belt=rubber(0x482c1d)
  const luggage=(origin:P,size:P,skin:Skin,trim:Skin,angle:number)=>{
    const [w,h,d]=size
    k.frame(origin,[0,angle,0],()=>{
      k.box(skin,zero,size,.038,zero,2)
      k.box(trim,[0,h*.167,0],[w+.005,.022,d+.005],.009)
      for(const s of sides){
        const x=s*w*.316
        k.box(belt,[x,0,0],[.036,h+.009,d+.011],.004)
        k.box(brass,[x,h*.19,d*.5+.011],[.055,.066,.015],.004)
        k.box(tin,[x,h*.21,d*.5+.019],[.028,.022,.009],.003)
        for(const z of sides)for(const y of sides){
          k.box(trim,[s*(w*.5-.029),y*(h*.5-.031),z*(d*.5-.029)],[.068,.068,.071],.013)
          k.pole(brass,[s*(w*.5-.025),y*(h*.5-.027),z*(d*.5-.003)],[s*(w*.5-.025),y*(h*.5-.027),z*(d*.5+.01)],.007,.006,6)
        }
      }
      k.path(belt,[[-.081,0,d*.5],[-.077,0,d*.5+.036],[0,0,d*.5+.045],[.077,0,d*.5+.036],[.081,0,d*.5]],.012,12,6)
    })
  }
  luggage([-.202,1.041,1.183],[.727,.272,.921],leather,belt,-.045)
  luggage([.36,1.064,1.222],[.383,.311,.889],navy,chrome,.03)
  luggage([-.194,1.257,1.281],[.628,.145,.532],rubber(0x74513c),brass,.019)
  k.stamp('island',[-.191,1.258,1.553],.201,.09,[0,.019,.049])
  k.stamp('permit',[.363,1.154,1.67],.142,.072,[0,.03,.146])
  k.stamp('island',[-.571,1.032,1.206],.182,.087,[0,-half-.045,-.076])
  const blanket=rubber(0x708477)
  k.pole(blanket,[-.502,1.057,.535],[.502,1.057,.535],.144,.144,24)
  for(const s of sides){
    for(const dx of [.239,.258,.278,.462])k.pole(boneEdging,[s*dx,1.057,.535],[s*(dx+.009),1.057,.535],.145,.145,22)
    for(const r of [.037,.081,.121])k.ring(velvet,[s*.503,1.057,.535],r,.003,[0,half,0],20)
    const x=s*.375
    k.pole(belt,[x-.021,1.057,.535],[x+.021,1.057,.535],.149,.149,24)
    k.box(brass,[x,1.111,.393],[.059,.063,.013],.005)
  }
  for(const s of sides){
    const strand:P[]=[[s*.603,.919,.397],[s*.5,1.159,.477],[s*.413,1.206,.545],
      [s*.213,1.247,.799],[s*.072-.155,1.334,1.031],[s>0?-.472:.105,1.334,1.489],
      [s>0?-.551:.544,s>0?1.179:1.221,1.642],[-s*.604,.934,1.706]]
    for(let i=1;i<strand.length;i++){
      k.pole(iron,strand[i-1],strand[i],.009,.009,7)
      k.orb(iron,strand[i],[.009,.009,.009],zero,6)
    }
  }
  return k.part('luggage',[0,1.107,1.03])
}
const velvet=rubber(0x395144),boneEdging=rubber(0xc5c0a3)

function taxi(){
  const k=new Coach()
  k.box(pitch,[0,.84,-.088],[.481,.031,.173],.012)
  k.box(straw,[0,.901,-.088],[.447,.127,.144],.029,undefined,2)
  for(const d of sides){
    k.stamp('taxi',[0,.9,-.088+d*.0725],.405,.098,d<0?front:zero)
    k.box(blackTrim,[d*.18,.889,-.088],[.008,.111,.145],.003)
  }
  return k.part('taxi',[0,.842,-.088])
}

let template:T.Group|undefined
function build(){
  const root=new T.Group()
  root.name='wagon'
  const k=new Coach()
  frame(k,root)
  nose(k)
  tail(k)
  cabin(k,root)
  root.add(k.part('body'),bonnet(),hatch(),bumper(-1),bumper(1),rack(),cases(),taxi())
  const wheel=tire()
  for(const s of sides){
    for(const frontDoor of [true,false]){
      const w=wheel.clone()
      w.name=(frontDoor?'F':'R')+suffix(s)
      w.position.set(s*.736,-.376,frontDoor?-1.35:1.35)
      if(s<0)w.children[0].rotation.y=pi
      root.add(door(s,frontDoor),w)
    }
  }
  return root
}

export function wagon(tint=sand):T.Group {
  template??=build()
  return repaint(template.clone(),tint)
}

function repaint(body:T.Group,tint:number){
  if(tint!==sand)body.traverse(o=>{
    if(o instanceof T.Mesh&&o.material===finish())o.material=finish(tint)
  })
  return body
}


export function dressWagon(root:T.Group,mask:number){
  for(const [i,panel] of panels.entries()){
    const part=root.getObjectByName(panel.name)
    if(part)part.visible=!(mask&(1<<i))
  }
  for(const [i,pane] of panes.entries()){
    const glass=root.getObjectByName(pane.name)
    if(glass)glass.visible=!(mask&(256<<i))
  }
}

export function wagonPart(id:Item,tint=sand):T.Group|undefined {
  const index=panels.findIndex(p=>p.id===id)
  if(index<0)return
  template??=build()
  const {name,center}=panels[index]
  const part=template.getObjectByName(name)
  if(!(part instanceof T.Group))throw new Error(`Missing estate panel ${name}`)
  const loose=part.clone()
  if(index<4)loose.getObjectByName(panes[index].name)?.removeFromParent()
  // Keep the new root at the center of the released body, away from the old hinge.
  loose.position.sub(vec(center))
  const root=new T.Group()
  root.name=id
  root.add(loose)
  return repaint(root,tint)
}
