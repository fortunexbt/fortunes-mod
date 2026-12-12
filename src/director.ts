import { Vector3 } from 'three'
import { Location } from './locations'
import { createMovie } from './movie'
import { throughCamera } from './render/cctv'
import { Rail } from './render/rail'
import type { Replay } from './sim/replay'
import { clamp, forward, heading } from './sim/kit'
import type { Effect } from './sim/types'
import { download } from './storage'
import type { Play } from './play'

const fps=60
const nextPaint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
const stages=new WeakMap<Location,Location>()
const look=new Vector3()
const target=new Vector3()
type Recorder=Awaited<ReturnType<typeof createMovie>>

export class Director{
  readonly rail=new Rail()
  readonly reel:Replay
  readonly stage:Location
  time=0
  start=0
  end:number
  speed=1
  playing=true
  camera='follow'
  offline=false
  printing=false
  progress=0
  quality=720
  private previous=-1
  private stop?:()=>void

  constructor(readonly app:Play){
    const {scene,runtime}=app
    this.reel=scene.timeline.review()
    this.end=this.reel.length
    this.time=Math.max(0,this.end-6)
    // Allocate on the first replay, never on a photo or the ordinary play path.
    // The stage has its own damage journal, vehicles, moving supports and actors.
    this.stage=stages.get(scene)??new Location(scene.id,runtime.o,runtime.audio,true)
    stages.set(scene,this.stage)
    this.stage.bay.actors.gore=runtime.prefs.gore
    this.stage.motion.clear()
    this.stage.hand.active=scene.hand.active
    runtime.select(this.stage)
  }
  get duration(){return (this.end-this.start)/this.speed}
  get canTrack(){return this.rail.marks.length>1}
  get mark(){return this.rail.at(this.time)}

  dispose(){
    this.cancel()
    this.stage.motion.clear()
    this.app.runtime.select(this.app.scene)
  }
  cancel(){this.stop?.()}
  seek(time:number){
    this.playing=false
    this.time=clamp(time,0,this.reel.length)
    this.previous=-1
  }
  select(view:string){
    this.camera=view
    this.offline=false
    if(view==='free')this.app.runtime.rig.startPhoto(true)
  }
  command(action:string,value=''){
    const {runtime}=this.app
    if(action==='play'){
      this.playing=!this.playing
      if(this.playing&&(this.time>=this.end-.0001||this.time<this.start))this.seekStart()
    }
    else if(action==='speed')this.speed=this.speed===1?.5:this.speed===.5?.25:1
    else if(action==='in'){
      this.start=Math.min(this.time,this.end-.1)
      this.seek(this.start)
    }else if(action==='out'){
      this.end=Math.max(this.time,this.start+.1)
      this.seek(this.end)
    }else if(action==='reset'){
      this.start=0
      this.end=this.reel.length
    }else if(action==='jump')this.seek(Number(value))
    else if(action==='view')this.select(value)
    else if(action==='mark'){
      this.playing=false
      this.rail.mark(this.time,runtime.o)
      this.app.note(this.canTrack?'Camera path ready':'Move the playhead and set a second camera mark')
    }else if(action==='remove'){
      this.rail.remove(this.time)
      if(!this.canTrack&&this.camera==='track')this.select('free')
    }else if(action==='quality')this.quality=this.quality===720?1080:720
    else if(action==='print'){void this.export();return}
    this.app.paint()
  }
  private seekStart(){
    this.time=this.start
    this.previous=-1
  }
  private frameView(alpha:number,seconds:number){
    const {rig,o}=this.app.runtime
    const {camera}=o
    this.offline=false
    if(this.camera==='track'){this.rail.apply(this.time,o);return}
    if(this.camera==='free'){
      rig.photoView(this.app.scene.controls,this.printing?0:seconds)
      return
    }
    o.aperture=0
    camera.fov=67
    if(this.camera.startsWith('ch')){
      const signal=this.stage.bay.circuits.source(Number(this.camera.slice(2)))
      if(signal){
        throughCamera(camera,signal,alpha)
        camera.updateProjectionMatrix()
        return
      }
      this.offline=true
    }
    const p=this.camera==='guest'&&this.stage.second?this.stage.second.player:this.stage.player
    const ride=p.fleet.current
    const piece=ride?.p??this.stage.bay.pieces.get(p.tumble)
    if(piece){
      piece.body.translation(target)
      if(piece.body.isDynamic())target.lerp(piece.previous,1-alpha)
    }else target.copy(p.eye).y-=.36
    const size=ride?Math.max(4,...ride.p.spec.size):2
    const distance=ride?size*1.52:4.7
    if(ride){
      ride.p.body.rotation(camera.quaternion)
      camera.quaternion.slerp(ride.p.prevRot,1-alpha)
      look.copy(forward).applyQuaternion(camera.quaternion)
      look.y=0
      look.normalize()
    }else look.copy(forward).applyQuaternion(heading(p.yaw))
    look.multiplyScalar(-distance)
    look.y=distance*(ride?.385:.348)
    const span=look.length()
    look.normalize()
    const hit=this.stage.bay.cast(target,look,span,p.body,c=>{
      const part=this.stage.bay.bodyPiece(c)
      return !part||part!==piece&&part.spec.human?.actor!==p.tumble&&!ride?.machine?.ids.has(part.spec.id)
    })
    camera.position.copy(target).addScaledVector(look,hit?Math.max(.35,hit.distance-.22):span)
    camera.lookAt(target)
    camera.fov=ride?61:54
    camera.updateProjectionMatrix()
  }

