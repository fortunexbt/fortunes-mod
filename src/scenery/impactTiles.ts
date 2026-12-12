import type { WorldHit } from '../world-contract'

// Small tool marks need sub-metre samples. A wide, shallow bowl has a much
// lower curvature and can use the existing three-metre ground lattice.
export const sampleStep=(radius:number)=>radius>=14?6:radius>=6?3:1

function sameHit(a:WorldHit,b:WorldHit){
  return a===b||a.radius===b.radius&&a.energy===b.energy&&a.p[0]===b.p[0]&&a.p[1]===b.p[1]&&a.p[2]===b.p[2]
}

// Terrain deforms independently per tile. Restoring one frame of a landslide
// should not rebuild the geometry and all the colliders of the previous frames.
export class ImpactTiles<T extends {x:number;z:number}> {
  private history=new Map<T,number[]>()
  private hits:WorldHit[]=[]
  constructor(private readonly tiles:T[],private readonly size:(tile:T)=>number,private readonly reach:(hit:WorldHit)=>number,private readonly depth?:(tile:T)=>number){}

  private add(hit:WorldHit,index:number,map:Map<T,number[]>,changed?:T[]){
    const r=this.reach(hit)
    if(r<=0)return
    const [x,,z]=hit.p
    for(const tile of this.tiles){
      const size=this.size(tile),depth=this.depth?.(tile)??size
      const dx=Math.max(tile.x-x,x-tile.x-size,0),dz=Math.max(tile.z-z,z-tile.z-depth,0)
      if(dx*dx+dz*dz>=r*r)continue
      const prior=map.get(tile)
      if(prior)prior.push(index)
      else map.set(tile,[index])
      changed?.push(tile)
    }
  }

  get(tile:T){return this.history.get(tile)?.map(i=>this.hits[i])??[]}
  strike(hit:WorldHit){
    const changed:T[]=[]
    this.add(hit,this.hits.length,this.history,changed)
    this.hits.push(hit)
    return changed
  }
  restore(hits:WorldHit[]){
    const changed=new Set<T>()
    // A normal rewind removes a suffix. Tile indices let us trim only those
    // events, even when two identical impacts hit the same location.
    if(hits.length<=this.hits.length&&hits.every((h,i)=>sameHit(h,this.hits[i]))){
      for(const [tile,indices] of this.history) {
        if(indices[indices.length-1]<hits.length)continue
        while(indices.length&&indices[indices.length-1]>=hits.length)indices.pop()
        if(!indices.length)this.history.delete(tile)
        changed.add(tile)
      }
      this.hits.length=hits.length
      return changed
    }
    // A host streams new impacts onto the end of the list.
    if(hits.length>this.hits.length&&this.hits.every((h,i)=>sameHit(h,hits[i]))){
      const added:T[]=[]
      for(let i=this.hits.length;i<hits.length;i++)this.add(hits[i],i,this.history,added)
      this.hits=hits.slice()
      return new Set(added)
    }
    const after=new Map<T,number[]>()
    for(let i=0;i<hits.length;i++)this.add(hits[i],i,after)
    for(const [tile,previous] of this.history){
      const next=after.get(tile)
      if(!next||next.length!==previous.length||!next.every((j,i)=>sameHit(hits[j],this.hits[previous[i]])))changed.add(tile)
    }
    for(const tile of after.keys())if(!this.history.has(tile))changed.add(tile)
    this.history=after
    this.hits=hits.slice()
    return changed
  }
}
