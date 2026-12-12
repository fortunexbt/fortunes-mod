import R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import type { XYZ } from '../world-contract'
import { type Bay, fromLocal } from './bay'
import type { Item } from './catalog'
import { clamp, forward, quat, right, rotation, STEP, up, v, vec, zero } from './kit'
import type { Piece } from './types'

const items=[
  'horse','billiards','poolBall','deskFan','beacon','vending','soda','tape','standee',
  'hopper','angleLamp','globe','typewriter','turntable','watercooler','football'
] as const satisfies readonly Item[]
export type Diversion=typeof items[number]
const active=new Set<Item>(items)
export const isDiversion=(item:Item):item is Diversion=>active.has(item)

export const whiteBall=0xfff8de
export const poolColors=[0xf1ad18,0x1957b7,0xb52426,0x792562,0x161a1c,0xcd5123,0x1e7551,0x75251b,0xebbf2e,0x237692]
const last=new WeakMap<Piece,{at:number;running:number}>()
export function actionAge(p:Piece,time:number){
  return time-(last.get(p)?.at??-Infinity)
}
export function runningTime(p:Piece,time:number){
  const state=last.get(p)
  return (state?.running??0)+(p.powered?Math.max(0,time-(state?.at??p.spec.born)):0)
}

function strike(bay:Bay,p:Piece,velocity:Vector3){
  if(p.body.isFixed())return
  p.body.applyImpulse(velocity.clone().multiplyScalar(p.spec.mass),true)
  bay.effect('clink',v(p.body.translation()),.82,velocity.normalize(),p)
}

function pool(bay:Bay,p:Piece){
  // A numbered slot survives paint, undo and save/restore. Leave anything the
  // player has since pinned or attached to a contraption where they put it.
  const key=`Pool table ${p.spec.id} / `
  const tied=new Set<number>()
  for(const {spec} of bay.ties.values()){
    tied.add(spec.a)
    tied.add(spec.b)
  }
  const balls=Array<Piece|undefined>(poolColors.length+1)
  for(const ball of bay.pieces.values()){
    const {spec,body}=ball
    if(spec.item!=='poolBall'||!spec.name?.startsWith(key)||!body.isDynamic()||tied.has(spec.id))continue
    const slot=Number(spec.name.slice(key.length))
    if(Number.isInteger(slot)&&slot>=0&&slot<balls.length)balls[slot]=ball
  }
  const cue=balls[0]
  if(p.powered&&cue){
    const aim=vec([.016,0,-1]).normalize().applyQuaternion(p.body.rotation())
    strike(bay,cue,aim.multiplyScalar(6.8))
    p.powered=false
    return
  }
  if(bay.budget+balls.filter(Boolean).length<balls.length)return
  const q=quat(p.body.rotation())
  let index=0
  const place=(x:number,z:number,color:number)=>{
    const pos=fromLocal(p,vec([x,.392,z]))
    const ball=balls[index]??bay.make('poolBall',pos,q,color,false,{name:key+index})
    index++
    ball.body.setRotation(q,true)
    ball.prevRot.copy(q)
    ball.body.setTranslation(pos,true)
    ball.body.setLinvel(p.body.velocityAtPoint(pos),true)
    ball.body.setAngvel(zero,true)
    ball.previous.copy(pos)
  }
  place(0,.808,whiteBall)
  for(let row=0;row<4;row++)for(let j=0;j<=row;j++)
    place((j-row*.5)*.11,-.432-row*.096,poolColors[index-1])
  p.powered=true
  bay.effect('clink',fromLocal(p,vec([0,.34,-.62])),1.08,up,p,'plastic')
}

