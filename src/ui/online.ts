import { type MapId, Location } from '../locations'
import { CodeError } from '../net/code'
import type { Member } from '../net/ctl'
import { COLORS, Hosting } from '../net/hosting'
import { type Links, rtc } from '../net/link'
import { type Room, roomCode, SwitchboardError, switchboard } from '../net/switchboard'
import { type GuestApp, Visiting } from '../net/visiting'
import type { Play } from '../play'
import { type FieldSave, SAVE_SCHEMA } from '../sim/record'
import { esc } from './icons'
import { paintBox } from './library'
import { action, sheet } from './menu'
import { COPY, roster, type Tag, Tags } from './roster'

const tick=()=>new Promise<void>(r=>requestAnimationFrame(()=>setTimeout(r,0)))

function why(e:unknown){
  if(e instanceof CodeError)return COPY[e.why]
  if(e instanceof SwitchboardError)return e.why==='full'?COPY.full:e.why==='gone'?'That room code isn’t open. Check it with the host.':
    e.why==='wait'?'The host is letting someone else in. Try again in a moment.':e.why==='slow'?'Too many tries. Wait a minute and try again.':
    'Couldn’t reach the room service. Use an invite code instead.'
  const m=(e as Error)?.message
  return m==='expired'?COPY.expired:m==='full'?COPY.full:COPY.failed
}

function farewell(why:string,live:boolean){
  if(why==='leave')return ''
  if(why==='end')return COPY.ended
  if(why==='kick')return COPY.kicked
  if(why==='full')return COPY.full
  if(why==='version')return COPY.version
  return live&&why!=='failed'?COPY.lost:COPY.failed
}

// The Online sheet and the session behind it: at most one Hosting or Visiting.
// Nothing here makes an RTCPeerConnection or a request until Host or Join is clicked.
export class Online{
  tab:'host'|'join'='host'
  hosting?:Hosting
  visiting?:Visiting
  hosted?:Location
  invite=''
  link=''
  reply=''
  paste=''
  room?:Room
  line=''
  warn=''
  over=''
  busy=false
  ended=false
  readonly tags=new Tags()
  private mirror?:Location
  private entered=false
  private seen=new Map<number,string>()
  private shape=''
  private watch?:()=>void
  private abort?:AbortController
  private ice?:Promise<RTCIceServer[]|undefined>
  constructor(readonly a:Play){
    addEventListener('pagehide',()=>{
      this.visiting?.leave()
      this.hosting?.close()
    })
    document.addEventListener('visibilitychange',()=>this.hosting?.away(document.hidden))
  }
  get guest(){return !!this.visiting}
  get on(){return !!this.hosting||!!this.visiting}
  get status(){return (this.hosting??this.visiting)?.status}

  // With the switchboard, ICE may include a TURN relay.
  private links():Links|undefined{
    const sb=switchboard
    if(!sb)return
    return rtc({ice:()=>{
      this.ice??=sb.ice()
      return this.ice
    }})
  }
  private paint(){
    this.shape=''
    if(this.a.screen==='online')this.a.paint()
  }
  open(code=''){
    if(code&&!this.on){
      this.tab='join'
      this.paste=code
    }
    this.a.open('online')
  }
  command(cmd:string,value:string){
    switch(cmd){
      case 'net-tab':
        if(!this.on)this.tab=value==='join'?'join':'host'
        this.line=this.warn=''
        this.paint()
        break
      case 'net-host':void this.host();break
      case 'net-invite':void this.offer();break
      case 'net-connect':void this.connect();break
      case 'net-join':void this.join();break
      case 'net-copy':void this.copy(value);break
      case 'net-kick':this.hosting?.kick(Number(value));break
      case 'net-end':this.end();break
      case 'net-leave':this.visiting?.leave();break
      case 'net-keep':this.keep();break
      case 'net-title':
        this.close()
        this.a.show('home')
        break
    }
  }
  field(el:HTMLInputElement|HTMLTextAreaElement){
    const f=el.dataset.field
    if(!f)return false
    if(f==='name'){
      const p=this.a.runtime.prefs
      p.name=el.value.slice(0,16)
      this.a.remember()
      this.looked()
    }
    else this.paste=el.value
    return true
  }
  // The name or look changed: tell the session.
  looked(){
    const {a}=this
    if(this.hosting)a.scene.looks[0]=a.look
    this.visiting?.look(a.name,a.look)
  }