  draw(seconds:number,collect?:(e:Effect)=>void){
    const {stage,reel,app}=this
    const {runtime}=app
    const {time,alpha}=reel.seek(stage.timeline,this.time)
    const last=this.previous<0?this.time-.00001:this.previous
    const elapsed=clamp(this.time-last,0,.24)
    if(this.previous<0)stage.motion.clear()
    this.frameView(alpha,seconds)
    reel.cues(last,this.time,e=>{
      stage.motion.event(e)
      if(collect)collect(e)
      else if(this.playing)runtime.audio.event(e)
    })
    runtime.draw(stage,'photo',seconds,{time,alpha,elapsed,slow:this.speed<1,printing:this.printing})
    this.previous=this.time
  }
  tick(seconds:number){
    if(this.playing){
      this.time=Math.min(this.end,this.time+seconds*this.speed)
      if(this.time>=this.end){this.playing=false;this.app.paint()}
    }
    this.draw(seconds)
  }

  async export(){
    if(this.printing)return
    const {app,stage}=this
    const {o,audio}=app.runtime
    const before=this.time
    const ratio=o.camera.aspect
    const short=this.quality
    const width=ratio>=1?Math.round(short*Math.min(ratio,2.38)/2)*2:short
    const height=ratio>=1?short:Math.round(short/Math.max(ratio,.42)/2)*2
    const duration=Math.round(this.duration*48000)/48000
    const frames=Math.ceil(duration*fps-1e-6)
    let movie:Recorder|undefined
    let sound:ReturnType<typeof audio.offline>
    const pending:Effect[]=[]
    let cancelled=false
    this.stop=()=>{
      cancelled=true
      sound?.cancel()
      movie?.cancel()
    }
    this.playing=false
    this.printing=true
    this.progress=0
    app.input.reset()
    app.paint()
    try{
      await nextPaint()
      if(cancelled)return
      movie=await createMovie({width,height,frames,duration,fps})
      if(cancelled)return
      if(!app.runtime.prefs.muted&&app.runtime.prefs.volume&&typeof AudioEncoder==='function'){
        try{sound=audio.offline(duration)}catch{sound=undefined}
      }
      o.size(width,height,true)
      stage.solid.feeds.clear()
      this.seekStart()
      for(let i=0;i<frames&&!cancelled;i++){
        this.time=this.start+i*this.speed/fps
        this.draw(1/fps,sound?e=>pending.push(e):undefined)
        await movie.frame(app.canvas)
        if(sound&&(i%2===0||i+1===frames)){
          try{
            sound.update(2/fps,stage.player,stage.hand,o.camera,this.speed<1?'slow':'game',stage.id)
            for(const event of pending)sound.event(event)
            if(i%2===0&&i+2<frames)await sound.advance((i+2)/fps)
          }catch{
            sound.cancel()
            sound=undefined
          }
          pending.length=0
        }
        if((i&3)===0){
          this.progress=(i+1)/frames
          const bar=document.querySelector<HTMLProgressElement>('#writing')
          if(bar){
            bar.value=this.progress
            if(bar.nextElementSibling)bar.nextElementSibling.textContent=Math.floor(this.progress*100)+'%'
          }
          await nextPaint()
        }
      }
      if(cancelled)return
      const track=await sound?.finish().catch(()=>undefined)
      if(cancelled)return
      const file=await movie.finish(track)
      if(cancelled)return
      download(file,`Fortunes Mod - ${stage.name} - ${Date.now()}.mp4`)
      app.note(movie.hasAudio?'Movie saved · 60 fps':'Movie saved · no audio')
    }catch(error){
      if(!cancelled)app.note(error instanceof Error&&error.message.includes('H.264')?error.message:'Could not finish the movie. Try a shorter clip.')
    }finally{
      if(cancelled)app.note('Export cancelled')
      sound?.cancel()
      movie?.cancel()
      this.stop=undefined
      this.printing=false
      stage.solid.feeds.clear()
      this.seek(before)
      o.size()
      app.paint()
    }
  }
}
