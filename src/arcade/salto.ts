import { clamp, cream, gold, ink, mint, mod, pink, type Screen, sprite } from './art'
import { Board } from './board'

const floor=193
const chair=sprite({i:ink,o:'#af334e',r:'#f75857',y:gold,w:cream,g:'#85afc4',t:'#3b677e'},
  '..iiiiiii..........',
  '.iyyyyyyri.........',
  '.iwrroorri.........',
  '.irrrrrori.........',
  '..irrroroi..iiiiii.',
  '..irrrrooi..iggtti.',
  '..irooooi....iti...',
  '...ittii.....iti...',
  '...itiyyyyyyyyri...',
  '...itrrrrrrrrroi...',
  '....ioooooooooi....',
  '.....iiigttiii.....',
  '.......igti........',
  '.......igti........',
  '....iiigttiiii.....',
  '..iigggtttttttii...',
  '..itiiiitiiiiiti...')
const mug=sprite({d:ink,r:'#fa6951',y:gold,w:cream,b:'#7f3846'},
  '..ddddddddd..',
  '.dwwwwwwwwwd.',
  '.dbbbbbbbbd..',
  '.dwwwwwwwwdd.',
  '.dwwyyyywwdwd',
  '.dwwyryywwdwd',
  '.dwwyyyywwdd.',
  '..dwyyyywd...',
  '..dwwwwwyd...',
  '..dddddddd...')
type Obstacle={x:number,kind:number,w:number,h:number,passed:boolean,hit:boolean}
type Coffee={x:number,y:number}

function skyline(s:Screen,d:number) {
  for(const [i,tint] of ['#574a99','#9368ae','#cf728f','#fa9982','#ffc67e'].entries())s.box(0,i*27,320,31,tint)
  s.disc(239,89,35,35,'#ffd978')
  for(let i=0;i<5;i++)s.box(200,88+i*6,77,1+i*.47,'#fa9982')
  for(let i=0;i<8;i++){
    const x=mod(i*57-d*.061,400)-48,y=45+i*27%62
    s.box(x,y,28,2,'#fcc4ad')
    s.box(x+15,y-4,33,3,'#fcc4ad')
  }
  for(let i=0;i<18;i++) {
    const x=mod(i*23-d*.139,414)-25,y=136-((i*179+19)%41)
    s.box(x,y,24,64,'#945687')
    s.box(x+10,y-7,1,7,'#945687')
    for(let j=0;j<4;j++)s.box(x+2,y+5+j*7,16,2,'#be6990')
  }
  for(let i=0;i<12;i++){
    const x=mod(i*37-d*.257,444)-39,y=149-(i*11%31)
    s.box(x,y,35,39,'#594579')
    s.box(x-2,y,38,3,'#483663')
    for(let j=0;j<8;j++){
      s.box(x+3+(j%4)*8,y+7+Math.floor(j/4)*9,5,5,(i+j)%3?'#7b608d':'#f9b37c')
    }
  }
  // The passing offices frame the skyline at a third parallax speed.
  for(const y of [26,35,43,153]){
    s.box(0,y,320,3,'#684167')
    s.box(0,y,320,1,'#e49899')
  }
  s.box(0,157,320,36,'#3f345a')
  s.box(0,159,320,3,'#c18689')
  for(let i=0;i<5;i++){
    const x=mod(i*100-d*.53,500)-95
    s.box(x,20,8,157,'#402e57')
    s.box(x+7,20,2,134,'#9b6680')
    s.box(x+18,164,50,12,'#231d42')
    s.box(x+20,166,45,2,'#8a5883')
    s.box(x+40,168,12,2,'#beb2aa')
    for(let j=0;j<6;j++)s.box(x+10+j*3,67+j,2,31,'#ffecb340')
    if(i%2) {
      s.box(x-7,166,22,16,'#993e58')
      s.box(x-8,164,24,4,'#e47663')
      for(let j=-2;j<=2;j++) {
        const a=x+4+j*5,b=144+Math.abs(j)*5
        s.line(x+3,164,a,b,'#223b57',3)
        s.disc(a,b,5,7,j%2?'#218d7a':'#28af84')
      }
    }
  }
  s.box(0,181,320,11,'#211d39')
  s.box(0,184,320,3,'#f77c77')
  s.box(0,192,320,48,'#d58c7b')
  s.box(0,193,320,2,'#ffe9b0')
  for(let i=0;i<10;i++){
    const x=mod(i*42-d,420)-32
    s.line(x,195,x-10,213,'#915875',2)
    s.box(x+8,199,21,2,'#f6ae87')
  }
  s.box(0,213,320,27,'#302644')
  s.box(0,213,320,2,'#773c66')
}

