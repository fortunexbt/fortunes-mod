import { construction } from './construction'
import { type Anatomy, skeleton, jointPosition, centers, paired, pivots, anatomy } from './people'
import { type Quaternion, Vector3 } from 'three'
import { type Item, parts } from './catalog'
import { type Bay, RUBBLE_LIMIT, TIE_LIMIT } from './bay'
import type { Join, Piece, Tie } from './types'
import type { XYZ } from '../world-contract'
import { heading, quat, rotation, up, v, vec, right } from './kit'

export interface Component {
  item:Item
  position:Vector3
  orientation:Quaternion
  human?:Omit<Anatomy,'actor'>
  fixed?:boolean
  tint?:number
}
type Joint={a:number;b:number;type:Join;anchor:Vector3;other:Vector3;internal:boolean;axis?:Vector3}

export function assembly(id: Item,tint?:number) {
  const members:Component[]=[],joints:Joint[]=[]
  const add=(item:Item,x:number,y:number,z:number,r?:XYZ,fixed?:boolean,color=tint)=>{
    members.push({item,position:new Vector3(x,y,z),orientation:rotation(r),fixed,tint:color})
    return members.length-1
  }
  const link=(a:number,b:number,type:Join,p:XYZ,q=p,internal=false,axis?:XYZ)=>{
    joints.push({a,b,type,anchor:vec(p),other:vec(q),internal,axis:axis&&vec(axis)})
  }
  if(parts[id].category==='Construction')construction(id,add,link)
  else switch(id){
    case 'auditor':
    case 'foreman':{
      const positions=new Map<string,number>()
      for(const {bone,side} of skeleton){
        const index=add(bone==='head'?id==='auditor'?'auditHead':'workerHead':'limb',...centers(bone,side))
        members[index].human={bone,side,job:id}
        positions.set(bone+side,index)
        const pivot=pivots[bone]
        if(!pivot)continue
        const base=positions.get(pivot.from+(paired(pivot.from)?side:1))
        if(base===undefined)throw new Error(`Missing parent ${pivot.from} for ${bone}`)
        link(base,index,pivot.hinge?'axle':'socket',jointPosition(bone,side),undefined,true)
      }
      break
    }
    case 'freight':{
      add('pallet',0,-.31,0)
      for(const z of [-.293,.293])for(const x of [-.335,.335])add('carton',x,.105,z)
      break
    }
    case 'broadcast':{
      const desk=add('desk',0,-.308,0)
      const camera=add('camera',-.544,.316,.012,[0,-.389,0])
      const tv=add('television',.263,.394,.033)
      link(desk,camera,'weld',[-.544,.085,.065])
      link(desk,tv,'weld',[.263,.085,.033])
      break
    }
    case 'overtime':{
      const desk=add('desk',0,-.213,0)
      const writer=add('typewriter',0,.345,.015)
      const button=add('switchbox',-.56,.293,.012)
      const clock=add('timer',.56,.391,.015)
      for(const i of [button,clock,writer])link(desk,i,'weld',[members[i].position.x,.18,.015])
      link(button,clock,'wire',[-.494,.31,.296],[.381,.343,.246])
      link(clock,writer,'wire',[.291,.307,0],[.252,.31,0])
      break
    }
    case 'refills':{
      const machine=add('vending',.436,0,.98,undefined,true)
      const pad=add('pressurePad',-.304,-.883,-.655,undefined,true)
      link(pad,machine,'wire',[.425,-.826,.149],[.501,-.73,.538])
      break
    }
    case 'chime':{
      const piano=add('piano',0,-.205,.65,undefined,true)
      const sensor=add('photocell',1.72,-.671,-.689,[0,Math.PI*.5,0],true)
      const bell=add('beacon',0,.691,.65)
      const lamp=add('beacon',-1.752,-.691,-.689,undefined,true)
      link(piano,bell,'weld',[0,.485,.65])
      link(sensor,piano,'wire',[1.871,-.615,-.618],[.9,-.55,.406])
      link(sensor,bell,'wire',[1.871,-.615,-.74],[.149,.593,.62])
      link(sensor,lamp,'wire',[1.68,-.871,-.555],[-1.60,-.749,-.596])
      break
    }
    case 'office':{
      add('desk',-.44,-.363,.45)
      add('chair',-.38,-.19,-.566,[0,3.52,0])
      add('monitor',-.53,.283,.423,[0,-.176,0])
      add('bottle',.12,.205,.28)
      add('printer',1.056,-.188,.38)
      break
    }
    case 'bottles':{
      for(let z=0;z<3;z++)for(let x=0;x<7;x++)add('bottle',(x-3)*.204,0,(z-1)*.233)
      break
    }
    case 'commode':{
      const deck=add('plate',0,-.472,0)
      const loo=add('toilet',0,.069,-.46)
      link(deck,loo,'weld',[0,-.363,-.46])
      for(const x of [-.54,.54]){
        const turbine=add('thruster',x,.029,.66,[-Math.PI/2,0,0])
        link(deck,turbine,'weld',[x,-.342,.68])
      }
      break
    }
    case 'boardroom':
    case 'dispatch':{
      const plate=add('plate',0,-.295,0)
      const courier=id==='dispatch'
      const seat=add(courier?'cart':'chair',0,courier?.349:.385,courier?-.71:0)
      link(plate,seat,'weld',[0,-.19,courier?-.71:0])
      if(courier){
        const copier=add('printer',0,.383,.84,[0,Math.PI,0])
        link(plate,copier,'weld',[0,-.185,.84])
      }
      for(const x of [-1.22,1.22])for(const z of courier?[-1.12,0,1.12]:[-1.12,1.12]){
        const tire=add('tire',x,-.485,z)
        link(plate,tire,'axle',[x,-.485,z])
      }
      break
    }
    case 'couchsurf':{
      const deck=add('plate',0,-.534,0)
      const seat=add('sofa',0,.092,-.21)
      link(deck,seat,'weld',[0,-.429,-.21])
      for(const x of [-.57,.57]){
        const motor=add('thruster',x,-.069,1.08,[-Math.PI/2,0,0])
        link(deck,motor,'weld',[x,-.431,1.08])
      }
      break
    }
    case 'drone':{
      const deck=add('plate',0,-.584,0)
      const seat=add('toilet',0,-.051,0)
      link(deck,seat,'weld',[0,-.48,0])
      for(const x of [-1.063,1.063])for(const z of [-1.16,1.16]){
        const motor=add('thruster',x,.006,z)
        link(deck,motor,'weld',[x*.9,-.468,z])
      }
      break
    }
    case 'carousel':{
      const base=add('cube',0,-.55,0,undefined,true)
      const arm=add('beam',0,.11,0,[0,Math.PI*.5,0])
      link(base,arm,'axle',[0,-.043,0],undefined,false,[0,1,0])
      for(const side of [-1,1]){
        const seat=add('chair',side*1.72,.361,0,[0,side>0?0:Math.PI,0])
        link(arm,seat,'weld',[side*1.49,.082,0])
        const motor=add('thruster',side*1.31,.27,.87*side,[-side*Math.PI*.5,0,0])
        link(arm,motor,'weld',[side*1.31,.18,.176*side])
      }
      break
    }
    case 'dominoes':{
      for(let i=0;i<24;i++){
        const a=i/23*3.8-.33
        add('brick',Math.sin(a)*1.33-.56,0,8.35-i*.726,[0,-.294*Math.cos(a),Math.PI*.5],false,tint??(i%4?0xbb6848:0xe9b870))
      }
      break
    }
    case 'tower':{
      for(let i=0;i<9;i++)for(let j=-2;j<=2;j++){
        const x=j*.638
        add('plank',i%2?0:x,(i-4)*.174,i%2?x:0,[0,i%2?Math.PI*.5:0,0])
      }
      break
    }
    case 'suspension':{
      const alpha=.621
      for(let i=0;i<12;i++){
        const z=(i-5.5)*alpha
        const part=add('plank',0,0,z,[0,Math.PI*.5,0],!i||i===11)
        if(i)link(part-1,part,'axle',[0,0,z-alpha*.5])
      }
      break
    }
    case 'swing':{
      const cross=add('plank',0,2.2,0,[0,Math.PI*.5,0],true)
      const sofa=add('sofa',0,-1.08,0)
      for(const s of [-1,1]){
        const post=add('plank',s*1.59,.396,0,[Math.PI*.5,0,Math.PI*.5])
        link(post,cross,'weld',[s*1.59,2.13,0])
        const foot=add('cube',s*1.59,-1.797,0)
        link(post,foot,'weld',[s*1.59,-1.34,0])
        link(cross,sofa,'cable',[s*.97,2.11,0],[s*.97,-.86,0])
      }
      break
    }
    case 'cradle':{
      const frame=add('beam',0,3.03,0,[0,Math.PI*.5,0],true)
      const bars=[frame]
      for(const s of [-1,1]){
        const bar=add('beam',s*2.33,3.03,0,[0,Math.PI*.5,0],true)
        link(frame,bar,'weld',[s*1.46,3.03,0])
        bars.push(bar)
      }
      for(let j=-2;j<=2;j++){
        const x=j*1.375
        const bob=add('pendulum',x,-2.523,0)
        for(const z of [-.136,.136])link(j===-2?bars[1]:j===2?bars[2]:frame,bob,'cable',[x,2.93,z],[x,-1.94,z*.7])
      }
      break
    }
    case 'trolley':{
      const basket=add('cart',0,-.025,-.31)
      for(const x of [-.573,.573]){
        const turbine=add('thruster',x,-.091,.39,[-Math.PI/2,0,0])
        link(basket,turbine,'weld',[x*.55,-.155,.17])
      }
      break
    }
    case 'pip':{
      const spine=add('torso',0,.1,0)
      const head=add('head',0,.68,0)
      link(spine,head,'socket',[0,.425,0],undefined,true)
      for (const s of [-1,1]){
        const arm=add('arm',.417*s,.114,0,[0,0,s*.175])
        link(spine,arm,'socket',[s*.317,.327,0],undefined,true)
        const leg=add('leg',.148*s,-.578,0)
        link(spine,leg,'socket',[s*.145,-.232,0],undefined,true)
      }
      break
    }
    case 'airchair':
    case 'rig':{
      const platform=add('plate',0,-2.36,0)
      if(id==='airchair'){
        const seat=add('chair',0,-1.692,0)
        link(platform,seat,'weld',[0,-2.255,0])
      }
      for(const x of [-1,1])for(const z of [-1,1]){
        const buoy=add('buoy',x*1.14,1.66,z*1.18,undefined,false,x*z>0?tint:0xfbb82e)
        link(platform,buoy,'cable',[x*.9,-2.26,z*1.42],[x*1.14,1.01,z*1.18])
      }
      break
    }
    case 'sled':{
      const plate=add('plate',0,-.45,-.22)
      for(const x of [-.57,.57]){
        const motor=add('thruster',x,.029,1.36,[-Math.PI/2,0,0])
        link(plate,motor,'weld',[x,-.34,1.2])
      }
      break
    }
    case 'stack':{
      for(let y=0;y<5;y++)for(let x=0;x<5-y;x++)add('crate',(x-(4-y)*.5)*1.259,y*1.259-2.518,0)
      break
    }
    case 'pins':{
      for(let i=0;i<4;i++)for(let j=0;j<=i;j++)add('pin',.9*(j-i*.5),0,1.18-.8*i)
      break
    }
    case 'chain':{
      let parent=add('cube',0,2.7,0,undefined,true)
      for (let i=0;i<3;i++) {
        const y=1.6-i*1.38
        const part=add('cube',0,y,0)
        link(parent,part,'cable',[0,i===0?2.2:y+.88,0],[0,y+.5,0])
        parent=part
      }
      const weight=add('bowling',0,-2.53,0)
      link(parent,weight,'cable',[0,-1.66,0],[0,-1.87,0])
      break
    }
    default:add(id,0,0,0,undefined,id==='spring'||id==='vortex'||id==='ramp'||id==='pressurePad'||id==='photocell')
  }
  return {members,joints}
}

