import type { MapId } from '../locations'
import type { Blueprint } from '../sim/blueprint'
import type { Waves } from '../sim/chaos'
import type { PilotState } from '../sim/explorer'
import type { Look } from '../sim/partner'
import type { Mark, Spec, Tie, WorldSettings } from '../sim/types'
import type { WorldHit, XYZ } from '../world-contract'
import { deflate, inflate } from './zip'

export type { Look }
type Wave=Waves['events'][number]

export enum K{hello=1,welcome,key,events,roster,note,flag,emote,look,away,bye,design,resync,beat}
export type Member={seat:number;name:string;color:string;look:Look;ping:number;away:boolean}
export type QJ=[number,number,number,number,number,number,number,number,number,number[]?] // p0,p1,p2,k,r0,r1,r2,flags,health255,forks?
export type ListOps=([number,number]|[unknown])[]                     // [start,count] keeps prev items, [item] adds one
export type Op=
  |{o:'make';id:number;spec:Spec;q:QJ;by?:number;act?:number}
  |{o:'edit';id:number;set:Record<string,unknown>}                   // null deletes a key
  |{o:'drop';id:number}
  |{o:'ties'|'marks'|'hits';l:ListOps}
  |{o:'waves';add:Wave[];drop:number[]}
  |{o:'set';s:Partial<WorldSettings>}
export type SeatKey={seat:number;pilot:PilotState;look:Look}
export type Key={e:number;map:MapId;f:number;t:number;time:number;cut:number;seat:number;
  world:{seq:number;bodies:[Spec,QJ][];ties:Tie[];marks:Mark[];hits:WorldHit[];waves:Waves;settings:WorldSettings};
  seats:SeatKey[];roster:Member[];designs:[number,Blueprint][]}
export type Payload={
  [K.hello]:{v:number;f:string;name:string;look:Look}
  [K.welcome]:{seat:number}
  [K.key]:Key
  [K.events]:{e:number;f:number;t:number;ops:Op[]}
  [K.roster]:Member[]
  [K.note]:{text:string}
  [K.flag]:{seat:number;at:XYZ}
  [K.emote]:{seat:number;id:0|1|2|3}
  [K.look]:{name:string;look:Look}
  [K.away]:{on:boolean}
  [K.bye]:{why:'leave'|'end'|'kick'|'full'|'version'|'timeout'|'broken'}
  [K.design]:{id:number;blueprint:Blueprint}
  [K.resync]:{e:number;why:string}
  [K.beat]:Record<string,never>
}
export type NetStatus={role:'host'|'guest';link:'idle'|'inviting'|'connecting'|'live'|'failed'|'ended';seat:number;members:Member[];
  rtt:number;jitter:number;delay:number;kbpsIn:number;kbpsOut:number;loss:number;rate:number;mode?:'paused'|'away'|'rewind'|'solo'}

const ZIP=1024

export async function packCtl<k extends K>(kind:k,data:Payload[k]):Promise<Uint8Array>{
  let b=new TextEncoder().encode(JSON.stringify(data)),zip=0
  if(b.length>ZIP){b=await deflate(b);zip=1}
  const out=new Uint8Array(b.length+2)
  out[0]=kind
  out[1]=zip
  out.set(b,2)
  return out
}

// cap bounds the payload after inflation.
export async function unpackCtl(b:Uint8Array,cap:number):Promise<{kind:K;data:unknown}>{
  if(b.length<2)throw new RangeError('short')
  const kind=b[0] as K,zip=b[1]
  if(kind<K.hello||kind>K.beat||zip>1)throw new RangeError('ctl')
  let body=b.subarray(2)
  if(zip)body=await inflate(body,cap)
  else if(body.length>cap)throw new RangeError('cap')
  return {kind,data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body))}
}

// Integers (ids, seq, counts) stay exact; fractions keep 6 significant digits.
const six=(x:number)=>Number.isInteger(x)||!Number.isFinite(x)?x:Number(x.toPrecision(6))
const tenth=(x:number)=>Math.round(x*1e4)/1e4
export function round6<T>(o:T):T{
  if(typeof o==='number')return six(o) as T
  if(Array.isArray(o))return o.map(round6) as T
  if(!o||typeof o!=='object')return o
  const out:Record<string,unknown>={}
  for(const [k,x] of Object.entries(o))
    out[k]=k==='triangles'&&Array.isArray(x)?x.map(n=>typeof n==='number'?tenth(n):n):round6(x)
  return out as T
}

export function fnv1a(s:string){
  let h=0x811c9dc5
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193)
  return h>>>0
}
