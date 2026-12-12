import { Vector3 } from 'three'
import type { XYZ } from '../world-contract'

// Lofting offsets in metres, from stem to transom. The cockpit opens at frame 7.
export const stations=[
  [-2.72,.016,.541,.011,.484,.443],
  [-2.63,.151,.535,.072,.300,.244],
  [-2.45,.359,.518,.176,.109,.002],
  [-2.20,.569,.491,.338,-.062,-.178],
  [-1.88,.749,.457,.524,-.154,-.327],
  [-1.52,.874,.428,.679,-.224,-.447],
  [-1.08,.955,.401,.783,-.264,-.512],
  [-.68,.996,.383,.851,-.276,-.537],
  [-.14,1.017,.366,.897,-.279,-.548],
  [.55,1.014,.355,.910,-.281,-.549],
  [1.20,.987,.348,.900,-.283,-.534],
  [1.69,.951,.343,.867,-.287,-.513],
  [1.94,.931,.341,.844,-.286,-.493],
].map(([z,beam,sheer,chine,bilge,keel])=>({z,beam,sheer,chine,bilge,keel}))

export const transom=stations[stations.length-1]
export const launchSeat:XYZ=[.39,.215,.178]
export const launchEye:XYZ=[.39,.835,.137]
export const outboard:XYZ=[0,.18,2.095]
export const propeller:XYZ=[0,-.466,2.463]

export function screwPoint(steer:number){
  const reach=propeller[2]-outboard[2]
  return new Vector3(-Math.sin(steer)*reach,propeller[1],outboard[2]+Math.cos(steer)*reach)
}
