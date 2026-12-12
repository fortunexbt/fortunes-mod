import * as T from 'three'

const names = [
  'cargo','fragile','manifest','oil',
  'lift','buoy','fan','jet',
  'race','dash','badge','pip',
  'cold','piano','ship','serial',
  'limit','tread','warning','console',
  'unit','stripe','battery','plate',
] as const
export type Mark = typeof names[number]
const w = 512, h = 192, rows = names.length / 4
export function stickerUv(name: Mark) {
  const idx = names.indexOf(name)
  return [idx%4/4+.002,1-(Math.floor(idx/4)+1)/rows+.005,.246,1/rows-.01]
}

let atlas: T.CanvasTexture | null = null
export function markings() {
  if (atlas || typeof document === 'undefined') return atlas
  const base = document.createElement('canvas')
  base.width = w*4
  base.height = h*rows
  const c = base.getContext('2d')
  if (!c) return null
  const black = '#10212a', cream = '#fff6db', yellow = '#ffcb2b', red = '#e14d24', pool = '#147482'
  const box = (x:number,y:number,a:number,b:number,color:string) => {
    c.fillStyle = color
    c.fillRect(x,y,a,b)
  }
  const bg = (color:string) => box(6,6,w-12,h-12,color)
  const line = (x:number,y:number,x2:number,y2:number,color:string,width=6) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x2,y2)
    c.stroke()
  }
  const text = (value:string,x:number,y:number,size:number,color:string,width=480,font = 'Arial') => {
    c.fillStyle = color
    c.font = `900 ${size}px ${font}`
    c.fillText(value,x,y,width)
  }
  const label = (title:string,subtitle:string,base:string,font:string,accent:string) => {
    bg(base)
    box(6,6,16,180,accent)
    text(title,39,103,92,font,450)
    text(subtitle,42,158,37,font,444,'monospace')
  }
  const stripes = (x:number,y:number,width:number,height:number,color:string,ink:string) => {
    c.save()
    c.beginPath()
    c.rect(x,y,width,height)
    c.clip()
    box(x,y,width,height,color)
    for (let n=-height;n<width;n+=height) line(x+n,y+height,x+n+height*.68,y,ink,height*.4)
    c.restore()
  }
  for (const [i,name] of names.entries()) {
    c.save()
    c.translate(i%4*w,Math.floor(i/4)*h)
    c.beginPath()
    c.rect(6,6,w-12,h-12)
    c.clip()
    switch (name) {
      case 'cargo':
        text('TB • 042',14,98,117,black)
        line(17,114,490,114,black,7)
        text('PIER 3   /   38 KG   ↑↑',15,166,45,black,468,'monospace')
        break
      case 'fragile':
        for (const x of [70,161]) {
          line(x,137,x,34,black,18)
          line(x-39,69,x,24,black,18)
          line(x+39,69,x,24,black,18)
        }
        line(18,158,208,158,black,16)
        text('KEEP',236,83,82,black,259)
        text('DRY',236,160,91,black,259)
        break
      case 'manifest':
        bg(cream)
        box(21,19,467,40,black)
        text('OUTBOUND   /   07',33,51,32,cream,420,'monospace')
        text('TMB   025437    →  A',23,99,36,black,470,'monospace')
        for (let j=22;j<488;j+=8) box(j,111,1+(j*13%7),55,black)
        break
      case 'oil': label('MARINE','HYDRAULIC    46   /   208 L',cream,black,red); break
      case 'lift': label('UPDRAFT','PORTABLE   /   TYPE 36',black,cream,yellow); break
      case 'buoy':
        text('FLOAT   9',19,110,115,black)
        text('TUMBLE BAY   •   02',25,169,50,black,455,'monospace')
        break
      case 'fan': label('AIR INLET','KEEP CLEAR',yellow,black,black); break
      case 'jet':
        c.transform(1,0,-.17,1,39,0)
        text('SKIMMER',-2,113,143,cream,452)
        text('05     /     HYDRO LAB',3,166,49,cream,441,'monospace')
        break
      case 'race':
        c.transform(1,0,-.17,1,39,0)
        box(0,13,456,166,cream)
        box(0,13,49,166,red)
        box(65,13,24,166,pool)
        text('27',111,156,176,black,313,'Arial Black, Arial')
        break
      case 'dash': {
        bg(black)
        for (let k=0;k<23;k++) box(22+k*20,24,13,22,k>18?red:k>13?yellow:'#53f0df')
        text('№',22,151,94,'#8efaff',100)
        text('027',141,156,132,cream,215,'monospace')
        text('BAY',373,106,38,cream,100)
        text('4x4',373,154,38,yellow,93)
        break
      }
      case 'badge':
        bg(black)
        text('TUMBLE',28,109,113,cream,458)
        text('B A Y   /   T E S T   D I V.',34,160,34,yellow,442,'monospace')
        break
      case 'pip':
        bg(cream)
        box(6,6,150,180,black)
        text('P',26,150,148,cream,107)
        text('PIP',180,122,151,black,310)
        text('CREW    0 0 1',184,169,40,red,300,'monospace')
        break
      case 'cold':
        c.transform(1,0,-.2,1,47,0)
        text('Cielo',8,135,156,pool,426,'Georgia')
        line(14,150,406,150,pool,7)
        break
      case 'piano':
        text('C A N T O',27,122,92,'#ffdea1',454,'Georgia')
        line(62,153,449,153,'#f1cd8a',3)
        break
      case 'ship':
        text('BAYSIDE',8,120,141,cream,490)
        text('M A R I N E   F R E I G H T',15,175,48,cream,482,'monospace')
        break
      case 'serial':
        text('TBXU 025437  3',11,76,71,cream,484,'monospace')
        text('22G1',11,164,92,cream,435,'monospace')
        break
      case 'limit': label('CAUTION','2.6 m     /     8\' 6"',yellow,black,black); break
      case 'tread':
        text('TRAIL',22,111,132,'#d4d7c8',463)
        text('ALL SURFACE     M / T',25,169,49,'#bfc9bf',458,'monospace')
        break
      case 'warning':
        bg(cream)
        stripes(6,6,500,47,yellow,black)
        text('CAUTION',19,127,81,black)
        text('MOVING PARTS',22,169,34,black,448,'monospace')
        break
      case 'console':
        bg(black)
        for (let k=0;k<6;k++) line(16,30+26*k,492,30+26*k,'#1f535b',2)
        for (let k=0;k<14;k++) line(21+35*k,19,21+35*k,172,'#1f535b',2)
        text('SYS  05',28,87,68,'#86fff3',275,'monospace')
        text('LIFT   READY',31,156,42,'#e6ffba',285,'monospace')
        for (const x of [370,447]) for (let j=0;j<7;j++) box(x,150-20*j,36,13,j>4?yellow:'#64ebdd')
        break
      case 'unit': label('BAY  04','TEST SYSTEMS   /   27',cream,black,pool); break
      case 'stripe': stripes(7,12,498,168,yellow,black); break
      case 'battery': label('48 V','LI-ION     /     320 Ah',black,cream,red); break
      case 'plate':
        bg(cream)
        text('T U M B L E   B A Y',49,47,40,pool,425,'monospace')
        text('TB-027',20,164,131,black,470,'monospace')
        break
    }
    c.restore()
  }
  atlas = new T.CanvasTexture(base)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  return atlas
}
