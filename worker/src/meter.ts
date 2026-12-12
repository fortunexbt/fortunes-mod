import type { Env } from './index'
import { json, random } from './http'
import { setting, turnReady, usage } from './turn'

// Strict per-address limits, unlike the per-location rate limit binding.
export const LIMITS={room:[10,3600e3],join:[60,3600e3],ice:[10,86400e3]} as const
export type Kind=keyof typeof LIMITS
const DAY=86400e3,WINDOW=31*DAY,SEEN=300e3

const day=(t:number)=>new Date(t).toISOString().slice(0,10)

// The single global meter. Addresses are only kept as salted hashes. TURN use
// is budgeted over a rolling 31 days, so no billing month can exceed it.
export class Meter{
  constructor(readonly ctx:DurableObjectState,readonly env:Env){}

  async fetch(req:Request):Promise<Response>{
    const {pathname}=new URL(req.url)
    if(pathname==='/give'){await this.give();return json(204)}
    const {ip,kind}=await req.json<{ip:string;kind:Kind}>()
    if(!(kind in LIMITS))return json(400,{error:'bad'})
    if(!await this.hit(ip,kind))return json(200,{ok:false,relay:false})
    return json(200,{ok:true,relay:kind==='ice'&&await this.reserve()})
  }

  async hash(ip:string){
    let salt=await this.ctx.storage.get<string>('salt')
    if(!salt){salt=random(24);await this.ctx.storage.put('salt',salt)}
    const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+ip))
    return Array.from(new Uint8Array(h,0,12),b=>b.toString(16).padStart(2,'0')).join('')
  }

  async hit(ip:string,kind:Kind){
    const key=`hit:${kind}:${await this.hash(ip)}`,now=Date.now(),[cap,span]=LIMITS[kind]
    let h=await this.ctx.storage.get<[number,number]>(key)
    if(!h||now-h[1]>=span)h=[0,now]
    if(h[0]>=cap)return false
    h[0]++
    await this.ctx.storage.put(key,h)
    if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(now+3600e3)
    return true
  }

  get plan(){
    const e=this.env
    return {budget:setting(e.TURN_BUDGET_GB,500)*1e9,reserve:setting(e.TURN_RESERVE_MB,1000)*1e6,ttl:setting(e.TURN_TTL,10800)*1e3}
  }

  // Measured egress, refreshed at most every 5 minutes; undefined when analytics
  // are not configured or unreachable, which falls back to reservations alone.
  async seen(now:number){
    const e=this.env
    if(!e.CF_ACCOUNT_ID||!e.CF_ANALYTICS_TOKEN)return
    const c=await this.ctx.storage.get<[number,number]>('seen')
    if(c&&now-c[1]<SEEN)return c[0]
    const bytes=await usage(e,new Date(now-WINDOW))
    if(bytes!==undefined)await this.ctx.storage.put('seen',[bytes,now])
    return bytes
  }

  // Each credential reserves the most it is assumed to relay in its lifetime.
  // With analytics, finished credentials count at their measured use instead.
  async reserve(){
    if(!turnReady(this.env))return false
    const now=Date.now(),{budget,reserve,ttl}=this.plan
    // Fetch before reading the ledger: an outbound fetch lets other requests
    // interleave, while storage calls alone keep this read-modify-write atomic.
    const seen=await this.seen(now)
    const days=await this.ctx.storage.get<Record<string,number>>('days')??{}
    for(const d of Object.keys(days))if(Date.parse(d)<now-WINDOW)delete days[d]
    const recent=(await this.ctx.storage.get<number[]>('recent')??[]).filter(t=>now-t<ttl)
    const used=seen===undefined?Object.values(days).reduce((a,b)=>a+b,0):seen+recent.length*reserve
    if(used+reserve>budget)return false
    const today=day(now)
    days[today]=(days[today]??0)+reserve
    recent.push(now)
    await this.ctx.storage.put({days,recent})
    return true
  }

  // Returns a reservation whose credential could not be minted.
  async give(){
    const {reserve}=this.plan,today=day(Date.now())
    const days=await this.ctx.storage.get<Record<string,number>>('days')??{}
    const recent=await this.ctx.storage.get<number[]>('recent')??[]
    if(!days[today]||!recent.length)return
    days[today]-=reserve
    recent.pop()
    await this.ctx.storage.put({days,recent})
  }

  async alarm(){
    const now=Date.now(),old:string[]=[]
    let left=0
    for(const [k,h] of await this.ctx.storage.list<[number,number]>({prefix:'hit:'})){
      if(now-h[1]>=LIMITS[k.split(':')[1] as Kind][1])old.push(k)
      else left++
    }
    for(let i=0;i<old.length;i+=128)await this.ctx.storage.delete(old.slice(i,i+128))
    if(left)await this.ctx.storage.setAlarm(now+3600e3)
  }
}
