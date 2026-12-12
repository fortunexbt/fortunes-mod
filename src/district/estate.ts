import { Box3, Group, Mesh, MeshStandardMaterial, type Vector3 } from 'three'
import type { Item } from '../sim/catalog'
import type { Site } from '../sim/routes'
import { Batch, east, north, rect, scale, up, Yard, type Breakage } from '../station/build'
import type { Collapse } from '../station/destruction'
import { finishes, paintContext, randomSequence, textureOf } from '../station/finish'
import type { Station } from '../station'
import type { Surface, XYZ } from '../world-contract'
import { NightLights } from './lighting'

export const sites:Site[]=[
  {name:'Novy Dvor',pos:[0,.92,25],yaw:0,pitch:.016,short:'The district square',kind:'Shops · Tram wires'},
  {name:'Market',pos:[-30,.92,15],yaw:0,pitch:.113,short:'Last orders',kind:'Groceries · Glass'},
  {name:'Block 17',pos:[24,.92,17],yaw:0,pitch:.184,short:'Court entrance',kind:'Flats · Stairwell'},
  {name:'Baths',pos:[87,.92,17],yaw:0,pitch:.051,short:'On winter hours',kind:'Empty pool · Diving'},
  {name:'Building site',pos:[-70,.92,-72],yaw:0,pitch:.176,short:'Unfinished annex',kind:'Scaffolds · Demolition'},
  {name:'Sports field',pos:[-112,.92,65],yaw:0,pitch:0,short:'Five a side',kind:'Grass · Open space'},
  {name:'Motor pool',pos:[0,.92,43],yaw:Math.PI,pitch:-.032,short:'Lower level',kind:'Parking · Ramps'},
  {name:'North viaduct',pos:[0,.92,-27],yaw:0,pitch:.02,short:'Bridge works',kind:'Driving · Long jump'},
]

export type DistrictProp = {item:Item;pos:XYZ;yaw?:number;tint?:number}
export interface District extends Station {
  sites: Site[]
  props: DistrictProp[]
  chart():HTMLCanvasElement
  weather(rain:number,strobe:number):void
  wake(point:Vector3,power:number):void
}

export const paint={
  limestone:0xddd6c2, plaster:0xc2bdb2, bone:0xf4edda, slab:0x9b9b93,
  granite:0x575958, black:0x262724, metal:0x60696a, frame:0x414544,
  green:0x536e60, turquoise:0x517975, rust:0x88442b, oxide:0x922f25,
  ochre:0xd9a34b, brown:0x786146, faded:0xb45c45, blue:0x455b67,
  pane:0x7899a1, olive:0x858759, cream:0xf4e7be, brick:0x99533c,
}
export const turn=Math.PI*2
export type Canvas=CanvasRenderingContext2D
export type Draw=(ctx:Canvas,w:number,h:number)=>void

export function letter(c:Canvas,title:string,x:number,y:number,w:number,h:number,color:string,font='bold 100px Arial') {
  c.save()
  c.font=font
  c.textAlign='left'
  c.textBaseline='alphabetic'
  c.fillStyle=color
  const metrics=c.measureText(title)
  const ht=metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent||74
  c.translate(x,y+h)
  c.scale(w/Math.max(1,metrics.width),h/ht)
  c.fillText(title,0,-metrics.actualBoundingBoxDescent)
  c.restore()
}

type Print={sheet:number,uv:number[]}
const side=2048
// Share original hand-painted marks between blocks. A single page contains
// many doors, enamel signs and notices at their individual print sizes.
export class Press {
  private sheets:Canvas[]=[]
  private plates=new Map<string,Print>()
  private x=0
  private y=0
  private row=0
  materials:MeshStandardMaterial[]=[]
  plate(key:string,w:number,h:number,draw:Draw,wear=1) {
    const found=this.plates.get(key)
    if(found)return found
    const gap=6
    w=Math.min(side-gap*2,Math.ceil(w))
    h=Math.min(side-gap*2,Math.ceil(h))
    if(this.x+w+2*gap>side) {
      this.y+=this.row
      this.row=this.x=0
    }
    if(!this.sheets.length||this.y+2*gap+h>side) {
      const c=paintContext(side)
      this.sheets.push(c)
      this.materials.push(new MeshStandardMaterial({map:textureOf(c,false),vertexColors:true,roughness:.82,
        alphaTest:.39,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}))
      this.x=this.y=this.row=0
    }
    const sheet=this.sheets.length-1,c=this.sheets[sheet],x=this.x+gap,y=this.y+gap
    this.x+=w+2*gap
    this.row=Math.max(this.row,h+2*gap)
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    draw(c,w,h)
    if(wear>0) {
      const rand=randomSequence(439*sheet+x+y)
      for(let i=0;i<w*h*wear/163;i++) {
        c.fillStyle=rand()<.38?'#ede5c531':'#463d2e27'
        c.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()**3*16)
      }
      c.globalCompositeOperation='destination-out'
      for(let i=0;i<w*h*wear/1084;i++) {
        const a=rand()*w,b=rand()*h
        for(let k=0;k<8;k++) {
          c.fillStyle='#000000ae'
          c.fillRect(a+rand()*7,b+rand()*4,rand()*4,rand()*2.2)
        }
      }
    }
    c.restore()
    const u=x/side,r=(x+w)/side,top=1-y/side,b=1-(y+h)/side
    const plate={sheet,uv:[u,b,r,b,r,top,u,top]}
    this.plates.set(key,plate)
    return plate
  }
  type(title:string,aspect:number) {
    return this.plate(`type ${title}`,Math.min(690,Math.max(124,aspect*110)),114,(c,w,h)=>{
      letter(c,title,2,2,w-4,h-4,'white')
    },.43)
  }
}