function obstacle(s:Screen,o:Obstacle,t:number) {
  const x=o.x-o.w/2,y=floor-o.h
  s.disc(o.x,floor+1,o.w*.75,3,'#774258')
  if(o.kind===0) {
    for(let j=0;j<3;j++){
      const u=x+(j===1?4:0),v=floor-8-j*7
      s.box(u-1,v,o.w+2,8,ink)
      s.box(u,v+1,o.w,5,cream)
      s.box(u+1,v+2,o.w-5,1,'#b89395')
      s.box(u+5,v+1,4,5,pink)
      s.box(u+o.w-7,v+1,6,6,j%2?mint:gold)
    }
  }else if(o.kind===1) {
    s.box(x,y+5,o.w,o.h-5,ink)
    s.box(x+2,y+8,o.w-4,o.h-12,'#92c4ca')
    s.box(x-2,y+4,o.w+4,6,cream)
    s.box(x+3,y,o.w-10,4,ink)
    s.box(x-5,y+11,15,4,ink)
    s.box(x-5,y+12,12,2,mint)
    for(let j=0;j<2;j++) {
      s.box(x+4,y+18+j*8,o.w-8,1,'#47718a')
      s.box(x+10,y+20+j*8,9,2,ink)
    }
    const p=t%38/38
    s.box(x+8+p*9,y+3-p*9,13,Math.round(p*8+1),cream)
  }else{
    s.disc(o.x,y+14,14,14,ink)
    s.disc(o.x,y+14,12,12,pink)
    s.disc(o.x,y+14,9,9,cream)
    s.line(o.x,y+14,o.x+6*Math.cos(t*.17),y+14+6*Math.sin(t*.17),ink,2)
    s.line(o.x,y+14,o.x-4,y+12,ink,2)
    for(const k of [-1,1]){
      s.box(o.x+k*9-4,y+1+Math.sin(t*.44)*k,8,4,gold)
      s.box(o.x+k*9-2,floor-5,4,5,ink)
    }
  }
  if(!o.hit){
    s.box(o.x-4,y-15,9,11,'#a72d50')
    s.text('!',o.x-2,y-13,cream)
  }
}

