export const unit = (value:number) => Math.min(1,Math.max(0,value))
export const between = (lo:number,hi:number) => lo+(hi-lo)*Math.random()
export const ratio = (steps:number) => 2**(steps/12)

const tau=Math.PI*2

// A clip is rendered once. A pile of splintering crates costs a handful of
// sample voices, even when each individual crack contains hundreds of modes.
export class Clip {
  readonly data: Float32Array<ArrayBuffer>
  private seed:number
  constructor(readonly length:number,readonly rate=32000,seed=16381) {
    this.data=new Float32Array(Math.ceil(length*rate))
    this.seed=seed
  }
  random() {
    let n=this.seed
    n^=n<<13
    n^=n>>>17
    n^=n<<5
    this.seed=n
    return (n>>>0)/4294967296
  }
  // Constant-frequency partials use a rotating phasor with the exponential
  // damping folded into the rotation. The glide branch models pitched attacks.
  tone(at:number,time:number,level:number,hz:number,end=hz,attack=.00065,decay=6,glide=.035) {
    const {rate,data}=this
    if(hz>.475*rate || end>.475*rate)return this
    const a=Math.round(at*rate),length=Math.min(data.length-a,Math.round(time*rate))
    const rise=Math.max(1,Math.floor(attack*rate))
    const damp=Math.exp(-decay/Math.max(1,length-rise))
    const tail=Math.max(1,Math.min(length*.24,rate*.01))
    if(hz===end){
      const theta=tau*hz/rate
      const cs=Math.cos(theta),sn=Math.sin(theta)
      let x=level,y=0
      for(let i=0;i<length;i++){
        data[a+i]+=y*Math.min(1,i/rise,(length-i)/tail)
        const m=i<rise?1:damp
        const nx=(x*cs-y*sn)*m
        y=(x*sn+y*cs)*m
        x=nx
      }
    }else{
      const k=Math.exp(-1/(glide*rate)),base=tau*end/rate
      let extra=tau*(hz-end)/rate,phase=0
      for(let i=0;i<length;i++){
        data[a+i]+=Math.sin(phase)*level*Math.min(1,i/rise,(length-i)/tail)
        if(i>=rise)level*=damp
        phase+=base+extra
        extra*=k
      }
    }
    return this
  }
  // Band-limited stochastic excitation. Density below one represents separate
  // grains moving across a surface, e.g. sand under a boot or rain on sheet metal.
  noise(at:number,time:number,level:number,hz:number,q=.75,attack=.0004,decay=6,density=1) {
    const {rate,data}=this
    const w=tau*Math.min(hz/rate,.45),alpha=Math.sin(w)/(2*q)
    const b=alpha/(1+alpha),a1=2*Math.cos(w)/(1+alpha),a2=(alpha-1)/(alpha+1)
    const a=Math.round(at*rate),length=Math.min(data.length-a,Math.round(time*rate))
    const rise=Math.max(1,Math.floor(attack*rate))
    const damp=Math.exp(-decay/Math.max(1,length-rise)),tail=Math.max(1,Math.min(length*.33,rate*.016))
    const norm=Math.sqrt(3*b/density)
    let x1=0,x2=0,y1=0,y2=0
    for(let i=0;i<length;i++){
      const r=this.random()
      const x=r<density?(2*r/density-1)*norm:0
      const y=x-x2+a1*y1+a2*y2
      data[a+i]+=y*level*Math.min(1,i/rise,(length-i)/tail)
      if(i>=rise)level*=damp
      x2=x1;x1=x;y2=y1;y1=y
    }
    return this
  }
  modes(at:number,frequencies:number[],level:number,time:number,scale=1,attack=.00045){
    for(let i=0;i<frequencies.length;i++){
      const h=i/Math.max(1,frequencies.length-1)
      this.tone(at+.0006*this.random(),time*(1-.69*h),level*(.72+this.random()*.42)/(1+1.7*h),frequencies[i]*scale,undefined,attack)
    }
    return this
  }
  // Softly limit occasional grains before peak-normalizing the reusable source.
  finish(){
    const {data}=this
    let peak=.0001
    for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]))
    const gain=1.35/peak
    for(let i=0;i<data.length;i++){
      const x=data[i]*gain
      data[i]=x*(1-.154*x*x)
    }
    return data
  }
}
