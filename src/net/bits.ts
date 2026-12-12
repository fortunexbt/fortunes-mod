// Little-endian byte codec for the state channel. Writers grow; readers throw
// RangeError('short') instead of reading past the end, so corrupt packets fail fast.
const short=()=>new RangeError('short')

export class Writer{
  private b:Uint8Array
  private d:DataView
  private n=0
  constructor(cap=256){this.b=new Uint8Array(cap);this.d=new DataView(this.b.buffer)}
  private room(k:number){
    if(this.n+k<=this.b.length)return
    const b=new Uint8Array(Math.max(this.b.length*2,this.n+k))
    b.set(this.b)
    this.b=b
    this.d=new DataView(b.buffer)
  }
  u8(n:number){this.room(1);this.d.setUint8(this.n,n);this.n++}
  u16(n:number){this.room(2);this.d.setUint16(this.n,n,true);this.n+=2}
  u32(n:number){this.room(4);this.d.setUint32(this.n,n,true);this.n+=4}
  i8(n:number){this.room(1);this.d.setInt8(this.n,n);this.n++}
  i16(n:number){this.room(2);this.d.setInt16(this.n,n,true);this.n+=2}
  i24(n:number){this.room(3);this.d.setUint16(this.n,n&0xffff,true);this.d.setUint8(this.n+2,(n>>16)&0xff);this.n+=3}
  f32(n:number){this.room(4);this.d.setFloat32(this.n,n,true);this.n+=4}
  f64(n:number){this.room(8);this.d.setFloat64(this.n,n,true);this.n+=8}
  // Arithmetic, not bitwise, so ids and counters stay exact past 2^31.
  vu(n:number){
    if(!(n>=0&&Number.isSafeInteger(n)))throw new RangeError('vu')
    do{const low=n%128;n=Math.floor(n/128);this.u8(n?low|128:low)}while(n)
  }
  zz(n:number){
    if(!Number.isSafeInteger(n))throw new RangeError('zz')
    this.vu(n<0?-2*n-1:2*n)
  }
  bytes(b:Uint8Array){this.room(b.length);this.b.set(b,this.n);this.n+=b.length}
  get size(){return this.n}
  mark(){return this.n}
  rewind(at:number){this.n=Math.max(0,Math.min(this.n,at))}
  done(){return this.b.slice(0,this.n)}
}

export class Reader{
  private d:DataView
  private n=0
  constructor(private b:Uint8Array){this.d=new DataView(b.buffer,b.byteOffset,b.byteLength)}
  private at(k:number){
    const n=this.n
    if(!(k>=0&&n+k<=this.b.length))throw short()
    this.n+=k
    return n
  }
  u8(){return this.d.getUint8(this.at(1))}
  u16(){return this.d.getUint16(this.at(2),true)}
  u32(){return this.d.getUint32(this.at(4),true)}
  i8(){return this.d.getInt8(this.at(1))}
  i16(){return this.d.getInt16(this.at(2),true)}
  i24(){const n=this.at(3);return (this.d.getUint16(n,true)|this.d.getUint8(n+2)<<16)<<8>>8}
  f32(){return this.d.getFloat32(this.at(4),true)}
  f64(){return this.d.getFloat64(this.at(8),true)}
  // 8 groups hold 2^56, past MAX_SAFE_INTEGER; longer runs are corrupt.
  vu(){
    let n=0,scale=1
    for(let i=0;i<8;i++){
      const b=this.u8()
      n+=(b&127)*scale
      if(b<128){
        if(!Number.isSafeInteger(n))break
        return n
      }
      scale*=128
    }
    throw new RangeError('vu')
  }
  zz(){const n=this.vu();return n%2?-(n+1)/2:n/2}
  bytes(n:number){const at=this.at(n);return this.b.slice(at,at+n)}
  get left(){return this.b.length-this.n}
}
