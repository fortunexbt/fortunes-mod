import { DoubleSide, MeshLambertMaterial } from 'three'
import type { Block, Canvas, Estate } from '../district/estate'
import { random, TAU } from '../scenery/noise'
import { Batch, plus, scale } from '../station/build'
import { paintContext, textureOf } from '../station/finish'
import type { XYZ } from '../world-contract'
import type { Illumination } from './lighting'
import { height, lake, paint as p } from './plan'

type Pine={x:number;z:number;h:number;near:boolean}

// A small branch atlas is also the source for faraway trees. The close
// spruces have their own tiered branches, trunks, shadows and radii.
function frond(seed:number,dusting:number) {
  const c=paintContext(512),rand=random(seed)
  c.lineCap='round'
  function shoot(x:number,y:number,a:number,b:number,w:number,color:string) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(a,b)
    c.strokeStyle=color
    c.lineWidth=w
    c.stroke()
  }
  shoot(256,510,245,24,17,'#382c25')
  const rows=21
  for(let i=0;i<rows;i++)for(const s of [-1,1]) {
    const t=i/rows,y=494-419*t,x=254+rand()*12
    const a=31+154*(1-t**1.5)*(.619+rand()*.484)
    const b=41+rand()*83
    const frost=rand()<dusting
    shoot(x,y,x+s*a,y-b,8,'#223932')
    for(let j=0;j<20;j++) {
      const t2=j/20,u=x+s*a*t2,v=y-b*t2
      const w=(49+rand()*36)*(1-.47*t2)
      const dx=s*w,dy=w*(rand()*1.84-.278)
      const tint=rand()<.42?'#30493c':'#233a31'
      shoot(u,v,u+dx,v-dy,8,tint)
      for(let k=0;k<8;k++) {
        const d=rand()
        shoot(u+dx*d,v-dy*d,u+dx*d+s*(rand()*14+5),v-dy*d-18*rand(),3,
          rand()<.15?'#667353':'#273f33')
      }
      if(!frost&&rand()>.111)continue
      const r=6+rand()*12
      shoot(u,v,u+dx*.74,v-dy*.74,r*1.72,'#879cac')
      shoot(u,v-r*.36,u+dx*.74,v-dy*.74-r*.36,r*1.42,rand()<.7?'#dce4e6':'#b8cbd3')
      shoot(u,v-r*.52,u+dx*.43,v-dy*.43-r*.52,r*.77,'#f1f0eb')
    }
  }
  return c
}

function treeArt(variants:Canvas[]) {
  const c=paintContext(512),rand=random(507)
  c.fillStyle='#594237'
  c.fillRect(251,16,10,496)
  c.fillStyle='#936846'
  c.fillRect(253,32,3,471)
  for(let i=0;i<57;i++) {
    const t=i/57
    const y=412-t*380+rand()*12
    const r=(.72+rand()*.62)*(165*(1-t)+26)
    const a=i%2===0?-1:1
    c.save()
    c.translate(255,y)
    c.rotate(a*(1.724+rand()*.631-.418*t))
    c.scale(a,1)
    c.drawImage(variants[i%5===0?1:0].canvas,-r*.184,-r,r*.447,r)
    c.restore()
  }
  return c
}

function card(batch:Batch,a:XYZ,b:XYZ,c:XYZ,d:XYZ,tone:number,shade:number) {
  batch.polygon([a,b,c],tone,shade,[0,0,1,0,1,1])
  batch.polygon([a,c,d],tone,shade,[0,0,1,1,0,1])
}

function trees(g:Block,stand:Pine[],sprays:MeshLambertMaterial[],outline:MeshLambertMaterial) {
  const batches=sprays.map(()=>new Batch(g.damage)),screen=new Batch(g.damage)
  const rand=random(9141+stand[0].x*31.7)
  for(const {x,z,h,near} of stand) {
    const y=height(x,z),twist=rand()*TAU
    const center:XYZ=[x,y-.221,z]
    const axis:XYZ=[Math.cos(twist),.04,Math.sin(twist)]
    g.damage.section({role:'palm',strength:.761+h*.123,hinge:center,axis,turn:1.518,material:'wood',
      seconds:.612+h*.053},()=>{
      const tint=rand()<.53?0xf9fcff:0xe9f1ea
      const angle=rand()*TAU
      const r=h*.019
      g.surface.cylinder(r,h*.89,[x,y+h*.418,z])
      if(!near) {
        const width=h*(.198+rand()*.114)
        for(let i=0;i<3;i++) {
          const a=angle+i*Math.PI/3
          const v:XYZ=[Math.cos(a)*width,0,Math.sin(a)*width]
          const top:XYZ=[x,y+h,z]
          card(screen,plus(center,v),plus(center,scale(v,-1)),plus(top,scale(v,-1)),plus(top,v),tint,.74+rand()*.274)
        }
        return
      }
      g.pipe([x,y-.764,z],[x,y+h*.976,z],r*1.127,p.cocoa,'timber',7,.031)
      const count=Math.floor(38+h*1.892)
      const spread=.246+rand()*.053
      for(let j=0;j<count;j++) {
        const t=j/count,a=angle+j*2.3999+rand()*.214
        const reach=h*(.128+(1-t)**.756)*spread*(.77+rand()*.314)
        const lean=reach*(.367+rand()*.47)
        const fall=(.543+rand()*.34-t*.83)*reach
        const st:XYZ=[x,y+h*(.218+t*.772),z]
        const en:XYZ=[x+reach*Math.cos(a),st[1]-fall,z+reach*Math.sin(a)]
        const side:XYZ=[-Math.sin(a)*lean,reach*(rand()-.5)*.622,Math.cos(a)*lean]
        const u=scale(side,-1)
        const shade=.631+.32*t+rand()*.172
        const batch=batches[rand()<.381?0:1]
        card(batch,plus(st,scale(side,.823)),plus(st,scale(u,.823)),plus(en,u),plus(en,side),tint,shade)
        if(j%3!==1) {
          const rise:XYZ=[side[0]*.37,reach*.414,side[2]*.37]
          card(batch,plus(st,rise),plus(st,scale(rise,-1)),plus(en,scale(rise,-.572)),plus(en,scale(rise,.572)),tint,shade)
        }
      }
    })
  }
  for(const [i,b] of batches.entries())if(!b.empty)b.mesh(sprays[i],g.root,'Silver fir · boughs')
  if(!screen.empty)screen.mesh(outline,g.root,'Treeline',false).receiveShadow=true
}

