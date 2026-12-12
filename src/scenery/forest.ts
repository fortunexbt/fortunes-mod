import {
  BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace,
  TextureLoader, type Material, type Texture,
} from 'three'
import type { Surface } from '../world-contract'
import type { DamageField } from './damage'
import { fallingTrees, type Pine } from './timber'
import type { Terrain } from './elevation'
import { noise, random, smooth, TAU } from './noise'
import pineURL from './pines.webp?inline'

export function pineMaterial(time:{value:number}) {
  const map=new TextureLoader().load(pineURL)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  const leaves=new MeshStandardMaterial({map,alphaTest:.31,side:DoubleSide,vertexColors:true,roughness:.96})
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wind=windTime*1.36 + position.z*.129 + position.x*.172;
      transformed.x += (sin(wind)*.144+sin(wind*2.174)*.064)*uv.y*uv.y;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(mat3(viewMatrix)*vec3(.11,.983,.067));
    `)
  }
  return leaves
}

export function barkMaterial(detail:Texture) {
  const bark=new MeshStandardMaterial({color:0x68472e,roughness:.964})
  bark.onBeforeCompile=shader=>{
    shader.uniforms.detail={value:detail}
    shader.vertexShader='varying vec3 barkPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n barkPos=position;')
    shader.fragmentShader='varying vec3 barkPos; uniform sampler2D detail;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        vec2 st=vec2(barkPos.x+barkPos.z,barkPos.y);
        vec4 ridges=texture2D(detail,st*vec2(2.16,.22));
        vec4 fibre=texture2D(detail,st*vec2(5.41,.63)+ridges.gb*.046);
        diffuseColor.rgb*=.46+ridges.b*.62+fibre.b*.46+ridges.a*.18;
      `)
  }
  return bark
}

class Foliage {
  points:number[]=[]
  colors:number[]=[]
  uvs:number[]=[]
  indices:number[]=[]
  add(x:number,y:number,z:number,width:number,h:number,angle:number,tint:number,species:number,tilt:number) {
    const dx=Math.cos(angle)*width*.5, dz=Math.sin(angle)*width*.5
    const base=this.points.length/3, u=species*.25
    this.points.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx-dz*tilt,y+h,z+dz+dx*tilt,x-dx-dz*tilt,y+h,z-dz+dx*tilt)
    this.uvs.push(u+.002,0,u+.248,0,u+.248,1,u+.002,1)
    for(const light of [.58,.58,1.4,1.4]) this.colors.push(tint*light,tint*light,tint*light)
    this.indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  mesh(material:Material) {
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.points,3))
    geo.setAttribute('uv',new Float32BufferAttribute(this.uvs,2))
    geo.setAttribute('color',new Float32BufferAttribute(this.colors,3))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    const mesh=new Mesh(geo,material)
    mesh.name='Windward pines'
    return mesh
  }
}

export function forest(land:Terrain, surface:Surface, material:Material, damage:DamageField, bark:Material) {
  const { island:isle,root, positions,biome,normals,sizeX,sizeZ }=land
  const rng=random((isle.x*317+isle.z)*197)
  const pines:Pine[]=[]
  const trees=new Foliage()
  const trunks:number[]=[],triangles:number[]=[]
  for(let j=2;j<sizeZ-2;j++) for(let i=2;i<sizeX-2;i++){
    const p=(j*sizeX+i)*3
    const x=positions[p],y=positions[p+1],z=positions[p+2]
    if(y<1.38 || normals[p+1]<.53 || biome[p+1]<.56)continue
    if(isle.pad && Math.hypot(x-isle.pad[0],z-isle.pad[2])<isle.pad[3]+3.6)continue
    const patch=noise(x*.072,z*.072)*.35+noise(x*.022,z*.022)*.44
    const density=smooth(.565,.89,normals[p+1])*(.374+patch*.56)*Math.min(1.7,isle.pitch*isle.pitch*.255)
    if(rng()>density)continue
    const h=(4.8+rng()*6.68+rng()*3.04)*(1+patch*.45)*(normals[p+1]>.78?1:.73)
    const w=h*(.415+rng()*.261),species=Math.floor(rng()*4)
    const rotation=rng()*TAU
    const shade=(.73+rng()*.63)*biome[p]
    pines.push({x,y,z,h,grid:p,vertex:trees.points.length,trunk:h>5.5?trunks.length:-1})
    const bottom=y-.36
    trees.add(x,bottom,z,w,h,rotation,shade,species,.053)
    trees.add(x,bottom,z,w,h*.982,rotation+1.571,shade,species,-.06)
    const radius=h*.0184
    if (h>5.5) {
      const t=trunks.length/3
      for(let k=0;k<4;k++){
        const a=k*TAU*.25,dx=Math.cos(a)*radius,dz=Math.sin(a)*radius
        trunks.push(x+dx,y-.53,z+dz,x+dx*.53,y+h*.63,z+dz*.53)
        const cur=t+k*2,next=t+((k+1)%4)*2
        triangles.push(cur,cur+1,next,cur+1,next+1,next)
      }
    }
    const shadeLength=h/isle.pitch
    for(let dz=-1;dz<=Math.ceil(shadeLength*.69);dz++)for(let dx=-Math.ceil(shadeLength*.88);dx<=1;dx++){
      if (i+dx<0 || j+dz>=sizeZ)continue
      const k=((j+dz)*sizeX+i+dx)*3
      const a=dx*-.795+dz*.607, b=dx*.607+dz*.795
      const d=Math.hypot((a-shadeLength*.31)/(.73*shadeLength),b/(.22*shadeLength+.46))
      const weight=smooth(1.06,.08,d)*smooth(.56,-.1,(positions[k+1]-y)/h)
      biome[k]=Math.max(.35,biome[k]*(1-weight*.39))
    }
  }
  if(!trees.points.length)return
  const mesh=trees.mesh(material)
  root.add(mesh)
  const vertices=Float32Array.from(trunks),indices=Uint32Array.from(triangles)
  const barkGeo=new BufferGeometry()
  barkGeo.setAttribute('position',new BufferAttribute(vertices,3))
  barkGeo.setIndex(new BufferAttribute(indices,1))
  barkGeo.computeVertexNormals()
  const stems=new Mesh(barkGeo,bark)
  stems.name='Pine trunks'
  root.add(stems)
  fallingTrees(land,damage,mesh,pines,vertices,surface,stems)
  return stems
}
