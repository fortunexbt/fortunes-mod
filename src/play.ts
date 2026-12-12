import { Director } from './director'
import { paintTime } from './ui/director'
import { element } from './ui/dom'
import { Cabinet } from './ui/arcade'
import { cabinetAt } from './galleria/entertainment'
import { CourseBook, type Entry as CourseEntry } from './courseBook'
import { Workshop } from './workshop'
import { designList } from './ui/workshop'
import { Input } from './input'
import { maps, type Location, type MapId } from './locations'
import { defaults, keepPreferences, keepRecords, records } from './preferences'
import { Runtime } from './runtime'
import { catalog, type Item } from './sim/catalog'
import { emitters } from './sim/chaos'
import { clamp, swatches, up, v } from './sim/kit'
import type { FieldSave } from './sim/record'
import { trials } from './sim/routes'
import { Archive, download, exportSave, type Summary, validSave } from './storage'
import { Hud } from './ui/hud'
import { alignMarkers } from './ui/places'
import { alignLibrary, filterToys, paintBox, preview } from './ui/library'
import { menu, type Screen } from './ui/menu'
import { TIERS, type Tier } from './render/optics'
import type { HostApp } from './net/hosting'
import { Online } from './ui/online'
import { COPY, GUEST_COMMANDS } from './ui/roster'

export { GUEST_COMMANDS }

const tick=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
const host=element<HTMLElement>('#menu')
const file=element<HTMLInputElement>('#import')
const courseFile=element<HTMLInputElement>('#course-file')
const designFile=element<HTMLInputElement>('#design-file')
const toast=element<HTMLElement>('#note')
const pad=element<HTMLElement>('#pad')

export class Play implements HostApp {
  readonly runtime:Runtime
  readonly hud=new Hud()
  readonly archive=new Archive()
  readonly workshop=new Workshop()
  readonly courses=new CourseBook()
  arcade?:Cabinet
  readonly input:Input
  readonly online:Online
  readonly best=records()
  chapter:MapId='bay'
  scene!:Location
  screen:Screen='home'
  changed=0
  choice:MapId='bay'
  cover=true
  noHud=false
  paired=false
  folded=false
  director?:Director
  preparing=false
  search=''
  category='All'
  paintIndex=-1
  message=''
  saves:Summary[]=[]
  saveError=false
  confirm={title:'',detail:'',label:'',run:()=>{}}
  private clock=0
  private lastDraw=0
  private trialOver=false
  private redraw=true
  private nextToast=0
  private placeBeforeTest?:MapId
  private stack:Screen[]=[]

  constructor(readonly canvas:HTMLCanvasElement){
    this.runtime=new Runtime(canvas)
    this.input=new Input(this,canvas)
    this.online=new Online(this)
    this.runtime.attach=scene=>{
      scene.hand.notice=message=>this.note(message)
      scene.hand.used=kind=>{
        if(kind==='cycle')this.hud.notifyTool()
      }
      scene.courses.onResult=()=>{
        void this.courses.result(scene.courses.run?.record)
        this.trialOver=true
      }
      Object.assign(scene.trials.best,this.best)
      scene.trials.onResult=()=>{
        if(scene.trials.current){
          const id=scene.trials.current.id
          if(scene.trials.best[id])this.best[id]=scene.trials.best[id]
        }
        keepRecords(this.best)
        this.trialOver=true
      }
    }
  }

  get hosting(){return this.online.hosting}
  get visiting(){return this.online.visiting}
  // The local split-screen partner, never an online seat.
  get couch(){
    const g=this.scene.timeline.guest
    return !!g&&!g.online
  }
  get behind(){return this.runtime.behind}
  get name(){return this.runtime.prefs.name}
  get look(){
    const {avatar,outfit}=this.runtime.prefs
    return {avatar,outfit}
  }
  // Photo, director, loading and the arcade stop the world for everyone.
  get paused(){return this.screen==='photo'||this.screen==='loading'||this.screen==='arcade'||!!this.director}
  get solo(){return !!this.scene.trials.current||this.scene.courses.active}
  get slow(){return this.runtime.slow}
  notify(text:string){this.online.toast(text)}
  onChange(){this.online.changed()}
  remember(){keepPreferences(this.runtime.prefs)}

