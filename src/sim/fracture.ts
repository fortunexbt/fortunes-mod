import { Vector3 } from 'three'
import type { XYZ } from '../world-contract'
import { clamp, randomStream, right, up, vec } from './kit'
import type { Matter } from './catalog'

export interface Fragment {
  center: XYZ
  size: XYZ
  triangles: number[]
  volume: number
}

type Face = Vector3[]
const unique = (points: Vector3[], p: Vector3) => {
  if (!points.some(q => q.distanceToSquared(p)<1e-10)) points.push(p)
}

function crop(faces: Face[], n: Vector3, limit: number) {
  const clipped: Face[] = [], cap: Face = []
  for (const face of faces) {
    const next: Face = []
    let a = face[face.length-1], da = a.dot(n)-limit
    for (const b of face) {
      const db = b.dot(n)-limit
      if ((da<0) !== (db<0)) {
        const p = a.clone().lerp(b,da/(da-db))
        unique(cap,p)
        unique(next,p)
      }
      if (db<=0) unique(next,b)
      a=b
      da=db
    }
    if (next.length>2) clipped.push(next)
  }
  if (cap.length>2) {
    const mid = cap.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(cap.length)
    const u = new Vector3().crossVectors(n,Math.abs(n.y)>.9?right:up).normalize()
    const w = new Vector3().crossVectors(n,u)
    const angle = (p: Vector3)=>Math.atan2(w.dot(p)-w.dot(mid),u.dot(p)-u.dot(mid))
    cap.sort((p,q)=>angle(p)-angle(q))
    clipped.push(cap)
  }
  return clipped
}

function solid(faces: Face[]): Fragment | undefined {
  const vertices: Vector3[]=[]
  for(const f of faces) for(const p of f) unique(vertices,p)
  if(vertices.length<4) return
  const center=vertices.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(vertices.length)
  const size=new Vector3()
  const triangles:number[]=[]
  let volume=0
  for (const f of faces) {
    const local=f.map(p=>p.clone().sub(center))
    for (let i=2;i<local.length;i++) {
      const a=local[0],b=local[i-1],c=local[i]
      const signed=a.dot(new Vector3().crossVectors(b,c))/6
      volume+=Math.abs(signed)
      for (const p of (signed>0?[a,b,c]:[a,c,b])) {
        size.max(new Vector3(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)))
        triangles.push(p.x*.988,p.y*.988,p.z*.988)
      }
    }
  }
  if (volume<.0001) return
  return {center:center.toArray(), triangles, volume, size:size.multiplyScalar(2).toArray()}
}

// Intersect the original solid with each Voronoi cell. Glass gets a radial
// fracture around the contact point, while timber splits along the grain.
export function fracture(size:XYZ, contact:Vector3, material:Matter, seed:number, count:number):Fragment[] {
  const rand=randomStream(seed)
  const h=vec(size).multiplyScalar(.5)
  const corners=Array.from({length:8},(_,i)=>new Vector3(i&1?h.x:-h.x,i&2?h.y:-h.y,i&4?h.z:-h.z))
  const box=[[0,4,6,2],[5,1,3,7],[0,1,5,4],[6,7,3,2],[0,2,3,1],[4,5,7,6]].map(face=>face.map(i=>corners[i]))
  const axes=[0,1,2].sort((a,b)=>size[b]-size[a])
  const p=contact.clone().clamp(h.clone().multiplyScalar(-.72),h.clone().multiplyScalar(.72))
  const sites:Vector3[]=[]
  for(let i=0;i<count;i++){
    const s=new Vector3()
    for(let j=0;j<3;j++){
      const k=axes[j],extent=size[k]
      let val=(rand()-.5)*extent*.87
      if(material==='glass'){
        const angle=(i+rand()*.63)*2*Math.PI/count
        val=j===2?0:p.getComponent(k)+(j===0?Math.cos(angle):Math.sin(angle))*Math.min(size[axes[0]],size[axes[1]])*(.115+rand()*.056)
      }else if (material==='wood' && j===0) val*=.04
      else if(j===0 && size[k]>size[axes[1]]*2.35)val=((i+rand()*.65+.175)/count-.5)*extent
      else if(i===0) val=p.getComponent(k)*.76
      s.setComponent(k,clamp(val,-extent*.492,extent*.492))
    }
    sites.push(s)
  }
  const fragments:Fragment[]=[]
  for(const site of sites) {
    let faces=box
    for(const other of sites){
      if(site===other)continue
      const n=other.clone().sub(site).normalize()
      faces=crop(faces,n,n.dot(site.clone().lerp(other,.5)))
    }
    const piece=solid(faces)
    if(piece)fragments.push(piece)
  }
  return fragments
}
