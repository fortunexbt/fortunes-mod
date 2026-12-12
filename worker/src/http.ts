export const ALPHABET='0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const ROOM=/^[0-9A-HJKMNP-TV-Z]{6}$/
// Invites and replies are opaque `fm1.` codes; the service never decodes them.
export const CODE=/^fm1\.[A-Za-z0-9_-]{16,6000}$/
export const BODY=8192

export type Json=Record<string,unknown>

export function random(n:number){
  const b=crypto.getRandomValues(new Uint8Array(n))
  return btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}

// 32 symbols divide 256, so masking a byte keeps every symbol equally likely.
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>ALPHABET[b&31]).join('')
}

export function same(a:string,b:string){
  if(a.length!==b.length)return false
  let d=0
  for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i)
  return d===0
}

export function allow(origin:string|null,list=''){
  if(!origin)return false
  return list.split(',').some(p=>{
    p=p.trim()
    if(!p.endsWith(':*'))return origin===p
    const port=origin.slice(p.length-1)
    return origin.startsWith(p.slice(0,-1))&&/^\d{1,5}$/.test(port)
  })
}

export function json(status:number,data?:Json,headers:Record<string,string>={}){
  return new Response(data===undefined?null:JSON.stringify(data),{status,headers:{
    ...(data===undefined?{}:{'content-type':'application/json'}),'cache-control':'no-store',...headers
  }})
}

export const fail=(status:number,error:string,headers?:Record<string,string>)=>json(status,{error},headers)

export function bearer(req:Request){
  const m=/^Bearer ([A-Za-z0-9_-]{8,64})$/.exec(req.headers.get('authorization')??'')
  return m?.[1]
}

// Reads at most `cap` bytes, whatever Content-Length claims, then parses one JSON object.
export async function body(req:Request,cap=BODY):Promise<Json|'big'|'bad'>{
  if(Number(req.headers.get('content-length')??0)>cap)return 'big'
  if(!req.body)return 'bad'
  const r=req.body.getReader(),parts:Uint8Array[]=[]
  let n=0
  for(;;){
    const {done,value}=await r.read()
    if(done)break
    n+=value.byteLength
    if(n>cap){await r.cancel();return 'big'}
    parts.push(value)
  }
  const all=new Uint8Array(n)
  let at=0
  for(const p of parts){all.set(p,at);at+=p.byteLength}
  try{
    const v=JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(all))
    return v&&typeof v==='object'&&!Array.isArray(v)?v:'bad'
  }catch{return 'bad'}
}
