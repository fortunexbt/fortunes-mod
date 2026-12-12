import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping } from 'three'
import { type Canvas, letter } from '../district/estate'
import { noise, random, TAU } from '../scenery/noise'
import { paintContext, textureOf } from '../station/finish'
import type { Climate } from './sky'
import { apex, basinX, finish, lane, north, start, straight } from './plan'

function wash(c:Canvas,x:number,y:number,w:number,h:number,tint:string) {
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const gradient=c.createRadialGradient(0,0,0,0,0,1)
  gradient.addColorStop(0,tint)
  gradient.addColorStop(1,'#65583a00')
  c.fillStyle=gradient
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function rect(c:Canvas,x:number,z:number,w:number,d:number,tint:string) {
  c.fillStyle=tint
  c.fillRect(x-w*.5,z-d*.5,w,d)
}

export function paintSite(c:Canvas,map:boolean) {
  const rand=random(13993)
  const meadow=map?'#9eae73':'#7f9047'
  const floor=map?'#bfbdb1':'#a09986'
  const road=map?'#616b69':'#676969'
  const paint=map?'#f8eabf':'#e2dbc8'
  const clay=map?'#af5536':'#b23921'
  const box=(x:number,z:number,w:number,d:number,tint:string)=>rect(c,x,z,w,d,tint)
  box(0,0,720,720,meadow)
  // Scythed grass in the infield, dry grain plots and ploughed rows beyond.
  for(let i=0;i<32;i++)box(-118,-180+i*11,181,11,i%2?'#39402514':'#ead2870c')
  for(const s of [-1,1]) {
    for(let i=0;i<11;i++) {
      const w=35+rand()*43,z=-356+69*i
      const color=['#a67f3e','#845c3e','#968742','#ae9745','#66773a'][i%5]
      box((368-w*.5)*s,z,w,64,color)
      for(let j=0;j<20;j++)box((368-w*.5)*s,z+j*3-28,w,1.43,'#3b3b2832')
      box(z,(361-w*.5)*s,65,w*.84,color)
      for(let j=0;j<17;j++)box(z+j*3.7-29,(361-w*.5)*s,1.46,w*.84,'#413c2e30')
    }
  }
  for(let i=0;i<(map?460:1280);i++) {
    wash(c,rand()*720-360,rand()*720-360,9+rand()*36,5+rand()*25,
      ['#b2b26c72','#66551653','#35482e69','#9b974061'][i%4])
  }
  const lanePath=(i:number)=>{
    c.beginPath()
    if(i===0) {
      c.moveTo(-62,56)
      c.bezierCurveTo(-154,66,-106,161,-229,141)
    } else if(i===1) {
      c.moveTo(32,53)
      c.bezierCurveTo(89,59,61,169,141,171)
      c.bezierCurveTo(192,174,172,111,233,113)
    } else if(i===2) {
      c.moveTo(69,12)
      c.bezierCurveTo(103,-12,71,-172,163,-171)
      c.lineTo(232,-161)
    } else if(i===3) {
      c.moveTo(137,-227)
      for(let j=0;j<=96;j++)c.lineTo(138-j/96*225,lane(j/96))
    } else {
      c.moveTo(-72,-38)
      c.bezierCurveTo(-78,-132,-148,-83,-234,-86)
    }
  }
  for(let i=0;i<5;i++) {
    lanePath(i)
    for(const [w,color] of [[11.3,'#c7af865d'],[8.3,'#b19368'],[7.24,'#ad905e'],[4.88,'#c4ab80'],[2.36,'#af9161']] as const) {
      c.lineWidth=w
      c.strokeStyle=color
      c.stroke()
    }
  }
  box(0,16,136,138,floor)
  box(-69,-19,52,66,floor)
  box(68,6,40,47,floor)
  box(53,-69,28,44,floor)
  box(0,-82,22,76,road)
  box(-202,start-8,20,45,floor)
  box(-207,finish,16,23,floor)
  box(basinX,-25,85,304,floor)
  box(basinX,142,47,45,floor)
  box(basinX,0,75,58,'#b9b8a6')
  box(basinX,-103,68,95,'#8fb1a5')
  box(basinX,-103,55,80,'#518c91')
  box(-85,-314,91,37,'#ba9e70')
  // A mown strip, chalked threshold and worn wheel tracks for the mail service.
  box(-24,109,15,48,'#d7c7714f')
  for(const s of [-1,1]){
    box(-24+s*.955,102,.46,35,'#68492348')
    for(let i=0;i<4;i++)box(-24+s*(1.85+1.23*i),124,.72,4.7,paint)
    for(let i=0;i<5;i++)box(-24+s*7.42,89+i*10,.42,4,paint)
  }
  if(!map)letter(c,'17',-26.66,108,5.32,5.21,paint)
  // Only painted reception rings occupy the clear high-speed landing zone.
  for(const r of [33,23,12]) {
    c.beginPath()
    c.arc(0,-191,r,0,TAU)
    c.strokeStyle=r===23?clay:paint
    c.lineWidth=r===23?2.45:1.04
    c.stroke()
  }
  box(0,-191,6,1.44,paint)
  box(0,-191,1.44,6,paint)
  c.beginPath()
  c.roundRect(-straight,-north,2*straight,2*north,apex)
  for(const [width,tint] of [[35.12,'#b6a075'],[31.64,'#787066'],[29.4,paint],[26.8,road]] as const) {
    c.strokeStyle=tint
    c.lineWidth=width
    c.stroke()
  }
  c.setLineDash([4.3,4.3])
  c.lineWidth=1.36
  c.strokeStyle=clay
  c.beginPath()
  for(const s of [-1,1]) {
    const d=s*14.05
    c.moveTo(-straight-d,-173)
    c.roundRect(-straight-d,-north-d,2*(straight+d),2*(north+d),apex+d)
  }
  c.stroke()
  c.beginPath()
  c.roundRect(-straight,-north,2*straight,2*north,apex)
  c.setLineDash([5.8,6.1])
  c.strokeStyle=paint
  c.lineWidth=map?.85:.35
  c.stroke()
  c.setLineDash([])
  for(const z of [start,finish])for(let a=-10;a<10;a++)for(let b=0;b<2;b++) {
    box(-straight+1.31*(a+.5),z+1.31*b,1.338,1.338,(a+b)%2?paint:'#383c37')
  }
  for(let i=0;i<6;i++)for(const d of [-1,1]) {
    const x=-straight+d*6.92,z=143-50*i
    box(x,z,11.86,.19,'#d7c7a6')
    if(!map)letter(c,String(i*50),x-1.6,z-8,3.54,5.51,'#dfd9c9b9')
  }
  if(map)return
  for(const x of [-straight-12.47,-straight+12.47,straight-12.47,straight+12.47])box(x,0,.26,345,'#f1f0cc')
  for(let i=0;i<282;i++) {
    const cx=i%2?-straight:straight
    const x=cx+rand()*21-10.5,z=rand()*340-170
    const offset=rand()*2.2-1.1,len=rand()*38+2
    for(const a of [-1,1]){
      c.strokeStyle=rand()<.72?'#252d2b3f':'#252a2741'
      c.lineWidth=.21+rand()*.16
      c.beginPath()
      c.moveTo(x+a*.926,z)
      c.lineTo(x+a*.926+offset,z-len)
      c.stroke()
    }
  }
}

function apron() {
  const c=paintContext(2048),rand=random(3042)
  c.scale(2048/208,2048/208)
  c.translate(104,118)
  const box=(x:number,z:number,w:number,d:number,tint:string)=>rect(c,x,z,w,d,tint)
  const paint='#eee7d7',amber='#d89d35',road='#656866'
  // Distinct pours, sawn expansion joints and patches of bitumen.
  c.save()
  c.beginPath()
  c.rect(-68,-53,136,138)
  c.rect(-95,-52,52,66)
  c.rect(48,-17.5,40,47)
  c.rect(39,-91,28,44)
  c.clip()
  box(0,0,206,222,'#ada996')
  for(let x=-100;x<98;x+=8)for(let z=-100;z<90;z+=8) {
    c.globalAlpha=rand()*.193
    box(x+4,z+4,8,8,'#393826')
    c.globalAlpha=1
    box(x+4,z,8,.112,'#443929b0')
    box(x,z+4,.112,8,'#443929b0')
    box(x+.115,z+4,.08,8,'#fff2d6ae')
    box(x+4,z+.115,8,.08,'#fff2d6ae')
    if(rand()<.38) {
      c.lineWidth=.05
      c.strokeStyle='#302c27af'
      c.beginPath()
      const a=rand()*4
      for(let k=0;k<12;k++)c.lineTo(x+k*.433+rand()*.23,z+.18*k+a+rand()*.34)
      c.stroke()
    }
  }
  box(-2.2,31,131,12.6,'#7c7a70')
  box(-69,-3,44,31,'#808075')
  c.restore()
  box(0,1.5,16.3,143,road)
  box(0,-63,21.8,20,road)
  for(const s of [-1,1]) {
    box(s*8.15,.42,.29,144,amber)
    box(s*7.61,.42,.146,144,paint)
    for(let i=0;i<28;i++) {
      const z=69-i*5
      box(s*4.74,z,.174,2.38,'#fdfbe0bc')
      if(i%2===0)box(s*9.17,z,1.43,.166,paint)
    }
    for(let i=0;i<9;i++) {
      const x=16.35+i*4.32,z=74.08
      box(s*x,z,.147,8.85,'#e1d8b8ba')
      box(s*(x+.47),z-4.363,.94,.158,'#f6edd0cb')
    }
    for(let i=0;i<6;i++)box(s*(38+i*3.08),-18,.147,5.6,paint)
    for(let i=0;i<12;i++)box(s*(51.2+.96*i),20.01,.47,4.45,paint)
    for(let i=0;i<6;i++)box(s*(.55+i*1.07),-50,.471,8.41,paint)
  }
  for(let i=0;i<21;i++)box(0,63.26-6.5*i,.246,3.072,paint)
  for(let i=0;i<12;i++) {
    const x=18.3+i*4.06
    for(const s of [-1,1])box(s*x,31,2.22,.16,paint)
  }
  for(const z of [21.93,-33.5]) {
    box(0,z,9.3,.52,paint)
    box(0,z+.847,9.3,.141,amber)
  }
  letter(c,'03',-3.54,-42.74,7.23,7.07,'#f6f1dcbe')
  letter(c,'OFFICINA',-68.12,12.23,17,2.79,'#eeead4cc')
  for(let i=0;i<1600;i++)wash(c,rand()*126-63,rand()*134-51,.19+rand()**2*4.1,.24+rand()*4.1,rand()<.72?'#302e284a':'#e5e2c858')
  for(let i=0;i<61;i++) {
    const x=rand()*95-47.5,z=rand()*105-42
    const r=3+rand()*14,phase=rand()*TAU
    for(const a of [-1,1]) {
      c.strokeStyle='#2022202d'
      c.lineWidth=rand()*.132+.186
      c.beginPath()
      c.arc(x,z,r+a*.95,phase,phase+rand()*2.71)
      c.stroke()
    }
  }
  for(let i=0;i<54;i++) {
    const z=rand()*132-59,x=rand()*12-6
    wash(c,x,z,.163,7+rand()*12,'#1b202078')
  }
  return textureOf(c,false)
}

export function grainMap() {
  const side=512,rng=random(7924)
  const pixels=new Uint8ClampedArray(side*side*4)
  for(let i=0;i<side*side;i++) {
    const x=i%side/side,z=Math.floor(i/side)/side
    let density=.5
    for(let n=4;n<=256;n*=2)density+=noise(x*n,z*n,n-1)*.34*(4/n)**.724
    pixels[i*4]=(rng()<.1?rng():.5+(rng()-.5)*.64)*255
    pixels[i*4+1]=density*255
    pixels[i*4+2]=255*(.5+noise(x*32,z*32,31)*.29+noise(x*64,z*64,63)*.204+noise(x*128,z*128,127)*.149)
    pixels[i*4+3]=255
  }
  const t=new DataTexture(new Uint8Array(pixels.buffer),side,side)
  t.wrapS=t.wrapT=RepeatWrapping
  t.minFilter=LinearMipmapLinearFilter
  t.magFilter=LinearFilter
  t.anisotropy=6
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

export function fieldCover(weather:Climate) {
  const c=paintContext(2048)
  c.scale(2048/720,2048/720)
  c.translate(360,360)
  paintSite(c,false)
  const map=textureOf(c,false),grain=weather.clouds.value
  const slab=apron()
  const ground=new MeshStandardMaterial({map,bumpMap:grain,bumpScale:.017,roughness:.913,vertexColors:true})
  ground.customProgramCacheKey=()=> 'campo-surface'
  ground.onBeforeCompile=shader=>{
    shader.uniforms.seeds={value:grain}
    shader.uniforms.apron={value:slab}
    shader.uniforms.wet=weather.rain
    shader.vertexShader=`varying vec3 yard;\n${shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n yard=transformed; vBumpMapUv=transformed.xz*.278;')}`
    shader.fragmentShader=`varying vec3 yard; uniform sampler2D seeds; uniform sampler2D apron; uniform float wet;\n${shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 st=yard.xz;
        vec3 sampleA=texture2D(seeds,st*.102).rgb-.5;
        vec3 sampleB=texture2D(seeds,st*.0481+.274).rgb-.5;
        vec3 grain=texture2D(seeds,st*.671).rgb-.5;
        float scatter=sampleA.y*.11+sampleB.z*.061;
        vec3 color=texture2D(map,vMapUv+scatter*.0086).rgb;
        float grass=smoothstep(.003,.051,color.g-color.r)*smoothstep(.0,.09,color.g-color.b);
        vec4 paint=texture2D(apron,(st*vec2(1.,-1.)+vec2(104.,90.))/208.);
        float pad=step(-104.,st.x)*step(st.x,104.)*step(-118.,st.y)*step(st.y,90.)*paint.a;
        color=mix(color,paint.rgb,pad);
        grass*=1.-pad;
        float grid=1.-smoothstep(.44,.49,max(abs(fract(st.x*.25)-.5),abs(fract(st.y*.25)-.5)));
        float bowl=step(99.,st.x)*step(st.x,183.)*step(-159.,st.y)*step(st.y,29.);
        color*=1.-bowl*(1.-grid)*.19;
        color*=1.+grain.r*.41+grain.z*.17+sampleA.z*.18+sampleB.z*.182+sampleA.r*.43+sampleB.r*.23;
        color+=grass*(vec3(.11,.076,.027)*sampleA.y+vec3(.11,.136,.013)*sampleB.z);
        color*=1.+grass*(grain.b*.442+grain.r*.341+sampleA.r*.22+sampleB.y*.31);
        float pool=smoothstep(.42,.51,sampleB.y+.37+sampleA.z*.461)*wet;
        diffuseColor.rgb*=max(vec3(.015),color)*(1.-wet*.271-pool*.16);
      `).replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor-=wet*.32+pool*.34;')}`
  }
  return {ground,map}
}
