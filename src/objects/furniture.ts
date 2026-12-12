import * as T from 'three'
import { Kit, type P, pi, sides, tau, top } from './kit'
import { type Skin, alloy, brass, cloth, dark, graphite, hero, ink, ivory, paint, zinc } from './surfaces'

const legs:Skin = ['pine',0x724728]
const ebony = paint(0x231e21)

export function fridge() {
  const k = new Kit()
  k.box(hero,[0,.019,.082],[.966,1.958,.669],.079,undefined,3)
  for (const [y,h] of [[-.279,1.304],[.664,.548]]) {
    k.box(graphite,[0,y,-.248],[.921,h-.011,.077],.033)
    k.box(hero,[0,y,-.313],[.952,h,.135],.067,undefined,3)
  }
  for (const [y,h] of [[.132,.389],[.579,.213]]) {
    for (const s of sides) {
      k.box(zinc,[.334,y+s*h*.446,-.392],[.067,.053,.059],.019)
      k.box(alloy,[.334,y+s*h*.446,-.419],[.068,.037,.019],.008)
    }
    k.box(alloy,[.334,y,-.42],[.045,h,.027],.013)
    k.box(ink,[.334,y,-.435],[.017,h*.76,.003])
  }
  k.label('cold',[-.191,.758,-.382],.303,.116)
  k.box(ivory,[-.193,.077,-.384],[.207,.206,.006],.003,[0,0,.112])
  k.label('manifest',[-.193,.06,-.388],.181,.072,[0,pi,-.112])
  for (const [x,y,c] of [[-.171,.158,0xf55a17],[.06,-.153,0x126f80],[.122,-.082,0xf9b711]]) {
    k.pole(paint(c),[x,y,-.38],[x,y,-.4],.03,.026,14)
  }
  k.box(ink,[0,-.933,-.19],[.835,.099,.156],.025)
  for (let j=-12;j<=12;j++) k.box(zinc,[j*.031,-.941,-.268],[.012,.063,.01])
  k.box(graphite,[0,-.063,.415],[.691,1.481,.009])
  for (let j=-8;j<=8;j++) k.box(ink,[j*.036,-.072,.421],[.013,1.372,.015],.004)
  for (let j=0;j<20;j++) k.box(dark,[0,-.734+j*.07,.431],[.649,.009,.009])
  k.box(zinc,[-.203,-.816,.408],[.231,.137,.037],.016)
  k.label('battery',[-.203,-.816,.429],.196,.073,[0,0,0])
  for (const s of sides) {
    for (const t of sides) k.pole(ink,[s*.387,-.999,.288*t+.043],[s*.387,-.919,.288*t+.043],.038,.052,12)
    k.box(alloy,[-.454,.372+s*.577,-.234],[.048,.078,.072],.017)
  }
  return k.build(0xa6dad0)
}

/** A rounded rectangular cushion with slightly inflated faces and continuous corner normals. */
function cushion(k:Kit,skin:Skin,at:P,size:P,power:number,rotation:P=[0,0,0]) {
  const g = new T.BoxGeometry(2,2,2,10,8,8)
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), t=g.getAttribute('uv')
  const pow = (v:number)=>Math.sign(v)*Math.abs(v)**(power-1)
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const f = .5/(Math.abs(x)**power+Math.abs(y)**power+Math.abs(z)**power)**(1/power)
    p.setXYZ(i,f*x,f*y,f*z)
    n.setXYZ(i,pow(x),pow(y),pow(z))
    t.setXY(i,t.getX(i)*2,t.getY(i)*2)
  }
  k.add(skin,g,at,size,rotation)
}

function welt(k:Kit,skin:Skin,at:P,w:number,h:number,power:number) {
  const points:P[]=[]
  const corner=(t:number)=>Math.sign(t)*Math.abs(t)**(2/power)
  for (let i=0;i<=36;i++) {
    const u=i*tau/36
    points.push([at[0]+w*.5*corner(Math.cos(u)),at[1]+h*.5*corner(Math.sin(u)),at[2]])
  }
  k.path(skin,points,.006,52,5)
}

