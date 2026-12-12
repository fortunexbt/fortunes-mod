import { type PerspectiveCamera, Vector3 } from 'three'
import type { MapId } from '../locations'
import { between, unit } from './synthesis'
import type { Voice } from './voices'
import type { Bank } from './bank'

export type Mode='menu'|'game'|'pause'|'rewind'|'slow'

function gain(c:BaseAudioContext,out:AudioNode,volume=1) {
  const node=c.createGain()
  node.gain.value=volume
  node.connect(out)
  return node
}

function harborImpulse(c:BaseAudioContext,bank:Bank) {
  const channels=[bank.take('leftBank'),bank.take('rightBank')]
  const ratio=channels[0].rate/c.sampleRate
  const impulse=c.createBuffer(2,Math.floor(channels[0].data.length/ratio),c.sampleRate)
  for(const [ch,{data}] of channels.entries()){
    if(ratio===1){
      impulse.copyToChannel(data,ch)
    }else{
      const out=impulse.getChannelData(ch),gain=Math.sqrt(ratio)
      for(let i=0;i<out.length;i++){
        const phase=i*ratio,index=Math.floor(phase)
        const a=data[index],b=data[index+1]??0
        out[i]=(a+(b-a)*(phase-index))*gain
      }
    }
  }
  return impulse
}

export class Mixer {
  private readonly master:GainNode
  private readonly effects:GainNode
  private readonly music:GainNode
  private readonly cover:BiquadFilterNode
  private readonly windows:BiquadFilterNode
  private readonly sceneShots=new Map<AudioBufferSourceNode,AudioParam>()
  private readonly loops=new Set<()=>void>()
  readonly world:GainNode
  readonly feature:GainNode
  readonly air:GainNode
  readonly ui:GainNode
  readonly score:GainNode
  readonly echo:ConvolverNode
  readonly ear=new Vector3()
  private readonly right=new Vector3(1,0,0)
  private readonly front=new Vector3(0,0,-1)
  private readonly targets=new WeakMap<AudioParam,number>()
  private readonly voices=new Map<Voice,AudioBuffer>()
  private readonly reversed=new Map<Voice,AudioBuffer>()
  private readonly spots:Spot[]=[]
  private readonly airBuffer:AudioBuffer
  private lastTick=-1
  private duckUntil=0
  private crest=-100
  private wake=0
  private soundCount=0
  mode:Mode='menu'
  map:MapId='bay'
  roof=0
  musicOn=true
  fxOn=true
  get time(){return this.c.currentTime}
  get slow(){return this.mode==='slow'?.6:1}

