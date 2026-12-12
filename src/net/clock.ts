// Section 4.7. All times are ms: local from performance.now(), remote and
// render in host ms.
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const p95=(xs:number[])=>{
  if(!xs.length)return 0
  const s=xs.slice().sort((a,b)=>a-b)
  return s[Math.min(s.length-1,Math.ceil(s.length*.95)-1)]
}

export class Clock{
  private ds:[number,number][]=[]
  private low=0
  private spread=0
  private r=NaN
  private last=NaN
  private snap=true
  extra=0
  // The lowest one-way difference is the least-delayed packet, so it is the offset.
  sample(local:number,remote:number){
    const d=local-remote,ds=this.ds
    ds.push([local,d])
    while(ds[0][0]<local-10000)ds.shift()
    let low=Infinity
    for(const s of ds)low=Math.min(low,s[1])
    this.low=low
    const recent:number[]=[]
    for(let i=ds.length-1;i>=0&&ds[i][0]>=local-2000;i--)recent.push(ds[i][1]-low)
    this.spread=p95(recent)
  }
  get offset(){return this.low}
  get jitter(){return this.spread}
  delay(interval:number){return clamp(interval+this.spread+4+this.extra,20,250)}
  advance(now:number,interval:number,newest:number){
    const target=now-this.low-this.delay(interval),dt=Number.isFinite(this.last)?Math.max(0,now-this.last):0
    // The error is taken after this frame's real time passes, or r would lead target by a frame.
    const e=target-(this.r+dt)
    if(this.snap||!(Math.abs(e)<=250))this.r=target
    else this.r+=dt*clamp(1+e/500,.95,1.05)
    this.snap=false
    if(this.r>newest){
      this.r=newest
      this.extra=Math.min(100,this.extra+10)
    }
    this.extra=Math.max(0,this.extra-2*dt/1000)
    this.last=now
    return this.r
  }
  cut(){this.snap=true}
}

export class Rtt{
  private out=new Map<number,number>()
  private xs:[number,number][]=[]
  private value=0
  private low=Infinity
  sent(id:number,now:number){
    this.out.set(id,now)
    // Lost pings would otherwise pile up.
    for(const [k,t] of this.out)if(t<now-10000)this.out.delete(k)
  }
  got(id:number,now:number){
    const t=this.out.get(id)
    if(t===undefined)return
    this.out.delete(id)
    this.sample(now-t,now)
  }
  // Ping and pong already carry `sent`, so callers with the echo use this directly.
  sample(rtt:number,now:number){
    const xs=this.xs
    xs.push([now,rtt])
    while(xs[0][0]<now-10000)xs.shift()
    let low=Infinity,sum=0,n=0
    for(const [t,x] of xs){
      low=Math.min(low,x)
      if(t>=now-2000){sum+=x;n++}
    }
    this.low=low
    this.value=sum/n
  }
  get rtt(){return this.value}
  get min(){return Number.isFinite(this.low)?this.low:this.value}
}

export class Pace{
  private e=0
  private t=1
  report(depth:number,jitter:number){
    this.t=clamp(1+Math.ceil(jitter/16.7),1,4)
    this.e+=((this.t-depth)-this.e)*.1
  }
  get target(){return this.t}
  get scale(){return clamp(1+this.e*.01,.96,1.04)}
}
