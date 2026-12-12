import { buildingShapes } from './construction'
import { propShapes } from './props'
import { avionShapes } from './avion'
import { launchShapes } from './launch'
import { Forks } from './forks'
import { coachShapes } from './coachwork'
import R from '@dimforge/rapier3d-compat'
import { Box3, Matrix4, Vector3 } from 'three'
import { parts } from './catalog'
import { quat, rotation, v, vec, zero } from './kit'
import type { Piece, Spec } from './types'

const box = (x:number,y:number,z:number,r=.014) => {
  const b=Math.min(x*.25,y*.25,z*.25,r)
  return R.ColliderDesc.roundCuboid(x-b,y-b,z-b,b)
}
const offset = (shape:R.ColliderDesc,x:number,y:number,z:number) => shape.setTranslation(x,y,z)

export function shapes(spec:Pick<Spec,'item'|'size'|'human'|'triangles'>):[R.ColliderDesc,number][] {
  const [x,y,z]=spec.size.map(s=>s*.5)
  if(spec.human){
    switch(spec.human.bone){
      case 'shoe':return [[box(x,y,z,.04),1]]
      case 'chest':case 'hips':return [[box(x*.97,y*.99,z*.94,.072),1]]
      default:return [[R.ColliderDesc.capsule(y-x,x),1]]
    }
  }
  if(spec.item==='camera')return [
    [offset(box(.19,.028,.18),0,-.202,.052),.32],
    [offset(box(.156,.0865,.054),0,-.071,.053),.17],
    [offset(box(.15,.127,.2565),0,.103,.015),.43],
    [offset(box(.095,.095,.0875),0,.086,-.2575),.08]]
  if(spec.item==='television')return [
    [offset(box(.40,.266,.28,.036),0,-.042,0),.985],
    [offset(box(.18,.042,.0425),0,.266,-.026),.015]]
  if(spec.item==='crate'){
    // The crate rests on its reinforced corners. Leave room under the slats
    // for the forks to pick it up directly from any of its four sides.
    const corners:[R.ColliderDesc,number][]=[[offset(box(.623,.569,.623),0,.056,0),.88]]
    for(const a of [-.54,.54])for(const b of [-.54,.54])
      corners.push([offset(box(.082,.056,.082),a,-.569,b),.03])
    return corners
  }
  const custom=coachShapes(spec.item)??propShapes(spec.item)??buildingShapes(spec.item)
  if(custom)return custom
  const shape=parts[spec.item].shape
  switch(shape) {
    case 'ball': return [[R.ColliderDesc.ball(x),1]]
    case 'cylinder': return [[R.ColliderDesc.roundCylinder(y-.014,x-.014,.014),1]]
    case 'tire':return [[R.ColliderDesc.roundCylinder(x-.035,y-.035,.035).setRotation(rotation([0,0,Math.PI*.5])),1]]
    case 'capsule':
      if (spec.item==='pin') return [
        [offset(R.ColliderDesc.roundCylinder(.28,.225,.035),0,-.42,0),.78],
        [offset(R.ColliderDesc.capsule(.345,.142),0,.24,0),.22]]
      return [[R.ColliderDesc.capsule(y-x,x),1]]
    case 'pallet':return [
      [offset(box(.699,.022,.608,.005),0,.078,0),.46],
      ...[-.615,0,.615].map(x=>[offset(box(.081,.078,.605,.006),x,-.022,0),.18] as [R.ColliderDesc,number])]
    case 'forklift':return [
      [offset(box(.608,.323,1.133,.075),0,-.242,.062),.58],
      [offset(box(.596,.429,.355,.11),0,-.118,.953),.20],
      [offset(box(.551,.626,.644,.057),0,.741,.09),.068],
      [offset(box(.616,.051,.77,.024),0,1.465,.035),.032],
      [offset(box(.544,.98,.061,.023),0,.39,-1.162),.12]]
    case 'avion':return avionShapes()
    case 'launch':return launchShapes()
    case 'wagon':return [
      [offset(box(.884,.292,2.095,.079),0,-.116,0),.82],
      [offset(box(.749,.3,1.23,.093),0,.473,.756),.13],
      [offset(box(.856,.101,.121,.043),0,-.275,-2.14),.025],
      [offset(box(.856,.101,.121,.043),0,-.275,2.14),.025]]
    case 'buggy':return [
      [offset(box(.908,.283,1.746,.11),0,-.24,0),.86],
      [offset(box(.763,.31,.858,.12),0,.245,.164),.1],
      [offset(box(.796,.094,.81,.065),0,.565,.165),.04]]
    case 'jet': return [
      [offset(box(.805,.473,1.78,.185),0,-.15,0),.56],
      [offset(box(.45,.32,1.32,.21),-1.225,-.13,0),.18],
      [offset(box(.45,.32,1.32,.21),1.225,-.13,0),.18],
      [offset(box(.59,.22,.85,.155),0,.412,.12),.08]]
    case 'cone':return [
      [offset(box(x,.042,z),0,-y+.042,0),.81],
      [offset(R.ColliderDesc.cone(y-.03,x*.82),0,.03,0),.19]]
    case 'toilet':return [
      [offset(box(.177,.189,.251,.067),0,-.224,-.085),.49],
      [offset(box(.211,.108,.26,.092),0,-.084,-.103),.24],
      [offset(box(.225,.285,.097,.022),0,.105,.264),.27]]
    case 'stop':return [
      [offset(R.ColliderDesc.cylinder(.081,.249),0,-1.119,0),.7],
      [offset(box(.036,.893,.035),0,-.129,0),.12],
      [offset(box(.368,.363,.021,.017),0,.812,-.047),.18]]
    case 'bin': {
      const cup=spec.item==='cart'
      const yy=cup?.086:-.099
      return [[offset(box(x,y*.18,z),0,-y*.82,0),.37],
        [offset(box(x,.041,z),0,yy-.22,0),.13],
        [offset(box(.022,y*.39,z),x-.022,yy+.108,0),.125],
        [offset(box(.022,y*.39,z),-x+.022,yy+.108,0),.125],
        [offset(box(x,y*.39,.022),0,yy+.108,z-.022),.125],
        [offset(box(x,y*.39,.022),0,yy+.108,-z+.022),.125]]
    }
    case 'chair':return [
      [offset(R.ColliderDesc.cylinder(.06,.301),0,-.505,0),.34],
      [offset(R.ColliderDesc.cylinder(.205,.046),0,-.284,0),.22],
      [offset(box(.274,.068,.253,.039),0,-.072,-.018),.28],
      [offset(box(.261,.285,.065,.038),0,.259,.196),.16]]
    case 'desk':return [
      [offset(box(x,.037,z),0,y-.037,0),.45],
      [offset(box(.212,y-.04,z-.083),.576,-.04,0),.4],
      [offset(box(.036,y-.04,.315),-.766,-.04,0),.15]]
    case 'couch':return [
      [offset(box(x,y*.52,z,.075),0,-y*.48,0),.62],
      [offset(box(x,.245,.107,.04),0,y-.245,z-.107),.23],
      [offset(box(.13,.135,z*.9,.05),x-.13,.125,0),.075],
      [offset(box(.13,.135,z*.9,.05),-x+.13,.125,0),.075]]
    case 'duck':return [
      [offset(box(x*.91,y*.61,z*.96,.24),0,-.216,.025),.81],
      [offset(R.ColliderDesc.ball(.379),0,.196,-.27),.19]]
    case 'wedge':case 'debris': {
      const points=shape==='wedge'?[
        -x,-y,-z, x,-y,-z, -x,y,-z, x,y,-z, -x,-y,z, x,-y,z,
      ]:spec.triangles
      const hull=points&&R.ColliderDesc.convexHull(new Float32Array(points))
      return [[hull??box(x,y,z),1]]
    }
    default: return [[box(x,y,z,spec.item==='structure'?.006:.019),1]]
  }
}

