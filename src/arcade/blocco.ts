import { clamp, cream, gold, ink, mint, mod, pink, type Screen } from './art'
import { Board } from './board'

type Parcel={x:number,y:number,vx:number,vy:number,color:number,slot:number,falling:boolean}
const tones=[
  ['#ffd287','#b86037','#7b3b40'],['#80efda','#37aab2','#245574'],
  ['#ff96a1','#dd4766','#842e54'],['#bfb5fc','#7c6bb6','#4c417b'],
]
const left=12,right=308,deck=201

function warehouse(s:Screen,t:number) {
  s.box(0,0,320,240,'#294c67')
  for(let i=0;i<8;i++){
    const x=i*41
    s.box(x,21,39,95,'#335978')
    s.box(x+3,26,34,81,'#467291')
    s.box(x+4,27,32,12,'#6497a8')
    for(let j=0;j<4;j++)s.box(x+3,40+j*19,34,3,'#315976')
  }
  for(const y of [26,101,178]){
    s.box(0,y,320,4,'#173453')
    s.box(0,y,320,1,'#73a7b2')
  }
  for(let i=0;i<4;i++){
    const x=i*82+4
    s.box(x,111,12,70,'#1c3554')
    s.box(x+4,111,3,68,'#346887')
    s.box(x+14,117,65,58,'#18314e')
    for(let j=0;j<8;j++){
      s.box(x+15,119+6*j,63,5,'#34516a')
      s.box(x+15,119+6*j,63,1,'#49647b')
    }
    s.box(x+28,110,34,5,'#598f91')
    s.box(x+30,111,30,2,'#b1ceac')
  }
  s.box(0,181,320,59,'#3b516c')
  for(let i=0;i<30;i++)s.box(mod(i*13-t*.25,390),185,9,2,'#72878e')
  for(const x of [0,308]){
    s.box(x,20,12,195,ink)
    s.box(x+2,20,8,195,'#557580')
    for(let i=0;i<15;i++){
      const y=20+13*i
      s.box(x+2,y,8,7,'#2d405b')
      s.line(x+3,y,x+7,y+4,gold,2)
    }
  }
  s.box(0,214,320,26,ink)
  for(let j=0;j<26;j++) {
    s.box(j*13,214,12,5,'#5d8290')
    s.box(j*13,215,12,1,'#88bdbe')
  }
}

function parcel(s:Screen,x:number,y:number,color:number,small:boolean,phase:number) {
  const [cap,body,shade]=tones[color]
  const w=small?17:33,h=small?12:15,u=x-(w>>1),v=y-(h>>1)
  s.box(u-1,v-1,w+2,h+3,ink)
  s.box(u,v,w,h,body)
  s.box(u,v,w,3,cap)
  s.box(u,v+3,2,h-4,cap)
  s.box(u+w-3,v+2,3,h-2,shade)
  s.box(u+1,v+h-2,w-1,2,shade)
  s.box(x-2,v,4,h-1,cap)
  s.box(x+2,v+2,1,h-3,shade)
  if(!small){
    s.box(x-12,y-2,8,5,cream)
    s.box(x-11,y-1,5,1,shade)
    s.box(x-11,y+1,3,1,shade)
    s.box(x+7,y-1,2,5,cap)
    s.box(x+6,y-2,4,2,cap)
  }else{
    s.line(x-6,v-3,x-3,v-8,cream)
    s.line(x+6,v-3,x+3,v-8,cream)
    s.box(x-6,v-10,13,3,cap)
    s.box(x-4,v-11,9,1,cream)
    s.box(x-1+Math.sin(phase),v-10,3,3,cream)
  }
}

