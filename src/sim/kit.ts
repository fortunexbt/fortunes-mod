import { Euler, Quaternion, Vector3 } from 'three'
import type { XYZ } from '../world-contract'

export type Vec = { x: number; y: number; z: number }
export type Rot = Vec & { w: number }
export type XYZW = [number, number, number, number]
export const v = (p?: Vec) => p ? new Vector3(p.x, p.y, p.z) : new Vector3()
export const vec = (p: XYZ) => new Vector3(...p)
export const quat = (p?: Rot) => p ? new Quaternion(p.x, p.y, p.z, p.w) : new Quaternion()
export const tuple = ({x,y,z}: Vec): XYZ => [x,y,z]
export const rotation = (r?: XYZ) => r ? new Quaternion().setFromEuler(new Euler(...r)) : new Quaternion()
export const heading = (yaw: number, pitch = 0, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))
export const up = new Vector3(0,1,0)
export const down = new Vector3(0,-1,0)
export const right = new Vector3(1,0,0)
export const forward = new Vector3(0,0,-1)
export const zero = new Vector3()
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const mix = (a: number,b: number,t: number) => a+(b-a)*t
export const approach = (a: number,b: number,lambda: number,dt: number) => b+(a-b)*Math.exp(-lambda*dt)
export const stepAngle = (a: number,b: number,k: number,dt: number) => a + Math.atan2(Math.sin(b-a), Math.cos(b-a))*(1-Math.exp(-k*dt))
export const randomStream = (s: number) => () => {
  s = (s+0x6d2b79f5)|0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const STEP = 1/60
export const START: XYZ = [0,.92,25]
export const levels = ['High sun','Blue hour','Midnight'] as const
export const swatches = [0xff4c15,0xffbc24,0xf6f0dc,0x29303a,0x00b8a7,0x3179ec,0x805de7,0xff5d92,0xb7df40]
