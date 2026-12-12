import { Vector3 } from 'three'
import { controlSeat } from '../sim/driver'
import { driveable, mechanism, parts } from '../sim/catalog'
import { device, emitters } from '../sim/chaos'
import { tools } from '../sim/hand'
import { clamp } from '../sim/kit'
import type { Play } from '../play'
import { lineTime } from '../sim/routes'
import { touchHints } from './guidance'
import { icon, key } from './icons'

const word=(n:HTMLElement,s:string)=>{if(n.textContent!==s)n.textContent=s}
const show=(n:HTMLElement,on:boolean)=>{if(n.hidden===on)n.hidden=!on}
const direction=new Vector3()
const hex=(n:number)=>`#${n.toString(16).padStart(6,'0')}`
const shortcut=(code:string,label:string)=>`<span>${key(code)} ${label}</span>`

function prompt(a:Play){
  const {hand:h,player}=a.scene
  if(player.tumbling)return `${key('WASD')} Roll  ${key('Space')} Kick  ${key(a.paired?'N':'K')} Get up`
  if(player.fleet.driver)return `${key('E')} Exit  ${key('V')} Camera  ${key('R')} Right vehicle  ${key('C')} Horn`
  if(h.stamp)return `${key('Click')} Place ${key('F')} Fix ${key('R')} Turn ${key('G')} Grid ${key('Right')} Cancel`
  if(h.held)return `${key('F')} Throw ${key('Right')} Freeze ${key('Wheel')} Reach ${key('R')} Rotate`
  if(h.pin)return `Pick the second point ${key('Esc')} Cancel`
  const p=h.interaction
  if(p){
    const id=p.spec.item
    const action=driveable(id)||controlSeat(a.scene.bay,p)?'Drive':device(id)?(p.powered?'Cancel countdown':'Start countdown'):
      p.spec.human?h.personAction(p):id==='printer'?'Print':id==='toilet'?'Flush':
      id==='billiards'?p.powered?'Break':'Rack balls':id==='poolBall'?'Strike':id==='football'?'Kick':id==='vending'?'Buy soda':
      id==='soda'?'Open':id==='typewriter'?'Type':id==='hopper'?'Bounce':id==='standee'?'Tip over':
      mechanism(id)||['horse','deskFan','beacon','angleLamp','globe','turntable','watercooler'].includes(id)?(p.powered?'Turn off':'Turn on'):'Use'
    const hint=p===h.hover?.piece&&h.tool.id==='lift'?` ${key('F')} Throw`:''
    return `${key('E')} ${action}${hint}`
  }
  if(h.tool.id==='lift'){
    if(h.hover?.piece)return `${key('Hold')} Lift  ${key('F')} Throw  ${key('Right')} ${h.hover.piece.body.isFixed()?'Unpin':'Pin'}`
    if(h.hover)return `${key('Hold')} Grapple`
  }
  return ''
}

export class Hud {
  private root:HTMLElement
  private lastHint=''
  private lastTool=''
  private rideStart=0
  private lastRide=0
  private lastPrompt=''
  private next=0
  private lastFps=0
  private toolTime=0
  private place=''
  private until=0
  private elements:Record<string,HTMLElement>={}

