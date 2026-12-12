import { type CanvasTexture, MeshStandardMaterial } from 'three'
import type { XYZ } from '../world-contract'
import { Batch, east, north, rect, scale, up, type Yard } from './build'
import { amber, ink, paintContext, randomSequence, salt, textureOf } from './finish'

import { paintWear } from './wear'

type Ctx = CanvasRenderingContext2D
const black = '#252b2a'

export function sail(ctx:Ctx, x:number, y:number,w:number,h:number,fill:string) {
  ctx.fillStyle = fill
  for (let i=0;i<3;i++) {
    const left = x+w*i*.245
    ctx.beginPath()
    ctx.moveTo(left,y+h)
    ctx.lineTo(left+w*.21,y+h)
    ctx.lineTo(left+w*.49,y)
    ctx.lineTo(left+w*.28,y)
    ctx.closePath()
    ctx.fill()
  }
}

export function print(ctx:Ctx,msg:string,x:number,y:number,w:number,h:number,fill:string) {
  ctx.save()
  ctx.font = '900 100px "Barlow Condensed", "Arial Black", Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = fill
  const metrics = ctx.measureText(msg)
  const ht = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent || 72
  ctx.translate(x,y+h)
  ctx.transform((w-h*.16)/Math.max(metrics.width,1),0,-.16*h/ht,h/ht,0,0)
  ctx.fillText(msg,0,-metrics.actualBoundingBoxDescent)
  ctx.restore()
}

function picture(kind:string,ctx:Ctx,w:number,h:number) {
  ctx.fillStyle = '#fff'
  if (kind.startsWith('#') || kind.startsWith('@')) paintWear(ctx,kind,w,h)
  else if (kind==='//') sail(ctx,0,0,w,h,'white')
  else if (kind==='arrow') {
    ctx.beginPath()
    ctx.moveTo(0,h)
    ctx.lineTo(w*.5,0)
    ctx.lineTo(w,h)
    ctx.lineTo(w*.5,h*.54)
    ctx.closePath()
    ctx.fill()
  } else if (kind==='hazard') {
    ctx.fillStyle = black
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle = '#e3ad3d'
    const stripe = w/8
    for (let n=-1;n<9;n++) {
      const x = n*stripe
      ctx.beginPath()
      ctx.moveTo(x,h)
      ctx.lineTo(x+.5*stripe,h)
      ctx.lineTo(x+stripe,0)
      ctx.lineTo(x+stripe*.5,0)
      ctx.closePath()
      ctx.fill()
    }
  } else if (kind==='warning') {
    ctx.fillStyle='#e9b33f'
    ctx.beginPath()
    ctx.moveTo(w/2,0)
    ctx.lineTo(w,h)
    ctx.lineTo(0,h)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle=black
    ctx.fillRect(w*.45,h*.31,w*.1,h*.36)
    ctx.fillRect(w*.45,h*.74,w*.1,h*.1)
  } else if (kind==='grate') {
    ctx.fillStyle = '#15232c'
    ctx.fillRect(0,0,w,h)
    for (let i=0;i<32;i++) {
      ctx.fillStyle='#738388'
      ctx.fillRect(w*i/32,0,w*.011,h)
      ctx.fillStyle='#b4c3bf'
      ctx.fillRect(w*i/32,0,1.5,h)
    }
    ctx.fillStyle='#425661'
    for(let i=0;i<=3;i++) ctx.fillRect(0,h*i/3-2,w,4)
  } else print(ctx,kind,0,0,w,h,'white')
}

type Area = {page: Batch, uv: number[]}

// One shared sheet keeps painted warnings and racing graphics crisp without
// a draw call per sign. Regenerate after the embedded font has loaded.
export class Graphics {
  constructor(private yard:Yard,private side=2048){}
  private pages: {ctx:Ctx, batch:Batch, weather:Batch, map:CanvasTexture}[]=[]
  private areas = new Map<string,Area>()
  private commands: (()=>void)[]=[]
  private x=0
  private y=0
  private row=0

