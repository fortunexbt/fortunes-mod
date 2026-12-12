import R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import type { XYZ } from '../world-contract'
import type { Bay } from './bay'
import { type Item, parts } from './catalog'
import { fracture } from './fracture'
import { quat, up, v, vec } from './kit'
import type { Stamp } from './placement'
import type { Piece, Spec } from './types'

type Add=(id:Item,x:number,y:number,z:number,r?:XYZ,fixed?:boolean,tint?:number)=>number
type Link=(a:number,b:number,type:'weld'|'axle',p:XYZ,q?:XYZ,internal?:boolean,axis?:XYZ)=>void

// A four-metre bay has a half-metre column at each corner and three metres
// of infill. One column plus one deck brings the next floor to exactly 3 m.
export function construction(item:Item,add:Add,link:Link){
  const window=(x:number,y:number,z:number,turn=0,fixed=false)=>{
    const frame=add('bayWindow',x,y,z,[0,turn,0],fixed)
    for(const side of [-1,1]){
      const u=x+side*.62*Math.cos(turn),w=z-side*.62*Math.sin(turn)
      const pane=add('bayGlass',u,y+.25,w,[0,turn,0],false,0x88cede)
      link(frame,pane,'weld',[u,y-.5,w])
    }
    return frame
  }
  const door=(x:number,y:number,z:number,turn=0,fixed=false)=>{
    const frame=add('bayArch',x,y,z,[0,turn,0],fixed)
    const leaf=add('bayLeaf',x,y-.25,z,[0,turn,0])
    link(frame,leaf,'axle',[x-.73*Math.cos(turn),y-.25,z+.73*Math.sin(turn)],undefined,false,[0,1,0])
    return frame
  }
  if(item==='bayWindow')return window(0,0,0,0,true)
  if(item==='bayDoor')return door(0,0,0,0,true)
  if(item!=='signalBox')return add(item,0,0,0,undefined,true)

  const deck=add('bayFloor',-1,-.125,-1.5)
  const roof=add('bayFloor',-1,2.875,-1.5)
  for(const z of [-3.25,.25]){
    const beam=add('bayBeam',-1,-.375,z)
    link(deck,beam,'weld',[-1,-.25,z])
    for(const x of [-2.75,.75]){
      const pier=add('bayPost',x,-1.625,z,undefined,true)
      const column=add('bayPost',x,1.375,z)
      link(pier,deck,'weld',[x,-.25,z])
      link(deck,column,'weld',[x,0,z])
      link(column,roof,'weld',[x,2.75,z])
    }
  }
  link(deck,window(-1,1.375,.25),'weld',[-1,0,.25])
  link(deck,window(-2.75,1.375,-1.5,-Math.PI/2),'weld',[-2.75,0,-1.5])
  link(deck,add('bayWall',-1,1.375,-3.25,[0,Math.PI,0]),'weld',[-1,0,-3.25])
  link(deck,door(.75,1.375,-1.5,Math.PI/2),'weld',[.75,0,-1.5])
  const balcony=add('bayLanding',2,-.125,-1.5)
  link(deck,balcony,'weld',[1,-.125,-1.5])
  link(balcony,add('bayRail',1.875,.5,-2.375),'weld',[2,0,-2.375])
  link(balcony,add('bayRail',2.875,.5,-1.375,[0,Math.PI/2,0]),'weld',[2.875,0,-1.5])
  // A pivot lets the foot of the stairs slide out when the piers give way.
  const stairs=add('bayStairs',2,-1,1.5)
  link(balcony,stairs,'axle',[2,-.075,-.5],undefined,false,[1,0,0])
}

type Block={at:XYZ;size:XYZ}
const doorway:Block[]=[
  {at:[-1.125,-.25,0],size:[.75,2.25,.25]},
  {at:[1.125,-.25,0],size:[.75,2.25,.25]},
  {at:[0,1.125,0],size:[3,.5,.25]},
]
const casement:Block[]=[
  {at:[0,-.9375,0],size:[3,.875,.25]},
  {at:[0,1.1875,0],size:[3,.375,.25]},
  {at:[-1.35,.25,0],size:[.3,1.5,.25]},
  {at:[1.35,.25,0],size:[.3,1.5,.25]},
  {at:[0,.25,0],size:[.08,1.5,.16]},
]
export const masonry=(id:Item)=>id==='bayArch'?doorway:id==='bayWindow'?casement:undefined
const volume=({size:[x,y,z]}:Block)=>x*y*z

