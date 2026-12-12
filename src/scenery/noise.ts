import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

export const TAU = Math.PI * 2
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const rng = random(178731)
const grid = Float32Array.from({ length: 65536 }, () => rng() * 2 - 1)

export function noise(x: number, y: number, mask = 255) {
  const i = Math.floor(x), j = Math.floor(y)
  const dx = x - i, dy = y - j
  const u = dx * dx * (3 - 2 * dx), v = dy * dy * (3 - 2 * dy)
  const i0 = i & mask, i1 = (i + 1) & mask
  const j0 = (j & mask) << 8, j1 = ((j + 1) & mask) << 8
  const a = grid[j0 + i0] * (1 - u) + grid[j0 + i1] * u
  const b = grid[j1 + i0] * (1 - u) + grid[j1 + i1] * u
  return a + (b - a) * v
}

// A repeatable height field, its tangent slope and a foam/caustic distance field.
export function waterDetail() {
  const n = 256
  const data = new Uint8ClampedArray(n * n * 4)
  const field = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n
    const u = x + noise(4 * x + 7, 4 * y + 2, 3) * .046
    const v = y + noise(8 * x + 11, 8 * y + 3, 7) * .027
    const h = noise(8 * u, 8 * v, 7) * .52 + noise(16 * u, 16 * v, 15) * .31
      + noise(32 * u, 32 * v, 31) * .19 + noise(64 * u, 64 * v, 63) * .105
      + noise(128 * u, 128 * v, 127) * .052
    field[j * n + i] = h
    let a = 1e5, b = 1e5
    const cx = u * 16, cy = v * 16
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const px = Math.floor(cx) + dx, py = Math.floor(cy) + dy
      const k = (px & 15) + (py & 15) * 256
      const du = cx - px - .5 + grid[k] * .46
      const dv = cy - py - .5 + grid[k + 63] * .46
      const d = du * du + dv * dv
      if (d < a) { b = a; a = d }
      else if (d < b) b = d
    }
    const offset = (j * n + i) * 4
    data[offset + 2] = 128 + h * 139
    data[offset + 3] = 255 * Math.exp(-7 * (Math.sqrt(b) - Math.sqrt(a)))
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const offset = (j * n + i) * 4
    const dx = field[j * n + ((i + 1) & 255)] - field[j * n + ((i - 1) & 255)]
    const dy = field[((j + 1) & 255) * n + i] - field[((j - 1) & 255) * n + i]
    data[offset] = 128 + dx * 635
    data[offset + 1] = 128 + dy * 635
  }
  const map = new DataTexture(new Uint8Array(data.buffer), n, n)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

// A small seamless material tile. Fine aggregate, leaf litter and splintered
// fibres use independent channels so the same microtexture can cross biomes.
export function groundDetail() {
  const size=384
  const pixels=new Uint8ClampedArray(size*size*4)
  const rand=random(54823)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const k=(j*size+i)*4
    const f=noise(i/3,j/3,127)
    pixels[k]=87+f*49+rand()*53
    pixels[k+1]=101+rand()*69+f*22
    pixels[k+2]=98+rand()*48+f*44
    pixels[k+3]=104+rand()*52+f*43
  }
  const stamp=(x:number,y:number,channel:number,value:number,weight:number)=>{
    const i=(Math.round(x)+size)%size,j=(Math.round(y)+size)%size
    const k=(j*size+i)*4+channel
    pixels[k]+=weight*(value-pixels[k])
  }
  for(let i=0;i<14800;i++) {
    const x=rand()*size,y=rand()*size
    const angle=rand()*TAU+noise(x/12,y/12,31)
    const length=1.5+rand()*8.7
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const bright=74+rand()*169
    for(let k=0;k<length;k++) {
      const px=x+k*dx,py=y+k*dy
      stamp(px,py+1,0,39,.63)
      stamp(px,py,0,bright,.89-k*.029)
    }
  }
  for(let i=0;i<2800;i++) {
    const x=rand()*size,y=rand()*size
    const radius=.56+rand()**3*3.1
    const dark=57+rand()*113
    for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++) {
      const d=(u*u*1.6+v*v)/(radius*radius)
      if(d>1)continue
      stamp(x+u-.5,y+v+1,1,dark*.48,.86)
      stamp(x+u,y+v,1,dark+(1-d)*98,.97)
    }
  }
  const map=new DataTexture(new Uint8Array(pixels.buffer),size,size)
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}
