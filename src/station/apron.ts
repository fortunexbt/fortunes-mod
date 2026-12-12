import { Pavement } from './pavement'
import type { XYZ } from '../world-contract'
import { Batch, east, north, plus, scale, v, xyz, type Yard } from './build'
import { amber, ash, deckFinish, ink, navy, paintContext, pearl, randomSequence, safety, salt, steel } from './finish'
import type { Graphics } from './graphics'

const edge = 2048

function paintApron() {
  const c = paintContext(edge)
  const rand = randomSequence(4542)
  c.scale(edge/104,edge/104)
  c.translate(52,52)
  c.fillStyle='#d2d3cf'
  c.fillRect(-52,-52,104,104)
  const rect = (x:number,z:number,w:number,d:number,fill:string) => {
    c.fillStyle=fill
    c.fillRect(x,z,w,d)
  }
  const ochre='#e6b849',chalk='#f2efe1',coal='#414744',orange='#d36428'
  for(let i=0;i<13;i++) for(let j=0;j<13;j++) {
    rect(-52+i*8,-52+j*8,8,8,`rgba(64,58,50,${rand()*.105})`)
  }
  const stroke = (points:number[],color:string,width:number,dash:number[]=[])=>{
    c.setLineDash(dash)
    c.beginPath()
    c.strokeStyle=color
    c.lineWidth=width
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
    c.stroke()
  }
  function stain(x:number,z:number,w:number,d:number,color:string) {
    c.save()
    c.translate(x,z)
    c.scale(w,d)
    const gradient = c.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1,'#362f2000')
    c.fillStyle=gradient
    c.fillRect(-1,-1,2,2)
    c.restore()
  }

  for (let i=0;i<420;i++) stain(rand()*104-52,rand()*104-52,rand()*5+.5,rand()*5+.7,'#3f372911')
  for (let i=0;i<115;i++) {
    const x=rand()*104-52,z=rand()*104-52
    stain(x,z,rand()*1.8+.2,rand()*2+.5,'#433a2444')
    for(let k=0;k<14;k++) {
      const r=rand()**3*.25+.025
      stain(x+(rand()-.5)*2,z+(rand()-.5)*3,r,r*1.1,'#26262361')
    }
  }

  // Perimeter buffer, crossover lines, numbered run and pit outlines.
  for(let k=0;k<4;k++) {
    rect(-52,50.82,104,1.18,coal)
    rect(-52,50.53,104,.14,ochre)
    stroke([-51,51.42,51,51.42],ochre,.29,[2,1])
    c.rotate(Math.PI/2)
  }
  rect(-6,-50.5,12,100.96,'#373f491f')
  rect(-51.5,-4.6,45.55,9.2,'#4854591f')
  stroke([-51,-4.65,-14,-4.65,-6,-12.65],coal,.42)
  stroke([-51,-4.65,-14,-4.65,-6,-12.65],ochre,.21)
  stroke([-51,4.65,-14,4.65,-6,12.65],coal,.42)
  stroke([-51,4.65,-14,4.65,-6,12.65],ochre,.21)
  stroke([-51,0,-13,0],chalk,.18,[2.8,1.4])
  for(const s of [-1,1]) {
    const x=s*6
    for(const [a,b] of [[-50,-12.5],[12.5,50]]) {
      stroke([x,a,x,b],coal,.55)
      stroke([x,a,x,b],ochre,.255)
      stroke([x-s*.58,a,x-s*.58,b],chalk,.14)
    }
    stroke([x,-12.5,x,12.5],chalk,.21,[1.6,.9])
    for(let z=-34;z<47;z+=4) {
      stroke([x+s*.62,z,x+s*(z%12===2?2.16:1.35),z],coal,.15)
    }
    stroke([s*12,-34,s*12,-8],chalk,.14,[3.2,.7])
    stroke([s*12,8,s*12,44],chalk,.14,[3.2,.7])
    rect(s*4.85-.15,-33.95,.3,14,ochre)
    stroke([s*3.48,-18,s*3.48,18],chalk,.14,[2,2])
    stroke([s*3.48,20,s*3.48,46],chalk,.14,[2,2])
    for (let z=25;z<=45;z+=5) {
      stroke([s*7.5,z,s*11,z,s*11,z-1],chalk,.14)
    }
  }
  for(const z of [-33.7,-32.85,-32]) rect(-4.65,z,9.3,.28,chalk)
  for(const [x,z,width,depth] of [[-43,11,26,14],[16,-32,30,27],[17,13,29,16],[-13.3,3,4.8,2],[-38,-40,18,31]]) {
    c.setLineDash([])
    c.lineWidth=.2
    c.strokeStyle=coal
    c.strokeRect(x-.65,z-.65,width+1.3,depth+1.3)
    c.lineWidth=.1
    c.strokeStyle=ochre
    c.strokeRect(x-.85,z-.85,width+1.7,depth+1.7)
    for (let i=0;i<width;i+=2) {
      for(const j of [z,z+depth]) stain(x+i,j,3.8,1.5,'#2a271e41')
    }
    for (let i=0;i<depth;i+=2) {
      for(const j of [x,x+width]) stain(j,z+i,1.5,3.8,'#2a271e41')
    }
  }
  for (let i=0;i<10;i++) {
    stroke([15.5+i*1.3,-4.25,14.4+i*1.3,-2.8],ochre,.45)
    stroke([-40+i*1.3,28,-39+i*1.3,26.5],chalk,.48)
  }
  for(let z=8;z<31;z+=2.5) rect(13.45,z,.17,1.6,chalk)
  rect(-40,-39,18,29,'#142d3829')
  rect(16.8,-31.6,29.3,26.8,'#142d3855')
  rect(-43,11,26,14,'#32291e26')
  rect(17,13,29,16,'#28281e32')
  rect(-12.9,3.68,4,.63,orange)
  // Mixed ages of asphalt repairs and soft tar caulking around old lids.
  const patch=(x:number,z:number,w:number,d:number)=>{
    const rim=[x,z]
    for(const [a,b] of [[w,0],[0,d],[-w,0],[0,-d]]) {
      const px=rim[rim.length-2],pz=rim[rim.length-1]
      for(let j=1;j<=16;j++)rim.push(px+a*j/16+rand()*.046,pz+b*j/16+rand()*.046)
    }
    stroke(rim,'#352e296f',.068)
    c.fillStyle=rand()<.5?'#5e60517b':'#9d968a8c'
    c.fill()
    for(let k=0;k<85*w*d;k++) {
      rect(x+rand()*w,z+rand()*d,.04+rand()*.081,.04+rand()*.026,rand()<.5?'#1e211d33':'#e9dcc943')
    }
    stroke([x+.068,z+d-.052,x+.052,z+.06,x+w-.07,z+.052],'#ebe3d17f',.057)
  }
  for(const [x,z,w,d] of [[-2.52,20.84,1.51,.85],[4.32,14.57,2.76,.66],[-4.12,-6.14,2.16,.62],
    [6.82,1.23,.86,3.22],[21.34,-5.45,3.6,.88],[-24.82,-8.3,3.62,1.05],[-8.23,11.67,.88,2.16],
    [10.33,26.86,1.26,.66],[1.68,-32.84,1.65,2.57],[-28.33,-2.14,2.66,.8],[-1.28,35.88,.97,3.05]])patch(x,z,w,d)
  // Scuffed hold line in front of the launch runway.
  for(const z of [16.4,-32.73])for(let i=-11;i<11;i++)for(let row=0;row<2;row++) {
    const x=i*.47
    rect(x,z+row*.43,.47,.43,(i+row)%2?'#393b349b':'#eee8d5cb')
    for(let k=0;k<33;k++)rect(x+rand()*.47,z+row*.43+rand()*.43,.026+rand()*.076,.04,'#b3b0a7a1')
  }
  for(let side=-1;side<=1;side+=2)for(let i=0;i<1125;i++) {
    const z=rand()*96-48,x=side*(5.32+rand()*.89)
    const n=rand()**3
    for(let j=0;j<7;j++)rect(x+rand()*.114,z+rand()*.2,.04+n*.067,.04+rand()*.095,'#bdbbb492')
  }

  // Rubber marks have two tires and a faint tread break, always following
  // the same arc. Their irregular endpoints suggest the routes through the port.
  c.setLineDash([])
  for(let i=0;i<36;i++) {
    const d = 2+rand()*13
    const x = rand()*67-33, z = rand()*81-40
    const a=rand()*Math.PI*2, length=.3+rand()*2.2
    for(const dx of [-.89,.89]) for(const delta of [-.06,.06]) {
      c.beginPath()
      c.arc(x,z,d+dx+delta,a,a+length)
      c.lineWidth=.098
      c.strokeStyle=`rgba(34,40,42,${.03+rand()*.136})`
      c.stroke()
    }
  }
  for(let i=0;i<28;i++) {
    const x=rand()*8-4,z=rand()*70-40
    const d=rand()*24+2
    for(const dx of [-.86,.86]) {
      stroke([x+dx,z,x+dx+.2,z+d],`rgba(31,35,39,${.02+rand()*.09})`,.24)
    }
  }
  for(let i=0;i<195;i++) {
    const x = Math.round(rand()*12)*8-44,z=rand()*100-50
    const p=[x,z], angle=rand()*Math.PI*2
    let px=x,pz=z
    for(let j=0;j<6+rand()*12;j++) {
      px+=Math.cos(angle)*.23+(rand()-.5)*.24
      pz+=Math.sin(angle)*.23+(rand()-.5)*.28
      p.push(px,pz)
    }
    stroke(p,'#42434763',rand()*.027+.013)
  }
  for(let i=0;i<11500;i++) {
    const x = rand()*104-52,z = rand()*104-52
    rect(x,z,.04+rand()*.12,.04+rand()*.13,rand()<.52?'#efeee348':'#443e3540')
  }
  return c
}