  private async host(){
    const {a}=this
    if(this.busy||this.visiting)return
    this.busy=true
    this.line=this.warn=''
    if(a.cover){
      await a.travel(a.choice)
      a.open('online')
    }
    if(a.paired){
      a.paired=false
      a.scene.timeline.split(false)
    }
    this.hosting??=new Hosting(a,this.links())
    this.hosted=a.scene
    this.busy=false
    if(switchboard)await this.lobby()
    else await this.offer()
  }
  private async offer(){
    const h=this.hosting
    if(!h||this.busy)return
    this.busy=true
    this.paint()
    try{
      const {code,link,srflx}=await h.invite()
      this.invite=code
      this.link=link
      this.warn=srflx?'':COPY.srflx
    }catch(e){this.line=why(e)}
    this.busy=false
    this.paint()
  }
  private async lobby(){
    const sb=switchboard,h=this.hosting
    if(!sb||!h)return
    this.busy=true
    this.paint()
    try{
      const room=await sb.host()
      this.room=room
      await this.post()
      this.watch=sb.watch(room,(_,reply)=>void this.answer(reply),()=>{
        this.room=undefined
        this.paint()
      })
    }catch(e){this.line=why(e)}
    this.busy=false
    this.paint()
  }
  // Each room invite is answered once, so a fresh one goes up after every reply.
  private async post(){
    const sb=switchboard,h=this.hosting,room=this.room
    if(!sb||!h||!room)return
    const {code,srflx}=await h.invite()
    this.warn=srflx?'':COPY.srflx
    await sb.offer(room,code)
  }
  private async answer(reply:string){
    const h=this.hosting
    if(!h)return
    try{await h.connect(reply)}catch(e){this.line=why(e)}
    if(h.status.members.length<4)await this.post().catch(e=>{this.line=why(e)})
    else this.shut()
    this.paint()
  }
  private shut(){
    this.watch?.()
    this.watch=undefined
    if(this.room)void switchboard?.close(this.room)
    this.room=undefined
  }
  private async connect(){
    const h=this.hosting,text=this.paste.trim()
    if(!h||!text||this.busy)return
    this.busy=true
    this.line=''
    this.paint()
    try{
      await h.connect(text)
      this.paste=this.invite=this.link=''
    }catch(e){this.line=why(e)}
    this.busy=false
    this.paint()
  }
  private end(){
    this.shut()
    this.hosting?.close()
    this.hosting=this.hosted=undefined
    this.invite=this.link=this.line=this.warn=''
    this.tags.clear()
    delete document.body.dataset.net
    this.paint()
  }

  private async join(){
    const text=this.paste.trim()
    if(!text||this.busy||this.on)return
    this.busy=true
    this.line=this.warn=''
    this.ended=false
    this.over=''
    const v=new Visiting(this.app(),this.links())
    this.visiting=v
    v.on.end=w=>this.gone(v,w)
    this.paint()
    const sb=switchboard,room=sb&&roomCode(text)
    try{
      if(sb&&room){
        this.abort=new AbortController()
        const seat=await sb.join(room,this.abort.signal)
        const {reply,srflx}=await v.join(seat.invite)
        await sb.reply(room,seat,reply)
        this.warn=srflx?'':COPY.srflx
      }else{
        const {reply,srflx}=await v.join(text)
        this.reply=reply
        this.warn=srflx?'':COPY.srflx
      }
      this.line=COPY.waiting
    }catch(e){
      this.visiting=undefined
      v.leave()
      this.line=why(e)
    }
    this.busy=false
    this.paint()
  }
  private gone(v:Visiting,w:string){
    if(v!==this.visiting)return
    this.abort?.abort()
    const text=farewell(w,this.entered)
    if(!this.entered){
      this.close()
      this.line=text
      this.paint()
      return
    }
    this.ended=true
    this.over=text
    delete document.body.dataset.net
    this.tags.clear()
    this.a.scene.stopInput()
    if(this.a.screen==='online')this.paint()
    else this.a.open('online')
  }
  // Drops the guest session and its mirror world.
  close(){
    const {a}=this,m=this.mirror
    this.visiting=undefined
    this.mirror=undefined
    this.entered=this.ended=false
    this.reply=this.over=''
    this.seen.clear()
    this.tags.clear()
    delete document.body.dataset.net
    if(m){
      if(a.scene===m)a.scene=a.runtime.get(a.choice)
      m.dispose()
    }
  }
  copySave():FieldSave|undefined{
    const v=this.visiting,s=v?.scene
    if(!v||!s)return
    return {schema:SAVE_SCHEMA,map:s.id,time:Date.now(),data:v.copy()}
  }
  private keep(){
    const save=this.copySave()
    this.close()
    if(!save)return this.a.show('home')
    this.a.choice=save.map
    this.a.load(save)
  }
  private async copy(what:string){
    const text=what==='room'?this.room?.room:what==='link'?this.link:what==='reply'?this.reply:this.invite
    if(!text)return
    try{
      await navigator.clipboard.writeText(text)
      this.a.note(COPY.copied)
    }catch{
      const box=document.querySelector<HTMLTextAreaElement>(`#menu textarea[data-code=${what==='reply'?'reply':'invite'}]`)
      box?.focus()
      box?.select()
      this.a.note(COPY.fallback)
    }
  }

