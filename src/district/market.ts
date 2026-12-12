import { east, north, scale } from '../station/build'
import { randomSequence } from '../station/finish'
import type { XYZ } from '../world-contract'
import { letter, paint as p, type Block, type Estate } from './estate'
import { notice, plaque } from './paper'
import { serviceWall } from './utilities'

const x=-30,z=-13.36,door=-1.63

function frontage(g:Block) {
  for(const s of [-1,1]) {
    const group=s<0?'West shopfront':'East shopfront'
    for(let i=0;i<6;i++) {
      const px=x+s*(3.125+i*2.39)
      g.breakable([2.374,.409,.281],[px,.215,door],'brick',p.granite,undefined,group)
      g.breakable([2.209,2.489,.117],[px,.424+1.25,door],'glass',i%3===0?0x729ba2:0x77938f,undefined,group)
      g.breakable([2.21,1.035,.119],[px,3.575,door],'glass',0x819d98,undefined,group)
      g.breakable([2.364,.118,.24],[px,2.992,door],'steel',p.frame,undefined,group)
      g.breakable([.134,3.671,.226],[px+1.155*s,2.263,door],'steel',p.green,undefined,group)
    }
    const px=x+s*1.871
    g.breakable([.216,4.173,.291],[px,2.094,door],'steel',p.frame,undefined,group)
    g.breakable([1.729,1.226,.114],[x+s*.91,3.462,door],'glass',0x80928d,undefined,group)
    g.breakable([1.82,.262,.312],[x+s*.915,2.706,door],'steel',p.green,undefined,group)
    g.box([1.98,4.42,.563],[x+s*17.27,2.21,door],p.slab,'cement',true)
    g.box([2.01,.81,.617],[x+s*17.27,.406,door],p.granite,'cement')
  }
}

function marquee(g:Block) {
  g.damage.section({role:'shed',strength:5.72,hinge:[x,4.22,-1.62],axis:[1,0,0],turn:1.266,slide:[0,-.52,0],seconds:1.26,material:'concrete'},()=>{
    g.box([37.68,.378,4.31],[x,4.398,.175],p.plaster,'cement',true)
    g.box([37.81,.882,.338],[x,4.512,2.24],p.green,'coat',true)
    g.box([37.9,.126,.42],[x,5.013,2.24],p.limestone)
    for(let k=0;k<37;k++) {
      const xx=x+k-18
      g.box([.046,.721,.052],[xx,4.529,2.418],p.frame,'iron')
    }
    for(let i=-3;i<=3;i++) {
      const xx=x+i*5.31
      g.box([3.62,.108,.264],[xx,4.154,.665],p.frame,'iron')
      g.box([3.41,.054,.184],[xx,4.072,.666],p.cream,i===-1?'coat':'cold')
      if(i!==-1)g.glow(xx,.736,6.21,5.1)
      g.span([xx,4.599,2.1],[xx,5.31,-1.71],.072,.074,p.metal,'iron')
    }
    g.box([34.95,.072,.163],[x,4.846,1.877],p.frame,'iron')
    const name='УНИВЕРСАМ'
    for(let i=0;i<name.length;i++) {
      const xx=x+(i-4)*2.136,yy=6.373+(i===5?-.145:0)
      const normal:XYZ=i===5?[.995,-.098,0]:east
      const up:XYZ=i===5?[.098,.995,0]:[0,1,0]
      g.span([xx,4.53,1.77],[xx,yy+.83,1.77],.08,.087,p.frame,'iron')
      g.span([xx,4.65,.4],[xx,yy+.32,1.76],.067,.067,p.metal,'iron')
      for(let j=0;j<3;j++) {
        const col=j===0?0x6a2c25:j===1?0x924637:i===5?0x8c412e:0xc94831
        g.text(name[i],[xx,yy,1.854+.073*j],1.908,2.095,col,normal,up)
      }
    }
    for(const dy of [5.347,7.045])g.box([19.414,.086,.096],[x,dy,1.896],p.metal,'iron')
    const hours=g.press.plate('Market hours',218,218,(c,w,h)=>{
      c.fillStyle='#ded9be'
      c.fillRect(0,0,w,h)
      c.fillStyle='#244e55'
      c.fillRect(6,6,w-12,h-12)
      letter(c,'24',17,31,184,114,'#ede7d3')
      letter(c,'ЧАСА',24,163,170,32,'#ede7d3')
    },1.21)
    for(const s of [-1,1]) {
      const xx=x+s*14.77
      g.box([2.45,2.39,.327],[xx,6.049,2.032],p.blue,'iron',true)
      g.put(hours,[xx,6.049,2.218],2.366,2.31)
      g.span([xx,4.67,.484],[xx,6.746,1.936],.091,.12,p.frame,'iron')
    }
    g.text('П Р О Д У К Т Ы',[x,4.552,2.469],9.97,.528,p.bone)
    for(const s of [-1,1])g.text(s<0?'ХЛЕБ   ·   МОЛОКО':'ОВОЩИ   ·   ФРУКТЫ',[x+s*11.74,4.545,2.463],6.99,.393,p.limestone)
  })
  for(const s of [-1,1])for(let i=0;i<3;i++) {
    const xx=x+s*(4.567+6.03*i)
    g.damage.section({role:'fixture',strength:2.1,hinge:[xx,.17,1.61],axis:[0,0,1],turn:1.417*s,material:'concrete'},()=>{
      g.box([.403,4.181,.427],[xx,2.095,1.61],p.limestone,'cement',true)
      g.box([.487,.663,.492],[xx,.331,1.61],p.granite,'cement')
      g.box([.451,.448,.443],[xx,1.447,1.61],p.green)
      notice(g,[xx,1.736,1.855],(i+(s>0?2:0)),.34)
    })
  }
  plaque(g,'9 — 19',[x+17.27,2.11,-1.324],1.53,.61,'#304d41')
}