export function forest(town:Estate,light:Illumination) {
  const variants=[frond(816,.31),frond(55,.684)]
  const foliage=(canvas:Canvas)=>{
    const material=new MeshLambertMaterial({map:textureOf(canvas,false),vertexColors:true,
      side:DoubleSide,alphaTest:.416})
    material.forceSinglePass=true
    return material
  }
  const sprays=variants.map(foliage),outline=foliage(treeArt(variants))
  const positions:Pine[]=[]
  const rand=random(18842)
  for(const [x,z,h] of [
    [-21.64,68.61,12.88],[-18.853,72.58,8.513],[-21.643,73.43,6.486],
    [-49.8,72.86,14.55],[-48.48,69.01,8.24],[-55.44,65.35,12.72],
    [11.77,66.71,10.384],[14.79,68.86,6.756],[15.64,64.12,8.774],
    [30.61,74.18,13.43],[27.74,71.22,8.576],[64.69,71.73,11.44],[71.7,69.94,15.77],
    [-12.24,102.38,11.67],[12.361,105.6,13.72],[16.291,109.911,8.674],
    [-22.114,34.49,8.5],[-50.11,49.34,14.25],[-54.53,54.24,7.27],[-50.54,44.82,10.73],
    [-58.28,27.28,15.61],[33.97,21.73,9.96],[33.824,25.628,5.49],[75.36,26.681,13.467],
    [51.46,-230.16,11.741],[54.708,-235.839,7.36],[58.479,-238.283,10.38],
    [127.931,-227.253,12.479],[125.925,-231.487,8.176],[129.727,-232.893,15.238],
    [127.159,-199.471,11.468],[132.487,-197.187,7.246],[129.839,-191.446,14.671],
    [102.839,-265.912,14.31],[106.169,-259.381,10.427],[102.132,-257.018,6.434],
    [53.834,-268.253,13.139],[50.397,-270.441,8.838],[58.116,-267.63,9.847],
    [-61.817,-186.719,7.769],[-57.622,-187.906,5.18],[-48.913,-176.11,6.782],
  ])positions.push({x,z,h,near:true})
  const patches=[
    [-79,70,37,96,39],[-43,149,71,29,59],[59,157,72,37,73],[110,74,51,80,74],
    [90,-29,52,61,72],[92,-113,54,39,68],[-84,-40,41,89,85],
    [-158,22,44,178,78],[181,-36,45,163,112],[176,-223,22,67,51],
    [77,-313,121,26,125],[-126,-233,51,42,38],
  ]
  for(const [x,z,w,d,n] of patches)for(let i=0;i<n;i++) {
    const cx=x+(rand()*2-1)*w,cz=z+(rand()*2-1)*d
    if(lake(cx,cz)<1.056||cx> -64&&cx<80&&cz>20&&cz<128)continue
    if((cx<40&&cx>-56&&cz> -185&&cz<35)||cx>-117&&cx<0&&cz> -234&&cz< -179)continue
    const y=height(cx,cz)
    const slope=Math.hypot(height(cx+1,cz)-height(cx-1,cz),height(cx,cz+1)-height(cx,cz-1))
    if(slope>3.74||y>172+rand()*38)continue
    const h=(6.412+rand()**1.14*14.64)*(1-.267*y/220)
    if(positions.some(t=>(t.x-cx)**2+(t.z-cz)**2<Math.max(3.1,h*.197)**2))continue
    const near=cx> -93&&cx<100&&cz> -115&&cz<146&&slope<1.713
    positions.push({x:cx,z:cz,h,near})
  }
  const cells=new Map<string,Pine[]>()
  for(const q of positions) {
    light.contact(q.x,q.z,q.h*.381,q.h*.405,.71)
    const key=[Math.floor(q.x/136),Math.floor((q.z+42)/149)].join('/')
    const list=cells.get(key)??[]
    list.push(q)
    cells.set(key,list)
  }
  for(const list of cells.values()) {
    const x=list.reduce((v,t)=>v+t.x,0)/list.length,z=list.reduce((v,t)=>v+t.z,0)/list.length
    town.block('Abeti',x,z,608,g=>trees(g,list,sprays,outline),21)
  }
}