  setup(){
    this.scene=this.runtime.get('bay')
    this.runtime.select(this.scene)
    this.runtime.o.environment()
    this.events()
    this.paint()
  }

  get cabinet(){
    const {id,bay,hand,trials,courses}=this.scene
    if(id!=='galleria'||hand.held||hand.pin||hand.stamp||!hand.hover||hand.hover.distance>3.1||trials.current||courses.active)return undefined
    return cabinetAt(bay.surface,hand.hover)
  }
  playCabinet(){
    const id=this.cabinet
    if(!id)return false
    if(this.couch)this.note('Switch to solo to play at Orbita 84.')
    else{
      this.arcade=new Cabinet(id,this.runtime.audio)
      this.open('arcade')
    }
    return true
  }
  run(){
    this.frame(performance.now())
  }

  private frame=(now:number)=>{
    const dt=this.clock?clamp((now-this.clock)/1000,0,.135):0
    this.clock=now
    requestAnimationFrame(this.frame)
    if(document.hidden)return
    const engine=this.runtime,host=this.hosting,guest=this.visiting
    // Guests still need heads and pings while the host's world waits.
    if(this.screen==='loading'||this.director?.printing){
      host?.sync(now)
      return
    }
    this.input.update(dt)
    const play=this.screen==='game',photo=this.screen==='photo'
    engine.timing(dt,play)
    if(guest){
      guest.frame(now,dt)
      if(this.scene===guest.scene&&guest.status.link==='live'){
        this.hud.update(this,now)
        this.online.plates()
        return
      }
    }
    this.online.frame()
    // While hosting, menus keep the world running.
    if(!guest&&!this.cover&&(play||!!host&&!this.paused))engine.step(this.scene,dt)
    host?.sync(now)
    const mode=this.cover?'title':play?'play':photo?'photo':'pause'
    // Keep an idle pause screen cheap. The opening is a separate, live 3D shot.
    const spacing=play||photo||host?0:this.screen==='home'?28:this.cover?95:240
    if(now-this.lastDraw>=spacing||this.redraw||this.trialOver){
      const seconds=this.lastDraw?Math.min(.24,(now-this.lastDraw)/1000):0
      this.lastDraw=now
      this.redraw=false
      if(this.director){
        this.director.tick(seconds)
        paintTime(this.director)
      }else engine.draw(this.cover?engine.get('bay'):this.scene,mode,seconds)
      this.hud.update(this,now)
    }
    if(host)this.online.plates()
    if(this.trialOver){
      this.trialOver=false
      const race=this.scene.courses.run
      this.open(race?'course-result':'result')
      this.runtime.audio.ui((race??this.scene.trials).state==='won'?'win':'fail')
    }
  }

  note(s:string){
    clearTimeout(this.nextToast)
    toast.textContent=s
    toast.classList.add('show')
    this.nextToast=window.setTimeout(()=>toast.classList.remove('show'),2180)
  }

  paint(){
    this.redraw=true
    host.dataset.screen=this.screen
    host.innerHTML=menu(this)
    document.body.classList.toggle('touch',this.input.touch)
    if(this.screen==='map')alignMarkers()
    if(this.screen==='inventory')alignLibrary()
    if(this.screen==='arcade')this.arcade?.mount()
  }
  show(to:Screen){
    const from=this.screen
    if(from==='photo'){
      this.director?.dispose()
      this.director=undefined
      this.preparing=false
    }
    if(from==='arcade'){
      this.arcade?.save()
      this.arcade=undefined
    }
    this.screen=to
    this.changed=performance.now()
    this.input.reset()
    pad.hidden=true
    if(to!=='game'){
      this.input.unlock()
      if(from==='game'||from==='photo')this.scene.stopInput(!this.online.on)
    }
    if(to==='photo')this.visiting?.freeze(true)
    else if(from==='photo')this.visiting?.freeze(false)
    if(to==='game'||to==='home'||to==='pause')this.stack=[]
    if(to==='home'){
      this.cover=true
      this.runtime.select(this.runtime.get('bay'))
    }else if(to==='game'){
      this.cover=false
      this.scene.started=true
      this.runtime.select(this.scene)
      const {player,hand}=this.scene
      player.view(1)
      hand.target()
      this.hud.refresh()
      this.canvas.focus({preventScroll:true})
      this.input.capture()
    }else if(to==='photo'){
      this.folded=false
      this.runtime.rig.startPhoto()
    }else if(to==='tests'){
      this.chapter=trials.some(t=>t.map===this.scene.id)?this.scene.id:'bay'
    }else if(to==='inventory'){
      this.search=''
    }
    this.paint()
  }
  open(to:Screen){
    if(to===this.screen)return
    if(to!=='game'&&to!=='home'&&to!=='pause')this.stack.push(this.screen)
    this.show(to)
  }
  back(){
    if(this.director?.printing){this.director.cancel();return}
    if(this.screen==='loading')return
    const {hand}=this.scene
    if(this.screen==='home')return
    if(this.screen==='game'&&(hand.pin||hand.stamp)){
      hand.cancel()
      return
    }
    if(this.screen==='game'){this.open('pause');return}
    if(this.screen==='result'){this.leave();return}
    if(this.screen==='course-result'){this.endCourse();return}
    this.runtime.audio.ui('back')
    const back=this.stack.pop()
    this.show(back??(this.cover?'home':'game'))
  }
  private ask(title:string,detail:string,label:string,run:()=>void){
    this.confirm={title,detail,label,run}
    this.open('confirm')
  }

