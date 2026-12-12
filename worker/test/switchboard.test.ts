// Drives the game's browser client (src/net/switchboard.ts) against the Worker in process.
import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../src/index.ts'
import { board, roomCode, switchboard, type SwitchboardError } from '../../src/net/switchboard.ts'
import { STUN } from '../src/turn.ts'
import { invite, ORIGIN, reply, setup, Socket } from './fake.ts'

const real={fetch:globalThis.fetch,WebSocket:globalThis.WebSocket}
afterEach(()=>Object.assign(globalThis,real))

type T=ReturnType<typeof setup>
const BASE='https://sb.test/'

function wire(t:T,sockets:'bridge'|'fail'){
  const seen:string[]=[]
  globalThis.fetch=(async(url:string|URL,init?:RequestInit)=>{
    seen.push(String(url))
    const headers=new Headers(init?.headers)
    headers.set('origin',ORIGIN)
    headers.set('cf-connecting-ip','198.51.100.7')
    return worker.fetch(new Request(url,{...init,headers}),t.env)
  }) as typeof fetch
  // Stands in for the browser WebSocket and the 101 upgrade Node cannot express.
  class Fake{
    onopen?:()=>void
    onmessage?:(e:{data:string})=>void
    onclose?:(e:{code:number})=>void
    server=new Socket()
    constructor(url:string){
      seen.push(url)
      const code=/rooms\/(\w{6})\/ws$/.exec(url)?.[1]??''
      const room=t.rooms.all.get(code)
      if(sockets==='fail'||!room){setTimeout(()=>this.onclose?.({code:1006}));return}
      room.ctx.acceptWebSocket(this.server as never)
      this.server.onsend=data=>this.onmessage?.({data})
      this.server.onclose=code=>this.onclose?.({code})
      this.send=(m:string)=>{void room.webSocketMessage(this.server as never,m)}
      setTimeout(()=>this.onopen?.())
    }
    send(_:string){}
    close(){this.server.close(1000)}
  }
  globalThis.WebSocket=Fake as never
  return seen
}

const until=async(ok:()=>boolean,ms=5e3)=>{
  const end=Date.now()+ms
  while(!ok()){if(Date.now()>end)throw new Error('timeout');await new Promise(r=>setTimeout(r,10))}
}

test('disabled unless the build sets VITE_SWITCHBOARD',()=>{
  assert.equal(switchboard,undefined)
})

test('room codes forgive case, spacing and look-alike letters',()=>{
  assert.equal(roomCode(' k7q-2mx '),'K7Q2MX')
  assert.equal(roomCode('oil0zz'),'0110ZZ')
  assert.equal(roomCode('K7Q2M'),undefined)
  assert.equal(roomCode('K7Q2MU'),undefined)
})

for(const sockets of ['bridge','fail'] as const)test(`host and guest meet (${sockets==='bridge'?'WebSocket':'polling fallback'})`,async()=>{
  const t=setup(),seen=wire(t,sockets),sb=board(BASE)
  assert.deepEqual(await sb.ice(),STUN)
  const room=await sb.host()
  const got:[number,string][]=[],ended:string[]=[]
  const stop=sb.watch(room,(n,r)=>got.push([n,r]),why=>ended.push(why))
  assert.equal(await sb.offer(room,invite()),1)
  const seat=await sb.join(roomCode(room.room.toLowerCase()) as string)
  assert.equal(seat.invite,invite())
  await sb.reply(room.room,seat,reply())
  await until(()=>got.length===1)
  assert.equal(await sb.offer(room,invite(2)),2)
  const second=await sb.join(room.room)
  await sb.reply(room.room,second,reply(2))
  await until(()=>got.length===2)
  assert.deepEqual(got,[[1,reply()],[2,reply(2)]])
  await sb.close(room)
  await until(()=>ended.length===1)
  assert.deepEqual(ended,['gone'])
  stop()
  assert.ok(seen.every(u=>u.startsWith('https://sb.test/v1/')||u.startsWith('wss://sb.test/v1/')),'one base, no double slash')
})

test('a guest waits while another holds the invite, then gives up',async()=>{
  const t=setup()
  wire(t,'fail')
  const sb=board(BASE),room=await sb.host()
  await sb.offer(room,invite())
  await sb.join(room.room)
  const started=Date.now()
  await assert.rejects(sb.join(room.room,undefined,1),(e:SwitchboardError)=>e.why==='wait')
  const stop=new AbortController()
  setTimeout(()=>stop.abort(),50)
  await assert.rejects(sb.join(room.room,stop.signal),(e:SwitchboardError)=>e.why==='stop')
  assert.ok(Date.now()-started<1500)
  await assert.rejects(sb.join('ZZZZZZ'),(e:SwitchboardError)=>e.why==='gone')
})

test('network failure is an error, and ice falls back to the caller',async()=>{
  globalThis.fetch=(async()=>{throw new TypeError('offline')}) as typeof fetch
  const sb=board(BASE)
  assert.equal(await sb.ice(),undefined)
  await assert.rejects(sb.host(),(e:SwitchboardError)=>e.why==='net')
})
