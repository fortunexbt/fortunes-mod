import * as T from 'three'
import { type P, front, tau } from '../kit'
import { type Skin, paint, rand, rubber, steel } from '../surfaces'
import { Coach, finish } from '../wagonFinish'

export const zero:P=[0,0,0]
export const pitch=rubber(0x242320)
export const brown=rubber(0x583625)
export const iron=steel(0x514f48)
export const chrome=steel(0xd0cec2)
export const cream=paint(0xe4ddbb)
export const oxide=paint(0x973b23)
export const print:Skin=['print',0xffffff]
const size=1536
const regions={
  coat:[4,4,504,504],grain:[516,4,504,504],numbers:[1028,4,504,504],
  brine:[4,516,504,752],map:[516,516,1016,504],
  award:[516,1028,504,120],label:[516,1156,504,120],
  keys:[1028,1028,248,248],record:[1284,1028,248,248],
  paper:[4,1284,504,248],dial:[516,1284,248,248],fan:[772,1284,248,248],
  horse:[1028,1284,248,248],tape:[1284,1284,248,248],
} as const
type Notice=keyof typeof regions
function region(key:Notice){
  const [x,y,w,h]=regions[key]
  return [(x+1)/size,1-(y+h-1)/size,(w-2)/size,(h-2)/size]
}
const linen='#f6edd1',tar='#191916',red='#b22e24',gold='#e3ab4a',teal='#1f665f'
function chart(c:CanvasRenderingContext2D){
  const earth=[
    [[8,80],[81,60],[157,41],[204,55],[248,39],[300,50],[276,83],[237,99],[233,139],[207,149],[214,183],[255,175],[277,160],[314,161],[287,187],[266,210],[286,232],[249,218],[218,183],[180,175],[155,132],[132,115],[102,111],[47,128],[63,93],[17,105]],
    [[267,222],[298,218],[330,237],[343,252],[399,263],[382,298],[355,316],[345,350],[319,362],[303,412],[312,430],[289,421],[284,374],[277,324],[241,281],[254,250]],
    [[309,19],[410,11],[419,48],[378,92],[350,99],[339,67]],
    [[458,158],[466,142],[506,135],[491,119],[526,95],[533,67],[571,54],[603,64],[611,45],[715,23],[767,44],[820,42],[856,63],[916,54],[984,74],[939,103],[903,107],[858,136],[869,160],[822,186],[796,186],[801,214],[779,241],[760,208],[768,239],[741,212],[717,201],[691,240],[672,203],[655,176],[631,180],[617,210],[581,175],[539,173],[518,152],[509,171],[487,152],[472,167]],
    [[463,178],[506,168],[555,183],[581,190],[605,231],[641,225],[610,262],[595,290],[596,320],[566,361],[542,347],[535,298],[511,263],[475,260],[446,238],[445,211]],
    [[624,294],[637,305],[626,339],[613,335]],[[779,234],[812,235],[832,263],[884,276],[868,294],[808,271]],
    [[831,310],[871,286],[887,311],[913,288],[936,338],[911,382],[888,355],[857,355],[825,368],[807,328]],
    [[963,366],[987,351],[980,376],[952,395]],[[887,141],[902,123],[890,164],[877,173]],[[465,92],[474,113],[486,121],[464,128],[451,121]],
    [[0,473],[116,468],[163,482],[267,462],[386,463],[426,451],[572,467],[728,455],[817,471],[920,460],[1016,448],[1016,504],[0,504]],
  ]
  c.fillStyle='#87b5b7'
  c.fillRect(0,0,1016,504)
  const random=rand(87562)
  for(const land of earth){
    c.fillStyle='#d3b77f'
    c.strokeStyle='#7d6948'
    c.lineWidth=1.5
    c.beginPath()
    for(const [j,[x,y]] of land.entries()){
      const [x0,y0]=land[(j+land.length-1)%land.length]
      const n=Math.max(2,Math.floor(Math.hypot(x-x0,y-y0)/3))
      for(let i=0;i<n;i++)c.lineTo(x0+(x-x0)*i/n+random()*5,y0+(y-y0)*i/n+random()*4)
    }
    c.closePath()
    c.fill()
    c.stroke()
    c.save()
    c.clip()
    for(let i=0;i<200;i++){
      const x=random()*1016,y=random()*504
      c.fillStyle=['#b5b982','#e4c997','#bf9a76','#c9a989'][i%4]
      c.beginPath()
      c.moveTo(x,y)
      for(let j=0;j<7;j++)c.lineTo(x+Math.sin(j)*random()*38,y+Math.cos(j)*random()*34)
      c.closePath()
      c.fill()
    }
    c.restore()
  }
  c.globalAlpha=.35
  c.fillStyle='#425f60'
  for(let i=0;i<24;i++)c.fillRect(1016*i/24,0,.95,504)
  for(let i=0;i<12;i++)c.fillRect(0,504*i/12,1016,.87)
  c.fillStyle='#912d19'
  c.fillRect(0,251,1016,2)
  c.globalAlpha=1
  c.fillStyle='#344744'
  c.font='bold 14px Georgia'
  c.textAlign='center'
  for(const [word,x,y] of [['NORTH AMERICA',180,113],['SOUTH',308,261],['AMERICA',307,278],['EUROPE',530,111],
    ['AFRICA',533,232],['ASIA',723,109],['AUSTRALIA',875,334],['INDIAN OCEAN',706,340],['ATLANTIC',397,214],['PACIFIC',121,291]] as const)c.fillText(word,x,y)
}

