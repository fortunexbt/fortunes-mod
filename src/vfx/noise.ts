import { Data3DTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three'

function generator(seed:number) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

const size=48
const cells=6
const plane=size*size
const voxelCount=plane*size
const byte=(n:number)=>Math.max(0,Math.min(255,Math.round(255*n)))

/** Bake a tileable 3-D flow field once. The alpha channel holds the density
 * toward the key light, saving a second lighting march at each sample. */
export function turbulence() {
  const random=generator(3783)
  const data=new Uint8Array(voxelCount*4)
  const noise=new Float32Array(voxelCount)
  const flow=new Float32Array(voxelCount)
  for(const [grid,amplitude] of [[4,.52],[8,.29],[16,.14],[24,.05]]) {
    const values=Float32Array.from({length:grid**3},random)
    const w=grid*grid
    for(let z=0,i=0;z<size;z++)for(let y=0;y<size;y++) {
      const v=y*grid/size,t=z*grid/size,iy=v|0,iz=t|0
      const fy=v-iy,fz=t-iz
      const sy=fy*fy*(3-2*fy),sz=fz*fz*(3-2*fz)
      const y0=iy*grid,y1=(iy+1)%grid*grid
      const z0=iz*w,z1=(iz+1)%grid*w
      for(let x=0;x<size;x++,i++) {
        const u=x*grid/size,x0=u|0,x1=(x0+1)%grid
        const fx=u-x0,sx=fx*fx*(3-2*fx)
        const a=values[x0+y0+z0]*(1-sx)+values[x1+y0+z0]*sx
        const b=values[x0+y1+z0]*(1-sx)+values[x1+y1+z0]*sx
        const c=values[x0+y0+z1]*(1-sx)+values[x1+y0+z1]*sx
        const d=values[x0+y1+z1]*(1-sx)+values[x1+y1+z1]*sx
        const value=(a*(1-sy)+b*sy)*(1-sz)+(c*(1-sy)+d*sy)*sz
        noise[i]+=amplitude*value
        if(grid===4)flow[i]=value
      }
    }
  }
  const sites=Float32Array.from({length:cells**3*3},random)
  const spacing=size/cells
  for(let z=0,i=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++,i++) {
    const px=x/spacing,py=y/spacing,pz=z/spacing
    const ix=px|0,iy=py|0,iz=pz|0
    let best=3
    for(let k=iz-1;k<=iz+1;k++)for(let j=iy-1;j<=iy+1;j++){
      const index=cells*((j+cells)%cells+cells*((k+cells)%cells))
      for(let m=ix-1;m<=ix+1;m++){
        const s=(index+(m+cells)%cells)*3
        const a=m+sites[s]-px,b=j+sites[s+1]-py,c=k+sites[s+2]-pz
        best=Math.min(best,a*a+b*b+c*c)
      }
    }
    const billow=1.03-Math.sqrt(best)
    data[i*4]=byte(.51+1.26*(noise[i]-.5)+.46*(billow-.49))
    data[i*4+1]=byte(billow)
    data[i*4+2]=byte(flow[i])
  }
  for(let z=0,i=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++,i++) {
    const a=(x+2)%size+((y+3)%size)*size+((z+size-2)%size)*plane
    const b=(x+1)%size+((y+1)%size)*size+((z+size-1)%size)*plane
    data[i*4+3]=.55*data[a*4]+.45*data[b*4]
  }
  const texture=new Data3DTexture(data,size,size,size)
  texture.format=RGBAFormat
  texture.wrapS=texture.wrapT=texture.wrapR=RepeatWrapping
  texture.magFilter=LinearFilter
  texture.minFilter=LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  texture.name='Steam • turbulence and directional density'
  return texture
}
