import { Quaternion, Vector3 } from 'three'
import { type Q, unquant } from './wire'

type Sample={t:number;cut:number;p:Vector3;r:Quaternion;f:number}

// Decision B: three samples in host ms. It holds past the newest sample and never
// extrapolates, and it never blends two samples from different cuts.
export class Track{
  private s:Sample[]=[]
  // Flags of the sample the last at() landed on (asleep, fixed, powered).
  flags=0
  push(t:number,cut:number,q:Q,interval:number){
    const s=this.s,p=new Vector3(),r=new Quaternion()
    unquant(q,p,r)
    const x={t,cut,p,r,f:q.f},top=s.at(-1)
    if(!top||t>top.t){
      // A gap means the body sat still on the host, so start the motion one interval back.
      if(top&&top.cut===cut&&t-top.t>1.5*interval)s.push({...top,t:t-interval})
      s.push(x)
    }
    else{
      const i=s.findIndex(o=>o.t>=t)
      if(s[i].t===t)s[i]=x
      else s.splice(i,0,x)
    }
    while(s.length>3)s.shift()
  }
  at(t:number,cut:number,p:Vector3,r:Quaternion):'move'|'hold'|'none'{
    const s=this.s,top=s.at(-1)
    if(!top)return 'none'
    let i=s.length-1
    while(i>=0&&s[i].t>t)i--
    if(i===s.length-1)return this.put(top,p,r,'hold')
    if(i<0)return this.put(s[0],p,r,'move')
    const a=s[i],b=s[i+1]
    if(a.cut!==b.cut)return b.cut===cut?this.put(b,p,r,b===top?'hold':'move'):this.put(a,p,r,'move')
    const k=(t-a.t)/(b.t-a.t)
    p.lerpVectors(a.p,b.p,k)
    r.slerpQuaternions(a.r,b.r,k)
    this.flags=b.f
    return 'move'
  }
  private put(x:Sample,p:Vector3,r:Quaternion,out:'move'|'hold'){
    p.copy(x.p)
    r.copy(x.r)
    this.flags=x.f
    return out
  }
  get newest(){return this.s.at(-1)?.t??-Infinity}
  clear(){this.s.length=0}
}