  constructor(readonly c:BaseAudioContext,private bank:Bank){
    this.master=gain(c,c.destination,0)
    const guard=c.createWaveShaper()
    guard.curve=Float32Array.from({length:2049},(_,i)=>.98*Math.tanh((i/1024-1)*1.17))
    guard.connect(this.master)
    const limiter=c.createDynamicsCompressor()
    limiter.threshold.value=-12
    limiter.knee.value=11
    limiter.ratio.value=8
    limiter.attack.value=.002
    limiter.release.value=.19
    limiter.connect(guard)
    const hp=c.createBiquadFilter()
    hp.type='highpass'
    hp.Q.value=-2
    hp.frequency.value=25
    hp.connect(limiter)
    this.effects=gain(c,hp,0)
    this.ui=gain(c,this.effects)
    this.music=gain(c,hp,0)
    this.score=gain(c,this.music)
    this.cover=c.createBiquadFilter()
    this.cover.type='lowpass'
    this.cover.Q.value=-4
    this.cover.frequency.value=18500
    this.cover.connect(this.effects)
    this.world=gain(c,this.cover)
    this.feature=gain(c,this.cover)
    this.windows=c.createBiquadFilter()
    this.windows.type='lowpass'
    this.windows.frequency.value=18500
    this.windows.Q.value=-4
    this.windows.connect(this.cover)
    this.air=gain(c,this.windows)
    this.echo=c.createConvolver()
    this.echo.normalize=false
    this.echo.buffer=harborImpulse(c,bank)
    this.echo.connect(this.world)
    const air=bank.take('air')
    this.airBuffer=c.createBuffer(1,air.data.length,air.rate)
    this.airBuffer.copyToChannel(air.data,0)
  }
  settings(master:number,music:number,effects:number){
    this.musicOn=music>0&&master>0
    this.fxOn=effects>0&&master>0
    this.slide(this.master.gain,unit(master),.012)
    this.slide(this.music.gain,unit(music)*.68,.02)
    this.slide(this.effects.gain,unit(effects),.012)
  }
  slide(param:AudioParam,target:number,fade=.052){
    if(!Number.isFinite(target))return
    const prev=this.targets.get(param)
    if(prev!==undefined&&Math.abs(prev-target)<=Math.abs(target)*.0015)return
    this.targets.set(param,target)
    param.setTargetAtTime(target,this.time,fade)
  }
  changeMap(map:MapId){
    this.map=map
    this.roof=0
    this.lastTick=this.crest=this.duckUntil=-100
    for(const stop of this.loops)stop()
    this.loops.clear()
    // Fade out delayed sounds too. A storm or an echo from the previous
    // scene should never arrive after travelling to another map.
    for(const spot of this.spots)spot.fade()
    this.spots.length=0
    const now=this.time
    for(const [shot,volume] of this.sceneShots){
      volume.cancelScheduledValues(now)
      volume.setTargetAtTime(0,now,.006)
      shot.stop(now+.047)
    }
    this.sceneShots.clear()
  }
  listen(camera:PerspectiveCamera,mode:Mode,under:number,cockpit:boolean) {
    this.mode=mode
    this.ear.copy(camera.position)
    this.right.set(1,0,0).applyQuaternion(camera.quaternion)
    this.front.set(0,0,-1).applyQuaternion(camera.quaternion)
    const time=this.time
    if(time-this.lastTick<1/36)return false
    this.lastTick=time
    const paused=mode==='pause'||mode==='menu',back=mode==='rewind'
    const clear=back?1850:mode==='slow'?5450:paused?3750:cockpit?8050:18500
    const elapsed=time-this.crest
    const duck=elapsed<.81?.164:elapsed<1.68?.53:1
    const ceiling=elapsed>.118&&elapsed<.93?Math.min(clear,2350):clear
    const focus=back?.085:paused?.29:1
    this.slide(this.cover.frequency,ceiling*(585/ceiling)**under,under>.3?.019:elapsed<1?.051:.105)
    this.slide(this.world.gain,focus*duck,duck<.2?.024:.065)
    this.slide(this.feature.gain,focus,.045)
    this.slide(this.windows.frequency,18500*.051**this.roof,.088)
    this.slide(this.air.gain,(back?.19:paused?.66:1)*duck*(1-.68*this.roof),.145)
    const dip=time<this.duckUntil
    this.slide(this.score.gain,(elapsed<2.6?.117:dip?.54:1)*(back?.27:mode==='pause'?.55:1)*(1-.52*under),dip?.036:.46)
    for(let i=this.spots.length-1;i>=0;i--){
      const spot=this.spots[i]
      if(time>spot.end)this.spots.splice(i,1)
      else spot.track(false)
    }
    this.wake=0
    return true
  }
  transition(){this.crest=this.time;this.duck(4.3)}
  duck(seconds:number){this.duckUntil=Math.max(this.duckUntil,this.time+seconds)}
  pan(p:Vector3,distance=this.ear.distanceTo(p)){
    const {ear,right}=this
    const x=(p.x-ear.x)*right.x+(p.y-ear.y)*right.y+(p.z-ear.z)*right.z
    return Math.max(-.93,Math.min(.93,x/(distance+.34)))
  }
  behind(p:Vector3,distance:number) {
    const {ear,front}=this
    const z=(p.x-ear.x)*front.x+(p.y-ear.y)*front.y+(p.z-ear.z)*front.z
    return unit(-z/(distance+.3))
  }
  sample(name:Voice,back=false){
    const bank=back?this.reversed:this.voices
    const cached=bank.get(name)
    if(cached)return cached
    let buffer:AudioBuffer
    if(back){
      const original=this.sample(name)
      buffer=this.c.createBuffer(1,original.length,original.sampleRate)
      buffer.getChannelData(0).set(original.getChannelData(0))
      buffer.getChannelData(0).reverse()
    }else{
      const clip=this.bank.take(name)
      buffer=this.c.createBuffer(1,clip.data.length,clip.rate)
      buffer.copyToChannel(clip.data,0)
    }
    bank.set(name,buffer)
    return buffer
  }
  play(to:AudioNode,name:Voice,amp:number,rate=1,at=this.time,pan=0,gate=Infinity){
    if(amp<.0004||!Number.isFinite(amp+rate+at)||this.soundCount>=(to===this.feature?184:164))return at
    const {c}=this
    const sample=this.sample(name,rate<0)
    const src=c.createBufferSource()
    src.buffer=sample
    const speed=Math.max(.24,Math.min(4,Math.abs(rate)))
    src.playbackRate.value=speed
    let dest=to
    if(pan!==0){
      const place=c.createStereoPanner()
      place.pan.value=Math.max(-1,Math.min(1,pan))
      place.connect(to)
      dest=place
    }
    const envelope=gain(c,dest,amp)
    src.connect(envelope)
    this.soundCount++
    if(to===this.air||to===this.world||to===this.feature)this.sceneShots.set(src,envelope.gain)
    src.onended=()=>{this.soundCount--;this.sceneShots.delete(src)}
    const duration=sample.duration/speed
    const end=at+Math.min(duration,gate)
    src.start(at)
    if(gate<duration){
      const tail=Math.min(.23,gate*.39)
      envelope.gain.setValueAtTime(amp,end-tail)
      envelope.gain.linearRampToValueAtTime(0,end)
      src.stop(end+.004)
    }
    return end
  }
  at(point:Vector3,level:number,size=8,send=.24,delay:number|'now'=0,outside=false){
    // Concurrent shards are mixed as a bounded cluster. Keep control feedback
    // and music outside this budget so a collapse cannot steal a user's input.
    const priority=delay==='now'
    if(priority?this.spots.length>=64:this.wake>=21||this.spots.length>=55||this.soundCount>139)return
    if(!this.fxOn||!Number.isFinite(point.x+point.y+point.z+level))return
    const d=this.ear.distanceTo(point)
    if(d>Math.max(92,size*15)||level/(1+d/size)<.007)return
    const spot=new Spot(this,point.clone(),level,size,send,delay,outside)
    this.spots.push(spot)
    this.wake++
    return spot
  }
  outdoors(point:Vector3,level:number,size:number,send=.32){
    return this.at(point,level,size,send,0,true)
  }
  sustain(shape:number|number[],out:AudioNode=this.air) {
    const {c}=this
    const tonal=Array.isArray(shape)
    let wave:PeriodicWave|undefined
    let src:AudioScheduledSourceNode|undefined
    let pitch:AudioParam,volume:AudioParam,position:AudioParam
    let offTime=0
    const stop=()=>{
      if(!src)return
      this.slide(volume,0,.008)
      src.stop(this.time+.063)
      src=undefined
      this.loops.delete(stop)
    }
    return (level:number,hz:number,pan=0,fade=.085) => {
      const now=this.time
      if(!this.fxOn||level<.0001){
        if(!src)return
        this.slide(volume,0,fade)
        if(now-offTime>Math.max(.7,fade*9))stop()
        return
      }
      offTime=now
      if(!src){
        const panner=c.createStereoPanner()
        position=panner.pan
        position.value=pan
        panner.connect(out)
        const amp=gain(c,panner,0)
        volume=amp.gain
        if(tonal){
          const osc=c.createOscillator()
          wave??=c.createPeriodicWave(new Float32Array(shape.length+1),new Float32Array([0,...shape]))
          osc.setPeriodicWave(wave)
          pitch=osc.frequency
          osc.connect(amp)
          osc.start()
          src=osc
        }else{
          const source=c.createBufferSource()
          source.buffer=this.airBuffer
          source.loop=true
          source.playbackRate.value=between(.834,1.14)
          const filter=c.createBiquadFilter()
          filter.type='bandpass'
          filter.Q.value=shape
          pitch=filter.frequency
          source.connect(filter).connect(amp)
          source.start(now,between(0,3.8))
          src=source
        }
        pitch.value=hz
        this.loops.add(stop)
      }
      this.slide(pitch,hz,Math.min(.128,fade))
      // Give a band of air the same approximate level at different resonances.
      const compensation=tonal?1:Math.sqrt(shape*1800/hz)
      this.slide(volume,level*compensation,fade)
      this.slide(position,pan,.063)
    }
  }
}

