import { Triangle, Vector3, type BufferGeometry } from 'three'
import type { Surface } from '../world-contract'
import type { DamageField } from './damage'
import { groundAt, type Terrain } from './elevation'
import { movingParts } from './movingParts'
import { clamp, smooth } from './noise'

export interface Boulder {
  x:number
  y:number
  z:number
  r:number
  h:number
  small:boolean
  offset:number
  end:number
  startIndex:number
  endIndex:number
  slices:number
}

interface Motion {
  original:Float32Array
  originalColor:Float32Array
  start:Float32Array
  end:Float32Array
  x:number
  y:number
  z:number
  detached:boolean
  force:number
  time:number
  duration:number
  hop:number
}

function crown(local:number,slices:number) {
  return (local>=3*slices && local<=5*slices) ||
    (local>=5*slices+2 && local<6*slices+2) || local===6*slices+3
}

export function fallingRocks(land:Terrain,damage:DamageField,geo:BufferGeometry,rocks:Boulder[],surface:Surface) {
  const pos=geo.getAttribute('position').array as Float32Array
  const color=geo.getAttribute('biome').array as Float32Array
  if(!geo.index)throw new Error('Rock fractures require indexed geometry')
  const tri=geo.index.array as Uint32Array
  const parts=movingParts(geo,surface,.86,rocks)
  const changed=new Map<Boulder,Motion>()
  const moving=new Set<Boulder>()
  const face=new Triangle(),source=new Vector3(),nearest=new Vector3()
  const isle=land.island
  let cooldown=0
  damage.register(isle.x,isle.z,isle.rx*1.27+18,isle.rz*1.27+18,{
    impact({p:[px,py,pz],radius,energy}) {
      let touched=false
      source.set(px,py,pz)
      const reach=Math.max(.65,radius*1.57)
      for(const rock of rocks) {
        const {x,y,z,r,h,small,offset,end,slices}=rock
        let state=changed.get(rock)
        const range=reach+r*1.86
        const fixed=Math.hypot(x-px,z-pz)<range
        const near=state && Math.hypot(state.x-px,state.z-pz)<range
        if(!fixed && !near)continue
        const data=state?.end??pos
        const base=state?offset:0
        let distance=Infinity,top=false
        for(let i=rock.startIndex;i<rock.endIndex;i+=3) {
          face.a.fromArray(data,tri[i]*3-base)
          face.b.fromArray(data,tri[i+1]*3-base)
          face.c.fromArray(data,tri[i+2]*3-base)
          const d=face.closestPointToPoint(source,nearest).distanceToSquared(source)
          if(d<distance) {
            distance=d
            top=small||crown(tri[i]-offset/3,slices)
          }
        }
        const push=energy*(1-smooth(.06,1,Math.sqrt(distance)/reach))
        if(push<.035)continue
        if(!state) {
          state={
            original:pos.slice(offset,end),originalColor:color.slice(offset,end),
            start:pos.slice(offset,end),end:pos.slice(offset,end),x,y:small?y:y+h*.69,z,
            detached:small,force:0,time:0,duration:1,hop:0,
          }
          changed.set(rock,state)
        }
        const s=state
        s.start.set(pos.subarray(offset,end))
        s.time=0
        s.force+=push*(.76+radius*.16)
        const separated=s.detached
        if(!separated && s.force>.72+r*.148)s.detached=true
        const release=s.detached && (!separated || top)
        let dx=s.x-px,dz=s.z-pz
        if(!separated || Math.hypot(dx,dz)<.05) {
          const ax=x-isle.x,az=z-isle.z
          const mag=Math.hypot(ax,az)||1
          dx+=ax/mag*(2*r+.1)
          dz+=az/mag*(2*r+.1)
        }
        const d=Math.hypot(dx,dz)||1
        dx/=d
        dz/=d
        let tx=s.x,ty=s.y,tz=s.z,angle=0
        if(release) {
          const travel=separated?Math.min(11,push*(.78+radius*.53)/(r*.52+.32)):r*(1.11+clamp(push*.42))
          tx+=dx*travel
          tz+=dz*travel
          const limit=small?19:r*3.1+4
          const shift=Math.hypot(tx-x,tz-z)
          if(shift>limit) {
            tx=x+(tx-x)*limit/shift
            tz=z+(tz-z)*limit/shift
          }
          ty=groundAt(land,tx,tz)+(small?h*.13:h*.31)
          angle=Math.min(1.09,travel/(r+.25))
        }
        const sin=Math.sin(angle),cos=Math.cos(angle)
        for(let k=0;k<s.end.length;k+=3) {
          const upper=small || crown(k/3,slices)
          const sx=s.end[k],sy=s.end[k+1],sz=s.end[k+2]
          const u=Math.hypot(sx-px,sy-py,sz-pz)
          const bruise=smooth(reach+r*.74,0,u)*clamp(push)
          color[offset+k]=Math.max(.24,color[offset+k]*(1-bruise*.53))
          color[offset+k+1]*=1-bruise
          if(release&&upper) {
            const vx=sx-s.x,vz=sz-s.z
            const vy=small?Math.max(-r,Math.min(r,sy-s.y)):sy-s.y
            const longitudinal=vx*dx+vz*dz
            const step=longitudinal*(cos-1)+vy*sin
            s.end[k]=tx+vx+step*dx
            s.end[k+1]=ty+vy*cos-longitudinal*sin
            s.end[k+2]=tz+vz+step*dz
          } else if(!upper || !separated) {
            const chip=bruise*Math.min(r*.28,push*.64)
            s.end[k]-=(sx-x)*chip/r
            s.end[k+1]-=chip*(.52+.21*Math.sin(sx+sz))
            s.end[k+2]-=(sz-z)*chip/r
          }
        }
        s.duration=release?Math.min(1.87,.42+Math.sqrt(Math.abs(ty-s.y)*.17)+push*.19):.19
        s.hop=release?Math.min(1.88,push*(small?.91:.55)):0
        damage.chart.dirty(x,z,r+22)
        s.x=tx
        s.y=ty
        s.z=tz
        moving.add(rock)
        touched=true
      }
      return touched
    },
    sync(dt,settle) {
      for(const rock of moving) {
        const state=changed.get(rock)
        if(!state)continue
        parts.move(rock.offset)
        state.time+=dt
        const t=settle?1:clamp(state.time/state.duration)
        if(t===1) {
          pos.set(state.end,rock.offset)
          moving.delete(rock)
          damage.chart.dirty(rock.x,rock.z,rock.r+22)
          continue
        }
        const hop=state.hop*4*t*(1-t)
        for(let k=0;k<state.start.length;k+=3) {
          const m=rock.offset+k
          const slide=1-(1-t)*(1-t)
          const fall=state.end[k+1]<state.start[k+1]?t*t:slide
          pos[m]=state.start[k]+(state.end[k]-state.start[k])*slide
          pos[m+1]=state.start[k+1]+(state.end[k+1]-state.start[k+1])*fall
          if(rock.small || crown(k/3,rock.slices))pos[m+1]+=hop
          pos[m+2]=state.start[k+2]+(state.end[k+2]-state.start[k+2])*slide
        }
      }
      geo.getAttribute('biome').needsUpdate=true
      cooldown-=dt
      const refresh=settle||moving.size===0||cooldown<=0
      parts.sync(refresh)
      if(refresh)cooldown=.12
      return moving.size>0
    },
    restore() {
      for(const [rock,state] of changed) {
        parts.move(rock.offset)
        pos.set(state.original,rock.offset)
        color.set(state.originalColor,rock.offset)
        damage.chart.dirty(rock.x,rock.z,rock.r+22)
      }
      moving.clear()
      changed.clear()
      cooldown=0
    },
  })
}