  private app():GuestApp{
    const {a}=this
    return {
      build:async(map:MapId,mirror)=>{
        await tick()
        const s=new Location(map,a.runtime.o,a.runtime.audio,false,mirror)
        s.bay.actors.gore=a.runtime.prefs.gore
        a.runtime.attach(s)
        this.mirror=s
        return s
      },
      get name(){return a.name},
      get look(){return a.look},
      notify:t=>a.note(t),
      onChange:()=>this.changed(),
      loading:on=>{
        if(!on)return
        a.message='Joining the host’s world…'
        a.show('loading')
      },
      draw:(scene,dt,take)=>{
        const s=scene as Location
        if(a.scene!==s)return
        if(a.screen==='photo')a.runtime.draw(s,'photo',dt)
        else a.runtime.draw(s,a.screen==='game'?'play':'pause',dt,take)
      },
      drop:scene=>{
        const s=scene as Location
        if(a.scene===s)a.scene=a.runtime.get(a.choice)
        s.dispose()
      }
    }
  }
  // Called by Hosting and Visiting whenever the session changes.
  changed(){
    const {a}=this,v=this.visiting,st=this.status
    if(st?.link==='live')document.body.dataset.net=this.hosting?'host':'guest'
    else delete document.body.dataset.net
    if(v&&st?.link==='live'&&v.scene&&a.scene!==v.scene&&!this.ended){
      a.scene=v.scene as Location
      this.entered=true
      this.line=''
      a.show('game')
    }
    if(v&&st)this.toasts(st.members,st.seat)
    const shape=JSON.stringify([st?.link,st?.mode,st?.members.map(m=>[m.seat,m.name,m.away])])
    if(shape!==this.shape&&a.screen==='online'){
      a.paint()
      this.shape=shape
    }
  }
  // Hosting toasts its own joins and leaves; a guest learns them from the roster.
  private toasts(members:Member[],self:number){
    const now=new Map(members.map(m=>[m.seat,m.name]))
    if(this.seen.size){
      for(const [seat,name] of now)if(!this.seen.has(seat)&&seat!==self)this.toast(`${name} joined`)
      for(const [seat,name] of this.seen)if(!now.has(seat)&&seat!==self)this.toast(`${name} left`)
    }
    this.seen=now
  }
  toast(text:string){
    this.a.note(text)
    this.a.runtime.audio.ui(/ joined$/.test(text)?'enter':/ (left|lost connection)$/.test(text)?'back':'tick')
  }

  // Before each draw: follow the host's scene, then place nameplates.
  frame(){
    const {a}=this,h=this.hosting
    if(h&&this.hosted!==a.scene){
      h.attach(a.scene)
      h.rekey('map')
      this.hosted=a.scene
    }
  }
  plates(){
    const {a}=this,st=this.status,s=a.scene
    if(st?.link!=='live'||this.ended){
      this.tags.update([],a.runtime.o.camera,s.bay,false)
      return
    }
    const v=this.visiting,tags:Tag[]=[]
    for(const m of st.members){
      if(m.seat===st.seat)continue
      const i=v?(v.mirror?.swap(m.seat)??-1):m.seat
      const p=s.timeline.seats[i]?.player
      if(p)tags.push({seat:m.seat,name:m.name,color:m.color||COLORS[m.seat],player:p})
    }
    this.tags.update(tags,a.runtime.o.camera,s.bay,a.screen==='game'&&!a.noHud)
  }
}