export function attachShapes(world:R.World, piece:Piece){
  const {spec,body}=piece
  const p=parts[spec.item]
  const ccd = spec.item!=='shard'
  if(spec.human)body.setAdditionalSolverIterations(2)
  body.enableCcd(ccd)
  if(!ccd)body.setSoftCcdPrediction(.035)
  for(const [shape,prop] of shapes(spec)){
    shape.setMass(spec.mass*prop)
      .setFriction(['cart','chair','bin','skid','launch'].includes(spec.item)?.07:spec.material==='rubber'?1.1:spec.material==='glass'?.34:.69)
      .setRestitution(p.bounce??.1)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
    if(spec.item==='avion'&&shape.shape.type===R.ShapeType.RoundCylinder)shape.setFriction(.029).setFrictionCombineRule(R.CoefficientCombineRule.Min)
    if(['cart','chair','skid','launch'].includes(spec.item))shape.setFrictionCombineRule(R.CoefficientCombineRule.Min)
    // Splinters still hit scenery, people and heavy debris. Avoid solving
    // thousands of almost coincident contacts between tiny flying chips.
    if(spec.item==='shard'&&(spec.mass<63||spec.material==='glass'))shape.setCollisionGroups(0x0002fffd)
    if(p.bounce)shape.setRestitutionCombineRule(R.CoefficientCombineRule.Max)
    world.createCollider(shape,body)
  }
  if(spec.item==='forklift')piece.fork=new Forks(world,body)
}

