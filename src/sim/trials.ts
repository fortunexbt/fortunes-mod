import { Vector3 } from 'three'
import type { Bay } from './bay'
import { construct } from './assembly'
import type { Explorer } from './explorer'
import type { Hand } from './hand'
import { heading, up, v, vec } from './kit'
import type { Piece } from './types'
import { trials, type Trial } from './routes'
import type { Snapshot, Timeline } from './record'
import { portTests, type TestStep } from './trials/port'
import { alpineTests } from './trials/alpine'
import { districtTests } from './trials/district'
import { galleriaTests } from './trials/galleria'
import { campoTests } from './trials/campo'

const tests={...portTests,...districtTests,...alpineTests,...campoTests,...galleriaTests}

export type Outcome='won'|'lost'|'racing'

export class Trials {
  current?:Trial
  state:Outcome='racing'
  score=0
  scoreTime=0
  reason=''
  private clock=0
  private resume?:()=>void
  private check?:TestStep
  private pins:Piece[]=[]
  private cargo?:Piece
  private vehicle?:Piece
  private base=0
  private started=false
  readonly goal=new Vector3()
  readonly normal=new Vector3()
  onResult:()=>void=()=>{}
  readonly best:Record<string,number>={}
  constructor(readonly bay:Bay,readonly player:Explorer,readonly hand:Hand,readonly timeline:Timeline,readonly fresh:Snapshot){}
  get waiting(){return !!this.current&&!this.started}
  // Let the new props settle, then keep the starting position identical even
  // if the driver spends a long time reading the instructions on a slope.
  get settled(){return this.waiting&&this.bay.time-this.clock>=.5-1e-6}
  get rate(){
    const t=this.current
    if(!t||this.state!=='won')return 0
    return this.scoreTime<=t.medals[0]?3:this.scoreTime<=t.medals[1]?2:1
  }
  private clearPath(id:Trial['id']){
    for(const p of this.bay.pieces.values()) {
      if(p.spec.item==='structure')continue
      const {x,z}=p.body.translation()
      const workshop=(id==='solo'||id==='postale')&&p.spec.item==='avion'&&Math.hypot(x+24,z-116)<6
        ||id==='loading'&&Math.abs(x+69)<4&&z>2&&z<23
        ||id==='sled'&&Math.abs(x+27)<6&&z> -26&&z<28
        ||id==='fan'&&Math.abs(x-29)<5&&Math.abs(z-6)<6
        ||id==='landing'&&Math.abs(x)<6&&z> -216&&z<40
      const jump=id==='ski'&&p.spec.item==='buggy'&&Math.abs(x-25)<5&&Math.abs(z-25)<10
      const clear=id==='air'||id==='gap'||id==='basket'||id==='strike'
      const pond=id==='ducks'&&Math.abs(x)<13&&z<3&&z> -31
      const road=(id==='freight'||id==='tour')&&x< -12&&Math.abs(z)<6
      const parking=id==='express'&&p.spec.item==='buggy'&&z>100
      if(parking||workshop||jump||pond||road||clear&&Math.abs(x)<7&&z<33||id==='demolition'&&x<-22&&z>25&&z<39){
        for(const part of this.bay.assembly(p.spec.id))this.bay.remove(part)
      }
    }
  }
  private countHall(){
    let n=0
    for(const p of this.bay.pieces.values())if(p.spec.group?.startsWith('Crash hall'))n++
    return n
  }
  private setGate(t:Trial){
    const route=t.route
    if(!route)return
    this.goal.copy(vec(route[this.score]))
    const last=this.score?vec(route[this.score-1]):vec(t.spot)
    this.normal.subVectors(last,this.goal).normalize()
  }
  aimAt(point:Vector3){
    const d=point.clone().sub(this.player.eye)
    this.player.yaw=Math.atan2(-d.x,-d.z)
    this.player.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))
  }
  start(index:number) {
    const t=trials[index]
    if(!t)return
    this.resume??=this.timeline.suspend()
    this.timeline.reset(this.fresh)
    this.current=t
    this.clearPath(t.id)
    this.state='racing'
    this.started=false
    this.reason=''
    this.score=this.scoreTime=0
    this.base=0
    this.cargo=this.vehicle=undefined
    this.check=undefined
    this.pins.length=0
    this.hand.select(0)
    this.hand.hover=undefined
    this.player.teleport(vec(t.spot),0,-.071)
    this.goal.copy(vec(t.target))
    this.normal.set(0,0,1)
    if(t.id==='basket'){
      for(const x of [0,-1.62,1.62])construct(this.bay,'ball',new Vector3(x,.66,6.83))
      this.player.pitch=-.222
    }else if(t.id==='strike'){
      this.pins=construct(this.bay,'pins',this.goal.clone().setY(.76))
      this.cargo=construct(this.bay,'bowling',new Vector3(0,.71,12.4))[0]
      this.player.pitch=-.219
    }else if(t.id==='demolition'){
      this.hand.select(1)
      this.base=this.countHall()
      this.aimAt(this.goal)
    }else if(t.id==='freight'){
      this.vehicle=construct(this.bay,'buggy',new Vector3(-23.05,.89,0),heading(Math.PI/2))[0]
      // The crate's forklift feet snag on expansion joints. Weld it to a
      // waxed skid so it slides over the bridge, with its normal mass.
      const center=new Vector3(-18.35,.83,0)
      this.cargo=this.bay.make('crate',center,heading(0),0xff691c,false,{strength:1500})
      const skid=this.bay.make('skid',center.clone().setY(.104),heading(Math.PI/2),0x255168)
      const anchor=center.clone().setY(.205)
      this.bay.connect(this.cargo,skid,'weld',anchor,anchor)
      this.aimAt(center.clone().add(new Vector3(-.623,.035,0)))
      this.hand.select(3)
    }else if(t.route||t.id==='gap'){
      const model=t.id==='postale'?'avion':t.id==='wake'?'launch':t.id==='bank'?'wagon':t.id==='gap'||t.id==='slalom'||t.id==='express'?'buggy':'jet'
      this.vehicle=construct(this.bay,model,vec(t.spot),heading(0,model==='avion'?.19:0))[0]
      this.player.enter(this.vehicle)
      if(t.id==='wake')this.bay.make('ramp',new Vector3(88.8,-3.9,-190),heading(-.322),0xf57b2f,true)
      if(t.route)this.setGate(t)
    }else this.check=tests[t.id](this,t)
    this.player.view(1)
    this.clock=this.bay.time
    this.timeline.reset()
  }
  go(){
    if(this.started||!this.current||this.state!=='racing')return
    this.clock=this.bay.time
    this.started=true
  }
  retry(){
    if(this.current)this.start(trials.indexOf(this.current))
  }
  leave() {
    if(!this.current)return
    this.current=undefined
    this.state='racing'
    this.resume?.()
    this.resume=undefined
    this.cargo=this.vehicle=undefined
    this.check=undefined
    this.pins.length=0
    this.reason=''
    this.score=this.scoreTime=0
  }
  private result(won:boolean,why=''){
    const trial=this.current
    if(!trial)return
    this.state=won?'won':'lost'
    this.reason=why
    if(won){
      if(!this.best[trial.id]||this.scoreTime<this.best[trial.id])this.best[trial.id]=this.scoreTime
      this.bay.effect('complete',this.player.position.clone().addScaledVector(this.player.direction,3.5),1)
    }
    this.onResult()
  }
  crosses(p:Piece,radius:number){
    const a=p.previous.clone().sub(this.goal)
    const b=v(p.body.translation()).sub(this.goal)
    const from=a.dot(this.normal),to=b.dot(this.normal)
    if(from===to||from*to>0)return false
    return a.lerp(b,from/(from-to)).length()<radius
  }
  step() {
    if(!this.current||this.state!=='racing')return
    if(!this.started){
      // The gondola keeps moving while the player reads the briefing.
      if(this.current.id==='tram')this.check?.()
      return
    }
    const {id,total}=this.current
    this.scoreTime=this.bay.time-this.clock
    if(this.check){
      const score=this.check()
      if(typeof score==='string')return this.result(false,score)
      if(score>this.score&&score<total)this.bay.effect('ring',this.goal,.8)
      this.score=score
    }else if(id==='basket'){
      for(const p of this.bay.pieces.values()){
        if(p.spec.item!=='ball'||p===this.hand.held)continue
        if(this.crosses(p,this.current.radius-.33)){this.score=1;break}
      }
    }else if(id==='demolition')this.score=Math.min(total,this.base-this.countHall())
    else if(id==='strike'){
      for(let i=this.pins.length-1;i>=0;i--){
        const {body}=this.pins[i]
        if(!body.isValid())return this.result(false,'A pin went missing. Try the wrecking ball or Pulse.')
        if(up.clone().applyQuaternion(body.rotation()).y<.49||body.translation().y<.3){
          this.pins.splice(i,1)
          this.score++
        }
      }
    }else if(id==='freight'){
      if(!this.cargo?.body.isValid())return this.result(false,'The crate broke. Ease off W before the bridge.')
      const position=v(this.cargo.body.translation())
      if(position.y< -1.7)return this.result(false,'Cargo overboard. Aim for the center of the bridge.')
      if(position.distanceTo(this.goal)<this.current.radius&&position.y<2.1&&this.hand.held!==this.cargo)this.score=1
    }else if(id==='gap'||this.current.route){
      const ride=this.player.fleet.current
      if(!ride||ride.p!==this.vehicle)return this.result(false,'Stay in the vehicle to finish the run.')
      const pos=v(ride.p.body.translation())
      if(id==='gap'){
        if(pos.z< -80&&pos.z> -137&&Math.abs(pos.x)<13&&ride.ground>1&&pos.y>=0&&pos.y<2)this.score=1
        if(pos.z< -143)return this.result(false,'You overshot the pier. Use less boost.')
        if(pos.y< -1.8)return this.result(false,'You missed the landing. Hold W and stay straight.')
      }else if(id==='postale'&&pos.clone().sub(this.goal).dot(this.normal)< -9){
        return this.result(false,'Missed a gate. Start banking before you reach the next ring.')
      }else if((id==='slalom'||id==='bank'||id==='express'||id==='wake')&&pos.clone().sub(this.goal).dot(this.normal)< -7){
        return this.result(false,id==='wake'?'Missed a gate. Start turning earlier and save boost for the arch.':'Missed a gate. Ease off W and steer sooner.')
      }else if(this.crosses(ride.p,this.current.radius-.2)){
        this.score++
        this.bay.effect('ring',pos,.8)
        if(this.score<total)this.setGate(this.current)
      }
    }
    if(this.score>=total)this.result(true)
  }
}
