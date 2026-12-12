import { BufferAttribute, BufferGeometry, Mesh, type Material } from 'three'
import type { Surface } from '../world-contract'
import type { DamageField } from './damage'
import { fallingRocks, type Boulder } from './fracture'
import { groundAt, type Terrain } from './elevation'
import { noise, random, TAU } from './noise'

export function outcrops(land:Terrain, material:Material, surface:Surface, damage:DamageField) {
  const {positions:p,normals:n,island:isle,biome}=land
  const next=random(244775+isle.z*17+isle.x*940)
  const rocks:Boulder[]=[]
  const verts:number[]=[], indices:number[]=[], colors:number[]=[]
  const floor=(x:number,z:number)=>groundAt(land,x,z)
  function rock(x:number,y:number,z:number,r:number,h:number,light:number,small:boolean) {
    const startIndex=indices.length,offset=verts.length
    const slices=small?5:7
    const levels=small?[-.82,.22,.79]:[-1.28,-.43,.345,.76,1.]
    const radius=small?[.92,1.,.61]:[1.14,1.05,.925,.84,.51]
    const first=verts.length/3, phi=next()*TAU
    const dx=(next()-.5)*r*.77, dz=(next()-.5)*r*.77
    const width=.64+next()*.54, red=next()*.48+.061
    const radii=Array.from({length:slices},()=>.73+next()*.46)
    const blend=small?0:.26+next()*.37
    for(let i=0;i<levels.length;i++) {
      const t=levels[i]
      for(let j=0;j<slices;j++) {
        const a=phi+(j+next()*.2)*TAU/slices
        const reach=r*radius[i]*radii[j]*(.91+next()*.2)
        const xx=x+Math.cos(a)*reach+dx*t
        const yy=y+h*(t+(next()-.5)*.198+.09*Math.sin(a+phi))
        const zz=z+Math.sin(a)*reach*width+dz*t
        // Continue every foot of a crag into the slope below it.
        verts.push(xx,i===0?Math.min(yy,floor(xx,zz)-.55):yy,zz)
        colors.push(light*(.76+.195*t+next()*.125),-blend-.001,red)
        if(i===levels.length-1)continue
        const k=first+i*slices+j, l=first+i*slices+(j+1)%slices
        if(i===2&&!small) {
          const seam=first+5*slices+2
          const a=seam+j,b=seam+(j+1)%slices
          indices.push(a,k+slices,b,b,k+slices,l+slices)
        } else indices.push(k,k+slices,l,l,k+slices,l+slices)
      }
    }
    const top=verts.length/3
    verts.push(x+dx,y+h*(small?.94:1.04),z+dz,x-dx,Math.min(floor(x-dx,z-dz)-.71,y-h*(small?.95:1.37)),z-dz)
    colors.push(light,-blend-.001,red,light*.4,-.01,red)
    for(let i=0;i<slices;i++){
      const a=first+i,b=first+(i+1)%slices,k=slices*(levels.length-1)
      indices.push(top,b+k,a+k,top+1,a,b)
    }
    if(!small) {
      // Two closed volumes share the fracture plane until the exposed crown gives way.
      const seam=top+2
      for(let j=0;j<slices;j++) {
        const k=(first+2*slices+j)*3
        verts.push(verts[k],verts[k+1]-.016,verts[k+2])
        colors.push(colors[k],colors[k+1],colors[k+2])
        const a=first+2*slices+j,b=first+2*slices+(j+1)%slices
        indices.push(seam+slices,b,a,seam+slices+1,seam+j,seam+(j+1)%slices)
      }
      verts.push(x+.345*dx,y+h*.345,z+.345*dz,x+.345*dx,y+h*.345-.016,z+.345*dz)
      colors.push(light*.85,-.002,red,light*.55,-.002,red)
    }
    rocks.push({x,y,z,r,h,small,offset,end:verts.length,startIndex,endIndex:indices.length,slices})
  }
  for(let i=0;i<p.length;i+=3) {
    const x=p[i],y=p[i+1],z=p[i+2]
    if(y< -8.5 || n[i+1]>.824 || n[i+1]<.04)continue
    if(isle.pad && Math.hypot(x-isle.pad[0],z-isle.pad[2])<isle.pad[3]+7.6)continue
    const rocky=noise(x*.067,z*.067)*.53+noise(x*.11,z*.11)*.34
    const chance=(isle.stack?.009:.035)*Math.min(1.38,isle.pitch*isle.pitch*.247)*(1+rocky)
    if(next()>chance)continue
    const r=(2.65+next()*4.52)*(isle.stack?.41:1)
    const h=r*(1.12+next()*.84)
    rock(x-n[i]*r*.185,y-h*.39,z-n[i+2]*r*.185,r,h,biome[i],false)
  }
  for(let i=0;i<p.length;i+=3) {
    const x=p[i],y=p[i+1],z=p[i+2]
    if(y< -6.5||y>3.5||n[i+1]<.24)continue
    if(isle.pad && Math.hypot(x-isle.pad[0],z-isle.pad[2])<isle.pad[3]+2.4)continue
    const rough=noise(x*.103,z*.103)
    if(next()>(isle.stack?.018:.072)*Math.max(0,.71+rough*1.41))continue
    const r=.31+Math.pow(next(),2.13)*2.09
    rock(x,y-.22*r,z,r,r*(.58+next()*.63),biome[i],true)
  }
  if(!indices.length)return
  const geo=new BufferGeometry()
  const positions=Float32Array.from(verts),triangles=Uint32Array.from(indices)
  geo.setAttribute('position',new BufferAttribute(positions,3))
  geo.setAttribute('biome',new BufferAttribute(Float32Array.from(colors),3))
  geo.setIndex(new BufferAttribute(triangles,1))
  geo.computeVertexNormals()
  const mesh=new Mesh(geo,material)
  mesh.name='Weathered bluffs'
  mesh.receiveShadow=true
  land.root.add(mesh)
  fallingRocks(land,damage,geo,rocks,surface)
  damage.chart.add(positions,triangles,true)
  return mesh
}
