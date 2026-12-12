import type { Group, Mesh } from 'three'
import type { Surface } from '../world-contract'
import { BED } from './coast'

type Pad = [number, number, number, number]
export interface Isle {
  x: number
  z: number
  rx: number
  rz: number
  h: number
  coast: number
  pitch: number
  pad?: Pad
  stack?: boolean
}
export interface Terrain {
  island: Isle
  positions: Float32Array
  triangles: Uint32Array
  normals: Float32Array
  biome: Float32Array
  diagonals: Uint8Array
  sizeX: number
  sizeZ: number
  x0: number
  z0: number
  root: Group
  ground: Mesh
  replace: ReturnType<Surface['mesh']>
}

export function groundAt(land:Terrain,x:number,z:number) {
  const u=(x-land.x0)/land.island.pitch, v=(z-land.z0)/land.island.pitch
  const i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||i>=land.sizeX-1||j>=land.sizeZ-1)return BED
  const k=(i+j*land.sizeX)*3+1,l=k+land.sizeX*3
  const p=land.positions
  const a=u-i,b=v-j
  if(land.diagonals[j*land.sizeX+i]) {
    return p[k]*(1-Math.max(a,b))+p[l+3]*Math.min(a,b)+(a>b?p[k+3]:p[l])*Math.abs(a-b)
  }
  return a+b<=1 ? p[k]*(1-a-b)+p[k+3]*a+p[l]*b : p[l+3]*(a+b-1)+p[k+3]*(1-b)+p[l]*(1-a)
}