  private region(key:string,aspect:number) {
    const side=this.side
    const found = this.areas.get(key)
    if (found) return found
    const detail=key.startsWith('#')||key.startsWith('@')
    const width = Math.min(672, Math.max(detail?322:100, Math.round((detail?216:100)*aspect)))
    const height = Math.min(240,Math.round(width/aspect))
    const gap = 6, w = width+2*gap,h = height+2*gap
    if (this.x+w>side) {
      this.y += this.row
      this.x=this.row=0
    }
    if (this.pages.length===0 || this.y+h>side) {
      const ctx = paintContext(side)
      this.pages.push({ctx,batch:new Batch(this.yard.damage),weather:new Batch(this.yard.damage),map:textureOf(ctx,false)})
      this.x=this.y=this.row=0
    }
    const {ctx,batch,weather} = this.pages[this.pages.length-1]
    const x = this.x+gap, y = this.y+gap
    this.x+=w
    this.row=Math.max(this.row,h)
    const draw = () => {
      ctx.save()
      ctx.translate(x,y)
      ctx.clearRect(-gap,-gap,w,h)
      ctx.beginPath()
      ctx.rect(0,0,width,height)
      ctx.clip()
      picture(key,ctx,width,height)
      if (key !== 'grate') {
        const rand = randomSequence(x*31+y)
        ctx.globalCompositeOperation = 'destination-out'
        for(let i=0;i<width*height/(detail?48:32);i++) {
          ctx.fillStyle=`rgba(0,0,0,${rand()*.93})`
          ctx.fillRect(rand()*width,rand()*height,rand()*2.2,rand()*1.8)
        }
        // Flakes lift from the edges in groups, along the direction of wear.
        for(let i=0;i<width*height/(key==='hazard'?335:1070);i++) {
          const cx=rand()*width,cy=rand()*height
          const length=3+rand()**2*18
          for(let j=0;j<21;j++) {
            ctx.fillStyle=`rgba(0,0,0,${.24+rand()*.76})`
            ctx.fillRect(cx+(rand()-.5)*length,cy+(rand()-.5)*4,1+rand()*3,.33+rand()*1.7)
          }
        }
      }
      ctx.restore()
    }
    draw()
    this.commands.push(draw)
    const u0 = x/side,u1 = (x+width)/side,v0=1-(y+height)/side,v1=1-y/side
    const value = {page:key.startsWith('#')?weather:batch, uv:[u0,v0,u1,v0,u1,v1,u0,v1]}
    this.areas.set(key,value)
    return value
  }

  mark(key:string,p:XYZ,w:number,h:number,color=salt,x:XYZ=east,y:XYZ=up) {
    const {page,uv} = this.region(key,w/h)
    page.polygon(rect(p,scale(x,w),scale(y,h)),color,1,uv)
  }
  west(key:string,p:XYZ,w:number,h:number,color=salt) {
    this.mark(key,p,w,h,color,[0,0,1])
  }
  east(key:string,p:XYZ,w:number,h:number,color=salt) {
    this.mark(key,p,w,h,color,north)
  }
  ground(key:string,x:number,z:number,w:number,d:number,color=ink) {
    this.mark(key,[x,.012,z],w,d,color,east,north)
  }
  badge(g:Yard,p:XYZ,copy:string) {
    const [x,y,z] = p
    g.box([1.26,.48,.034],p,ink)
    this.mark('warning',[x-.4,y,z+.024],.32,.29,0xffffff)
    this.mark(copy,[x+.18,y,z+.024],.69,.13,amber)
  }

  bake(g:Yard) {
    for (const {batch,weather,map} of this.pages) {
      const material = new MeshStandardMaterial({map,alphaTest:.32,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,roughness:.71})
      const m = batch.mesh(material,g.root,'Enamel ∙ wayfinding',false)
      m.receiveShadow = true
      if(!weather.empty) {
        const washed = new MeshStandardMaterial({map,alphaTest:.016,transparent:true,depthWrite:false,vertexColors:true,
          polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,roughness:.92})
        weather.mesh(washed,g.root,'Salt, runoff and paint',false).receiveShadow=true
      }
    }
    if (!document.fonts.check('900 100px "Barlow Condensed"')) {
      document.fonts.ready.then(()=>{
        for(const draw of this.commands)draw()
        this.pages.forEach(p=>{p.map.needsUpdate=true})
      })
    }
  }
}
