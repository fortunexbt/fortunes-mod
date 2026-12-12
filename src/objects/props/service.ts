import * as T from 'three'
import { type P, half, pi, sides, tau, top } from '../kit'
import { alloy, brass, ink, light, paint, rubber, zinc } from '../surfaces'
import { Bench, chrome, cream, iron, pitch, zero } from './print'

const amber=paint(0xdb7618),teal=paint(0x316969),stop=paint(0xb22d17)
const rubberFoot=rubber(0x383531)

export function deskFan(tint=0x387473){
  const k=new Bench(),blade=new Bench()
  const color=paint(tint)
  k.box(pitch,[0,-.441,.022],[.388,.024,.378],.011)
  k.box(color,[0,-.395,.024],[.409,.094,.402],.043,zero,3)
  k.box(chrome,[0,-.42,.022],[.408,.011,.401],.005)
  k.box(iron,[0,-.344,-.091],[.249,.04,.109],.01,[.168,0,0])
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.056
    k.box(i===0?stop:cream,[x,-.315-i*.002,-.091],[.047,.031,.072],.008,[.23,0,0])
    for(let j=0;j<i;j++)k.box(ink,[x-.009+j*.007,-.297-i*.002,-.091],[.002,.002,.029])
  }
  k.lathe(color,[0,0,.066],[[0,-.356],[.091,-.356],[.092,-.325],[.062,-.292],[.044,-.241],
    [.043,-.064],[.052,-.059],[.053,-.023],[0,-.023]],undefined,20)
  k.pole(iron,[-.063,-.024,.065],[.063,-.024,.065],.036,.036)
  k.pole(color,[0,.109,.024],[0,.109,.184],.124,.107,28)
  k.pole(cream,[0,.109,.184],[0,.109,.214],.107,.079,22)
  k.pole(iron,[0,.109,.21],[0,.109,.223],.055,.052,18)
  k.pole(ink,[0,.209,.154],[0,.253,.154],.015,.019)
  for(let i=0;i<24;i++)k.frame([0,.109,0],[0,0,i*tau/24],()=>{
    k.box(pitch,[0,.11,.138],[.015,.006,.059],.003,[.086,0,0])
  })
  k.path(pitch,[[.064,-.419,.213],[.069,-.444,.229],[.127,-.449,.214],[.215,-.446,.088],[.202,-.448,.016]],.005,14,6)
  const center:P=[0,.109,-.076]
  k.frame(center,zero,()=>{
    k.ring(color,zero,.339,.007,zero,54)
    k.ring(iron,[0,0,-.019],.33,.005,zero,54)
    for(const [r,z] of [[.092,-.116],[.183,-.108],[.261,-.094],[.313,-.064],[.278,.062],[.187,.076]])
      k.ring(zinc,[0,0,z],r,.0035,zero,44)
    for(let i=0;i<28;i++)k.frame(zero,[0,0,i*tau/28],()=>{
      k.path(alloy,[[0,.054,-.117],[0,.233,-.101],[0,.315,-.064],[0,.34,-.009],[0,.323,.037],[0,.256,.068],[0,.108,.089]],.0024,10,5)
      if(i%7===0)k.box(cream,[0,.339,0],[.03,.013,.046],.003)
    })
    k.pole(color,[0,0,-.119],[0,0,-.1],.067,.073,26)
    k.ring(chrome,[0,0,-.12],.067,.004,zero,26)
    k.decal('fan',[0,0,-.121],.122,.122)
  })
  const swept=new T.Shape()
  swept.moveTo(-.031,.02)
  swept.bezierCurveTo(-.067,.111,-.164,.242,-.058,.285)
  swept.bezierCurveTo(.034,.32,.151,.22,.115,.185)
  swept.bezierCurveTo(.042,.12,.021,.075,.031,.014)
  swept.closePath()
  const g=new T.ExtrudeGeometry(swept,{depth:.006,bevelSegments:1,bevelSize:.003,bevelThickness:.002,curveSegments:9})
  for(let i=0;i<4;i++)blade.frame(zero,[0,0,i*half],()=>{
    blade.add(color,g,zero,undefined,[.08,.373,0])
    blade.pole(brass,[0,.062,-.021],[0,.062,-.029],.009,.008,8)
  })
  blade.pole(iron,[0,0,.061],[0,0,-.044],.056,.063,21)
  const root=k.part('deskFan')
  const rotor=blade.part('rotor')
  rotor.position.set(...center)
  root.add(rotor)
  return root
}