  constructor(){
    const root=document.getElementById('hud')
    if(!root)throw new Error('Missing HUD element')
    this.root=root
    this.root.innerHTML=`<div id="aim"><i></i><b></b></div>
      <div id="status-left"><strong id="zone"></strong><small id="district"></small></div>
      <div id="challenge"><div class="row"><strong class="grow" id="objective"></strong><span id="time" class="type"></span></div>
        <div class="row"><p id="task" class="grow"></p><b id="score" class="type"></b></div>
        <p id="help"></p>
      </div>
      <div id="gate"><span id="gate-arrow">▲</span><strong id="gate-distance"></strong></div>
      <div id="stats" class="type"></div>
      <div id="modes" class="type"></div>
      <div id="reverse"><b>REWIND</b><div><i id="rewind-fill"></i></div></div>
      <div id="target"><div id="part"><span id="part-name"></span><b id="snap">${icon('grid')} Grid on</b></div><div id="hint"></div></div>
      <div id="station"><div class="instrument"><span id="tool-icon"></span><span><strong id="tool-title"></strong><small id="tool-info"></small></span></div>
        <div id="shortcuts">${shortcut('Q','Spawn')}${shortcut('Y','Workshop')}${shortcut('M','Map')}${shortcut('Z','Rewind')}</div>
      </div>
      <div id="speed"><div><strong id="kmh">0</strong><small>km/h</small></div><i></i></div>
      <div id="palette">${tools.map((t,i)=>`<div>${icon(t.id)}${i+1}</div>`).join('')}</div>
      <div id="assist"></div>
      <div id="grab-hint">Drag to look · Esc to pause</div>`
    for(const node of this.root.querySelectorAll<HTMLElement>('[id]'))this.elements[node.id]=node
    this.root.hidden=true
  }

  notifyTool(){
    this.toolTime=performance.now()+1450
    this.next=0
  }

