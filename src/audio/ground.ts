import type { Vector3 } from 'three'
import { height as alpineHeight, lake, lineX, lower, plaza, upper } from '../alpine/plan'
import { basinX, circuit, height as campoHeight, tank } from '../campo/plan'
import { verge } from '../district/paving'
import type { MapId } from '../locations'

type Point=Pick<Vector3,'x'|'y'|'z'>
const paving=[
  [0,16,136,138],[-69,-19,52,66],[68,6,40,47],[53,-69,28,44],[0,-82,22,76],
  [-202,142,20,45],[-207,-150,16,23],[basinX,-25,85,304],[basinX,142,47,45],[-85,-314,91,37],
]

export function elevation(map:MapId,{x,z}:Point){
  if(map==='alpine')return alpineHeight(x,z)
  if(map==='campo')return campoHeight(x,z)
  return 0
}

export function hasWater(map:MapId,{x,z}:Point){
  return map==='bay'||map==='campo'&&tank(x,z)<0
}

// Static terrain has no Piece. Match the districts' paving and snow masks
// here, keeping the hit material for movable or breakable floors.
export function ground(map:MapId,{x,y,z}:Point,roof=0){
  switch(map){
    case 'bay':
      if(x< -52&&x> -142&&Math.abs(z)<18.5)return 'steel'
      if(Math.abs(x)<14&&z< -78&&z> -139)return 'wood'
      return Math.max(Math.abs(x),Math.abs(z))>60&&y<6?'scuff':'concrete'
    case 'district':
      return Math.abs(y)<1.5&&roof<.65&&verge(x,z)?'grass':'concrete'
    case 'alpine':
      if(x>34.7&&x<76.1&&z>34.2&&z<66.6&&y>53&&y<62){
        if(y>57)return 'wood'
        return Math.abs(x-50.17)<2.06&&Math.abs(z-59.35)<6.89?'cloth':'concrete'
      }
      if(y<1.6&&lake(x,z)<.97)return 'ice'
      if(Math.abs(x-lineX)<7&&z>upper-18&&z<lower+5&&y>56&&y<134){
        if(y>alpineHeight(x,z)+1.78)return 'steel'
      }
      if(roof>.65)return 'wood'
      if(Math.abs(y-plaza)<1.65&&x> -60&&x<69&&z>42&&z<121)return 'salt'
      return 'snow'
    case 'galleria':
      if(Math.abs(x)>8.6&&Math.abs(x)<11.6&&z>8.5&&z<23.4&&y<6.45)return 'steel'
      if(Math.abs(x)>22&&Math.abs(x)<36&&Math.abs(z)<34)return y>5?'cloth':'wood'
      return 'concrete'
    case 'campo':
      if(roof>.65||Math.abs(circuit(x,z))<14)return 'concrete'
      for(const [a,b,w,d] of paving)if(Math.abs(x-a)<w*.5&&Math.abs(z-b)<d*.5)return 'concrete'
      return 'grass'
  }
}
