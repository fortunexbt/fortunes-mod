import * as T from 'three'
import { forkHeel, stageRise, tineProfile, tineTrack, tineWidth } from '../sim/forks'
import { cabin } from './forkCabin'
import { Works, enamel, yellow } from './forkFinish'
import { type P, half, pi, sides, tau, top } from './kit'
import { type Skin, alloy, dark, hero, ink, light, paint, rand, rubber, steel, zinc } from './surfaces'

export { forkliftEye } from './forkCabin'

const zero:P=[0,0,0],side=(s:number):P=>[0,s*half,0]
const soot=rubber(0x171816),tread=rubber(0x292925),rubberBand=rubber(0x34342e)
const iron=steel(0x51575a),edge=steel(0x777d7c),casting=paint(0x434945),charcoal=paint(0x303636)
const chip=steel(0x574439),grease=steel(0x282620),rod=steel(0xbabbb3)
const red=paint(0x9f2412),amber=paint(0xe1901b),reflector=steel(0xc9bd91)
const warm=light(0xffefd0),warning=light(0xff991c),stop=light(0xf74715)


function beam(k:Works,skin:Skin,a:P,b:P,w:number,d:number,r=.003){
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
  const length=dir.length()
  const at=new T.Vector3(...a).lerp(new T.Vector3(...b),.5)
  k.box(skin,at.toArray(),[w,length,d],r,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
}

function bolt(k:Works,x:number,y:number,z:number,n:number,r=.012){
  k.pole(ink,[x,y,z],[x,y,z+n*.004],r*1.35,r*1.35,10)
  k.pole(alloy,[x,y,z+n*.004],[x,y,z+n*.012],r,r,6)
}

function wheel(front:boolean){
  const k=new Works()
  const r=front?.391:.309,w=front?.126:.106,h=front?.209:.166
  const rotate:P=[0,0,-half]
  k.lathe(tread,zero,[
    [h-.006,-w+.014],[r*.83,-w+.008],[r*.922,-w+.028],[r-.022,-w+.039],
    [r-.018,-w*.31],[r-.018,w*.31],[r-.022,w-.039],[r*.922,w-.028],
    [r*.85,w-.004],[r*.76,w+.003],[r*.62,w],[h-.004,w-.008],[h-.006,-w+.014]
  ],rotate,44)
  for(const s of sides){
    k.ring(soot,[s*(w-.004),0,0],r*.842,.005,side(1),42)
    k.ring(rubberBand,[s*w,0,0],r*.71,.004,side(1),42)
  }
  const count=front?29:23
  for(let i=0;i<count;i++){
    const a=i/count*tau
    k.frame(zero,[a,0,0],()=>{
      for(const s of sides){
        k.box(tread,[s*w*.399,r-.016,s*.011],[w*.86,.031,.051],.005,[0,s*.287,0])
        k.box(soot,[s*w*.788,r-.04,s*.011],[w*.387,.033,.052],.004,[0,s*.287,-s*.435])
      }
      k.box(rubberBand,[w*.998,r*.777,0],[.004,.012,.027],.001)
    })
  }
  k.pole(iron,[-w,0,0],[w*.67,0,0],h,h,36)
  k.pole(ink,[w*.66,0,0],[w*.79,0,0],h*.961,h*.961,36)
  k.lathe(hero,zero,[
    [h*.91,w*.72],[h,w*.78],[h*.986,w+.002],[h*.918,w+.008],
    [h*.877,w-.008],[h*.839,w-.025],[h*.68,w-.037],[h*.52,w-.017],
    [h*.315,w-.013],[h*.308,w-.036],[h*.6,w-.052],[h*.91,w*.72]
  ],rotate,38)
  k.ring(edge,[w+.005,0,0],h*.967,.005,side(1),42)
  k.pole(casting,[w*.64,0,0],[w-.006,0,0],h*.41,h*.32,18)
  k.pole(iron,[w-.012,0,0],[w+.015,0,0],h*.305,h*.29,18)
  k.pole(zinc,[w+.015,0,0],[w+.018,0,0],h*.214,h*.196,16)
  for(let j=0;j<(front?8:6);j++){
    k.frame(zero,[j*tau/(front?8:6),0,0],()=>{
      k.pole(grease,[w-.034,h*.475,0],[w-.015,h*.475,0],.017,.017,9)
      k.pole(zinc,[w-.015,h*.475,0],[w+.001,h*.475,0],.013,.012,6)
      k.pole(tread,[w-.042,h*.746,0],[w-.026,h*.746,0],.016,.016,10)
    })
  }
  return k.part('wheel')
}

function undercarriage(k:Works){
  k.shell(casting,[
    [-1.135,.437,-.499,-.112],[-.985,.481,-.546,-.074],[-.391,.522,-.548,-.077],
    [.168,.558,-.567,-.069],[.509,.498,-.529,-.061],[1.112,.483,-.492,-.031],[1.27,.352,-.414,-.024]
  ],.051,iron)
  k.shell(hero,[[-.125,.577,-.135,.045],[-.011,.587,-.132,.166],[.104,.597,-.132,.217],[.485,.601,-.136,.247],[.896,.566,-.148,.225]],.042,chip)
  k.box(charcoal,[0,.134,.296],[.667,.125,.672],.034)
  for(const z of [-.825,.825]){
    const y=z<0?-.369:-.451
    k.pole(iron,[-.573,y,z],[.573,y,z],.081,.081,16)
    k.orb(casting,[0,y,z],[.214,.157,.16],undefined,14)
    k.pole(dark,[0,y,z],[0,y,z+.167],.124,.129,12)
    for(const s of sides)k.pole(zinc,[s*.148,y,z],[s*.41,y,z],.045,.045,12)
  }
  for(const s of sides){
    k.box(hero,[s*.475,.062,-.79],[.433,.09,.699],.032)
    k.box(grease,[s*.475,.019,-.79],[.406,.033,.68],.014)
    k.box(casting,[s*.485,-.014,-.431],[.406,.18,.084],.016,[-.291,0,0])
    k.box(soot,[s*.535,-.133,-.403],[.306,.22,.025],.006,[-.07,0,0])
    k.box(hero,[s*.538,-.34,.005],[.176,.352,.737],.028)
    k.box(iron,[s*.628,-.316,.012],[.009,.193,.631],.004)
    k.box(ink,[s*.634,-.325,.012],[.009,.16,.61],.004)
    k.box(hero,[s*.612,-.427,.012],[.178,.054,.678],.012)
    k.box(iron,[s*.617,-.397,.012],[.164,.012,.654],.003)
    for(let i=-6;i<=6;i++)k.box(edge,[s*.652,-.385,.047*i],[.09,.009,.014],.002)
    k.box(casting,[s*.511,-.119,-.237],[.29,.043,.376],.012)
    for(let i=0;i<8;i++)k.box(iron,[s*.54,-.093,-.378+i*.041],[.199,.01,.012],.003)
    k.box(hero,[s*.532,-.072,.753],[.221,.079,.799],.022)
    k.box(charcoal,[s*.547,-.111,.765],[.211,.022,.79],.009)
    k.box(chip,[s*.649,-.081,.791],[.013,.015,.335],.003)
    for(const z of [-.297,.312])k.pole(steel(0x807970),[s*.623,-.45,z],[s*.634,-.45,z],.019,.019,6)
  }
}

function engine(k:Works){
  // The cast counterweight wraps around the radiator and rounds into the rear arches.
  k.shell(hero,[[.558,.583,-.108,.215],[.672,.616,-.135,.321],[.932,.621,-.139,.34],
    [1.124,.581,-.135,.316],[1.242,.527,-.131,.27],[1.304,.429,-.119,.228]],.038)
  k.shell(casting,[[1.105,.453,-.454,-.126],[1.163,.517,-.419,-.091],[1.277,.503,-.378,-.099],[1.31,.398,-.326,-.132]],.039)
  k.box(soot,[0,.072,1.301],[.754,.272,.019],.008)
  k.box(iron,[0,.075,1.312],[.727,.247,.012],.005)
  for(let i=-3;i<=3;i++){
    k.box(ink,[0,.078+i*.033,1.32],[.696,.023,.009],.004)
    k.box(steel(0x625e51),[0,.082+i*.033,1.324],[.69,.004,.004])
  }
  for(const s of sides){
    k.box(iron,[s*.231,.077,1.328],[.019,.231,.01],.005)
    k.box(iron,[s*.437,-.173,1.295],[.107,.127,.067],.018)
    k.box(red,[s*.438,-.15,1.331],[.091,.056,.011],.004)
    k.box(reflector,[s*.438,-.199,1.331],[.091,.034,.011],.004)
    k.box(grease,[s*.453,.1,1.269],[.101,.146,.069],.02,[0,s*.22,0])
    k.box(amber,[s*.459,.129,1.305],[.083,.062,.015],.007,[0,s*.22,0])
    k.box(red,[s*.459,.068,1.305],[.083,.048,.015],.006,[0,s*.22,0])
    for(const y of [.172,-.03])bolt(k,s*.352,y,1.319,1,.009)
    k.box(charcoal,[s*.604,.07,.456],[.018,.256,.256],.008)
    for(let i=-3;i<=3;i++){
      k.box(soot,[s*.615,.069+i*.029,.452],[.009,.024,.213],.004)
      k.box(edge,[s*.62,.074+i*.029,.452],[.012,.011,.197],.003,[0,0,s*.18])
    }
    k.decal('unit',[s*.603,.044,.123],.239,.239,side(s))
    k.decal('works',[s*.623,.09,.797],.29,.141,side(s))
    k.decal('scratch',[s*.6233,-.034,.851],.3,.127,side(s))
    k.decal('scratch',[s*.692,.077,-.752],.414,.082,side(s))
    k.decal('scratch',[s*.702,-.412,.011],.522,.046,side(s))
    k.box(steel(0x935232),[s*.599,.181,.22],[.008,.013,.081],.002)
    k.box(iron,[s*.589,.024,-.183],[.029,.064,.046],.005)
    k.pole(zinc,[s*.584,.017,-.186],[s*.611,.017,-.186],.013,.013,6)
  }
  k.box(iron,[0,-.214,1.312],[.615,.196,.034],.014)
  k.decal('swing',[0,-.216,1.33],.424,.17,zero)
  for(const s of sides)bolt(k,s*.262,-.213,1.329,1)
  k.box(ink,[0,.338,.894],[.547,.022,.313],.008)
  k.box(iron,[0,.35,.894],[.514,.011,.297],.005)
  for(let j=-5;j<=5;j++)k.box(soot,[0,.357,.897+j*.023],[.441,.007,.012],.003)
  k.pole(dark,[-.415,.306,.936],[-.415,.344,.936],.086,.081,24)
  k.pole(ink,[-.415,.338,.936],[-.415,.367,.936],.069,.069,16)
  k.box(iron,[-.415,.371,.936],[.096,.015,.024],.004)
  k.decal('fuel',[-.414,.342,.806],.213,.093,top)
  k.box(ink,[.391,.347,.797],[.226,.016,.287],.005)
  k.decal('load',[.391,.356,.797],.153,.234,top)
  // Tailpipe, heat shield and row of punched louvers.
  k.path(grease,[[.448,-.139,.921],[.489,-.024,1.013],[.507,.201,.986],[.49,.407,.852],[.483,.638,.787]],.042)
  k.pole(iron,[.48,.462,.786],[.48,1.233,.786],.071,.069,24)
  for(let i=0;i<12;i++){
    k.box(soot,[.48,.535+i*.055,.853],[.061,.027,.009],.003)
    k.box(edge,[.48,.546+i*.055,.861],[.064,.008,.008],.002)
  }
  for(const y of [.48,1.109]){
    k.pole(zinc,[.48,y,.786],[.48,y+.023,.786],.076,.076,20)
    k.box(iron,[.485,y,.72],[.051,.021,.134],.005)
  }
  k.path(grease,[[.48,1.22,.786],[.48,1.451,.786],[.48,1.571,.804],[.48,1.618,.949]],.043)
  k.pole(iron,[.48,1.592,.874],[.48,1.638,.976],.048,.047,16)
  k.pole(soot,[.48,1.627,.957],[.48,1.64,.98],.039,.039,18)
}

function canopy(k:Works){
  for(const s of sides){
    beam(k,casting,[s*.518,-.068,-.74],[s*.518,1.49,-.632],.072,.078,.008)
    beam(k,casting,[s*.529,.168,.573],[s*.529,1.49,.638],.079,.089,.009)
    k.box(iron,[s*.531,.251,.58],[.122,.192,.118],.011)
    k.box(iron,[s*.523,.041,-.732],[.112,.21,.128],.012)
    for(const y of [.172,.297])bolt(k,s*.53,y,.635,1)
    k.path(iron,[[s*.522,.205,-.71],[s*.573,.275,-.62],[s*.571,.745,-.591],[s*.525,.813,-.678]],.018,16)
    k.path(iron,[[s*.531,.378,.588],[s*.595,.461,.503],[s*.594,.915,.484],[s*.532,.99,.607]],.017,16)
    k.box(charcoal,[s*.549,1.458,0],[.099,.088,1.483],.013)
    k.box(hero,[s*.543,1.514,0],[.127,.059,1.504],.012)
    k.box(grease,[s*.57,1.542,-.006],[.014,.009,1.471],.002)
    k.decal('scratch',[s*.608,1.52,-.126],.828,.065,side(s))
    for(const z of [-.653,.671])k.pole(zinc,[s*.546,1.541,z],[s*.546,1.557,z],.016,.016,6)
    k.pole(iron,[s*.516,1.34,-.67],[s*.545,1.348,-.75],.026)
    k.box(ink,[s*.527,1.35,-.778],[.21,.154,.102],.022)
    k.box(rod,[s*.527,1.35,-.832],[.181,.119,.018],.009)
    k.decal('lamp',[s*.527,1.35,-.843],.164,.102)
    for(const a of [-.061,-.03,0,.03,.061])k.box(iron,[s*.527+a,1.35,-.85],[.005,.112,.006],.002)
    k.box(iron,[s*.596,1.207,-.635],[.181,.024,.043],.005)
    k.frame([s*.687,1.238,-.644],[0,-s*.271,0],()=>{
      k.box(ink,zero,[.127,.204,.043],.02)
      k.box(steel(0x99a9a7),[0,0,.023],[.112,.183,.007],.003)
    })
  }
  for(const z of [-.67,.67])k.box(casting,[0,1.456,z],[1.102,.088,.107],.012)
  for(let i=-4;i<=4;i++)k.box(iron,[i*.107,1.474,0],[.04,.061,1.312],.009)
  k.box(hero,[0,1.518,.169],[1.034,.037,1.102],.012)
  for(let i=-2;i<=2;i++)k.box(hero,[i*.181,1.542,.155],[.073,.021,.939],.008)
  k.box(casting,[0,1.273,.664],[.982,.145,.041],.009)
  k.decal('plate',[0,1.274,.687],.291,.133,zero)
  k.box(casting,[0,1.306,-.653],[.273,.085,.042],.007)
  k.decal('plate',[0,1.304,-.675],.211,.074)
  k.pole(ink,[-.372,1.543,.486],[-.372,1.597,.486],.091,.082,20)
  k.pole(amber,[-.372,1.597,.486],[-.372,1.732,.486],.076,.064,24)
  k.pole(grease,[-.372,1.732,.486],[-.372,1.748,.486],.066,.061,24)
  for(let j=0;j<4;j++)k.ring(reflector,[-.372,1.618+j*.022,.486],.074-j*.0018,.003,top,22)
}

function lamps(root:T.Group){
  const lights=new Works(),reverse=new Works(),beacon=new Works()
  for(const s of sides){
    lights.box(warm,[s*.527,1.35,-.845],[.164,.102,.002])
    lights.box(stop,[s*.459,.068,1.314],[.077,.041,.002],0,[0,s*.22,0])
    reverse.box(warm,[s*.438,-.199,1.338],[.087,.031,.004])
  }
  beacon.pole(warning,[0,0,0],[0,.128,0],.078,.068,22)
  beacon.box(warm,[0,.066,.071],[.041,.079,.012],.004)
  const lamp=beacon.part('beacon')
  lamp.position.set(-.372,1.6,.486)
  const high=lights.part('workLamps'),back=reverse.part('reversing')
  high.visible=back.visible=lamp.visible=false
  root.add(high,back,lamp)
}

function mast(k:Works,root:T.Group){
  const inner=new Works(),pistons=new Works(),chains=new Works()
  k.box(iron,[0,-.365,-1.168],[1.075,.193,.18],.019)
  k.box(casting,[0,1.336,-1.158],[1.092,.106,.151],.013)
  k.box(iron,[0,-.047,-1.13],[1.065,.124,.104],.009)
  for(const s of sides){
    // Outer channels, machined guide faces and pinned tilt cylinders.
    const x=s*.502
    k.box(charcoal,[x,.408,-1.16],[.09,2.038,.155],.007)
    for(const z of [-1.235,-1.085])k.box(iron,[x,.407,z],[.134,2.042,.024],.005)
    k.box(edge,[s*.445,.407,-1.225],[.016,2.021,.059],.004)
    k.box(rod,[s*.446,.387,-1.257],[.028,1.921,.009],.002)
    k.box(ink,[x,1.424,-1.16],[.132,.032,.18],.006)
    k.decal('danger',[x,.778,-1.249],.097,.155)
    k.box(iron,[x,.622,-1.071],[.108,.198,.006],.003)
    for(const y of [.544,.704])bolt(k,x,y,-1.066,1,.009)
    k.decal('stripe',[s*.549,1.151,-1.163],.286,.11,[0,s*half,half])
    for(const y of [-.423,-.313,.291,1.289,1.364])bolt(k,x,y,-1.245,-1)
    k.pole(casting,[s*.375,-.331,-1.161],[s*.592,-.331,-1.161],.116,.104,18)
    k.pole(zinc,[s*.592,-.331,-1.161],[s*.614,-.331,-1.161],.066,.066,15)
    k.pole(grease,[s*.614,-.331,-1.161],[s*.626,-.331,-1.161],.033,.033,6)
    k.pole(iron,[s*.428,.012,-.519],[s*.428,.231,-.905],.055,.052,16)
    k.pole(rod,[s*.428,.23,-.903],[s*.428,.351,-1.122],.032,.032,16)
    k.pole(edge,[s*.41,.35,-1.127],[s*.485,.35,-1.127],.047,.047,12)
    k.path(soot,[[s*.358,.027,-.528],[s*.336,.161,-.78],[s*.407,.13,-.85],[s*.39,.079,-1.042],[s*.325,.11,-1.138]],.016)
    k.pole(casting,[s*.335,-.336,-1.149],[s*.335,.622,-1.149],.064,.063,20)
    for(const y of [-.298,.062,.559,.605]){
      k.pole(edge,[s*.335,y,-1.149],[s*.335,y+.023,-1.149],.071,.071,20)
    }
    k.pole(iron,[s*.28,.23,-1.149],[s*.33,.23,-1.149],.024,.024,8)
    k.path(soot,[[s*.283,.233,-1.149],[s*.254,.151,-1.109],[s*.278,-.107,-1.077],[s*.255,-.264,-1.108]],.014)
    k.box(edge,[s*.34,.643,-1.147],[.171,.051,.157],.009)
    pistons.pole(rod,[s*.335,0,-1.149],[s*.335,1,-1.149],.036,.036,17)
    inner.box(iron,[s*.411,.43,-1.294],[.072,1.876,.088],.005)
    for(const z of [-1.343,-1.245])inner.box(edge,[s*.41,.43,z],[.103,1.876,.016],.003)
    inner.box(rod,[s*.411,.409,-1.352],[.037,1.773,.007],.001)
    inner.box(grease,[s*.339,1.279,-1.209],[.092,.131,.205],.008)
    inner.pole(iron,[s*.24,1.28,-1.29],[s*.406,1.28,-1.29],.084,.084,16)
    inner.pole(zinc,[s*.24,1.28,-1.29],[s*.228,1.28,-1.29],.035,.035,10)
    inner.ring(soot,[s*.283,1.28,-1.29],.084,.015,side(s),24)
    for(let i=0;i<11;i++){
      const a=i/11*tau
      inner.box(grease,[s*.283,1.28+.097*Math.cos(a),-1.29+.097*Math.sin(a)],[.032,.012,.022],.002,[a,0,0])
    }
    // Continuous lift chain underneath the individual steel link plates.
    chains.box(grease,[s*.283,-.5,-1.386],[.027,1,.022])
    for(let i=0;i<29;i++){
      const y=-(i+.55)/29
      chains.box(edge,[s*.283,y,-1.399],[.031,.021,.005],.002)
      chains.box(soot,[s*.283,y,-1.403],[.009,.013,.002])
    }
  }
  inner.box(casting,[0,1.34,-1.294],[.85,.082,.107],.007)
  inner.box(iron,[0,-.468,-1.294],[.853,.071,.091],.008)
  const stage=inner.part('stage')
  const ram=pistons.part('ram')
  ram.position.y=.637
  ram.scale.y=.665
  const chain=chains.part('chains')
  chain.position.y=1.28
  chain.scale.y=1.423
  root.add(stage,ram,chain)
}

function deck(){
  const k=new Works(),slide=new Works()
  const profile=new T.Shape(tineProfile.map(([y,z])=>new T.Vector2(-z,y)))
  const blade=new T.ExtrudeGeometry(profile,{depth:tineWidth-.007,bevelSegments:1,bevelSize:.003,bevelThickness:.003,steps:1})
  blade.translate(0,0,-(tineWidth-.007)*.5)
  blade.rotateY(half)
  const roll=rand(1707)
  for(const s of sides){
    const x=s*tineTrack
    k.add(steel(0x736e63),blade,[x,0,0])
    k.box(iron,[x,.337,.009],[tineWidth,.688,.073],.013)
    k.box(edge,[x,.682,.039],[.166,.052,.135],.007)
    k.box(dark,[x,.665,.103],[.163,.086,.051],.009)
    k.box(rod,[x,.71,.043],[.024,.044,.024],.004)
    k.quad(steel(0xaba9a0),[x-.068,.0196,-1.174],[x+.068,.0196,-1.174],
      [x+.068,-.0286,-1.343],[x-.068,-.0286,-1.343])
    for(let j=0;j<21;j++){
      const y=.0374,a=x+(roll()-.5)*.117,z=-.14-roll()*.689
      k.box(j%3===0?rod:chip,[a,y,z],[.001+roll()*.004,.00065,roll()*.185+.047],0,[0,roll()*.067-.033,0])
    }
    k.box(iron,[s*.557,.625,.019],[.052,.842,.06],.006)
    k.box(hero,[s*.556,.876,-.013],[.048,.257,.008],.002)
    k.box(ink,[s*.556,.854,-.019],[.047,.019,.004],.001,[0,0,.273])
    k.box(ink,[s*.556,.905,-.019],[.047,.019,.004],.001,[0,0,.273])
    k.box(hero,[s*.497,.262,-.013],[.137,.109,.013],.002)
    bolt(k,s*.492,.257,-.018,-1)
    slide.box(iron,[s*.415,.374,.119],[.089,.498,.063],.01)
    for(const y of [.174,.579]){
      slide.pole(edge,[s*.362,y,.116],[s*.468,y,.116],.061,.061,14)
      slide.pole(iron,[s*.468,y,.116],[s*.482,y,.116],.038,.038,12)
    }
    slide.box(zinc,[s*.285,.593,.079],[.055,.113,.047],.006)
    slide.pole(iron,[s*.222,.139,.043],[s*.483,.139,.043],.039,.039,12)
  }
  for(const y of [.202,.631,1.025]){
    k.box(casting,[0,y,.024],[1.166,y===1.025?.047:.107,.069],.008)
    k.box(iron,[0,y+.021,-.011],[1.118,.009,.006],.002)
  }
  for(let i=-5;i<=5;i++){
    k.box(iron,[i*.087,.837,.025],[.019,.351,.042],.004)
    if(i%2!==0)k.box(iron,[i*.087,.41,.026],[.026,.374,.06],.004)
  }
  k.box(hero,[0,.615,-.019],[.331,.144,.017],.005)
  k.decal('works',[0,.615,-.029],.274,.127)
  slide.box(iron,[0,.374,.117],[.888,.117,.072],.008)
  const group=slide.part('traveller')
  group.position.set(...forkHeel)
  group.add(k.part('tilt'))
  return group
}

let fleet:T.Group|undefined
function build(){
  const k=new Works(),root=new T.Group()
  root.name='forklift'
  undercarriage(k)
  engine(k)
  canopy(k)
  cabin(k,root)
  mast(k,root)
  root.add(k.part('frame'),deck())
  lamps(root)
  for(const isFront of [true,false]){
    const tire=wheel(isFront)
    for(const s of sides){
      const hub=tire.clone()
      hub.name=(isFront?'F':'R')+(s<0?'L':'R')
      hub.position.set(s*(isFront?.566:.521),isFront?-.369:-.451,isFront?-.825:.825)
      if(s<0)hub.children[0].rotation.y=pi
      root.add(hub)
    }
  }
  return root
}

export function forklift(tint=yellow):T.Group {
  fleet??=build()
  const root=fleet.clone()
  if(tint!==yellow)root.traverse(o=>{
    if(o instanceof T.Mesh&&o.material===enamel())o.material=enamel(tint)
  })
  return root
}

const rigNodes=new WeakMap<T.Group,Record<string,T.Object3D>>()
export function poseForklift(root:T.Group,height:number,angle:number,steer=0,pump=0,active=false,reverse=false,time=0){
  const rise=stageRise(height)
  let nodes=rigNodes.get(root)
  if(!nodes){
    const indexed:Record<string,T.Object3D>={}
    root.traverse(child=>{if(child.name)indexed[child.name]=child})
    rigNodes.set(root,indexed)
    nodes=indexed
  }
  nodes.stage.position.y=rise
  nodes.ram.scale.y=.665+rise
  nodes.chains.position.y=1.28+rise
  nodes.chains.scale.y=1.423+rise-height
  nodes.traveller.position.y=forkHeel[1]+height
  nodes.tilt.rotation.x=angle
  nodes.steering.rotation.z=steer*3.15
  nodes.hydraulic.rotation.x=-.105+pump*.16
  nodes.pitch.rotation.x=-.105+angle*.255
  nodes.shift.rotation.x=reverse?.29:-.105
  nodes.workLamps.visible=active
  nodes.reversing.visible=active&&reverse
  const beacon=nodes.beacon
  beacon.visible=active
  beacon.rotation.y=time*6.53
}
