import { people, type Person } from './sim/people'
import { swatches } from './sim/kit'
import { TIERS, type Tier } from './render/optics'

export interface Preferences {
  volume:number
  effects:number
  music:number
  sensitivity:number
  fov:number
  quality:Tier
  motion:number
  guidance:boolean
  showFps:boolean
  invert:boolean
  muted:boolean
  adaptive:boolean
  gore:boolean
  avatar:Person
  outfit:number
  thirdPerson:boolean
  name:string
}
export const defaults:Preferences={
  volume:.76,effects:.92,music:.38,sensitivity:1,fov:69,quality:'balanced',
  motion:window.matchMedia('(prefers-reduced-motion: reduce)').matches?.12:.82,
  guidance:true,showFps:false,invert:false,muted:false,adaptive:true,gore:true,avatar:'foreman',outfit:-1,thirdPerson:false,name:''
}

const key='fortunes-mod.pref.1'
export function preferences(){
  const p={...defaults}
  try{
    const x=JSON.parse(localStorage.getItem(key)??'{}')
    for(const k of Object.keys(p) as (keyof Preferences)[]){
      if(typeof x[k]===typeof p[k])Object.assign(p,{[k]:x[k]})
    }
  }catch{}
  p.name=p.name.slice(0,16)
  if(!people.includes(p.avatar))p.avatar=defaults.avatar
  if(!TIERS.includes(p.quality))p.quality=defaults.quality
  if(!Number.isInteger(p.outfit)||p.outfit< -1||p.outfit>=swatches.length)p.outfit=-1
  return p
}
export function keepPreferences(p:Preferences){
  try{localStorage.setItem(key,JSON.stringify(p))}catch{}
}

export function records():Record<string,number>{
  const best:Record<string,number>={}
  try{
    const saved=JSON.parse(localStorage.getItem('fortunes-mod.best.1')??'{}')
    for(const [id,value] of Object.entries(saved)){
      if(typeof value==='number'&&Number.isFinite(value)&&value>0)best[id]=value
    }
  }catch{}
  return best
}
export function keepRecords(best:Record<string,number>){
  try{localStorage.setItem('fortunes-mod.best.1',JSON.stringify(best))}catch{}
}
