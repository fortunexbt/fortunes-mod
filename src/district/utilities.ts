import { east, north, plus, scale } from '../station/build'
import { randomSequence } from '../station/finish'
import type { XYZ } from '../world-contract'
import { type Block, letter, paint as p, turn } from './estate'

// Relief and lifting holes on a cast iron water main cover.
function cover(g:Block,x:number,z:number,angle:number) {
  const pattern=g.press.plate('Люк',254,254,(c,w,h)=>{
    const rand=randomSequence(56239)
    const ring=(r:number,size:number,tint:string)=>{
      c.beginPath()
      c.arc(127,127,r,0,turn)
      c.lineWidth=size
      c.strokeStyle=tint
      c.stroke()
    }
    c.fillStyle='#504b41'
    c.beginPath()
    c.arc(127,127,126,0,turn)
    c.fill()
    for(const rad of [29,51,74,96,116,124]) {
      ring(rad,6,'#252621')
      ring(rad-2,3,'#80786b')
    }
    for(let i=0;i<18;i++) {
      c.save()
      c.translate(127,127)
      c.rotate(i*turn/18)
      for(let j=0;j<4;j++) {
        const y=30+j*22
        c.fillStyle='#2e2925'
        c.fillRect(-3,y,6,20)
        c.fillStyle='#847a67'
        c.fillRect(-2,y,3,20)
      }
      c.restore()
    }
    letter(c,'В',114,113,26,29,'#aaa089')
    for(const k of [-1,1]) {
      c.fillStyle='#161514'
      c.fillRect(127+k*85-7,112,14,30)
    }
    for(let j=0;j<2100;j++) {
      c.fillStyle=j%3?'#ae9a6d2d':'#3e2d2093'
      c.fillRect(rand()*w,rand()*h,rand()*3,rand()*2.9)
    }
  },.14)
  g.damage.section({role:'fixture',strength:.79,hinge:[x+.396,.018,z],axis:[0,0,1],turn:-2.882,seconds:.49},()=>{
    g.post(x,z,-.038,.052,.463,p.black,'iron',24)
    g.post(x,z,-.006,.029,.422,0x4b4a45,'iron',24)
    const dir:XYZ=[Math.cos(angle),0,Math.sin(angle)]
    g.put(pattern,[x,.025,z],.825,.825,0xffffff,dir,[dir[2],0,-dir[0]])
  })
}

export function drainage(g:Block) {
  for(const [x,z,r] of [[-2.553,18.48,-.77],[4.56,-8.7,.28],[-3.861,-29.474,.661],[13.07,30.136,-.232],
    [-24.679,7.127,.369],[39.18,26.687,-1.57],[71.874,12.827,.63],[-59.04,-51.776,1.67]])cover(g,x,z,r)
  for(const s of [-1,1])for(const z of [-32.16,-21.7,-9.93,2.38,11.67,23.8]) {
    const x=s*6.582
    g.damage.section({role:'fixture',strength:.67,hinge:[x,.017,z-.426],axis:[1,0,0],turn:-2.911},()=>{
      g.box([.609,.024,.92],[x,.003,z],0x383934,'iron')
      g.box([.53,.014,.813],[x,.013,z],0x1f211e,'rubber')
      for(let i=-5;i<=5;i++)g.box([.519,.021,.029],[x,.021,z+i*.072],0x626051,'iron')
      for(const d of [-.24,0,.24])g.box([.037,.024,.821],[x+d,.025,z],0x56554b,'iron')
    })
  }
}

