import type { Env } from './index'

export type Ice={urls:string|string[];username?:string;credential?:string}

export const STUN:Ice[]=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]

// Chrome warns that five or more ICE URLs slow gathering, and the game caps
// gathering at 4 s, so keep one STUN URL and the three most reachable relays.
const KEEP=/^(stun:stun\.cloudflare\.com:3478|turn:turn\.cloudflare\.com:3478\?transport=(udp|tcp)|turns:turn\.cloudflare\.com:443\?transport=tcp)$/

export const turnReady=(env:Env)=>!!(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN)

export const setting=(v:string|undefined,d:number)=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:d}

export async function mint(env:Env):Promise<Ice[]|undefined>{
  try{
    const r=await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,{
      method:'POST',
      headers:{authorization:`Bearer ${env.TURN_KEY_API_TOKEN}`,'content-type':'application/json'},
      body:JSON.stringify({ttl:setting(env.TURN_TTL,10800)}),
      signal:AbortSignal.timeout(5e3)
    })
    // Only the status, never the key or the response, so a bad key shows up in `wrangler tail`.
    if(!r.ok){console.log('turn mint',r.status);return}
    const {iceServers}=await r.json<{iceServers?:Ice[]}>()
    const out:Ice[]=[]
    for(const s of Array.isArray(iceServers)?iceServers:[]){
      const urls=[s.urls].flat().filter(u=>typeof u==='string'&&KEEP.test(u))
      if(urls.length)out.push(s.username?{urls,username:s.username,credential:s.credential}:{urls})
    }
    if(!out.some(s=>s.username))console.log('turn urls',JSON.stringify((Array.isArray(iceServers)?iceServers:[]).map(s=>s.urls)))
    return out.some(s=>s.username)?out:undefined
  }catch{return}
}

// Egress bytes billed to this TURN key since `from`, from the GraphQL Analytics API.
export async function usage(env:Env,from:Date):Promise<number|undefined>{
  const query=`query($a:String!,$k:String!,$from:Date!){viewer{accounts(filter:{accountTag:$a}){callsTurnUsageAdaptiveGroups(limit:1,filter:{date_geq:$from,keyId:$k}){sum{egressBytes}}}}}`
  try{
    const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{
      method:'POST',
      headers:{authorization:`Bearer ${env.CF_ANALYTICS_TOKEN}`,'content-type':'application/json'},
      body:JSON.stringify({query,variables:{a:env.CF_ACCOUNT_ID,k:env.TURN_KEY_ID,from:from.toISOString().slice(0,10)}}),
      signal:AbortSignal.timeout(5e3)
    })
    if(!r.ok)return
    const j=await r.json<{errors?:unknown[];data?:{viewer?:{accounts?:{callsTurnUsageAdaptiveGroups?:{sum?:{egressBytes?:number}}[]}[]}}}>()
    if(j.errors?.length)return
    const groups=j.data?.viewer?.accounts?.[0]?.callsTurnUsageAdaptiveGroups
    if(!Array.isArray(groups))return
    return groups.reduce((n,g)=>n+(Number(g.sum?.egressBytes)||0),0)
  }catch{return}
}
