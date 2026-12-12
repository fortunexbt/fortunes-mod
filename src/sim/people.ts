import type { Gesture } from './gestures'
import type { XYZ } from '../world-contract'

export const people = ['auditor','foreman'] as const
export type Person = typeof people[number]
export const anatomy = {
  head:  { center:[0,1.66,0],         size:[.206,.284,.232],mass:5.2 },
  chest: { center:[0,1.276,0],        size:[.442,.51,.256],mass:25 },
  hips:  { center:[0,.938,0],         size:[.361,.215,.247],mass:12.5 },
  upper: { center:[.274,1.284,0],     size:[.131,.349,.149],mass:2.55 },
  elbow: { center:[.295,.992,-.024],  size:[.113,.276,.123],mass:1.75 },
  palm:  { center:[.29,.775,-.057],   size:[.078,.188,.095],mass:.64 },
  thigh: { center:[.102,.69,.006],    size:[.185,.451,.215],mass:8.2 },
  calf:  { center:[.107,.306,.02],    size:[.151,.411,.166],mass:3.85 },
  shoe:  { center:[.107,.071,-.059],  size:[.133,.142,.309],mass:1.21 }
} as const satisfies Record<string,{center:XYZ;size:XYZ;mass:number}>
export type Bone=keyof typeof anatomy
export const bones=Object.keys(anatomy) as Bone[]
export const paired=(bone:Bone)=>!['head','chest','hips'].includes(bone)

export type Anatomy = {job:Person;bone:Bone;side:-1|1;actor:number;expression?:number;gesture?:Gesture}
export const pivots:Partial<Record<Bone, {from:Bone;at:XYZ;hinge?:boolean}>>={
  head:{from:'chest',at:[0,1.518,0]},
  chest:{from:'hips',at:[0,1.023,0]},
  upper:{from:'chest',at:[.215,1.435,0]},
  elbow:{from:'upper',at:[.287,1.122,-.006],hinge:true},
  palm:{from:'elbow',at:[.29,.864,-.048]},
  thigh:{from:'hips',at:[.105,.87,0]},
  calf:{from:'thigh',at:[.107,.488,-.013],hinge:true},
  shoe:{from:'calf',at:[.107,.126,.01]}
}
export const skeleton: {bone:Bone;side:-1|1}[]=[]
for(const bone of ['hips','chest','head','upper','elbow','palm','thigh','calf','shoe'] as Bone[]) {
  skeleton.push({bone,side:1})
  if(paired(bone))skeleton.push({bone,side:-1})
}
export function centers(bone:Bone,side:number):XYZ {
  const [x,y,z]=anatomy[bone].center
  return [x*side,y-.905,z]
}
export function jointPosition(bone:Bone,side:number):XYZ {
  const [x,y,z]=pivots[bone]?.at??anatomy[bone].center
  return [x*side,y-.905,z]
}