function shelf(g:Block,x:number,z:number,variant:number) {
  const name=`Goods ${variant}`
  const goods=g.press.plate(name,576,241,(c,w,h)=>{
    const rand=randomSequence(384+variant*17)
    const colors=['#ce9741','#b45236','#4f6c55','#e0cf97','#706044','#6b777c','#ac6835','#4f777c']
    c.fillStyle='#37362b'
    c.fillRect(0,0,w,h)
    for(let i=0;i<4;i++) {
      let x=0
      const floor=(i+1)*60-6
      while(x<w) {
        const width=10+rand()*19,height=28+rand()*21,group=1+Math.floor(rand()*5)
        const tint=colors[Math.floor(rand()*colors.length)]
        for(let j=0;j<group;j++) {
          const y=floor-height
          c.fillStyle=tint
          c.fillRect(x,y,width-1,height)
          c.fillStyle='#ebddae'
          c.fillRect(x+1,y+height*.31,width-4,height*.268)
          c.fillStyle='#59442b91'
          c.fillRect(x+3,y+height*.36,width-7,1.3)
          c.fillRect(x+3,y+height*.36+3,width-9,.93)
          c.fillStyle='#241c156e'
          c.fillRect(x+width-4,y,3,height)
          c.fillStyle='#ffffff3d'
          c.fillRect(x+2,y,1.36,height)
          c.fillRect(x,y,width-4,2)
          x+=width
        }
        if(rand()<.35)x+=rand()*95
      }
      c.fillStyle='#d9ccb4'
      c.fillRect(0,floor,w,4)
      c.fillStyle='#231e19'
      c.fillRect(0,floor+4,w,2)
    }
  },.48)
  const flip=variant%2===0?1:-1
  g.damage.section({role:'fixture',strength:1.39,hinge:[x+flip*.48,.041,z],axis:[0,0,1],turn:-flip*1.502,seconds:.56},()=>{
    g.box([.87,1.984,4.43],[x,1.012,z],p.granite,'iron',true)
    for(const s of [-1,1]) {
      g.put(goods,[x+s*.455,1.022,z],4.33,1.82,0xffffff,scale(north,s))
      g.box([1.012,2.007,.065],[x,1.006,z+s*2.21],variant%2?p.green:p.faded,'coat')
      for(const y of [.11,.563,1.021,1.474,1.936])g.box([1.068,.046,4.46],[x,y,z],p.plaster,'coat')
      g.box([.913,1.011,.039],[x,1.42,z+s*2.256],p.limestone)
    }
    const category=['ЧАЙ','СОК','КОФЕ','КРУПА','ВОДА','СОЛЬ'][variant%6]
    g.text(category,[x,1.604,z+2.291],.781,.225,p.oxide)
    g.text(`0${variant+1}`,[x,1.153,z+2.291],.49,.304,p.granite)
  })
}

