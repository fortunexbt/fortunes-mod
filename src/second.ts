import type { Play } from './play'
import { catalog, parts } from './sim/catalog'
import { clamp } from './sim/kit'
import { controlAction } from './sim/circuit'
import type { Outcome } from './sim/partner'
import { neutral } from './sim/types'
import { icon, key } from './ui/icons'
import { toy } from './ui/library'

const keys:Record<string,string>={
  KeyI:'up',KeyJ:'left',KeyK:'back',KeyL:'right',
  ArrowLeft:'west',ArrowRight:'east',ArrowUp:'north',ArrowDown:'south',
  Enter:'primary',ShiftRight:'alt',Semicolon:'use',Period:'throw',
  Comma:'jump',Quote:'down',Slash:'fast',KeyO:'fly',Minus:'stunt',
  BracketLeft:'prev',BracketRight:'next',Backslash:'tray',Backspace:'turn',Equal:'view',
}
const padActions:Record<number,string>={
  0:'jump',1:'tray',2:'use',3:'throw',4:'prev',5:'next',6:'alt',7:'primary',
  8:'stunt',9:'pause',10:'fast',11:'down',12:'fly',13:'turn',14:'view',15:'tip'
}

export class SecondInput{
  private readonly held=new Set<string>()
  private readonly padHeld=new Set<string>()
  private readonly ignored=new Set<number>()
  private readonly ui=document.createElement('aside')
  private readonly label=document.createElement('div')
  private readonly popup=document.createElement('div')
  private readonly cross=document.createElement('div')
  private readonly legend=document.createElement('div')
  private readonly picker=document.createElement('div')
  private readonly speed=document.createElement('div')
  private last=''
  private hideAt=0
  private tray=false
  private index=0
  private pad=false
  private speedAt=-1
  constructor(readonly app:Play){
    this.ui.id='second'
    this.ui.hidden=true
    this.label.className='partner-tool'
    this.cross.className='partner-aim'
    this.popup.className='partner-target'
    this.legend.className='partner-tip'
    this.speed.className='partner-speed'
    this.picker.className='partner-box'
    this.ui.append(this.label,this.cross,this.popup,this.legend,this.picker,this.speed)
    document.body.append(this.ui)
  }

  private show(message:string){
    this.legend.textContent=message
    this.hideAt=performance.now()+2400
  }
  reset(){
    this.held.clear()
    this.padHeld.clear()
    this.tray=false
    this.last=''
    this.speedAt=-1
    this.ui.hidden=true
    document.body.classList.remove('split','stacked')
  }
  private drawTray(){
    const n=catalog.length
    const id=catalog[this.index]
    const cards=[-1,0,1].map(offset=>toy(catalog[(this.index+offset+n)%n])).join('')
    const help=this.pad?'D-pad to browse · A to choose · B to close':'← → browse · ↑ ↓ category · Enter choose'
    this.picker.innerHTML=`<small>${parts[id].category}　${this.index+1} / ${n}</small>
      <div class="picker-strip">${cards}</div><strong>${parts[id].label}</strong>
      <p>${parts[id].description}</p><small>${help}</small>`
  }
  private moveTray(direction:number,category=false){
    const type=parts[catalog[this.index]].category
    do{
      this.index=(this.index+direction+catalog.length)%catalog.length
    }while(category&&parts[catalog[this.index]].category===type)
    this.drawTray()
    this.app.runtime.audio.ui('tick')
  }

  key(code:string,down:boolean){
    if(!Object.hasOwn(keys,code)||this.app.screen!=='game'||!this.app.scene.second)return false
    this.press(keys[code],down,false)
    return true
  }
  private press(action:string,down:boolean,pad:boolean){
    const {app}=this
    const {timeline,second}=app.scene
    const guest=timeline.guest
    if(!second||!guest||!action)return
    const {hand:h,player:p}=second
    const held=pad?this.padHeld:this.held
    if(!down){
      if(held.delete(action)&&action==='primary'&&!this.tray)guest.act({verb:'end'})
      return
    }
    if(held.has(action))return
    held.add(action)
    this.pad=pad
    if(timeline.active)return
    if(action==='pause'){app.open('pause');return}
    if(action==='tray'){
      h.cancel()
      this.tray=!this.tray
      if(this.tray)this.drawTray()
      return
    }
    if(this.tray){
      if(action==='primary'||action==='jump'||action==='use'){
        guest.act({verb:'spawn',item:catalog[this.index]})
        if(pad&&action==='jump'){
          // Selecting a prop with A should not also jump.
          held.delete(action)
          this.ignored.add(0)
        }
        this.tray=false
      }else if(action==='west'||action==='left'||action==='prev')this.moveTray(-1)
      else if(action==='east'||action==='right'||action==='next')this.moveTray(1)
      else if(action==='north'||action==='up')this.moveTray(-1,true)
      else if(action==='south'||action==='back')this.moveTray(1,true)
      else if(action==='alt')this.tray=false
      return
    }
    const done=(out:Outcome)=>{
      if(out.note)this.show(out.note)
      if(out.clear)second.rig.clear()
      if(out.view)second.thirdPerson=!second.thirdPerson
    }
    if(action==='stunt'||p.tumbling&&action==='use'){
      guest.look={avatar:app.runtime.prefs.avatar==='foreman'?'auditor':'foreman',outfit:-1}
      done(guest.act({verb:'stunt'}))
      return
    }
    if(p.tumbling)return
    const ride=p.fleet.current
    switch(action){
      case 'primary':guest.act(ride?{verb:'horn'}:{verb:'primary'});break
      case 'alt':guest.act({verb:'primary',alt:true});break
      case 'throw':guest.act({verb:'throw'});break
      case 'turn':guest.act({verb:'turn'});break
      case 'use':done(guest.act({verb:'use'}));break
      case 'fly':guest.fly();break
      case 'view':done(guest.act({verb:'cockpit',on:!p.cockpit}));break
      case 'prev':case 'next':{
        if(ride)break
        const n=action==='prev'?-1:1
        // Depth and rotation are local to the holder, like a grip.
        if(h.stamp||h.held)h.wheel(n)
        else{
          guest.act({verb:'tool',n:h.active+n})
          this.show(h.tool.description)
        }
        break
      }
    }
  }

