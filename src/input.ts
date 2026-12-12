import { element } from './ui/dom'
import { SecondInput } from './second'
import type { Play } from './play'
import { clamp } from './sim/kit'
import { tools } from './sim/hand'
import { icon } from './ui/icons'
import { controlAction } from './sim/circuit'
import { device } from './sim/chaos'
import { controlSeat } from './sim/driver'
import { driveable } from './sim/catalog'
import { COPY } from './ui/roster'

const padButton=(action:string,image:string,label:string,cls='')=>
  `<button type="button" class="${cls}" data-place="${action}" data-touch="${action}" aria-label="${label}">${icon(image)}<small>${label}</small></button>`

function touchPad(){
  return `<nav class="touch-top">
    ${padButton('pause','settings','Pause')+padButton('inventory','cube','Spawn')+padButton('map','map','Map')+padButton('flight','flight','Fly')+padButton('stunt','pose','Dive')}
  </nav>
  <div id="stick" data-touch="move"><span></span></div>
  <div class="touch-left">
    ${padButton('KeyZ','rewind','Rewind')+padButton('Tab','slow','Slow')+padButton('ShiftLeft','forward','Boost')}
  </div>
  <div class="touch-right">
    ${padButton('KeyE','drive','Use')+padButton('KeyF','arrow','Throw')+padButton('KeyR','retry','Turn')}
    ${padButton('alt','pin','Alt')+padButton('primary','lift','Hold','touch-main')+padButton('Space','flight','Jump')}
    ${padButton('ControlLeft','prev','Down')+padButton('prev','prev','Tool')+padButton('next','forward','Tool')}
  </div>`
}
const shortcut:Record<string,string>={
  KeyQ:'inventory',KeyY:'workshop',KeyB:'again',KeyM:'map',KeyP:'photo',KeyT:'slow',KeyX:'flight',KeyC:'copy',
  KeyL:'flashlight',KeyH:'repair',KeyV:'cockpit',KeyK:'stunt',F1:'guide',F2:'snap',F5:'quicksave',F9:'quickload',
  KeyU:'hud',KeyN:'retry',Backquote:'pause'
}
const moveKeys=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ControlLeft','ControlRight','ShiftRight','ShiftLeft'])

export class Input {
  readonly keys=new Set<string>()
  private readonly pad=element('#pad')
  private lookId=-1
  private readonly thumb:HTMLElement
  private readonly thumbPad:HTMLElement
  private stickId=-1
  private readonly stick:{x:number;y:number}={x:0,y:0}
  private touchActions=new Map<number,{code:string;el:HTMLElement}>()
  private readonly buttons=new Map<string,HTMLElement>()
  private lastPad=''
  private x=0
  private y=0
  private rotated=false
  private gamepadButtons:boolean[]=[]
  private readonly gamepadKeys=new Map<number,string>()
  private waitForRelease=false
  private slowBeforeTab=false
  private readonly partner:SecondInput
  private padX=0
  private padY=0
  private hadLock=false
  private skipUntil=0
  private lastWheel=0
  touch=matchMedia('(pointer:coarse)').matches
  dragMode=false

