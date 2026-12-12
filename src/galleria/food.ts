import { type Block, type Estate, letter } from '../district/estate'
import { east, north } from '../station/build'
import type { Lighting } from './lights'
import { level as y, paint as p } from './plan'
import { disc, nameplate } from './signs'

const names=['GELATI LILLA','Fetta & Via','Bar Notturno']
const menu=[
  ['Panna e amarena','Limone','Coppa Aurora','Granita'],
  ['Margherita','Patate e rosmarino','Bianca','Prosciutto'],
  ['Caffè','Cappuccino','Latte caldo','Acqua'],
]

function stall(g:Block,i:number,light:Lighting) {
  const x=(i-1)*9.15,color=[p.rose,p.red,p.pine][i]
  const board=g.press.plate(`Listino ${i}`,337,158,(c,w,h)=>{
    c.fillStyle=['#773457','#81422e','#1e5152'][i]
    c.fillRect(0,0,w,h)
    for(const [j,label] of menu[i].entries()) {
      letter(c,label,14,10+j*38,label.length*9.88,17,'#fff0c7')
      letter(c,['1.500','2.000','3.500','1.000'][j],254,11+j*38,66,16,'#ffe27b')
      c.fillStyle='#ffddbc6e'
      c.fillRect(13,34+j*38,309,1.3)
    }
  },.053)
  const motif=g.press.plate(`Insegna bar ${i}`,143,143,c=>{
    disc(c,71,71,69,'#ffd3a0')
    disc(c,71,71,62,['#893352','#ae4a2d','#246f68'][i])
    if(i===1) {
      disc(c,71,71,52,'#d89447')
      disc(c,71,71,44,'#be402c')
      for(let j=0;j<6;j++)disc(c,71+Math.cos(j*1.04)*27,71+Math.sin(j*1.04)*27,10,'#ffe3a5')
    } else if(i===0) {
      c.fillStyle='#ffca85'
      c.beginPath()
      c.moveTo(41,63);c.lineTo(101,63);c.lineTo(72,123);c.fill()
      for(const [u,v,t] of [[52,60,'#ffb2b1'],[90,60,'#fce4c5'],[71,37,'#a2d7b1']] as const)disc(c,u,v,21,t)
    } else {
      disc(c,99,78,19,'#fff1c8')
      disc(c,99,78,12,'#246f68')
      c.fillStyle='#fff1c8'
      c.fillRect(33,62,63,38)
      c.fillRect(23,105,87,5)
      letter(c,'~ ~',42,35,43,17,'#fff1c8')
    }
  },0)
  g.damage.section({role:'fixture',strength:2.39,hinge:[x,y,-46.37],axis:[1,0,0],turn:1.381,seconds:.918,material:'wood'},()=>{
    g.box([7.24,1.121,1.256],[x,y+.56,-47.07],color,'coat',true)
    g.box([7.47,.128,1.457],[x,y+1.156,-47.061],p.ivory,'coat',true)
    for(let k=-13;k<=13;k++)g.box([.092,.798,.073],[x+k*.255,y+.546,-46.411],i%2?p.oak:p.peach,'timber')
    g.box([7.403,.073,.105],[x,y+.116,-46.381],p.brass,'iron')
    g.box([.761,.427,.527],[x+2.35,y+1.422,-46.999],p.graphite,'coat',true)
    g.box([.604,.203,.053],[x+2.35,y+1.467,-46.713],p.mint,'cold')
    if(i===0) {
      for(let j=0;j<6;j++) {
        const a=x-2.807+j*.62
        g.box([.572,.083,.891],[a,y+1.268,-47.039],p.alloy,'iron')
        g.box([.473,.115,.777],[a,y+1.329,-47.039],[p.pink,p.ivory,p.walnut,p.pine,p.peach,p.lemon][j])
      }
    } else if(i===1) {
      for(const off of [-2.496,-1.23,.04]) {
        const a=x+off
        g.post(a,-47,y+1.224,.063,.548,p.clay,'coat',16)
        g.post(a,-47,y+1.287,.039,.461,p.red,'coat',16)
        for(let j=0;j<6;j++)g.post(a+Math.cos(j*1.047)*.283,-47+Math.sin(j*1.047)*.283,y+1.327,.023,.091,p.ivory,'coat',7)
      }
    } else {
      g.box([1.62,.742,.761],[x-1.947,y+1.591,-47.067],p.alloy,'iron',true)
      for(let j=-2;j<=2;j++) {
        g.post(x-1.947+j*.277,-47.027,y+1.962,.152,.108,p.white,'coat',8)
        g.box([.112,.055,.091],[x-1.947+j*.277,y+1.814,-46.673],p.lemon,'lamp')
      }
    }
    if(i!==2) {
      for(const t of [-1,1])g.post(x-1.216+t*2.057,-46.62,y+1.222,.645,.041,p.alloy)
      g.box([4.256,.08,.946],[x-1.216,y+1.885,-46.935],color)
      g.damage.section({role:'pane',strength:.61},()=>{
        g.box([4.146,.619,.035],[x-1.216,y+1.538,-46.627],p.ice,'lantern',true)
      })
    }
  })
  g.box([8.557,3.911,.231],[x,y+1.954,-51.369],color,'coat',true)
  g.put(board,[x,y+2.526,-51.242],3.912,1.84)
  for(const s of [-1,1]){
    const a=x+s*3.179
    g.box([1.769,2.597,.664],[a,y+1.306,-50.916],p.ink,'iron',true)
    for(let j=0;j<4;j++) {
      const high=y+.581+j*.537
      g.box([1.738,.079,.697],[a,high,-50.703],p.tin,'iron')
      for(let k=0;k<6;k++)g.post(a+(k-2.5)*.24,-50.47,high+.046,.302,.084,[p.red,p.blue,p.teal,p.melon][(k+j)%4],'coat',6)
    }
    g.box([.236,4.377,4.62],[x+4.411*s,y+2.19,-49.132],p.ivory,'coat',true)
  }
  g.damage.section({role:'shed',strength:3.64,hinge:[x,y+3.72,-47.816],axis:[1,0,0],turn:.332,slide:[.13,-2.36,.391]},()=>{
    g.box([8.96,1.339,.297],[x,y+4.119,-47.63],color,'coat',true)
    g.put(nameplate(g,names[i],[1,2,0][i]),[x+.815,y+4.134,-47.468],6.891,1.253)
    g.put(motif,[x-3.353,y+4.139,-47.457],1.636,1.636)
    g.box([9.11,.116,1.776],[x,y+3.411,-47.396],p.brass,'iron',true)
    for(let j=-9;j<=9;j++) {
      const a=x+j*.467
      g.box([.465,.413,.173],[a,y+3.266,-46.517],j%2?p.ivory:color)
    }
    g.box([8.79,.069,.153],[x,y+3.09,-46.736],p.white,'lamp')
    light.add(g,x,y,-46.476,7.17,6.78,0xffcb82)
  })
}

