import { MeshStandardMaterial, RepeatWrapping } from 'three'
import { letter, type Canvas, type Estate } from '../district/estate'
import { clamp, random, TAU } from '../scenery/noise'
import { paintContext, textureOf } from '../station/finish'
import type { Climate } from './climate'
import { icePaint } from './ice'
import { height, lake, lineX, lower, upper } from './plan'

function sweep(c:Canvas,x:number,y:number,r:number,d:number,tint:string) {
  c.save()
  c.translate(x,y)
  c.scale(r,d)
  const gradient=c.createRadialGradient(0,0,0,0,0,1)
  gradient.addColorStop(0,tint)
  gradient.addColorStop(1,'#51617a00')
  c.fillStyle=gradient
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function arrival() {
  const size=2048,c=paintContext(size),rand=random(3291)
  c.scale(size/208,size/208)
  c.translate(104,43)
  c.fillStyle='#dededf'
  c.fillRect(-104,-43,208,208)
  const rect=(x:number,z:number,w:number,d:number,color:string)=>{
    c.fillStyle=color
    c.fillRect(x,z,w,d)
  }
  rect(-64,39,145,86,'#717679')
  rect(-21,25,41,98,'#646b6f')
  rect(-81,75,167,15,'#696d6c')
  rect(-4,34,8,55,'#73787a')
  rect(-66,62,132,10,'#7c7c78')
  rect(29,31,43,32,'#918777')
  for(let i=0;i<794;i++) {
    const x=rand()*140-64,z=rand()*94+29
    sweep(c,x,z,.64+rand()*8,.71+rand()*7,i%2?'#22252b69':'#81868358')
  }
  for(const z of [77,91])rect(-66,z,129,.193,'#e1ddc2b5')
  for(let i=0;i<18;i++) {
    const x=-61+3.26*i
    for(const z of [94,111]) {
      rect(x,z,.13,7.23,'#d7cfbcb8')
      rect(x,z+(z>100?0:7.13),.83,.133,'#ebe1d6be')
    }
    if(i>10)continue
    rect(24+3.21*i,94,.146,6.43,'#ebe3cdc0')
  }
  for(const x of [-7.64,7.64])rect(x,37,.212,83.5,'#c4a060aa')
  for(let j=0;j<24;j++)rect(-46+j*1.04,73,.56,4.19,'#eee8cbd0')
  for(let j=0;j<19;j++)rect(29+j*.921,74,.481,4.27,'#edebddd2')
  for(let i=0;i<9;i++)rect(-.056,32+i*5.2,.192,2.25,'#ede7d7a4')
  for(const x of [-49,33])letter(c,'P',x,94,3.8,5.1,'#eee1caa8')
  for(let i=0;i<170;i++) {
    const x=rand()*140-66,z=rand()*76+40
    for(let j=0;j<24;j++) {
      const px=x+(rand()-.5)*2.6,pz=z+(rand()-.5)*2.6
      sweep(c,px,pz,.069+rand()**3*.662,.083+rand()**4*.477,rand()<.4?'#bfbfbab4':'#282522c7')
    }
  }
  for(let i=0;i<420;i++) {
    const x=rand()*120-60,z=rand()*82+35
    c.beginPath()
    c.strokeStyle=rand()<.44?'#2a2b2ca2':'#5f5e5994'
    c.moveTo(x,z)
    const dir=rand()*TAU
    for(let j=1;j<11;j++)c.lineTo(x+j*Math.cos(dir)*.386+rand()*.45,z+j*Math.sin(dir)*.41+rand()*.24)
    c.lineWidth=.043+rand()**3*.053
    c.stroke()
  }
  // Old snow piles around the edges of the ploughed apron.
  for(let j=0;j<2480;j++) {
    const x=rand()*180-90,z=rand()*125+19
    const inside=x>-60&&x<69&&z>=42&&z<=121
    const line=z>77&&z<89
    if(inside&&rand()<(line?.95:.85))continue
    if(Math.abs(x)<18&&z<69&&rand()<.69)continue
    sweep(c,x,z,.7+rand()**2*9,.74+rand()**2*7,rand()<.57?'#e7e6dbbe':'#d5d9dcb6')
  }
  for(let i=0;i<46;i++) {
    const x=rand()*133-64,z=rand()*71+43
    const straight=i<12
    const r=6+rand()*24,a=rand()*TAU
    for(const s of [-1,1]) {
      c.lineWidth=.171+rand()*.127
      c.strokeStyle=rand()<.7?'#24272146':'#d0cdc651'
      c.beginPath()
      if(straight) {
        c.moveTo(x+s*.887,z)
        c.lineTo(x+s*.887+rand()*1.34,z+rand()*21)
      } else c.arc(x,z,r+s*.941,a,a+.42+rand()*2.38)
      c.stroke()
    }
  }
  for(const x of [-15.6,-12.4])rect(x,25,.236,31,'#af792b9c')
  return textureOf(c,false)
}

function needles() {
  const c=paintContext(512),rand=random(91311)
  const data=c.createImageData(512,512)
  for(let i=0;i<data.data.length;i+=4) {
    const v=(rand()<.056?73+rand()*79:152+rand()*102)
    data.data.set([v-2,v,v+1,255],i)
  }
  c.putImageData(data,0,0)
  for(let i=0;i<23;i++) {
    const x=rand()*512,y=rand()*512,a=rand()*TAU
    c.beginPath()
    c.moveTo(x,y)
    for(let k=1;k<11;k++)c.lineTo(x+k*(4+Math.sin(a)*16)+rand()*12,y+k*Math.cos(a)*16+rand()*12)
    c.strokeStyle='#4b759358'
    c.lineWidth=rand()*.914
    c.stroke()
  }
  const map=textureOf(c)
  map.wrapS=map.wrapT=RepeatWrapping
  return map
}

export function snowCover(field:Climate) {
  const grain=needles(),apron=arrival(),rink=icePaint()
  const mat=new MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.036,roughness:.837,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.mountainNoise=field.mountainNoise
    shader.uniforms.winterApron={value:apron}
    shader.uniforms.skating={value:rink}
    shader.uniforms.snowstorm=field.storm
    shader.uniforms.afterHours=field.night
    shader.vertexShader=`varying vec3 alpinePosition;varying vec3 slope;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      alpinePosition=position;slope=normal;`,
    )}`
    shader.fragmentShader=`varying vec3 alpinePosition;varying vec3 slope;
      uniform sampler2D mountainNoise,winterApron,skating;uniform float snowstorm,afterHours;\n${shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 p=alpinePosition;
        vec2 st=p.xz;
        vec3 a=texture2D(mountainNoise,st*.00497).xyz;
        vec3 b=texture2D(mountainNoise,(st+vec2(.42,.73)*p.y)*.0317).xyz;
        vec2 face=vec2(dot(st,vec2(.014,.011))+p.y*.021,p.y*.0314-st.y*.0031);
        vec3 fracture=texture2D(mountainNoise,face+b.xy*.036).xyz;
        vec3 veins=texture2D(mountainNoise,face*.31+fracture.xy*.015).xyz;
        float strata=clamp(.65*veins.x+.24*fracture.y+.35*(.51-abs(veins.g-.51)),0.,1.);
        float grade=normalize(slope).y*.97+(a.y-.55)*.34+(b.y-.48)*.24+(veins.r-.5)*.24;
        float granite=1.-smoothstep(.413,.766,grade);
        vec3 cliff=mix(vec3(.043,.047,.05),vec3(.246,.237,.229),strata);
        cliff*=.43+.98*fracture.r;
        float cracks=abs(texture2D(mountainNoise,face*vec2(.613,.324)+fracture.r*.066).r-.531);
        cliff=mix(cliff,vec3(.051,.053,.054),(1.-smoothstep(.004,.091,cracks))*.652);
        float shelf=smoothstep(.355,.721,grade+(veins.g-.5)*.51+(fracture.r-.5)*.83);
        granite=clamp(granite*(1.-shelf*.683),0.,1.);
        vec3 powder=mix(vec3(.538,.621,.703),vec3(.875,.879,.892),a.x*.671+b.g*.33);
        vec3 floorTint=mix(powder,cliff,granite);
        vec2 edge=abs((st-vec2(55.,-225.))/vec2(105.,76.));
        float inlet=pow(pow(edge.x,3.5)+pow(edge.y,3.5),1./3.5);
        float ice=(1.-smoothstep(.86,1.036,inlet+a.y*.078))*(1.-smoothstep(.014,.226,p.y));
        vec3 frozen=mix(vec3(.134,.258,.321),vec3(.45,.589,.681),a.x*.57+.4*b.x);
        frozen=mix(frozen,powder,smoothstep(.647,.79,b.g*.4+a.r*.73));
        floorTint=mix(floorTint,frozen,ice);
        vec2 rinkUV=(st-vec2(-10.,-300.))/150.;
        if(min(rinkUV.x,rinkUV.y)>0.&&max(rinkUV.x,rinkUV.y)<1.&&p.y<.3) {
          vec4 markings=texture2D(skating,vec2(rinkUV.x,1.-rinkUV.y));
          floorTint=mix(floorTint,markings.rgb,markings.a*.934);
        }
        vec2 yard=(st-vec2(0.,61.))*vec2(1.,-1.)/208.+.5;
        float parking=(1.-smoothstep(.406,.483,max(abs(yard.x-.5),abs(yard.y-.5))))*smoothstep(52.46,53.991,p.y);
        vec3 asphalt=texture2D(winterApron,yard+(b.xz-.5)*.00049).rgb;
        float loose=smoothstep(.47,.807,a.y*.69+b.x*.45+snowstorm*.127);
        asphalt=mix(asphalt,powder,loose*.55);
        floorTint=mix(floorTint,asphalt,parking);
        float ski=(1.-smoothstep(4.91,6.43,abs(st.x+14.)))*smoothstep(-193.,-139.,st.y)*(1.-smoothstep(18.,52.,st.y));
        float track=abs(abs(st.x+14.+.139*sin(st.y*.163))-1.072);
        float groove=1.-smoothstep(.12,.31+fwidth(st.x),track);
        floorTint=mix(floorTint,mix(vec3(.567,.654,.71),vec3(.259,.369,.436),groove),ski*.806);
        float fleck=.77+diffuseColor.g*.421;
        diffuseColor.rgb=clamp(floorTint*fleck*(.896+b.g*.174),.002,1.);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(.861,.126,clamp(ice*.924+ski*.739+parking*smoothstep(.34,.712,b.r)*.65,.0,1.));`)}`
  }
  return mat
}

