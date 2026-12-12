import { letter } from '../district/estate'
import { paintContext } from '../station/finish'
import { rampWidth } from './drive'
import { bay, front, half, pool, rampX, side, wall } from './plan'
import { disc } from './signs'
import { asphalt } from './street'

export function chart() {
  const size=1024,c=paintContext(size)
  c.scale(size/720,size/720)
  c.translate(360,360)
  const block=(x:number,z:number,w:number,d:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x-w*.5,z-d*.5,w,d)
  }
  block(0,0,720,720,'#596f5b')
  asphalt(c,true)
  const shadow='#182d3568',teal='#286566',wood='#b87455',paper='#e5d7b6',cream='#f3e7cf'
  block(2,3,2*wall+1,2*half+2,shadow)
  block(0,0,2*wall+1,2*half+1,teal)
  block(0,0,2*wall-1,2*half-1,paper)
  for(const s of [-1,1]) {
    block(s*18,0,8,103,'#b8c5a5')
    block(s*side,4,.93,76,teal)
    for(let i=0;i<6;i++) {
      const z=bay*(i-2.5),x=s*(wall+front)*.5
      const color=i%2?'#b97d58':'#d69d70'
      block(x,z,wall-front-.57,bay-.71,color)
      block(x,z-6.731,wall-front-.57,2.38,wood)
      block(s*front,z,1.346,4.244,cream)
    }
    for(let i=-5;i<=5;i++)disc(c,s*side,i*8.5,1.13,teal)
  }
  block(-33,-42.5,21.5,10.36,'#96a39d')
  block(-39.79,-42.5,7.36,13.43,teal)
  block(0,-43,28,18,'#ca825a')
  block(0,-49.61,28,4.517,'#8e564a')
  for(let i=-2;i<=2;i++)for(const dz of [-39.246,-43.719])disc(c,i*5.47,dz,1.206,paper)
  block(0,47,28,10,'#b8c5a5')
  block(0,-15,28,4.43,teal)
  block(0,-15,28,2.797,'#e1ba70')
  for(const [x,z,n] of [[-10.309,16.3,5.08],[11,-27.84,3.8],[11,35.86,3.8]]) {
    block(x,z,n,12.3,teal)
    for(let j=-3;j<=3;j++)block(x,z+1.6*j,n-.531,.591,cream)
  }
  for(const [x,z] of [[-8.51,.19],[9.74,2.14],[10.78,23.91],[-10.644,-25.63],[-11.26,32.45],[11.68,-7.94]])disc(c,x,z,1.773,'#4a845c')
  disc(c,0,1.5,5.984,teal)
  disc(c,0,1.5,4.749,'#64bcc2')
  disc(c,0,1.5,1.496,cream)
  const {x,z,w,d}=pool
  block(x+1.17,z+1.19,w+2,d+2,shadow)
  block(x,z,w+1,d+1,teal)
  block(x,z,w-.777,d-.777,'#68bbc0')
  for(let i=-3;i<=3;i++)block(x+i*3.145,z,.34,d-2.791,teal)
  block(x,-30.33,38.2,4.171,wood)
  block(91.34,-21.344,9.613,3.72,paper)
  c.strokeStyle='#e99c64'
  c.lineWidth=2.53
  c.beginPath()
  c.moveTo(87.914,-19.487)
  c.bezierCurveTo(87.85,-8.66,83.8,-7.73,83.776,3.247)
  c.stroke()
  for(let i=0;i<5;i++)block(-86.2+i*4.283,-43.19,3.975,16.418,i%2?teal:'#558787')
  for(const s of [-1,1]) {
    const length=s>0?47:9
    block(rampX,s*(half+length/2),rampWidth+1.22,length,'#244445')
    block(rampX,s*(half+length/2),rampWidth-.39,length,'#617778')
  }
  c.strokeStyle='#ffd474'
  c.lineWidth=1.214
  for(let j=-1;j<5;j++) {
    const z=j<0?-54.833:58+j*8.197
    c.beginPath()
    c.moveTo(rampX-2.559,z+1.733)
    c.lineTo(rampX,z-1.304)
    c.lineTo(rampX+2.559,z+1.733)
    c.stroke()
  }
  for(const x of [-116,116])for(let i=-7;i<=7;i++)disc(c,x,i*18.43,2.673,'#4a795c')
  letter(c,'P1',24.391,60.739,7.12,4.06,cream)
  for(const [i,x] of [-58,-13,36,77].entries())letter(c,['A','B','C','D'][i],x-2.31,124.34,4.64,4.349,paper)
  return c.canvas
}
