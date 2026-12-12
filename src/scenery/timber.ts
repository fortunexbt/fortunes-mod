import {
  Color, CylinderGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion,
  Vector3, type Mesh,
} from 'three'
import type { Surface } from '../world-contract'
import type { DamageField } from './damage'
import { groundAt, type Terrain } from './elevation'
import { movingParts } from './movingParts'
import { clamp, smooth } from './noise'

export interface Pine {
  x:number
  y:number
  z:number
  h:number
  grid:number
  vertex:number
  trunk:number
}
interface Fall {
  leaves:Float32Array
  bark:Float32Array
  force:number
  dx:number
  dz:number
  ground:number
  angle:number
  target:number
  start:number
  elapsed:number
  duration:number
  swing:number
}

function timber(count:number) {
  const geo=new CylinderGeometry(.66,1,1,7)
  const attr=geo.getAttribute('normal'),color=new Color(),colors:number[]=[]
  for(let i=0;i<attr.count;i++) {
    color.setHex(Math.abs(attr.getY(i))>.8?0xdbac6b:i%2?0x61442d:0x443427)
    colors.push(color.r,color.g,color.b)
  }
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  const mesh=new InstancedMesh(geo,new MeshStandardMaterial({vertexColors:true,roughness:.93}),count*2)
  mesh.count=0
  mesh.name='Broken timber'
  return mesh
}

export function fallingTrees(land:Terrain,damage:DamageField,canopy:Mesh,trees:Pine[],trunks:Float32Array,surface:Surface,stems:Mesh) {
  // Each trunk occupies 24 position components and 24 index entries.
  const parts=movingParts(stems.geometry,surface,.72,trees.filter(t=>t.trunk>=0).map(({trunk})=>({offset:trunk,startIndex:trunk})))
  const changes=new Map<Pine,Fall>()
  const vertices=canopy.geometry.getAttribute('position')
  const points=vertices.array as Float32Array
  const is=land.island
  let logs:ReturnType<typeof timber>|undefined
  let cooldown=0
  const up=new Vector3(0,1,0),dir=new Vector3(),center=new Vector3(),size=new Vector3()
  const transform=new Matrix4(),rotation=new Quaternion()
  damage.register(is.x,is.z,is.rx*1.22+14,is.rz*1.22+14,{
    impact({p:[px,py,pz],energy,radius}) {
      let affected=false
      for(const tree of trees) {
        const {x,y,z,h,grid,vertex,trunk}=tree
        let state=changes.get(tree)
        const dropped=!!state && state.target>.6
        const reach=Math.max(1.2,1.54*radius)+.063*h
        const base=land.positions[grid+1]
        if(Math.abs(x-px)>reach+(dropped?h:0) || Math.abs(z-pz)>reach+(dropped?h:0))continue
        const tilt=state?.target??0
        dir.set((state?.dx??1)*Math.sin(tilt),Math.cos(tilt),(state?.dz??0)*Math.sin(tilt))
        const near=Math.max(0,Math.min(h*.89,(px-x)*dir.x+(py-base)*dir.y+(pz-z)*dir.z))
        const dx=x+near*dir.x-px,dy=base+near*dir.y-py,dz=z+near*dir.z-pz
        const push=energy*(1-smooth(.09,1,Math.hypot(dx,dy*.79,dz)/reach))
        const moved=Math.abs((state?.ground??y)-base)
        if(push<.028&&moved<.022)continue
        if(!state) {
          state={
            leaves:points.slice(vertex,vertex+24),bark:trunk<0?new Float32Array():trunks.slice(trunk,trunk+24),
            force:0,dx:1,dz:0,ground:y,angle:0,target:0,start:0,elapsed:0,duration:1,swing:0,
          }
          changes.set(tree,state)
        }
        const speed=Math.hypot(dx,dz)
        const dx0=speed>.04?dx/speed:Math.cos(x*3.71+z)
        const dz0=speed>.04?dz/speed:Math.sin(x*3.71+z)
        if(!dropped) { state.dx=dx0; state.dz=dz0 }
        state.force+=push+moved*.48
        state.start=state.angle
        state.elapsed=0
        state.ground=base
        state.swing=Math.min(.38,push*.64)
        state.duration=1.19
        if(state.force>.38+h*.021) {
          let angle=2.21
          for(const span of [.35,.58,.77]) {
            const ground=groundAt(land,x+state.dx*h*span,z+state.dz*h*span)
            angle=Math.min(angle,Math.atan2(h*span,ground-base+h*.026))
          }
          state.target=Math.max(.71,angle)
          state.duration=dropped?.47:clamp(.95-push*.19)+h*.044
        } else state.target=state.force*.072
        affected=true
      }
      return affected
    },
    sync(dt,settle) {
      let count=0,moving=false
      for(const [tree,state] of changes) {
        const {x,y,z,h,vertex,trunk}=tree
        const {dx,dz,ground,target}=state
        if(settle||state.elapsed<state.duration)parts.move(trunk)
        state.elapsed+=dt
        const t=settle?1:clamp(state.elapsed/state.duration)
        moving ||= t<1
        const fallen=target>.6
        const travel=fallen?t*t*(1.71-.71*t):smooth(0,.61,t)
        const wobble=fallen?.056*Math.sin(24*t)*smooth(.71,.91,t):state.swing*Math.sin(10.3*t)*Math.exp(-3.1*t)
        const angle=state.start+(target-state.start)*travel+wobble*(1-t)
        state.angle=angle
        const s=Math.sin(angle),c=Math.cos(angle)
        const foot=ground+(fallen?.31*travel:0)
        for(let i=0;i<24;i+=3) {
          for(let body=0;body<2;body++) {
            if(body&&trunk<0)continue
            const source=body?state.bark:state.leaves
            const dest=body?trunks:points
            const offset=(body?trunk:vertex)+i
            const vx=source[i]-x,vy=source[i+1]-y,vz=source[i+2]-z
            const horizontal=vx*dx+vz*dz
            const d=horizontal*(c-1)+vy*s
            dest[offset]=source[i]+d*dx
            dest[offset+1]=foot+vy*c-horizontal*s
            dest[offset+2]=source[i+2]+d*dz
          }
        }
        if(!fallen)continue
        if(!logs) {
          logs=timber(trees.length)
          land.root.add(logs)
        }
        const r=h*.0184
        dir.set(dx*s,c,dz*s)
        center.set(x,foot,z).addScaledVector(dir,h*.38)
        size.set(r,h*.76,r)
        rotation.setFromUnitVectors(up,dir)
        logs.setMatrixAt(count++,transform.compose(center,rotation,size))
        center.set(x,ground+.17,z)
        size.set(r*1.31,.53,r*1.31)
        logs.setMatrixAt(count++,transform.compose(center,rotation.identity(),size))
      }
      vertices.needsUpdate=true
      canopy.geometry.computeBoundingSphere()
      if(logs) {
        logs.count=count
        logs.instanceMatrix.needsUpdate=true
        logs.computeBoundingSphere()
      }
      cooldown-=dt
      const refresh=settle||!moving||cooldown<=0
      parts.sync(refresh)
      if(refresh)cooldown=.135
      return moving
    },
    restore() {
      for(const [tree,state] of changes) {
        parts.move(tree.trunk)
        points.set(state.leaves,tree.vertex)
        if(tree.trunk>=0)trunks.set(state.bark,tree.trunk)
      }
      changes.clear()
      cooldown=0
    },
  })
}
