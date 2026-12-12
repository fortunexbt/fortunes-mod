import { Quaternion, Vector3 } from 'three'
import { validSave } from '../storage'
import type { XYZ } from '../world-contract'
import type { Explorer } from './explorer'
import { mix, STEP, tuple, up, vec, type XYZW } from './kit'
import type { FieldSave } from './record'
import type { Outcome } from './trials'
import { row, unit, within } from './validate'

export const COURSE_FORMAT='fortunes-mod/course/1'
export const GATE_LIMIT=32
export const GATE_SPACING=5
export type Course={format:typeof COURSE_FORMAT;name:string;save:FieldSave;gates:XYZ[]}
type Sample=[number,...XYZ,...XYZW]
export type CourseRecord={time:number;ghost:Sample[]}
const sampleLimit=2048

function startBody({data:{pilot,world}}:FieldSave){
  return pilot.ride?world.bodies.find(b=>b.spec.id===pilot.ride):undefined
}

// The pilot follows the chassis before physics advances, so the two positions
// can differ by one tick. Use the actual seat for placement, replay and timing.
export function courseStart(save:FieldSave):XYZ{
  const state=startBody(save)?.state
  return state?[state[0],state[1],state[2]]:save.data.pilot.location
}
export function coursePoint(player:Explorer):XYZ{
  return tuple(player.fleet.current?.p.body.translation()??player.position)
}
export function gateRadius(course:Course){return course.save.data.pilot.ride?3.5:2}
export function gateNormal(course:Course,index:number){
  return vec(course.gates[index-1]??courseStart(course.save)).sub(vec(course.gates[index])).setY(0).normalize()
}

function inBounds(x:number,y:number,z:number,ride:number){
  return y>=(ride?-45:-34)&&x*x+y*y+z*z<=(ride?595**2:540**2)
}
export function startError(save:FieldSave){
  if(!validSave(save))return 'Could not save this scene. Try a different start.'
  const {guest,pilot}=save.data
  if(guest)return 'Switch to solo to lay a course.'
  if(pilot.flying)return 'Turn off free flight to set the start.'
  if(pilot.tumble)return 'Get back up to set the start.'
  if(!inBounds(...courseStart(save),pilot.ride))return 'Move back inside the map.'
  if(pilot.ride&&startBody(save)?.state[15]!==0)return 'Unpin the vehicle to set the start.'
  return ''
}

export function gateError(course:Course,point:XYZ,index=course.gates.length){
  if(index>=GATE_LIMIT)return `A course can have up to ${GATE_LIMIT} gates.`
  if(!row(point)||!inBounds(...point,course.save.data.pilot.ride))return 'Move back inside the map.'
  const last=course.gates[index-1]??courseStart(course.save)
  if(Math.hypot(point[0]-last[0],point[2]-last[2])<GATE_SPACING){
    return index?`Leave at least ${GATE_SPACING} m between gates.`:`Place the first gate at least ${GATE_SPACING} m from the start.`
  }
  return ''
}

export function validCourse(value:unknown):value is Course{
  try{
    const c=value as Course
    if(c.format!==COURSE_FORMAT||Object.keys(c).length!==4||typeof c.name!=='string')return false
    if(!c.name||c.name.length>48||c.name.trim()!==c.name||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(c.name))return false
    if(!Array.isArray(c.gates)||!c.gates.length||c.gates.length>GATE_LIMIT||startError(c.save))return false
    for(let i=0;i<c.gates.length;i++)if(gateError(c,c.gates[i],i))return false
    return true
  }catch{return false}
}

export function validRecord(value:unknown):value is CourseRecord{
  const r=value as CourseRecord
  if(!r||!within(r.time,0,1e9)||!Array.isArray(r.ghost)||r.ghost.length<2||r.ghost.length>sampleLimit)return false
  let last=-1
  for(const s of r.ghost){
    if(!row(s,8,1e9)||s[0]<=last||!inBounds(s[1],s[2],s[3],1)||!unit(s.slice(4),4))return false
    last=s[0]
  }
  return r.ghost[0][0]===0&&last===r.time
}