export function buildingShapes(id:Item):[R.ColliderDesc,number][]|undefined{
  const blocks=masonry(id)
  if(blocks){
    const sum=blocks.reduce((s,b)=>s+volume(b),0)
    return blocks.map(b=>{
      const [x,y,z]=b.size
      return [R.ColliderDesc.cuboid(x/2,y/2,z/2).setTranslation(...b.at),volume(b)/sum]
    })
  }
  if(id==='bayStairs'){
    // A continuous incline prevents the walking capsule catching on the lip
    // of each tread, while keeping the space beneath the stair accessible.
    const prism=(width:number,corners:number[][])=>{
      const hull=R.ColliderDesc.convexHull(new Float32Array(corners.flatMap(([y,z])=>[-width/2,y,z,width/2,y,z])))
      if(!hull)throw new Error('Invalid stair profile')
      return hull
    }
    const rail=()=>prism(.085,[[-2,2],[-1,2],[2,-2],[1,-2]])
    return [
      [prism(2,[[-2,2],[-2,1.6],[.7,-2],[1,-2]]),.86],
      [rail().setTranslation(-.935,0,0),.07],
      [rail().setTranslation(.935,0,0),.07],
    ]
  }
}

// Cut only the solid courses of the frame. A shattered lintel must not
// produce a door-sized slab in the middle of the opening.
export function breakFrame(spec:Spec,hit:Vector3,seed:number,count:number){
  const blocks=spec.item==='bayStairs'?Array.from({length:count},(_,i):Block=>{
    const f=(i+.5)/count
    return {at:[0,-2+3*f,2-4*f],size:[2,.15,4/count]}
  }):masonry(spec.item)
  if(!blocks)return
  return blocks.flatMap((block,i)=>{
    const offset=vec(block.at)
    const n=Math.floor(count/blocks.length)+Number(i<count%blocks.length)
    return fracture(block.size,v(hit).sub(offset),spec.material,seed+i,n).map(f=>({
      ...f,center:vec(f.center).add(offset).toArray()
    }))
  })
}

export function driveDoor(joint:R.ImpulseJoint,open:boolean){
  const hinge=joint as R.RevoluteImpulseJoint
  hinge.setLimits(-.07,1.65)
  hinge.configureMotorPosition(open?1.56:0,80,16)
}

export function swingDoor(bay:Bay,p:Piece,open:boolean){
  for(const {joint,spec} of bay.ties.values()){
    if(!joint||spec.type!=='axle'||spec.b!==p.spec.id||bay.pieces.get(spec.a)?.spec.item!=='bayArch')continue
    driveDoor(joint,open)
    p.powered=open
    p.body.wakeUp()
    return true
  }
  return false
}

export const framePart=(item:Item)=>parts[item].category==='Construction'&&!parts[item].hidden&&item!=='signalBox'

// When the cursor is over the top of a corner column it cannot also
// point at the centre of the room. Carry the lower deck's centre upwards.
export function fitStorey(bay:Bay,stamp:Stamp){
  const {item,point,grid,rotation,design}=stamp
  const support=grid?.support
  if(!grid||!support||design||grid.normal.y<.999||v(up).applyQuaternion(rotation).y<.999)return
  const origin=support.body.translation()
  if(item==='bayPost'&&support.spec.item==='bayFloor'){
    const q=quat(support.body.rotation())
    const p=v(point).sub(origin).applyQuaternion(q.clone().invert())
    if(Math.min(Math.abs(p.x),Math.abs(p.z))<1.5)return
    p.x=Math.sign(p.x)*1.75
    p.z=Math.sign(p.z)*1.75
    point.copy(p.applyQuaternion(q).add(origin))
    grid.point.copy(point)
  }else if(item==='bayFloor'&&framePart(support.spec.item)){
    for(const {spec} of bay.ties.values()){
      if(spec.type!=='weld'||spec.a!==support.spec.id&&spec.b!==support.spec.id)continue
      const other=bay.pieces.get(spec.a===support.spec.id?spec.b:spec.a)
      if(other?.spec.item!=='bayFloor')continue
      const below=other.body.translation()
      if(Math.abs(origin.y-below.y-1.5)<.04&&Math.hypot(origin.x-below.x,origin.z-below.z)<2.6){
        point.set(below.x,point.y,below.z)
        return
      }
    }
  }
}

// Project the entire build onto the player's right vector so copying from
// a narrow post or a pane does not put the new building through the old one.
export function copySpan(bay:Bay,root:Piece,right:Vector3){
  let low=Infinity,high=-Infinity
  for(const {body,spec} of bay.assembly(root.spec.id,true,true)){
    const axis=v(right).applyQuaternion(quat(body.rotation()).invert())
    const [x,y,z]=spec.size
    const radius=(Math.abs(axis.x)*x+Math.abs(axis.y)*y+Math.abs(axis.z)*z)*.5
    const center=v(body.translation()).dot(right)
    low=Math.min(low,center-radius)
    high=Math.max(high,center+radius)
  }
  return high-low
}