function table(g:Block,x:number,z:number,index:number) {
  const color=[p.coral,p.teal,p.lemon,p.rose][index%4]
  g.damage.section({role:'fixture',strength:.924,hinge:[x,y,z],axis:[1,0,.4],turn:1.44},()=>{
    g.post(x,z,y,.076,.403,p.sea,'coat',10)
    g.post(x,z,y,.75,.084,p.alloy,'iron',7,true)
    g.post(x,z,y+.737,.119,.767,color,'coat',16,true)
    g.post(x,z,y+.851,.023,.742,p.ivory,'coat',16)
    if(index%3) {
      g.box([.733,.047,.439],[x+.046,y+.909,z],color)
      g.post(x-.064,z,y+.94,.034,.169,p.white,'coat',10)
      g.post(x+.309,z+.132,y+.937,.199,.067,p.red,'coat',7)
      g.post(x+.309,z+.132,y+1.136,.026,.076,p.white,'coat',7)
      g.post(x+.322,z+.132,y+1.157,.106,.011,p.coral,'coat',5)
    }
  })
  for(let i=0;i<4;i++) {
    if((index+i*3)%11===0)continue
    const a=i*Math.PI/2+.065*(index%5),dx=Math.sin(a),dz=Math.cos(a)
    const u=x+dx*1.214,v=z+dz*1.214
    g.damage.section({role:'fixture',strength:.521,hinge:[u,y,v],axis:[dz,0,-dx],turn:1.411},()=>{
      g.post(u,v,y,.071,.223,p.graphite,'iron',7)
      g.post(u,v,y+.06,.381,.054,p.alloy,'iron',6)
      g.post(u,v,y+.439,.121,.292,color,'coat',9)
      g.box([.505,.479,.106],[u+dx*.273,y+.732,v+dz*.273],color,'coat',false,[0,a,0])
      g.surface.cylinder(.274,.539,[u,y+.271,v])
      g.surface.box([.477,.43,.106],[u+dx*.273,y+.75,v+dz*.273],[0,a,0])
    })
  }
}

export function food(town:Estate,light:Lighting) {
  town.block('Terrazza · ristorazione',0,-43,220,g=>{
    for(let i=0;i<3;i++)stall(g,i,light)
    let id=0
    for(const x of [-11.31,-6.979,-2.644,2.644,6.979,11.31]) {
      for(const z of [-38.27,-42.434]) {
        if(x>10&&z>-40)continue
        table(g,x,z,id++)
      }
    }
    g.text('AREA RISTORO',[0,y+.024,-36.116],7.311,.548,p.pine,east,north)
    for(const x of [-10.048,0,10.048])light.add(g,x,y,-39.283,8.843,6.673,0xf5c591)
  })
  town.prop('vending',[-14.518,y+.996,-47.718],1.434)
  town.prop('watercooler',[14.18,y+.826,-48.11],-1.567)
  town.prop('soda',[2.338,y+.969,-38.098])
  town.prop('bottle',[-2.671,y+1.064,-42.117])
}