export function beacon(tint=0xe9811e){
  const k=new Bench(),bulb=new Bench(),beam=new Bench()
  const shell=paint(tint)
  k.lathe(pitch,zero,[[0,-.203],[.147,-.203],[.162,-.186],[.162,-.147],[.14,-.132],[.136,-.092],[0,-.092]],undefined,32)
  k.pole(iron,[0,-.159,0],[0,-.095,0],.148,.142,32)
  k.pole(shell,[0,-.094,0],[0,.169,0],.137,.115,34)
  k.pole(shell,[0,.165,0],[0,.199,0],.115,.091,34)
  k.ring(brass,[0,-.088,0],.137,.006,top,32)
  for(let i=0;i<9;i++){
    const y=-.072+i*.027
    k.ring(i%2?amber:shell,[0,y,0],.137-i*.0023,.0036,top,36)
  }
  for(let i=0;i<8;i++)k.frame(zero,[0,i*tau/8,0],()=>{
    k.pole(zinc,[0,-.173,.145],[0,-.14,.145],.011,.011,6)
    if(i%2===0)k.box(iron,[0,.029,.127],[.009,.272,.009],.002,[-.079,0,0])
  })
  k.pole(iron,[0,.199,0],[0,.204,0],.067,.067,21)
  bulb.pole(light(0xff8412),[0,-.088,0],[0,.169,0],.1373,.1155,36)
  beam.box(light(0xffed91),[0,.045,-.129],[.058,.211,.012],.005,[.084,0,0])
  beam.box(light(0xffad31),[0,.045,.128],[.043,.193,.012],.004,[-.084,0,0])
  const root=k.part('beacon'),glow=bulb.part('glow')
  glow.add(beam.part('rotor'))
  glow.visible=false
  root.add(glow)
  return root
}

export function vending(tint=0x356760){
  const k=new Bench(),flap=new Bench(),green=paint(tint)
  k.box(pitch,[0,-.907,.004],[.942,.091,.793],.015)
  k.box(green,[0,.018,.028],[1.052,1.833,.831],.044,zero,3)
  k.box(iron,[0,.015,-.376],[1.044,1.785,.073],.03)
  k.box(cream,[0,.034,-.399],[1.008,1.743,.048],.018)
  k.box(ink,[.124,.197,-.421],[.722,1.335,.024],.01)
  k.box(chrome,[.124,.197,-.432],[.7,1.312,.013],.005)
  k.decal('brine',[.124,.2,-.44],.679,1.278)
  k.box(iron,[-.35,.197,-.427],[.209,1.337,.026],.009)
  k.box(pitch,[-.35,.183,-.443],[.177,1.291,.009],.004)
  k.decal('dial',[-.35,.723,-.449],.145,.147)
  k.box(chrome,[-.35,.562,-.449],[.119,.089,.02],.007)
  k.box(ink,[-.35,.564,-.46],[.018,.059,.006])
  for(let i=0;i<6;i++){
    const y=.422-i*.123
    k.box(zinc,[-.35,y,-.45],[.141,.089,.023],.007)
    k.box(i%3===0?stop:i%3===1?cream:teal,[-.35,y,-.463],[.123,.067,.012],.005)
    k.box(i%3===1?teal:cream,[-.339,y,-.47],[.057,.011,.002])
    k.orb(i===4?light(0x97e863):ink,[-.391,y,-.469],[.007,.007,.004],undefined,8)
  }
  k.box(iron,[-.35,-.313,-.448],[.139,.165,.029],.006)
  k.box(pitch,[-.35,-.326,-.467],[.108,.091,.016],.005)
  k.box(zinc,[-.35,-.284,-.475],[.105,.025,.02],.004)
  k.box(green,[0,-.639,-.427],[.987,.335,.027],.012)
  k.box(iron,[0,-.574,-.445],[.552,.209,.032],.013)
  k.box(ink,[0,-.568,-.463],[.516,.179,.014],.006)
  k.box(zinc,[0,-.666,-.472],[.563,.019,.045],.004)
  flap.box(rubberFoot,[0,-.061,0],[.486,.126,.009],.003)
  flap.box(cream,[0,-.097,-.006],[.092,.007,.004])
  for(let i=-11;i<12;i++)k.box(pitch,[i*.038,-.756,-.442],[.018,.07,.009],.003)
  for(const s of sides){
    const x=s*.526
    k.box(cream,[x,.161,0],[.005,.074,.796])
    k.box(cream,[x,.045,0],[.005,.015,.791])
    k.decal('brine',[s*.529,.272,.01],.586,.887,[0,s*half,0])
    for(let j=0;j<9;j++){
      k.box(pitch,[x,-.742+j*.025,.127],[.006,.013,.406],.002)
      k.box(iron,[s*.529,-.736+j*.025,.127],[.008,.005,.408])
    }
    for(const y of [-.691,.772])k.pole(zinc,[s*.483,y,-.42],[s*.483,y,-.428],.012,.011,6)
  }
  k.box(pitch,[0,-.49,.445],[.871,.594,.009],.004)
  k.box(green,[0,-.49,.452],[.854,.58,.011],.004)
  for(const s of sides){
    for(let i=0;i<13;i++){
      const y=-.69+.033*i
      k.box(pitch,[s*.195,y,.458],[.325,.019,.005],.002)
      k.box(green,[s*.195,y+.004,.463],[.324,.014,.011],.002,[.4,0,0])
    }
    for(const y of [-.748,-.233])k.pole(zinc,[s*.396,y,.455],[s*.396,y,.464],.01,.009,6)
  }
  const root=k.part('vending'),door=flap.part('action')
  door.position.set(0,-.487,-.475)
  root.add(door)
  return root
}