  ignoreHeld(pad?:Gamepad){
    this.ignored.clear()
    pad?.buttons.forEach((b,i)=>{if(b.pressed)this.ignored.add(i)})
  }
  private poll(pad?:Gamepad){
    if(!pad){
      this.ignored.clear()
      if(this.padHeld.size){
        if(this.padHeld.has('primary'))this.app.scene.timeline.guest?.stop()
        this.padHeld.clear()
      }
      this.pad=false
      return
    }
    for(const [index,action] of Object.entries(padActions)){
      const down=!!pad.buttons[Number(index)]?.pressed
      if(this.ignored.has(+index)){
        if(!down)this.ignored.delete(+index)
        continue
      }
      if(down&&!this.padHeld.has(action)&&this.tray&&Number(index)>=12){
        this.padHeld.add(action)
        this.pad=true
        this.moveTray([12,14].includes(+index)?-1:1,+index<=13)
      }else this.press(action,down,true)
      if(this.app.screen!=='game')return
    }
  }
  update(dt:number,pad?:Gamepad){
    const {app}=this
    const {second,timeline}=app.scene
    if(!second||!timeline.guest||app.screen!=='game')return
    const {player:p,hand:h}=second
    const c=timeline.guest.controls
    h.notice=this.note
    this.poll(pad)
    if(app.screen!=='game')return
    const k=(s:string)=>Number(this.held.has(s)||this.padHeld.has(s))
    const stick=(axis:number)=>{
      const x=pad?.axes[axis]??0
      return Math.abs(x)>.16?Math.sign(x)*(Math.abs(x)-.16)/.84:0
    }
    if(this.tray||timeline.active)Object.assign(c,neutral())
    else{
      c.side=clamp(k('right')-k('left')+stick(0),-1,1)
      c.forward=clamp(k('up')-k('back')-stick(1),-1,1)
      c.sprint=!!k('fast')
      c.down=!!k('down')
      c.jump=!!k('jump')
      const ride=p.fleet.current
      c.brake=ride?.p.fork||ride?.machine?.lift||ride?.p.spec.item==='jet'||ride?.p.spec.item==='avion'?!!k('alt'):c.jump
      c.tip=!!(k('tip')||k('throw')&&ride?.p.fork)
      const dx=stick(2)+k('east')-k('west'),dy=stick(3)+k('south')-k('north')
      const speed=(h.held||h.stamp?639:980)*dt
      if(dx||dy)second.rig.look(second,dx*speed,dy*speed,app.runtime.prefs,false)
    }
    this.draw()
  }
  private note=(s:string)=>this.show(s)
  private draw(){
    const {app}=this
    const other=app.scene.second
    if(!other)return
    const {hand:h,player:p}=other
    const now=performance.now(),ride=p.fleet.current
    this.ui.hidden=app.noHud
    document.body.classList.add('split')
    document.body.classList.toggle('stacked',window.innerWidth/window.innerHeight<1.17)
    this.cross.hidden=!!ride||p.tumbling||this.tray||app.scene.timeline.active
    this.label.hidden=this.tray
    this.picker.hidden=!this.tray
    this.legend.hidden=this.tray||now>this.hideAt||!app.runtime.prefs.guidance
    const tool=ride?ride.p.spec.item:p.tumbling?'limp':h.stamp?.item??h.tool.id
    const use=h.interaction
    const target=h.held??use??(h.hover&&h.hover.distance<16?h.hover.piece:undefined)
    const person=use?.spec.human?h.personAction(use):''
    const next=[tool,target?.spec.item,target?.powered,!!h.pin,!!use,person,h.snap,h.active,this.pad,h.held?.spec.id,!!h.stamp,p.flying,h.flavor].join(':')
    if(next!==this.last){
      this.last=next
      const title=ride?parts[ride.p.spec.item].label:p.tumbling?'Ragdoll':h.stamp?parts[h.stamp.item].label:h.tool.label
      this.label.innerHTML=`<b>P2</b>${icon(ride?'drive':p.tumbling?'pose':h.stamp?'cube':h.tool.id)}<strong>${title}</strong>${p.flying?icon('flight'):''}`
      this.cross.classList.toggle('over',!!target)
      const action=this.pad?['B','X','RT','Y']:['\\',';','Enter','.']
      const verb=use?key(action[1])+' '+(person||controlAction(use)||'Use'):key(action[2])+' '+(h.tool.id==='lift'?'Grab':h.tool.label)
      this.popup.innerHTML=p.tumbling?key(action[1])+' Get up':ride?key(action[1])+' Exit':
        h.stamp?key(action[2])+' Place　'+key(action[1])+(h.snap?' Grid on':' Grid'):
        h.held?key(action[3])+' Throw':h.tool.id==='wire'?key(action[2])+(h.pin?' Choose machine':' Choose control'):target?parts[target.spec.human?.job??target.spec.item].label+' '+verb:key(action[0])+' Spawn'
    }
    this.popup.hidden=this.tray||!app.runtime.prefs.guidance
    this.speed.hidden=!ride||this.tray
    if(ride&&now>this.speedAt){
      this.speed.textContent=Math.round(ride.speed*3.6)+' km/h'
      this.speedAt=now+80
    }
  }
}
