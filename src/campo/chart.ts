import type { Estate } from '../district/estate'
import { TAU } from '../scenery/noise'
import { paintContext } from '../station/finish'
import { paintSite } from './land'
import { height } from './plan'

export function chart(area:Estate) {
  const size=1024,pitch=720/size,c=paintContext(size)
  c.save()
  c.scale(1/pitch,1/pitch)
  c.translate(360,360)
  paintSite(c,true)
  c.restore()
  const shadow=paintContext(size)
  const relief=shadow.createImageData(size,size)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5)*pitch-360,z=(j+.5)*pitch-360
    const h=height(x,z),k=4*(j*size+i)
    const dx=(height(x+1,z)-height(x-1,z))*.5
    const dz=(height(x,z+1)-height(x,z-1))*.5
    const weight=Math.max(-.83,Math.min(.83,(dx*.64+dz*.46)/Math.hypot(dx,dz,1)))
    const contour=Math.max(0,1-Math.abs(h/7-Math.round(h/7))*19)
    const v=weight>0?255:24
    relief.data[k]=v
    relief.data[k+1]=v
    relief.data[k+2]=v
    relief.data[k+3]=255*Math.min(.68,Math.abs(weight)*.654+(h>3?.171*contour:0))
  }
  shadow.putImageData(relief,0,0)
  c.drawImage(shadow.canvas,0,0)
  c.save()
  c.scale(1/pitch,1/pitch)
  c.translate(360,360)
  for(const {x,z,w,d,kind} of area.plans){
    if(kind==='tree') {
      c.beginPath()
      c.arc(x,z,w,0,TAU)
      c.fillStyle='#386440ba'
      c.fill()
      c.strokeStyle='#224731'
      c.lineWidth=.55
      c.stroke()
      continue
    }
    const ramp=kind==='up'||kind==='down'
    const tint=kind==='tower'?'#366761':kind==='bar'?'#c76937':kind==='tile'?'#b76540':'#617571'
    c.fillStyle='#27323562'
    c.fillRect(x-w*.5+1.68,z-d*.5+2.6,w,d)
    c.fillStyle=ramp?'#5c6664':tint
    c.fillRect(x-w*.5,z-d*.5,w,d)
    c.strokeStyle='#243a3b'
    c.lineWidth=.91
    c.strokeRect(x-w*.5,z-d*.5,w,d)
    c.fillStyle='#fff9d44f'
    c.fillRect(x-w*.5+.52,z-d*.5+.53,w-1,.37*d)
    if(ramp) {
      c.strokeStyle='#f0c967'
      c.lineWidth=1.42
      for(let k=4;k<d-2;k+=8) {
        const a=z+d*.5-k
        c.beginPath()
        c.moveTo(x-w*.36,a)
        c.lineTo(x,a-3.1)
        c.lineTo(x+w*.36,a)
        c.stroke()
      }
    }
  }
  c.restore()
  return c.canvas
}