// A wall-wide run of looped lettering, repeated in a few smaller hand styles.
function tag(g:Block,center:XYZ,axis:XYZ,size:number,variant:number) {
  const plate=g.press.plate(`Marker ${variant}`,445,173,(c,w,h)=>{
    const rand=randomSequence(664+variant)
    const base=variant===0?'#36403b':'#303642'
    const line=variant===0?'#999985':'#a38470'
    c.save()
    c.translate(32,8)
    c.transform(1,-.068,-.2,1,7,23)
    c.lineJoin=c.lineCap='round'
    const strokes=[
      [6,84,49,13,51,113,82,46,99,115,31,91,26,129],
      [102,49,150,13,113,87,199,26,153,119,132,69,105,117],
      [184,62,256,26,223,105,189,86,195,57,232,61,267,118],
      [267,74,327,16,294,127,272,81,352,48,322,112],
      [362,47,381,9,355,98],
    ]
    for(const [weight,color] of [[19,base],[11,line],[5,base]] as const) {
      c.strokeStyle=color
      c.lineWidth=weight*(variant===1?.59:1)
      for(const s of strokes) {
        c.beginPath()
        c.moveTo(s[0],s[1])
        for(let i=2;i<s.length;i+=2)c.lineTo(s[i],s[i+1])
        c.stroke()
      }
    }
    for(let i=0;i<36;i++) {
      c.fillStyle=base
      c.fillRect(9+rand()*352,81+rand()*27,rand()*1.8,rand()**3*37)
    }
    c.restore()
    for(let j=0;j<1812;j++) {
      const px=rand()*w,py=rand()*h
      if(j%3)c.clearRect(px,py,rand()*4,rand()*2)
      else {
        c.fillStyle='#252923a2'
        c.fillRect(px,py,rand()*1.7,rand()*1.5)
      }
    }
  },1.42)
  g.put(plate,center,size,size*.391,0xffffff,axis)
}

function service(g:Block,center:XYZ,axis:XYZ) {
  const norm:XYZ=[-axis[2],0,axis[0]]
  const pos=(u:number,h:number,d:number)=>plus(plus(plus(center,scale(axis,u)),[0,h,0]),scale(norm,d))
  const box=(u:number,y:number,d:number,w:number,h:number,t:number,color:number,solid=false)=>{
    g.box(axis[0]?[w,h,t]:[t,h,w],pos(u,y,d),color,'iron',solid)
  }
  g.damage.section({role:'fixture',strength:1.602,hinge:pos(0,.134,.24),axis,turn:1.51},()=>{
    box(0,.143,.28,1.33,.263,.583,p.granite,true)
    box(0,.991,.273,1.218,1.603,.469,0x6d7369,true)
    for(const s of [-1,1]) {
      const u=.298*s
      box(u,.979,.523,.575,1.536,.032,p.green)
      box(s*.074,1.017,.554,.061,.14,.08,p.frame)
      for(let i=0;i<7;i++)box(u,.494+i*.045,.547,.443,.022,.021,p.frame)
      for(const y of [.412,1.481])box(s*.566,y,.538,.054,.084,.057,p.slab)
    }
    box(0,1.823,.265,1.322,.116,.573,p.metal)
    box(-.306,1.314,.553,.413,.321,.018,p.ochre)
    g.text('380 В',pos(-.306,1.314,.577),.346,.139,p.black,axis)
    for(let i=0;i<3;i++) {
      g.pipe(pos(-.41+i*.212,1.863,.21),pos(-.41+i*.212,2.14,.21),.046,p.frame,'rubber',6)
      g.pipe(pos(-.41+i*.212,2.14,.21),pos(-.41+i*.212,2.231,.01),.044,p.frame,'rubber',6)
    }
  })
}

export function serviceWall(g:Block) {
  const x=-11.699
  // The concrete face sits 53 mm behind the painted foot.
  tag(g,[x,1.135,-6.138],north,5.296,0)
  tag(g,[x,1.047,-18.119],north,3.586,1)
  service(g,[x,0,-12.535],north)
  service(g,[-42.391,0,-25.266],scale(east,-1))
  tag(g,[-24.827,1.586,-25.279],scale(east,-1),6.627,0)
  for(let k=0;k<2;k++) {
    const y=2.743+k*.21
    g.pipe([x,y,-2.682],[x,y,-23.593],.063,p.granite,'iron',7)
    for(let j=0;j<8;j++) {
      const z=-2.813-j*2.941
      g.pipe([x,y,z],[x,y,z-.076],.091,p.frame,'iron',7)
      if(!k)g.box([.166,.533,.132],[x-.03,y+.111,z-.039],p.rust,'iron')
    }
    g.pipe([x,y,-23.593],[x,.033,-23.593-k*.264],.067,p.granite,'iron',7)
  }
}
