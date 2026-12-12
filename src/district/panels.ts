import { MeshStandardMaterial, RepeatWrapping } from 'three'
import type { Range } from '../station/destruction'
import { Batch, east, north, plus, rect, scale, up } from '../station/build'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import type { XYZ } from '../world-contract'
import { letter, paint as p, type Block, type Canvas, turn } from './estate'

const unit=256,cols=6,side=unit*cols
export const bay=3.24,storey=3.04
type Random=()=>number

function curtains(c:Canvas,x:number,y:number,w:number,h:number,r:Random) {
  const net=r()<.44,bleached=r()<.63
  const spread=w*(.16+r()*.4)
  c.fillStyle=bleached?'#ccbe9979':'#7b57437a'
  c.fillRect(x,y,spread,h)
  for(let i=0;i<spread;i+=3) {
    c.fillStyle=i%2?'#ede4ba25':'#20191139'
    c.fillRect(x+i,y,1+r()*2,h)
  }
  if(net) {
    c.fillStyle='#cacbc140'
    c.fillRect(x,y,w,h)
    for(let i=0;i<w;i+=4)c.fillRect(x+i,y,.44,h)
  }
  if(r()<.23) {
    for(let j=0;j<h*.73;j+=5) {
      c.fillStyle='#b9b8a6c1'
      c.fillRect(x,y+j,w,3.8)
      c.fillStyle='#434440c1'
      c.fillRect(x,y+j+3.8,w,.84)
    }
  }
}

function windowUnit(c:Canvas,light:Canvas,index:number,r:Random) {
  const type=index%cols
  const x=type===4?72:43,w=256-2*x,y=51,h=type===1?184:131
  const lit=r()<.31
  const sash=r()>.62?'#6c5948':r()>.5?'#cecdc2':'#9e9c90'
  // Painted-in recess and curtains behind outer sill and mullion geometry.
  c.fillStyle='#6b6860'
  c.fillRect(x-6,y-6,w+12,h+12)
  c.fillStyle='#383833'
  c.fillRect(x-4,y-4,w+8,h+8)
  const sky=c.createLinearGradient(0,y,0,y+h)
  sky.addColorStop(0,r()<.5?'#1f272a':'#25343b')
  sky.addColorStop(.64,r()<.5?'#425055':'#495357')
  sky.addColorStop(1,'#243339')
  c.fillStyle=sky
  c.fillRect(x,y,w,h)
  if(lit) {
    const warm=r()<.78,tone=warm?'#dbac72':'#a7c3b9'
    const luminous=light.createRadialGradient(x+w*.6,y+h*.32,1,x+w*.53,y+h*.39,w*.72)
    luminous.addColorStop(0,tone)
    luminous.addColorStop(.63,warm?'#a98150':'#79867a')
    luminous.addColorStop(1,warm?'#493320':'#323b46')
    light.fillStyle=luminous
    light.fillRect(x+4,y+4,w-8,h-8)
    const interior=randomSequence(3397+index)
    light.fillStyle='#0a0a0a59'
    light.fillRect(x+4,y+4,interior()*w*.49,h-8)
    light.fillRect(x+4,y+h-21,w-8,17)
    for(let i=0;i<43;i++){
      light.fillStyle=interior()<.5?'#e9d4ae15':'#412c1e19'
      light.fillRect(x+4+interior()*(w-8),y+4,interior()*3.2,h-8)
    }
  }
  const split=type===4?2:3
  for(let j=0;j<split;j++) {
    const cell=w/split,ax=x+cell*j
    if(r()<.82)curtains(c,ax+3,y+3,cell-6,h-6,r)
    if(r()<.32) {
      c.fillStyle='#1216165d'
      c.fillRect(ax+2,y+2,cell-4,h-4)
    }
    if(r()<.4) {
      const ph=7+r()*19
      c.fillStyle='#674637'
      c.fillRect(ax+9,y+h-14,13,12)
      for(let j=0;j<9;j++) {
        c.fillStyle='#2d392c'
        c.fillRect(ax+7+r()*16,y+h-10-ph*r(),r()*5,ph*.47)
      }
    }
  }
  c.strokeStyle=sash
  c.lineWidth=7
  c.strokeRect(x,y,w,h)
  for(let j=1;j<split;j++) {
    const ax=x+w*j/split
    c.fillStyle='#141b1c'
    c.fillRect(ax-5,y+4,10,h-8)
    c.fillStyle=sash
    c.fillRect(ax-3,y+1,6,h-2)
    if(lit) {
      light.fillStyle='#000'
      light.fillRect(ax-4,y,8,h)
    }
  }
  const cross=r()<.58
  if(cross||type===4) {
    c.fillStyle=sash
    c.fillRect(x,y+31,w,5)
    light.fillStyle='#000'
    light.fillRect(x,y+31,w,5)
  }
  c.fillStyle='#18191847'
  c.fillRect(x-4,y-4,w+6,10)
  c.fillRect(x-4,y-3,7,h)
  c.fillStyle='#37362fcc'
  c.fillRect(x-9,y+h+3,w+18,7)
  c.fillStyle='#c1beae'
  c.fillRect(x-10,y+h+2,w+19,3)
  for(let j=0;j<78;j++) {
    const dx=x+(r()>.5?w:0)+(r()-.5)*29
    c.fillStyle=r()<.5?'#6e391c2c':'#352f2623'
    c.fillRect(dx,y+h+10,1+r()*3,r()**2*53)
  }
}

