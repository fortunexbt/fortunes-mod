import { clamp, cream, gold, ink, mint, mod, pink, type Screen, sprite } from './art'
import { Board } from './board'

const tau=Math.PI*2,gap=tau/7,inner=57,outer=91
const duck=sprite({y:gold,w:cream,d:ink,o:'#f78045',t:'#d16337'},
  '.......yyyy..',
  '......ywwyyy.',
  '......ywydyy.',
  '......yyyyyoo',
  '.y....yyyyyoo',
  '.yyyyyyyyy...',
  '..ywwwyyyyy..',
  '..yywwyyoyo..',
  '...yoooott...',
  '....ttttt....')
const wreck=sprite({o:'#992a59',r:pink,d:ink,w:'#ffd7b1',b:'#752e65'},
  'r..........rr',
  '.ro......oor.',
  '..rrrrrrrrr..',
  '.rrdddddodrr.',
  '.rdwwddwwdor.',
  '.rddwwwwddor.',
  '.rdddwwdddor.',
  '.rddwwwwddor.',
  '.rdwwddwwdor.',
  '.rooooooooor.',
  '..bbbbbbbbb..',
  '.or.......ro.',
  'rr.........rr')
type Gate={angle:number,r:number,danger:boolean}
type Spot={x:number,y:number}
function at(angle:number,r:number):Spot {
  return {x:160+Math.cos(angle)*r*1.14,y:129+Math.sin(angle)*r}
}

function space(s:Screen,t:number) {
  s.box(0,0,320,240,'#10112d')
  for(let i=0;i<20;i++) {
    const x=(i*93)%331,y=214-x*.532+Math.sin(i*2.7)*50
    s.disc(x,y,36,19,'#211941')
    s.disc(x+3,y,23,11,'#29214e')
  }
  for(let i=0;i<122;i++) {
    const x=mod(i*43-t*(i%3+1)*.063,348)-14,y=(i*1531+7*i*i)%240
    if(i%16===0)s.sparkle(x,y,1+Math.round(Math.sin(i+t*.065)),'#9b95ef')
    else s.box(x,y,1,1,['#6d5399','#aba4df','#696ca5',cream][i%4])
  }
}

function planet(s:Screen,x:number,y:number,r:number,t:number) {
  const ring=(front:boolean)=>{
    for(let i=0;i<=87;i++){
      const a=i/87*Math.PI+(front?0:Math.PI),u=x+Math.cos(a)*r*1.48
      const v=y+Math.sin(a)*r*.225-(u-x)*.251
      s.box(u-1,v-1,4,4,'#a25b92')
      s.box(u-1,v-2,4,2,'#ffd392')
    }
  }
  ring(false)
  const bands=['#6df5d9','#49bfc0','#389db2','#386f9c','#4bbdbb','#6ce5c5','#35a3ac','#326a93','#264c7f','#313768']
  s.disc(x,y,r+2,r+2,ink)
  for(let j=-r;j<=r;j++){
    const u=Math.round(Math.sqrt(r*r-j*j)),k=(j/r+1)*.5
    const stripe=bands[clamp(Math.floor(k*10+.13*Math.cos(j*.8)),0,9)]
    s.box(x-u,y+j,u*2+1,1,'#304472')
    s.box(x-u,y+j,Math.round(u*(1.79-.38*k)),1,stripe)
    if(u>2&&j<0)s.box(x-u,y+j,Math.max(1,-j*.21),1,'#c1ffe2')
    const a=mod(t*.17+j*.15,r*2)-r
    if(Math.abs(a)<u*.52&&j%9===1)s.box(x+a,y+j,Math.round(r*.27),1,'#8de6ca')
  }
  ring(true)
}

function capsule(s:Screen,x:number,y:number,t:number,large=false) {
  const m=large?3:1,r=9*m
  s.disc(x,y,r,r,'#cdf9ea')
  s.disc(x,y,r-1,r-1,'#408ca7')
  s.disc(x+1,y+1,r-2,r-2,'#293365')
  duck(s,x-6*m,y-5*m,m)
  s.sparkle(x-r*.56,y-r*.652,m+Math.round(Math.sin(t*.068)),cream)
}

function ship(s:Screen,p:Spot,a:number,t:number,hurt:boolean) {
  const x=p.x,y=p.y,dx=-Math.sin(a),dy=Math.cos(a)
  const point=(u:number,v:number)=>({x:x+u*dx+v*dy,y:y+u*dy-v*dx})
  const jet=point(-14-(t%5),0),tail=point(-5,0)
  s.line(jet.x,jet.y,tail.x,tail.y,pink,3)
  s.line((jet.x+x)/2,(jet.y+y)/2,x,y,gold,2)
  for(const k of [-1,1]){
    const b=point(-7,k*7),c=point(3,k*2)
    s.line(c.x-2,c.y-2,b.x-2,b.y-2,ink,5)
    s.line(c.x-1,c.y-1,b.x-1,b.y-1,'#ed795a',3)
    s.box(b.x-2,b.y-2,4,4,gold)
  }
  const nose=point(8,0)
  s.line(nose.x-3,nose.y-3,tail.x-3,tail.y-3,ink,7)
  s.line(nose.x-2,nose.y-2,tail.x-2,tail.y-2,hurt?pink:cream,5)
  s.disc(x,y,4,4,ink)
  s.disc(x,y,3,3,mint)
  s.box(x-2,y-2,2,2,cream)
}