export class Salto extends Board {
  readonly id='salto'
  readonly accent=gold
  readonly subtitle='FUGA DALLA RIUNIONE'
  readonly result='RIUNIONE IN CORSO'
  private x=0
  private y=0
  private vx=0
  private vy=0
  private jumps=0
  private safe=0
  private combo=0
  private roll=0
  private delay=0
  private obstacles:Obstacle[]=[]
  private cups:Coffee[]=[]
  reset() {
    this.x=72
    this.y=floor
    this.vx=this.vy=this.jumps=this.safe=this.combo=this.roll=0
    this.obstacles=[]
    this.cups=[]
    this.spawn(325,0)
  }
  private spawn(x:number,kind:number){
    const w=[24,32,28][kind],h=[22,38,30][kind]
    this.obstacles.push({x,w,h,kind,passed:false,hit:false})
    for(let i=-1;i<=1;i++)this.cups.push({x:x+i*33,y:floor-h-61+i*i*19})
    this.delay=204+this.random()*53-Math.min(35,this.time/150)
  }
  play(x:number,press:boolean,held:boolean){
    const speed=1.96+Math.min(1.87,this.time/2900)
    this.vx+=(x*2.56-this.vx)*.28
    this.x=clamp(this.x+this.vx,25,172)
    if(press&&this.jumps<2) {
      this.vy=this.jumps?-4.87:-5.39
      this.jumps++
      this.sound('jump')
      this.burst(this.x,this.y-3,this.jumps===2?mint:cream,6)
    }
    if(this.y<floor||this.vy<0) {
      this.vy+=this.vy<0&&held?.185:.303
      this.y+=this.vy
      if(this.y>=floor){
        this.y=floor
        this.jumps=this.vy=0
        this.burst(this.x-8,floor-2,cream,4)
        this.sound('bounce')
      }
    }
    this.roll+=speed
    this.delay-=speed
    if(this.delay<0)this.spawn(356,Math.floor(this.random()*3))
    if(this.safe>0)this.safe--
    if(this.time%12===0)this.score++
    for(const cup of this.cups) {
      cup.x-=speed
      if(Math.abs(this.x-cup.x)<18&&Math.abs(this.y-19-cup.y)<24) {
        this.combo++
        const bonus=25*Math.min(6,this.combo)
        this.score+=bonus
        this.burst(cup.x,cup.y,gold)
        this.note(`+${bonus}`,cup.x,cup.y-10,cream)
        this.sound(this.combo%3?'coin':'combo')
        cup.x=-30
      }
    }
    this.cups=this.cups.filter(v=>v.x> -20)
    for(const o of this.obstacles) {
      o.x-=speed
      if(o.passed)continue
      if(!o.hit&&!this.safe&&Math.abs(this.x-o.x)<o.w/2+8&&this.y>floor-o.h+5) {
        this.miss(this.x,this.y-17)
        this.combo=0
        this.safe=62
        this.vy=-3.5
        this.jumps=1
        o.hit=true
        this.note('AHI!',this.x,this.y-41,pink)
      }
      if(o.x+o.w/2<this.x-9){
        o.passed=true
        if(!o.hit){
          this.score+=75
          this.note('+75',o.x,floor-o.h-7,mint)
        }
      }
    }
    this.obstacles=this.obstacles.filter(o=>o.x> -28)
  }
  paint(s:Screen) {
    const ready=this.state==='ready',t=ready?this.frame:this.time
    const d=ready?t*.69:this.roll
    skyline(s,d)
    const x=ready?83:this.x,y=ready?floor-Math.abs(7*Math.sin(t*.069)):this.y
    const obstacles=ready?[{x:244,y:0,kind:1,w:32,h:38,hit:false,passed:false}]:this.obstacles
    for(const o of obstacles)obstacle(s,o,t)
    for(const cup of ready?[{x:157,y:143},{x:189,y:126},{x:221,y:117}]:this.cups) {
      const cy=cup.y+2*Math.cos(t*.11+cup.x*.05)
      s.disc(cup.x,cy,9,9,'#ee7a4c')
      mug(s,cup.x-6,cy-5)
      s.sparkle(cup.x+4,cy-9,1+Math.round(Math.sin(t*.14)),cream)
    }
    s.disc(x,floor+2,Math.max(7,20-(floor-y)*.08),3,'#7f4462')
    const n=ready?3:2,z=y-n*18
    if(!this.safe||this.safe%8<6){
      for(let i=0;i<3;i++)s.box(x-32-((t*3+i*8)%19),z+11+i*7,11,2,i===1?mint:cream)
      chair(s,x-9*n,z+(y===floor&&t%10<5?1:0),n)
      for(const i of [-5,0,5]){
        s.disc(x+i*n,y-2,n+1,n+1,ink)
        s.box(x+i*n-1,y-(t%8<4?3:2),2,2,cream)
      }
    }
    if(ready)return
    s.text(`CAFFE X${String(Math.min(6,this.combo))}`,11,224,gold)
    s.text(`${String(Math.floor(d/16))} M`,141,224,cream)
    for(let i=0;i<2;i++){
      const u=256+24*i
      s.box(u,223,20,8,'#6a4e70')
      if(i<2-this.jumps)s.box(u+1,224,18,6,mint)
    }
  }
}
