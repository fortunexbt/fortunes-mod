import { clamp, cream, gold, ink, mint, pink, Screen, sprite } from './art'

export type GameId='salto'|'blocco'|'saturno'
export type Controls={x:number,y:number,action:boolean}
export type GameState='ready'|'playing'|'over'
export interface ArcadeGame {
  readonly state:GameState
  readonly score:number
  cue?:(id:string)=>void
  step(input:Controls):void
  draw(c:CanvasRenderingContext2D):void
}

export const titles={salto:'Salto',blocco:'Blocco',saturno:'Saturno'}
export const instructions={
  salto:'Steer the chair. Hold Action to jump higher, tap again in midair. Grab the coffee.',
  blocco:'Move the truck under falling parcels. Hold Action to catch the ball, aim and release.',
  saturno:'Save the ducks. Tap Action to switch rings. Left brakes, right boosts. Avoid red debris.',
}

type Cue='start'|'jump'|'bounce'|'coin'|'combo'|'hit'|'clear'|'over'
type Particle={x:number,y:number,vx:number,vy:number,life:number,tint:string}
type Note={label:string,x:number,y:number,life:number,tint:string}
const heart=sprite({p:pink,c:cream,d:'#9f275f'},
  '.pp.pp.','pcppppp','ppppppp','ppppppd','.ppppd.','..ppd..','...d...')

export abstract class Board implements ArcadeGame {
  abstract readonly id:GameId
  abstract readonly accent:string
  abstract readonly subtitle:string
  abstract readonly result:string
  abstract reset():void
  abstract play(x:number,press:boolean,held:boolean):void
  abstract paint(s:Screen):void
  cue?:(id:string)=>void
  frame=0
  time=0
  state:GameState='ready'
  score=0
  lives=3
  private held=false
  private ended=0
  private rng=0
  private dust:Particle[]=[]
  private text:Note[]=[]
  constructor(private readonly seed:number){}
  init(){
    this.rng=this.seed>>>0
    this.dust.length=this.text.length=0
    this.time=this.score=0
    this.lives=3
    this.reset()
    return this
  }
  random(){
    this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0
    return this.rng/4294967296
  }
  sound(cue:Cue){this.cue?.(cue)}
  burst(x:number,y:number,tint:string,n=9) {
    for(let i=0;i<n;i++) {
      const t=i*2.39+this.time*.08,v=.47+i%4*.59
      this.dust.push({x,y,vx:Math.cos(t)*v,vy:Math.sin(t)*v-.67,life:14+i%10,tint:i%3?tint:cream})
    }
  }
  note(label:string,x:number,y:number,tint=gold){
    const w=3*label.length+2
    this.text.push({label,x:clamp(x,w,320-w),y,life:37,tint})
  }
  miss(x:number,y:number) {
    this.burst(x,y,pink,16)
    this.lives--
    if(this.lives){
      this.sound('hit')
      return
    }
    this.state='over'
    this.ended=this.frame
    this.sound('over')
  }
  step({x,action}:Controls) {
    this.frame++
    const press=action&&!this.held
    this.held=action
    if(this.state!=='playing'){
      if(!press||this.state==='over'&&this.frame-this.ended<25)return
      this.init()
      this.state='playing'
      this.sound('start')
    }
    this.time++
    for(const d of this.dust){d.x+=d.vx;d.y+=d.vy;d.vy+=.072;d.life--}
    for(const p of this.text){p.y-=.53;p.life--}
    if(this.dust.length)this.dust=this.dust.filter(d=>d.life>0)
    if(this.text.length)this.text=this.text.filter(n=>n.life>0)
    this.play(Math.abs(x)<.14?0:clamp(x,-1,1),press,action)
  }
  draw(c:CanvasRenderingContext2D){
    c.save()
    const s=new Screen(c)
    this.paint(s)
    for(const d of this.dust){
      const size=d.life>9?2:1
      s.box(d.x,d.y,size,size,d.tint)
    }
    for(const p of this.text){
      s.text(p.label,p.x+1,p.y+1,ink,1,true)
      s.text(p.label,p.x,p.y,p.tint,1,true)
    }
    if(this.state==='ready'){
      s.box(0,0,320,17,ink)
      s.text('ORBITA 84',12,5,this.accent)
      s.text('1P',292,5,cream)
      const y=30+Math.round(2*Math.sin(this.frame*.052))
      s.title(titles[this.id].toUpperCase(),y,this.accent,this.id==='salto'?'#9e255c':'#3341a1',this.id==='salto'?6:5)
      const strip=this.id==='salto'?90:84
      s.box(65,strip-4,190,15,ink)
      s.text(this.subtitle,160,strip,this.accent,1,true)
      s.banner('PREMI AZIONE',209,this.frame%90<66?cream:this.accent)
    }else{
      s.box(0,0,320,19,ink)
      s.box(0,19,320,1,this.accent)
      s.text('1P',8,6,this.accent)
      s.text(String(this.score).padStart(7,'0'),29,6,cream)
      s.text(titles[this.id].toUpperCase(),160,6,this.accent,1,true)
      for(let i=0;i<3;i++){
        const x=269+15*i
        if(i<this.lives)heart(s,x,6)
        else s.box(x,9,7,1,'#655777')
      }
      if(this.state==='over'){
        c.globalAlpha=.54
        s.box(0,20,320,220,ink)
        c.globalAlpha=1
        s.box(37,76,246,101,ink)
        s.box(37,76,246,2,this.accent)
        s.box(37,175,246,2,this.accent)
        s.text(this.result,160,92,pink,2,true)
        s.text('PUNTI',160,119,mint,1,true)
        s.text(String(this.score).padStart(7,'0'),160,139,cream,3,true)
        if(this.frame-this.ended>=25)s.banner('RIPROVA',195,this.accent)
      }
    }
    c.restore()
  }
}
