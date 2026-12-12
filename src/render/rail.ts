import type { Quaternion, Vector3 } from 'three'
import { clamp, mix } from '../sim/kit'
import type { Optics } from './optics'

export type CameraMark={time:number;position:Vector3;rotation:Quaternion;lens:number;depth:number;blur:number}
const close=1/30

// Limit tangents at each end of a shot. A path through two marks on the same
// side of a wall should never overshoot the wall on the way round a corner.
function tangent(u:number,v:number,du:number,dv:number){
  const a=du>0?u/du:0,b=dv>0?v/dv:0
  return a*b>0?2*a*b/(a+b):0
}

export class Rail{
  readonly marks:CameraMark[]=[]
  at(t:number){return this.marks.find(m=>Math.abs(m.time-t)<close)}
  mark(time:number,o:Optics){
    const old=this.at(time)
    const mark:CameraMark={time:old?.time??time,position:o.camera.position.clone(),rotation:o.camera.quaternion.clone(),lens:o.camera.fov,depth:o.focus,blur:o.aperture}
    if(old)this.marks.splice(this.marks.indexOf(old),1,mark)
    else{
      this.marks.push(mark)
      this.marks.sort((a,b)=>a.time-b.time)
    }
  }
  remove(time:number){
    const m=this.at(time)
    if(m)this.marks.splice(this.marks.indexOf(m),1)
  }
  apply(time:number,o:Optics){
    const keys=this.marks
    if(!keys.length)return
    let i=0
    while(i+2<keys.length&&keys[i+1].time<time)i++
    const a=keys[i],b=keys[i+1]??a
    const prev=keys[i-1]??a,next=keys[i+2]??b
    const span=b.time-a.time
    const t=span?clamp((time-a.time)/span,0,1):0
    const smooth=t*t*(3-2*t)
    const c=o.camera
    for(const axis of ['x','y','z'] as const){
      const start=a.position[axis],end=b.position[axis]
      const entry=tangent(start-prev.position[axis],end-start,a.time-prev.time,span)
      const exit=tangent(end-start,next.position[axis]-end,span,next.time-b.time)
      c.position[axis]=mix(start,end,smooth)+t*(1-t)*span*((1-t)*entry-t*exit)
    }
    c.quaternion.slerpQuaternions(a.rotation,b.rotation,smooth)
    c.fov=mix(a.lens,b.lens,smooth)
    o.focus=mix(a.depth,b.depth,smooth)
    o.aperture=mix(a.blur,b.blur,smooth)
    c.updateProjectionMatrix()
  }
}
