import { afterEach, describe, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { ALPHABET, allow, roomCode } from '../src/http.ts'
import { IDLE, LEASE } from '../src/room.ts'
import { STUN } from '../src/turn.ts'
import { invite, ORIGIN, reply, setup, Socket } from './fake.ts'

const real=globalThis.fetch
afterEach(()=>{globalThis.fetch=real;mock.timers.reset()})

async function made(t=setup()){
  const r=await t.call('POST','/v1/rooms')
  assert.equal(r.status,201)
  const j=await r.json() as {room:string;token:string}
  return {...t,...j}
}

describe('http',()=>{
  test('origins allow exact matches and any port where listed',()=>{
    const list='https://fortunexbt.github.io,http://127.0.0.1:*,http://localhost:*'
    assert.ok(allow('https://fortunexbt.github.io',list))
    assert.ok(allow('http://127.0.0.1:5173',list))
    assert.ok(allow('http://localhost:4173',list))
    for(const o of ['https://evil.github.io','http://127.0.0.1.evil.com:80','http://127.0.0.1:','http://127.0.0.1:80/x','null',null])assert.ok(!allow(o,list),String(o))
  })
  test('room codes use the unambiguous alphabet',()=>{
    for(let i=0;i<200;i++)assert.match(roomCode(),/^[0-9A-HJKMNP-TV-Z]{6}$/)
    assert.equal(ALPHABET.length,32)
    assert.ok(!/[ILOU]/.test(ALPHABET))
  })
})

describe('cors',()=>{
  test('refuses other origins and answers preflight for allowed ones',async()=>{
    const t=setup()
    assert.equal((await t.call('POST','/v1/rooms',{origin:'https://evil.example'})).status,403)
    assert.equal((await t.call('POST','/v1/rooms',{origin:null})).status,403)
    const r=await t.call('OPTIONS','/v1/rooms')
    assert.equal(r.status,204)
    assert.equal(r.headers.get('access-control-allow-origin'),ORIGIN)
    assert.match(r.headers.get('access-control-allow-headers')??'',/authorization/)
    const ok=await t.call('POST','/v1/rooms')
    assert.equal(ok.headers.get('access-control-allow-origin'),ORIGIN)
    assert.equal(ok.headers.get('cache-control'),'no-store')
  })
})

describe('rooms',()=>{
  test('a host serves three guests, one invite each',async()=>{
    const {call,room,token}=await made()
    assert.equal((await call('POST',`/v1/rooms/${room}/join`)).status,409,'no invite yet')
    for(let g=1;g<=3;g++){
      const p=await call('PUT',`/v1/rooms/${room}/invite`,{token,body:{invite:invite(g)}})
      assert.deepEqual(await p.json(),{n:g})
      const j=await call('POST',`/v1/rooms/${room}/join`)
      const seat=await j.json() as {n:number;invite:string;ticket:string}
      assert.equal(seat.n,g)
      assert.equal(seat.invite,invite(g))
      const other=await call('POST',`/v1/rooms/${room}/join`,{ip:'203.0.113.9'})
      assert.deepEqual([other.status,await other.json()],[409,{error:'wait'}])
      const r=await call('POST',`/v1/rooms/${room}/reply`,{body:{ticket:seat.ticket,reply:reply(g)}})
      assert.deepEqual(await r.json(),{n:g})
      assert.equal((await call('POST',`/v1/rooms/${room}/reply`,{body:{ticket:seat.ticket,reply:reply(g)}})).status,409,'ticket is single use')
    }
    const all=await (await call('GET',`/v1/rooms/${room}/replies?after=1`,{token})).json() as {replies:unknown[];guests:number}
    assert.deepEqual(all,{replies:[{n:2,reply:reply(2)},{n:3,reply:reply(3)}],guests:3})
    assert.deepEqual(await (await call('PUT',`/v1/rooms/${room}/invite`,{token,body:{invite:invite(4)}})).json(),{error:'full'})
    assert.equal((await call('POST',`/v1/rooms/${room}/join`)).status,410)
  })

  test('host routes need the token',async()=>{
    const {call,room}=await made()
    assert.equal((await call('PUT',`/v1/rooms/${room}/invite`,{body:{invite:invite()}})).status,401)
    assert.equal((await call('PUT',`/v1/rooms/${room}/invite`,{token:'wrongwrongwrong',body:{invite:invite()}})).status,401)
    assert.equal((await call('GET',`/v1/rooms/${room}/replies`,{token:'wrongwrongwrong'})).status,401)
    assert.equal((await call('DELETE',`/v1/rooms/${room}`)).status,401)
  })

  test('sizes and shapes are checked before the room sees them',async()=>{
    const {call,room,token}=await made()
    const put=(o:object)=>call('PUT',`/v1/rooms/${room}/invite`,{token,...o})
    assert.equal((await put({body:{invite:`fm1.${'A'.repeat(9000)}`}})).status,413)
    assert.equal((await put({body:{invite:`fm1.${'A'.repeat(6001)}`}})).status,400)
    assert.equal((await put({body:{invite:'not a code at all, really not'}})).status,400)
    assert.equal((await put({raw:'{"invite":'})).status,400)
    assert.equal((await put({raw:'[1]'})).status,400)
    assert.equal((await call('GET',`/v1/rooms/${room}/invite`,{token})).status,405)
    assert.equal((await call('GET','/v1/rooms/abcdef/replies',{token})).status,404)
    assert.equal((await call('GET','/v1/nope')).status,404)
    assert.equal((await call('POST','/v1/rooms/ZZZZZZ/join')).status,404)
  })

  test('an unanswered claim lapses and a late reply is refused',async()=>{
    mock.timers.enable({apis:['Date'],now:1e12})
    const {call,room,token}=await made()
    await call('PUT',`/v1/rooms/${room}/invite`,{token,body:{invite:invite()}})
    const a=await (await call('POST',`/v1/rooms/${room}/join`)).json() as {ticket:string}
    mock.timers.setTime(1e12+LEASE+1)
    const b=await (await call('POST',`/v1/rooms/${room}/join`)).json() as {ticket:string}
    assert.notEqual(a.ticket,b.ticket)
    assert.deepEqual(await (await call('POST',`/v1/rooms/${room}/reply`,{body:{ticket:a.ticket,reply:reply()}})).json(),{error:'late'})
    assert.equal((await call('POST',`/v1/rooms/${room}/reply`,{body:{ticket:b.ticket,reply:reply()}})).status,200)
  })

  test('idle rooms expire on their alarm and close the host socket',async()=>{
    mock.timers.enable({apis:['Date'],now:1e12})
    const t=await made()
    const r=t.object(t.room)
    const ws=new Socket()
    r.ctx.acceptWebSocket(ws as never)
    mock.timers.setTime(1e12+IDLE/2)
    await r.alarm()
    assert.ok((await t.call('GET',`/v1/rooms/${t.room}/replies`,{token:t.token})).ok,'still alive')
    mock.timers.setTime(1e12+IDLE/2+IDLE+1)
    await r.alarm()
    assert.equal(ws.closed,4004)
    assert.equal((await t.call('POST',`/v1/rooms/${t.room}/join`)).status,404)
  })

  test('the host socket authenticates, then receives every reply',async()=>{
    const t=await made()
    const r=t.object(t.room)
    const bad=new Socket(),ws=new Socket()
    r.ctx.acceptWebSocket(bad as never)
    await r.webSocketMessage(bad as never,JSON.stringify({token:'nope'}))
    assert.equal(bad.closed,4001)
    await t.call('PUT',`/v1/rooms/${t.room}/invite`,{token:t.token,body:{invite:invite()}})
    const s=await (await t.call('POST',`/v1/rooms/${t.room}/join`)).json() as {ticket:string}
    await t.call('POST',`/v1/rooms/${t.room}/reply`,{body:{ticket:s.ticket,reply:reply()}})
    r.ctx.acceptWebSocket(ws as never)
    await r.webSocketMessage(ws as never,JSON.stringify({token:t.token}))
    assert.deepEqual(ws.sent.map(x=>JSON.parse(x)),[{n:1,reply:reply()}],'backlog on auth')
    await t.call('PUT',`/v1/rooms/${t.room}/invite`,{token:t.token,body:{invite:invite(2)}})
    const s2=await (await t.call('POST',`/v1/rooms/${t.room}/join`)).json() as {ticket:string}
    await t.call('POST',`/v1/rooms/${t.room}/reply`,{body:{ticket:s2.ticket,reply:reply(2)}})
    assert.deepEqual(JSON.parse(ws.sent[1]),{n:2,reply:reply(2)})
    assert.equal((await t.call('DELETE',`/v1/rooms/${t.room}`,{token:t.token})).status,204)
    assert.equal(ws.closed,4004)
  })

  test('room creation is strictly limited per address',async()=>{
    const t=setup()
    for(let i=0;i<10;i++)assert.equal((await t.call('POST','/v1/rooms')).status,201)
    assert.equal((await t.call('POST','/v1/rooms')).status,429)
    assert.equal((await t.call('POST','/v1/rooms',{ip:'203.0.113.5'})).status,201)
    const stored=[...t.meter().ctx.storage.m.keys()].join()
    assert.ok(!stored.includes('198.51.100.7'),'addresses are stored hashed')
  })

  test('the rate limit binding applies to every request',async()=>{
    const t=setup({LIMIT:{limit:async()=>({success:false})} as never})
    const r=await t.call('POST','/v1/rooms')
    assert.equal(r.status,429)
    assert.equal(r.headers.get('access-control-allow-origin'),ORIGIN)
  })
})

describe('ice',()=>{
  const turn={TURN_KEY_ID:'k1',TURN_KEY_API_TOKEN:'secret'}
  const answer={iceServers:[
    {urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:53']},
    {urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:3478?transport=tcp','turns:turn.cloudflare.com:5349?transport=tcp','turn:turn.cloudflare.com:80?transport=tcp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}
  ]}
  const cloudflare=(calls:string[],ok=true)=>{globalThis.fetch=(async(url:string|URL,init?:RequestInit)=>{
    calls.push(String(url))
    if(String(url).includes('/graphql'))return Response.json({data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:[{sum:{egressBytes:2e9}}]}]}}})
    assert.equal(new Headers(init?.headers).get('authorization'),'Bearer secret')
    return ok?Response.json(answer,{status:201}):new Response('no',{status:500})
  }) as typeof fetch}

  test('STUN only without TURN secrets, and nothing is fetched',async()=>{
    const calls:string[]=[]
    cloudflare(calls)
    const t=setup()
    assert.deepEqual(await (await t.call('POST','/v1/ice')).json(),{ice:STUN,relay:false})
    assert.equal(calls.length,0)
  })

  test('mints trimmed relay credentials',async()=>{
    const calls:string[]=[]
    cloudflare(calls)
    const t=setup(turn)
    const j=await (await t.call('POST','/v1/ice')).json() as {ice:{urls:string[];username?:string}[];relay:boolean}
    assert.ok(j.relay)
    assert.equal(calls[0],'https://rtc.live.cloudflare.com/v1/turn/keys/k1/credentials/generate-ice-servers')
    assert.deepEqual(j.ice,[
      {urls:['stun:stun.cloudflare.com:3478']},
      {urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:3478?transport=tcp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}
    ])
  })

  test('the budget is a hard stop and a failed mint is refunded',async()=>{
    const calls:string[]=[]
    cloudflare(calls,false)
    const t=setup({...turn,TURN_BUDGET_GB:'3',TURN_RESERVE_MB:'1000'})
    assert.equal((await (await t.call('POST','/v1/ice')).json() as {relay:boolean}).relay,false)
    const m=t.meter()
    assert.deepEqual(Object.values(await m.ctx.storage.get('days') as object),[0],'refunded')
    cloudflare(calls)
    const relays=[]
    for(let i=0;i<5;i++)relays.push((await (await t.call('POST','/v1/ice',{ip:`192.0.2.${i}`})).json() as {relay:boolean}).relay)
    assert.deepEqual(relays,[true,true,true,false,false])
    assert.equal(calls.length,4,'no mint once the budget is spent')
  })

  test('the budget covers a rolling 31 days',async()=>{
    mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-31T12:00:00Z')})
    const calls:string[]=[]
    cloudflare(calls)
    const t=setup({...turn,TURN_BUDGET_GB:'1',TURN_RESERVE_MB:'1000'})
    assert.ok((await (await t.call('POST','/v1/ice')).json() as {relay:boolean}).relay)
    mock.timers.setTime(Date.parse('2027-01-02T12:00:00Z'))
    assert.ok(!(await (await t.call('POST','/v1/ice',{ip:'192.0.2.1'})).json() as {relay:boolean}).relay,'a new calendar month does not reset it')
    mock.timers.setTime(Date.parse('2027-02-02T12:00:00Z'))
    assert.ok((await (await t.call('POST','/v1/ice',{ip:'192.0.2.2'})).json() as {relay:boolean}).relay)
  })

  test('with analytics, measured egress replaces finished reservations',async()=>{
    mock.timers.enable({apis:['Date'],now:1e12})
    const calls:string[]=[]
    cloudflare(calls)
    // 2 GB measured + 1 GB per live credential against a 4 GB budget.
    const t=setup({...turn,TURN_BUDGET_GB:'4',TURN_RESERVE_MB:'1000',TURN_TTL:'3600',CF_ACCOUNT_ID:'a',CF_ANALYTICS_TOKEN:'secret'})
    const relay=async(ip:string)=>(await (await t.call('POST','/v1/ice',{ip})).json() as {relay:boolean}).relay
    assert.deepEqual([await relay('192.0.2.1'),await relay('192.0.2.2'),await relay('192.0.2.3')],[true,true,false])
    assert.equal(calls.filter(c=>c.includes('graphql')).length,1,'usage is cached')
    mock.timers.setTime(1e12+3600e3+1)
    assert.ok(await relay('192.0.2.4'),'expired credentials count at their measured use')
  })

  test('relay credentials are limited per address',async()=>{
    cloudflare([])
    const t=setup(turn)
    const r=[]
    for(let i=0;i<11;i++)r.push((await (await t.call('POST','/v1/ice')).json() as {relay:boolean}).relay)
    assert.deepEqual(r,[...Array(10).fill(true),false])
  })
})