export class Block extends Yard {
  private printRuns=new Map<number,Batch>()
  constructor(surface:Surface,breakable:Breakage,materials:ReturnType<typeof finishes>,readonly press:Press,private lights:NightLights) {
    super(surface,breakable,materials)
  }
  glow(x:number,z:number,rx:number,rz:number,sodium=false) {
    this.lights.add(this.damage.current,x,z,rx,rz,sodium)
  }
  put(print:Print,p:XYZ,w:number,h:number,tint:number=0xffffff,x:XYZ=east,y:XYZ=up) {
    let run=this.printRuns.get(print.sheet)
    if(!run) {
      run=new Batch(this.damage)
      this.printRuns.set(print.sheet,run)
    }
    run.polygon(rect(p,scale(x,w),scale(y,h)),tint,1,print.uv)
  }
  text(title:string,p:XYZ,w:number,h:number,tint=paint.bone,x:XYZ=east,y:XYZ=up) {
    this.put(this.press.type(title,w/h),p,w,h,tint,x,y)
  }
  ground(title:string,x:number,z:number,w:number,d:number,tint=paint.bone) {
    this.text(title,[x,.018,z],w,d,tint,east,north)
  }
  finish(name:string) {
    this.root.name=name
    this.bake(name)
    for(const [page,batch] of this.printRuns) {
      const m=batch.mesh(this.press.materials[page],this.root,`${name} · print`,false)
      m.receiveShadow=true
    }
    this.printRuns.clear()
    this.batches.clear()
  }
}

export class Estate {
  root=new Group()
  readonly lights=new NightLights()
  readonly press=new Press()
  readonly materials=finishes()
  readonly props:DistrictProp[]=[]
  readonly zones:{g:Block;x:number;z:number;range:number;reach:Box3}[]=[]
  readonly plans:{x:number;z:number;w:number;d:number;kind:string}[]=[]
  constructor(readonly surface:Surface,readonly breakable:Breakage,readonly collapse?:Collapse) {
    this.root.name='Новый Двор'
    this.materials.iron.roughness=.69
    this.materials.iron.metalness=.45
    this.materials.window.envMapIntensity=1.09
    this.materials.window.roughness=.31
  }
  plan(x:number,z:number,w:number,d:number,kind='building') {
    this.plans.push({x,z,w,d,kind})
  }
  block(name:string,x:number,z:number,range:number,build:(g:Block)=>void,fallRadius=8) {
    const g=new Block(this.surface,this.breakable,this.materials,this.press,this.lights)
    g.damage.collapse=this.collapse
    build(g)
    g.finish(name)
    // Large moving landmarks have their own transforms. Reserve extra
    // frustum space only for motion baked into shared vertex buffers.
    g.root.traverse(m=>{
      if(!(m instanceof Mesh))return
      m.geometry.computeBoundingSphere()
      m.geometry.boundingSphere.radius+=m.parent===g.root?fallRadius:.46
    })
    // Padding by height retains contacts after tall sections topple.
    const reach=new Box3().setFromObject(g.root)
    reach.expandByScalar(Math.max(6,reach.max.y+4))
    this.zones.push({g,x,z,range,reach})
    this.root.add(g.root)
  }
  prop(item:Item,pos:XYZ,yaw=0,tint?:number) {
    this.props.push({item,pos,yaw,tint})
  }
  tick(dt:number,eye:Vector3,night:number) {
    for(const {g,x,z,range} of this.zones) {
      g.root.visible=(x-eye.x)**2+(z-eye.z)**2<=range*range
      g.damage.update(dt)
    }
    this.lights.tick(night)
    this.materials.lamp.color.setHex(0xffe6bc).multiplyScalar(.82+night*5.12)
    this.materials.cold.color.setHex(0xd3f5eb).multiplyScalar(.86+night*2.7)
    this.materials.red.color.setHex(0xe06445).multiplyScalar(.7+night*4.83)
  }
}
