import type { Forks, ForkState } from './forks'
import type { Waves } from './chaos'
import type { Anatomy } from './people'
import type R from '@dimforge/rapier3d-compat'
import type { Vector3, Quaternion } from 'three'
import type { XYZ, WorldHit } from '../world-contract'
import type { Item, Matter } from './catalog'
import type { XYZW } from './kit'

export type Dent = { at:XYZ; direction:XYZ; depth:number; radius:number }
export type Wound = {at:XYZ;axis:XYZ;radius:number;time:number}
export type Spec = {
  id: number
  item: Item
  mass: number
  material: Matter
  size: XYZ
  strength?: number
  tint?: number
  group?: string
  triangles?: number[]
  dents?: Dent[]
  panels?:number
  human?: Anatomy
  wounds?:Wound[]
  name?: string
  dial?:number
  cue?:number
  born: number
}
export type Piece = {
  spec: Spec
  body: R.RigidBody
  fork?: Forks
  health: number
  powered: boolean
  controlled?:boolean
  previous: Vector3
  prevRot: Quaternion
  prevVel: Vector3
  lastImpact: number
  lastSplash: number
  lastBounce: number
}
export type Join = 'weld'|'cable'|'elastic'|'axle'|'socket'|'wire'
export type Tie = {
  id: number
  a: number
  b: number
  anchorA: XYZ
  anchorB: XYZ
  type: Join
  rotation: XYZW
  length: number
  axes?: [XYZ,XYZ]
  internal?: boolean
}
export type Hit = { point:Vector3; normal:Vector3; distance:number; piece?:Piece; collider:R.Collider }
export const SOUNDS = ['smash','clink','splash','pulse','push','pull','launch','pin','weld','release','spawn','spark','pop','tear','foot','land','skid','ring','wind','complete','squeak','boost','beep','erase','grip','key','rebuild','zap','rupture','cast','detonate','cataclysm','aftershock','horn'] as const
export type SoundKind = typeof SOUNDS[number]
export type Effect = {
  kind: SoundKind
  point: Vector3
  normal: Vector3
  power: number
  material: Matter
  tint?: number
  item?: Item
  id?: number
  ear?: number
  by?: number
  act?: number
}
export type MarkStyle = 'scuff'|'crack'|'dent'|'rubber'|'scorch'|'sole'|'scrape'|'glass'|'chip'|'blood'|'pool'|'trail'
export type Mark = {
  kind: MarkStyle
  point: XYZ
  normal: XYZ
  angle: number
  size: [number,number]
  body?: number
  time: number
  seed: number
}
export type WorldSettings = { gravity:number; night:number; rain:number; cycle:boolean; gust:number; damage:number }
export type BodyState = { spec:Spec; state:number[]; forks?:ForkState }
export type SceneState = {
  time: number
  seq: number
  bodies: BodyState[]
  ties: Tie[]
  marks: Mark[]
  hits: WorldHit[]
  waves: Waves
  settings: WorldSettings
}
export type Controls = {
  forward: number
  side: number
  jump: boolean
  sprint: boolean
  down: boolean
  brake: boolean
  tip?: boolean
}
export const neutral = ():Controls=>({forward:0,side:0,jump:false,sprint:false,down:false,brake:false,tip:false})