export class Saturno extends Board {
  readonly id='saturno'
  readonly accent='#a1f3de'
  readonly subtitle='RECUPERO PAPERE IN ORBITA'
  readonly result='PERSI NELLO SPAZIO'
  private theta=0
  private r=outer
  private target=outer
  private turbo=0
  private total=0
  private saved=0
  private chain=0
  private safe=0
  private gates:Gate[]=[]
  private tail:Spot[]=[]
  reset(){
    this.theta=Math.PI
    this.r=this.target=outer
    this.safe=this.turbo=this.saved=this.total=this.chain=0
    this.tail=[]
    this.gates=[]
    for(let i=1;i<=6;i++)this.spawn(this.theta+gap*i)
  }
  private spawn(angle:number){
    const previous=this.gates.at(-1)?.r
    const r=this.total<2?outer:this.total<4?inner:
      this.total===4?outer:this.random()<.58?(previous===outer?inner:outer):previous??outer
    this.gates.push({angle,r,danger:this.total>1&&(this.total%4!==3||this.total>12)})
    this.total++
  }
  play(x:number,press:boolean) {
    if(press&&this.time>1){
      this.target=this.target===inner?outer:inner
      this.sound('jump')
      const a=at(this.theta,this.r)
      this.burst(a.x,a.y,mint,4)
    }
    this.turbo+=(x-this.turbo)*.15
    this.tail.unshift(at(this.theta,this.r))
    if(this.tail.length>15)this.tail.pop()
    if(this.safe)this.safe--
    this.r+=clamp(this.target-this.r,-3.45,3.45)
    this.theta+=(.0136+Math.min(.011,(this.total-6)*.00033))*(1+this.turbo*.48)
    const next=this.gates[0]
    const delta=next.angle-this.theta
    if(delta>.138)return
    if(Math.abs(next.r-this.r)<=11){
      const p=at(next.angle,next.r)
      this.saved++
      this.chain++
      const bonus=50+25*Math.min(6,this.chain)+(this.turbo>.46?50:0)
      this.score+=bonus
      this.note(`+${bonus}`,p.x,Math.max(51,p.y-11))
      this.burst(p.x,p.y,gold,11)
      if(this.saved%10===0){
        this.lives=Math.min(3,this.lives+1)
        this.score+=500
        this.note('QUA! +500',160,122,cream)
        this.sound('clear')
      }else this.sound(this.chain%3===0?'combo':'coin')
    }else if(delta<-.111||next.danger&&Math.abs(next.r-this.r)>24&&delta<.089){
      if(next.danger&&!this.safe&&Math.abs(next.r-this.r)>24) {
        const p=at(next.angle,this.r)
        this.miss(p.x,p.y)
        this.safe=37
      }
      this.chain=0
    }else return
    this.gates.shift()
    this.spawn(next.angle+gap*6)
  }
  paint(s:Screen){
    const ready=this.state==='ready',t=ready?this.frame:this.time
    space(s,t)
    if(ready) {
      planet(s,134,148,42,t)
      capsule(s,211,154+5*Math.sin(t*.051),t,true)
      ship(s,{x:66,y:171},3.99,t,false)
      return
    }
    planet(s,160,129,28,t)
    for(const r of [inner,outer]) {
      for(let j=0;j<170;j++) {
        const a=tau*j/170
        const p=at(a,r)
        if(j%3!==1)s.box(p.x,p.y,2,2,this.target===r?'#5c9eac':'#564d92')
      }
    }
    for(const [i,g] of this.gates.entries()) {
      const p=at(g.angle,g.r)
      capsule(s,p.x,p.y,t+i*5)
      if(!i) {
        for(const k of [-1,1]){
          const x=p.x+k*(13+2*Math.cos(t*.17))
          s.line(x,p.y-4,x-2*k,p.y,gold,2)
          s.line(x,p.y+4,x-2*k,p.y,gold,2)
        }
      }
      if(g.danger){
        const q=at(g.angle,g.r===outer?inner:outer)
        s.disc(q.x,q.y,9,9,'#522047')
        wreck(s,q.x-6,q.y-6+Math.sin(t*.136))
      }
    }
    for(let j=this.tail.length-1;j>=0;j--){
      const p=this.tail[j]
      s.box(p.x-1,p.y-1,3,3,j<6?mint:'#5d76ae')
    }
    ship(s,at(this.theta,this.r),this.theta,t,this.safe%9>4)
    s.text('PAPERE',9,30,cream)
    s.text(String(this.saved).padStart(2,'0'),10,42,gold,2)
    s.text(`X${Math.min(6,this.chain)}`,283,31,mint)
    s.text(this.turbo>.45?'TURBO':this.turbo<-.45?'FRENO':'VEL',9,213,cream)
    for(let j=0;j<7;j++)s.box(9+j*5,224,4,5,j<(this.turbo+1)*3.49?mint:'#493b80')
    duck(s,294,216)
  }
}
