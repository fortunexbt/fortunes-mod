type Bytes=Uint8Array<ArrayBuffer>

// Reads while writing so a large input never stalls on stream backpressure.
async function pipe(b:Uint8Array,s:CompressionStream|DecompressionStream,cap=Infinity){
  const w=s.writable.getWriter(),r=s.readable.getReader(),parts:Bytes[]=[]
  w.write(b as Bytes).catch(()=>{})
  w.close().catch(()=>{})
  let n=0
  for(;;){
    const {done,value}=await r.read()
    if(done)break
    n+=value.length
    if(n>cap){
      r.cancel().catch(()=>{})
      throw new RangeError('cap')
    }
    parts.push(value)
  }
  const out=new Uint8Array(n)
  let at=0
  for(const p of parts){out.set(p,at);at+=p.length}
  return out
}

export const deflate=(b:Uint8Array)=>pipe(b,new CompressionStream('deflate-raw'))
export const inflate=(b:Uint8Array,cap:number)=>pipe(b,new DecompressionStream('deflate-raw'),cap)