class Spot {
  private readonly panner:StereoPannerNode
  private readonly shade:BiquadFilterNode
  private readonly dry:GainNode
  private readonly wet:GainNode
  private readonly when:number
  end:number
  constructor(private mix:Mixer,private point:Vector3,private level:number,
    private size:number,private send:number,delay:number|'now',private outside:boolean){
    const {c}=mix
    this.dry=gain(c,outside?mix.air:delay==='now'?mix.feature:mix.world)
    this.wet=gain(c,mix.echo)
    this.panner=c.createStereoPanner()
    this.panner.connect(this.dry)
    this.panner.connect(this.wet)
    this.shade=c.createBiquadFilter()
    this.shade.type='lowpass'
    this.shade.Q.value=-3
    this.shade.connect(this.panner)
    this.end=this.when=mix.time+(delay==='now'?0:Math.max(0,point.distanceTo(mix.ear)-2)/343+delay)
    this.track(true)
  }
  fade(){
    this.mix.slide(this.dry.gain,0,.008)
    this.mix.slide(this.wet.gain,0,.008)
  }
  track(first:boolean){
    const {mix,point,level,size,send}=this
    const distance=mix.ear.distanceTo(point)
    const reach=1/Math.sqrt(1+(distance/size)**2)
    const high=17700/(1+.049*distance+mix.behind(point,distance)*1.86)
    const wet=level*send*.73*reach**.68*(this.outside?1-.94*mix.roof:1+.93*mix.roof)
    const pan=mix.pan(point,distance)
    if(first){
      this.dry.gain.value=level*reach
      this.wet.gain.value=wet
      this.shade.frequency.value=high
      this.panner.pan.value=pan
      return
    }
    mix.slide(this.dry.gain,level*reach)
    mix.slide(this.wet.gain,wet)
    mix.slide(this.shade.frequency,high)
    mix.slide(this.panner.pan,pan,.023)
  }
  play(name:Voice,amp:number,rate=1,delay=0){
    const end=this.mix.play(this.shade,name,amp,rate*this.mix.slow,this.when+delay/this.mix.slow)
    this.end=Math.max(this.end,end)
    return this
  }
}