function stage(label:string,body:string){
  return `<div class="net-step"><h3>${label}</h3>${body}</div>`
}
const box=(attr:string,value:string,place='')=>`<textarea ${attr} rows="3" spellcheck="false" autocomplete="off" placeholder="${place}">${esc(value)}</textarea>`

export function online(a:Play){
  const o=a.online,p=a.runtime.prefs,h=o.hosting,v=o.visiting,st=o.status,live=st?.link==='live'
  const me=`<div class="net-me"><label><span>Your name</span><input type="text" data-field="name" maxlength="16" value="${esc(p.name)}" placeholder="Player" autocomplete="off" spellcheck="false"></label>
    <div class="switches">${action('avatar','Foreman','',p.avatar==='foreman'?'chosen':'','foreman')+action('avatar','Accountant','',p.avatar==='auditor'?'chosen':'','auditor')}</div>
    ${paintBox(a,true)}</div>`
  const tabs=o.on?'':`<nav class="switches net-tabs">${action('net-tab','Host','',o.tab==='host'?'chosen':'','host')+action('net-tab','Join','',o.tab==='join'?'chosen':'','join')}</nav>`
  let body=''
  let foot=''
  if(v&&o.ended){
    body=`${o.over?`<p class="net-line">${esc(o.over)}</p>`:''}`
    foot=`${action('net-title',COPY.back,'home')}<span class="grow"></span>${action('quicksave','Save a copy','save')}${action('net-keep',COPY.keep,'check','primary')}`
  }else if(h||(!v&&o.tab==='host')){
    const guests=(st?.members.length??1)-1
    if(!h)body=action('net-host',COPY.host,'pair','primary wide')
    else{
      if(o.room)body+=stage('Room code',`<div class="net-room"><strong class="type">${o.room.room}</strong>${action('net-copy','Copy code','files','','room')}</div><p class="dim">Friends type this code in Join.</p>`)
      if(o.invite)body+=stage(COPY.hostInvite,`${box('data-code="invite" readonly',o.invite)}<div class="row">${action('net-copy','Copy invite','files','','invite')}${action('net-copy','Copy link','pin','','link')}</div>`)+
        stage(COPY.hostReply,`${box('data-field="reply"',o.paste,'fm1.…')}<div class="row">${action('net-connect',COPY.connect,'check','primary')}</div>`)
      else if(guests<3)body+=action('net-invite',switchboard?'Make an invite code':'Invite another friend','plus',o.busy?'':'wide')
    }
    if(h)foot=`<span class="grow"></span>${action('net-end','End session','close','danger')}`
  }else{
    const label=switchboard?'Type the room code or paste the host’s invite':COPY.joinInvite
    if(!v)body=stage(label,`${box('data-field="invite"',o.paste,'fm1.…')}<div class="row">${action('net-join',COPY.join,'arrow','primary')}</div>`)
    else if(o.reply&&!live)body=stage(COPY.joinReply,`${box('data-code="reply" readonly',o.reply)}<div class="row">${action('net-copy','Copy reply','files','','reply')}</div>`)
    if(v)foot=`<span class="grow"></span>${action('net-leave','Leave','close','danger')}`
  }
  const note=[o.busy?'<p class="net-line">Working…</p>':'',o.line?`<p class="net-line">${esc(o.line)}</p>`:'',o.warn?`<p class="net-line warn">${esc(o.warn)}</p>`:''].join('')
  const fine=switchboard?'Online play connects your browsers directly when it can, and through a Cloudflare relay when it can’t. Your IP address is shared with the people you play with.':COPY.fine
  return sheet(COPY.title,`<div class="scroller net">
    <p>${COPY.intro}</p>${me}${tabs}${body}${note}
    ${st&&!o.ended?roster(st.members,st.seat,!!h):''}
    <p class="sheet-foot dim">${fine}</p></div>
    ${foot?`<div class="sheet-foot row">${foot}</div>`:''}`,'net-sheet')
}