const endRotation=new Quaternion()
export function ghostAt(record:CourseRecord,seconds:number,out:Vector3,rotation?:Quaternion){
  if(!within(seconds,0,record.time))return false
  const frames=record.ghost
  let lo=0,hi=frames.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(frames[mid][0]<=seconds)lo=mid
    else hi=mid
  }
  const a=frames[lo],b=frames[hi],t=(seconds-a[0])/(b[0]-a[0])
  out.set(mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t))
  rotation?.fromArray(a,4).slerp(endRotation.fromArray(b,4),t)
  return true
}

export class CourseRun {
  readonly goal=new Vector3()
  readonly normal=new Vector3()
  readonly radius:number
  score=0
  scoreTime=0
  waiting=true
  state:Outcome='racing'
  reason=''
  record?:CourseRecord
  private ticks=0
  private every=6
  private ghost:Sample[]=[]
  private readonly last=new Vector3()
  private readonly position=new Vector3()
  private readonly offset=new Vector3()
  private readonly previousRotation=new Quaternion()
  private readonly rotation=new Quaternion()

  constructor(readonly course:Course){
    this.radius=gateRadius(course)
    this.aim()
    this.last.fromArray(courseStart(course.save))
    const seat=startBody(course.save)
    if(seat)this.previousRotation.fromArray(seat.state,3)
    else this.previousRotation.setFromAxisAngle(up,course.save.data.pilot.yaw)
    this.sample(this.last,this.previousRotation)
  }
  private aim(){
    this.goal.fromArray(this.course.gates[this.score])
    this.normal.copy(gateNormal(this.course,this.score))
  }
  private sample(p:Vector3,q:Quaternion){
    this.ghost.push([this.scoreTime,p.x,p.y,p.z,q.x,q.y,q.z,q.w])
    // Keep an entire long run at a lower rate instead of losing the finish.
    if(this.ghost.length>sampleLimit){
      this.ghost=this.ghost.filter((_,i)=>i%2===0)
      this.every*=2
    }
  }
  private lose(reason:string){
    this.state='lost'
    this.reason=reason
  }
  go(){this.waiting=false}
  step(player:Explorer){
    if(this.waiting||this.state!=='racing')return
    const {ride}=this.course.save.data.pilot
    const seat=player.fleet.current?.p
    if(ride&&(!seat?.body.isValid()||seat.spec.id!==ride))return this.lose('Stay in the starting vehicle.')
    if(player.flying||player.tumbling||!ride&&player.fleet.driver)return this.lose('Stay on foot for this course.')
    const {position:p,last,goal,normal,offset,rotation:q}=this
    if(seat){
      seat.body.translation(p)
      seat.body.rotation(q)
    }else{
      p.copy(player.position)
      q.setFromAxisAngle(up,player.yaw)
    }
    // A respawn or reset must never trace a line through the intervening gates.
    if(!inBounds(p.x,p.y,p.z,ride)||last.distanceToSquared(seat?.previous??player.previous)>1e-6||last.distanceToSquared(p)>16){
      return this.lose('You left the course. Retry from the start.')
    }
    this.scoreTime=++this.ticks*STEP
    let crossed=0
    while(this.score<this.course.gates.length){
      const from=offset.subVectors(last,goal).dot(normal),to=offset.subVectors(p,goal).dot(normal)
      if(from<=0||to>0)break
      const t=from/(from-to)
      if(t<=crossed||offset.lerpVectors(last,p,t).distanceToSquared(goal)>=this.radius**2)break
      crossed=t
      if(++this.score===this.course.gates.length){
        this.scoreTime=(this.ticks-1+t)*STEP
        this.sample(offset,this.previousRotation.slerp(q,t))
        this.record={time:this.scoreTime,ghost:this.ghost}
        this.state='won'
        return
      }
      this.aim()
    }
    if(this.ticks%this.every===0)this.sample(p,q)
    last.copy(p)
    this.previousRotation.copy(q)
  }
}
