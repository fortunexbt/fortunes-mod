import { clamp, noise, smooth } from './noise'

const side=1024,metres=720/side

// North is -Z. Work in metres above mean water so the labels and routes in
// the game can use the same linear projection as the terrain and shoreline.
export function reliefChart(source:Uint8ClampedArray,n:number,span:number) {
  const count=side*side
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const context=canvas.getContext('2d')
  if(!context)throw new Error('Chart canvas unavailable')
  const image=context.createImageData(side,side),pixels=image.data
  const altitude=new Float32Array(count)
  const shore=new Float32Array(count)
  const sample=(k:number) => source[k+1]>0?source[k+1]/3:source[k]*.125-20
  const scale=metres*n/span
  for(let j=0;j<side;j++){
    const v=(j+.5-side*.5)*scale+n*.5-.5,iy=Math.floor(v),b=v-iy
    for(let i=0;i<side;i++) {
      const u=(i+.5-side*.5)*scale+n*.5-.5,ix=Math.floor(u),a=u-ix
      const k=(ix+iy*n)*4,l=k+n*4,p=j*side+i
      const h=(sample(k)*(1-a)+sample(k+4)*a)*(1-b)+(sample(l)*(1-a)+sample(l+4)*a)*b
      altitude[p]=h
      shore[p]=h<0?1000:0
    }
  }

  // Chamfer distance gives a continuous shelf beyond the modelled shallow bed.
  for(let j=1;j<side-1;j++)for(let i=1;i<side-1;i++) {
    const k=j*side+i
    shore[k]=Math.min(shore[k],shore[k-1]+1,shore[k-side]+1,
      shore[k-side-1]+Math.SQRT2,shore[k-side+1]+Math.SQRT2)
  }
  for(let j=side-2;j>0;j--)for(let i=side-2;i>0;i--) {
    const k=j*side+i
    shore[k]=Math.min(shore[k],shore[k+1]+1,shore[k+side]+1,
      shore[k+side+1]+Math.SQRT2,shore[k+side-1]+Math.SQRT2)
  }
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const p=y*side+x
    const h=altitude[p]
    const q=Math.max(5,Math.min(side-6,y))*side+Math.max(5,Math.min(side-6,x))
    const dx=(altitude[q+1]-altitude[q-1])*.48+(altitude[q+5]-altitude[q-5])*.045
    const dz=(altitude[q+side]-altitude[q-side])*.48+(altitude[q+side*5]-altitude[q-side*5])*.045
    const rough=dx*dx+dz*dz
    const relief=(.79+.44*dx+.39*dz)/Math.sqrt(1+rough)
    const fine=noise(x*.263,y*.263)
    const broad=noise(x*.029,y*.029)
    let r:number,g:number,b:number
    if(h<0) {
      const d=shore[q]*metres
      const shelf=1-smooth(0,49,d)
      const shoal=clamp(1+h*.05)
      const shoalLight=shoal*shoal
      const surf=1-smooth(.2,2.1,d)
      const coastalLine=Math.abs(d-Math.round(d/8)*8)
      const contour=(1-smooth(.03,.81,coastalLine))*shelf*13
      const grain=broad*2.7+fine*.96+contour
      r=15+shelf*8+shoalLight*74+surf*82+grain
      g=64+shelf*36+shoal*82+surf*39+grain
      b=93+shelf*36+shoal*61+surf*34+grain
    } else {
      const rock=smooth(.41,2.37,rough)
      const high=smooth(14,79,h)
      const sand=1-smooth(.84,6.1,h)
      const vegetation=(1-rock)*(1-sand)
      const forest=vegetation*(9*fine+17*broad+7*noise(x*.083,y*.083))
      const face=clamp((altitude[q+4]+altitude[q-4]+altitude[q+4*side]+altitude[q-4*side]-4*h)*.065)
      const gap=Math.abs(h-Math.round(h/7.5)*7.5)
      const line=(1-smooth(.0,.27+Math.min(1.11,rough*.223),gap))*smooth(1,5,h)
      const shade=.753+.36*relief-.155*face-.168*line
      r=(88+high*77+rock*59+forest+fine*4)*shade
      g=(139+high*29+rock*9+forest+fine*4)*shade
      b=(99+high*21+rock*12+forest*.68+fine*4)*shade
      r+=(226*shade-r)*sand
      g+=(209*shade-g)*sand
      b+=(161*shade-b)*sand
    }
    const offset=p*4
    pixels[offset]=r
    pixels[offset+1]=g
    pixels[offset+2]=b
    pixels[offset+3]=255
  }
  context.putImageData(image,0,0)
  return canvas
}
