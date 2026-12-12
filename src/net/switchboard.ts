// Optional one-click signaling through the switchboard Worker (worker/README.md).
// Off unless the build sets VITE_SWITCHBOARD, and nothing here touches the
// network until the player clicks Host or Join.

export type Room={room:string;token:string}
export type Seat={n:number;invite:string;ticket:string}
export type Why='off'|'net'|'gone'|'full'|'wait'|'late'|'spent'|'slow'|'big'|'bad'|'token'|'stop'|'busy'

export class SwitchboardError extends Error{
  constructor(readonly why:Why){super(why)}
}

// Crockford base32: O reads as 0, I and L as 1, so a misread code still works.
export function roomCode(text:string){
  const c=text.toUpperCase().replace(/[\s-]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1')
  return /^[0-9A-HJKMNP-TV-Z]{6}$/.test(c)?c:undefined
}

const sleep=(ms:number,stop?:AbortSignal)=>new Promise<void>(go=>{
  const t=setTimeout(go,ms)
  stop?.addEventListener('abort',()=>{clearTimeout(t);go()},{once:true})
})

export function board(base:string){
  base=base.replace(/\/+$/,'')
  async function call<T>(method:string,path:string,o:{token?:string;body?:object}={}):Promise<T>{
    const headers:Record<string,string>={}
    if(o.token)headers.authorization=`Bearer ${o.token}`
    if(o.body)headers['content-type']='application/json'
    let r:Response
    try{
      r=await fetch(base+path,{method,headers,body:o.body&&JSON.stringify(o.body),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8e3)})
    }catch{throw new SwitchboardError('net')}
    if(r.status===204)return undefined as T
    const j=await r.json().catch(()=>({}))
    if(!r.ok)throw new SwitchboardError(j.error??'net')
    return j as T
  }
  return {
    // Relay-capable servers when the budget allows, else STUN; undefined on failure.
    async ice():Promise<RTCIceServer[]|undefined>{
      try{return (await call<{ice:RTCIceServer[]}>('POST','/v1/ice')).ice}catch{return}
    },
    host:()=>call<Room>('POST','/v1/rooms'),
    // Posts the invite for the next guest; its reply comes back with the same number.
    async offer(r:Room,invite:string){
      return (await call<{n:number}>('PUT',`/v1/rooms/${r.room}/invite`,{token:r.token,body:{invite}})).n
    },
    // While another guest holds the current invite, retries for up to `wait` ms.
    async join(room:string,stop?:AbortSignal,wait=30e3):Promise<Seat>{
      const end=Date.now()+wait
      for(;;){
        if(stop?.aborted)throw new SwitchboardError('stop')
        try{return await call<Seat>('POST',`/v1/rooms/${room}/join`)}
        catch(e){if((e as SwitchboardError).why!=='wait'||Date.now()+2e3>end)throw e}
        await sleep(2e3,stop)
      }
    },
    reply:(room:string,seat:Seat,reply:string)=>call<{n:number}>('POST',`/v1/rooms/${room}/reply`,{body:{ticket:seat.ticket,reply}}),
    // Delivers each guest reply once, over a WebSocket or, failing that, by polling.
    watch(r:Room,got:(n:number,reply:string)=>void,end?:(why:Why)=>void){
      let last=0,live=true,timer:ReturnType<typeof setTimeout>|undefined,ws:WebSocket|undefined
      const stop=()=>{live=false;clearTimeout(timer);ws?.close()}
      const take=(n:unknown,reply:unknown)=>{
        if(live&&typeof n==='number'&&n>last&&typeof reply==='string'){last=n;got(n,reply)}
      }
      const quit=(why:Why)=>{if(live){stop();end?.(why)}}
      const poll=async()=>{
        if(!live)return
        try{
          const j=await call<{replies:{n:number;reply:string}[]}>('GET',`/v1/rooms/${r.room}/replies?after=${last}`,{token:r.token})
          for(const x of j.replies)take(x.n,x.reply)
        }catch(e){
          const {why}=e as SwitchboardError
          if(why==='gone'||why==='token')return quit(why)
        }
        if(live)timer=setTimeout(poll,2e3)
      }
      try{ws=new WebSocket(`${base.replace(/^http/,'ws')}/v1/rooms/${r.room}/ws`)}catch{poll()}
      if(ws){
        const s=ws
        s.onopen=()=>s.send(JSON.stringify({token:r.token}))
        s.onmessage=e=>{try{const m=JSON.parse(e.data);take(m.n,m.reply)}catch{}}
        s.onclose=e=>{
          ws=undefined
          if(e.code===4004)quit('gone')
          else poll()
        }
      }
      return stop
    },
    async close(r:Room){await call('DELETE',`/v1/rooms/${r.room}`,{token:r.token}).catch(()=>{})}
  }
}

export type Board=ReturnType<typeof board>

const base:string=import.meta.env?.VITE_SWITCHBOARD??''
export const switchboard:Board|undefined=base?board(base):undefined