export function soda(tint=0x31685c){
  const k=new Bench(),film=paint(tint)
  k.lathe(film,zero,[[0,-.071],[.035,-.071],[.042,-.059],[.042,.052],[.036,.068],[0,.069]],undefined,30)
  k.graphic('brine',new T.CylinderGeometry(.04225,.04225,.109,28,1,true,pi-1.04,2.08),[0,-.004,0])
  for(const s of sides){
    k.pole(chrome,[0,.066*s,0],[0,.071*s,0],.037,.035,26)
    k.ring(zinc,[0,.071*s,0],.035,.0018,top,28)
  }
  k.orb(ink,[0,.0711,-.013],[.012,.0006,.009],undefined,12)
  k.box(chrome,[0,.0726,.006],[.013,.0016,.026],.0006,[0,.08,0])
  k.pole(iron,[0,.0727,.013],[0,.0737,.013],.003,.003,8)
  return k.part('soda')
}

export function watercooler(tint=0xe0dac0){
  const k=new Bench(),body=paint(tint),tap=new Bench()
  k.box(pitch,[0,-.766,.019],[.42,.052,.435],.012)
  k.box(body,[0,-.245,.023],[.449,1.025,.445],.023,zero,3)
  k.box(iron,[0,-.195,-.201],[.382,.469,.015],.007)
  k.box(rubber(0x464d49),[0,-.219,-.209],[.357,.4,.011],.004)
  k.box(body,[0,-.427,-.209],[.403,.062,.105],.013)
  for(let j=-8;j<=8;j++)k.box(iron,[j*.02,-.395,-.231],[.009,.003,.054])
  for(const s of sides){
    k.box(cream,[s*.181,-.225,-.222],[.039,.42,.092],.012)
    k.pole(chrome,[s*.093,-.059,-.208],[s*.093,-.059,-.245],.024,.023,12)
    k.pole(s>0?stop:paint(0x1a5b84),[s*.093,-.041,-.242],[s*.093,-.138,-.242],.018,.014,14)
    k.box(s>0?stop:paint(0x225d91),[s*.093,-.13,-.253],[.052,.057,.013],.005,[.127,0,0])
    k.box(iron,[s*.222,-.489,.098],[.009,.261,.227],.004)
    for(let j=0;j<9;j++)k.box(pitch,[s*.227,-.591+.024*j,.098],[.004,.012,.2])
  }
  k.decal('label',[0,.141,-.201],.313,.073)
  k.box(body,[0,.257,.012],[.46,.079,.454],.018)
  k.pole(iron,[0,.287,.013],[0,.31,.013],.146,.146,32)
  const blue=paint(0x4187ac)
  k.lathe(blue,[0,0,.012],[
    [0,.297],[.082,.297],[.091,.337],[.172,.391],[.188,.427],[.188,.751],
    [.182,.774],[.158,.792],[.135,.79],[.13,.778],[0,.777]
  ],undefined,34)
  for(const y of [.44,.464,.673,.697,.737])k.ring(paint(0x367aa2),[0,y,.012],.19,.008,top,36)
  k.pole(paint(0x9ec8d4),[0,.502,.012],[0,.608,.012],.19,.19,32)
  k.graphic('label',new T.CylinderGeometry(.191,.191,.079,22,1,true,pi-.88,1.76),[0,.555,.012])
  tap.pole(light(0xa6cde2),zero,[0,-.245,0],.005,.009,8)
  const root=k.part('watercooler'),stream=tap.part('action')
  stream.position.set(-.093,-.135,-.242)
  stream.visible=false
  root.add(stream)
  return root
}