function truck(s:Screen,x:number,charged:boolean,t:number) {
  const u=x-28
  s.box(u+1,199,56,13,ink)
  s.box(u+1,201,56,8,'#ce3e56')
  s.box(u+3,202,52,5,'#fb7357')
  s.box(u+37,202,13,6,'#256f87')
  s.box(u+39,202,6,4,mint)
  s.box(u+52,205,5,3,gold)
  s.box(u,199,56,3,charged?mint:cream)
  for(let i=0;i<5;i++)s.line(u+3+i*6,204,u+5+i*6,206,gold,2)
  for(const a of [-20,-10,17]){
    s.disc(x+a,210,4,4,ink)
    s.disc(x+a,210,2,2,'#9cc7c6')
    s.box(x+a-1+t%8/4,209,1,2,ink)
  }
  if(charged)for(const d of [-1,1]){
    s.box(x+26*d-2,193,4,7,mint)
    s.box(x+26*d-2,191,4,3,cream)
  }
}

export class Blocco extends Board {
  readonly id='blocco'
  readonly accent=mint
  readonly subtitle='UFFICIO PACCHI SMARRITI'
  readonly result='FERMO DEPOSITO'
  private x=160
  private vx=0
  private bx=0
  private by=0
  private dx=0
  private dy=0
  private heldFor=0
  private recovery=0
  private aim=0
  private round=0
  private bonus=0
  private combo=0
  private breakTime=0
  private parcels:Parcel[]=[]
  private tail:{x:number,y:number}[]=[]
  reset(){
    this.round=this.breakTime=this.combo=this.vx=0
    this.x=160
    this.rack()
  }
  private dock(pause=0){
    this.recovery=pause
    this.heldFor=1
    this.bx=this.x
    this.by=deck-8
    this.aim=(this.random()>.5?1:-1)*.39
    this.dx=this.dy=this.bonus=0
    this.tail.length=0
  }
  private rack(){
    this.round++
    this.parcels=[]
    for(let row=0;row<Math.min(4,this.round+2);row++)for(let col=0;col<6;col++){
      const slot=48+col*45
      const color=(row+Math.floor(this.round/2)+(col===1||col===4?1:0))%4
      this.parcels.push({slot,x:slot,y:47+row*24,vx:0,vy:0,color,falling:false})
    }
    this.dock()
  }
  private launch(){
    this.dx=Math.sin(this.aim)
    this.dy=-Math.cos(this.aim)
    this.bonus=this.heldFor>=18?1:0
    this.heldFor=0
    this.sound(this.bonus?'combo':'bounce')
    this.burst(this.bx,this.by,this.bonus?gold:mint,6)
  }
  private contact(p:Parcel){
    const u=this.bx-p.x,v=this.by-p.y
    const a=20.5-Math.abs(u),b=11.5-Math.abs(v)
    if(a<=0||b<=0)return
    if(this.bonus)this.bonus--
    else if(a<b){
      this.dx=(Math.sign(u)||1)*Math.abs(this.dx)
      this.bx+=Math.sign(u)*a
    }else{
      this.dy=(Math.sign(v)||1)*Math.abs(this.dy)
      this.by+=Math.sign(v)*b
      this.dx=clamp(this.dx+p.vx*.12,-.87,.87)
      this.dy=Math.sign(this.dy)*Math.sqrt(1-this.dx*this.dx)
    }
    p.falling=true
    p.vx=this.dx*.53+p.vx
    p.vy=-.47
    this.score+=50
    this.sound('coin')
    this.burst(p.x,p.y,tones[p.color][0])
  }
  play(x:number,_press:boolean,held:boolean) {
    this.vx+=(x*4.6-this.vx)*.44
    this.x=clamp(this.x+this.vx,left+28,right-28)
    if(this.breakTime) {
      if(!--this.breakTime)this.rack()
      return
    }
    for(const p of this.parcels){
      if(!p.falling){
        const prev=p.x
        p.x=p.slot+7.5*Math.sin(this.time*.022+p.y*.131)
        p.vx=p.x-prev
        continue
      }
      p.x+=p.vx
      if(p.x<left+9||p.x>right-9)p.vx*=-1
      p.vy=Math.min(1.7,p.vy+.068)
      p.y+=p.vy
      if(p.y>deck-8&&p.y<deck+7&&Math.abs(this.x-p.x)<35){
        this.combo++
        const points=Math.min(5,this.combo)*100
        this.score+=points
        this.note(`+${points}`,p.x,p.y-18)
        this.burst(p.x,p.y,gold)
        this.sound('combo')
        p.y=260
      }else if(p.y>223){
        this.combo=0
        p.y=260
      }
    }
    this.parcels=this.parcels.filter(p=>p.y<230)
    if(!this.parcels.length){
      this.score+=1000
      this.lives=Math.min(3,this.lives+1)
      this.breakTime=75
      this.sound('clear')
      this.burst(160,115,mint,24)
      return
    }
    if(this.heldFor){
      this.bx=this.x
      if(this.recovery&&!held){this.recovery--;return}
      this.recovery=0
      this.aim=clamp(this.aim+x*.045,-1.03,1.03)
      this.heldFor++
      if(!held||this.heldFor>105)this.launch()
      return
    }
    this.tail.unshift({x:this.bx,y:this.by})
    if(this.tail.length>7)this.tail.pop()
    const speed=Math.min(4.25,2.69+(this.round-1)*.235+this.time*.000048)
    for(let i=0;i<3;i++){
      this.bx+=this.dx*speed/3
      this.by+=this.dy*speed/3
      if(this.bx<left+4||this.bx>right-4){
        this.bx=clamp(this.bx,left+4,right-4)
        this.dx=-this.dx
        this.sound('bounce')
      }
      if(this.by<25){
        this.by=25
        this.dy=Math.abs(this.dy)
        this.sound('bounce')
      }
      for(const p of this.parcels)if(!p.falling)this.contact(p)
      if(this.dy>0&&this.by>=deck-6&&this.by<deck&&Math.abs(this.bx-this.x)<32){
        if(held){this.dock();this.sound('bounce');return}
        this.by=deck-7
        this.dx=clamp((this.bx-this.x)*.028+this.vx*.059,-.866,.866)
        if(Math.abs(this.dx)<.09)this.dx=this.dx<0?-.115:.115
        this.dy=-Math.sqrt(1-this.dx*this.dx)
        this.burst(this.bx,this.by,mint,5)
        this.sound('bounce')
      }
    }
    if(this.by>223) {
      this.combo=0
      this.miss(this.bx,212)
      if(this.lives){
        this.note('RESPINTO',this.x,180,pink)
        this.dock(36)
      }
    }
  }
  paint(s:Screen){
    const ready=this.state==='ready',t=ready?this.frame:this.time
    warehouse(s,t)
    if(ready) {
      for(let j=0;j<2;j++)for(let i=0;i<6;i++)parcel(s,48+i*45,116+23*j,(i+j)%3,false,0)
      parcel(s,102+6*Math.sin(t*.05),167+4*Math.cos(t*.06),0,true,t*.11)
    }else for(const p of this.parcels)parcel(s,p.x,p.y,p.color,p.falling,t*.08)
    truck(s,ready?100:this.x,!!this.heldFor,t)
    if(this.breakTime)s.banner('TURNO COMPLETO +1000',114,mint)
    else {
      const x=ready?185:this.bx,y=ready?173+Math.sin(t*.062)*9:this.by
      if(!ready&&this.heldFor) {
        for(let i=1;i<=8;i++){
          const d=i*7
          s.box(x+Math.sin(this.aim)*d-1,y-Math.cos(this.aim)*d-1,2,2,i%2?mint:cream)
        }
        s.box(x-22,184,Math.min(44,this.heldFor*2.5),2,this.heldFor>=18?gold:mint)
      }
      this.tail.forEach((v,i)=>{s.box(v.x-1,v.y-1,i<3?4:2,i<3?4:2,i>3?'#3ea898':mint)})
      if(ready)s.line(161,192,x,y,cream,2)
      s.disc(x,y,5,5,ink)
      s.disc(x,y,4,4,this.bonus?gold:cream)
      s.box(x-2,y-2,3,3,'#ffffff')
      s.box(x+1,y+2,2,1,'#dd8141')
    }
    if(ready)return
    s.text(`TURNO ${this.round}`,10,225,cream)
    s.text(`PACCHI ${this.parcels.length}`,160,225,gold,1,true)
    s.text(`BONUS X${Math.min(5,this.combo)}`,260,225,mint)
  }
}