function panel(c:Canvas,light:Canvas,index:number) {
  const r=randomSequence(5431+index*177)
  const pixels=c.createImageData(unit,unit)
  const type=index%cols
  for(let j=0;j<unit;j++)for(let i=0;i<unit;i++) {
    const k=(j*unit+i)*4
    const dew=Math.sin(i*.22)*Math.cos(j*.05)*5
    const v=207+dew+(r()-.5)*24-r()**31*79
    pixels.data[k]=v
    pixels.data[k+1]=v-2
    pixels.data[k+2]=v-9
    pixels.data[k+3]=255
  }
  c.putImageData(pixels,index%cols*unit,Math.floor(index/cols)*unit)
  if(type===2) {
    c.fillStyle='#8c441c44'
    for(let j=0;j<25;j++)for(let i=0;i<10;i++)c.fillRect(i*30-j%2*15,j*11,28.9,9.81)
  }
  for(let i=0;i<253;i++) {
    const x=r()*unit,y=r()*unit
    c.fillStyle=r()<.69?'#4b412e12':'#fff8df18'
    c.fillRect(x,y,1+r()**3*19,r()**2*76)
  }
  c.fillStyle='#453f3899'
  c.fillRect(0,0,4,unit)
  c.fillRect(0,0,unit,4)
  c.fillStyle='#f9f0d788'
  c.fillRect(4,4,unit,1.3)
  c.fillRect(4,4,1.3,unit)
  for(let n=0;n<6;n++) {
    const x=r()*unit
    for(let i=0;i<46;i++) {
      c.fillStyle='#4c412313'
      c.fillRect(x+r()*24,4,1.3+r()*2,r()**3*76)
    }
  }
  if(type!==5)windowUnit(c,light,index,r)
  for(let i=0;i<2;i++) {
    c.beginPath()
    c.strokeStyle='#4a433533'
    c.lineWidth=.85
    let x=r()*unit,y=0
    c.moveTo(x,y)
    for(let k=0;k<8;k++) {
      x+=r()*13-5
      y+=r()*7
      c.lineTo(x,y)
    }
    c.stroke()
  }
}

function front(a:XYZ,b:XYZ,depth:number,offset:number,height:number):XYZ {
  return plus(plus(a,scale(b,offset)),[b[2]*-depth,height,b[0]*depth])
}

