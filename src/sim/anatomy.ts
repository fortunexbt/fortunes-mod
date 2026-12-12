import { Quaternion, Vector3 } from 'three'
import { clamp, STEP } from './kit'
import type { Bone } from './people'
import type { Piece } from './types'

// Swing is an asymmetric cone in the parent's frame. Twist is measured separately
// so turning to look over a shoulder doesn't borrow any of the neck's pitch.
type Range = [back: number, front: number, inward: number, outward: number, twist: number]
const range: Partial<Record<Bone, Range>> = {
  head:  [.74, .66, .55, .55, 1.15],
  chest: [.71, .47, .54, .54, .78],
  thigh: [.49, 1.99, .39, 1.13, .70],
  upper: [.88, 2.64, .50, 2.56, 1.54],
  palm:  [.87, .90, .77, .77, .62],
  shoe:  [.86, .58, .36, .36, .38],
}
const parent = new Quaternion()
const local = new Quaternion()
const twist = new Quaternion()
const spin = new Vector3()
const correction = new Vector3()
const velocity = new Vector3()

function inverseInertia(p:Piece) {
  if(!p.body.isDynamic()) return 0
  const [x,y,z] = p.spec.size
  return 1/(p.spec.mass*(x*x + y*y + z*z))
}

export function limitSocket(a:Piece, b:Piece){
  const child=b.spec.human
  if(!child || (a.body.isSleeping() && b.body.isSleeping())) return
  const limits=range[child.bone]
  if(!limits) return
  parent.copy(a.body.rotation()).invert()
  local.copy(b.body.rotation()).premultiply(parent).normalize()
  if(local.w<0) local.set(-local.x,-local.y,-local.z,-local.w)
  twist.set(0,local.y,0,local.w).normalize()
  const yaw=2*Math.atan2(twist.y,twist.w)
  local.multiply(twist.invert())
  const swing=Math.hypot(local.x,local.z)
  const angle=swing<.00001?2:2*Math.atan2(swing,local.w)/swing
  spin.copy(b.body.angvel()).sub(a.body.angvel()).applyQuaternion(parent)
  // Predict part of the next step so rapid changes encounter a soft stop.
  const x=local.x*angle+spin.x*STEP*.69
  const y=yaw+spin.y*STEP*.69
  const z=local.z*angle+spin.z*STEP*.69
  const cone=Math.hypot(x/limits[x<0?0:1],z/limits[z*child.side<0?2:3])
  const over=cone>1 ? 1/cone-1 : 0
  const error=clamp(y,-limits[4],limits[4])-y
  const outside=over!==0 || error!==0
  const core=child.bone==='head'||child.bone==='chest'
  correction.set(x*over,error,z*over).multiplyScalar(23)
    .addScaledVector(spin,outside?-.44:core?-.15:-.07)
    .clampLength(0,25).applyQuaternion(parent.invert())
  if(correction.lengthSq()<.00009)return
  const ia=inverseInertia(a), ib=inverseInertia(b)
  if(ib)b.body.setAngvel(velocity.copy(b.body.angvel()).addScaledVector(correction,ib/(ia+ib)),false)
  if(ia)a.body.setAngvel(velocity.copy(a.body.angvel()).addScaledVector(correction,-ia/(ia+ib)),false)
}