export function construct(bay:Bay,id:Item,at:Vector3,orient=quat(),tint?:number,anchor?:boolean,mode?:'dive'):Piece[]{
  const {members,joints}=assembly(id,tint)
  if(bay.budget<members.length||(mode==='dive'?bay.ties.size+joints.length>TIE_LIMIT:!bay.canLink(joints.length)))return []
  const actor=bay.seq
  const all=members.map(member=>{
    const pos=member.position.applyQuaternion(orient).add(at)
    const rot=member.orientation.premultiply(orient)
    const human=member.human
    const a=human&&anatomy[human.bone]
    const p=bay.make(member.item,pos,rot,member.tint,anchor??member.fixed,
      human&&a?{size:[...a.size],mass:a.mass,human:{...human,actor}}:undefined)
    if(human)p.powered=human.bone==='hips'&&!anchor
    if(id==='airchair'&&member.item==='buoy')p.powered=false
    if(id==='pip')p.body.setAdditionalSolverIterations(2)
    return p
  })
  for(const joint of joints){
    bay.connect(all[joint.a],all[joint.b],joint.type,
      joint.anchor.applyQuaternion(orient).add(at),joint.other.applyQuaternion(orient).add(at),joint.type==='axle'?(joint.axis??right.clone()).applyQuaternion(orient):up,joint.internal)
  }
  return all
}