function portal(g:Block,center:XYZ,axis:XYZ,id:number) {
  const pattern=g.press.plate(`Intercom ${id%3}`,254,284,(c,w,h)=>{
    const rand=randomSequence(45331+id)
    const col=['#566760','#5d6252','#45555b'][id%3]
    c.fillStyle='#414640'
    c.fillRect(0,0,w,h)
    c.fillStyle='#191f1e'
    c.fillRect(6,5,w-12,h-5)
    for(const dx of [13,129]) {
      c.fillStyle=col
      c.fillRect(dx,15,111,h-26)
      c.fillStyle='#22292a'
      c.fillRect(dx+9,21,92,87)
      c.fillStyle='#3c4847'
      c.fillRect(dx+14,24,82,77)
      for(let j=0;j<4;j++) {
        c.fillStyle='#1b2221'
        c.fillRect(dx+14,25+17*j,83,4)
        c.fillStyle='#45504d'
        c.fillRect(dx+15,24+17*j,81,1)
      }
      c.fillStyle='#252923'
      c.fillRect(dx+8,221,94,5)
      c.fillStyle='#87856d'
      c.fillRect(dx+8,221,93,2)
      c.fillStyle='#33362f'
      for(let i=0;i<237;i++)c.fillRect(dx+rand()*109,258+rand()*13,1+rand()*2.9,-(rand()**3)*16)
    }
    c.fillStyle='#aaa593'
    c.fillRect(144,143,6,36)
    c.fillStyle='#ccc5a4'
    c.fillRect(37,131,59,39)
    letter(c,'ПОДЪЕЗД',40,137,53,8,'#272b24')
    letter(c,String(id%3+1),58,149,14,15,'#272b24')
    c.fillStyle='#393e39'
    c.fillRect(211,153,22,32)
    for(let i=0;i<3;i++)for(let j=0;j<4;j++) {
      c.fillStyle='#b7b49e'
      c.fillRect(214+i*6,156+j*7,4,5)
    }
  },1.61)
  g.put(pattern,plus(center,[0,1.323,0]),2.431,2.597,0xffffff,axis)
  const size:XYZ=axis[0]?[3.09,.207,1.371]:[1.371,.207,3.09]
  g.box(size,front(center,axis,.583,0,2.715),p.slab,'cement',true)
  g.box(axis[0]?[.491,.298,.137]:[.137,.298,.491],front(center,axis,.03,1.356,1.377),p.blue,'iron')
}

function balcony(g:Block,center:XYZ,axis:XYZ,level:number,seed:number) {
  const pt=(x:number,y:number,z:number)=>front(center,axis,z,x,y)
  const beam=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number)=>{
    const size:XYZ=axis[0]?[w,h,d]:[d,h,w]
    g.box(size,pt(x,y,z),tint)
  }
  const paint=[0x777e70,0xb0a594,0x6a7b80,0x89908d,0x9a745d][seed%5]
  beam(0,-1.47,.56,3.06,.166,1.21,p.slab)
  beam(0,-.912,1.12,2.95,.968,.112,paint)
  beam(0,-.397,1.12,3,.076,.155,p.frame)
  for(const s of [-1,1]) {
    beam(s*1.447,-.901,.56,.117,.966,1.18,paint)
    beam(s*1.447,-.022,1.12,.071,2.94,.104,p.frame)
  }
  if(seed%4!==0) {
    beam(0,.521,1.103,2.89,1.77,.066,seed%2===0?0x465964:0x495252)
    for(let i=-1;i<=1;i++)beam(i*.731,.51,1.164,.061,1.79,.082,p.limestone)
    beam(0,1.06,1.16,2.93,.063,.078,p.limestone)
    for(const s of [-1,1])beam(s*1.447,.495,.56,.089,1.84,1.135,p.metal)
  } else if(level>1) {
    g.pipe(pt(-1.47,.7,.84),pt(1.47,.7,.84),.013,p.black,'iron',5)
    for(let k=0;k<3;k++) {
      const x=-1.24+k*.74
      const length=k===1?.93:.67
      const points=[pt(x,.7-length,.88),pt(x+.62,.72-length,.928),pt(x+.614,.708,.84),pt(x,.7,.84)]
      g.face(points,[0x948a7b,0x344351,0xa69b87][(seed+k)%3])
    }
  }
  for(let j=0;j<6;j++)beam(-1.24+j*.49,-.91,1.183,.044,.907,.028,p.frame)
}

