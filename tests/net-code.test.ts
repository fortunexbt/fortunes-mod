import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chunks, Joiner } from '../src/net/chunk.ts'
import { type Code, CodeError, fromHash, href, key, pack, unpack } from '../src/net/code.ts'
import { K } from '../src/net/ctl.ts'
import { ICE, type Link, links } from '../src/net/link.ts'
import { FINGERPRINT, PROTOCOL } from '../src/net/wire.ts'
import { deflate } from '../src/net/zip.ts'
import { fakeLinks } from './link-fake.ts'

const sdp='v=0\r\no=- 46117 2 IN IP4 127.0.0.1\r\na=candidate:1 1 udp 2122260223 192.168.1.4 51234 typ host\r\n'
const code=(o:Partial<Code>={}):Code=>({v:PROTOCOL,f:FINGERPRINT,p:'i',k:key(),s:sdp,...o})
const why=(w:CodeError['why'])=>(e:unknown)=>e instanceof CodeError&&e.why===w
const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const noise=(n:number)=>{
  const b=new Uint8Array(n)
  for(let i=0;i<n;i+=65536)crypto.getRandomValues(b.subarray(i,i+65536))
  return Buffer.from(b).toString('base64')
}

test('codes round-trip, tolerate pasted whitespace and links, and refuse the wrong kind or version',async()=>{
  const c=code(),text=await pack(c)
  assert.match(text,/^fm1\.[\w-]+$/)
  assert.deepEqual(await unpack(text,'i'),c)
  const r=code({p:'r'}),reply=await pack(r)
  assert.deepEqual(await unpack(reply,'r'),r)
  const wrapped=`  ${text.replace(/(.{20})/g,'$1\n')}\r\n\t `
  assert.deepEqual(await unpack(wrapped,'i'),c)
  assert.deepEqual(await unpack(`https://example.test/play/#join=${text}`,'i'),c)
  await assert.rejects(unpack(text,'r'),why('invite'))
  await assert.rejects(unpack(reply,'i'),why('reply'))
  await assert.rejects(unpack(await pack(code({v:PROTOCOL+1})),'i'),why('version'))
  await assert.rejects(unpack(await pack(code({f:'0'})),'i'),why('version'))
  const junk=async(o:unknown)=>`fm1.${b64(await deflate(new TextEncoder().encode(JSON.stringify(o))))}`
  for(const t of ['','hello',text.slice(0,text.length/2),'fm1.','fm1.!!!!',`${text}.x`,text.slice(4),
    `fm1.${b64(new Uint8Array([1,2,3,4,5]))}`,`fm1.${b64(await deflate(new TextEncoder().encode('not json')))}`,
    await junk(null),await junk([1]),await junk({...c,k:'short'}),await junk({...c,p:'x'}),await junk({...c,s:''}),await junk({...c,v:'1'})])
    await assert.rejects(unpack(t,'i'),why('broken'),t)
})

test('session keys are 8 random bytes in base64url',()=>{
  const ks=new Set(Array.from({length:200},key))
  assert.equal(ks.size,200)
  for(const k of ks)assert.match(k,/^[\w-]{11}$/)
})

test('invite links carry the code in the hash, and file pages share the bare code',async()=>{
  const text=await pack(code())
  const url=href(text,{protocol:'https:',origin:'https://example.test',pathname:'/fm/'})
  assert.equal(url,`https://example.test/fm/#join=${text}`)
  assert.equal(fromHash(new URL(url).hash),text)
  assert.equal(href(text,{protocol:'file:',origin:'null',pathname:'/x/index.html'}),text)
  assert.equal(fromHash(`#a=1&join=${text}`),text)
  for(const h of ['','#','#join=','#join','#other=fm1.x'])assert.equal(fromHash(h),undefined,h)
})

test('chunks fit the limit and reassemble across random sizes, and the caps throw',()=>{
  let seed=7
  const r=()=>{
    seed=seed*16807%2147483647
    return seed/2147483647
  }
  for(let i=0;i<300;i++){
    const max=i<4?[2,3,65536,262144][i]:2+Math.floor(r()*r()*70000)
    const n=i%25===0?0:i%25===1?(max-1)*3:Math.floor(r()*r()*300000)
    const msg=new Uint8Array(n).map((_,j)=>j*31+i)
    const cs=chunks(msg,max),j=new Joiner(n)
    assert.equal(cs.length,Math.max(1,Math.ceil(n/(max-1))))
    cs.forEach((c,k)=>{
      assert.ok(c.length<=max&&c.length>=1)
      assert.equal(c[0],k===cs.length-1?1:0)
      const out=j.push(c)
      if(k<cs.length-1)assert.equal(out,undefined)
      else assert.deepEqual(out,msg)
    })
  }
  assert.throws(()=>chunks(new Uint8Array(4),1),RangeError)
  const j=new Joiner(1000)
  assert.throws(()=>{for(const c of chunks(new Uint8Array(1001),300))j.push(c)},/cap/)
  assert.deepEqual(j.push(Uint8Array.of(1,9)),Uint8Array.of(9))
  assert.throws(()=>j.push(new Uint8Array(0)),/short/)
})