export function copyAssembly(bay:Bay,root:Piece,offset:Vector3){
  if(bay.pieces.get(root.spec.id)!==root)return []
  const originals=bay.assembly(root.spec.id,true,true)
  const shards=originals.filter(o=>o.spec.item==='shard').length
  if(originals.length-shards>bay.budget||bay.rubble.size+shards>RUBBLE_LIMIT)return []
  const ids=new Map(originals.map((p,i)=>[p.spec.id,bay.seq+i]))
  const links:Tie[]=[]
  for(const {spec} of bay.ties.values()){
    const a=ids.get(spec.a),b=ids.get(spec.b)
    if(a&&b)links.push({...spec,a,b})
  }
  if(!bay.canLink(links.length))return []
  const copies=originals.map(old=>{
    const p=bay.make(old.spec.item,v(old.body.translation()).add(offset),quat(old.body.rotation()),old.spec.tint,old.body.isFixed(),
      {size:old.spec.size,mass:old.spec.mass,material:old.spec.material,strength:old.spec.strength,triangles:old.spec.triangles,human:old.spec.human,wounds:old.spec.wounds,dents:old.spec.dents,panels:old.spec.panels,dial:old.spec.dial,cue:old.spec.cue})
    if(old.fork)p.fork?.reset(old.fork.capture())
    p.powered=old.powered
    const human=old.spec.human
    if(human)p.spec.human={...human,actor:ids.get(human.actor)??p.spec.id}
    return p
  })
  for(const link of links)bay.link({...link,id:bay.seq++})
  return copies
}

