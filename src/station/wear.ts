import { randomSequence } from './finish'

type Ctx=CanvasRenderingContext2D

// The atlas holds a handful of different runs, not a repeating stripe on every
// wall. Each trail follows the same bend from the wide salt bloom to the oxide.
function runoff(c:Ctx,seed:number) {
  const rand=randomSequence(seed*1181+34)
  for(let i=0;i<6;i++) {
    const cx=48+i*154+rand()*105
    const base=rand()*21, len=85+rand()**1.25*370, swing=rand()*66-33
    const wide=10+rand()*78
    const grime=i%3===0?'57,48,36':i%3===1?'119,57,23':'78,47,26'
    for(let n=0;n<66;n++) {
      const col=(rand()+rand()-1)
      const x=cx+col*wide
      const end=base+len*(1-Math.abs(col)*.86)*(.24+rand()*.78)
      const y=rand()*12
      c.lineCap='round'
      c.beginPath()
      c.moveTo(x,y)
      c.bezierCurveTo(x+2,base+len*.28,x+swing,base+len*.24,x+swing*.39,end)
      c.lineWidth=.85+rand()**2*11
      c.strokeStyle=`rgba(${grime},${.021+rand()**3*.087})`
      c.stroke()
    }
    const x=cx+rand()*12
    c.fillStyle='#5227089b'
    c.beginPath()
    c.ellipse(x,base+6,10,5,0,0,Math.PI*2)
    c.fill()
    for(let n=0;n<175;n++) {
      const r=rand()**2
      c.fillStyle=rand()<.31?'#ecdbc448':'#4a1f0852'
      c.fillRect(cx+(rand()-.5)*wide*1.6,base+r*len*.62,rand()*8,rand()*5)
    }
  }
  for(let n=0;n<250;n++) {
    c.fillStyle=rand()<.5?'#44291d42':'#a35c242b'
    c.fillRect(rand()*1000,rand()*7,4+rand()*38,rand()**2*26)
  }
}

function damp(c:Ctx) {
  const rand=randomSequence(7043)
  for(let n=0;n<3;n++) {
    c.beginPath()
    c.moveTo(0,500)
    let top=370
    for(let i=0;i<=100;i++) {
      top=Math.min(448,Math.max(92,top+rand()*86-43))
      c.lineTo(i*10,top)
    }
    c.lineTo(1000,500)
    c.closePath()
    const shade=c.createLinearGradient(0,80,0,500)
    shade.addColorStop(0,'#38362305')
    shade.addColorStop(.8,n===2?'#41432140':'#342e2538')
    shade.addColorStop(1,'#2d292473')
    c.fillStyle=shade
    c.fill()
  }
  for(let i=0;i<1400;i++) {
    c.fillStyle=rand()<.5?'#e1ddc92f':'#241e1a3c'
    c.fillRect(rand()*1000,500-rand()**2*355,2+rand()*8,1+rand()*10)
  }
}

function sign(c:Ctx,days:boolean) {
  c.fillStyle='#d9d4bc'
  c.fillRect(0,0,1000,500)
  c.strokeStyle='#403c32'
  c.lineWidth=7
  c.strokeRect(12,12,976,476)
  c.fillStyle=days?'#33483e':'#8c3726'
  c.fillRect(25,25,950,days?148:176)
  c.textAlign='center'
  c.textBaseline='middle'
  c.font=days?'bold 81px Arial':'bold 162px Arial'
  c.fillStyle='#eee8d8'
  c.fillText(days?'ACCIDENT FREE FOR':'NO',500,days?105:121,890)
  if(days) {
    c.fillStyle='#252622'
    c.fillRect(110,206,222,228)
    c.font='bold 216px Arial'
    c.fillText('DAYS',640,342,556)
    c.fillStyle='#ede8cb'
    c.fillText('0',223,339)
    c.fillStyle='#141310'
    c.fillRect(110,312,222,6)
  } else {
    c.fillStyle='#211f1a'
    c.font='bold 137px Arial'
    c.fillText('SKATEBOARDING',500,300,910)
    c.font='bold 62px Arial'
    c.fillText('BY ORDER OF PORT AUTHORITY',500,415,890)
  }
  for(const x of [49,951])for(const y of [48,452]) {
    c.beginPath()
    c.fillStyle='#49463a'
    c.arc(x,y,13,0,Math.PI*2)
    c.fill()
    c.fillStyle='#b8b39f'
    c.fillRect(x-9,y-2,18,4)
  }
}

// A paint-pen dockside doodle. Draw the contour twice, with a speckled
// overspray around the nib and a few drips where the marker was held still.
function fish(c:Ctx) {
  const rand=randomSequence(893)
  c.lineJoin=c.lineCap='round'
  for(let k=0;k<2;k++) {
    c.strokeStyle=k?'#192223cd':'#2422212b'
    c.lineWidth=k?15:32
    c.beginPath()
    c.moveTo(736,253)
    c.bezierCurveTo(608,84,310,25,141,219)
    c.lineTo(272,284)
    c.lineTo(117,290)
    c.bezierCurveTo(220,448,543,471,740,294)
    c.lineTo(872,422)
    c.quadraticCurveTo(834,265,898,96)
    c.lineTo(736,253)
    c.moveTo(378,137)
    c.lineTo(464,29)
    c.lineTo(554,155)
    c.moveTo(455,185)
    c.quadraticCurveTo(570,262,435,388)
    c.moveTo(271,156)
    c.lineTo(349,236)
    c.moveTo(359,158)
    c.lineTo(272,235)
    c.moveTo(547,222)
    c.lineTo(618,284)
    c.lineTo(533,318)
    c.stroke()
    c.beginPath()
    c.arc(62,132,27,0,Math.PI*2)
    c.moveTo(142,78)
    c.arc(123,78,19,0,Math.PI*2)
    c.stroke()
  }
  for(const [x,y] of [[342,233],[432,388],[212,371],[742,291],[869,419],[116,291]]) {
    c.strokeStyle='#172023b6'
    c.lineWidth=4
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x+rand()*8,y+24+rand()*57)
    c.stroke()
    for(let k=0;k<130;k++) {
      c.fillStyle='#17202373'
      c.fillRect(x+(rand()-.5)*85,y+(rand()-.5)*57,rand()*5,rand()*5)
    }
  }
}

export function paintWear(c:Ctx,key:string,w:number,h:number) {
  c.save()
  c.scale(w/1000,h/500)
  if(key==='#fish') fish(c)
  else if(key==='#damp') damp(c)
  else if(key.startsWith('#rust')) runoff(c,+key.slice(-1))
  else sign(c,key==='@days')
  c.restore()
}
