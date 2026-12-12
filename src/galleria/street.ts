import { MeshStandardMaterial } from 'three'
import { type Block, type Canvas, type Estate, letter } from '../district/estate'
import { floodlights } from '../station/access'
import { Batch, east, north, rect, scale, up } from '../station/build'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import type { Lighting } from './lights'
import { half, paint as p, pool, rampX } from './plan'
import { nameplate, poster } from './signs'

const edge=160
const streets=[-107,-58,54,104]
const columns=[-58,-13,36,77]

export function asphalt(c:Canvas,map=false) {
  c.fillStyle=map?'#505c5f':'#69696b'
  c.fillRect(-edge,-edge,edge*2,edge*2)
  c.fillStyle=map?'#777c74':'#797778'
  c.fillRect(-45,-59,90,118)
  c.fillStyle='#41494b'
  for(const x of streets)c.fillRect(x-5.21,-155,10.42,310)
  for(const z of [-131,-69,67,137])c.fillRect(-155,z-5.21,310,10.42)
  if(!map) {
    const rand=randomSequence(1684)
    for(let i=0;i<32040;i++) {
      const x=rand()*edge*2-edge,z=rand()*edge*2-edge
      c.fillStyle=i%2?'#e4d7cb21':'#1f1f241a'
      c.fillRect(x,z,.163+rand()**3*1.531,.067+rand()**4*.552)
    }
    for(let j=0;j<258;j++) {
      const a=rand()*287-143,z=rand()*287-143
      c.fillStyle='#2120201d'
      for(let k=0;k<26;k++) {
        c.beginPath()
        c.ellipse(a+rand()*2,z+rand(),rand()**2*.831,rand()*.436,rand()*3,0,Math.PI*2)
        c.fill()
      }
    }
  }
  c.fillStyle=map?'#bfbca7':'#dbcdae'
  for(const x of streets)for(let z=-152;z<155;z+=7.23)c.fillRect(x-.07,z,.154,3.892)
  for(const z of [-131,-69,67,137])for(let x=-152;x<155;x+=7.23)c.fillRect(x,z-.07,3.892,.154)
  for(const x of columns) {
    for(const z of [77,91,105,119]) {
      c.fillStyle=map?'#87918d':'#666768'
      c.fillRect(x-14,z-2.8,28,5.6)
      c.fillStyle=map?'#bcba9d':'#e6d9bb'
      c.fillRect(x-14,z+2.669,28,.148)
      for(let i=-5;i<=5;i++)c.fillRect(x+i*2.8-.077,z-2.751,.164,5.633)
    }
  }
  for(const x of [-4.6,4.6])for(let j=0;j<11;j++)c.fillRect(x-3.68,60.9+j*1.083,7.36,.511)
  for(let j=0;j<8;j++)c.fillRect(-49+j*1.04,-6.4,.51,12.8)
  for(const x of [rampX-3.472,rampX+3.472])c.fillRect(x-.119,98.5,.238,23.3)
  c.fillStyle='#f0bd60'
  c.fillRect(-53.11,-48.11,14.62,.272)
  c.fillRect(-53.11,-37.11,14.62,.272)
  c.fillStyle='#283638'
  c.fillRect(-140,-120,36,150)
  if(!map) {
    letter(c,'P1',rampX-2.031,119,4.062,3.95,'#f8eaca')
    for(let i=0;i<4;i++)letter(c,['A','B','C','D'][i],columns[i]-2.1,124.15,4.2,3.18,'#eadcb8')
  }
}

function forecourt(town:Estate) {
  const size=2048
  const c=paintContext(size)
  c.translate(size/2,size/2)
  c.scale(size/(2*edge),size/(2*edge))
  asphalt(c)
  const mat=new MeshStandardMaterial({map:textureOf(c,false),roughness:.748,vertexColors:true})
  const road=new Batch(),verge=new Batch()
  function ground(a:number,b:number,q:number,r:number,far=false) {
    const points=rect([(a+b)/2,0,(q+r)/2],[b-a,0,0],[0,0,q-r])
    if(far)verge.polygon(points,0x72765d)
    else road.polygon(points,0xffffff,1,points.flatMap(([x,,z])=>[.5+x/(2*edge),.5-z/(2*edge)]))
    town.surface.box([b-a,.421,r-q],[(a+b)/2,-.2105,(q+r)/2])
  }
  ground(-edge,-half,-edge,edge)
  for(const s of [-1,1]) {
    const a=half*s,b=edge*s
    ground(-half,half,Math.min(a,b),Math.max(a,b))
  }
  const {x,z,w,d}=pool
  ground(half,x-w/2,-edge,edge)
  ground(x+w/2,edge,-edge,edge)
  ground(x-w/2,x+w/2,-edge,z-d/2)
  ground(x-w/2,x+w/2,z+d/2,edge)
  ground(-360,-edge,-360,360,true)
  ground(edge,360,-360,360,true)
  ground(-edge,edge,-360,-edge,true)
  ground(-edge,edge,edge,360,true)
  road.mesh(mat,town.root,'Asfalto e stalli',false).receiveShadow=true
  verge.mesh(town.materials.cement,town.root,'Periferia',false).receiveShadow=true
}

