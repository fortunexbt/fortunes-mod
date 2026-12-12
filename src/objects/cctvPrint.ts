import * as T from 'three'
import { type P, front, pi, tau, top } from './kit'
import { rand } from './surfaces'
import { Coach, finish } from './wagonFinish'

const size=1152
const transfers={
  scale:[772,4,376,376],optic:[4,388,376,376],agency:[388,388,760,140],
  service:[388,536,430,220],meter:[826,536,322,220],
  title:[4,772,600,108],brand:[612,772,536,108],
  sockets:[4,888,600,118],warning:[612,888,536,118],
  tally:[4,1014,298,134],controls:[310,1014,514,134],plate:[832,1014,316,134]
} as const
type Transfer=keyof typeof transfers
const cream='#f3e5bd',tar='#142527',red='#bb361b',amber='#f1a623',sage='#405644'
const plane=new T.PlaneGeometry()

export const detent=(channel:number)=>(channel-4.5)*tau/9

function region(key:Transfer){
  const [x,y,w,h]=transfers[key]
  return [(x+1)/size,1-(y+h-1)/size,(w-2)/size,(h-2)/size]
}

function tools(c:CanvasRenderingContext2D){
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const disc=(x:number,y:number,r:number,color:string|CanvasGradient)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  const text=(message:string,x:number,y:number,height:number,width:number,color=cream,family='Arial')=>{
    c.font=`900 ${height}px ${family}`
    c.textAlign='center'
    c.fillStyle=color
    c.fillText(message,x,y,width)
  }
  const line=(x:number,y:number,a:number,b:number,width:number,color:string)=>{
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(a,b)
    c.stroke()
  }
  return {rect,disc,text,line}
}

