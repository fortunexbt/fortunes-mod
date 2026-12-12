import { COURSE_FORMAT, type Course, CourseRun, coursePoint, gateError, startError, validCourse } from './course'
import type { Timeline, FieldSave } from './record'
import { vec } from './kit'

export class CourseSession{
  draft?:Course
  run?:CourseRun
  private resume?:()=>void
  onResult:()=>void=()=>{}
  constructor(private timeline:Timeline){}
  get active(){return !!this.resume}
  begin(map:FieldSave['map'],name:string){
    const t=this.timeline
    const save=t.save(map)
    const reason=startError(save)
    if(reason)return reason
    if(this.active)return 'Finish this course first.'
    this.resume=t.suspend()
    this.draft={format:COURSE_FORMAT,name,save,gates:[]}
    t.hand.cancel()
    return ''
  }
  add(){
    const {draft}=this,{user:p,bay}=this.timeline
    if(!draft)return ''
    if(p.fleet.driver!==draft.save.data.pilot.ride)return 'Return to your starting vehicle or start over.'
    const point=coursePoint(p),reason=gateError(draft,point)
    if(reason)return reason
    draft.gates.push(point)
    bay.effect('ring',vec(point),.72)
    return ''
  }
  undo(){return this.draft?.gates.pop()}
  race(course:Course){
    if(!validCourse(course))throw new Error('Invalid course')
    this.resume??=this.timeline.suspend()
    this.timeline.reset(course.save.data)
    this.draft=undefined
    this.run=new CourseRun(course)
  }
  step(){
    const {run}=this
    if(run?.state!=='racing'||run.waiting)return
    const {user,bay}=this.timeline
    const score=run.score
    run.step(user)
    if(run.score>score)bay.effect(run.record?'complete':'ring',user.position.clone().addScaledVector(user.direction,2.1),.85)
    if(run.state!=='racing')this.onResult()
  }
  leave(){
    this.resume?.()
    this.resume=undefined
    this.run=undefined
    this.draft=undefined
  }
}