  constructor(readonly a:Play,readonly canvas:HTMLCanvasElement){
    this.partner=new SecondInput(a)
    this.pad.innerHTML=touchPad()
    this.thumbPad=element('#stick',this.pad)
    this.thumb=element('span',this.thumbPad)
    for(const node of this.pad.querySelectorAll<HTMLElement>('[data-place]'))this.buttons.set(node.dataset.place??'',node)
    addEventListener('keydown',e=>this.down(e))
    addEventListener('keyup',e=>{
      if(!this.partner.key(e.code,false))this.release(e.code)
    })
    addEventListener('blur',()=>this.blur())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.blur()})
    document.addEventListener('pointerlockchange',()=>{
      const locked=document.pointerLockElement===canvas
      if(locked){this.hadLock=true;this.dragMode=false}
      else if(this.hadLock&&this.a.screen==='game'&&performance.now()>this.skipUntil)this.a.open('pause')
      this.hadLock=locked
    })
    document.addEventListener('pointerlockerror',()=>this.drag())
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>this.begin(e))
    canvas.addEventListener('pointermove',e=>this.move(e))
    canvas.addEventListener('pointerup',e=>this.end(e))
    canvas.addEventListener('pointercancel',e=>this.end(e))
    // Extra buttons do not produce a second pointerdown. A mouse chord
    // must still let the player pin a prop without dropping it first.
    canvas.addEventListener('mousedown',e=>{
      if(e.button===2&&(e.buttons&1)&&this.a.screen==='game')this.fire(true)
    })
    canvas.addEventListener('mouseup',e=>{
      if(e.button===0&&e.buttons&&this.a.screen==='game')this.a.scene.hand.end()
    })
    // Pointer lock dispatches relative mouse events on browsers that omit pointermove.
    document.addEventListener('mousemove',e=>{
      if(this.a.screen==='game'&&document.pointerLockElement===canvas)this.look(e.movementX,e.movementY)
    })
    canvas.addEventListener('wheel',e=>{
      if(this.a.screen==='game'){
        e.preventDefault()
        if(!e.deltaY||this.a.scene.timeline.active||this.a.scene.courses.active)return
        const h=this.a.scene.hand,now=performance.now()
        if(!(h.held||h.stamp)&&now-this.lastWheel<75)return
        this.lastWheel=now
        if(h.tool.id==='paint')h.wheel(Math.sign(e.deltaY))
        else this.cycle(Math.sign(e.deltaY))
        this.a.hud.notifyTool()
      }else if(this.a.screen==='photo'){
        if(this.a.director&&this.a.director.camera!=='free'||this.a.director?.printing)return
        const p=this.a.runtime.rig.photo
        p.lens=clamp(p.lens+2*Math.sign(e.deltaY),21,106)
        this.a.paint()
      }
    },{passive:false})
    this.pad.addEventListener('pointerdown',e=>this.touchDown(e))
    this.pad.addEventListener('pointermove',e=>this.touchMove(e))
    this.pad.addEventListener('pointerup',e=>this.touchEnd(e))
    this.pad.addEventListener('pointercancel',e=>this.touchEnd(e))
    this.pad.addEventListener('contextmenu',e=>e.preventDefault())
  }

  private drag(){
    if(this.a.screen!=='game')return
    this.dragMode=true
  }
  capture(){
    const c=this.canvas
    if(this.touch||document.pointerLockElement===c)return
    this.dragMode=false
    if(!c.requestPointerLock){this.drag();return}
    try{c.requestPointerLock()?.catch(()=>this.drag())}catch{this.drag()}
  }
  reset(){
    if(this.keys.has('Tab'))this.a.runtime.slow=this.slowBeforeTab
    this.keys.clear()
    this.gamepadKeys.clear()
    this.partner.reset()
    this.waitForRelease=true
    this.stickId=this.lookId=-1
    this.stick.x=this.stick.y=this.padX=this.padY=0
    this.touchActions.clear()
    this.lastPad=''
    this.thumb.style.transform=''
    this.pad.querySelectorAll('.pressed').forEach(e=>{e.classList.remove('pressed')})
  }
  unlock(){
    this.skipUntil=performance.now()+150
    this.hadLock=false
    if(document.pointerLockElement===this.canvas)document.exitPointerLock()
  }
  private blur(){
    this.reset()
    if(this.a.screen==='game')this.a.open('pause')
    if(this.a.screen==='arcade')this.a.arcade?.pause(true)
  }
  private down(e:KeyboardEvent){
    const a=this.a
    if(e.metaKey||e.altKey||e.isComposing)return
    if(e.code==='Escape'){
      e.preventDefault()
      if(!e.repeat&&!(a.screen==='pause'&&performance.now()-a.changed<170))a.back()
      return
    }
    if(a.director?.printing)return
    if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement&&['search','text'].includes(e.target.type))return
    if(a.screen==='photo'&&e.target instanceof HTMLInputElement&&e.target.type==='range'&&e.code.startsWith('Arrow'))return
    if(a.screen==='photo'&&e.target instanceof HTMLButtonElement&&e.code==='Enter')return
    if(e.repeat){
      if(a.screen==='game'||a.screen==='photo')e.preventDefault()
      return
    }
    if(a.screen==='loading')return
    if(a.screen==='arcade'&&a.arcade){
      if(e.code==='KeyP'){e.preventDefault();a.arcade.pause(!a.arcade.paused);return}
      if(e.target instanceof HTMLButtonElement&&e.code==='Enter')return
      if(moveKeys.has(e.code)||e.code==='Enter'){
        e.preventDefault()
        this.keys.add(e.code)
        if(e.code==='Space'||e.code==='Enter')a.arcade.action()
      }
      return
    }
    if(a.screen==='inventory'&&e.code==='KeyQ'||a.screen==='workshop'&&e.code==='KeyY'||a.screen==='map'&&e.code==='KeyM'||a.screen==='guide'&&e.code==='F1'){
      e.preventDefault()
      a.back()
      return
    }
    if(a.screen==='home'&&e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault()
      a.command('start')
      return
    }
    if(a.screen!=='game'&&a.screen!=='photo')return
    if(a.screen==='game'&&a.couch){
      if(this.partner.key(e.code,true)){e.preventDefault();return}
      if(e.code==='KeyN'||e.code==='F3'){
        e.preventDefault()
        a.command(e.code==='KeyN'?'stunt':'flashlight')
        return
      }
    }
    if(/^F\d+$/.test(e.code)&&!Object.hasOwn(shortcut,e.code))return
    if(e.ctrlKey&&!['KeyZ',...moveKeys].includes(e.code))return
    e.preventDefault()
    if(e.ctrlKey&&e.code==='KeyZ'){a.command('undo');return}
    this.press(e.code)
  }

  private press(code:string){
    const {a}=this
    if(a.screen==='photo'){
      if(code==='KeyP')a.back()
      else if(code==='F2')a.command('snap')
      else if(code==='KeyU')a.command('fold')
      else if(code==='Enter')a.command(a.director?'reel-play':'review')
      else if(code==='KeyI')a.command('reel-in')
      else if(code==='KeyO')a.command('reel-out')
      else this.keys.add(code)
      return
    }
    if(a.screen!=='game')return
    const {trials,hand,player,timeline}=a.scene
    if(a.scene.courses.active){
      const {draft,run}=a.scene.courses
      if(draft){
        if(code==='KeyE')return a.command('add-gate')
        if(code==='Backspace')return a.command('remove-gate')
        if(code==='Enter'||code==='KeyQ')return a.command('finish-course')
      }
      if(run&&code==='KeyN')return a.command('retry')
      if(code==='KeyV')return a.command('cockpit')
      if(code==='KeyL')return a.command('flashlight')
      if(code==='KeyP')return a.command('photo')
      if(code==='F2')return a.command('snap')
      if(code==='Backquote')return a.command('pause')
      if(moveKeys.has(code)||code==='KeyG'||player.fleet.current?.p.fork&&code==='KeyF')this.keys.add(code)
      return
    }
    if(timeline.active&&code!=='KeyZ')return
    if(a.visiting&&(code==='KeyZ'||code==='Tab')){
      a.note(code==='KeyZ'?COPY.rewindOnly:COPY.hostOnly)
      return
    }
    if(code==='KeyZ'){
      if(trials.current){a.note('Finish the test to rewind your sandbox');return}
      if(!timeline.begin()){a.note('Nothing to rewind yet');return}
      a.scene.motion.clear()
    }
    if(code==='KeyR')this.rotated=false
    if(code==='Tab'&&!this.keys.has(code))this.slowBeforeTab=a.runtime.slow
    this.keys.add(code)
    if(moveKeys.has(code)||code==='KeyE'||code==='KeyF'||code==='KeyH')trials.go()
    if(/^Digit[0-9]$/.test(code)){
      a.command('tool',String((Number(code.slice(-1))+9)%10))
    }else if(hand.stamp&&(code==='KeyG'||code==='KeyE')){
      hand.snap=!hand.snap
      hand.target()
      a.note(hand.snap?'Snap on · 25 cm / 15°':'Free placement')
    }else if(code==='KeyE'){
      if(player.tumbling){a.command('stunt');return}
      player.view(1)
      hand.target()
      if(!a.playCabinet())hand.interact()
    }else if(code==='KeyF'&&!player.tumbling&&!player.fleet.current?.p.fork){
      hand.target()
      hand.launch()
    }else if(code==='KeyC'&&player.fleet.driver)a.command('horn')
    else if(code==='Tab')a.runtime.slow=true
    else if(Object.hasOwn(shortcut,code))a.command(shortcut[code])
  }

  private release(code:string){
    if(!this.keys.delete(code))return
    const {a}=this
    if(a.screen!=='game')return
    if(code==='KeyR'&&!this.rotated)a.scene.hand.tapRotate()
    if(code==='Tab')a.runtime.slow=this.slowBeforeTab
    if(code==='KeyZ'){
      a.scene.timeline.finish()
      a.scene.motion.clear()
    }
  }

  private look(dx:number,dy:number){
    if(this.a.director&&(this.a.director.camera!=='free'||this.a.director.printing))return
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)+Math.abs(dy)>4000)return
    const {a}=this
    const h=a.scene.hand
    if(this.keys.has('KeyR')&&(h.held||h.stamp)){
      h.rotate(dx,dy)
      if(Math.abs(dx)+Math.abs(dy)>0)this.rotated=true
    }else a.runtime.rig.look(a.scene,dx,dy,a.runtime.prefs,a.screen==='photo')
  }

  private fire(alt:boolean){
    const {a}=this
    if(a.screen!=='game')return
    const {timeline,player,trials,hand}=a.scene
    if(timeline.active)return
    if(a.scene.courses.active){
      if(a.scene.courses.draft)a.command(alt?'remove-gate':'add-gate')
      return
    }
    player.view(1)
    trials.go()
    hand.primary(alt,this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'))
  }
  private begin(e:PointerEvent){
    const {a}=this
    if(a.screen!=='game'&&a.screen!=='photo')return
    e.preventDefault()
    if(e.pointerType==='touch'||a.screen==='photo'||this.dragMode){
      this.lookId=e.pointerId
      this.x=e.clientX
      this.y=e.clientY
      this.canvas.setPointerCapture(e.pointerId)
      if(e.pointerType==='touch'||a.screen==='photo')return
    }else if(!document.pointerLockElement){
      this.capture()
      return
    }
    if(e.button===1)a.command('copy')
    else this.fire(e.button===2)
  }
  private end(e:PointerEvent){
    if(e.pointerId===this.lookId)this.lookId=-1
    if(e.button===0&&e.pointerType!=='touch'&&this.a.screen==='game')this.a.scene.hand.end()
  }
  private move(e:PointerEvent){
    if(e.pointerId!==this.lookId||document.pointerLockElement)return
    const scale=e.pointerType==='touch'?2.54:1
    this.look((e.clientX-this.x)*scale,(e.clientY-this.y)*scale)
    this.x=e.clientX;this.y=e.clientY
  }
  private touchDown(e:PointerEvent){
    const el=(e.target as Element).closest<HTMLElement>('[data-touch]')
    if(!el)return
    const code=el.dataset.touch
    if(!code)return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    this.touchActions.set(e.pointerId,{code,el})
    el.classList.add('pressed')
    if(code==='move'){this.stickId=e.pointerId;this.touchMove(e)}
    else if(code==='primary'||code==='alt')this.fire(code==='alt')
    else if(code==='prev'||code==='next')this.cycle(code==='next'?1:-1)
    else if(code==='Tab'||code==='Space'||/^(Key|Control|Shift)/.test(code))this.press(code)
    else this.a.command(code)
  }
  private touchMove(e:PointerEvent){
    if(e.pointerId!==this.stickId)return
    const box=this.thumbPad.getBoundingClientRect()
    const max=box.width*.34
    const x=(e.clientX-box.x-box.width*.5)/max,y=(e.clientY-box.y-box.height*.5)/max
    const length=Math.max(1,Math.hypot(x,y))
    this.stick.x=x/length
    this.stick.y=y/length
    this.thumb.style.transform=`translate(${max*this.stick.x}px,${max*this.stick.y}px)`
  }
  private touchEnd(e:PointerEvent){
    const press=this.touchActions.get(e.pointerId)
    if(!press)return
    const {code,el}=press
    this.touchActions.delete(e.pointerId)
    el.classList.remove('pressed')
    if(code==='move'){
      this.stickId=-1;this.stick.x=this.stick.y=0
      this.thumb.style.transform=''
    }else if(code==='primary')this.a.scene.hand.end()
    else this.release(code)
  }
  private cycle(by:number){
    const {hand,trials}=this.a.scene
    if(hand.stamp||hand.held)hand.wheel(by)
    else {
      let next=(hand.active+by+tools.length)%tools.length
      if(tools[next].id==='erase'&&trials.current&&trials.current.id!=='ballast')next+=by
      this.a.command('tool',String(next))
    }
  }

  private repairLabel(){
    const {hand,player,trials,timeline}=this.a.scene
    const part=hand.hover?.piece
    if(this.a.screen!=='game'||trials.current||timeline.active||player.fleet.driver||player.tumbling||hand.held||hand.stamp||!part)return ''
    const {human}=part.spec
    if(!human)return 'Repair'
    return hand.teammate(human.actor)?'Help up':'Revive'
  }

  private labels(){
    const {a}=this
    const {player,trials,hand}=a.scene
    const ride=player.fleet.current?.p.spec.item
    const target=hand.interaction
    const stamp=hand.stamp?.item
    const id=hand.tool.id
    const fly=player.flying||player.swimming
    const trial=trials.current
    const photo=a.screen==='photo'
    const seat=target&&controlSeat(a.scene.bay,target)
    const person=target?.spec.human?hand.personAction(target):''
    const repair=this.repairLabel()
    const session=a.scene.courses
    const cabinet=a.cabinet
    const state=[cabinet,!!session.draft,!!session.run,player.tumbling,ride,seat,hand.snap,!!hand.hover?.piece,player.fleet.current?.machine?.lift,stamp,Boolean(hand.held),id,fly,trial?.id,photo,target?.spec.item,target?.powered,!!hand.pin,person,repair].join(':')
    if(state===this.lastPad)return
    this.lastPad=state
    this.pad.classList.toggle('photo-pad',photo)
    const set=(slot:string,caption:string,image:string,cmd=slot)=>{
      const element=this.buttons.get(slot)
      if(!element)return
      element.hidden=!caption
      element.innerHTML=`${icon(image)}<small>${caption}</small>`
      element.dataset.touch=cmd
      element.setAttribute('aria-label',caption)
    }
    if(photo){
      set('Space','Up','flight')
      set('ControlLeft','Down','prev')
      return
    }
    const lift=ride==='forklift',jet=ride==='jet'||ride==='avion'||player.fleet.current?.machine?.lift
    const interact=cabinet?'Play':ride?'Exit':!target?'Use':driveable(target.spec.item)||seat?'Drive':
      target.spec.item==='bayLeaf'?target.powered?'Close':'Open':
      device(target.spec.item)?target.powered?'Cancel':'Start':target.spec.human?person:
      target.spec.item==='printer'?'Print':target.spec.item==='toilet'?'Flush':target.spec.item==='football'?'Kick':
      target.spec.item==='billiards'?target.powered?'Break':'Rack':target.spec.item==='vending'?'Soda':controlAction(target)??'Use'
    const verbs={lift:['Grab','Pin'],pulse:['Charge','Pull'],weld:['Join','Cut'],cable:['Tie','Spring'],axle:['Axle','Cut'],paint:['Paint','Color'],erase:['Erase','Group'],pose:['Face +','Face −'],arc:['Fire','Mode'],wire:[hand.pin?'To':'Link',hand.pin?'Cancel':'Cut']}
    const [main,alt]=verbs[id]
    set('primary',ride?'View':stamp?'Place':hand.held?'Hold':main,ride?'camera':stamp?'cube':id,ride?'cockpit':'primary')
    set('alt',ride?jet||lift?'Brake':'Horn':stamp?'Cancel':alt,ride?jet||lift?'stop':'volume':stamp?'close':'pin',ride?jet||lift?'KeyG':'horn':'alt')
    set('KeyF',lift?'Tip':ride?'Horn':stamp?'Fix':'Throw',ride&&!lift?'volume':stamp?'pin':'arrow',ride&&!lift?'horn':'KeyF')
    set('KeyE',stamp?'Grid':interact,stamp?'grid':ride?'drive':'wrench')
    const gridKey=this.buttons.get('KeyE')
    if(gridKey)gridKey.dataset.grid=stamp&&hand.snap?'on':'off'
    if(repair)set('KeyR',repair,'wrench','KeyH')
    else set('KeyR',ride?'Right':'Turn','retry')
    set('Space',lift?'Raise':jet?'Climb':ride?'Brake':fly?'Up':'Jump','flight')
    set('ControlLeft',lift?'Lower':ride&&!jet?'':fly||ride?'Down':'Duck','prev')
    set('prev',ride?'':stamp||hand.held?'Near':'Tool','prev')
    set('next',ride?'':stamp||hand.held?'Far':'Tool','forward')
    set('flight',trial?'Retry':player.flying?'Walk':'Fly',trial?'retry':'flight',trial?'retry':'flight')
    set('inventory',trial?'Guide':'Spawn',trial?'keyboard':'cube',trial?'guide':'inventory')
    set('map',trial?'Tests':'Map',trial?'tests':'map',trial?'tests':'map')
    set('KeyZ',trial?'':'Rewind','rewind')
    set('stunt',trial&&trial.id!=='plunge'?'':player.tumbling?'Get up':ride?'Eject':'Dive','pose')
    if(trial?.id==='repair'||ride&&!lift&&!trial)set('KeyF','Repair','wrench','KeyH')
    if(session.active){
      const laying=!!session.draft
      for(const slot of ['KeyZ','prev','next','KeyR','stunt','map','flight','Tab','KeyE'])set(slot,'','')
      set('primary',laying?'Gate':ride?'View':'',laying?'plus':'camera',laying?'add-gate':'cockpit')
      set('alt',laying?'Undo':jet||lift?'Brake':'',laying?'back':'stop',laying?'remove-gate':'KeyG')
      set('inventory',laying?'Finish':'Retry',laying?'tests':'retry',laying?'finish-course':'retry')
      set('KeyF',lift?'Tip':laying&&(jet||ride)?'View':'',lift?'arrow':'camera',lift?'KeyF':'cockpit')
      if(laying&&(lift||jet))set('KeyE','Brake','stop','KeyG')
    }
    if(player.tumbling){
      set('primary','Get up','pose','stunt')
      set('Space','Kick','flight')
      for(const slot of ['KeyE','KeyF','KeyR','ControlLeft','alt','prev','next'])set(slot,'','')
    }
    const placing=!!stamp||!!hand.held
    for(const slot of ['prev','next','KeyR','KeyF','KeyE']){
      const active=slot==='KeyE'?stamp||target||cabinet:
        placing||ride||slot==='KeyR'&&repair||slot==='KeyF'&&(hand.hover?.piece||trial?.id==='repair')
      this.buttons.get(slot)?.classList.toggle('subtle',!active)
    }
  }

  private gamepad(dt:number,pad?:Gamepad){
    if(!pad){
      if(this.gamepadButtons.length){
        if(this.a.screen==='game')this.a.scene.stopInput()
        this.reset()
        this.gamepadButtons=[]
      }
      return
    }
    const a=this.a,game=a.screen==='game',photo=a.screen==='photo'
    const down=(i:number)=>!!pad.buttons[i]?.pressed
    const delta=(i:number)=>down(i)&&!this.gamepadButtons[i]
    if(game||photo){
      const stick=(i:number)=>{
        const x=pad.axes[i]||0
        return Math.abs(x)>.16?Math.sign(x)*(Math.abs(x)-.16)/.84:0
      }
      this.padX=stick(0)
      this.padY=stick(1)
      const dx=stick(2),dy=stick(3)
      if(dx||dy)this.look(dx*dt*1090,dy*dt*830)
      if(delta(9))a.back()
      else if(game&&a.scene.courses.active){
        if(a.scene.courses.draft){
          if(delta(1))a.command('finish-course')
          if(delta(6))a.command('remove-gate')
          if(delta(7))a.command('add-gate')
        }else if(delta(8))a.command('retry')
        else if(delta(6))a.command('cockpit')
      }else if(game){
        if(delta(1))a.command(a.scene.trials.current?'guide':'inventory')
        if((delta(10)&&down(11)||delta(11)&&down(10))&&(!a.scene.trials.current||a.scene.trials.current.id==='plunge'))a.command('stunt')
        if(delta(4))this.cycle(-1)
        if(delta(5))this.cycle(1)
        if(a.scene.player.fleet.current){
          if(delta(6))a.command('cockpit')
          if(delta(7))a.command('horn')
        }else{
          if(delta(6)||delta(7))this.fire(delta(6))
          if(!down(7)&&this.gamepadButtons[7])a.scene.hand.end()
        }
        if(delta(8))a.command(a.scene.trials.current?'retry':'map')
      }
      const keys:Record<number,string>={0:'Space',2:'KeyE',3:'KeyF',10:'ShiftLeft',11:'ControlLeft',12:a.scene.trials.current?.id==='repair'?'KeyH':'KeyX',13:this.repairLabel()?'KeyH':'KeyR',14:'KeyZ',15:'Tab'}
      for(const [button,key] of Object.entries(keys)){
        const i=Number(button)
        if(delta(i)){
          this.gamepadKeys.set(i,key)
          this.press(key)
        }else if(!down(i)&&this.gamepadButtons[i]){
          // Repair can remove the target before the player lets go.
          const pressed=this.gamepadKeys.get(i)
          this.gamepadKeys.delete(i)
          if(pressed)this.release(pressed)
        }
      }
    }else if(a.screen!=='loading'){
      const buttons=[...document.querySelectorAll<HTMLButtonElement>('#menu button:enabled')].filter(n=>n.getClientRects().length)
      const focus=document.activeElement as HTMLButtonElement
      const i=buttons.indexOf(focus)
      if(delta(1)||delta(9))a.back()
      else if(delta(0))(i<0?document.querySelector<HTMLButtonElement>('#menu .primary')??buttons[0]:focus)?.click()
      else if(delta(12)||delta(13)||delta(14)||delta(15)){
        const by=delta(12)||delta(14)?-1:1
        buttons[(i+by+buttons.length)%buttons.length]?.focus()
      }
    }
    this.gamepadButtons=pad.buttons.map(b=>b.pressed)
  }

  update(dt:number){
    const {a}=this
    const pads=navigator.getGamepads?.().filter((g):g is Gamepad=>!!g?.connected)??[]
    const paired=a.screen==='game'&&a.couch
    // A single gamepad belongs to the guest. The host can use a second.
    const primary=paired?pads[1]:pads[0]
    if(this.waitForRelease){
      // A held Start or A must not fire again as a pad changes hands.
      this.waitForRelease=false
      this.gamepadButtons=primary?.buttons.map(b=>b.pressed)??[]
      if(paired)this.partner.ignoreHeld(pads[0])
    }
    if(a.screen==='arcade'&&a.arcade){
      const on=(i:number)=>!!primary?.buttons[i]?.pressed
      const changed=(i:number)=>on(i)&&!this.gamepadButtons[i]
      if(changed(1)){a.back();return}
      if(changed(9))a.arcade.pause(!a.arcade.paused)
      this.gamepadButtons=primary?.buttons.map(b=>b.pressed)??[]
      const l=this.keys.has('ArrowLeft')||this.keys.has('KeyA')||on(14)
      const r=this.keys.has('ArrowRight')||this.keys.has('KeyD')||on(15)
      const x=Number(r)-Number(l)
      a.arcade.tick(dt,x||primary?.axes[0]||0,on(0)||this.keys.has('Space')||this.keys.has('Enter'))
      return
    }
    this.gamepad(dt,primary)
    if(paired&&a.screen==='game')this.partner.update(dt,pads[0])
    if(a.screen!=='game'&&a.screen!=='photo')return
    const k=(code:string)=>Number(this.keys.has(code))
    const {controls:c,trials,player}=a.scene
    c.forward=clamp(k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')-this.stick.y-this.padY,-1,1)
    c.side=clamp(k('KeyD')+k('ArrowRight')-k('KeyA')-k('ArrowLeft')+this.stick.x+this.padX,-1,1)
    c.sprint=!!(k('ShiftLeft')||k('ShiftRight'))
    c.jump=!!k('Space')
    const ride=player.fleet.current?.p
    c.brake=ride?.fork||ride?.spec.item==='jet'||ride?.spec.item==='avion'||player.fleet.current?.machine?.lift?!!k('KeyG'):c.jump
    c.tip=!!(ride?.fork&&k('KeyF'))
    c.down=!!(k('ControlLeft')||k('ControlRight'))
    if(a.screen==='game'&&trials.waiting&&(c.side||c.forward))trials.go()
    if(a.screen==='game'&&a.scene.courses.run?.waiting&&(c.side||c.forward||c.jump||c.down||c.tip))a.scene.courses.run.go()
    const visible=this.touch&&(!a.noHud&&a.screen==='game'||a.screen==='photo'&&a.folded&&(!a.director||a.director.camera==='free'))
    if(visible!==!this.pad.hidden)this.pad.hidden=!visible
    if(visible)this.labels()
  }
}
