import { Mesh, MeshBasicMaterial, MeshStandardMaterial, type BufferAttribute, type Group } from 'three'
import type { Range } from '../station/destruction'
import { paintContext, textureOf } from '../station/finish'

type Emitter={
  x:number; z:number; rx:number; rz:number; color:string
  support:Range['part']; lit?:boolean
}

// The streets and the underground garage have many fixed lights. Project
// their overlapping pools onto world geometry, including the excavated road.
// A damaged lighting circuit costs a single redraw of the small texture.
export class NightLights {
  private canvas=paintContext(512)
  private map=textureOf(this.canvas,false)
  private intensity={value:0}
  private lamps:Emitter[]=[]
  private bulbs=new Set<BufferAttribute>()
  reset() {for(const light of this.lamps)light.lit=undefined}
  add(support:Emitter['support'],x:number,z:number,rx:number,rz:number,sodium:boolean) {
    this.lamps.push({support,x,z,rx,rz,color:sodium?'#ffbf74':'#a0c4ba'})
  }
  tick(night:number) {
    this.intensity.value=night*night*1.67
    if(!this.lamps.some(light=>light.lit===undefined||light.lit===light.support.failed))return
    const off=new Set<Emitter['support']>()
    for(const light of this.lamps) {
      if(light.support.failed&&light.lit!==false)off.add(light.support)
      light.lit=!light.support.failed
    }
    for(const lamp of off)lamp.extinguish(this.bulbs,.009)
    const c=this.canvas
    c.save()
    c.fillStyle='#000'
    c.fillRect(0,0,512,512)
    c.translate(256,256)
    c.scale(1.6,1.6)
    c.globalCompositeOperation='lighter'
    for(const light of this.lamps) {
      if(!light.lit)continue
      c.save()
      c.translate(light.x,light.z)
      c.scale(light.rx,light.rz)
      const glow=c.createRadialGradient(0,0,.03,0,0,1)
      glow.addColorStop(0,light.color)
      glow.addColorStop(.33,`${light.color}df`)
      glow.addColorStop(.72,`${light.color}64`)
      glow.addColorStop(1,`${light.color}00`)
      c.fillStyle=glow
      c.fillRect(-1,-1,2,2)
      c.restore()
    }
    c.restore()
    this.map.needsUpdate=true
  }
  install(root:Group) {
    const seen=new Set<MeshStandardMaterial>()
    root.traverse(node=>{
      if(!(node instanceof Mesh))return
      const m=node.material
      if(m instanceof MeshBasicMaterial)this.bulbs.add(node.geometry.attributes.color)
      if(!(m instanceof MeshStandardMaterial)||seen.has(m))return
      seen.add(m)
      const key=m.customProgramCacheKey(),compile=m.onBeforeCompile.bind(m)
      m.customProgramCacheKey=()=>`${key}-district-night`
      m.onBeforeCompile=(shader,renderer)=>{
        compile(shader,renderer)
        shader.uniforms.streetLights={value:this.map}
        shader.uniforms.afterDark=this.intensity
        shader.vertexShader=`varying vec3 lightCoords;\n${shader.vertexShader.replace(
          '#include <project_vertex>',`#include <project_vertex>
          lightCoords=(modelMatrix*vec4(transformed,1.)).xyz;`,
        )}`
        shader.fragmentShader=`varying vec3 lightCoords;uniform sampler2D streetLights;uniform float afterDark;\n${shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          if(afterDark>.001 && lightCoords.y<8.) {
            vec2 at=lightCoords.xz;
            vec3 groundLight=texture2D(streetLights,at*vec2(1.,-1.)/320.+.5).rgb;
            float falloff=1.-smoothstep(.2,8.,lightCoords.y);
            if(abs(at.x)<24.&&at.y>70.&&at.y<122.)falloff=1.-smoothstep(-2.2,1.3,lightCoords.y);
            totalEmissiveRadiance+=afterDark*groundLight*diffuseColor.rgb*falloff;
          }`,
        )}`
      }
    })
  }
}
