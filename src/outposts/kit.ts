import type { XYZ } from '../world-contract'
import { plus, type Breakage, type Yard } from '../station/build'
import { amber, ash, ink, navy, safety, salt, } from '../station/finish'
import type { Graphics } from '../station/graphics'

export const seaGlass=0x70bdc7
export const red=0xbd4029
export const cream=0xf5ebd6
export const teak=0xb58452
export const darkOak=0x765034
export const teal=0x417c75
export const tau=Math.PI*2
export const radial=(r:number,y:number,theta:number):XYZ=>[Math.sin(theta)*r,y,Math.cos(theta)*r]
export const point=(p:XYZ)=>(x:number,y:number,z:number):XYZ=>plus(p,[x,y,z])
export const polar=(p:XYZ)=>(r:number,h:number,t:number):XYZ=>plus(p,radial(r,h,t))

// Each cabin has its own connected set of roof slabs, beams and window
// frames. No decorative walls are left standing when that frame gives way.
export function cabin(g:Yard,key:string,base:XYZ,w:number,d:number,wall:number,roof:number,trim:number) {
  const p=point(base),h=2.98
  const put=(size:XYZ,center:XYZ,material:Parameters<Breakage>[2],color:number,rotation?:XYZ) =>
    g.breakable(size,center,material,color,rotation,key)
  for(const s of [-1,1]) {
    const x=s*(w/2-.121)
    for(const f of [-1,1])put([.238,h,.238],p(x,h/2,f*(d*.5-.121)),'wood',trim)
    put([.171,h-.085,d-.512],p(x,h/2,0),'wood',wall)
    put([.27,.23,d+.56],p(x,h+.12,0),'wood',trim)
    put([w-.52,.22,.21],p(0,h+.116,s*(d/2-.12)),'wood',trim)
  }
  put([w-.52,h-.04,.153],p(0,h/2,-d*.5+.12),'wood',wall)
  const sideW=(w-2.43)*.5
  for(const s of [-1,1]) {
    const x=s*(sideW*.5+1),z=d*.5-.125
    put([.186,h,.236],p(s*.893,h*.5,z),'wood',trim)
    put([sideW-.05,.822,.148],p(x,.42,z),'wood',wall)
    put([sideW,.106,.315],p(x,.895,z),'wood',trim)
    put([sideW-.05,1.428,.09],p(x,1.676,z),'glass',seaGlass)
    put([sideW-.05,.56,.148],p(x,2.688,z),'wood',wall)
  }
  put([1.58,.57,.204],p(0,2.68,d/2-.116),'wood',trim)
  const angle=.336
  const half=w*.5+.47
  const length=half/Math.cos(angle)
  const rise=Math.tan(angle)*half
  for(const s of [-1,1]) {
    const x=s*half*.5,y=h+.282+rise*.5-.112
    const rot:XYZ=[0,0,-s*angle]
    put([length-.02,.163,d+.92],p(x,y,0),'steel',roof,rot)
    put([length,.215,.144],p(x,y-.025,d*.5+.55),'wood',trim,rot)
    put([.146,.21,d+1.12],p(s*(half+.094),y-rise*.5-.02,0),'wood',trim)
  }
  put([.234,.19,d+1.1],p(0,h+.263+rise,0),'steel',roof)
  put([w*.56,.469,.136],p(0,h+.403,d*.5-.12),'wood',wall)
}

export function marker(g:Yard,art:Graphics,origin:XYZ,title:string,id:string,tint=ink,width=4.7) {
  const p=point(origin)
  g.damage.section({role:'fixture',strength:1.75,hinge:origin,axis:[1,0,0],turn:1.49,seconds:.56},()=>{
    for(const s of [-1,1]) {
      const dx=s*(width*.5-.43)
      g.box([.129,2.39,.153],p(dx,1.195,0),navy,'iron',true)
      g.box([.33,.289,.38],p(dx,.144,0),ash,'cement')
    }
    g.box([width,1.4,.175],p(0,1.72,.094),tint,'coat',true)
    g.box([width+.092,.092,.247],p(0,2.45,.094),cream)
    g.box([width,.1,.036],p(0,1.088,.195),amber)
    g.box([width*.56,.094,.087],p(0,2.376,.204),salt,'lamp')
    art.mark(title,p(0,1.93,.19),width-.41,.46,salt)
    art.mark(id,p(-.31,1.386,.19),width*.68,.203,cream)
    art.mark('//',p(width*.5-.49,1.39,.19),.54,.26,amber)
    art.mark('#rust1',p(0,1.735,.204),width-.053,1.302,0xffffff)
    for(const s of [-1,1]) {
      const dx=s*(width*.5-.123)
      for(const h of [1.223,2.273])g.pipe(p(dx,h,.181),p(dx,h,.215),.033,ash,'iron',6)
    }
  })
}

export function crate(g:Yard,base:XYZ,key:string,count:number) {
  const p=point(base)
  for(let k=0;k<count;k++) {
    const n=k===0?0:k%2===1?1:-1
    const h=k<3?0:1
    g.breakable([1.1,1,1],p(n*1.12+h*.06,.51+h*1.008,0),'wood',k%2?teak:0xc99758,undefined,key)
  }
}

export function walkway(g:Yard,base:XYZ,w:number,d:number,height:number) {
  const p=point(base)
  const n=Math.ceil(d/.35)
  g.box([w-.08,.22,d],p(0,height-.189,0),darkOak,'timber',true)
  for(let i=0;i<n;i++) {
    const z=(i+.5)*d/n-d/2
    const color=[0xb99469,0xb2906a,0xc0a37a,0xa88258,0xb59a78][i%5]
    g.box([w+g.rand()*.053,.105,d/n-.012],p(0,height-.043,z),color,'timber')
    for(const s of [-1,1])g.box([.044,.012,.044],p(s*(w/2-.18),height+.014,z),ink,'iron')
  }
  for(const s of [-1,1]) {
    const x=s*(w/2-.157)
    g.box([.195,.292,d],p(x,height-.32,0),darkOak,'timber')
    const supports=Math.ceil(d/2.5)
    for(let i=0;i<=supports;i++) {
      const z=(d-.33)*(i/supports-.5)
      g.box([.218,height+.13,.212],p(x,height*.5-.07,z),darkOak,'timber',true)
    }
  }
}

export function pylon(g:Yard,x:number,y:number,z:number,h:number) {
  const p=point([x,y,z])
  g.damage.section({role:'fixture',strength:2,hinge:[x,y,z],axis:[0,0,1],turn:1.43,material:'wood'},()=>{
    g.pipe(p(0,-.07,0),p(0,h,0),.154,darkOak,'timber',9,.126)
    g.surface.cylinder(.15,h,p(0,h/2,0))
    for (let i=0;i<5;i++)g.post(x,z,y+h-.6+.072*i,.063,.151,teak,'timber',9)
    g.post(x,z,y+h,.15,.171,salt,'coat',9)
    g.post(x,z,y+h+.15,.086,.173,safety,'coat',9)
  })
}
