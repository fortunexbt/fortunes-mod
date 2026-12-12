import { Euler, Quaternion, Vector3 } from 'three'
import { clamp, vec } from './kit'
import { type Bone, centers, jointPosition } from './people'

export const gestures=['wave','salute','shrug','inspect','disco','cheer'] as const
export type Gesture=typeof gestures[number]
const labels:Record<Gesture,string>={
  wave:'Hail a taxi',salute:'Salute',shrug:'Big shrug',inspect:'Check the figures',disco:'Disco',cheer:'Two-handed cheer',
}
export const gestureLabel=(value?:Gesture)=>value?labels[value]:'At ease'
export const nextGesture=(value?:Gesture):Gesture|undefined=>gestures[value?gestures.indexOf(value)+1:0]

const euler=new Euler(),offset=new Vector3()
const hips={bone:'hips' as Bone,point:vec(centers('hips',1)),rotation:new Quaternion()}

// Each target pivots about the same attachment as the physical joint. The
// motors still have to reach it, and can be stopped by a table or another actor.
class Joint {
  readonly point=new Vector3()
  readonly rotation=new Quaternion()
  private anchor:Vector3
  private end:Vector3
  constructor(readonly bone:Bone,side:number,private parent:typeof hips){
    const pivot=vec(jointPosition(bone,side))
    this.anchor=pivot.clone().sub(vec(centers(parent.bone,side)))
    this.end=vec(centers(bone,side)).sub(pivot)
  }
  aim(pitch:number,yaw=0,roll=0,shoulder=false){
    this.rotation.setFromEuler(euler.set(pitch,yaw,roll,shoulder?'ZXY':'YXZ')).premultiply(this.parent.rotation)
    this.point.copy(this.anchor).applyQuaternion(this.parent.rotation).add(this.parent.point)
      .add(offset.copy(this.end).applyQuaternion(this.rotation))
  }
}

const chest=new Joint('chest',1,hips),head=new Joint('head',1,chest)
function limbs(side:number){
  const upper=new Joint('upper',side,chest),elbow=new Joint('elbow',side,upper)
  const thigh=new Joint('thigh',side,hips)
  return {side,upper,elbow,palm:new Joint('palm',side,elbow),thigh,calf:new Joint('calf',side,thigh)}
}
const left=limbs(-1),right=limbs(1),both=[left,right]
function arm(hand:typeof right,spread:number,reach:number,twist:number,bend:number,wrist=0,tilt=0){
  const s=hand.side
  hand.upper.aim(reach,s*twist,s*spread,true)
  hand.elbow.aim(bend)
  hand.palm.aim(wrist,0,s*tilt)
}

function target(bone:Bone,side:number){
  if(bone==='hips')return hips
  if(bone==='chest')return chest
  if(bone==='head')return head
  if(bone!=='shoe')return (side===1?right:left)[bone]
}

function hold(x:number){
  const f=clamp(x,0,1)
  return f*f*(3-2*f)
}
const duration:Record<Gesture,number>={wave:3.6,salute:4,shrug:3.8,inspect:4.8,disco:2.4,cheer:2.1}
const {sin,cos}=Math
const hip=vec(jointPosition('thigh',1)),patella=vec(jointPosition('calf',1)),ankle=vec(jointPosition('shoe',1))
const thigh=patella.clone().sub(hip),shin=ankle.clone().sub(patella)
const shinLength=Math.hypot(shin.y,shin.z),ankleAngle=Math.atan2(shin.z,-shin.y)
const waist=centers('hips',1)[1]+ankle.y-hip.y

// All performers share the simulation clock so a chorus stays together
// through slow motion, saved takes and rewind. Consume each pose immediately.
export function rehearse(cue:Gesture,time:number,walking:number,lookUp:number,turn:number){
  const t=time*Math.PI*2/duration[cue],beat=sin(t),pulse=cos(2*t)
  const lift=hold((.65-cos(t))*.93)
  let knee=0,lean=0,spin=0,sway=0,nod=lookUp*.55,glance=turn*.62,tilt=0
  switch(cue){
    case 'wave':
      sway=.085*lift
      spin=-.13*lift
      tilt=-.15*lift
      nod+=.078*sin(3*t)*lift
      break
    case 'salute':
      lean=.065*lift
      nod+=.14*lift-.17*hold(3*sin(t)-1.5)
      glance*=1-lift
      break
    case 'shrug':
      sway=.09*sin(2*t)*lift
      nod+=.22*lift
      tilt=-.21*lift
      glance+=.27*sin(3*t)*lift
      knee=.109*lift
      break
    case 'inspect':
      lean=-.16*lift
      nod-=.46*lift
      glance=glance*(1-lift)+.29*sin(3*t)*lift
      tilt=.135*sin(t)
      break
    case 'disco':
      sway=.15*beat
      spin=.3*beat
      tilt=-.24*beat
      glance-=.43*beat
      knee=.087+.08*sin(4*t-.4)
      break
    case 'cheer':
      lean=.078*pulse
      nod+=.19-.11*pulse
      sway=.085*sin(t)
      knee=.089+.088*pulse
      break
  }
  // Opposite bends above and below each knee keep the shoes on their
  // marks. As the performer walks the normal stride takes over.
  knee*=1-walking
  const foot=ankle.z-hip.z-thigh.y*sin(knee)-thigh.z*cos(knee)
  const calf=Math.asin(foot/shinLength)-ankleAngle
  hips.point.y=waist-thigh.y*cos(knee)+thigh.z*sin(knee)-shin.y*cos(calf)-shin.z*sin(calf)
  chest.aim(lean-.09*walking,spin,sway)
  head.aim(nod,glance,tilt)
  for(const hand of both){
    hand.thigh.aim(knee)
    hand.calf.aim(-calf)
  }
  switch(cue){
    case 'wave':{
      const swing=sin(5*t)
      arm(right,.12+lift*(1.46+.2*swing),.14,-1.34*lift,.36+lift*(1+.29*swing),.47*lift*sin(5*t-.48))
      arm(left,.09,-.09,.12,.28+.16*lift)
      break
    }
    case 'salute':
      arm(right,.05+1.76*lift,.67*lift,-1.08*lift,.08+1.94*lift,.16*lift,-.1*lift)
      arm(left,.04,-.05,0,.1)
      break
    case 'shrug':
      for(const hand of both){
        const raise=lift*(1+.095*hand.side*sin(2*t))
        arm(hand,.09+.4*raise,.17*raise,-1.2*raise,.25+1.47*raise,.37*raise)
      }
      break
    case 'inspect':{
      const stamp=hold((sin(3*t)+.18)*1.3)*lift
      arm(left,.06,.36+.1*lift,.54,1.21+.28*lift,.15)
      arm(right,.09,.43+.12*lift,.65,1.43+.58*stamp,-.44+.37*stamp)
      break
    }
    case 'disco':
      for(const hand of both){
        const reach=hold(.5+hand.side*beat*.86)
        arm(hand,.42+1.71*reach,.12+.17*reach,.94-1.72*reach,1.65-1.53*reach,.28*(1-reach),-.23*reach)
      }
      break
    case 'cheer':
      for(const hand of both){
        const pump=.5-.39*pulse+.11*hand.side*beat
        arm(hand,.94+1.36*pump,.33-.2*pump,-1.24,1.52-1.12*pump,.14)
      }
      break
  }
  return target
}