  private events(){
    const engine=this.runtime
    const start=()=>engine.audio.start()
    addEventListener('keydown',start,{capture:true})
    addEventListener('pointerdown',e=>{
      start()
      if(e.pointerType==='touch'){
        this.input.touch=true
        this.noHud=false
      }else if(e.pointerType==='mouse')this.input.touch=false
      document.body.classList.toggle('touch',this.input.touch)
    },{capture:true})
    addEventListener('resize',()=>{
      if(this.director?.printing)return
      engine.o.size()
      this.redraw=true
      if(this.screen==='map')alignMarkers()
      if(this.screen==='inventory')alignLibrary()
    })
    document.addEventListener('fullscreenchange',()=>this.paint())
    window.addEventListener('pointermove',e=>{
      if(!this.cover)return
      engine.pointer.x=e.clientX/innerWidth*2-1
      engine.pointer.y=e.clientY/innerHeight*2-1
    })
    host.addEventListener('click',e=>{
      const button=(e.target as Element).closest<HTMLButtonElement>('button[data-cmd]')
      if(!button||button.disabled)return
      this.command(button.dataset.cmd??'',button.dataset.value)
    })
    const focus=(event:Event)=>{
      const target=(event.target as Element).closest<HTMLButtonElement>('.toy,.main-link,.site,.mark,.test,.place')
      if(!target)return
      if(this.screen==='inventory'&&target.classList.contains('toy')){
        const id=target.dataset.value as Item
        element('#picked').innerHTML=preview(id)
      }
      if(target.classList.contains('site')||target.classList.contains('mark')){
        host.querySelectorAll<HTMLElement>('[data-cmd="jump"]').forEach(node=>{node.classList.toggle('hot',node.dataset.value===target.dataset.value)})
      }
      if(event.type==='pointerover')engine.audio.ui('tick')
    }
    host.addEventListener('pointerover',focus)
    host.addEventListener('focusin',focus)
    host.addEventListener('input',event=>{
      const input=event.target as HTMLInputElement
      if(this.online.field(input))return
      if(input.type==='search'){
        this.search=input.value
        filterToys(this)
        return
      }
      const code=input.dataset.input
      if(!code)return
      const value=input.type==='checkbox'?input.checked:Number(input.value)
      const [group,param]=code.split('-')
      if(group==='reel'&&this.director){
        if(param==='time')this.director.seek(input.valueAsNumber)
        else if(param==='view')this.director.command('view',input.value)
        return
      }
      if(group==='pref'){
        Object.assign(engine.prefs,{[param]:value})
        engine.apply(param==='adaptive')
        keepPreferences(engine.prefs)
      }else if(group==='world'){
        if(this.visiting)return this.note(COPY.hostOnly)
        Object.assign(this.scene.bay.settings,{[param]:value})
        if(param==='night'){
          this.scene.bay.settings.cycle=false
          const cycle=host.querySelector<HTMLInputElement>('[data-input="world-cycle"]')
          if(cycle)cycle.checked=false
        }
      }else if(group==='photo')Object.assign(engine.rig.photo,{[param]:value})
      if(input.nextElementSibling&&typeof value==='number')input.nextElementSibling.textContent=String(Number((value*Number(input.dataset.factor)).toFixed(2)))+(input.dataset.suffix||'')
      this.redraw=true
    })
    host.addEventListener('submit',e=>{
      e.preventDefault()
      const form=e.target as HTMLFormElement
      const name=String(new FormData(form).get('label')??'').trim().slice(0,60)
      if(form.id==='course-form')void this.finishCourse(name.slice(0,48))
      else if(form.id==='design-form')void this.saveBuild(name.slice(0,48))
      else void this.save(name||this.scene.area,false)
    })
    courseFile.addEventListener('change',()=>{
      const f=courseFile.files?.[0]
      courseFile.value=''
      if(!f)return
      void this.courses.read(f).then(e=>{
        if(this.screen==='courses')this.paint()
        this.note('Course added · '+e.course.name)
      }).catch(()=>this.note('Choose a valid .course file under 32 MB.'))
    })
    designFile.addEventListener('change',()=>{
      const f=designFile.files?.[0]
      designFile.value=''
      if(!f)return
      const scene=this.scene
      void this.workshop.read(f).then(design=>{
        if(this.screen!=='workshop'||scene!==this.scene)return
        scene.hand.placing(scene.hand.lastItem,undefined,design)
        this.show('game')
        this.note('Place '+design.name+' · Save it in Workshop to keep a local copy')
      }).catch(e=>this.note(e.message))
    })
    file.addEventListener('change',()=>{
      const f=file.files?.[0]
      file.value=''
      if(f)void this.import(f)
    })
  }

