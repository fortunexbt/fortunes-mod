import { type BufferAttribute, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector4 } from 'three'
import type { Block, Estate } from '../district/estate'
import type { Range } from '../station/destruction'
import { paintContext, randomSequence, textureOf } from '../station/finish'
import { Pavement } from '../station/pavement'
import { level } from './plan'
import { disc, wordmark } from './signs'

type Circuit=Range['part']
type Lamp={x:number,z:number,rx:number,rz:number,floor:number,rgb:number,circuit:Circuit,on?:boolean}
const size=448,extent=240
export const sign={y:11.44,z:6.5,w:14.5,h:4.04}

function marble() {
  const c=paintContext(512),rand=randomSequence(9368)
  c.fillStyle='#93837a'
  c.fillRect(0,0,512,512)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++) {
    const x=i*128,y=j*128
    c.fillStyle=['#e9dfd3','#e9d8c6','#eedbca','#eddfcf','#ebe1d6'][(i*3+j)%5]
    c.fillRect(x+1.5,y+1.5,126,126)
    c.fillStyle='#ffffff81'
    c.fillRect(x+2,y+2,125,1.3)
    c.fillRect(x+2,y+2,1.3,124)
  }
  for(let i=0;i<14000;i++) {
    c.fillStyle=['#3c313b3d','#8168556c','#fffefaab','#ad725878','#96a39d76'][i%5]
    c.fillRect(rand()*512,rand()*512,.52+rand()**3*3,.51+rand()**3*2.7)
  }
  for(const x of [128,384])for(const y of [128,384]) {
    c.save()
    c.translate(x,y)
    c.rotate(Math.PI*.25)
    c.fillStyle='#675352'
    c.fillRect(-13,-13,26,26)
    c.fillStyle='#418587'
    c.fillRect(-11,-11,22,22)
    disc(c,0,0,4,'#e1ba7e')
    c.restore()
  }
  const map=textureOf(c)
  map.repeat.set(26,26)
  return new MeshStandardMaterial({map,roughness:.31,metalness:.116,vertexColors:true,bumpMap:map,bumpScale:.0018})
}

// One texture, two floors. The shade beneath each projecting sign follows
// its section through demolition, reset and time travel.
export class Lighting {
  private bulbs=new Set<BufferAttribute>()
  private lamps:Lamp[]=[]
  private pixels=new Uint8Array(size*size*8)
  private atlas=new DataTexture(this.pixels,size,size*2)
  private gain={value:1}
  private live={value:1}
  private plate?:ReturnType<typeof wordmark>
  private letters?:Circuit
  private stone=marble()

