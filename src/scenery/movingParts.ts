import { BufferAttribute, BufferGeometry } from 'three'
import type { Surface } from '../world-contract'

// Boulders and trunks share a draw call but have no shared vertices. Keep
// each piece whole so moving it only rebuilds a small collision mesh, with
// exactly the same triangles and smooth normals as the original batch.
export function movingParts(geo:BufferGeometry,surface:Surface,grip:number,parts:{offset:number;startIndex:number}[]) {
  const pos=geo.getAttribute('position').array as Float32Array
  const normals=geo.getAttribute('normal').array as Float32Array
  const tri=geo.index?.array
  if(!tri)throw new Error('Moving scenery requires indexed geometry')
  type Group={mesh:BufferGeometry;refresh:()=>void}
  const groups=new Map<number,Group>()
  const dirty=new Set<Group>()
  const pending=new Set<Group>()
  for(let i=0;i<parts.length;) {
    const {offset,startIndex}=parts[i]
    const first=i
    while(i<parts.length&&parts[i].startIndex-startIndex<512*3)i++
    const chunk=new BufferGeometry()
    const end=parts[i]?.offset??pos.length
    const points=pos.subarray(offset,end)
    const faces=Uint32Array.from(tri.subarray(startIndex,parts[i]?.startIndex),k=>k-offset/3)
    chunk.setAttribute('position',new BufferAttribute(points,3))
    chunk.setAttribute('normal',new BufferAttribute(normals.subarray(offset,end),3))
    chunk.setIndex(new BufferAttribute(faces,1))
    const replace=surface.mesh(points,faces,grip)
    const group={mesh:chunk,refresh:()=>replace?.(points,faces)}
    for(let k=first;k<i;k++)groups.set(parts[k].offset,group)
  }
  return {
    move(offset:number) {
      const group=groups.get(offset)
      if(group)dirty.add(group)
    },
    sync(refresh:boolean) {
      for(const group of dirty) {
        group.mesh.computeVertexNormals()
        pending.add(group)
      }
      if(dirty.size) {
        geo.getAttribute('normal').needsUpdate=true
        geo.getAttribute('position').needsUpdate=true
        geo.computeBoundingSphere()
        dirty.clear()
      }
      if(!refresh)return
      for(const group of pending)group.refresh()
      pending.clear()
    },
  }
}
