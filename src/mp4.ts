// One clock for the movie, PCM samples and the 60 Hz simulation.
export const rate=48000
export const audioBitrate=192000
// WebKit can silence the opening AAC block. Encode two quiet packets first
// and remove them with the same edit that trims the codec priming samples.
export const preroll=2048
type Bytes=Uint8Array<ArrayBuffer>
type Group={data:Blob; count:number; start:number; offset:number}

function join(parts:Bytes[]){
  const bytes=new Uint8Array(parts.reduce((size,p)=>size+p.length,0))
  let pos=0
  for(const p of parts){bytes.set(p,pos);pos+=p.length}
  return bytes
}
function words(values:number[]){
  const bytes=new Uint8Array(values.length*4),view=new DataView(bytes.buffer)
  for(let i=0;i<values.length;i++)view.setUint32(i*4,values[i])
  return bytes
}
const u32=(...values:number[])=>words(values)
const u16=(...values:number[])=>Uint8Array.from(values.flatMap(x=>[x>>>8,x]))
const text=(name:string)=>new TextEncoder().encode(name)
function box(name:string,...parts:Bytes[]){
  return join([u32(parts.reduce((n,p)=>n+p.length,8)),text(name),...parts])
}
const full=(name:string,flags:number,...parts:Bytes[])=>box(name,u32(flags),...parts)
const matrix=u32(65536,0,0,0,65536,0,0,0,1<<30)
const ftyp=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'))
const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)))

function avc1(width:number,height:number,config:Bytes){
  return box('avc1',u32(0,1),new Uint8Array(16),u16(width,height),u32(72<<16,72<<16,0),
    u16(1),new Uint8Array(32),u16(24,65535),box('avcC',config))
}
function mp4a(config:Bytes){
  function descriptor(tag:number,...parts:Bytes[]){
    const data=join(parts)
    if(data.length>127)throw new Error('Unsupported AAC configuration')
    return join([Uint8Array.of(tag,data.length),data])
  }
  const decoder=descriptor(4,Uint8Array.of(0x40,0x15,0,0x18,0),u32(audioBitrate,audioBitrate),descriptor(5,config))
  // WebKit supplies the entire ES_Descriptor. Chromium provides only its
  // AudioSpecificConfig, which needs the surrounding stream descriptors.
  const stream=config[0]===3?config:descriptor(3,Uint8Array.of(0,2,0),decoder,descriptor(6,Uint8Array.of(2)))
  return box('mp4a',u32(0,1,0,0),u16(2,16,0,0),u32(rate*65536),full('esds',0,stream))
}

function timings(name:string,values:number[]){
  const runs:number[]=[]
  for(const n of values){
    if(n===runs.at(-1))runs[runs.length-2]++
    else runs.push(1,n)
  }
  return full(name,0,u32(runs.length/2),words(runs))
}