export function chart(city:Estate) {
  const n=1024,c=paintContext(n),data=c.createImageData(n,n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
    const x=(i/n-.5)*720,z=(j/n-.5)*720
    const h=height(x,z),dx=height(x-1,z)-height(x+1,z),dz=height(x,z-1)-height(x,z+1)
    const shade=.497+.56*clamp(.65+dx*.063+dz*.067)
    const ink=h>1&&h%12<.71?-.137:0
    const k=(j*n+i)*4
    const color=h<.31&&lake(x,z)<.97?[94,153,179]:[193+h*.108,205+h*.08,202+h*.1]
    for(let q=0;q<3;q++)data.data[k+q]=color[q]*(shade+ink)
    data.data[k+3]=255
  }
  c.putImageData(data,0,0)
  c.scale(n/720,n/720)
  c.translate(360,360)
  c.fillStyle='#868d8e'
  c.fillRect(-63,40,142,84)
  c.fillStyle='#b8bdb8'
  c.fillRect(-63,78,142,11.1)
  for(let i=0;i<17;i++)c.fillRect(-61+i*3.25,93,.83,7.4)
  for(let i=0;i<10;i++)c.fillRect(25+i*3.25,93,.83,7.4)
  for(const [x,z,start] of [[-14,51,-181],[0,59,-56],[25,32,-91]]) {
    c.strokeStyle=x===-14?'#41699a':'#5f6b70'
    c.lineWidth=x===-14?8.21:9.816
    c.beginPath()
    c.moveTo(x,z)
    c.lineTo(x,start)
    c.stroke()
    c.lineWidth=1.11
    c.strokeStyle='#e2e5e2'
    for(let i=z-13;i>start;i-=16) {
      c.beginPath()
      c.moveTo(x-3,i+2.6)
      c.lineTo(x,i)
      c.lineTo(x+3,i+2.6)
      c.stroke()
    }
  }
  for(const b of city.plans) {
    c.fillStyle=b.kind==='yard'?'#9e7a58':'#66534c'
    c.fillRect(b.x-b.w*.5,b.z-b.d*.5,b.w,b.d)
    c.strokeStyle='#403e37'
    c.lineWidth=.677
    c.strokeRect(b.x-b.w*.5,b.z-b.d*.5,b.w,b.d)
  }
  c.fillStyle='#d3e2e2'
  c.beginPath()
  c.roundRect(61,-227,58,30,4)
  c.fill()
  c.strokeStyle='#bc4835'
  c.lineWidth=1.1
  c.beginPath()
  c.moveTo(90,-227)
  c.lineTo(90,-197)
  c.stroke()
  c.beginPath()
  c.arc(90,-212,4.73,0,TAU)
  c.stroke()
  c.strokeStyle='#923721'
  c.lineWidth=1.337
  for(const s of [-1,1]) {
    c.beginPath()
    c.moveTo(lineX+4.46*s,lower)
    c.lineTo(lineX+4.46*s,upper)
    c.stroke()
  }
  c.fillStyle='#6b2e26'
  for(const z of [-96,-14])c.fillRect(lineX-6.167,z-1.833,12.334,3.666)
  return c.canvas
}