export function toggle(bay:Bay,p:Piece){
  const next=!p.powered
  for(const part of bay.assembly(p.spec.id)){
    if(part.spec.item!==p.spec.item)continue
    part.powered=next
    if(part.body.isDynamic())part.body.wakeUp()
    bay.effect('key',v(part.body.translation()),next?.92:.6,up,part)
  }
}

export function startPopulation(bay:Bay){
  const place=(id:Item,x:number,z:number,yaw=0,y=0,tint?:number)=>construct(bay,id,new Vector3(x,y+parts[id].size[1]*.5+.026,z),heading(yaw),tint)
  place('buggy',-3.85,17.92,-.158)
  place('jet',7.4,11.8,.85)
  place('wagon',-6.12,24.26,-.53)
  place('auditor',.09,20.23,Math.PI+.035)
  place('chair',1.33,19.02,2.52)
  place('toilet',-1.11,18.56,3.72)
  place('office',4.55,18.5,2.54)
  place('trolley',2.93,14.52,-.72)
  place('melon',2.24,17)
  place('stop',-2.08,13.43,3.5)
  place('bin',-10.43,8.48,-.41)
  place('washer',-8.51,13.76,-1.99)
  place('commode',4.04,30.1,.38)
  place('foreman',-7.35,12.67,3.73)
  place('bottles',-9.61,18.46,.11)
  place('crate',-2,9.52,-.082)
  place('crate',-3.36,9.3,.033)
  place('crate',-2.78,9.44,-.06,1.265)
  place('drum',-4.42,8.35)
  place('drum',-5.22,9.91,.73,0,0x4589a6)
  place('cone',-5.51,13.8)
  place('cone',-6.02,16.9)
  place('cone',3.65,7.1)
  place('sofa',-6.49,40,.34,0,0x775141)
  place('duck',22,37,.4)
  place('pip',-6.49,40,.34,1.12)
  place('tire',-6.42,19.21,.64)
  place('piano',-7.9,11.45,-2.5)
  place('pins',7.6,-7.2)
  place('bowling',7.6,1.2)
  const lift=place('rig',-16.2,38.62,.35)[0]
  if(lift)bay.connect(lift,undefined,'cable',v(lift.body.translation()),vec([-16.2,0,38.62]),up,false,3.8)
  place('buoy',-32,30.4)
  place('crate',-17,33,-.1)
  place('container',14.7,-38,.07)
  place('drum',-11,-27,.46)
  place('spring',-19.75,6)
  place('ball',-22,5)
  place('sled',-.5,36.8)
  place('fridge',-7.6,30,1.4)
  place('stack',-6.7,-27.4)
  place('stop',12.23,-4,Math.PI)
  place('cube',-3.3,36)
  place('ball',31.5,22)
  place('crate',17,39,.2)
  place('vending',6.82,17.4,2.38)
  place('football',2.55,20.36)
  place('standee',-2.51,30.5,-.35)
  place('horse',-10.51,32.06,-.533)
  place('hopper',-8.52,33.13,.2)
  place('billiards',-11.38,39.46,Math.PI*.54)
  place('desk',-11.21,43.82,.05)
  place('turntable',-11.62,43.84,.011,.79)
  place('soda',-10.56,43.9,.05,.79)
  place('watercooler',-9.24,43.78)
  place('desk',13.49,18.86,.02)
  place('deskFan',12.991,18.89,.5,.794)
  place('typewriter',13.85,18.89,.02,.794)
  place('chair',13.91,17.91,3.8)
  // Freight shed B has a working loading line and a dispatch desk.
  place('forklift',-125.39,4.96,Math.PI,-.502)
  place('freight',-125.39,9.12,Math.PI)
  place('freight',-128.3,9.18,Math.PI)
  place('pallet',-129.83,9.25,Math.PI)
  place('crate',-129.83,9.25,Math.PI,.205)
  place('cone',-128.36,6.81)
  place('cone',-122.5,6.75)
  place('beacon',-123.89,6.45)
  place('desk',-131.92,12.9,-Math.PI*.5)
  place('angleLamp',-131.93,13.43,-Math.PI*.5,.794)
  place('globe',-131.94,12.34,-Math.PI*.5,.794)
  place('tape',-131.88,12.93,-Math.PI*.5,.794)
  place('chair',-130.95,12.98,1.9)
  // Mounting releases the moorings, so both boats stay put until claimed.
  bay.make('launch',new Vector3(17.32,-3.85,-104.95),heading(-Math.PI*.5),undefined,true)
  bay.make('launch',new Vector3(17.32,-3.85,-102.3),heading(-Math.PI*.5),0x288581,true)
}
