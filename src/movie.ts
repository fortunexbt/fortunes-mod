import { audioBitrate, mp4, preroll, rate, Track } from './mp4'

type MovieOptions={
  width:number; height:number; fps:number; frames:number
  duration?:number; bitrate?:number; audio?:AudioBuffer
}

export function movieSupported(){
  return typeof VideoEncoder==='function'&&typeof VideoFrame==='function'
}

async function settings(width:number,height:number,fps:number,bitrate:number){
  const blocks=Math.ceil(width/16)*Math.ceil(height/16),speed=blocks*fps
  const level=blocks<=3600&&speed<=108000&&bitrate<=14e6?'1f'
    :blocks<=5120&&speed<=216000&&bitrate<=20e6?'20'
    :blocks<=8704&&speed<=522240&&bitrate<=50e6?'2a'
    :speed<=983040?'33':'34'
  if(movieSupported()){
    for(const profile of ['6400','4d00','42e0']){
      const config:VideoEncoderConfig={
        codec:`avc1.${profile}${level}`,width,height,bitrate,framerate:fps,
        latencyMode:'quality',avc:{format:'avc'},
      }
      if((await VideoEncoder.isConfigSupported(config).catch(()=>null))?.supported)return config
    }
  }
  throw new Error('H.264 export is unavailable in this browser')
}

// Wait for the native queue to drain without buffering raw frames in JS.
// Closing a codec need not fire dequeue, so cancellation also wakes the waiter.
class Output {
  private failure?:unknown
  private wake?:()=>void
  codec?:VideoEncoder|AudioEncoder
  constructor(readonly track:Track){}
  output=(chunk:EncodedVideoChunk|EncodedAudioChunk,meta?:EncodedVideoChunkMetadata|EncodedAudioChunkMetadata)=>{
    try{this.track.add(chunk,meta?.decoderConfig?.description)}
    catch(error){this.stop(error)}
  }
  error=(error:DOMException)=>this.stop(error)
  check(){if(this.failure)throw this.failure}
  stop(error?:unknown){
    this.failure??=error
    if(this.codec&&this.codec.state!=='closed')this.codec.close()
    this.wake?.()
  }
  async drain(){
    const codec=this.codec
    if(codec&&codec.encodeQueueSize>=4){
      await new Promise<void>(resolve=>{
        this.wake=resolve
        codec.ondequeue=()=>{if(codec.encodeQueueSize<4)resolve()}
      })
      codec.ondequeue=null
      this.wake=undefined
    }
    this.check()
  }
}

async function soundtrack(out:Output,buffer:AudioBuffer,duration:number){
  if(typeof AudioEncoder!=='function'||typeof AudioData!=='function'||buffer.sampleRate!==rate||buffer.numberOfChannels!==2)return
  const config:AudioEncoderConfig={
    codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:audioBitrate,aac:{format:'aac'},
  }
  if(!(await AudioEncoder.isConfigSupported(config)).supported)return
  out.check()
  const encoder=new AudioEncoder(out)
  out.codec=encoder
  encoder.configure(config)
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
  const block=new Float32Array(8192*2)
  for(let i=-preroll;i<duration;i+=8192){
    const count=Math.min(8192,Math.ceil((duration-i)/1024)*1024),end=Math.min(duration,i+count)
    const offset=Math.max(0,-i),start=Math.max(0,i)
    block.fill(0)
    block.set(left.subarray(start,end),offset)
    block.set(right.subarray(start,end),count+offset)
    const data=new AudioData({
      format:'f32-planar',numberOfFrames:count,numberOfChannels:2,sampleRate:rate,
      timestamp:Math.round((i+preroll)*1e6/rate),data:block.subarray(0,count*2),
    })
    try{encoder.encode(data)}finally{data.close()}
    await out.drain()
  }
  await encoder.flush()
  out.check()
  return out.track
}

export async function createMovie({width,height,fps,frames,duration=frames/fps,
  bitrate=Math.round(Math.min(80e6,Math.max(3e6,width*height*fps*.25))),audio}:MovieOptions){
  const ticks=Math.round(duration*rate)
  if(![width,height].every(n=>Number.isInteger(n)&&n>0&&n<=4096&&n%2===0)||
    !(fps>=1&&fps<=120&&Number.isInteger(frames)&&frames>0&&ticks<=0xffffffff&&
      ticks>Math.round((frames-1)*rate/fps)&&ticks<=Math.round(frames*rate/fps)))
    throw new RangeError('Invalid movie dimensions or frame range')
  const config=await settings(width,height,fps,bitrate)
  const video=new Output(new Track(fps)),sound=new Output(new Track())
  const encoder=new VideoEncoder(video)
  video.codec=encoder
  try{encoder.configure(config)}catch(error){video.stop(error);throw error}
  let count=0,busy=false,closed=false,hasAudio=false,aborted:DOMException|undefined
  const time=(i:number)=>Math.round(i*1e6/fps)
  function close(error?:unknown){
    video.stop(error)
    sound.stop(error)
    video.track.clear()
    sound.track.clear()
    audio=undefined
    closed=true
  }
  function check(){
    if(aborted)throw aborted
    if(closed)throw new Error('Movie already closed')
    if(busy)throw new Error('Await the previous movie operation first')
    video.check()
  }
  return {
    get hasAudio(){return hasAudio},
    cancel(){
      if(closed)return
      aborted??=new DOMException('Movie cancelled','AbortError')
      close(aborted)
    },
    async frame(canvas:HTMLCanvasElement){
      check()
      busy=true
      try{
        if(count>=frames||canvas.width!==width||canvas.height!==height)
          throw new RangeError('Unexpected movie frame or canvas size')
        const timestamp=time(count),end=count+1===frames?Math.round(duration*1e6):time(count+1)
        // Capture before the first await. WebGL may discard its back buffer.
        const frame=new VideoFrame(canvas,{timestamp,duration:end-timestamp,alpha:'discard'})
        try{encoder.encode(frame,{keyFrame:count%Math.round(2*fps)===0})}finally{frame.close()}
        count++
        await video.drain()
        video.check()
        busy=false
      }catch(error){close(error);throw aborted??error}
    },
    async finish(buffer=audio){
      check()
      busy=true
      try{
        if(count!==frames)throw new Error('Incomplete movie')
        await encoder.flush()
        video.check()
        video.stop()
        const pts=video.track.pts
        if(pts.length!==frames||new Set(pts).size!==frames||pts.some(p=>p<0||p>=ticks))
          throw new Error('Video encoder dropped or mistimed frames')
        if(buffer){
          try{
            const track=await soundtrack(sound,buffer,ticks)
            if(track){
              const blob=mp4(width,height,ticks,video.track,track)
              hasAudio=true
              return blob
            }
          }catch{
            if(aborted)throw aborted
          }
        }
        if(aborted)throw aborted
        return mp4(width,height,ticks,video.track)
      }catch(error){throw aborted??error}
      finally{close()}
    },
  }
}