  refresh(){
    this.place=this.lastPrompt=this.lastTool=this.lastHint=''
    this.next=0
    this.elements.assist.textContent=''
    this.elements.hint.textContent=''
  }
  private target(a:Play,now:number){
    const {hand:h,player,bay}=a.scene
    const e=this.elements
    const hints=a.runtime.prefs.guidance
    let label=''
    const p=h.held??(h.hover&&h.hover.distance<16?h.hover.piece:undefined)
    if(h.stamp)label=h.stamp.design?.name??parts[h.stamp.item].label
    else if(p&&!player.fleet.driver&&!p.spec.item.startsWith('shard')){
      const {item,human,cue}=p.spec
      label=human?parts[human.job].label:parts[item].label
      if(p.body.isFixed()&&item!=='structure')label+=' · Pinned'
      if(cue!=null)label+=` · ${Math.max(0,cue-bay.time).toFixed(1)}s`
    }
    word(e['part-name'],label)
    show(e.snap,!!h.stamp&&h.snap)
    show(e.part,!!label)
    if(player.fleet.driver!==this.lastRide){
      this.lastRide=player.fleet.driver
      this.rideStart=now
    }
    e.target.classList.toggle('wide-view',!!player.fleet.driver||player.tumbling||a.runtime.prefs.thirdPerson)
    const recent=!player.fleet.driver||now-this.rideStart<4700
    const hint=hints&&recent&&!a.input.touch?prompt(a):''
    if(this.lastPrompt!==hint){e.hint.innerHTML=hint;this.lastPrompt=hint}
    show(e.hint,!!hint)
    show(e.target,!!label||!!hint)
  }
  private tool(a:Play,now:number){
    const {player,hand:h}=a.scene
    const ride=player.fleet.current
    const e=this.elements
    const stamp=h.stamp,color=hex(h.color)
    const title=player.tumbling?'Ragdoll':ride?parts[ride.p.spec.item].label:stamp?stamp.design?.name??parts[stamp.item].label:h.tool.id==='arc'?emitters[h.flavor].name:h.tool.label
    const info=player.tumbling?(a.paired?'N to get up':'K to get up'):ride?(ride.p.fork?'Space raise · Ctrl lower · F tip':ride.p.spec.item==='jet'||ride.machine?.lift?'Space climb · Ctrl descend · G brake':'Shift boost · Space brake'):stamp?'Placement':player.flying?'Free flight':player.swimming?'Swimming':`Tool ${h.active+1}`
    const code=title+info+color
    if(this.lastTool!==code){
      this.lastTool=code
      this.root.style.setProperty('--beam',stamp?'#ffcd44':color)
      e['tool-icon'].innerHTML=icon(player.tumbling?'pose':ride?'drive':stamp?'cube':h.tool.id)
      word(e['tool-title'],title)
      word(e['tool-info'],info)
      Array.from(e.palette.children).forEach((el,i)=>{el.classList.toggle('selected',i===h.active)})
    }
    const switched=!a.input.touch&&!stamp&&!ride&&!player.tumbling&&!a.scene.trials.current&&now<this.toolTime
    show(e.palette,switched)
    show(e.station,!a.input.touch&&!player.tumbling)
    show(e.shortcuts,a.runtime.prefs.guidance&&!a.scene.trials.current)
    const hint=switched&&a.runtime.prefs.guidance?(h.tool.id==='arc'?emitters[h.flavor].description:h.tool.description):''
    if(this.lastHint!==hint){word(e.assist,hint);this.lastHint=hint}
    show(e.assist,!!hint)
    show(e.speed,!!ride)
    if(ride){
      word(e.kmh,String(Math.round(ride.speed*3.6)))
      e.speed.style.setProperty('--load',String(clamp(ride.rpm,0,1)))
    }
  }
  private trial(a:Play){
    const {trials:t}=a.scene,trial=t.current
    const e=this.elements
    show(e.challenge,!!trial)
    if(!trial){show(e.gate,false);return}
    word(e.objective,trial.name)
    word(e.time,lineTime(t.scoreTime))
    word(e.task,trial.goal)
    word(e.score,trial.total>1?`${t.score} / ${trial.total}`:'')
    e.challenge.classList.toggle('running',!t.waiting)
    word(e.help,a.input.touch?touchHints[trial.id]:trial.hint)
    show(e.help,t.waiting||!a.input.touch&&t.scoreTime<8&&a.runtime.prefs.guidance)
    const cam=a.runtime.o.camera
    const dist=cam.position.distanceTo(t.goal)
    direction.copy(t.goal).applyMatrix4(cam.matrixWorldInverse)
    const back=direction.z>=0
    const x=direction.x,y=direction.y
    direction.applyMatrix4(cam.projectionMatrix)
    const guide=back||Math.abs(direction.x)>.84||Math.abs(direction.y)>.75
    show(e.gate,guide&&dist>1.3)
    if(guide){
      const theta=back?Math.atan2(-.15,x||.1):Math.atan2(-y,x)
      e.gate.style.transform=`translate(-50%, -50%) translate(${Math.cos(theta)*38}vw,${Math.sin(theta)*31}vh)`
      e['gate-arrow'].style.transform=`rotate(${theta+Math.PI/2}rad)`
      word(e['gate-distance'],`${Math.round(dist)} m`)
    }
  }
  update(a:Play,now:number){
    const {o,prefs,fps,slow,flashlight}=a.runtime
    const scene=a.scene
    const {hand:h,timeline:t,player}=scene
    const e=this.elements
    const live=a.screen==='game'&&!a.noHud
    show(this.root,live)
    if(!live)return
    show(e.aim,!player.fleet.driver&&!player.tumbling&&!t.active)
    e.aim.classList.toggle('grip',!!h.held)
    e.aim.classList.toggle('ready',!!h.hover?.piece)
    const charge=Math.max(0,h.charge)
    e.aim.style.setProperty('--charge',`${charge*360}deg`)
    e.aim.style.setProperty('--wide',String(1+charge*.71+Math.min(1,h.flash)*.45))
    if(now<this.next)return
    this.next=now+48
    const place=scene.area
    if(place!==this.place){
      word(e.zone,place)
      word(e.district,place===scene.name?'':scene.name)
      this.place=place
      this.until=now+3900
    }
    show(e['status-left'],now<this.until&&!scene.trials.current)
    show(e.reverse,t.active)
    if(t.active)e['rewind-fill'].style.transform=`scaleX(${clamp(t.duration/18,0,1)})`
    word(e.modes,[player.flying?'FLIGHT':'',flashlight?'LIGHT':'',slow?'SLOW MOTION':''].filter(Boolean).join('   '))
    show(e.modes,!!e.modes.textContent)
    show(e.stats,prefs.showFps)
    if(prefs.showFps&&this.lastFps!==fps){
      word(e.stats,`${fps} FPS  ${o.width} × ${o.height}`)
      this.lastFps=fps
    }
    show(e['grab-hint'],prefs.guidance&&a.input.dragMode&&!a.input.touch)
    this.tool(a,now)
    this.target(a,now)
    this.trial(a)
  }
}
