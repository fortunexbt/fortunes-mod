import { paintContext } from './station/finish'
import { PerspectiveCamera, PointLight } from 'three'
import { Soundscape } from './audio'
import { Location, type MapId, interpolation } from './locations'
import { preferences } from './preferences'
import { CameraRig } from './render/camera'
import { Optics } from './render/optics'
import { Title } from './render/title'
import { clamp, STEP, swatches } from './sim/kit'
import { Eruptions } from './vfx'

export type Phase='title'|'play'|'pause'|'photo'

export type Playback={time:number;alpha:number;elapsed:number;slow:boolean;printing:boolean;rewind?:boolean}

export class Runtime {
  readonly prefs=preferences()
  readonly audio=new Soundscape()
  readonly o:Optics
  readonly rig:CameraRig
  readonly title:Title
  readonly worlds=new Map<MapId,Location>()
  readonly burst=new Eruptions()
  private readonly firstView=new PerspectiveCamera()
  private readonly radiance=new PointLight(0xff9966,0)
  private active?:Location
  private simulationDebt=0
  private seconds=0
  private pulse=0
  private lastStorm=0
  private lastSize=0
  private mean=0
  private count=0
  private good=0
  private titleTime=0
  private frozenTime=0
  private alpha=1
  pointer={x:0,y:0}
  slow=false
  flashlight=false
  fps=0
  attach:(scene:Location)=>void=()=>{}

  constructor(readonly canvas:HTMLCanvasElement){
    this.o=new Optics(canvas)
    this.rig=new CameraRig(this.o)
    this.title=new Title(this.o)
    this.o.scene.add(this.burst.root,this.radiance)
    this.apply(true)
  }

  // Milliseconds of frame time not yet simulated.
  get behind(){return this.simulationDebt*1000}

  get(id:MapId){
    let scene=this.worlds.get(id)
    if(!scene){
      scene=new Location(id,this.o,this.audio)
      scene.bay.actors.gore=this.prefs.gore
      this.worlds.set(id,scene)
      this.attach(scene)
    }
    return scene
  }

  apply(reset=false){
    const p=this.prefs
    this.audio.settings(p.muted?0:p.volume,p.music,p.effects)
    for(const scene of this.worlds.values())scene.bay.actors.gore=p.gore
    if(reset||this.o.quality!==p.quality){
      this.o.quality=p.quality
      this.o.scale=1
      this.o.size()
      this.lastSize=this.seconds
    }
  }

  select(scene:Location){
    if(this.active===scene)return
    if(this.active)this.active.active=false
    this.active=scene
    scene.active=true
    this.clear()
  }

  clear(){
    this.rig.clear()
    this.alpha=1
    this.pulse=0
    this.simulationDebt=0
    this.slow=false
    this.lastStorm=this.seconds+10
    this.lastSize=this.seconds
    this.count=this.mean=this.good=0
  }

  // Reject isolated hitches while loading a world. Only a sustained change
  // in frame time should resize the HDR and depth targets.
  timing(dt:number,playing:boolean){
    this.seconds+=dt
    if(dt>.18||dt<=0||!playing)return
    this.mean+=dt
    if(++this.count<25||this.mean<.72)return
    const frame=this.mean/this.count
    this.fps=Math.round(1/frame)
    this.mean=this.count=0
    if(!this.prefs.adaptive||this.seconds<this.lastSize+2)return
    this.good=frame<.018?this.good+1:0
    let scale=this.o.scale
    if(frame>.024)scale-=frame>.038?.14:.074
    if(this.good>3){scale+=.05;this.good=0}
    scale=clamp(scale,.62,1)
    if(scale!==this.o.scale){
      this.o.scale=scale
      this.o.size()
      this.lastSize=this.seconds
    }
  }

  step(scene:Location,dt:number){
    const {timeline,trials}=scene
    if(trials.settled||scene.courses.run?.waiting){
      this.alpha=1
      this.simulationDebt=0
      scene.player.view(1)
      scene.hand.target()
      return
    }
    if(timeline.active){
      timeline.seek(dt*2.7)
      this.alpha=1
      this.simulationDebt=0
      return
    }
    this.simulationDebt=Math.min(STEP*5,this.simulationDebt+dt*(this.slow?.19:1))
    while(this.simulationDebt>=STEP){
      this.simulationDebt-=STEP
      scene.tick()
      if(trials.current&&trials.state!=='racing'||scene.courses.run&&scene.courses.run.state!=='racing'){
        this.alpha=1
        this.simulationDebt=0
        return
      }
    }
    this.alpha=clamp(this.simulationDebt/STEP,0,1)
  }

