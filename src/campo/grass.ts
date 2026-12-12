import {
  type CanvasTexture, DataTexture, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, Mesh, ShaderMaterial,
} from 'three'
import { random, TAU } from '../scenery/noise'
import { paintContext, textureOf } from '../station/finish'
import type { WorldHit } from '../world-contract'
import { half, height } from './plan'
import type { Climate } from './sky'

function blades() {
  const c=paintContext(256),rand=random(9332)
  for(let i=0;i<143;i++) {
    const x=128+(rand()-.5)*204*(rand()*.63+.36),y=66+rand()*163,shift=rand()*60-36
    const base=257+rand()*8
    c.fillStyle=['#7b8942','#7b8d36','#8e9749','#c9b261','#616c39','#819546','#a49951'][i%7]
    c.beginPath()
    c.moveTo(x-1.6,base)
    c.quadraticCurveTo(x-3,(base+y)*.46,x+shift,y)
    c.quadraticCurveTo(x+2,(base+y)*.498,x+2.1,base)
    c.fill()
    if(i%11===1){
      c.strokeStyle=i%3?'#c3ab58':'#d7cfa0'
      c.lineWidth=2.1
      c.beginPath()
      c.moveTo(x+shift,y)
      c.lineTo(x+shift*1.27,y-21)
      c.stroke()
    }
  }
  for(let i=0;i<5;i++) {
    const x=51+rand()*150,y=41+rand()*87
    c.strokeStyle='#7d763e'
    c.lineWidth=1.6
    c.beginPath()
    c.moveTo(x+41,260)
    c.quadraticCurveTo(x-5,192,x,y)
    c.stroke()
    for(let j=0;j<5;j++) {
      const t=j/5*TAU
      c.fillStyle=j%2?'#dddba9':'#e0c895'
      c.beginPath()
      c.arc(x+2.1*Math.cos(t),y+2*Math.sin(t),1.81,0,TAU)
      c.fill()
    }
  }
  return textureOf(c,false)
}

const size=half+1
// Draw the same meadow from any height. World-stable tufts wrap beyond
// the fade radius and only sample the track mask and soil in the vertex pass.
export class Meadow {
  readonly mesh:Mesh
  private readonly data=new Uint8Array(size*size*4)
  private readonly map=new DataTexture(this.data,size,size)
  private disturbed=new Set<number>()
  constructor(climate:Climate,land:CanvasTexture) {
    for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
      const k=4*(j*size+i),value=Math.round((16+height(i*2-half,j*2-half))*512)
      this.data[k]=value>>8
      this.data[k+1]=value&255
      this.data[k+2]=255
      this.data[k+3]=255
    }
    this.map.magFilter=this.map.minFilter=LinearFilter
    this.map.needsUpdate=true
    const geo=new InstancedBufferGeometry(),rand=random(5919)
    geo.setIndex([0,1,2,0,2,3])
    geo.setAttribute('position',new Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
    const count=16802,seed=new Float32Array(count*4)
    for(let i=0;i<count*4;i++)seed[i]=rand()
    geo.instanceCount=count
    geo.setAttribute('seed',new InstancedBufferAttribute(seed,4))
    const material=new ShaderMaterial({
      uniforms:{...climate,land:{value:land},soil:{value:this.map},stems:{value:blades()}},
      side:DoubleSide,
      vertexShader:`
        attribute vec4 seed;
        uniform sampler2D soil,land;
        uniform float time,rain,night;
        uniform vec4 wake;
        varying vec2 tc;
        varying float light;
        void main(){
          tc=vec2(position.x+.5,position.y);
          float period=seed.w>.264?38.:91.;
          vec2 offset=mod(seed.xy*period-cameraPosition.xz+period*.5,period)-period*.5;
          vec2 centre=offset+cameraPosition.xz;
          vec2 st=centre/720.+.5;
          vec4 base=texture2D(soil,(st*360.+.5)/361.);
          vec3 tone=texture2D(land,vec2(st.x,1.-st.y)).rgb;
          float d=length(offset);
          float plant=smoothstep(.001,.036,tone.g-tone.r)*smoothstep(.028,.074,tone.g-tone.b);
          float nearFade=1.-smoothstep(7.,18.,d);
          float sparseFade=1.-smoothstep(14.,42.,d);
          float fade=(seed.w>.264?nearFade:sparseFade)*plant*base.b;
          if(fade<.018 || dot(abs(st-.5),vec2(1.))>1.){
            gl_Position=vec4(3.,3.,3.,1.);
            return;
          }
          vec2 axis=normalize(vec2(-offset.y,offset.x)+vec2(.0001));
          float turn=seed.z*1.52-.76;
          vec2 dir=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*axis;
          vec2 p=centre+position.x*dir*(.713+seed.w*.686);
          float blade=tc.y*fade*(.162+seed.z*.223);
          float breeze=sin(dot(centre,vec2(.51,.28))+time*2.7+seed.w*.813)*(.157+rain*.44);
          vec2 gap=centre-wake.xy;
          float force=exp(-length(gap)*.248-abs(time-wake.z)*1.8)*wake.w;
          p+=vec2(breeze,.016)*blade+gap*force*blade*.624;
          float h=dot(base.rg,vec2(127.5,.498046875))-16.;
          float y=h-.051+blade*(1.-min(.956,force));
          light=(.784+tc.y*.429)*(.93+seed.w*.394)*(1.-night*.83)*(1.-rain*.33);
          gl_Position=projectionMatrix*viewMatrix*vec4(p.x,y,p.y,1.);
        }
      `,
      fragmentShader:`
        uniform sampler2D stems;
        varying vec2 tc;
        varying float light;
        void main(){
          vec4 leaf=texture2D(stems,tc);
          if(leaf.a<.261)discard;
          gl_FragColor=vec4((leaf.rgb*vec3(1.,1.16,1.08)+vec3(.014,.019,.016))*light,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    this.mesh=new Mesh(geo,material)
    this.mesh.frustumCulled=false
    this.mesh.name='Erba medica'
  }
  scar(x:number,y:number,z:number,r:number) {
    if(Math.abs(y-height(x,z))>r)return
    const a=(x+half)/2,b=(z+half)/2,l=r*.5+.56
    for(let j=Math.max(0,Math.floor(b-l));j<=Math.min(size-1,b+l);j++)for(let i=Math.max(0,Math.floor(a-l));i<=Math.min(size-1,a+l);i++) {
      if((i-a)**2+(j-b)**2>l*l)continue
      const k=4*(j*size+i)+2
      this.data[k]=0
      this.disturbed.add(k)
    }
    this.map.needsUpdate=true
  }
  restore(hits:WorldHit[]) {
    for(const k of this.disturbed)this.data[k]=255
    this.disturbed.clear()
    this.map.needsUpdate=true
    for(const h of hits)this.scar(...h.p,h.radius)
  }
}
