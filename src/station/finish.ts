import {
  CanvasTexture, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'

export const salt = 0xf1ecda
export const pearl = 0xdfdcd2
export const ash = 0xb4b5ae
export const steel = 0x829092
export const ink = 0x303c41
export const navy = 0x212c31
export const coal = 0x162028
export const safety = 0xd95728
export const oxide = 0x8d3520
export const amber = 0xeab442
export const aqua = 0x4fe9ee

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function paintContext(w: number, h = w) {
  const page = document.createElement('canvas')
  page.width = w
  page.height = h
  const context=page.getContext('2d')
  if(!context)throw new Error('Station surfaces require a 2D canvas')
  return context
}

export function textureOf(ctx: CanvasRenderingContext2D, tiled = true) {
  const t = new CanvasTexture(ctx.canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  if (tiled) t.wrapS = t.wrapT = RepeatWrapping
  return t
}

// Periodic value noise, from the broad casting clouds down to individual grains.
function aggregate(side: number, levels: number[], mean: number, seed: number) {
  const rand = randomSequence(seed)
  const field = new Float32Array(side * side).fill(mean)
  levels.forEach((amount, layer) => {
    const n = 4 << layer
    if (n > side || !amount) return
    const seeds = Float32Array.from({ length: n * n }, () => (rand() - .5) * amount)
    const stride = side / n
    for (let y = 0; y < side; y++) {
      const row = Math.floor(y / stride), a = row * n, b = ((row + 1) % n) * n
      const yf = (y % stride) / stride
      for (let x = 0; x < side; x++) {
        const col = Math.floor(x / stride), next = (col + 1) % n
        const xf = (x % stride) / stride
        field[y * side + x] += (seeds[a + col] * (1 - xf) + seeds[a + next] * xf) * (1 - yf)
          + (seeds[b + col] * (1 - xf) + seeds[b + next] * xf) * yf
      }
    }
  })
  const ctx = paintContext(side), pixels = ctx.createImageData(side, side)
  for (let i = 0; i < field.length; i++) {
    const v = field[i] - (rand() < .014 ? rand() * 65 : 0)
    pixels.data[i * 4] = v
    pixels.data[i * 4 + 1] = v
    pixels.data[i * 4 + 2] = v * .995
    pixels.data[i * 4 + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  return ctx
}

function casting(deck: boolean) {
  const ctx = aggregate(512, deck ? [30, 17, 25, 16, 20, 18, 35, 56] : [32, 24, 21, 17, 14, 17, 27, 44], 214, deck ? 21 : 678)
  const rand = randomSequence(1102)
  for (let n = 0; n < 300; n++) {
    const x = rand() * 512, y = rand() * 512
    ctx.fillStyle = `rgba(46,45,38,${rand() * .105})`
    if (deck) ctx.fillRect(x, y, 4 + rand() * 56, rand() * 2.5)
    else ctx.fillRect(x, y, rand() * 6, 8 + rand() * 100)
  }
  // Sawn expansion joints, chipped edges and recessed tie holes.
  const interval = deck ? 512 : 256
  const gap = deck ? 2 : 1
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i <= 512; i += interval) {
      ctx.fillStyle = '#2c32364a'
      ctx.fillRect(i - gap * 1.6, 0, gap * 3.2, 512)
      ctx.fillStyle = '#343636a8'
      ctx.fillRect(i - gap * .5, 0, gap, 512)
      ctx.fillStyle = '#ffffffab'
      ctx.fillRect(i + gap, 0, gap * .55, 512)
      for (let k = 0; k < 150; k++) {
        ctx.fillStyle = `rgba(44,40,33,${rand() * .29})`
        ctx.fillRect(i + (rand() - .5) * 9, rand() * 512, rand() * 3, 1 + rand() * 5)
      }
    }
    ctx.translate(512, 0)
    ctx.rotate(Math.PI / 2)
  }
  for (let x = 0; x < 512; x += interval) {
    for (let y = 0; y < 512; y += interval) {
      for (const i of [25, interval - 25]) for (const j of [25, interval - 25]) {
        for (const [dy, r, color] of [[-1.6, 4.3, '#ffffff7d'], [0,4,'#424647bf'], [-1,2.4,'#868781']] as const) {
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.arc(i + x, j + y + dy, r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }
  return textureOf(ctx)
}

function powderCoat() {
  const ctx = aggregate(512, [24, 12, 7, 7, 5, 6, 12, 29], 232, 387)
  const rand = randomSequence(999)
  for (let n = 0; n < 370; n++) {
    const x = rand() * 512, y = rand() * 512
    ctx.fillStyle = `rgba(22,21,19,${rand() ** 3 * .16})`
    ctx.fillRect(x, y, 1 + rand() * 12, 3 + rand() * 96)
    ctx.fillStyle = '#433d3433'
    ctx.fillRect(x, y, rand() * 2, rand() * 3)
  }
  for(let n=0;n<63;n++) {
    const x=rand()*512,y=rand()*512,r=rand()**3*16+1
    for(let i=0;i<32;i++) {
      const px=x+(rand()-.5)*r,py=y+(rand()-.5)*r*.35
      ctx.fillStyle='#efe4c063'
      ctx.fillRect(px,py+1,2.4,1.37)
      ctx.fillStyle=rand()<.52?'#493327a1':'#61331392'
      ctx.fillRect(px,py,1+rand()*2.2,1.21)
    }
  }
  return textureOf(ctx)
}

function driftwood() {
  const rand=randomSequence(936)
  const c=aggregate(512,[22,18,14,9,13,16,24,31],218,378)
  for(let i=0;i<670;i++) {
    const x=rand()*512,y=rand()*512
    c.strokeStyle=rand()<.52?'#4532122e':'#f9f0d727'
    c.lineWidth=.21+rand()**3*2.7
    c.beginPath()
    c.moveTo(x,y)
    c.bezierCurveTo(x+28,y+rand()-.5,x+48,y+rand()*3-1.5,x+rand()*160,y+rand()*4-2)
    c.stroke()
  }
  for(let i=0;i<12;i++) {
    const x=rand()*512,y=rand()*512
    for(let k=1;k<7;k++) {
      c.beginPath()
      c.ellipse(x,y,k*4,k*1.07,0,0,Math.PI*2)
      c.strokeStyle=k<3?'#3b211559':'#33291b32'
      c.lineWidth=.35+rand()*.95
      c.stroke()
    }
  }
  return textureOf(c)
}

let shared: {concrete:CanvasTexture,coat:CanvasTexture,timber:CanvasTexture} | undefined
export function finishes() {
  shared??={concrete:casting(false),coat:powderCoat(),timber:driftwood()}
  const {concrete,coat,timber}=shared
  const common = {vertexColors: true}
  const lit = (color: number) => new MeshBasicMaterial({ color, toneMapped: false, vertexColors: true })
  return {
    timber: new MeshStandardMaterial({...common,map:timber,roughness:.87}),
    lantern: new MeshStandardMaterial({...common,metalness:.18,roughness:.17,transparent:true,opacity:.32,depthWrite:false,side:DoubleSide}),
    cement: new MeshStandardMaterial({...common, map: concrete, roughness: .91, bumpMap: concrete, bumpScale: .018}),
    coat: new MeshStandardMaterial({...common, map: coat, roughness: .64, metalness: .18}),
    iron: new MeshStandardMaterial({...common, map: coat, roughness: .53, metalness: .62}),
    rubber: new MeshStandardMaterial({...common, roughness: .87}),
    window: new MeshStandardMaterial({...common, roughness: .136, metalness: .64, envMapIntensity: 1.95}),
    leaf: new MeshStandardMaterial({...common, roughness: .74, side: DoubleSide}),
    lamp: lit(0xffefd8),
    cold: lit(0xb4ffff),
    red: lit(0xff3820),
  }
}
export type Finish = keyof ReturnType<typeof finishes>

// A second, unique map carries painted lanes, oil, tire tracks and broad dirt.
// The seamless base map and its bump retain centimetre detail across the apron.
export function deckFinish(layer: CanvasRenderingContext2D) {
  const map = casting(true), art = textureOf(layer, false)
  map.repeat.set(13, 13)
  const material = new MeshStandardMaterial({ map, bumpMap: map, bumpScale: .018, roughness: .91 })
  material.onBeforeCompile = shader => {
    shader.uniforms.stationApron = { value: art }
    shader.fragmentShader = `uniform sampler2D stationApron;\n${shader.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= texture2D(stationApron, vMapUv / 13.0).rgb;`,
    )}`
  }
  return material
}
