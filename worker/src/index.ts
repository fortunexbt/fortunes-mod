import { allow, bearer, body, CODE, fail, json, ROOM, roomCode, type Json } from './http'
import { Meter, type Kind } from './meter'
import { Room } from './room'
import { mint, STUN } from './turn'

export { Meter, Room }

export type Env={
  ROOMS:DurableObjectNamespace
  METER:DurableObjectNamespace
  LIMIT?:RateLimit
  ORIGINS?:string
  TURN_KEY_ID?:string
  TURN_KEY_API_TOKEN?:string
  TURN_BUDGET_GB?:string
  TURN_RESERVE_MB?:string
  TURN_TTL?:string
  CF_ACCOUNT_ID?:string
  CF_ANALYTICS_TOKEN?:string
}

const PATH=/^\/v1\/(ice|rooms)(?:\/([0-9A-Z]{6})(?:\/(invite|join|reply|replies|ws))?)?$/

const METHOD:Record<string,string>={invite:'PUT',reply:'POST',join:'POST',replies:'GET',ws:'GET','':'DELETE'}
const HOST=new Set(['invite','replies',''])

const meter=(env:Env)=>env.METER.get(env.METER.idFromName('meter'))
const take=async(env:Env,ip:string,kind:Kind)=>
  (await meter(env).fetch('https://meter/take',{method:'POST',body:JSON.stringify({ip,kind})})).json<{ok:boolean;relay:boolean}>()

async function route(req:Request,env:Env,ip:string):Promise<Response>{
  const url=new URL(req.url),m=PATH.exec(url.pathname)
  if(!m)return fail(404,'route')
  const [,what,code,op]=m,verb=req.method

  if(what==='ice'){
    if(verb!=='POST')return fail(405,'method')
    const {relay}=await take(env,ip,'ice')
    if(relay){
      const ice=await mint(env)
      if(ice)return json(200,{ice,relay:true})
      await meter(env).fetch('https://meter/give',{method:'POST'})
    }
    return json(200,{ice:STUN,relay:false})
  }

  if(!code){
    if(verb!=='POST')return fail(405,'method')
    if(!(await take(env,ip,'room')).ok)return fail(429,'slow')
    for(let i=0;i<4;i++){
      const room=roomCode(),r=await env.ROOMS.get(env.ROOMS.idFromName(room)).fetch('https://room/make',{method:'POST'})
      if(r.status===201)return json(201,{room,...await r.json<Json>()})
    }
    return fail(503,'busy')
  }
  if(!ROOM.test(code))return fail(404,'gone')

  // The worker checks every shape; the room only checks state.
  const o=op??''
  if(verb!==METHOD[o])return fail(405,'method')
  let forward:Json|undefined
  if(o==='invite'||o==='reply'){
    const b=await body(req)
    if(b==='big')return fail(413,'big')
    if(b==='bad')return fail(400,'bad')
    const c=o==='invite'?b.invite:b.reply
    if(typeof c!=='string'||!CODE.test(c))return fail(400,'bad')
    if(o==='reply'&&(typeof b.ticket!=='string'||b.ticket.length>64))return fail(400,'bad')
    forward=o==='invite'?{invite:c}:{ticket:b.ticket,reply:c}
  }
  if(o==='join'&&!(await take(env,ip,'join')).ok)return fail(429,'slow')
  const auth=bearer(req)
  if(HOST.has(o)&&!auth)return fail(401,'token')

  const stub=env.ROOMS.get(env.ROOMS.idFromName(code))
  const headers=new Headers()
  if(auth)headers.set('authorization',`Bearer ${auth}`)
  if(op==='ws')headers.set('upgrade',req.headers.get('upgrade')??'')
  return stub.fetch(`https://room${url.pathname}${url.search}`,{method:verb,headers,body:forward&&JSON.stringify(forward)})
}

export default {
  async fetch(req:Request,env:Env):Promise<Response>{
    const origin=req.headers.get('origin')
    if(!allow(origin,env.ORIGINS))return fail(403,'origin')
    const cors={'access-control-allow-origin':origin as string,vary:'origin'}
    if(req.method==='OPTIONS')return json(204,undefined,{...cors,
      'access-control-allow-methods':'GET,POST,PUT,DELETE',
      'access-control-allow-headers':'authorization,content-type',
      'access-control-max-age':'86400'
    })
    const ip=req.headers.get('cf-connecting-ip')??''
    if(env.LIMIT&&!(await env.LIMIT.limit({key:ip})).success)return fail(429,'slow',cors)
    let r:Response
    try{r=await route(req,env,ip)}catch{r=fail(500,'broken')}
    if(r.status===101)return r
    r=new Response(r.body,r)
    for(const [k,v] of Object.entries(cors))r.headers.set(k,v)
    return r
  }
} satisfies ExportedHandler<Env>