export function sofa() {
  const k = new Kit()
  const fabric = cloth(null), edge=cloth(0x28434d)
  const pillow = cloth(0xf5b63d)
  k.box(edge,[0,-.348,.003],[2.329,.146,.871],.057,undefined,2)
  k.box(fabric,[0,-.226,.008],[2.421,.246,.893],.089,undefined,2)
  k.box(fabric,[0,.173,.331],[2.355,.68,.283],.116,undefined,3)
  for (const s of sides) {
    for (const t of sides) k.pole(legs,[s*1.058,-.525,t*.34],[s*1.018,-.346,t*.299],.041,.055,12)
    k.frame([s*.476,.246,.222],[-.115,0,0],()=>{
      cushion(k,fabric,[0,0,0],[.972,.554,.277],5)
      welt(k,edge,[0,0,-.116],.873,.502,5)
      for (const t of sides) k.orb(edge,[t*.171,.021,-.131],[.023,.022,.012],undefined,12)
    })
    k.frame([s*.474,-.051,-.103],[.021,0,0],()=>{
      cushion(k,fabric,[0,0,0],[.946,.223,.741],5.7)
      k.frame([0,.087,0],top,()=>welt(k,edge,[0,0,0],.913,.709,5.7))
    })
    cushion(k,fabric,[s*1.084,-.014,-.012],[.281,.535,.891],6)
    k.frame([s*1.084,.182,-.006],top,()=>welt(k,edge,[0,0,0],.275,.87,6))
    k.box(brass,[s*1.053,-.493,-.336],[.084,.024,.081],.01)
  }
  k.frame([-.717,.228,-.017],[-.217,.462,-.203],()=>{
    cushion(k,pillow,[0,0,0],[.373,.395,.186],2.96)
    welt(k,cloth(0xffde79),[0,0,0],.37,.392,2.96)
    k.orb(cloth(0xcb811b),[0,0,-.091],[.022,.022,.009],undefined,12)
  })
  k.label('unit',[.783,-.277,-.441],.121,.046)
  return k.build(0x267d83)
}

export function piano() {
  const k = new Kit()
  const mahogany:Skin = ['pine',0x773b25]
  const felt = cloth(0x922523)
  k.box(hero,[0,.015,.176],[1.76,1.299,.448],.027)
  k.box(hero,[0,.659,.126],[1.798,.062,.536],.021)
  k.box(brass,[0,.623,-.099],[1.723,.013,.024])
  k.box(mahogany,[0,.361,-.046],[1.547,.398,.033],.014)
  k.box(hero,[0,.358,-.063],[1.468,.338,.039],.017)
  k.label('piano',[0,.296,-.084],.39,.141)
  k.box(hero,[0,.175,-.123],[1.587,.063,.154],.015)
  k.box(brass,[0,.189,-.206],[1.424,.011,.015],.004)
  k.box(hero,[0,.011,-.18],[1.751,.083,.423],.023)
  k.box(felt,[0,.077,-.111],[1.535,.058,.043],.007)
  const step = 1.525/52
  for (let j=0;j<52;j++) {
    const x=(j-25.5)*step
    k.box(ivory,[x,.077,-.249],[step-.0016,.046,.263],.0035)
    if (j<51 && j%7!==1 && j%7!==4) k.box(ebony,[x+step*.5,.118,-.193],[.017,.041,.161],.004)
  }
  for (const s of sides) {
    k.box(hero,[s*.832,.081,-.218],[.132,.085,.348],.019)
    k.box(hero,[s*.819,-.629,-.013],[.111,.089,.709],.019)
    k.box(brass,[s*.819,-.58,-.297],[.082,.041,.079],.009)
    k.lathe(hero,[s*.819,0,-.297],[[.037,-.564],[.049,-.533],[.038,-.5],[.029,-.372],[.044,-.177],[.057,-.151],[.04,-.125],[.054,-.082],[.058,-.024]],undefined,14)
    k.ring(brass,[s*.819,-.122,-.297],.044,.008,top,14)
    k.box(mahogany,[s*.367,-.302,-.055],[.676,.445,.024],.011)
    k.box(hero,[s*.367,-.302,-.071],[.621,.393,.019],.009)
    k.box(ink,[s*.814,-.677,-.304],[.096,.026,.097],.012)
    k.box(brass,[s*.602,.621,.293],[.246,.029,.214],.012)
  }
  k.box(ink,[0,-.559,-.083],[.403,.073,.079],.025)
  for (let j=-1;j<=1;j++) k.box(brass,[j*.103,-.568,-.177],[.061,.034,.211],.016,[-.094,0,0])
  k.box(mahogany,[0,.002,.398],[1.553,1.123,.013])
  for (let j=-3;j<=3;j++) k.box(mahogany,[j*.242,.008,.404],[.057,1.131,.024],.009)
  return k.build(0x35292b)
}