  async travel(id:MapId,save?:FieldSave){
    if(!Object.hasOwn(maps,id)||this.screen==='loading')return
    const existing=this.runtime.worlds.has(id)
    if(!existing||save){
      this.message=save?'Restoring your scene…':'Opening '+maps[id]+'…'
      this.show('loading')
      await tick()
    }
    try{
      this.scene=this.runtime.get(id)
      this.choice=id
      if(save)this.paired=!this.online.on&&!!save.data.guest
      if(!this.online.on)this.scene.timeline.split(this.paired)
      if(save){
        this.scene.reset(save.data)
        this.runtime.clear()
        this.hosting?.rekey('load')
      }
      this.runtime.audio.ui('enter')
      this.show('game')
    }catch(error){
      console.error(error)
      this.show('home')
      this.note('The map could not open.')
    }
  }

  private async library(){
    this.open('courses')
    await this.courses.load()
    if(this.screen==='courses')this.paint()
  }
  private layCourse(){
    const scene=this.scene
    if(this.paired)return this.note('Switch to solo to lay a course.')
    const reason=scene.courses.begin(scene.id,scene.area+' circuit')
    if(reason)return this.note(reason)
    this.placeBeforeTest=this.choice
    this.show('game')
  }
  private async finishCourse(name:string){
    const course=this.scene.courses.draft
    if(!course?.gates.length||this.screen!=='course-name')return
    const old=course.name
    course.name=name.trim()||old
    this.message='Saving your course…'
    this.show('loading')
    try{
      const entry=await this.courses.add(course)
      await this.race(entry)
      if(this.courses.inMemory(entry.id))this.note('Storage unavailable · download this course before leaving')
    }catch{
      course.name=old
      this.show('course-name')
      this.note('Enter a course name of up to 48 characters.')
    }
  }
  private async race(entry:CourseEntry){
    const {course,record}=entry
    const id=course.save.map
    if(!this.runtime.worlds.has(id)){
      this.message='Opening '+maps[id]+'…'
      this.show('loading')
      await tick()
    }
    try{
      this.placeBeforeTest??=this.choice
      const next=this.runtime.get(id)
      this.scene=next
      this.courses.selected=entry
      next.stopInput()
      next.courses.race(course)
      this.hosting?.rekey('course')
      if(record)next.fields.ghost.load(course,record,this.runtime.prefs.avatar)
      else next.fields.ghost.clear()
      next.motion.clear()
      this.runtime.clear()
      this.show('game')
      this.runtime.audio.ui('enter')
    }catch(e){
      console.error(e)
      this.endCourse()
      this.note('The course could not open.')
    }
  }
  private endCourse(showLibrary=false){
    this.scene.stopInput()
    this.scene.fields.ghost.clear()
    this.scene.courses.leave()
    this.scene.motion.clear()
    this.courses.selected=undefined
    this.scene=this.runtime.get(this.placeBeforeTest??this.choice)
    this.choice=this.scene.id
    this.placeBeforeTest=undefined
    this.runtime.clear()
    this.hosting?.rekey('course')
    if(showLibrary){
      this.runtime.select(this.scene)
      this.stack=['game']
      this.show('courses')
    }else this.show('game')
  }
  private async trial(index:number){
    const trial=trials[index]
    if(!trial)return
    if(!this.runtime.worlds.has(trial.map)){
      this.message='Opening '+maps[trial.map]+'…'
      this.show('loading')
      await tick()
    }
    try{
      const next=this.runtime.get(trial.map)
      this.placeBeforeTest??=this.choice
      if(this.scene!==next&&this.scene.trials.current){
        this.scene.trials.leave()
        this.scene.motion.clear()
      }
      this.scene=next
      this.scene.trials.start(index)
      this.hosting?.rekey('trial')
      this.scene.tick()
      this.scene.motion.clear()
      this.runtime.clear()
      this.show('game')
      this.runtime.audio.ui('enter')
    }catch(error){
      console.error(error)
      this.leave()
      this.note('The field test could not open.')
    }
  }
  private leave(){
    this.scene.trials.leave()
    this.scene.motion.clear()
    this.runtime.clear()
    this.scene=this.runtime.get(this.placeBeforeTest??this.choice)
    this.choice=this.scene.id
    this.placeBeforeTest=undefined
    this.hosting?.rekey('trial')
    this.show('game')
    this.note('Back in your sandbox')
  }

