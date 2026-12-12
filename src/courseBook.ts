import { type Course, type CourseRecord, validCourse, validRecord } from './sim/course'
import { download, LocalTable } from './storage'

export type Entry={id:string;time:number;course:Course;record?:CourseRecord}
const key=()=>Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36)

// A .course travels with its starting scene. Best runs stay on this device.
export class CourseBook extends LocalTable{
  list:Entry[]=[]
  selected?:Entry
  previous=0
  improved=false
  unavailable=false
  private loading?:Promise<void>
  private memory=new Set<string>()
  private stored=new Set<string>()
  constructor(){super('FortunesMod.Courses','tracks')}
  load(){
    this.loading??=this.readBook()
    return this.loading
  }
  private async readBook(){
    try{
      const data:Entry[]=await this.request('readonly',s=>s.getAll())
      this.list=data.filter(e=>validCourse(e?.course)&&typeof e.id==='string'&&Number.isFinite(e.time))
        .sort((a,b)=>b.time-a.time)
      for(const e of this.list){
        this.stored.add(e.id)
        if(!validRecord(e.record))delete e.record
      }
    }catch{this.unavailable=true}
  }
  async add(course:Course){
    if(!validCourse(course))throw new Error('This course needs a valid route and starting scene.')
    await this.load()
    const entry:Entry={id:key(),course,time:Date.now()}
    this.list.unshift(entry)
    await this.store(entry)
    return entry
  }
  async read(file:File){
    if(file.size>32*1024*1024)throw new Error('Courses must fit in 32 MB.')
    const value=JSON.parse(await file.text())
    if(!validCourse(value))throw new Error('Choose a Fortune’s Mod .course file.')
    return this.add(value)
  }
  async remove(id:string){
    if(this.stored.has(id))await this.delete(id)
    this.stored.delete(id)
    if(this.selected?.id===id)this.selected=undefined
    this.memory.delete(id)
    this.list=this.list.filter(e=>e.id!==id)
  }
  inMemory(id:string){return this.memory.has(id)}
  private async store(entry:Entry){
    try{
      await this.request('readwrite',s=>s.put(entry))
      this.stored.add(entry.id)
      this.memory.delete(entry.id)
    }catch{
      this.memory.add(entry.id)
      this.unavailable=true
    }
  }
  async result(record?:CourseRecord){
    const entry=this.selected
    this.previous=entry?.record?.time??0
    this.improved=false
    if(!entry||!record||!validRecord(record)||this.previous&&this.previous<=record.time)return
    this.improved=true
    entry.record=record
    await this.store(entry)
  }
  export(course:Course){
    const name=course.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'Fortunes Mod'
    download(new Blob([JSON.stringify(course)],{type:'application/json'}),name+'.course')
  }
}