function streetlights(g:Block,light:Lighting) {
  for(const z of [83.9,111.89])for(const x of [-43.832,1.58,50.57,91.49]) {
    g.damage.section({role:'fixture',strength:1.739,hinge:[x,.024,z],axis:[.382,0,.849],turn:1.542,seconds:1.181},()=>{
      g.post(x,z,0,.581,.427,p.stone,'cement',10,true)
      g.post(x,z,.44,8.52,.109,p.tin,'iron',8,true)
      const sector=x<0?'A':x<20?'B':x<80?'C':'D'
      g.box([1.54,1.431,.218],[x,3.994,z],p.indigo,'coat',true)
      for(const s of [-1,1]) {
        g.text(sector,[x,4.099,z+s*.126],.792,.834,p.white,scale(east,s))
        g.box([1.513,.133,.066],[x,3.459,z+s*.104],p.lemon,'lamp')
      }
      g.box([3.44,.182,.45],[x,8.671,z],p.pine)
      for(const s of [-1,1])g.box([1.116,.123,.427],[x+1.089*s,8.519,z],p.white,'lamp')
      light.add(g,x,0,z,12.14,11.38,0xffbc67)
    })
  }
  for(const x of [-68,-31,39,89]) {
    const z=-81.674
    g.damage.section({role:'fixture',strength:2.44,hinge:[x,.073,z],axis:[1,0,.35],turn:1.541,seconds:1.378},()=>{
      floodlights(g,x,z,9.3)
      light.add(g,x,0,z+4.4,14.98,15.09,0xb6daee)
    })
  }
}

function service(g:Block,light:Lighting) {
  for(const s of [-1,1]) {
    const x=s*36.349
    for(let j=0;j<12;j++) {
      const z=(j-5.5)*8.5
      g.box([.338,11.14,.493],[x,5.568,z],p.plaster,'cement')
      if(s<0&&j<2)continue
      g.box([.173,2.139,7.774],[x,7.423,z+3.279],p.sky,'window')
      for(let i=-2;i<=2;i++)g.box([.237,2.367,.091],[x,7.423,z+3.279+1.527*i],p.sea)
    }
    for(const y of [5.432,8.815,10.316])g.box([.231,.24,104],[x,y,0],y===10.316?p.rose:p.pine)
    for(const z of [-28.675,-11.124,12.761,29.24]) {
      g.box([.921,3.43,2.116],[x+s*.378,1.707,z],p.graphite,'iron',true)
      for(let i=-6;i<=6;i++)g.box([.07,.116,1.928],[x+s*.867,1.728+i*.216,z],p.tin,'iron')
    }
    for(let i=0;i<5;i++){
      const q=24.445+i*2.248
      g.box([1.831,3.916,.129],[s*q,3.976,52.243],i%2?p.teal:p.rose)
      g.box([1.648,.073,.136],[s*q,1.944,52.312],p.lemon,'lamp')
      if(i%2===0)g.put(poster(g,s<0?i/2:(i/2+1)%4),[s*q,3.976,52.329],1.666,2.426)
    }
  }
  g.damage.section({role:'shed',strength:4.34,hinge:[-36.479,4.629,-42.5],axis:[0,0,1],turn:.458,slide:[.291,-1.34,.4]},()=>{
    g.box([7.331,.307,13.43],[-39.754,4.687,-42.5],p.pine,'iron',true)
    for(let i=0;i<6;i++)g.box([7.341,.14,.146],[-39.755,4.537,-48.78+i*2.462],p.alloy,'iron')
    for(const z of [-48.643,-36.357])g.post(-42.827,z,0,4.69,.13,p.lemon,'iron',8,true)
    g.box([.273,.129,11.948],[-42.812,4.42,-42.5],p.ivory,'lamp')
    light.add(g,-40,0,-42.5,8,9,0xc0e2e1)
  })
  g.put(nameplate(g,'RITIRO MERCI',0),[-36.461,5.992,-42.5],9.869,1.674,p.white,scale(north,-1))
  for(let i=0;i<5;i++){
    const x=-86.2+i*4.283
    g.box([3.967,3.514,16.417],[x,1.769,-43.19],i%2?p.sky:p.pine,'iron',true)
    for(let j=-6;j<=6;j++)g.box([.118,3.433,16.518],[x+.281*j,1.76,-43.19],p.zinc,'iron')
    g.text(`0${i+1}`,[x,2.221,-34.885],1.53,.909,p.white)
  }
}