let atlas:T.CanvasTexture|null=null
function sheet(){
  if(atlas||typeof document==='undefined')return atlas
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  if(!c)return null
  const random=rand(137)
  const box=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const disc=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  const text=(message:string,x:number,y:number,h:number,w:number,color=tar,font='Arial',style='900')=>{
    c.font=`${style} ${h}px ${font}`
    c.fillStyle=color
    c.textAlign='center'
    c.fillText(message,x,y,w)
  }
  for(const id of Object.keys(regions) as Notice[]){
    const [x,y,w,h]=regions[id]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    switch(id){
      case 'coat':case 'grain':
        box(0,0,w,h,'#fffdf9')
        for(let i=0;i<3700;i++){
          c.globalAlpha=random()*.053
          disc(random()*w,random()*h,random()**4*15+1,'#563d28')
        }
        for(let i=0;i<73;i++){
          c.globalAlpha=random()*.44
          const x=random()*w,y=random()*h
          box(x,y,random()**4*44+1,.6+random(),i%2?'#694827':'#8d8271')
        }
        break
      case 'map':chart(c);break
      case 'numbers':
        for(let i=0;i<16;i++){
          const x=i%4*126+63,y=Math.floor(i/4)*126+63
          disc(x,y,61,linen)
          text(String(i+1),x,y+34,99,97)
        }
        break
      case 'brine':{
        const grad=c.createLinearGradient(0,0,188,h)
        grad.addColorStop(0,'#2c9789')
        grad.addColorStop(.51,'#125960')
        grad.addColorStop(1,'#163a46')
        c.fillStyle=grad
        c.fillRect(0,0,w,h)
        for(let i=0;i<140;i++){
          const x=random()*w,y=random()*h,r=random()**5*17+2
          c.globalAlpha=random()*.57
          disc(x,y,r,'#c7e5cd')
          disc(x-1,y+1,r*.76,'#256d68')
        }
        c.globalAlpha=1
        disc(343,213,146,'#d58b39')
        disc(343,213,134,'#f8deb4')
        disc(343,213,119,'#f2a72b')
        for(let i=0;i<8;i++){
          c.save()
          c.translate(343,213)
          c.rotate(i*tau/8)
          box(0,-3,122,6,linen)
          c.restore()
        }
        text('MUNICIPAL BOTTLING',218,58,33,378,linen,'Georgia')
        c.save()
        c.translate(252,348)
        c.rotate(-.172)
        box(-297,-95,594,190,linen)
        box(-297,-85,594,170,red)
        text('BRINE',0,62,171,462,'#77291b','Arial','italic 900')
        text('BRINE',-5,53,171,462,linen,'Arial','italic 900')
        c.restore()
        text('SALTED',246,558,77,406,linen)
        text('LEMON SODA',246,626,65,412,linen)
        text('The taste of the bay',252,701,43,425,'#bee2ce','Georgia','italic')
        break
      }
      case 'award':
        box(0,0,w,h,'#6f2d25')
        box(4,4,w-8,h-8,gold)
        box(9,9,w-18,h-18,'#772f25')
        text('EMPLOYEE',252,61,60,441,linen,'Georgia')
        text('OF THE MONTH',252,101,39,438,gold,'Georgia')
        break
      case 'label':
        box(0,0,w,h,tar)
        text('WATER  •  SUPPLY',252,74,63,461,linen)
        text('PROPERTY OF MUNICIPAL WORKS',252,103,23,454,'#9cc9ce')
        break
      case 'keys':
        for(const [i,key] of Array.from('1234567890QWERTYUIOPASDFGHJKLZXCVBNM').entries()){
          const x=i%6*41.3+20.5,y=Math.floor(i/6)*41.3+20.5
          disc(x,y,19,tar)
          text(key,x,y+9,23,22,linen)
        }
        break
      case 'record':
        disc(124,124,121,'#cc5632')
        text('CIVIC',124,77,40,161,linen,'Georgia')
        text('RECORDS',124,101,22,168,linen,'Georgia')
        text('SIDE A',59,132,17,60)
        text('33',183,132,17,57)
        text('PLEASE HOLD',124,170,24,181)
        text('Suite no. 2',124,192,17,147,linen)
        break
      case 'paper':
        box(0,0,w,h,linen)
        text('OFFICE OF RECORDS',252,42,29,364,tar,'monospace')
        text('FORM 17-B  /  FORM REQUEST',252,72,19,416,tar,'monospace')
        box(26,86,452,2,tar)
        for(let j=0;j<6;j++){
          box(28,110+j*21,446,1,tar)
          for(let i=0;i<23;i++)box(45+i*16,100+j*21,random()*12+2,4,'#73675d')
        }
        c.translate(390,148)
        c.rotate(-.214)
        box(-89,-23,178,46,red)
        text('RETURNED',0,12,32,158,linen)
        break
      case 'dial':
        box(0,0,w,h,tar)
        text('20¢',124,103,98,203,gold)
        text('C O I N S',124,151,35,206,linen)
        box(16,166,216,3,linen)
        text('NO CHANGE',124,209,35,213,linen)
        break
      case 'fan':
        disc(124,124,120,linen)
        disc(124,124,114,teal)
        text('BREEZE',124,134,58,201,linen,'Georgia','italic 900')
        text('III  /  08',124,171,21,130,linen)
        break
      case 'horse':
        disc(124,124,120,red)
        disc(124,124,109,gold)
        disc(124,124,101,'#8e2921')
        text('04',124,172,140,165,linen,'Georgia')
        break
      case 'tape':
        box(0,0,w,h,'#a84428')
        text('SEAL',124,101,81,197,linen)
        text('STRONG',124,159,47,215,gold)
        text('50 mm',124,207,31,165,linen)
        break
    }
    c.globalCompositeOperation='source-atop'
    for(let n=0;n<w*h/54;n++){
      c.globalAlpha=random()*.25
      box(random()*w,random()*h,.5+random()*2,1.3,random()>.5?'#5c4531':linen)
    }
    c.restore()
  }
  atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  return atlas
}

