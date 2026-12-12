import { recipes, type Voice } from './voices'
import { between } from './synthesis'

type Sample={rate:number;data:Float32Array<ArrayBuffer>}
type Source=Voice|'air'|'leftBank'|'rightBank'

// Discrete returns from the control building and crane precede a darker,
// diffuse tail from the opposite shore. Generate independent channels.
function reflections():Sample {
  const rate=48000,data=new Float32Array(Math.round(rate*1.83))
  const decay=Math.exp(-4.3/rate)
  let low=0,amount=1
  for(let i=Math.round(rate*.036);i<data.length;i++){
    const n=Math.random()-.5
    low+=.35*(n-low)
    data[i]=(low+.25*n)*.048*amount
    amount*=decay
  }
  for(const [t,l] of [[.021,.39],[.043,-.25],[.079,.22],[.143,-.19],[.271,.105],[.432,.067]]){
    data[Math.round((t+between(-.004,.004))*rate)]+=l
  }
  return {rate,data}
}

// No audio device is opened until a gesture. Use the title screen's idle
// slices for synthesis; a requested sound is always available on demand.
export class Bank {
  private readonly queue=new Set<Source>([
    'click','latch','chime','step','air','leftBank','rightBank','tine','haze','bass','kick','rim','brush',
    'weight','hit','concrete','wood','ball','sweep','field','splash','spray',
    ...Object.keys(recipes) as Voice[],
  ])
  private readonly prepared=new Map<Source,Sample>()
  private timer?:number
  private idle?:number

  constructor(){
    if(typeof window!=='undefined')this.schedule()
  }

  private render(name:Source) {
    this.queue.delete(name)
    if(name==='air'){
      const data=new Float32Array(124951)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      return {rate:32000,data}
    }
    if(name==='leftBank'||name==='rightBank')return reflections()
    const clip=recipes[name]()
    return {rate:clip.rate,data:clip.finish()}
  }
  private schedule(){
    if(!this.queue.size)return
    if(window.requestIdleCallback){
      this.idle=window.requestIdleCallback(this.warm,{timeout:350})
    }else{
      this.timer=window.setTimeout(this.warm,22)
    }
  }
  private readonly warm=(budget?:IdleDeadline)=>{
    const start=performance.now()
    for(const name of this.queue){
      if(budget&&!budget.didTimeout&&budget.timeRemaining()<3)break
      this.prepared.set(name,this.render(name))
      if(performance.now()-start>1.3)break
    }
    this.schedule()
  }
  take(name:Source){
    const sample=this.prepared.get(name)??this.render(name)
    this.prepared.delete(name)
    return sample
  }
  dispose(){
    if(this.timer!==undefined)window.clearTimeout(this.timer)
    if(this.idle!==undefined)window.cancelIdleCallback(this.idle)
    this.prepared.clear()
    this.queue.clear()
  }
}