  add(g:Block,x:number,y:number,z:number,rx:number,rz:number,rgb=0xffc288) {
    this.lamps.push({x,z,rx,rz,rgb,floor:y>=level?1:0,circuit:g.damage.current})
  }
  logo(g:Block) {
    this.letters=g.damage.current
    this.plate=wordmark(g)
    return this.plate
  }
  pavement(g:Block) {
    const road=new Pavement(g.surface,this.stone)
    road.floor.name='Portico · graniglia'
    g.damage.road=road
    g.root.add(road.floor)
  }
  update(night:number) {
    this.gain.value=.56+.72*night
    this.live.value=this.letters?.failed?0:1
    if(!this.lamps.some(l=>l.on===undefined||l.on===l.circuit.failed))return
    const px=this.pixels,k=size/extent
    px.fill(0)
    for(const light of this.lamps) {
      light.on=!light.circuit.failed
      if(!light.on) {
        light.circuit.extinguish(this.bulbs,.004)
        continue
      }
      const {x,z,rx,rz,rgb,floor}=light
      const u=size/2+x*k,v=size/2+z*k
      const u0=Math.max(1,Math.floor(u-rx*k)),v0=Math.max(1,Math.floor(v-rz*k))
      const u1=Math.min(size-1,u+rx*k),v1=Math.min(size-1,v+rz*k)
      for(let j=v0;j<v1;j++)for(let i=u0;i<u1;i++) {
        const d=((i+.5-u)/(rx*k))**2+((j+.5-v)/(rz*k))**2
        if(d>1)continue
        const a=(1-d)**2,at=((j+floor*size)*size+i)*4
        for(let l=0;l<3;l++)px[at+l]=Math.min(255,px[at+l]+(rgb>>(16-8*l)&255)*a)
      }
    }
    this.atlas.needsUpdate=true
  }
  install(town:Estate) {
    if(!this.plate)throw new Error('Missing Aurora sign')
    const {sheet,uv}=this.plate
    const logoMap=town.press.materials[sheet].map
    const bounds=new Vector4(uv[0],uv[1],uv[2]-uv[0],uv[5]-uv[1])
    this.atlas.magFilter=this.atlas.minFilter=LinearFilter
    const seen=new Set<MeshStandardMaterial>()
    town.materials.lantern.opacity=.207
    town.materials.lantern.forceSinglePass=true
    town.root.traverse(node=>{
      if(!(node instanceof Mesh))return
      const m=node.material
      if(m===town.materials.lantern)node.castShadow=false
      if(m instanceof MeshBasicMaterial&&node.geometry.attributes.color)this.bulbs.add(node.geometry.attributes.color)
      if(!(m instanceof MeshStandardMaterial)||seen.has(m))return
      seen.add(m)
      const floor=m===this.stone,poster=town.press.materials.includes(m)
      const key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>`${key}-aurora-${floor?'floor':poster?'billboard':'shop'}`
      m.onBeforeCompile=shader=>{
        shader.uniforms.neon={value:this.atlas}
        shader.uniforms.brightness=this.gain
        shader.uniforms.logoMap={value:logoMap}
        shader.uniforms.logoCrop={value:bounds}
        shader.uniforms.live=this.live
        shader.vertexShader=`varying vec3 mall;\n${shader.vertexShader.replace(
          '#include <project_vertex>',`#include <project_vertex>
            #ifdef USE_INSTANCING
              mall=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
            #else
              mall=(modelMatrix*vec4(transformed,1.)).xyz;
            #endif
          `)}`
        shader.fragmentShader=`varying vec3 mall;
          uniform sampler2D neon,logoMap;
          uniform vec4 logoCrop;
          uniform float brightness,live;
          ${shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            vec2 pool=mall.xz/${extent}.+.5;
            float upper=step(${level-.35},mall.y);
            vec3 tint=texture2D(neon,vec2(pool.x,(pool.y+upper)*.5)).rgb;
            float high=mall.y-upper*${level};
            float local=1.-smoothstep(3.2,6.1,high);
            totalEmissiveRadiance+=diffuseColor.rgb*tint*brightness*local*.825;
            ${poster?`
              float fascia=smoothstep(50.,51.5,abs(mall.z))*smoothstep(5.15,5.75,mall.y);
              float ribbon=max(fascia,smoothstep(2.42,3.54,high))*(1.-step(40.,abs(mall.x)))*(1.-step(57.,abs(mall.z)));
              totalEmissiveRadiance+=diffuseColor.rgb*(.18+ribbon*(.62+brightness*.72));
            `:''}
            ${floor?reflection:''}`)}`
      }
    })
  }
}

// Intersect the reflected eye ray with the actual sign and the gallery's
// two light strips. A second camera would redraw every shop in split screen.
const reflection=`
  vec2 floorPos=abs(mall.xz);
  float inset=abs(floorPos.x-6.15);
  float edge=smoothstep(.02,.07,abs(inset-.31));
  float path=1.-smoothstep(.20,.24,inset);
  vec3 trimColor=mix(vec3(.09,.39,.39),vec3(.99,.52,.161),1.-edge);
  float ring=abs(length(mall.xz-vec2(0.,1.5))-5.91);
  diffuseColor.rgb*=mix(vec3(1.),trimColor,max(max(1.-edge,path),1.-smoothstep(.22,.27,ring)));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.326,.41,.437),smoothstep(35.9,36.,floorPos.x));
  vec3 ray=mall-cameraPosition;
  ray.y=-ray.y;
  vec3 lit=vec3(0.);
  if(ray.y>0. && floorPos.x<22. && floorPos.y<51.8) {
    vec3 bounced=mall+ray*(${sign.z}-mall.z)/(abs(ray.z)<.001?.001:ray.z);
    vec2 uvSign=(bounced.xy-vec2(0.,${sign.y}))/vec2(${sign.w},${sign.h})+.5;
    if(bounced.y>0. && abs(uvSign.x-.5)<.5 && abs(uvSign.y-.5)<.5) {
      vec4 em=texture2D(logoMap,logoCrop.xy+uvSign*logoCrop.zw,2.1);
      lit+=em.rgb*em.a*live*.62;
    }
    float across=(sign(ray.x)*14.-mall.x)/(abs(ray.x)<.001?.001:ray.x);
    vec3 rail=mall+ray*across;
    float strip=exp(-abs(rail.y-5.22)*2.1)*(1.-smoothstep(32.,43.,abs(rail.z)));
    lit+=vec3(.21,.76,.82)*strip*.47;
    float frost=1.-min(1.,ray.y/max(.1,length(ray)));
    totalEmissiveRadiance+=lit*(.3+.67*frost)*brightness+pow(tint,vec3(2.))*brightness*.104;
  }
`
