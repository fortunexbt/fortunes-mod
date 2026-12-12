// In-memory stand-ins for the Durable Object runtime, enough to drive the
// classes through their public fetch, alarm and WebSocket handlers in Node.
import assert from 'node:assert/strict'
import worker, { Meter, Room, type Env } from '../src/index.ts'

export const ORIGIN='http://127.0.0.1:5173'

class Storage{
  m=new Map<string,unknown>()
  alarm:number|null=null
  async get(k:string){return structuredClone(this.m.get(k))}
  async put(k:string|Record<string,unknown>,v?:unknown){
    if(typeof k==='string')this.m.set(k,structuredClone(v))
    else for(const [a,b] of Object.entries(k))this.m.set(a,structuredClone(b))
  }
  async delete(k:string|string[]){for(const x of [k].flat())this.m.delete(x)}
  async deleteAll(){this.m.clear()}
  async list({prefix=''}={}){return new Map([...this.m].filter(([k])=>k.startsWith(prefix)))}
  async getAlarm(){return this.alarm}
  async setAlarm(t:number){this.alarm=t}
  async deleteAlarm(){this.alarm=null}
}

export class Socket{
  open=true
  att:unknown=null
  sent:string[]=[]
  closed?:number
  onsend?:(s:string)=>void
  onclose?:(code:number)=>void
  serializeAttachment(v:unknown){this.att=v}
  deserializeAttachment(){return this.att}
  send(s:string){this.sent.push(s);this.onsend?.(s)}
  close(code=1000){if(!this.open)return;this.open=false;this.closed=code;this.onclose?.(code)}
}

export class State{
  storage=new Storage()
  sockets:Socket[]=[]
  acceptWebSocket(ws:Socket){this.sockets.push(ws)}
  getWebSockets(){return this.sockets.filter(s=>s.open)}
}

function namespace<T extends {fetch(r:Request):Promise<Response>}>(make:(s:State)=>T){
  const all=new Map<string,T>()
  return {
    all,
    idFromName:(n:string)=>n,
    get(id:string){
      const it=all.get(id)??make(new State())
      all.set(id,it)
      return {fetch:(input:string,init?:RequestInit)=>it.fetch(new Request(input,init))}
    }
  }
}

export function setup(vars:Partial<Env>={}){
  const env={ORIGINS:`https://fortunexbt.github.io,http://127.0.0.1:*`,...vars} as Env
  const rooms=namespace(s=>new Room(s as never,env) as Room&{ctx:State}),meters=namespace(s=>new Meter(s as never,env) as Meter&{ctx:State})
  Object.assign(env,{ROOMS:rooms,METER:meters})
  const call=(method:string,path:string,o:{token?:string;body?:unknown;ip?:string;origin?:string|null;raw?:string}={})=>{
    const headers:Record<string,string>={'cf-connecting-ip':o.ip??'198.51.100.7'}
    if(o.origin!==null)headers.origin=o.origin??ORIGIN
    if(o.token)headers.authorization=`Bearer ${o.token}`
    const body=o.raw??(o.body===undefined?undefined:JSON.stringify(o.body))
    return worker.fetch(new Request(`https://sb.test${path}`,{method,headers,body}),env)
  }
  const get=<T>(m:Map<string,T>,k:string)=>{const v=m.get(k);assert.ok(v,k);return v}
  return {env,rooms,meters,call,object:(code:string)=>get(rooms.all,code),meter:()=>get(meters.all,'meter')}
}

export const invite=(n=1)=>`fm1.${'A'.repeat(40)}${n}`
export const reply=(n=1)=>`fm1.${'B'.repeat(40)}${n}`