  private refreshDesigns(){
    const list=host.querySelector('#designs')
    if(list)list.innerHTML=designList(this)
  }
  private async saveBuild(name:string){
    const current=this.workshop.draft
    if(!current||this.screen!=='workshop')return
    const button=host.querySelector<HTMLButtonElement>('#design-form button')
    if(!button||button.disabled)return
    button.disabled=true
    try{
      const design={...current.design,name:name||current.design.name}
      await this.workshop.save(design,current.image)
      this.refreshDesigns()
      this.runtime.audio.ui('save')
      this.note('Saved “'+design.name+'”')
    }catch(error){
      console.error(error)
      this.note('Could not save this design. Use Download to keep a file.')
    }finally{button.disabled=false}
  }
  private async refreshSaves(){
    try{
      this.saves=await this.archive.list()
      this.saveError=false
    }catch{
      this.saves=[]
      this.saveError=true
    }
    if(this.screen==='saves')this.paint()
  }
  private async save(name:string,quick:boolean){
    const scene=this.scene
    if(scene.trials.current||this.cover||scene.timeline.active)return
    try{
      const data=this.online.copySave()??scene.timeline.save(scene.id)
      const photo=this.runtime.thumbnail(scene)
      await this.archive.put(quick?'quick':'scene-'+data.time,name,photo,data)
      this.runtime.audio.ui('save')
      this.note(quick?'Quick save complete':'Saved “'+name+'”')
      if(!quick)await this.refreshSaves()
    }catch(error){
      console.error(error)
      this.note('Could not save here. Export a .bay file instead.')
    }
  }
  load(save:FieldSave){
    const running=this.runtime.worlds.get(save.map)?.started
    const start=()=>{void this.travel(save.map,save)}
    if(running)this.ask('Load this scene?','This replaces the current sandbox in '+maps[save.map]+'. Saved files stay intact.','Load scene',start)
    else start()
  }
  private async slot(id:string,downloadOnly=false){
    try{
      const entry=await this.archive.get(id)
      if(!entry)return this.note(id==='quick'?'No quick save yet':'This scene could not be opened.')
      if(downloadOnly)exportSave(entry.save)
      else this.load(entry.save)
    }catch{this.note('This scene could not be opened.')}
  }
  private async import(f:File){
    try{
      if(f.size>28*1024*1024)throw new Error()
      const data:unknown=JSON.parse(await f.text())
      if(!validSave(data))throw new Error()
      this.load(data)
    }catch{this.note('Choose a valid Fortune’s Mod .bay file under 28 MB.')}
  }
  private async review(){
    if(this.preparing||this.director||this.screen!=='photo')return
    const {timeline,trials,courses}=this.scene
    if(trials.current||courses.active||timeline.duration<.1)return
    this.preparing=true
    this.paint()
    await tick()
    if(this.screen!=='photo'||!this.preparing)return
    try{this.director=new Director(this)}
    catch{this.note('This replay couldn’t be opened. Your game is still paused.')}
    this.preparing=false
    this.paint()
  }
  private snap(){
    const engine=this.runtime,o=engine.o
    const photo=this.screen==='photo'
    const old=o.scale
    try{
      if(photo){
        o.scale=1
        o.size()
      }
      if(this.director)this.director.draw(0)
      else engine.draw(this.scene,photo?'photo':'pause',0)
      this.canvas.toBlob(blob=>{
        if(blob){
          download(blob,`Fortunes Mod - ${this.scene.name} - ${Date.now()}.png`)
          this.note('Photo saved')
        }else this.note('Could not capture photo')
      },'image/png')
      engine.audio.ui('save')
    }finally{
      if(o.scale!==old){o.scale=old;o.size()}
    }
  }