let atlas:T.CanvasTexture|null=null
function signs(){
  if(atlas||typeof document==='undefined')return atlas
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  if(!c)return null
  const {rect,disc,text,line}=tools(c)
  const random=rand(1984)
  // Coach addresses enamel and unpainted metal in the first two cells.
  const source=finish().map?.image as HTMLCanvasElement
  if(source)c.drawImage(source,0,0,1024,512,0,0,768,384)
  const seal=(x:number,y:number,r:number)=>{
    disc(x,y,r,red)
    disc(x,y,r*.79,cream)
    disc(x,y,r*.67,red)
    for(const s of [-1,1])line(x+r*.31,y,x+r*.86,y+s*r*.47,r*.17,cream)
    disc(x,y,r*.33,cream)
    disc(x,y,r*.2,tar)
  }
  for(const key of Object.keys(transfers) as Transfer[]){
    const [x,y,w,h]=transfers[key]
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    switch(key){
      case 'scale':
        disc(188,188,187,tar)
        disc(188,188,180,cream)
        disc(188,188,176,tar)
        disc(188,188,113,'#0e1818')
        for(let i=1;i<=8;i++){
          const a=detent(i),dx=Math.sin(a),dy=-Math.cos(a)
          line(188+111*dx,188+111*dy,188+124*dx,188+124*dy,5,amber)
          text(String(i),188+147*dx,201+147*dy,41,49,cream)
        }
        text('CANALE',188,341,21,98,amber)
        break
      case 'optic':{
        const coating=c.createRadialGradient(178,173,2,188,188,188)
        for(const [t,col] of [[0,'#000512'],[.27,'#111a31'],[.34,'#285477'],[.36,'#13325b'],[.47,'#215f61'],
          [.49,'#112432'],[.73,'#030d17'],[.82,'#1d4360'],[.91,'#356c70'],[.93,'#10252c'],[1,'#020707']] as const)coating.addColorStop(t,col)
        disc(188,188,188,coating)
        for(let i=0;i<8;i++){
          const a=i*tau/8
          line(188+Math.cos(a)*53,188+Math.sin(a)*53,188+Math.cos(a+.81)*89,188+Math.sin(a+.81)*89,3,'#254a51')
        }
        disc(188,188,51,'#02080d')
        disc(188,188,35,'#0e1831')
        disc(188,188,29,'#040a0f')
        c.fillStyle='rgba(152,228,240,.42)'
        c.beginPath()
        c.ellipse(131,89,90,25,-.53,0,tau)
        c.fill()
        disc(104,122,13,'#c7f7ff')
        disc(128,136,6,'#a8c6fe')
        disc(247,261,12,'#b16e41')
        disc(269,275,6,'#ffe6b1')
        break
      }
      case 'agency':
        rect(0,0,w,h,cream)
        rect(0,0,8,h,red)
        seal(83,70,55)
        text('CIRCUITO CIVICO',444,75,82,560,tar)
        rect(160,88,567,4,sage)
        text('SERVIZI TECNICI  /  UNITÀ MOBILE',444,123,30,553,sage,'monospace')
        break
      case 'service':
        rect(0,0,w,h,'#ccbc93')
        rect(7,7,w-14,h-14,tar)
        rect(11,11,w-22,h-22,cream)
        text('UFFICIO TECNICO',214,52,36,380,tar)
        line(24,66,406,66,3,tar)
        text('REVISIONE  •  06 / 1986',214,104,27,370,tar,'monospace')
        text('MATR. 008 – 1754',213,151,35,362,tar,'monospace')
        rect(24,166,382,32,sage)
        text('COLLAUDATO    /    PG 17',216,191,21,353,cream,'monospace')
        break
      case 'meter':
        rect(0,0,w,h,'#dfc894')
        rect(6,7,w-12,h-14,'#f3e6ba')
        for(let i=0;i<=30;i++){
          const a=-.72+1.44*i/30
          const at=(d:number)=>[161+Math.sin(a)*d,251-Math.cos(a)*d] as const
          const col=i>22?red:tar
          line(...at(198),...at(i%5===0?166:184),i%5===0?5:3,col)
          if(i%5===0)text(['20','10','5','3','1','0','3'][i/5],...at(211),21,31,col)
        }
        text('LIVELLO',161,135,20,115,tar)
        text('VU',161,174,31,75,tar)
        line(161,250,224,70,4,red)
        disc(161,215,17,tar)
        break
      case 'title':
        rect(0,0,w,h,tar)
        rect(11,10,122,h-20,red)
        text('TC 8',72,73,53,103)
        text('TELECAMERA',361,59,51,413)
        text('OTTICA  /  12,5 mm   1 : 1,4',359,89,21,403,amber,'monospace')
        break
      case 'brand':
        rect(0,0,w,h,cream)
        seal(58,54,44)
        text('REGIA',250,78,78,236,tar)
        rect(391,0,145,h,red)
        text('M 8',464,78,66,126)
        break
      case 'sockets':
        rect(0,0,w,h,tar)
        text('VIDEO',102,53,38,151)
        text('RET. VIDEO',302,53,38,171)
        text('SINCRO',499,53,38,158)
        for(const x of [102,302,499])line(x-77,72,x+77,72,8,x===499?amber:cream)
        text('75 Ω',101,106,23,89)
        text('USCITA',302,106,23,134)
        text('EST.',499,106,23,100)
        break
      case 'warning':
        rect(0,0,w,h,amber)
        c.fillStyle=tar
        c.beginPath()
        c.moveTo(67,9)
        c.lineTo(122,107)
        c.lineTo(12,107)
        c.fill()
        text('!',67,97,62,43,amber)
        text('ALTA TENSIONE',324,57,45,375,tar)
        text('NON APRIRE IL MOBILE',324,92,24,380,tar,'monospace')
        break
      case 'tally':
        rect(0,0,w,h,red)
        text('IN ONDA',149,91,67,262)
        break
      case 'controls':
        rect(0,0,w,h,tar)
        text('LUCE',113,52,41,198)
        text('COLORE',401,52,41,205)
        for(const x of [113,401])for(let i=-5;i<=5;i++){
          line(x+i*18,78,x+i*18,i%5===0?122:102,5,i===0?amber:cream)
        }
        break
      case 'plate':
        rect(0,0,w,h,tar)
        text('TC / 08',158,67,63,280)
        text('PAL • 625 LINEE',158,110,25,273,amber,'monospace')
    }
    if(key!=='optic'){
      c.globalCompositeOperation='source-atop'
      for(let j=0;j<w*h/71;j++){
        c.globalAlpha=random()*.22
        rect(random()*w,random()*h,.7+random()**3*5,.7+random(),random()>.56?tar:cream)
      }
    }
    c.restore()
  }
  atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  return atlas
}