let material:T.MeshStandardMaterial|undefined
function finishCard(){
  if(material)return material
  const base=finish(0xffffff)
  material=base.clone()
  material.name='Recreation hall'
  material.map=sheet()
  material.onBeforeCompile=base.onBeforeCompile
  return material
}
const plane=new T.PlaneGeometry()

export class Bench extends Coach {
  decal(name:Notice,at:P,width:number,height:number,rot:P=front){
    this.add(print,plane,at,[width,height,1],rot,region(name))
  }
  glyph(name:'numbers'|'keys',index:number,at:P,width:number,rot:P,g:T.BufferGeometry=plane){
    const n=name==='numbers'?4:6
    const [x,y,w,h]=region(name)
    this.add(print,g,at,[width,width,1],rot,[x+(index%n)*w/n,y+(n-1-Math.floor(index/n))*h/n,w/n,h/n])
  }
  graphic(name:Notice,g:T.BufferGeometry,at:P,rot:P=zero){
    this.add(print,g,at,undefined,rot,region(name))
  }
  override part(name:string,pivot:P=zero){
    const group=super.part(name,pivot)
    const mesh=group.children[0] as T.Mesh
    mesh.material=finishCard()
    return group
  }
  beam(skin:Skin,a:P,b:P,w:number,d:number,r=.003){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
    const length=dir.length()
    const mid=new T.Vector3(...a).lerp(new T.Vector3(...b),.5)
    this.box(skin,mid.toArray(),[w,length,d],r,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
  }
}
