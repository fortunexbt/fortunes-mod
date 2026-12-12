import { arcade, type GameId, instructions, titles } from '../arcade'
import type { Soundscape } from '../audio'
import { clamp, STEP } from '../sim/kit'
import { element } from './dom'
import { icon, key } from './icons'

const storageKey=(id:GameId)=>'fortunes-mod.orbita84.'+id

function record(id:GameId){
  try{
    const n=Number(localStorage.getItem(storageKey(id)))
    if(Number.isSafeInteger(n)&&n>0)return n
  }catch{}
  return 0
}

export class Cabinet{
  private readonly game
  private readonly taps=new Map<number,string>()
  private best:number
  private saved:number
  private clock=0
  private screen?:CanvasRenderingContext2D
  private pending=false
  paused=false

  constructor(readonly id:GameId,sound:Soundscape){
    this.game=arcade(id)
    this.game.cue=cue=>sound.arcade(cue)
    this.saved=this.best=record(id)
  }

  html(){
    const title=titles[this.id]
    return `<section class="cabinet" aria-label="Orbita 84 · ${title}">
      <div class="cab-frame">
        <header><span>Orbita 84</span><strong>${title}</strong><b>HI <output id="cab-best">${this.best}</output></b>
          <button type="button" class="box" id="cab-pause">Pause</button>
          <button type="button" class="box" data-cmd="back" aria-label="Leave arcade">${icon('close')}</button>
        </header>
        <div class="cab-display">
          <canvas width="320" height="240" id="cabinet" data-cab="action" aria-label="${title} · ${instructions[this.id]}"></canvas>
          <button type="button" id="cab-resume" hidden>Resume</button>
        </div>
        <div class="cab-info">
          <p>${instructions[this.id]}</p>
          <div class="cab-keys">${key('A')} ${key('D')} Steer　${key('Space')} Action　${key('Esc')} Exit</div>
          <div class="cab-pad">
            <button type="button" data-cab="left" aria-label="Left">${icon('prev')}</button>
            <button type="button" data-cab="right" aria-label="Right">${icon('forward')}</button>
            <button type="button" data-cab="action">Action</button>
          </div>
        </div>
      </div>
    </section>`
  }
  mount(){
    this.reset()
    const canvas=element<HTMLCanvasElement>('#cabinet')
    this.screen=canvas.getContext('2d',{alpha:false})??undefined
    const control=element('#cab-pause')
    control.onclick=()=>this.pause(!this.paused)
    element('#cab-resume').onclick=()=>this.pause(false)
    for(const node of document.querySelectorAll<HTMLElement>('[data-cab]')){
      node.onpointerdown=e=>{
        if(e.button!==0||this.paused)return
        e.preventDefault()
        node.setPointerCapture(e.pointerId)
        const button=node.dataset.cab??''
        this.taps.set(e.pointerId,button)
        if(button==='action')this.action()
        node.classList.add('down')
      }
      node.onlostpointercapture=e=>{
        this.taps.delete(e.pointerId)
        node.classList.remove('down')
      }
      node.oncontextmenu=e=>e.preventDefault()
    }
    this.pause(this.paused)
    if(this.screen)this.game.draw(this.screen)
  }
  action(){this.pending=true}
  reset(){
    this.pending=false
    this.taps.clear()
    this.clock=0
  }
  pause(on:boolean){
    this.reset()
    this.paused=on
    element('#cab-resume').hidden=!on
    element('#cab-pause').textContent=on?'Play':'Pause'
    for(const n of document.querySelectorAll('[data-cab].down'))n.classList.remove('down')
    if(on)this.save()
  }
  save(){
    if(this.best<=this.saved)return
    try{
      localStorage.setItem(storageKey(this.id),String(this.best))
      this.saved=this.best
    }catch{}
  }
  tick(dt:number,steer:number,action:boolean){
    if(this.paused||!this.screen)return
    this.clock+=Math.min(.1,dt)
    if(this.clock<STEP)return
    for(const id of this.taps.values()){
      if(id==='action')action=true
      else steer+=id==='left'?-1:1
    }
    const x=clamp(steer,-1,1)
    while(this.clock>=STEP){
      this.game.step({x,y:0,action:action||this.pending})
      this.pending=false
      this.clock-=STEP
    }
    if(this.game.score>this.best){
      this.best=this.game.score
      element('#cab-best').textContent=String(this.best)
    }
    if(this.game.state==='over')this.save()
    this.game.draw(this.screen)
  }
}