function parking(g:Block) {
  for(const x of [-43.7,1.58,50.57,91.49]) {
    const z=80.53
    for(const s of [-1,1]) {
      const u=x+s*1.081
      for(const j of [0,2.217,4.433])g.post(u,z-j,0,1.119,.061,p.alloy,'iron',6)
      for(const y of [.394,1.086])g.span([u,y,z],[u,y,z-4.483],.105,.096,p.tin,'iron',true)
    }
    g.box([2.338,.724,.139],[x,.786,z-4.469],p.teal,'coat',true)
    g.text('CARRELLI',[x,.791,z-4.382],1.936,.32,p.ivory)
    for(const s of [-1,1]) {
      const a=x+s*1.197
      g.post(a,z+.421,0,.858,.134,p.lemon,'coat',8,true)
      g.post(a,z+.421,.498,.166,.14,p.ink,'rubber',8)
    }
  }
  for(const x of [-81.2,-28.217,3.18,52.132,92.63])for(const z of [77.1,92.8,107.2]) {
    g.box([1.937,.194,.218],[x,.097,z],p.stone,'cement',true)
    for(const s of [-1,1])g.box([.369,.036,.223],[x+s*.659,.184,z],p.lemon)
  }
}

function suburb(g:Block) {
  // The perimeter blocks are static. Long apartment walls need only two
  // triangles per face, with their Rapier boxes left at full dimensions.
  for(const finish of ['cement','coat'] as const)g.batches.set(finish,new Batch())
  const windows=new Batch()
  const rand=randomSequence(5956)
  const branches=new Batch()
  const poplar=g.press.plate('Pioppi',289,414,(c,w,h)=>{
    const random=randomSequence(8466)
    c.fillStyle='#594637'
    c.fillRect(w*.483,52,w*.031,h-52)
    for(let i=0;i<78;i++) {
      const f=random(),a=(f**.8)*.721+.124
      const x=w*(.5+(random()-.5)*Math.sin(a*Math.PI)*.744)
      const z=h*a
      c.beginPath()
      c.strokeStyle='#594634'
      c.lineWidth=1.6
      c.moveTo(w*.5,z+51)
      c.lineTo(x,z)
      c.stroke()
      for(let j=0;j<68;j++) {
        const angle=random()*Math.PI*2,r=Math.sqrt(random())*32
        const hue=j<26?'#203f35':j%7===2?'#8a9b52':j%4===0?'#687a48':j%3===0?'#476337':'#335334'
        c.fillStyle=hue
        c.beginPath()
        c.ellipse(x+r*Math.sin(angle),z+r*Math.cos(angle)*1.13,1.87+random()*4,3.16+random()*8,angle,0,Math.PI*2)
        c.fill()
      }
    }
  },0)
  const grid=g.press.plate('Condomini',413,336,(c,w,h)=>{
    c.fillStyle='#b49b81'
    c.fillRect(0,0,w,h)
    for(let i=0;i<7;i++)for(let j=0;j<7;j++) {
      const x=8+i*59,y=11+j*48
      c.fillStyle='#504746'
      c.fillRect(x-1,y-2,41,33)
      c.fillStyle=rand()<.196?'#ffc477':'#33424d'
      c.fillRect(x+2,y,37,29)
      c.fillStyle='#685950'
      c.fillRect(x+16,y,2,30)
      c.fillStyle='#ceb99d'
      c.fillRect(x-3,y+29,45,5)
      c.fillStyle='#ceb99d61'
      c.fillRect(x,y,38,rand()*22)
    }
  },.368)
  for(const s of [-1,1]) {
    for(let i=0;i<10;i++) {
      const h=7.21+rand()**2*24.24
      const x=(i-4.5)*36.9,w=20.72+rand()*13.692,z=s*(174+rand()*32)
      g.box([w,h,18.471],[x,h/2,z],p.stone,'cement',true)
      g.box([w+.854,.581,19.294],[x,h,z],p.zinc)
      windows.polygon(rect([x,h*.518,z-s*9.257],scale(east,-s*(w-.49)),scale(up,h*.88)),p.white,1,grid.uv)
      if(i%3===0)g.box([5.15,2.163,4.76],[x-3.81,h+1.069,z],p.slab,'cement',true)
      const u=s*(151+rand()*12),a=(i-4.5)*31.2
      g.box([21.3,h*.61,26.67],[u,h*.305,a],p.stone,'cement',true)
      windows.polygon(rect([u-s*10.678,h*.337,a],scale(north,-s*25.745),scale(up,h*.481)),p.white,1,grid.uv)
    }
    for(let i=0;i<15;i++) {
      const x=s*(115.8+rand()*2.9),z=(i-7)*18.43
      const h=7.3+rand()*6.41
      g.pipe([x,0,z],[x,h*.624,z],.234,p.walnut,'timber',7,.085)
      g.surface.cylinder(.195,h*.65,[x,h*.325,z])
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3+i*.657,width=h*(.51+.067*Math.sin(i+j))
        const points=rect([x,h*.53,z],[width*Math.cos(angle),0,width*Math.sin(angle)],[-.162,h,0])
        branches.polygon(points,j%2?p.ivory:p.white,.92,poplar.uv)
      }
    }
  }
  windows.mesh(g.press.materials[grid.sheet],g.root,'Finestre',false)
  branches.mesh(g.press.materials[poplar.sheet],g.root,'Pioppi')
}

export function street(town:Estate,light:Lighting) {
  forecourt(town)
  town.block('Autorimessa',0,0,520,g=>{
    service(g,light)
    parking(g)
    streetlights(g,light)
  },12)
  town.block('Cintura urbana',0,0,792,suburb)
}
