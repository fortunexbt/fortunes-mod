import * as T from 'three'
import { markings } from './markings'

export type Finish = 'enamel' | 'oxidized' | 'steel' | 'rubber' | 'fabric' | 'pine' | 'lens' | 'light' | 'print'
/** A null pigment is the model's interchangeable paint or fabric. */
export type Skin = readonly [Finish, number | null]

export const paint = (c: number | null = null): Skin => ['enamel',c]
export const steel = (c: number | null): Skin => ['steel',c]
export const rubber = (c: number | null): Skin => ['rubber',c]
export const cloth = (c: number | null): Skin => ['fabric',c]
export const light = (c: number): Skin => ['light',c]
export const hero = paint()
export const ink = rubber(0x151f25)
export const graphite = rubber(0x303940)
export const dark = steel(0x354047)
export const brass = steel(0xda9856)
export const alloy = steel(0xced2ce)
export const zinc = steel(0x818e94)
export const ivory = paint(0xfaf2d8)
export const orange = paint(0xf86a27)
export const teal = paint(0x177886)
export const yellow = paint(0xffbf22)
export const lens: Skin = ['lens',0x16333e]
export const warm = light(0xffedb6)
export const cyan = light(0x99f4ff)
export const red = light(0xf53218)

export function rand(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const maps = new Map<string,T.DataTexture>()
function grain(kind: Finish) {
  const pattern = kind === 'pine' || kind === 'fabric' || kind === 'oxidized' ? kind : 'wear'
  const existing = maps.get(pattern)
  if (existing) return existing
  const n = 256
  const pixels = new Uint8Array(n*n*4)
  const random = rand(1903)
  const layers = [4,8,16,32,64,128].map(count => {
    const values = Float32Array.from({ length:count*count }, () => random() - .5)
    return (x: number,y: number) => {
      x *= count
      y *= count
      const u = Math.floor(x), v = Math.floor(y)
      const du = x-u, dv = y-v
      const ux = u & (count-1), uy = (u+1) & (count-1)
      const vx = (v & (count-1))*count, vy = ((v+1) & (count-1))*count
      const a = values[vx+ux] * (1-du) + values[vx+uy]*du
      const b = values[vy+ux] * (1-du) + values[vy+uy]*du
      return a*(1-dv)+b*dv
    }
  })
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const u = x/n, v = y/n
    const noise = random()-.5
    let level = 236, blue = 1, green = 1
    if (pattern === 'pine') {
      const dx = (u-.317)*1.8, dy = v-.45
      const distance = Math.sqrt(dx*dx+dy*dy)
      const band = v+.025*layers[0](u,v)+.008*layers[2](u,v)+.045*Math.exp(-distance*distance*120)
      const grain = .68*layers[4](u*.3,band*3)+.27*layers[5](u*.28,band*7)
      const fibres = Math.sin(band*235+13*layers[1](u*.25,band))
      const whorl = Math.exp(-distance*distance*900)
      level = 218 + 65*grain + 15*noise + 22*layers[1](u,v) - 25*Math.max(0,fibres)**4
        - 72*whorl + Math.sin(distance*470)*27*Math.exp(-distance*distance*210)
      green = .92+level*.0003
      blue = .82+level*.00065
    } else if (pattern === 'fabric') {
      const weave = ((x & 3)<2) !== ((y & 3)<2)
      level = 225 + noise*29 + (weave ? 13 : -18) + 10*layers[1](u,v)
    } else if (pattern === 'oxidized') {
      const streak = layers[3](u,v*.25)
      const rust = layers[0](u,v)*.62+layers[2](u,v)*.6+layers[4](u,v)*.5+noise*.22+.15*streak
      level = 221 + 32*noise + 30*streak + 22*layers[2](u,v)
      if (rust > .29) {
        level -= Math.min(115,(rust-.29)*300)
        blue = .43
        green = .6
      }
    } else {
      level = 243 + noise*17 + 10*layers[2](u,v) + 8*layers[0](u,v)
      if (random() > .997) level -= random()*87
    }
    const i = (y*n+x)*4
    pixels[i] = Math.min(255,level)
    pixels[i+1] = Math.min(255,level*green)
    pixels[i+2] = Math.min(255,level*blue)
    pixels[i+3] = 255
  }
  if (pattern === 'wear' || pattern === 'oxidized') {
    for (let j=0;j<(pattern==='wear'?38:225);j++) {
      const x = random()*n, y = random()*n, dir = random()*Math.PI
      const length = 2+random()**3*40, value = 162+random()*84
      for (let t=0;t<length;t++) {
        const i = ((Math.round(x+Math.cos(dir)*t)&(n-1))+(Math.round(y+Math.sin(dir)*t)&(n-1))*n)*4
        pixels[i] = pixels[i+1] = pixels[i+2] = value
      }
    }
  }
  const tex = new T.DataTexture(pixels,n,n,T.RGBAFormat)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  maps.set(pattern,tex)
  return tex
}

const materials = new Map<string,T.Material>()
export function surface(finish: Finish, color: number) {
  const key = finish+color
  const existing = materials.get(key)
  if (existing) return existing
  let material: T.Material
  if (finish === 'light') {
    material = new T.MeshBasicMaterial({ color,vertexColors:true })
  } else if (finish === 'print') {
    material = new T.MeshStandardMaterial({ color,vertexColors:true,map:markings(),alphaTest:.46,roughness:.56,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2 })
  } else {
    const [roughness,metalness,bumpScale] = {
      enamel: [.34,.18,.0012], steel: [.28,.78,.0014], rubber: [.84,.025,.0024],
      fabric: [.95,0,.0027], pine: [.78,0,.0048], lens: [.12,.42,0], oxidized:[.61,.3,.003],
    }[finish]
    const map = finish === 'lens' ? null : grain(finish)
    material = new T.MeshStandardMaterial({color,vertexColors:true,metalness,roughness,map,bumpMap:map,bumpScale})
  }
  material.name = finish
  materials.set(key,material)
  return material
}