export function useDiversion(bay:Bay,p:Piece){
  const id=p.spec.item
  if(!isDiversion(id))return
  const origin=v(p.body.translation()),q=quat(p.body.rotation())
  const local=(xyz:XYZ)=>vec(xyz).applyQuaternion(q)
  const kick=v(origin).sub(bay.actors.audience).setY(0).normalize()
  if(kick.lengthSq()<.01)kick.copy(forward).applyQuaternion(q)
  last.set(p,{at:bay.time,running:runningTime(p,bay.time)})
  switch(id){
    case 'billiards':return pool(bay,p)
    case 'poolBall':return strike(bay,p,kick.multiplyScalar(4.86))
    case 'football':return strike(bay,p,kick.multiplyScalar(13).addScaledVector(up,5.9))
    case 'hopper':{
      strike(bay,p,kick.multiplyScalar(2.4).addScaledVector(up,9.1))
      bay.effect('squeak',origin,.84,up,p)
      return
    }
    case 'vending':
    case 'typewriter':{
      if(bay.budget<1)return
      const can=id==='vending'
      const pos=local(can?[0,-.565,-.53]:[0,.256,.106]).add(origin)
      const part=bay.make(can?'soda':'form',pos,q.clone().multiply(rotation(can?[0,0,Math.PI*.5]:[-1.02,Math.PI,0])))
      part.body.setLinvel(v(p.body.velocityAtPoint(pos)).add(local(can?[0,.92,-2.14]:[.22,2.43,-1.37])),true)
      part.body.setAngvel(local(can?[0,1.7,-8]:[2.3,.21,.53]),true)
      bay.effect(can?'clink':'tear',pos,.9,up,p,can?'steel':'cloth')
      return
    }
    case 'soda':{
      const out=local([0,1,0])
      strike(bay,p,out.clone().multiplyScalar(5.43).addScaledVector(up,1.06))
      p.body.applyTorqueImpulse(local([.008,.001,-.004]),true)
      bay.effect('splash',origin.addScaledVector(out,.064),.51,out,p)
      return
    }
    case 'tape':
      p.body.applyTorqueImpulse(local([.061,.012,.018]),true)
      bay.effect('tear',origin,.66,up,p,'cloth')
      return
    case 'standee':{
      if(p.body.isFixed())return
      if(local([0,1,0]).y>.73){
        p.body.applyImpulseAtPoint(kick.multiplyScalar(16),origin.clone().addScaledVector(up,.77),true)
      }else{
        const side=local([1,0,0])
        const floor=bay.cast(origin.clone().addScaledVector(up,.3),vec([0,-1,0]),1.75,p.body)
        if(floor)origin.y=floor.point.y+.948
        p.body.setTranslation(origin,true)
        p.body.setRotation(rotation([0,Math.atan2(-side.z,side.x),0]),true)
        p.body.setLinvel(zero,true)
        p.body.setAngvel(zero,true)
      }
      bay.effect('tear',origin,.59,up,p,'wood')
      return
    }
  }
  p.powered=!p.powered
  if(p.body.isDynamic())p.body.wakeUp()
  bay.effect('key',origin,p.powered?1:.62,up,p)
}

function gust(bay:Bay,p:Piece){
  const q=quat(p.body.rotation())
  const axis=v(forward).applyQuaternion(q)
  const src=fromLocal(p,vec([0,.111,-.202]))
  const d=v()
  for(const part of bay.pieces.values()){
    const {body,spec}=part
    if(part===p||!body.isDynamic()||spec.mass>215)continue
    body.translation(d)
    d.sub(src)
    const length=d.dot(axis)
    if(length<0||length>8.6)continue
    const radius=.392+length*.204
    const off=Math.max(0,d.lengthSq()-length*length)
    if(off>radius*radius)continue
    const dist=d.length()
    const hit=bay.cast(src,d.normalize(),dist,p.body)
    if(hit&&hit.piece!==part)continue
    const force=Math.min(42,82/Math.sqrt(spec.mass))*(1-length/9.3)*(1-.83*off/(radius*radius))
    const impulse=axis.clone().addScaledVector(up,.185).multiplyScalar(force*spec.mass*STEP)
    body.applyImpulse(impulse,true)
  }
}

export function updateDiversion(bay:Bay,p:Piece){
  if(!p.powered||!isDiversion(p.spec.item))return
  const id=p.spec.item
  if(id==='deskFan')return gust(bay,p)
  if(id==='horse'&&p.body.isDynamic()){
    const q=quat(p.body.rotation())
    const axis=v(right).applyQuaternion(q)
    const pitch=v(forward).applyQuaternion(q).y
    const error=Math.sin(bay.time*5.7)*.29-pitch
    const push=clamp(error*163-v(p.body.angvel()).dot(axis)*14,-64,64)
    p.body.applyTorqueImpulse(axis.multiplyScalar(STEP*push),true)
  }
  const beat=(period:number)=>Math.floor(bay.time/period)!==Math.floor((bay.time-STEP)/period)
  if(id==='watercooler'&&beat(.38))bay.effect('splash',fromLocal(p,vec([-.096,-.151,-.285])),.29,up,p)
  if(id==='turntable'&&beat(.364))bay.effect('beep',v(p.body.translation()),.26,up,p)
  if(id==='beacon'&&beat(1.13))bay.effect('beep',v(p.body.translation()),.26,up,p)
}