const paints=new Map<number,T.MeshStandardMaterial>()
export function enamel(tint:number){
  let mat=paints.get(tint)
  if(mat)return mat
  const base=finish(tint)
  mat=base.clone()
  mat.map=signs()
  mat.name='Regia smaltata'
  mat.onBeforeCompile=base.onBeforeCompile
  paints.set(tint,mat)
  return mat
}

export class Cabinet extends Coach {
  decal(name:Transfer,at:P,w:number,h:number,rot:P=front){
    this.add(['print',0xffffff],plane,at,[w,h,1],rot,region(name))
  }
  optic(at:P,r:number,d:number){
    const lens=new T.SphereGeometry(1,48,12,0,tau,0,pi/2)
    const p=lens.getAttribute('position'),uv=lens.getAttribute('uv')
    for(let i=0;i<p.count;i++)uv.setXY(i,.5-.5*p.getX(i),.5+.5*p.getZ(i))
    this.add(['lens',0xffffff],lens,at,[r,d,r],top,region('optic'))
  }
}

let card:T.MeshBasicMaterial|undefined
export function testCard(){
  if(card)return card
  card=new T.MeshBasicMaterial({name:'Prova colore'})
  if(typeof document==='undefined')return card
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=576
  const c=canvas.getContext('2d')
  if(!c)return card
  const {rect,line,disc,text}=tools(c)
  rect(0,0,768,576,'#151921')
  for(let i=0;i<16;i++){
    for(const y of [8,554])rect(16+46*i,y,46,14,i%2?tar:cream)
    for(const x of [8,747])rect(x,27+32.5*i,13,32.5,i%2?cream:tar)
  }
  c.save()
  c.translate(27,30)
  const bars=['#e4e6d9','#e9d644','#3dc6cd','#58bd66','#c556bb','#cb4031','#2c4dac']
  for(const [i,tone] of bars.entries()){
    rect(i*102,0,102,340,tone)
    rect(i*102,340,102,44,i%2?'#1e2133':bars[6-i])
  }
  for(let i=0;i<10;i++){
    const v=23+23*i
    rect(i*71.4,384,72,64,`rgb(${v},${v},${v})`)
  }
  rect(0,448,714,68,'#151f2b')
  text('IN ATTESA',355,495,39,403,cream,'monospace')
  for(const x of [46,503])for(let i=0;i<15;i++)rect(x+11*i,470,6,25,i%2?'#355067':'#738893')
  disc(357,195,135,tar)
  disc(357,195,130,cream)
  disc(357,195,124,tar)
  disc(357,195,115,'#374652')
  for(let i=-5;i<=5;i++){
    const len=Math.sqrt(115*115-(i*20)**2)
    line(357-len,195+20*i,357+len,195+20*i,2,'#869796')
    line(357+20*i,195-len,357+20*i,195+len,2,'#869796')
  }
  line(357,68,357,321,4,cream)
  line(230,195,485,195,4,cream)
  rect(183,153,348,85,tar)
  rect(183,153,348,5,'#ffb341')
  text('CIRCUITO CIVICO',357,213,38,317)
  c.restore()
  for(let i=0;i<576;i+=3)rect(0,i,768,1,'rgba(9,16,24,.22)')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  card.map=map
  return card
}