  command(cmd:string,value=''){
    const {scene,runtime:r}=this
    const {hand:h,player:p,trials:t,timeline:history}=scene
    const testing=!!t.current
    if(!cmd||this.screen==='loading')return
    if(this.director?.printing){
      if(cmd==='cancel-export'||cmd==='back')this.director.cancel()
      return
    }
    if(this.director&&cmd.startsWith('reel-'))return this.director.command(cmd.slice(5),value)
    if(cmd.startsWith('net-'))return this.online.command(cmd,value)
    if(this.screen==='photo'&&!['review','fold','snap','back'].includes(cmd))return
    const session=scene.courses
    if(session.active&&this.screen==='game'&&!['back','pause','retry','cockpit','horn','flashlight','photo','snap','hud','add-gate','remove-gate','finish-course'].includes(cmd))return
    if(this.screen!=='game'&&cmd!=='back')r.audio.ui('select')
    if(testing&&!(cmd==='stunt'&&t.current?.id==='plunge')&&['map','places','world','jump','inventory','workshop','saves','quicksave','quickload','again','flight','stunt','join','solo','couch','undo','copy','reset'].includes(cmd)){
      this.note('Available in sandbox mode')
      return
    }
    if(p.tumbling&&['copy','repair','tool','workshop'].includes(cmd)){
      this.note(this.input.touch?'Get up first':this.paired?'Press N to get up':'Press K to get up')
      return
    }
    if(this.online.on&&(cmd==='join'||cmd==='solo'||cmd==='couch'))return this.note(COPY.couch)
    const guest=this.visiting
    if(guest){
      const role=GUEST_COMMANDS[cmd]
      if(role==='host')return this.note(COPY.hostOnly)
      if(role==='rewind')return this.note(COPY.rewindOnly)
      if(role==='copy'){
        const save=this.online.copySave()
        if(cmd==='export'&&save)exportSave(save)
        else void this.save('Quick save',true)
        return
      }
      if(cmd==='stunt'||cmd==='horn'||cmd==='regroup'){
        guest.order({verb:cmd})
        if(cmd==='regroup')this.show('game')
        return
      }
      if(cmd==='cockpit'&&p.fleet.current)return void guest.order({verb:'cockpit',on:!p.cockpit})
      if(cmd==='flight'){
        guest.fly()
        this.note(p.flying?'Back on foot':'Free flight')
        return
      }
    }
    switch(cmd){
      case 'back':this.back();break
      case 'accept':this.confirm.run();break
      case 'start':
        if(this.cover)void this.travel(this.choice)
        else this.show('game')
        break
      case 'home':
        if(this.online.on&&!this.online.ended){
          const g=!!guest
          this.ask(g?'Leave this session?':'End this session?',g?'Save a copy first to keep this world.':'Everyone else goes back to their title screen. Your world stays here.',g?'Leave':'End session',()=>{
            if(g){
              this.visiting?.leave()
              this.online.close()
            }else this.online.command('net-end','')
            this.show('home')
          })
        }else{
          if(guest)this.online.close()
          this.show('home')
        }
        break
      case 'online':this.online.open();break
      case 'pause':this.open('pause');break
      case 'join':case 'solo':
        this.paired=cmd==='join'
        if(this.cover)void this.travel(this.choice)
        else{
          history.split(this.paired)
          this.show('game')
        }
        break
      case 'regroup':
        if(history.guest){
          history.edit()
          history.guest.regroup()
          this.show('game')
        }
        break
      case 'guide':case 'couch':case 'credits':case 'places':case 'tests':case 'map':case 'photo':case 'options':case 'inventory':this.open(cmd);break
      case 'chapter':
        if(trials.some(t=>t.map===value)){
          this.chapter=value as MapId
          this.paint()
        }
        break
      case 'courses':void this.library();break
      case 'course-list':this.endCourse(true);break
      case 'lay':this.layCourse();break
      case 'add-gate':{
        const reason=session.add()
        if(reason)this.note(reason)
        break
      }
      case 'remove-gate':
        if(session.undo())this.note('Last gate removed')
        if(this.screen==='pause')this.paint()
        break
      case 'finish-course':
        if(!session.draft?.gates.length)this.note('Place a gate to mark the finish first')
        else this.open('course-name')
        break
      case 'end-course':
        if(session.draft?.gates.length)this.ask('Discard this course?','Your sandbox will return to the start of this lap.','Discard',()=>this.endCourse())
        else this.endCourse()
        break
      case 'race':case 'export-course':case 'delete-course':{
        const entry=value?this.courses.list.find(e=>e.id===value):this.courses.selected
        if(!entry)break
        if(cmd==='race')void this.race(entry)
        else if(cmd==='export-course')this.courses.export(entry.course)
        else this.ask('Delete this course?',`The local course “${entry.course.name}” and its best time will be removed.`,'Delete',()=>{
          this.back()
          void this.courses.remove(entry.id).then(()=>{
            if(this.screen==='courses')this.paint()
          }).catch(()=>this.note('Could not delete the course.'))
        })
        break
      }
      case 'import-course':courseFile.click();break
      case 'trial':void this.trial(Number(value));break
      case 'leave':this.leave();break
      case 'retry':
        if(session.run&&this.courses.selected)void this.race(this.courses.selected)
        else if(t.current)void this.trial(trials.indexOf(t.current))
        break
      case 'world':void this.travel(value as MapId);break
      case 'jump':
        scene.move(Number(value))
        r.rig.clear()
        this.show('game')
        break
      case 'reset':
        this.ask('Reset '+scene.name+'?','Remove your changes to this map and restore all original objects.','Reset map',()=>{
          scene.reset()
          r.clear()
          this.hosting?.rekey('reset')
          this.show('game')
        })
        break
      case 'resume':this.show('game');break
      case 'workshop':
        this.workshop.select(scene)
        this.open('workshop')
        void this.workshop.load().then(()=>this.refreshDesigns())
        break
      case 'open-design':designFile.click();break
      case 'download-draft':{
        const design=this.workshop.draft?.design
        const title=host.querySelector<HTMLInputElement>('#design-form input')?.value.trim()
        if(design)this.workshop.export({...design,name:title||design.name})
        break
      }
      case 'place-design':case 'export-design':case 'delete-design':{
        const plan=this.workshop.patterns.find(d=>d.id===value)
        if(!plan)break
        if(cmd==='place-design'){
          h.placing(h.lastItem,undefined,plan.design)
          this.show('game')
        }else if(cmd==='export-design')this.workshop.export(plan.design)
        else this.ask('Delete design?','Remove “'+plan.design.name+'” from this browser. Machines in the world stay where they are.','Delete',()=>{
          this.back()
          void this.workshop.remove(value).then(()=>this.refreshDesigns()).catch(()=>this.note('Could not delete the design.'))
        })
        break
      }
      case 'category':
        this.category=value
        this.search=''
        element<HTMLInputElement>('input[type=search]',host).value=''
        filterToys(this)
        break
      case 'color':
        this.paintIndex=Number(value)
        element('.colors',host).outerHTML=paintBox(this)
        break
      case 'spawn':
        if(!catalog.includes(value as Item))break
        h.lastTint=this.paintIndex<0?undefined:swatches[this.paintIndex]
        h.placing(value as Item,h.lastTint)
        this.show('game')
        break
      case 'again':h.repeat();break
      case 'emitter':
        if(!emitters[Number(value)])break
        h.flavor=Number(value)
        h.select(8)
        this.show('game')
        break
      case 'tool':
        if(p.fleet.driver)break
        if(testing&&t.current?.id!=='ballast'&&Number(value)===6){this.note('Recycle is disabled during field tests');break}
        h.select(Number(value))
        if(this.screen!=='game')this.show('game')
        break
      case 'copy':h.copy();break
      case 'stunt':
        t.go()
        h.cancel()
        history.edit()
        if(p.tumbling)p.recover()
        else if(!p.dive(r.prefs.avatar,swatches[r.prefs.outfit]))this.note('Clear some space before diving')
        h.target()
        r.rig.clear()
        break
      case 'flight':
        h.cancel()
        p.toggleFlight()
        this.note(p.flying?'Free flight':'Back on foot')
        break
      case 'horn':
        if(!p.fleet.current)break
        // Guests hear the host's horn as a positional effect.
        if(this.hosting)scene.bay.effect('horn',v(p.fleet.current.p.body.translation()),1,up,p.fleet.current.p)
        else r.audio.horn(p.fleet.current.p.spec.item)
        break
      case 'cockpit':
        if(p.fleet.current)p.cockpit=!p.cockpit
        else if(!p.tumbling){
          r.prefs.thirdPerson=!r.prefs.thirdPerson
          keepPreferences(r.prefs)
          r.rig.clear()
        }
        break
      case 'repair':
        if(!testing||t.current?.id==='repair')h.repair()
        else this.note('Available in sandbox mode')
        break
      case 'slow':r.slow=!r.slow;break
      case 'flashlight':r.flashlight=!r.flashlight;break
      case 'hud':this.noHud=!this.noHud;break
      case 'undo':
        if(history.undo()){
          scene.motion.clear()
          r.clear()
          this.note('Undone')
        }else this.note('Nothing to undo')
        break
      case 'quicksave':void this.save('Quick save',true);break
      case 'quickload':void this.slot('quick');break
      case 'saves':
        this.open('saves')
        void this.refreshSaves()
        break
      case 'load':void this.slot(value);break
      case 'delete':
        this.ask('Delete this save?','This removes the local copy of “'+(this.saves.find(e=>e.id===value)?.name??'')+'”.','Delete',()=>{
          this.back()
          void this.archive.delete(value).then(()=>this.refreshSaves()).catch(()=>this.note('Could not delete the save.'))
        })
        break
      case 'export-slot':void this.slot(value,true);break
      case 'export':exportSave(history.save(scene.id));break
      case 'import':file.click();break
      case 'review':void this.review();break
      case 'fold':this.folded=!this.folded;this.paint();break
      case 'snap':this.snap();break
      case 'hour':
        scene.bay.settings.cycle=false
        scene.bay.settings.night=Number(value)
        this.paint()
        break
      case 'avatar':
        if(value==='auditor'||value==='foreman'){
          r.prefs.avatar=value
          keepPreferences(r.prefs)
          this.online.looked()
          const buttons=host.querySelectorAll<HTMLButtonElement>('[data-cmd=avatar]')
          for(const b of buttons)b.classList.toggle('chosen',b.dataset.value===value)
        }
        break
      case 'outfit':
        r.prefs.outfit=Number(value)
        keepPreferences(r.prefs)
        this.online.looked()
        element('.colors',host).outerHTML=paintBox(this,true)
        break
      case 'mute':case 'defaults':case 'quality':
        if(cmd==='mute')r.prefs.muted=!r.prefs.muted
        else if(cmd==='defaults')Object.assign(r.prefs,defaults,{name:r.prefs.name})
        else if(TIERS.includes(value as Tier))r.prefs.quality=value as Tier
        r.apply(cmd!=='mute')
        keepPreferences(r.prefs)
        this.paint()
        break
      case 'fullscreen':
        void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
          .catch(()=>this.note('Fullscreen is unavailable in this browser'))
        break
    }
  }
}
