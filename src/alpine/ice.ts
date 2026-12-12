import { letter } from '../district/estate'
import { random, TAU } from '../scenery/noise'
import { paintContext, textureOf } from '../station/finish'

export const rinkX=90,rinkZ=-212
export function icePaint() {
  const size=1536,c=paintContext(size),rand=random(3917)
  c.scale(size/150,size/150)
  c.translate(10,300)
  // Cold cracks, chipped edges and refrozen skate grooves.
  for(let i=0;i<176;i++) {
    let x=rand()*142-10,z=rand()*127-291
    const a=rand()*TAU
    c.beginPath()
    c.moveTo(x,z)
    for(let j=0;j<7;j++) {
      x+=Math.sin(a)*1.57+(rand()-.5)*1.94
      z+=Math.cos(a)*1.57+(rand()-.5)*1.94
      c.lineTo(x,z)
    }
    c.strokeStyle=rand()<.51?'#cddfe15e':'#254a6956'
    c.lineWidth=.023+rand()**3*.093
    c.stroke()
  }
  const circle=(x:number,z:number,r:number,tone:string,width=0)=>{
    c.beginPath()
    c.arc(x,z,r,0,TAU)
    if(width>0) {
      c.strokeStyle=tone
      c.lineWidth=width
      c.stroke()
      return
    }
    c.fillStyle=tone
    c.fill()
  }
  const red='#9d2827dc',blue='#255485e3',white='#e2ededdc'
  c.fillStyle='#bad6ded6'
  c.fillRect(38.463,-273,9.074,52.07)
  for(const z of [-263,-232]) {
    const x=43
    for(const [index,r] of [3.95,2.911,1.881,.817].entries())circle(x,z,r,[blue,white,red,white][index])
  }
  c.fillStyle='#375465a9'
  c.fillRect(42.94,-273,.12,52.07)
  c.save()
  c.translate(rinkX,rinkZ)
  c.fillStyle='#c8e1e9d8'
  c.beginPath()
  c.roundRect(-29.95,-15.977,59.9,31.954,4.24)
  c.fill()
  c.strokeStyle=blue
  c.lineWidth=.2
  c.stroke()
  c.fillStyle=red
  c.fillRect(-.174,-15.8,.348,31.6)
  circle(0,0,4.384,blue,.193)
  circle(0,0,.387,blue)
  for(const s of [-1,1]) {
    c.fillStyle=blue
    c.fillRect(9.2*s-.16,-16,.32,32)
    c.fillStyle=red
    c.fillRect(25.5*s-.063,-15.817,.126,31.634)
    circle(25.5*s,0,2.22,blue,.18)
    for(const q of [-1,1]) {
      circle(s*18.592,7.36*q,4.133,red,.143)
      circle(s*18.592,7.36*q,.321,red)
      circle(s*6.811,7.36*q,.325,red)
    }
  }
  letter(c,'V A L  B R I N A',-7.964,10.721,15.928,1.96,'#23507795')
  for(let j=0;j<774;j++) {
    const x=rand()*55-27.5,z=rand()*24-12,a=rand()*TAU,r=rand()*4
    c.beginPath()
    c.arc(x,z,r,a,a+rand()*2.087)
    c.strokeStyle=rand()<.78?'#eff4ee77':'#395d812d'
    c.lineWidth=.037+rand()**4*.091
    c.stroke()
  }
  c.restore()
  return textureOf(c,false)
}
