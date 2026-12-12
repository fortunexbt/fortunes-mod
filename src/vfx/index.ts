import * as T from 'three'
import { SEA_LEVEL } from '../world-contract'
import { waveLife } from '../sim/chaos'
import { volumeFragment, volumeVertex } from './cloud'
import { turbulence } from './noise'
import { accents, sheets } from './sheets'

export type Eruption={
  id:number
  start:number
  point:[number,number,number]
  radius:number
  duration:number
  kind:'burst'|'implosion'|'nova'
  color:number
}
type Quality='performance'|'balanced'|'cinematic'
type Uniforms=Record<string,T.IUniform>
type EffectMesh=T.Mesh<T.BufferGeometry,T.ShaderMaterial>
type Pick={event:Eruption; age:number; distance:number; rank:number}
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
function ease(a:number,b:number,x:number) {
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
const steps={performance:19,balanced:31,cinematic:45}
const limits={performance:{large:2,total:8},balanced:{large:4,total:14},cinematic:{large:8,total:20}}
const baseFog=new T.Color(0xb7d4e4)
const delta=new T.Vector3(),forward=new T.Vector3()
const key=new T.Color(),incandescent=new T.Color(0xff9a41)

class Resources {
  readonly field=turbulence()
  readonly box=new T.BoxGeometry()
  readonly effects=sheets()
  dispose() {
    this.field.dispose()
    this.box.dispose()
    for(const shape of Object.values(this.effects))shape.dispose()
  }
}

/** Only uniforms and the culling bounds change between frames. Each slot can
 * depict any event at any time, including jumps over its entire lifetime. */
class Plume {
  readonly root=new T.Group()
  private cloud:EffectMesh
  private layers:ReturnType<typeof accents>
  private u:Uniforms
  constructor(shared:Resources) {
    this.u={
      field:{value:shared.field},
      epicenter:{value:new T.Vector3()},seed:{value:new T.Vector3()},tint:{value:new T.Color()},
      fogTint:{value:new T.Color()},fogDensity:{value:.0025},sunlight:{value:1},
      radius:{value:1},seconds:{value:0},elapsed:{value:0},life:{value:0},clock:{value:0},
      giant:{value:0},inward:{value:0},energy:{value:0},wave:{value:0},waveFade:{value:0},
      crown:{value:new T.Vector4()},breeze:{value:new T.Vector3()},
      low:{value:new T.Vector3()},high:{value:new T.Vector3()},
      samples:{value:steps.balanced},detail:{value:0},thickness:{value:1},churn:{value:0},
      glare:{value:0},groundY:{value:0},swell:{value:0},smoke:{value:0},motes:{value:1},
    }
    const add=(name:string,geometry:T.BufferGeometry,vertexShader:string,fragmentShader:string,order:number,
      options:T.ShaderMaterialParameters={})=>{
      const material=new T.ShaderMaterial({
        uniforms:this.u,transparent:true,depthWrite:false,vertexShader,fragmentShader,...options,
      })
      material.forceSinglePass=true
      material.name=name
      const mesh=new T.Mesh(geometry,material)
      mesh.name=name
      mesh.renderOrder=order
      this.root.add(mesh)
      return mesh
    }
    this.cloud=add('Billowing column',shared.box,volumeVertex,volumeFragment,4,{side:T.BackSide})
    this.layers=accents(shared.effects,add)
  }
  show(pick:Pick,time:number,quality:Quality,order:number,fog:T.FogExp2|null) {
    const {event:e,age,distance}=pick
    const u=this.u,a=this.layers
    const nova=e.kind==='nova',inward=e.kind==='implosion'
    const life=age/e.duration
    const elapsed=nova?age:life*11
    const progress=clamp(age/waveLife(e))
    const grown=1-Math.exp(-elapsed*.88)
    const rise=1-Math.exp(-elapsed*.56)
    const loose=ease(.45,.99,life)
    const fade=1-ease(.7,1,life)
    const fold=inward?1-.62*ease(.08,1.2,age):1
    const width=(.033+.189*grown+.094*life)*fold
    const peak=nova?.011+.407*rise*(.42+.58*ease(.08,2.1,elapsed))+.052*life:.016+.093*rise+life*.23
    const height=nova?.027+.107*grown+.027*life:.026+.15*grown+.041*life
    const foot=nova?(.3+.81*grown)*(1-ease(.24,.91,life)):.65*(1-loose)
    const energy=nova?.938*Math.exp(-age*.147)+.52*Math.exp(-age*3.1)
      :inward?1.17*Math.exp(-life*4.1):1.19*Math.exp(-life*5.11)
    const glare=Math.exp(-age*(nova?4.7:inward?6.6:11.2))
    const front=1-ease(.84,1,progress)
    const groundY=Math.max(-.26,Math.min(0,-e.point[1]/e.radius))
    const air=1-ease(.065,.236,-groundY)
    const uPoint=u.epicenter.value as T.Vector3
    uPoint.fromArray(e.point)
    this.root.position.copy(uPoint)
    this.root.scale.setScalar(e.radius)
    this.root.visible=true
    const seed=e.id*.61803398875
    u.seed.value.set(seed%1,(seed*.8431)%1,(seed*1.193)%1)
    u.tint.value.setHex(e.color)
    u.fogTint.value.copy(fog?.color??baseFog)
    u.fogDensity.value=fog?.density??.0025
    u.sunlight.value=clamp(.17+u.fogTint.value.r*1.8)
    u.radius.value=e.radius
    u.seconds.value=elapsed
    u.elapsed.value=age
    u.life.value=life
    u.clock.value=time
    u.giant.value=nova?1:0
    u.inward.value=inward?1:0
    u.energy.value=energy
    u.wave.value=progress
    u.waveFade.value=front
    u.crown.value.set(peak,width,height,foot*air)
    const drift=(.022+life*.19)*rise
    const wind=u.breeze.value as T.Vector3
    wind.set(-drift,0,drift*.41)
    const reach=width+height*.56
    const half=Math.max(reach,.052+width*1.16)
    const yMax=peak+height*1.65
    const low=u.low.value as T.Vector3,high=u.high.value as T.Vector3
    low.set(-half+wind.x,groundY-.016,-half)
    high.set(half,yMax,half+wind.z)
    this.cloud.position.addVectors(low,high).multiplyScalar(.5)
    this.cloud.scale.subVectors(high,low)
    const ratio=distance/e.radius
    const detail=nova&&order===0&&quality!=='performance'
    const lod=ratio>4?.67:order>2?.62:1
    u.samples.value=Math.round((nova?steps[quality]:steps[quality]*.72)*lod)
    u.detail.value=detail?1:0
    u.thickness.value=fade*(1-.78*loose)
    u.churn.value=.22+.59*rise+Math.sin(age*.67)*.31
    u.glare.value=glare
    u.groundY.value=groundY
    u.swell.value=nova?clamp(age/6.1):clamp(life*1.66)
    u.smoke.value=air*(1-ease(nova?.22:.32,nova?.52:.83,life))*ease(.005,.11,age)
    u.motes.value=quality==='performance'?.52:quality==='balanced'?.81:1
    this.cloud.visible=fade>.003
    a.glare.visible=glare>.013
    a.glare.position.y=Math.min(peak,.085)
    a.wall.visible=front>.001
    a.wall.scale.setScalar(Math.max(.001,progress))
    a.rim.visible=a.wall.visible&&air>.4
    a.dust.visible=u.smoke.value>.001
    a.spark.visible=life<(nova?.49:.78)
    a.trail.visible=!inward&&age<(nova?4.7:1.55)&&quality!=='performance'
    a.mark.visible=e.point[1]>-.23&&e.point[1]<2.7&&Math.max(Math.abs(e.point[0]),Math.abs(e.point[2]))<51.5
    a.mark.position.y=(.045-e.point[1])/e.radius
    a.sea.visible=nova&&energy>.048
    a.sea.position.y=(SEA_LEVEL+.244-e.point[1])/e.radius
  }
  dispose() {
    for(const mesh of this.root.children)(mesh as EffectMesh).material.dispose()
  }
}

export class Eruptions {
  readonly root=new T.Group()
  readonly glow=new T.Color(0)
  readonly lightPoint=new T.Vector3()
  flash=0
  shake=0
  intensity=0
  private shared=new Resources()
  private plumes:Plume[]=[]
  private picks:Pick[]=[]
  constructor() {
    this.root.name='Tumble Bay • pressure events'
  }
  update(time:number,camera:T.PerspectiveCamera,events:readonly Eruption[],quality:Quality) {
    if(!events.length&&!this.picks.length)return
    this.flash=this.shake=this.intensity=0
    this.glow.setHex(0)
    this.lightPoint.set(0,0,0)
    let selected=0,strongest=0
    camera.getWorldDirection(forward)
    for(const event of events) {
      const age=time-event.start
      if(age<0||age>=event.duration||event.radius<=0)continue
      const nova=event.kind==='nova',inward=event.kind==='implosion'
      delta.fromArray(event.point).sub(camera.position)
      const distance=delta.length()
      const ratio=distance/event.radius
      const facing=clamp(.36+.67*delta.dot(forward)/Math.max(.001,distance))
      const face=1-ease(.06,.68,ratio)*(1-facing)
      const weight=1/(1+ratio*ratio*(nova?.64:3.74))
      const reaction=age-ratio*waveLife(event)
      const hit=(1-ease(.93,1.06,ratio))*Math.exp(-Math.abs(reaction)*(reaction<0?22:5.7))
      const shine=Math.exp(-age*(nova?3.7:9.6))
      this.flash=Math.max(this.flash,clamp((nova?1.42:.59)*shine*face*weight))
      this.shake=Math.max(this.shake,clamp((nova?1:.66)*weight*(hit+.32*shine)))
      const heat=nova?Math.exp(-age*.57):Math.exp(-age*(inward?4.3:6.7))
      const intensity=event.radius**2*(.76*heat+3.52*shine)
      const score=intensity/(1+distance*distance)
      if(score>strongest) {
        strongest=score
        this.intensity=intensity
        this.glow.setHex(event.color)
        if(!inward)this.glow.lerp(incandescent,.62)
        this.glow.lerp(key.setHex(0xffefcb),shine*.77)
        this.lightPoint.fromArray(event.point)
        this.lightPoint.y+=event.radius*(.04+.117*(1-Math.exp(-age*1.13)))
      }
      const rank=(nova?4:0)+weight*(1.9-age/event.duration)
      const current=this.picks[selected]??{event,age,distance,rank}
      current.event=event
      current.age=age
      current.distance=distance
      current.rank=rank
      this.picks[selected++]=current
    }
    this.picks.length=selected
    if(selected>1)this.picks.sort((a,b)=>b.rank-a.rank)
    const limit=limits[quality]
    let count=0,large=0
    let scene=this.root.parent
    while(scene&&!(scene instanceof T.Scene))scene=scene.parent
    const fog=scene?.fog instanceof T.FogExp2?scene.fog:null
    for(let i=0;i<selected&&count<limit.total;i++){
      const pick=this.picks[i]
      if(pick.event.kind==='nova'&&++large>limit.large)continue
      if(!this.plumes[count]){
        const plume=new Plume(this.shared)
        this.root.add(plume.root)
        this.plumes.push(plume)
      }
      this.plumes[count].show(pick,time,quality,count,fog)
      count++
    }
    for(let i=count;i<this.plumes.length;i++)this.plumes[i].root.visible=false
  }
  dispose() {
    this.root.removeFromParent()
    this.root.clear()
    this.shared.dispose()
    for(const plume of this.plumes)plume.dispose()
    this.plumes.length=this.picks.length=0
  }
}
