import type { Object3D, Vector3 } from 'three'

/** In metres, +Y up, north -Z. The deck is at y=0, water at -4. */
export type XYZ = [number, number, number]
export type WorldHit = { p: XYZ; energy: number; radius: number; time?: number }
export interface Surface {
  time?():number
  onRestore?(listener:(time:number)=>void):void
  onStep?(listener:(dt:number)=>void):void
  // local Y axis is vertical. Angles are radians, Three Euler XYZ order.
  box(size: XYZ, center: XYZ, rotation?: XYZ, grip?: number): undefined | ((center?:XYZ, rotation?:XYZ) => void)
  cylinder(radius: number, height: number, center: XYZ, rotation?: XYZ, grip?: number): undefined | ((center?:XYZ, rotation?:XYZ) => void)
  movingBoxes?(boxes:{size:XYZ,center:XYZ,rotation?:XYZ}[],grip?:number,kind?:'tread'):(center:XYZ,rotation:XYZ)=>void
  movingMesh?(vertices:Float32Array,indices:Uint32Array,grip?:number):(position:XYZ,rotation:XYZ)=>void
  // Vertex triples in WORLD space, counter-clockwise front faces. Solid triangle meshes.
  mesh(vertices: Float32Array, indices: Uint32Array, grip?: number): undefined | ((vertices?: Float32Array, indices?: Uint32Array) => void)
}
export interface Outdoor {
  root: Object3D
  // Time in simulation seconds, delta seconds, camera world position, 0 at midday and 1 at night.
  update(time: number, delta: number, eye: Vector3, night: number): void
}
export const SUN = [0.55,0.72,-0.43] as const
export const SEA_LEVEL = -4