function launch(g:Yard,art:Graphics) {
  const rise = (t:number) => 4.2*(1.5*t*t-.5*t*t*t)
  const pt = (x:number,t:number):XYZ => [x,rise(t),-34-15*t]
  const hull = new Batch()
  const face = (points:XYZ[],color:number)=>{
    g.face(points,color,'cement')
    hull.polygon(points,color)
  }
  const steps=24
  for(let i=0;i<steps;i++) {
    const ta=i/steps,tb=(i+1)/steps
    const a=pt(-6,ta),b=pt(6,ta),c=pt(6,tb),d=pt(-6,tb)
    face([a,b,c,d],ash)
    face([[6,-.13,b[2]],[6,-.13,c[2]],c,b],pearl)
    face([[-6,-.13,d[2]],[-6,-.13,a[2]],a,d],pearl)
    for(const s of [-1,1]) {
      for(const [lo,hi,tint] of [[4.7,6,ink],[4.74,4.86,salt],[5,5.36,amber],[5.74,5.92,safety]]) {
        const points=[pt(s*lo,ta),pt(s*hi,ta),pt(s*hi,tb),pt(s*lo,tb)].map(p=>plus(p,[0,.006+(lo-4.7)*.006,0]))
        if (s<0) points.reverse()
        g.face(points,tint)
      }
      if (i%4===2) {
        const x=s*5.56
        g.span(plus(pt(x,ta),[0,.01,0]),plus(pt(x,tb),[0,.01,0]),.116,.025,0xffffff,'cold')
      }
    }
  }
  face([[6,-.13,-49],[-6,-.13,-49],pt(-6,1),pt(6,1)],ink)
  face([[-6,-.13,-49],[6,-.13,-49],[6,-.13,-34],[-6,-.13,-34]],ink)
  face([[-6,-.13,-34],[6,-.13,-34],pt(6,0),pt(-6,0)],ink)
  g.surface.mesh(new Float32Array(hull.pos),new Uint32Array(hull.indices))
  for(let i=0;i<6;i++) {
    const t=.14+i*.147
    const dir=xyz(v(pt(0,t+.012)).sub(v(pt(0,t-.012))).normalize())
    art.mark('arrow',plus(pt(0,t),[0,.024,0]),6.7,1.65,i%3===0?amber:salt,east,dir)
  }
  for(const x of [-6.015,6.015]) {
    const label='LAUNCH   /   01'
    art.mark('#damp',[x,.47,-46.19],5.49,.94,0xffffff,[0,0,-Math.sign(x)])
    if (x<0) art.west(label,[x,1.09,-46],4.7,.58,ink)
    else art.east(label,[x,1.09,-46],4.7,.58,ink)
  }
}

