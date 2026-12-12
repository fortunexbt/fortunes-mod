// Each chunk is [u8 last][bytes]. Safari kills a DataChannel on an oversize
// send, so max must already include maxMessageSize.
export function chunks(msg:Uint8Array,max:number):Uint8Array<ArrayBuffer>[]{
  const room=max-1,out:Uint8Array<ArrayBuffer>[]=[]
  if(room<1)throw new RangeError('max')
  let at=0
  do{
    const n=Math.min(room,msg.length-at),c=new Uint8Array(n+1)
    c[0]=at+n>=msg.length?1:0
    c.set(msg.subarray(at,at+n),1)
    out.push(c)
    at+=n
  }while(at<msg.length)
  return out
}

export class Joiner{
  private parts:Uint8Array[]=[]
  private size=0
  constructor(readonly cap:number){}
  push(b:Uint8Array):Uint8Array|undefined{
    if(!b.length)throw new RangeError('short')
    this.size+=b.length-1
    if(this.size>this.cap){this.parts=[];this.size=0;throw new RangeError('cap')}
    this.parts.push(b.slice(1))
    if(!b[0])return
    const out=new Uint8Array(this.size)
    let at=0
    for(const p of this.parts){out.set(p,at);at+=p.length}
    this.parts=[];this.size=0
    return out
  }
}