// Keep only half a second of compressed samples in JS at once. Blob parts
// let the browser spool the rest and assemble the file without a giant copy.
export class Track {
  readonly groups:Group[]=[]
  readonly pts:number[]=[]
  private readonly sizes:number[]=[]
  private readonly keys:number[]=[]
  private readonly batch:Bytes[]=[]
  private config?:Bytes
  private size=0
  constructor(readonly fps=0){}
  add(chunk:EncodedVideoChunk|EncodedAudioChunk,description?:AllowSharedBufferSource){
    if(description){
      const bytes=ArrayBuffer.isView(description)
        ?new Uint8Array(description.buffer,description.byteOffset,description.byteLength)
        :new Uint8Array(description)
      if(!this.config)this.config=bytes.slice()
      else if(this.config.length!==bytes.length||this.config.some((v,i)=>bytes[i]!==v))
        throw new Error('Codec settings changed during the movie')
    }
    this.size+=chunk.byteLength
    if(this.size>512*1024*1024)throw new Error('Movie too large. Try a shorter clip.')
    const bytes=new Uint8Array(chunk.byteLength)
    chunk.copyTo(bytes)
    this.batch.push(bytes)
    this.sizes.push(bytes.length)
    this.pts.push(Math.round(chunk.timestamp*rate/1e6))
    if(this.fps&&chunk.type==='key')this.keys.push(this.sizes.length)
    if(this.batch.length>=Math.ceil((this.fps||rate/1024)/2))this.seal()
  }
  private seal(){
    const count=this.batch.length
    if(!count)return
    const index=this.sizes.length-count
    this.groups.push({data:new Blob(this.batch),count,start:this.fps?Math.round(index*rate/this.fps):index*1024,offset:0})
    this.batch.length=0
  }
  clear(){
    this.batch.length=this.groups.length=this.sizes.length=this.pts.length=this.keys.length=0
    this.config=undefined
  }
  header(duration:number,width=0,height=0){
    this.seal()
    if(!this.config?.length||!this.sizes.length)throw new Error('Missing codec data')
    const video=!!this.fps,id=video?1:2
    const sample=video?avc1(width,height,this.config):mp4a(this.config)
    const tables=[full('stsd',0,u32(1),sample)]
    const mediaDuration=video?duration:this.sizes.length*1024
    let lead=0
    if(video){
      if(this.keys[0]!==1)throw new Error('Missing opening keyframe')
      const time=(i:number)=>Math.round(i*rate/this.fps)
      const offsets=this.pts.map((pts,i)=>pts-time(i))
      lead=offsets.reduce((shift,n)=>Math.max(shift,-n),0)
      tables.push(timings('stts',this.pts.map((_,i)=>(i+1===this.pts.length?duration:time(i+1))-time(i))))
      // An encoder may return B-frames in decode order. Offset their display
      // times and trim the corresponding preroll with an edit list.
      if(lead)tables.push(timings('ctts',offsets.map(n=>n+lead)))
      tables.push(full('stss',0,u32(this.keys.length),words(this.keys)))
    }else{
      // Core Audio reports zero for its first PTS but emits three extra
      // packets for a block-aligned input, including 2112 priming samples.
      const extra=this.sizes.length-Math.ceil((duration+preroll)/1024)
      lead=preroll+(Math.max(0,-this.pts[0])||(extra===3?2112:Math.max(0,extra)*1024))
      if(lead+duration>mediaDuration)throw new Error('Incomplete audio')
      tables.push(full('stts',0,u32(1,this.sizes.length,1024)))
    }
    const chunks:number[]=[]
    for(let i=0;i<this.groups.length;i++){
      const count=this.groups[i].count
      if(count!==this.groups[i-1]?.count)chunks.push(i+1,count,1)
    }
    tables.push(full('stsc',0,u32(chunks.length/3),words(chunks)),
      full('stsz',0,u32(0,this.sizes.length),words(this.sizes)),
      full('stco',0,u32(this.groups.length),words(this.groups.map(g=>g.offset))))
    const minf=box('minf',video?full('vmhd',1,u32(0,0)):full('smhd',0,u32(0)),dinf,box('stbl',...tables))
    const hdlr=full('hdlr',0,u32(0),text(video?'vide':'soun'),u32(0,0,0),text(video?'Video\0':'Audio\0'))
    const mdhd=full('mdhd',0,u32(0,0,rate,mediaDuration),u16(0x55c4,0))
    const tkhd=full('tkhd',3,u32(0,0,id,0,duration,0,0,0),u16(video?0:256,0),matrix,u32(width*65536,height*65536))
    const edits=lead||duration!==mediaDuration?box('edts',full('elst',0,u32(1,duration,lead,65536))):new Uint8Array()
    return box('trak',tkhd,edits,box('mdia',mdhd,hdlr,minf))
  }
}

export function mp4(width:number,height:number,duration:number,video:Track,audio?:Track){
  const mvhd=full('mvhd',0,u32(0,0,rate,duration,65536),u16(256,0),u32(0,0),matrix,new Uint8Array(24),u32(audio?3:2))
  const header=()=>box('moov',mvhd,video.header(duration,width,height),audio?.header(duration)??new Uint8Array())
  const start=ftyp.length+header().length+8
  const groups=[...video.groups,...(audio?.groups??[])].sort((a,b)=>a.start-b.start)
  let offset=start
  for(const group of groups){group.offset=offset;offset+=group.data.size}
  return new Blob([ftyp,header(),u32(offset-start+8),text('mdat'),...groups.map(g=>g.data)],{type:'video/mp4'})
}