function pier(g:Yard,art:Graphics) {
  // The concrete skirt leaves an exposed splash zone around the whole island.
  g.surface.box([104,6.84,104],[0,-4.58,0])
  g.box([103.93,6.84,103.93],[0,-4.58,0],ash,'cement')
  for(const s of [-1,1]) {
    g.box([104,1.27,.13],[0,-.656,s*51.935],pearl,'cement')
    g.box([.13,1.27,104],[s*51.935,-.656,0],pearl,'cement')
    g.surface.box([104,1.2,.09],[0,-.6,s*51.955])
    g.surface.box([.09,1.2,104],[s*51.955,-.6,0])
  }
  g.box([104,1.15,104],[0,-3.88,0],0x526561,'cement')
  for (let i=0;i<4;i++) {
    const axis:XYZ = [[1,0,0],[0,0,-1],[-1,0,0],[0,0,1]][i] as XYZ
    const dir:XYZ = [[0,0,1],[1,0,0],[0,0,-1],[-1,0,0]][i] as XYZ
    const p = (t:number,h:number,r:number):XYZ => plus(plus(scale(dir,r),scale(axis,t)),[0,h,0])
    for (let j=-48;j<=48;j+=8) {
      g.span(p(j-3.85,-.96,52),p(j+3.85,-.96,52),.2,.18,ink)
      art.mark(`#rust${(j+48)/8%3}`,p(j,-2.14,51.984),7.91,2.29,0xffffff,axis)
      if (Math.abs(j)>6) {
        g.span(p(j,-3.94,52),p(j,-.57,52),.68,.74,navy,'rubber')
        for (const yy of [-1.22,-2.91]) g.span(p(j-.44,yy,52.3),p(j+.44,yy,52.3),.25,.25,steel,'iron')
      }
      g.span(p(j-1.6,-.48,52.04),p(j+1.6,-.48,52.04),.2,.29,ink)
      g.span(p(j-.42,-.49,52.17),p(j+.42,-.49,52.17),.025,.11,0xffffff,'lamp')
      if (j%16===0) art.mark('TB–06',p(j,-2.08,52.01),2,.5,pearl,axis)
    }
  }
}