test('the real transport stays inert until a host or join',async()=>{
  assert.deepEqual(ICE.map(s=>s.urls),['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478'])
  assert.equal(typeof RTCPeerConnection,'undefined')
  await assert.rejects(links.join('nonsense'),why('broken'))
})

test('fake links connect, keep ctl ordered, apply netem to state, push back, cap and close',async()=>{
  let t=0
  const f=fakeLinks({now:()=>t,ctl:5,state:{delay:5}})
  const run=async(ms:number,until?:()=>boolean,step=1)=>{
    for(let i=0;i<ms&&!until?.();i+=step){
      t+=step
      f.pump()
      await new Promise(r=>setTimeout(r,0))
    }
  }
  const {link:host,invite}=await f.host()
  const {link:guest,reply}=await f.join(invite)
  await assert.rejects(host.accept(invite),why('invite'))
  const other=await f.host()
  await assert.rejects(other.link.accept(reply),why('broken'))
  other.link.close('leave')
  const log:string[]=[],got:unknown[]=[],fast:number[]=[]
  const watch=(l:Link,name:string)=>{l.on={open:()=>log.push(`${name} open`),close:w=>log.push(`${name} ${w}`)}}
  watch(host,'host')
  watch(guest,'guest')
  guest.on.ctl=(k,d)=>got.push([k,d])
  guest.on.state=b=>fast.push(b[0])
  host.on.state=()=>{}
  assert.equal(host.fast(new Uint8Array(1)),false)
  await host.accept(reply)
  await run(20,()=>host.open&&guest.open)
  assert.deepEqual(log,['host open','guest open'])

  const sent:unknown[]=[]
  for(let i=0;i<40;i++){
    const text=i===7?noise(120000):i%5===0?'x'.repeat(5000+i):`note ${i}`
    host.send(K.note,{text})
    sent.push([K.note,{text}])
  }
  await run(2000,()=>got.length===sent.length)
  assert.deepEqual(got,sent)

  Object.assign(f.knobs.state,{delay:20,jitter:10,reorder:.2})
  for(let i=0;i<200;i++)assert.ok(host.fast(Uint8Array.of(i)))
  await run(100)
  assert.equal(fast.length,200)
  assert.notDeepEqual(fast,[...fast].sort((a,b)=>a-b))
  fast.length=0
  f.knobs.state.loss=.5
  for(let i=0;i<200;i++)host.fast(Uint8Array.of(i))
  await run(100)
  assert.ok(fast.length>60&&fast.length<140,`${fast.length} of 200 arrived at 50% loss`)
  fast.length=0
  f.knobs.down=true
  for(let i=0;i<20;i++)host.fast(Uint8Array.of(i))
  await run(100)
  assert.equal(fast.length,0)
  Object.assign(f.knobs,{down:false,kbps:100})
  Object.assign(f.knobs.state,{loss:0,jitter:0,reorder:0})
  let n=0
  while(host.fast(new Uint8Array(1150)))n++
  assert.ok(n>=14&&n<=16&&host.backlog.state>16384,`${n} packets queued before pushback`)
  await run(2000,()=>!host.backlog.state,10)
  assert.equal(host.backlog.state,0)
  f.knobs.kbps=8000
  host.send(K.note,{text:noise(1500000)})
  await run(2000,()=>host.backlog.ctl>1<<20)
  assert.ok(host.backlog.ctl>1<<20,`ctl backlog ${host.backlog.ctl}`)
  await run(5000,()=>!host.backlog.ctl,10)
  assert.equal(host.backlog.ctl,0)
  f.knobs.kbps=0
  await run(2000,()=>got.length===sent.length+1)
  assert.equal(got.length,sent.length+1)

  got.length=0
  host.on.ctl=()=>assert.fail('an over-cap message was delivered')
  guest.send(K.note,{text:noise(1500000)})
  await run(5000,()=>!guest.open)
  assert.deepEqual(log.slice(2),['host broken','guest closed'])
  assert.deepEqual(got,[[K.bye,{why:'broken'}]])
  assert.equal(guest.fast(new Uint8Array(1)),false)
  guest.send(K.note,{text:'after close'})
  await run(20)
  assert.equal(got.length,1)
})