type Shape=[R.ColliderDesc,number]
export function propShapes(id:Item):Shape[]|undefined {
  if(!isDiversion(id))return
  const shapes:Shape[]=[]
  const box=(at:XYZ,size:XYZ,m:number,r=.008,angle=0)=>{
    const [x,y,z]=size
    const b=Math.min(r,x*.22,y*.22,z*.22)
    const shape=R.ColliderDesc.roundCuboid(x*.5-b,y*.5-b,z*.5-b,b).setTranslation(...at)
    if(angle)shape.setRotation(rotation([angle,0,0]))
    shapes.push([shape,m])
  }
  const cylinder=(at:XYZ,r:number,h:number,m:number,angle=0)=>{
    const shape=R.ColliderDesc.cylinder(h*.5,r).setTranslation(...at)
    if(angle)shape.setRotation(rotation([angle,0,0]))
    shapes.push([shape,m])
  }
  const ball=(at:XYZ,r:number,m:number)=>shapes.push([R.ColliderDesc.ball(r).setTranslation(...at),m])
  switch(id){
    case 'billiards':{
      // The playing surface stops short of the four corners and both side pockets.
      box([0,.239,0],[1.15,.19,2.795],44,.003)
      for(const s of [-1,1]){
        box([0,.395,s*1.392],[1.15,.13,.174],2)
        box([0,.263,s*1.461],[1.653,.276,.047],1)
        box([s*.811,.263,0],[.045,.276,2.904],1)
        for(const z of [-1,1]){
          box([s*.672,.239,z*.66],[.198,.19,1.112],3,.003)
          box([s*.75,.394,z*.66],[.166,.136,1.112],2)
          box([s*.49,-.148,z*1.113],[.164,.628,.164],5,.021)
        }
        for(const z of [-1.322,0,1.322])cylinder([s*.675,.101,z],.098,.023,.8)
      }
      break
    }
    case 'horse':
      for(const x of [-.205,.205])for(let i=-2;i<=2;i++){
        const z=i*.274
        box([x,-.537+.35*z*z,z],[.063,.065,.311],4,.012,-Math.atan(.7*z))
      }
      box([0,-.044,.05],[.384,.325,.816],37,.061)
      box([0,.162,-.341],[.235,.516,.231],13,.032,-.41)
      box([0,.356,-.482],[.258,.278,.422],10,.06,-.31)
      break
    case 'deskFan':
      box([0,-.416,.029],[.405,.077,.399],58,.024)
      cylinder([0,-.249,.055],.06,.332,12)
      cylinder([0,.109,-.052],.346,.165,30,Math.PI*.5)
      break
    case 'standee':
      box([0,-.901,.089],[.633,.044,.276],52)
      box([0,-.125,-.057],[.549,1.518,.045],39)
      box([0,.729,-.059],[.272,.362,.044],9,.01)
      break
    case 'hopper':
      ball([0,-.09,0],.385,94)
      for(const s of [-1,1])box([s*.12,.337,-.053],[.073,.226,.07],3,.021,-.251)
      break
    case 'angleLamp':
      cylinder([0,-.384,.112],.181,.061,69)
      box([0,-.084,.13],[.066,.581,.063],11,.01,-.129)
      ball([0,.232,-.14],.151,20)
      break
    case 'globe':
      cylinder([0,-.311,0],.184,.053,52)
      ball([0,.069,0],.229,48)
      break
    case 'watercooler':
      box([0,-.251,.006],[.448,1.086,.452],68,.027)
      cylinder([0,.537,.015],.195,.503,32)
      break
    default:return
  }
  const total=shapes.reduce((sum,[,weight])=>sum+weight,0)
  return shapes.map(([shape,mass])=>[shape,mass/total])
}
