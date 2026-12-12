import { FINGERPRINT, PROTOCOL } from './wire'
import { deflate, inflate } from './zip'

export type Code={v:number;f:string;p:'i'|'r';k:string;s:string}

export class CodeError extends Error{
  constructor(readonly why:'reply'|'invite'|'version'|'broken'){super(why)}
}

const HEAD='fm1.',CAP=1<<16

function b64(b:Uint8Array){
  let s=''
  for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode(...b.subarray(i,i+0x8000))
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}

function unb64(s:string){
  const t=atob(s.replace(/-/g,'+').replace(/_/g,'/')),b=new Uint8Array(t.length)
  for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i)
  return b
}

export function key(){
  return b64(crypto.getRandomValues(new Uint8Array(8)))
}

export async function pack(c:Code){
  const {v,f,p,k,s}=c
  return HEAD+b64(await deflate(new TextEncoder().encode(JSON.stringify({v,f,p,k,s}))))
}

function valid(o:unknown):o is Code{
  const c=o as Code
  return !!c&&typeof c==='object'&&Number.isInteger(c.v)&&typeof c.f==='string'&&(c.p==='i'||c.p==='r')&&
    typeof c.k==='string'&&/^[\w-]{11}$/.test(c.k)&&typeof c.s==='string'&&c.s.length>0
}

// Accepts a pasted invite link as well as a bare code; base64url has no '.',
// so HEAD can only appear where the code starts.
async function read(t:string){
  const at=t.indexOf(HEAD),body=t.slice(at+HEAD.length)
  if(at<0||!/^[\w-]+$/.test(body))return
  const c:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await inflate(unb64(body),CAP)))
  return valid(c)?c:undefined
}

export async function unpack(text:string,want:'i'|'r'):Promise<Code>{
  const c=await read(text.replace(/\s+/g,'')).catch(()=>undefined)
  if(!c)throw new CodeError('broken')
  if(c.p!==want)throw new CodeError(c.p==='r'?'reply':'invite')
  if(c.v!==PROTOCOL||c.f!==FINGERPRINT)throw new CodeError('version')
  const {v,f,p,k,s}=c
  return {v,f,p,k,s}
}

export function fromHash(hash:string){
  return new URLSearchParams(hash.replace(/^#/,'')).get('join')?.replace(/\s+/g,'')||undefined
}

export function href(code:string,at:Pick<Location,'protocol'|'origin'|'pathname'>=location){
  return at.protocol==='file:'?code:`${at.origin}${at.pathname}#join=${code}`
}
