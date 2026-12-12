import { plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { type Block, type Estate, paint as p, letter } from './estate'
import { bench } from './street'

function goal(g:Block,x:number,z:number,side:number) {
  g.damage.section({role:'fixture',strength:1.75,hinge:[x,.067,z],axis:[1,0,0],turn:-1.417*side},()=>{
    for(const s of [-1,1]) {
      const px=x+s*3.651
      g.post(px,z,0,2.411,.075,p.limestone,'coat',10,true)
      g.span([px,.079,z],[px,.079,z+side*1.912],.083,.081,p.green,'iron')
      g.pipe([px,.08,z+side*1.91],[px,2.434,z],.05,p.green,'iron',7)
      for(let j=1;j<5;j++)g.post(px,z,.53*j,.226,.083,p.oxide,'coat',9)
    }
    g.pipe([x-3.714,2.393,z],[x+3.717,2.393,z],.079,p.limestone,'iron',9)
    g.surface.box([7.413,.156,.154],[x,2.393,z])
    const pt=(i:number,j:number):XYZ=>{
      const t=i/24,f=j/6
      const tear=Math.max(0,1-Math.abs(t-.45)*3.21)
      const wave=(Math.sin(t*7.71)*.135+Math.sin(i*3.012)*.047)*f
      const droop=f*(1-f)*Math.sin(t*Math.PI)*.66
      return [
        x-3.651+7.302*t+wave+tear*(t<.45?-.51:.49)*f,
        Math.max(.028,2.39-2.293*f-droop-tear*f*.47+wave*.44),
        z+side*(f*1.866+Math.sin(t*Math.PI)*.12+wave+droop),
      ]
    }
    for(let i=0;i<24;i++)for(let j=0;j<6;j++) {
      if(j>=2+(i<10?1:0)+(i%3===0?1:0)&&i>6&&i<17)continue
      const a=pt(i,j)
      g.pipe(a,pt(i+1,j),.008,0x706f5a,'timber',4,.008,false)
      g.pipe(a,pt(i,j+1),.007,0x656350,'timber',4,.007,false)
    }
  })
}

function scoreboard(g:Block) {
  const x=-126.4,z=-.35
  g.damage.section({role:'fixture',strength:1.751,hinge:[x,.13,z],axis:[1,0,0],turn:1.522},()=>{
    for(const d of [-2.496,2.496])g.post(x+d,z,0,5.691,.121,p.rust,'iron',9,true)
    g.box([8.18,3.051,.514],[x,4.291,z],p.granite,'iron',true)
    g.box([8.421,.167,.932],[x,5.836,z],p.slab,'iron')
    const board=g.press.plate('Sports board',738,265,(c,w,h)=>{
      c.fillStyle='#28342f'
      c.fillRect(0,0,w,h)
      c.strokeStyle='#ccceb5'
      c.lineWidth=4
      c.strokeRect(8,8,w-16,h-16)
      letter(c,'ХОЗЯЕВА',31,31,213,39,'#d7d4be')
      letter(c,'ГОСТИ',512,31,183,39,'#d7d4be')
      for(let j=0;j<2;j++) {
        const col=55+j*464
        c.fillStyle='#161d1b'
        c.fillRect(col,86,159,153)
        letter(c,'0',col+31,94,97,135,'#d4cda9')
        c.fillStyle='#1b1d1b'
        c.fillRect(col,156,159,5)
      }
      letter(c,'89',308,84,119,89,'#d69951')
      letter(c,'МИН.',315,192,109,24,'#c7c7b2')
    },1.2)
    g.put(board,[x,4.292,z+.273],8.023,2.95)
  })
}

function stands(g:Block) {
  for(const s of [-1,1]) {
    const z=31+s*10.67
    const name=s>0?'South stand':'North stand'
    for(let i=0;i<3;i++) {
      const x=-136.72-i*1.068,y=.38+i*.39
      for(const k of [-1,0,1]) {
        g.breakable([.729,y,.327],[x,y*.51,z+7.068*k],'steel',p.green,undefined,name)
      }
      for(const q of [-1,1]) {
        g.breakable([.763,.121,7.806],[x,y+.074,z+q*3.917],'wood',i%2?p.green:0x9b8161,undefined,name)
        g.breakable([.071,.526,7.766],[x-.394,y+.32,z+q*3.917],'wood',i%2?0x81634b:p.turquoise,undefined,name)
      }
    }
  }
}

function bars(g:Block) {
  const at=(z:number,h:number,x=0):XYZ=>[-85.128+x,h,z]
  for(let i=0;i<3;i++) {
    const z=5.82+i*4.027
    const a=at(z,.04)
    g.damage.section({role:'fixture',strength:1.372,hinge:a,axis:[0,0,1],turn:1.454},()=>{
      const h=1.808+.302*i
      for(const s of [-1,1]) {
        g.pipe(at(z,0,s*.899),at(z,h,s*.899),.048,p.green,'iron',8)
        g.surface.cylinder(.051,h,at(z,h*.5,s*.899))
      }
      g.pipe(at(z,h,-.971),at(z,h,.971),.044,p.ochre,'iron',9)
      g.surface.box([1.93,.079,.077],at(z,h))
      for(const s of [-1,1])g.box([.276,.213,.279],plus(a,[s*.897,0,0]),p.slab,'cement')
    })
  }
}

export function pitch(city:Estate) {
  city.block('Sports ground',-112,31,373,g=>{
    for(const s of [-1,1])goal(g,-112,31.3+29.85*s,s)
    stands(g)
    scoreboard(g)
    bars(g)
    for(const z of [21.64,34.672,48.36])bench(g,-86.42,z)
  })
  city.prop('ball',[-112,.674,31.3])
  city.prop('football',[-108.52,.184,27.846])
  city.prop('football',[-87.049,.183,33.781])
  city.prop('melon',[-110.009,.193,31.66])
  city.prop('bottle',[-86.34,.71,34.684])
}