  draw(scene:Location,phase:Phase,dt:number,take?:Playback){
    const {o,rig,prefs,burst,radiance,title}=this
    if(this.active!==scene)this.select(scene)
    const {bay,player,timeline,motion,controls}=scene
    const menu=phase==='title',photo=phase==='photo'
    const live=phase==='play'
    const rewind=take?.rewind??timeline.active
    const second=menu?undefined:scene.second
    const pair=!!second&&!photo&&!scene.remote
    const crew=menu?[]:timeline.others
    o.split(pair)
    scene.hideSeats(menu)
    const tool=!photo&&!menu&&!scene.courses.active&&!player.fleet.driver&&!player.tumbling
    title.visible=menu
    o.flashlight=this.flashlight&&!menu
    o.rewind=rewind?1:0
    o.slow=this.slow&&live?1:0
    o.night=menu?.113:bay.settings.night
    o.rain=menu?0:bay.settings.rain
    const rate=rewind?0:this.slow?.19:1
    const elapsed=take?take.elapsed:menu?dt*clamp(prefs.motion*1.3,0,1):live?dt*rate:0
    let t=this.frozenTime
    if(take){
      this.alpha=take.alpha
      t=take.time
      o.rush=0
    }else if(menu){
      this.titleTime+=elapsed
      t=this.titleTime+15
      title.update(this.titleTime,this.pointer.x*prefs.motion,this.pointer.y*prefs.motion)
      o.rush=0
    }else if(photo){
      rig.photoView(controls,dt)
      o.rush=0
    }else{
      t=interpolation(bay.time,this.alpha)
      this.frozenTime=t
      rig.play(scene,this.alpha,live?dt:0,prefs)
    }
    burst.update(t,o.camera,menu?[]:bay.chaos.events,o.quality)
    radiance.intensity=burst.intensity
    radiance.position.copy(burst.lightPoint)
    radiance.color.copy(burst.glow)
    if(live&&!rewind){
      if(o.rain>.61&&scene.id!=='alpine'&&this.seconds>=this.lastStorm){
        this.pulse=o.rain
        this.lastStorm=this.seconds+7+Math.random()*22
        this.audio.lightning(this.pulse)
      }
      this.pulse*=Math.exp(-elapsed*9)
      rig.shake(t,prefs.motion*Math.min(1.2,motion.shake+burst.shake))
    }
    o.strobe=menu?0:Math.min(1.52,burst.flash+this.pulse)*(.32+.68*prefs.motion)
    const visible=!menu&&!player.tumbling&&(photo||(player.fleet.driver?!player.cockpit:prefs.thirdPerson))
    scene.avatar.root.visible=visible&&o.camera.position.distanceToSquared(player.eye)>.27
    const own=scene.looks[0]
    if(scene.avatar.root.visible||(crew.length||scene.solid.feeds.active)&&!player.tumbling)scene.avatar.update(scene.hand,t,this.alpha,own?.avatar??prefs.avatar,swatches[own?.outfit??prefs.outfit])
    scene.fields.foreground=!menu&&!scene.courses.active
    for(const {seat} of crew){
      const view=scene.seatView(seat),guest=view.player,look=scene.looks[seat]
      guest.view(this.alpha)
      view.avatar.root.visible=!guest.tumbling&&o.camera.position.distanceToSquared(guest.eye)>.27
      if(!guest.tumbling)view.avatar.update(view.hand,t,this.alpha,look?.avatar??(prefs.avatar==='foreman'?'auditor':'foreman'),look&&swatches[look.outfit])
      view.fields.visible=true
      view.fields.foreground=false
      view.fields.update(t,elapsed,!photo&&!guest.tumbling&&!guest.fleet.driver,view.avatar.palm)
    }
    if(!menu)scene.solid.feeds.update(scene,this.alpha,t,take?.printing?t:this.seconds)
    scene.draw(menu?1:this.alpha,t,elapsed,tool)
    o.render(t,tool&&!scene.avatar.root.visible)
    if(!take?.printing){
      const mode=take?.elapsed?take.rewind?'rewind':take.slow?'slow':'game':menu?'menu':!live?'pause':rewind?'rewind':this.slow?'slow':'game'
      this.audio.update(dt,player,scene.hand,o.camera,mode,scene.id)
    }
    if(second&&pair){
      const guest=second.player
      this.firstView.copy(o.camera,false)
      second.rig.play(second,this.alpha,live?dt:0,prefs,second.thirdPerson)
      if(live&&!rewind)second.rig.shake(t,prefs.motion*Math.min(1.2,motion.shake+burst.shake))
      const avatar=scene.avatar.root.visible
      scene.avatar.root.visible=!player.tumbling&&o.camera.position.distanceToSquared(player.eye)>.27
      const visible=!guest.tumbling&&(guest.fleet.driver?!guest.cockpit:second.thirdPerson)
      second.avatar.root.visible=visible&&o.camera.position.distanceToSquared(guest.eye)>.27
      scene.fields.foreground=false
      second.fields.foreground=true
      const show=!guest.fleet.driver&&!guest.tumbling
      scene.fields.update(t,0,tool,scene.avatar.palm)
      second.fields.update(t,0,show,second.avatar.root.visible?second.avatar.palm:undefined)
      // Re-cull scenery without advancing the simulation or emitters twice.
      scene.solid.feeds.update(scene,this.alpha,t,this.seconds)
      for(const area of scene.areas)area.update(t,0,o.camera.position,o.night)
      scene.solid.update(o.camera,this.alpha)
      o.render(t,show&&!second.avatar.root.visible,true)
      o.camera.copy(this.firstView,false)
      scene.avatar.root.visible=avatar
    }
  }
  thumbnail(scene:Location){
    this.draw(scene,'pause',0)
    const ctx=paintContext(480,270)
    const out=ctx.canvas
    const {width:w,height:h}=this.canvas
    const scale=Math.max(out.width/w,out.height/h)
    ctx.drawImage(this.canvas,(out.width-w*scale)/2,(out.height-h*scale)/2,w*scale,h*scale)
    return out.toDataURL('image/jpeg',.84)
  }
}