export function apron(g:Yard,art:Graphics) {
  const pavement=new Pavement(g.damage.original,deckFinish(paintApron()))
  g.damage.road=pavement
  g.root.add(pavement.floor)
  pier(g,art)
  launch(g,art)
  for (const [x,z] of [[-6.02,0],[6.02,0]]) {
    for(let j=-32;j<42;j+=8) {
      g.box([.38,.014,.85],[x,.004,z+j],ink,'rubber')
      g.box([.125,.016,.54],[x,.013,z+j],0xffffff,'cold')
    }
  }
  for(let z=-29;z<48;z+=8) {
    for(const x of [-11.4,11.4]) art.ground('grate',x,z,2.1,.38,0xcacfcf)
  }
  for(let i=0;i<5;i++) {
    const number = String((i+1)*10)
    for(const x of [-7.8,7.8]) art.ground(number,x,16-i*10,1.16,.85)
  }
  art.ground('LAUNCH',0,-28.5,6.3,1.35,salt)
  art.ground('arrow',0,-30.35,5.4,1.32,amber)
  art.ground('TEST   DECK',0,18.57,4.65,.87,0xeee7d3)
  art.ground('KEEP   CLEAR',-29,29.3,6,.86)
  art.ground('DEMOLITION',-27,9.27,8.5,1.21)
  art.ground('SKATE',24,10.72,4.7,1.27)
  art.ground('CROSSING',-24,3.47,6.3,.8,salt)
  art.mark('arrow',[-18,.013,0],3.7,2.4,salt,north,[-1,0,0])
  for(const [x,z] of [[-15,-22],[15,9],[-14,29],[12,42]]) {
    g.box([1.66,.018,1.52],[x,.002,z],steel,'iron')
    g.box([1.5,.015,1.36],[x,.014,z],ink,'iron')
    for(let i=0;i<4;i++) art.mark('grate',[x,.025,z-.49+i*.323],1.45,.31,0xb7bdbe,east,north)
  }
}