function tradingFloor(city:Estate,g:Block) {
  for(let i=0;i<6;i++) {
    const xx=x+[-13.55,-8.88,-4.32,4.32,8.88,13.55][i]
    shelf(g,xx,-12.33,i)
    shelf(g,xx,-18.48,(i+2)%6)
  }
  const register=g.press.plate('Checkout display',366,212,(c,w,h)=>{
    c.fillStyle='#101915'
    c.fillRect(0,0,w,h)
    letter(c,'КАССА',26,24,202,36,'#98a780','100px monospace')
    letter(c,'0.00',96,97,248,81,'#78a567','100px monospace')
  },.11)
  for(const s of [-1,1]) {
    const xx=x+s*8.766
    g.damage.section({role:'fixture',strength:1.46,hinge:[xx,.06,-5.58],axis:[1,0,0],turn:1.332},()=>{
      g.box([4.29,.94,1.15],[xx,.48,-6.134],p.green,'coat',true)
      g.box([4.41,.117,1.26],[xx,1.001,-6.134],p.frame,'rubber')
      for(const k of [-1,1])g.box([4.46,.096,.071],[xx,1.06,-6.134+k*.596],p.slab,'iron')
      g.box([.13,.53,.14],[xx,.231+1.069,-6.151],p.frame,'iron')
      g.box([.616,.388,.133],[xx,1.64,-6.151],p.granite,'coat')
      g.put(register,[xx,1.64,-6.08],.574,.334)
    })
    for(let j=0;j<3;j++)city.prop('melon',[xx+s*(.69+j*.421),1.25,-6.032],j*.34)
    city.prop('cart',[xx+2.89,.553,-4.118],.54)
  }
  for(const zz of [-5.62,-12.16,-19.67])for(let j=-2;j<=2;j++) {
    const xx=x+j*7.14
    if(j!==1||zz> -15)g.glow(xx,zz,6.8,5.8)
    g.box([3.053,.091,.337],[xx,4.028,zz],p.slab,'iron')
    for(const d of [-.081,.081])g.box([2.9,.071,.074],[xx,3.96,zz+d],p.cream,j===1&&zz< -15?'coat':'cold')
  }
  for(const xx of [x-6.24,x+6.24])for(const zz of [-7.88,-17.07]) {
    g.box([.68,4.27,.694],[xx,2.112,zz],p.limestone,'cement',true)
    g.box([.737,1.24,.748],[xx,.62,zz],p.green)
    g.box([.762,.153,.77],[xx,1.21,zz],p.ochre)
  }
  g.box([32.77,1.342,.169],[x,3.214,-24.716],p.green)
  g.text('СПАСИБО   ЗА   ПОКУПКУ',[x,3.276,-24.596],10.43,.68,p.limestone)
  for(let i=0;i<3;i++) {
    const xx=x-5.77+i*5.77,key=`Upper stock ${i}`
    for(let j=0;j<7;j++)for(let k=0;k<3-(j%2);k++) {
      g.breakable([.677,.532,.787],[xx+(j-3)*.708,.276+k*.538,-23.026],'wood',k%2?0xa48967:0xae986e,undefined,key)
    }
  }
}

export function market(city:Estate) {
  city.plan(x,z,36.57,23.53)
  city.block('Универсам',x,z,720,g=>{
    g.box([36.48,4.426,.431],[x,2.208,-25.041],p.plaster,'cement',true)
    for(const s of [-1,1]) {
      const xx=x+18.031*s
      g.box([.41,4.43,23.21],[xx,2.214,z],p.limestone,'cement',true)
      g.box([.516,1.41,23.263],[xx,.711,z],p.green)
      for(let i=0;i<9;i++)g.box([.52,.092,.218],[xx,3.612,-3.03-i*2.61],p.frame)
    }
    for(const xx of [x-15.182,x+15.182]) {
      g.box([4.66,4.11,4.3],[xx,2.05,-22.626],p.granite,'cement',true)
      g.box([2.928,2.421,.19],[xx,1.232,-20.408],p.frame)
      for(let k=0;k<=8;k++)g.box([2.816,.066,.059],[xx,.238+k*.243,-20.285],p.slab,'iron')
      plaque(g,'СКЛАД',[xx,2.926,-20.398],1.61,.426,'#823922')
    }
    g.box([36.56,.54,23.86],[x,4.479,z],p.plaster,'cement',true)
    g.box([36.811,.284,23.98],[x,4.899,z],p.frame,'iron',true)
    for(let i=0;i<3;i++) {
      const xx=x+9.34*i-9.34
      g.box([3.787,1.672,2.63],[xx,5.821,-16.39],p.slab,'coat',true)
      g.box([3.889,.142,2.76],[xx,6.739,-16.39],p.granite,'iron')
      for(let k=0;k<16;k++)g.box([.083,1.165,.125],[xx-1.42+k*.193,5.91,-15.048],p.frame,'iron')
    }
    serviceWall(g)
    frontage(g)
    marquee(g)
  })
  city.block('Trading floor',x,z,125,g=>tradingFloor(city,g))
  for(let j=0;j<4;j++)city.prop('cart',[x+6.42+.043*j,.571,3.624+j*.911],.078*j)
  city.prop('bin',[-46.51,.765,-27.1],-.32,0x546e64)
  city.prop('bin',[-43.49,.765,-27.18],.035,0x5c6358)
}