export class Prefab {
  private material:MeshStandardMaterial
  constructor() {
    const sheet=paintContext(side),light=paintContext(side)
    for(let i=0;i<cols*cols;i++) {
      const x=i%cols*unit,y=Math.floor(i/cols)*unit
      for(const c of [sheet,light]) {
        c.save()
        c.translate(x,y)
        c.beginPath()
        c.rect(0,0,unit,unit)
        c.clip()
      }
      panel(sheet,light,i)
      light.restore()
      sheet.restore()
    }
    const map=textureOf(sheet,false),glow=textureOf(light,false)
    for(const t of [map,glow])t.wrapS=t.wrapT=RepeatWrapping
    this.material=new MeshStandardMaterial({map,emissiveMap:glow,
      emissive:0xffe6bc,emissiveIntensity:0,vertexColors:true,roughness:.83,metalness:.024})
  }
  update(night:number) {this.material.emissiveIntensity=Math.max(0,night-.19)*1.13}
  row(g:Block,buildings:number[][]) {
    const mesh=new Batch(),ranges:Range[]=[]
    for(const [x,z,nx,nz,levels,vintage] of buildings) {
      const w=nx*bay,d=nz*bay,h=levels*storey
      const tint=[0xe8dacb,0xc0beba,0xd7d5bb,0xbfb8ab,0xdad7cf,0xaeafa5][vintage%6]
      g.damage.section({role:'shed',strength:11.42,hinge:[x,.1,z],axis:[0,0,1],turn:.139,slide:[.83,-h*.64,.22],seconds:1.75,material:'concrete'},()=>{
        const from=mesh.pos.length
        for(const a of [east,north,scale(east,-1),scale(north,-1)]) {
          const plane=a[0]?d*.5:w*.5
          const count=a[0]?nx:nz
          const at=front([x,0,z],a,plane+.017,0,0)
          for(const [y,height] of [[.219,.438],[h-.092,.184]]) {
            const face=rect(plus(at,[0,y,0]),scale(a,count*bay),scale(up,height))
            mesh.polygon(face,p.granite,1,[.84,.01,.992,.01,.992,.15,.84,.15])
          }
          if(count>=7&&(Math.abs(x)<172&&Math.abs(z)<181)) {
            for(let k=2;k<count;k+=6)portal(g,front(at,a,.021,(k+.5-count*.5)*bay,0),a,vintage+Math.floor(k/6))
          }
          for(let k=0;k<count;k++)for(let j=0;j<levels;j++) {
            const row=(j+vintage+Math.floor(k/3)*3)%cols
            const u=(k+vintage)/cols,v=row/cols,t=1/cols
            const mid=front([x,0,z],a,plane,(k+.5-count*.5)*bay,(j+.5)*storey)
            mesh.polygon(rect(mid,scale(a,bay),scale(up,storey)),tint,1,[u,v,u+t,v,u+t,v+t,u,v+t])
          }
        }
        mesh.polygon(rect([x,h,z],[w,0,0],[0,0,-d]),p.granite,1,[.84,.01,.992,.01,.992,.15,.84,.15])
        ranges.push({part:g.damage.current,from,end:mesh.pos.length})
        g.surface.box([w,h,d],[x,h*.5,z])
      })
    }
    const draw=mesh.mesh(this.material,g.root,'Municipal housing')
    g.damage.bind(draw,ranges)
  }
  panelBlock(g:Block,x:number,z:number,bottom:number,nx:number,nz:number,levels:number,vintage:number,detailed=false) {
    const w=nx*bay,d=nz*bay,h=levels*storey
    const center:XYZ=[x,bottom,z]
    const group=g.damage.current
    const mesh=new Batch(detailed?g.damage:undefined)
    const rand=randomSequence(Math.round(x*11+z*193+vintage))
    const pool=[0xf1eddd,0xdedbcf,0xf5ebce,0xdbd6c6,0xc0caca,0xc9bab1,0xe8dac3]
    for(const a of [east,north,scale(east,-1),scale(north,-1)]) {
      const count=a[0]?nx:nz
      const plane=a[0]?d*.5:w*.5
      const run=count*bay
      const axis=front(center,a,plane,0,0)
      for(let i=0;i<count;i++) {
        const col=(i+vintage*2)%6
        const hasBalcony=count>5&&(col===1||(count>8&&col===2))
        const type=count<=5&&i!==1?5:hasBalcony?1:col===4?4:vintage%4===0?2:0
        const offset=(i+.5)*bay-run*.5
        for(let l=0;l<levels;l++) {
          const index=Math.floor(rand()*cols)*cols+type
          const u=index%cols/cols,v=1-(Math.floor(index/cols)+1)/cols
          const du=1/cols
          const tint=col===4?0xb9b7a3:rand()<.069?0xe2dfce:pool[vintage%pool.length]
          const mid=front(axis,a,0,offset,(l+.5)*storey)
          mesh.polygon(rect(mid,scale(a,bay),scale(up,storey)),tint,.938+rand()*.106,[u,v,u+du,v,u+du,v+du,u,v+du])
          if(detailed) {
            if(hasBalcony)balcony(g,mid,a,l,Math.floor(rand()*367))
            else if(type!==5) {
              g.span(front(mid,a,.065,-1.172,-.71),front(mid,a,.065,1.172,-.71),.226,.075,p.slab)
              if(rand()<.204) {
                const air=front(mid,a,.196,1.094,-1.012)
                g.box(a[0]?[.89,.567,.391]:[.391,.567,.89],air,p.limestone)
                g.pipe(front(air,a,.188,-.119,0),front(air,a,.21,-.119,0),.213,p.frame,'iron',10)
                for(let j=0;j<5;j++)g.span(front(air,a,.224,-.34,j*.063-.12),front(air,a,.224,.103,j*.063-.12),.022,.025,p.plaster)
              }
            }
          }
        }
        if(detailed&&i%5===0) {
          const base=front(axis,a,.123,offset-1.42,.09)
          g.pipe(base,plus(base,[0,h+.25,0]),.084,p.metal,'iron')
          for(let l=0;l<levels;l++)g.pipe(plus(base,[0,l*storey+.13,0]),plus(base,[0,l*storey+.22,0]),.113,p.frame,'iron',6)
        }
      }
    }
    const roof:XYZ=[x,bottom+h,z]
    const edge=rect(roof,[w,0,0],[0,0,-d])
    mesh.polygon(edge,p.granite,1,[.84,.01,.992,.01,.992,.15,.84,.15])
    const lower=rect(center,[w,0,0],[0,0,d])
    mesh.polygon(lower,p.metal,.7,[.84,.01,.992,.01,.992,.15,.84,.15])
    const draw=mesh.mesh(this.material,g.root,'Prefabricated housing')
    if(!detailed)g.damage.bind(draw,[{part:group,from:0,end:mesh.pos.length}])
    g.surface.box([w,h,d],[x,bottom+h*.5,z])
    if(detailed) {
      g.box([w+.5,.31,d+.49],plus(roof,[0,.09,0]),p.slab,'cement',true)
      for(let j=0;j<3;j++) {
        const px=x+w*(rand()-.5)*.784,pz=z+d*(rand()-.5)*.63
        g.box([2.62,1.68,1.824],[px,roof[1]+.94,pz],p.plaster,'cement',true)
        g.box([2.84,.19,2.02],[px,roof[1]+1.82,pz],p.frame,'iron')
      }
      const aerial=plus(roof,[.37,.15,-.14])
      g.pipe(aerial,plus(aerial,[0,4.73,0]),.061,p.frame,'iron',7)
      for(let n=0;n<6;n++) {
        const a=turn*n/6,l=.46+n*.11
        g.span(plus(aerial,[-l,3.14+n*.254,Math.sin(a)]),plus(aerial,[l,3.14+n*.254,-Math.sin(a)]),.031,.02,p.frame,'iron')
      }
    }
  }
}
