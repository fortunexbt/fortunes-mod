import { fail, json, random, same, type Json } from './http'

export const IDLE=600e3,LEASE=60e3,GUESTS=3,INVITES=12,SOCKETS=2

type Seat={n:number;reply:string}
type Data={token:string;at:number;n:number;invite?:string;claim?:{ticket:string;until:number};replies:Seat[]}

// One room per code. The host posts one invite per guest, because each
// RTCPeerConnection offer can be answered once; a guest claims the current
// invite, and its reply goes back to the host under the same number.
export class Room{
  data?:Data|null
  constructor(readonly ctx:DurableObjectState,readonly env:unknown){}

  async load(){
    if(this.data===undefined)this.data=(await this.ctx.storage.get<Data>('room'))??null
    return this.data
  }

  async save(d:Data){
    d.at=Date.now()
    this.data=d
    await this.ctx.storage.put('room',d)
    await this.ctx.storage.setAlarm(d.at+IDLE)
  }

  async fetch(req:Request):Promise<Response>{
    const url=new URL(req.url),op=url.pathname.split('/')[4]??''
    if(url.pathname==='/make')return this.make()
    const d=await this.load()
    if(!d)return fail(404,'gone')
    const host=(t?:string)=>!!t&&same(t,d.token)
    const auth=req.headers.get('authorization')?.slice(7)
    if(op==='join')return this.join(d)
    if(op==='reply'){
      const b=await req.json<Json>()
      return this.reply(d,b.ticket as string,b.reply as string)
    }
    if(op==='ws')return this.socket(req)
    if(!host(auth))return fail(401,'token')
    if(op==='invite')return this.invite(d,(await req.json<Json>()).invite as string)
    if(op==='replies'){
      const after=Number(url.searchParams.get('after'))||0
      await this.save(d)
      return json(200,{replies:d.replies.filter(r=>r.n>after),guests:d.replies.length})
    }
    if(op===''&&req.method==='DELETE'){await this.end();return json(204)}
    return fail(404,'route')
  }

  async make(){
    if(await this.load())return fail(409,'taken')
    const d:Data={token:random(18),at:0,n:0,replies:[]}
    await this.save(d)
    return json(201,{token:d.token})
  }

  async invite(d:Data,code:string){
    if(d.replies.length>=GUESTS)return fail(409,'full')
    if(d.n>=INVITES)return fail(409,'spent')
    d.n++
    d.invite=code
    d.claim=undefined
    await this.save(d)
    return json(200,{n:d.n})
  }

  async join(d:Data){
    const now=Date.now()
    if(d.replies.length>=GUESTS)return fail(410,'full')
    if(!d.invite||d.claim&&d.claim.until>now)return fail(409,'wait')
    d.claim={ticket:random(18),until:now+LEASE}
    await this.save(d)
    return json(200,{n:d.n,invite:d.invite,ticket:d.claim.ticket})
  }

  async reply(d:Data,ticket:string,code:string){
    if(!d.claim||!same(ticket,d.claim.ticket)||d.claim.until<Date.now())return fail(409,'late')
    const seat={n:d.n,reply:code}
    d.replies.push(seat)
    d.invite=d.claim=undefined
    await this.save(d)
    for(const ws of this.ctx.getWebSockets())if(ws.deserializeAttachment())ws.send(JSON.stringify(seat))
    return json(200,{n:seat.n})
  }

  socket(req:Request){
    if(req.headers.get('upgrade')!=='websocket')return fail(426,'upgrade')
    if(this.ctx.getWebSockets().length>=SOCKETS)return fail(429,'slow')
    const [client,server]=Object.values(new WebSocketPair())
    // Hibernation keeps an idle host socket from billing Durable Object time.
    this.ctx.acceptWebSocket(server)
    return new Response(null,{status:101,webSocket:client})
  }

  async webSocketMessage(ws:WebSocket,msg:string|ArrayBuffer){
    if(ws.deserializeAttachment())return
    const d=await this.load()
    let token=''
    try{if(typeof msg==='string'&&msg.length<200)token=String(JSON.parse(msg).token??'')}catch{}
    if(!d||!same(token,d.token)){ws.close(4001,'token');return}
    ws.serializeAttachment(1)
    for(const seat of d.replies)ws.send(JSON.stringify(seat))
  }

  async webSocketClose(ws:WebSocket){try{ws.close()}catch{}}

  async alarm(){
    const d=await this.load()
    if(d&&Date.now()<d.at+IDLE){await this.ctx.storage.setAlarm(d.at+IDLE);return}
    await this.end()
  }

  async end(){
    for(const ws of this.ctx.getWebSockets())ws.close(4004,'gone')
    this.data=null
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }
}
