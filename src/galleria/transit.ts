import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, Sphere, Vector3 } from 'three'
import type { Block, Estate } from '../district/estate'
import { stairs } from '../station/access'
import { plus } from '../station/build'
import type { XYZ } from '../world-contract'
import { rail } from './gallery'
import { level, paint as p } from './plan'
import { direction } from './signs'

const lanes=[-11.61,-9.074]
const count=30,cycle=count+2,run=12,pitch=run/count,stepHeight=level/count
const top=10.3,toe=top+run

function rampFrame(g:Block,x:number) {
  const lower:XYZ=[x,0,toe],upper:XYZ=[x,level,top]
  g.span(plus(lower,[0,-.415,0]),plus(upper,[0,-.415,0]),2.43,.326,p.graphite,'iron',true)
  for(const z of [toe+.66,top-.69]) {
    const y=z>toe?0:level
    g.box([2.412,.032,1.33],[x,y+.016,z],p.alloy,'iron')
    for(let i=-6;i<=6;i++)g.box([.046,.012,1.28],[x+i*.159,y+.039,z],p.zinc,'iron')
  }
  for(const s of [-1,1]) {
    const xx=x+s*1.081
    const a:XYZ=[xx,0,toe],b:XYZ=[xx,level,top]
    g.span(plus(a,[0,-.12,0]),plus(b,[0,-.12,0]),.292,.542,p.alloy,'iron')
    g.span(plus(a,[0,.184,0]),plus(b,[0,.184,0]),.315,.079,p.ice,'cold')
    g.face([a,b,plus(b,[0,.957,0]),plus(a,[0,.957,0])],p.mint,'lantern')
    g.span(plus(a,[0,.938,0]),plus(b,[0,.938,0]),.191,.129,p.ink,'rubber',true)
    g.span(plus(a,[0,.442,0]),plus(b,[0,.442,0]),.091,.12,p.teal,'coat',true)
    for(const end of [a,b]) {
      const [x,y,z]=end
      const k=z===toe?1:-1
      g.box([.26,.842,.918],[x,y+.442,z+k*.43],p.alloy,'iron',true)
      g.box([.294,.129,.888],[x,y+.956,z+k*.426],p.ink,'rubber')
      for(let i=0;i<5;i++){
        const point=(j:number):XYZ=>[x,y+.573+.38*Math.cos(j*Math.PI/5),z+k*(.84+.38*Math.sin(j*Math.PI/5))]
        g.span(point(i),point(i+1),.247,.118,p.ink,'rubber')
      }
      g.box([.154,.121,.052],[x,y+.557,z+k*.919],(x< -10.32)===(k>0)?p.mint:p.coral,'lamp')
    }
  }
}

function escalators(town:Estate) {
  const metal=new MeshStandardMaterial({roughness:.48,metalness:.46})
  const steps=new InstancedMesh(new BoxGeometry(1,1,1),metal,lanes.length*cycle*2)
  steps.name='Scale mobili · gradini'
  steps.receiveShadow=steps.castShadow=true
  steps.boundingSphere=new Sphere(new Vector3(-10.34,level*.5,16.3),9.2)
  const tread=new Color(p.zinc),lip=new Color(p.lemon)
  const m=new Matrix4()
  const tracks=lanes.flatMap((x,lane)=>Array.from({length:cycle},(_,i)=>{
    const at=i+cycle*lane
    steps.setColorAt(at*2,tread)
    steps.setColorAt(at*2+1,lip)
    const size:XYZ=[1.93,stepHeight+.015,pitch-.004]
    const move=town.surface.movingBoxes?.([{size,center:[0,0,0]}],1.22,'tread')
    const point=(time:number):XYZ=>{
      const t=(i+cycle+(lane?-1:1)*((time*1.72)%cycle))%cycle-1
      return [x,level*Math.min(1,Math.max(0,t/count))-size[1]/2,toe-t*pitch]
    }
    move?.(point(0),[0,0,0])
    if(!move)town.surface.box(size,point(0))
    return {move,point,size,at}
  }))
  town.root.add(steps)
  return {
    step(time:number) {
      for(const {point,move} of tracks)move?.(point(time),[0,0,0])
    },
    render(time:number) {
      for(const {point,size,at,move} of tracks) {
        const [x,y,z]=point(move?time:0)
        steps.setMatrixAt(at*2,m.makeScale(...size).setPosition(x,y,z))
        steps.setMatrixAt(at*2+1,m.makeScale(1.926,.012,.042).setPosition(x,y+size[1]*.5,z+.168))
      }
      steps.instanceMatrix.needsUpdate=true
    },
  }
}

export function transit(town:Estate) {
  town.block('Scale e ascensori',0,0,480,g=>{
    g.box([6.61,.42,4.3],[-10.695,level-.21,8.15],p.ivory,'cement',true)
    rail(g,[-14,level,6],[-7.39,level,6])
    rail(g,[-7.39,level,6],[-7.39,level,10.3])
    for(const x of lanes)rampFrame(g,x)
    for(const s of [-1,1]) {
      const z=s>0?42:-34
      stairs(g,[11,0,z-s*12.3],[11,level,z],3.89)
    }
    for(const x of [-12.44,-8.16])g.pipe([x,7.53,7.36],[x,level,7.36],.053,p.sea)
    direction(g,[-10.3,7.89,7.36],'←    CINEMA    ·    ARCADE',false,4.36)
  })
  return escalators(town)
}
