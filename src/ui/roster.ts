import { type PerspectiveCamera, Vector3 } from 'three'
import type { Member } from '../net/ctl'
import type { Bay } from '../sim/bay'
import type { Explorer } from '../sim/explorer'
import { esc } from './icons'

// Appendix A. How each Play.command case behaves on a guest.
export const GUEST_COMMANDS:Record<string,'local'|'deed'|'copy'|'host'|'rewind'>={}
const classes:[string,'local'|'deed'|'copy'|'host'|'rewind'][]=[
  ['back accept start home pause resume guide credits options inventory category color map hud fold snap flashlight mute defaults quality fullscreen avatar outfit saves delete export-slot open-design download-draft export-design delete-design photo online','local'],
  ['spawn again emitter tool copy repair place-design stunt horn cockpit regroup flight','deed'],
  ['quicksave export','copy'],
  ['join solo couch places world jump tests chapter courses course-list lay add-gate remove-gate finish-course end-course race export-course delete-course import-course trial leave retry reset workshop slow hour quickload load import','host'],
  ['undo review','rewind']
]
for(const [list,c] of classes)for(const cmd of list.split(' '))GUEST_COMMANDS[cmd]=c

export const COPY={
  title:'Play online',
  intro:'Play in one world with up to three friends. One person hosts and sends an invite; each friend sends back a reply.',
  fine:'Online play connects your browsers directly. To find each other, they ask a free public STUN server (Google or Cloudflare) for your public address, and your IP address is shared with the people you play with. There is no relay server, so some networks, such as many offices, schools and mobile hotspots, can\'t connect.',
  host:'Host this world',hostInvite:'Send this invite to a friend',hostReply:'Paste their reply here',connect:'Connect',
  join:'Join',joinInvite:'Paste the host\'s invite',joinReply:'Send this reply back to the host',
  waiting:'Waiting for the host to connect…',copied:'Copied',fallback:'Selected. Press Ctrl+C (⌘C on Mac) to copy.',
  srflx:'Couldn\'t find your public address. Joining will only work on the same network.',
  failed:'Couldn\'t connect. One of your networks may block direct connections. Try another network, or play on the same Wi-Fi.',
  reply:'That\'s a reply, not an invite.',invite:'That\'s an invite. Paste it into Join.',
  version:'This code is from a different version of the game. Both players need the same version.',
  broken:'That code looks incomplete. Copy all of it.',expired:'This invite expired. Make a new one.',full:'This world is full (4 players).',
  paused:'The host paused',ended:'The host ended the session.',lost:'Lost connection to the host.',kicked:'The host removed you from this session.',
  keep:'Keep this world',back:'Back to title',hostOnly:'Only the host can do that',rewindOnly:'Only the host can rewind',couch:'Split screen is off while online'
}

export const pingClass=(ms:number)=>ms<60?'good':ms<=120?'fair':'poor'

export function roster(members:Member[],self:number,host:boolean){
  if(!members.length)return ''
  return `<ul id="roster">${members.map(m=>`<li data-seat="${m.seat}" data-ping="${m.ping}" style="--seat:${m.color}">
    <i></i><span class="grow">${esc(m.name)}${m.seat===self?' <small>you</small>':''}${m.away?' <small>away</small>':''}</span>
    ${m.seat?`<small class="ping ${pingClass(m.ping)}">${m.ping} ms</small>`:'<small>host</small>'}
    ${host&&m.seat?`<button type="button" class="rect" data-cmd="net-kick" data-value="${m.seat}">Remove</button>`:''}
  </li>`).join('')}</ul>`
}

export type Tag={seat:number;name:string;color:string;player:Explorer}

const at=new Vector3(),to=new Vector3()

// Seat-coloured name labels over remote players (section 6).
export class Tags{
  private root?:HTMLElement
  private nodes=new Map<number,HTMLElement>()
  private hidden=new Set<number>()
  private turn=0
  update(tags:Tag[],camera:PerspectiveCamera,bay:Bay,on:boolean){
    if(!this.root){
      if(!tags.length)return
      this.root=document.createElement('div')
      this.root.id='tags'
      document.body.append(this.root)
    }
    const live=new Set<number>()
    // A few occlusion rays per frame; each tag is checked in turn.
    const rays=new Set(tags.length?[0,1,2].map(i=>tags[(this.turn+i)%tags.length].seat):[])
    this.turn++
    for(const t of tags){
      live.add(t.seat)
      let n=this.nodes.get(t.seat)
      if(!n){
        n=document.createElement('div')
        n.className='tag'
        n.dataset.seat=String(t.seat)
        this.root.append(n)
        this.nodes.set(t.seat,n)
      }
      if(n.textContent!==t.name)n.textContent=t.name
      n.style.setProperty('--seat',t.color)
      at.copy(t.player.eye).y+=.45
      const d=at.distanceTo(camera.position)
      if(rays.has(t.seat)){
        to.subVectors(at,camera.position).normalize()
        const hit=bay.cast(camera.position,to,d,t.player.body)
        if(hit&&hit.distance<d-.6)this.hidden.add(t.seat)
        else this.hidden.delete(t.seat)
      }
      to.copy(at).project(camera)
      const show=on&&to.z<1&&Math.abs(to.x)<1.05&&Math.abs(to.y)<1.05&&!this.hidden.has(t.seat)
      n.hidden=!show
      if(!show)continue
      n.style.opacity=String(d<=15?1:Math.max(.4,1-(d-15)/45*.6))
      n.style.transform=`translate(${(to.x+1)*50}vw,${(1-to.y)*50}vh) translate(-50%,-100%)`
    }
    for(const [seat,n] of this.nodes)if(!live.has(seat)){
      n.remove()
      this.nodes.delete(seat)
      this.hidden.delete(seat)
    }
  }
  clear(){
    this.root?.remove()
    this.root=undefined
    this.nodes.clear()
    this.hidden.clear()
  }
}