export function extent(piece:Piece) {
  const bounds = new Box3().setFromCenterAndSize(zero,vec(piece.spec.size))
  return bounds.applyMatrix4(new Matrix4().compose(v(piece.body.translation()),quat(piece.body.rotation()),new Vector3(1,1,1)))
}

type Support={id:number;bottom:number;neighbors:Support[]}
type Cluster={members:Support[];roots:Support[]}
export class LoadPaths {
  private clusters=new Map<string,Cluster>()
  // Register each disconnected foundation separately. A broken connecting piece
  // removes its path to the foundation, freeing complete spans to fall together.
  prepare(pieces: Map<number,Piece>){
    this.clusters.clear()
    const groups=new Map<string,{node:Support;bounds:Box3}[]>()
    for(const [id,p] of pieces){
      const key=p.spec.group
      if(!key)continue
      const group=groups.get(key)??[]
      const bounds=extent(p).expandByScalar(.105)
      const node:Support={id,bottom:bounds.min.y,neighbors:[]}
      for(const other of group){
        if(!bounds.intersectsBox(other.bounds))continue
        node.neighbors.push(other.node)
        other.node.neighbors.push(node)
      }
      group.push({node,bounds})
      groups.set(key,group)
    }
    for(const [key,group] of groups){
      const members=group.map(sample=>sample.node),roots:Support[]=[]
      this.clusters.set(key,{members,roots})
      const seen=new Set<Support>()
      for(const member of members){
        if(seen.has(member))continue
        const batch=[member]
        seen.add(member)
        let level=member.bottom
        for(const n of batch){
          level=Math.min(level,n.bottom)
          for(const next of n.neighbors)if(!seen.has(next)){
            batch.push(next)
            seen.add(next)
          }
        }
        for(const n of batch)if(n.bottom<level+.24)roots.push(n)
      }
    }
  }
  unstable(key:string,pieces: Map<number,Piece>){
    const cluster=this.clusters.get(key)
    const result:Piece[]=[]
    if(!cluster)return result
    const fixed=({id}:Support)=>{
      const p=pieces.get(id)
      return p?.spec.group===key&&p.body.isFixed()?p:undefined
    }
    const safe=new Set<Support>()
    for(const root of cluster.roots)if(fixed(root))safe.add(root)
    for(const member of safe){
      for(const next of member.neighbors)if(fixed(next))safe.add(next)
    }
    for(const member of cluster.members){
      if(safe.has(member))continue
      const part=fixed(member)
      if(part)result.push(part)
    }
    return result
  }
}
