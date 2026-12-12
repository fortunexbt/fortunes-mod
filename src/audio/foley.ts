import type { Vector3 } from 'three'
import type { Item } from '../sim/catalog'
import type { Tool } from '../sim/hand'
import type { Effect } from '../sim/types'
import type { Mixer } from './mixer'
import { diversion } from './diversions'
import { ground } from './ground'
import { FieldAudio } from './fields'
import { between, ratio, unit } from './synthesis'
import type { Voice } from './voices'

export type Cue='enter'|'back'|'select'|'tick'|'win'|'save'|'fail'

const voicings=[
  [40,47,51,54,59],[36,43,47,50,55],[43,50,54,57,62],[38,45,50,52,61],
  [45,52,55,59,64],[41,48,53,57,60,67],[35,42,50,54,59],[38,45,49,55,60],
]
const resonances:Partial<Record<Item,[Voice,number]>>={
  soda:['can',1],billiards:['wood',.73],watercooler:['plastic',.71],typewriter:['rattle',1.14],
  vending:['chassis',.77],standee:['wood',1.43],tape:['plastic',1.54],horse:['wood',.94],
  turntable:['plastic',1.1],angleLamp:['sheet',1.63],globe:['ball',1.21],beacon:['plastic',1.21],
  deskFan:['rattle',1.28],form:['scuff',1.44],
  forklift:['chassis',.48],carton:['cloth',1.33],pallet:['wood',.91],drum:['drum',1],buggy:['chassis',.74],wagon:['chassis',.63],launch:['chassis',.92],jet:['chassis',.89],fridge:['chassis',1.18],
  container:['drum',.61],bowling:['steel',.56],plank:['wood',1.45],wall:['concrete',.77],
  beam:['steel',1.41],plate:['steel',.83],pin:['pin',1],ball:['ball',1],tire:['rubber',.64],
  chair:['plastic',.83],toilet:['ceramic',1],bin:['drum',.71],stop:['sheet',1],
  bottle:['glass',1.39],monitor:['plastic',.61],washer:['chassis',1.09],cart:['rattle',.93],
  printer:['plastic',.72],desk:['wood',.91],melon:['rubber',.74],
  cone:['rubber',1.51],buoy:['ball',.84],piano:['wood',.72],sofa:['cloth',.72],
  pip:['cloth',1.18],torso:['cloth',1.18],head:['plastic',1.16],duck:['rubber',1.26],
}

export class Foley {
  rain=0
  clock?:{time:number}
  position?:Vector3
  tool:Tool='lift'
  private side=1
  private nextPip=0
  private nextDuck=0
  private nextVoice=0
  private nextHorn=0
  private ruptureEnd=-1
  private ruptures=0
  private lastUse=0
  private nextPiano=0
  private nextTick=0
  private nextSkid=0
  private lastChord=1
  private windowEnd=-1
  private breaks=0
  private beeps=0
  private hits=0
  private spray=0

  private readonly fields:FieldAudio
  constructor(private mix:Mixer){this.fields=new FieldAudio(mix)}

  horn(item:Item,gain=1){
    const m=this.mix,t=m.time
    if(!m.fxOn||t<this.nextHorn||gain<=0)return
    this.nextHorn=t+.21
    if(item==='chair'||item==='sofa'||item==='toilet'||item==='cart'){
      const pitch=item==='toilet'?.69:item==='sofa'?.78:item==='chair'?1.39:1.13
      const sound=item==='toilet'?'ceramic':item==='sofa'?'squeak':item==='chair'?'hinge':'bell'
      m.play(m.world,'honk',.165*gain,pitch*m.slow,t)
      m.play(m.world,sound,.147*gain,pitch*m.slow,t+.095,.123)
      return
    }
    m.play(m.world,'honk',.225*gain,(item==='launch'?.61:item==='wagon'?.87:item==='jet'?1.39:item==='forklift'?1.14:1)*m.slow,t)
    if(item==='jet')m.play(m.world,'pip',.091*gain,1.3,t+.12)
  }

  ui(kind:Cue){
    const m=this.mix,t=m.time
    if(!m.fxOn)return
    if(kind==='tick'){
      if(t<this.nextTick)return
      this.nextTick=t+.048
      m.play(m.ui,'click',.067,between(1.47,1.61),t,0,.048)
      return
    }
    const back=kind==='back'||kind==='fail'
    m.play(m.ui,'click',.124,back?.77:1.04,t)
    if(kind==='select'){
      m.play(m.ui,'chime',.054,1.503,t+.008,0,.099)
      return
    }
    const notes={enter:[57,62],back:[57,50],fail:[50,49],win:[50,57,60,65],save:[53,60,64]}[kind]
    const win=kind==='win'
    if(win)m.duck(.8)
    for(let i=0;i<notes.length;i++){
      const tone=ratio(notes[i]-69)
      const at=t+.013+i*(win?.104:.061)
      m.play(m.ui,'chime',win?.068:.054,tone,at,(i-1)*.075,win?.71:.21)
      if(win||kind==='save')m.play(m.ui,'tine',win?.058:.041,tone*1.5,at+.009,.05,win?.87:.42)
    }
  }

  private piano(e:Effect,volume:number) {
    const m=this.mix
    if(m.time<this.nextPiano)return
    this.nextPiano=m.time+.24
    this.lastChord=(this.lastChord+1+Math.floor(between(0,voicings.length-1)))%voicings.length
    const keys=voicings[this.lastChord]
    const spot=m.at(e.point,volume,15,.47)
    if(!spot)return
    for(let i=0;i<keys.length;i++){
      spot.play('upright',between(.47,.67),ratio(keys[i]-57),i*.011+between(0,.009))
    }
  }
  private use(e:Effect) {
    const m=this.mix,t=m.time
    if(e.item==='washer'&&e.power<.78){
      m.at(e.point,.129,11,.16)?.play('rattle',.68,between(.74,1.08))
        .play('chassis',.74,between(.84,1.13),.033)
      return
    }
    if(t<this.lastUse)return
    this.lastUse=t+.121
    if(e.item==='piano')return this.piano(e,.326)
    const spot=m.at(e.point,.238,10,.23)
    if(!spot)return
    const rate=between(.94,1.074)
    switch(e.item){
      case 'toilet':
        spot.play('latch',.67,.88).play('ceramic',.36,1.1,.048).play('flush',1.04,rate,.081)
        break
      case 'chair':
        spot.play('latch',.49,1.38).play('hinge',.66,rate*1.22,.043)
          .play('spray',.31,.91,.086).play('rattle',.57,rate*1.31,.244)
        break
      case 'bin':
        spot.play('latch',.88,.714).play('hinge',.37,rate*.68,.066)
          .play('drum',1.26,.681,.605).play('sheet',.86,.79,.626)
          .play('rattle',.74,.728,.733).play('sheet',.37,.93,.854)
        break
      case 'stop':
        spot.play('sheet',1.19,rate).play('rattle',.61,1.06,.029)
          .play('steel',.41,1.47,.112)
        break
      case 'bottle':
        spot.play('glass',.54,1.18*rate).play('glug',.81,rate,.096)
        break
      case 'monitor':
        spot.play('click',.88,.83).play('degauss',.87,rate,.041).play('arc',.26,1.33,.142)
        break
      case 'washer':
        spot.play('latch',.78,.76).play('spin',.96,rate,.09)
          .play('chassis',.74,.91,1.81).play('rattle',.5,.87,2.13)
        break
      case 'cart':
        spot.play('rattle',1.13,rate).play('hinge',.53,rate*1.38,.096)
          .play('rattle',.76,1.23,.391).play('latch',.41,1.58,.81)
        break
      case 'printer':
        spot.play('click',.64,.81).play('feed',.89,rate,.04)
          .play('scuff',.71,1.26,1.42).play('latch',.54,.9,1.54)
        break
      case 'desk':
        spot.play('wood',.88,.91).play('latch',.62,.874,.068).play('wood',.52,1.31,.217)
        break
      case 'melon':spot.play('rubber',.78,.71).play('splat',.29,1.25,.04);break
      case 'auditHead':case 'workerHead':case 'auditor':case 'foreman':
        if(t<this.nextVoice&&e.power>.8)break
        spot.play(e.item==='auditHead'||e.item==='auditor'?'huff':'grunt',
          .54+.39*unit(e.power),rate*(.85+.246*unit(e.power)),.043)
        this.nextVoice=t+.81
        break
      case 'pip':case 'head':case 'torso':spot.play('pip',.68,rate*.89);break
      default:
        spot.play('squeak',.89,rate).play('squeak',.53,rate*1.24,.249)
        this.nextDuck=t+.58
    }
  }

  private contact(e:Effect,strength:number) {
    const {item,point,material}=e,m=this.mix
    const shard=item==='shard'
    const [voice,pitch]=(item&&resonances[item])||[material,1]
    const l=unit(strength*.79)
    const power=(.056+l*.4)*(shard?.48:1)
    if(item==='piano'&&strength>.22)this.piano(e,.11+power*.56)
    if(item==='duck'&&strength>.12&&m.time>this.nextDuck){
      this.nextDuck=m.time+.41
      m.at(point,.084+.163*l,9,.21)?.play('squeak',1,between(.94,1.18))
    }
    if((item==='head'||item==='torso'||item==='pip')&&strength>.28&&m.time>this.nextPip){
      this.nextPip=m.time+1.24
      m.at(point,.146,10,.34)?.play('pip',1,between(.94,1.23),.059)
    }
    const spot=m.at(point,power/(1+.095*this.hits),shard?5:7+l*4,.17+l*.17)
    if(!spot)return
    const f=pitch*(shard?between(1.29,2.1):between(.917,1.071))
    spot.play(voice,1,f)
    if(shard)return
    if((item==='workerHead'||item==='auditHead')&&strength>.25&&m.time>this.nextVoice){
      spot.play(item==='workerHead'?'grunt':'huff',.69,between(.88,1.07),.022)
      this.nextVoice=m.time+1.15
    }
    if(item==='bin'||item==='washer'||item==='chair'||item==='desk'||item==='printer'){
      spot.play('rattle',.44+l*.35,item==='bin'?.74:between(.97,1.39),between(.032,.097))
    }
    if(item==='bin'||item==='cart'||item==='stop')spot.play('sheet',.61,f*.91,.048)
    const soft=material==='foam'||material==='rubber'||material==='cloth'
    spot.play(soft?'scuff':'hit',soft?.23:.49+l*.19,between(.77,1.18))
    if(l>.29)spot.play('weight',l*(soft?.38:.77),between(.84,1.22),.005)
    if(Math.abs(e.normal.y)<.7||l>.65){
      spot.play('scuff',.14+.24*l,between(.54,.91),.018)
    }
    if(l>.71&&(voice==='chassis'||item==='container'))spot.play('buckle',.6*l,between(.74,.97),.018)
  }
  private fracture(e:Effect,strength:number) {
    const {point,material}=e,m=this.mix
    const glass=material==='glass',metal=material==='steel',wood=material==='wood'
    const ceramic=e.item==='toilet',bottle=e.item==='bottle',crt=e.item==='monitor'
    const fall=glass||ceramic||crt?'glassFall':wood?'splinters':metal?'buckle':'rubble'
    const level=(.25+strength*.152)/Math.sqrt(this.breaks*.6+.4)
    if(e.item==='melon'){
      m.at(point,level*.86,9,.21)?.play('splat',1,between(.82,1.04))
        .play('crack',.41,1.32).play('splash',.32,1.84,.041)
      return
    }
    const spot=m.at(point,level*(bottle?.48:1),bottle?8:16,.43)
    if(!spot)return
    const rate=between(.86,1.11)*(bottle?1.37:1)
    if(crt)spot.play('degauss',.42,rate,.011).play('arc',.36,1.17,.029)
    if(ceramic)spot.play('ceramic',.79,rate).play('rubble',.61,1.08,.044)
    spot.play('crack',.86,rate*(glass?1.41:metal?.71:1))
      .play(material,.67,rate*.81,.003)
      .play('weight',glass?.47:1.04,rate*(wood?1.11:1),.012)
      .play(fall,.88,rate*(ceramic?.61:1),.018)
    if(this.breaks<=2&&!bottle) {
      // Send a second shower of fragments to the other side of the impact.
      const offset=point.clone()
      offset.x+=between(-2.2,2.2)
      offset.z+=between(-2.2,2.2)
      m.at(offset,level*.61,12,.31,between(.084,.206))?.play(fall,.78,rate*1.35)
        .play(material,.39,rate*1.67,.128)
        .play(metal?'latch':'scuff',.42,rate*.71,.272)
    }
    if(e.item==='piano')this.piano(e,.39)
    if(point.distanceTo(m.ear)<26)m.duck(.52)
  }

  private step(e:Effect){
    const m=this.mix,t=m.time
    const landing=e.kind==='land'
    const p=e.power
    const vol=landing?.237+p*.108:.106+p*.076
    const other=this.position&&this.position.distanceToSquared(e.point)>9
    if(!landing&&!other)this.side*=-1
    const pan=landing?0:this.side*.136
    const rate=between(.89,1.086)*(landing?.83:1)*m.slow
    const floor=e.item?e.material:ground(m.map,e.point,other?0:m.roof)
    const powder=floor==='snow'||floor==='salt',soft=powder||floor==='grass'||floor==='cloth'
    const voice=floor==='snow'&&this.side<0?'powder':floor
    // A second player shares the listener. Route their steps through the
    // normal world panner instead of alternating them in our own boots.
    if(other){
      m.at(e.point,vol,6,.25)?.play('step',soft?.53:.84,rate/m.slow)
        .play(voice,soft?.93:.48,between(.86,1.08),.011)
        .play(landing?'weight':'scuff',landing?.84:.37,.81,.032)
      return
    }
    m.play(m.world,'step',vol*(soft?.67:1),rate,t,pan)
    m.play(m.world,'scuff',vol*between(.32,.54)*(soft?.48:1),between(.74,1.14)*m.slow,t+between(.016,.054),pan)
    if(landing)m.play(m.world,'weight',.22*p,1.08*m.slow,t+.004)
    if(this.rain>.11)m.play(m.world,'spray',vol*this.rain*.58,between(1.43,2.2)*m.slow,t+.024,pan)
    const layer=soft?1.21:floor==='ice'?.79:floor==='concrete'?.35:.59
    m.at(e.point,vol,5,soft?.13:.31)?.play(voice,layer,between(.84,1.11),.008)
    if(floor==='salt')m.play(m.world,'snow',vol*.58,rate,t+.021,pan)
  }

  event(e:Effect){
    const m=this.mix
    if(!m.fxOn||m.mode==='rewind'||!Number.isFinite(e.power))return
    const {kind,point,item}=e,t=m.time
    const p=Math.max(.035,Math.min(2.5,e.power)),rate=between(.92,1.08)
    if(t>this.windowEnd){
      this.windowEnd=t+.063
      this.hits=this.breaks=this.spray=this.beeps=0
    }
    switch(kind){
      case 'cast':case 'detonate':case 'aftershock':case 'cataclysm':return this.fields.event(e)
      case 'foot':case 'land':return this.step(e)
      case 'clink':
        if(++this.hits<=7&&!diversion(m,e,t))this.contact(e,p)
        return
      case 'smash':
        if(++this.breaks<=4)this.fracture(e,p)
        return
      case 'splash':
        if(++this.spray>4||diversion(m,e,t))return
        m.at(point,(.113+.197*p)/Math.sqrt(this.spray),13,.23)
          ?.play('splash',1,rate/(.72+.29*p))
          .play('bubbles',.38,rate,.093)
          .play('spray',.38,rate,.164)
        return
      case 'skid':
        if(t<this.nextSkid)return
        this.nextSkid=t+.121
        m.at(point,.081*p,7,.096)?.play('scuff',1,rate*.74).play('spray',this.rain,1.54)
        return
      case 'squeak':if(!diversion(m,e,t))this.use(e);return
      case 'complete':return this.ui('win')
      case 'ring':
        m.at(point,.22,19,.4)?.play('chime',1,1.33).play('chime',.79,2,.079)
        return
      case 'beep':
        if(item==='turntable'||item==='beacon'){
          if(point.distanceToSquared(m.ear)<60*60&&++this.beeps<=5)diversion(m,e,this.clock?.time??t)
          return
        }
        return this.ui('select')
      case 'wind':
        m.at(point,.17*p,23,.28)?.play('sweep',1,rate*.45)
        return
      case 'pulse':case 'push':case 'pull':{
        const pull=kind==='pull'
        m.duck(.46)
        m.play(m.world,'latch',.172,rate*m.slow,t,.16)
        m.play(m.world,pull?'field':'unwind',.205,rate*m.slow,t+.011,.11)
        m.at(point,.354+.114*p,24,.52)
          ?.play(pull?'field':'pressure',.98,rate/(.87+.111*p))
          .play('sweep',.65,pull?-rate:rate*.77)
          .play(pull?'weight':'crack',.52,rate*.76,pull?.216:.017)
        return
      }
      case 'launch':
        m.play(m.world,'unwind',.198,rate*1.07*m.slow,t,.147)
        m.at(point,.31,14,.32)?.play('sweep',1,rate).play('weight',.64,1.27)
          .play(item==='spring'?'spring':'latch',.68,rate,.015)
        return
      case 'boost':
        m.at(point,.21*p,15,.33)?.play('sweep',1,rate*.63).play('pressure',.88,1.28)
          .play('field',.42,rate,.048)
        return
      case 'rupture':{
        if(point.distanceToSquared(m.ear)>58*58)return
        // Several joints can go on one physics step. Layer three transients
        // under one low thump and leave space for the actual surface impact.
        if(t>this.ruptureEnd){
          this.ruptureEnd=t+.168
          this.ruptures=0
        }
        if(this.ruptures>=3)return
        const n=this.ruptures++
        const level=(.172+Math.sqrt(p)*.116)/(1+n*.74)
        m.at(point,level,8.4,.136,n*.017)
          ?.play('rupture',1.12,rate*(.92+n*.143))
          .play('cloth',.49,rate*.83,.004)
          .play('weight',n===0?.58:0,1.23,.006)
        return
      }
      case 'tear':
        if(++this.breaks>5||diversion(m,e,t))return
        m.at(point,.124+.107*p,15,.4)?.play('crack',.87,rate*.68)
          .play(e.material==='wood'?'splinters':e.material==='concrete'&&p>.7?'rubble':'cable',.91,rate,.012)
        return
      case 'key':
        if(diversion(m,e,t))return
        if(item==='washer'&&p>.74)m.at(point,.172,11,.21)?.play('spin',1,rate,.073)
        m.at(point,.088+.119*p,9,.18)?.play(p<.5?'click':'latch',1,rate)
          .play(p>.74?'field':'unwind',p*.66,p>.74?1.47:1.29,.047)
        return
      case 'weld':
        m.play(m.world,'click',.074,rate,t,.18)
        m.at(point,.251,13,.27)?.play('latch',.77,.91,.047)
          .play(this.tool==='cable'?'cable':this.tool==='axle'?'steel':'arc',1,rate)
          .play('hit',.61,1.26,.14)
        return
      case 'spark':
        m.play(m.world,'click',.116,rate,t,.138)
        m.at(point,.19,11,.16)?.play('spray',1,rate*1.26).play('scuff',.51,rate,.082)
        return
      case 'zap':
        m.at(point,.236,12,.36)?.play('arc',1,rate).play('field',.59,rate*1.49)
        return
      case 'pin':
        m.at(point,.218,14,.21)?.play('latch',1,rate).play('chime',.31,1.5,.053)
        return
      case 'grip':case 'release':{
        const grab=kind==='grip'
        m.play(m.world,grab?'field':'unwind',grab?.145:.105,(grab?1.14:1.47)*rate*m.slow,t,.12)
        m.at(point,.153,12,.15)?.play(grab?'latch':'click',1,rate).play('sweep',.41,2.1)
        return
      }
      case 'pop':
        m.at(point,.234,11,.22)?.play('hit',1,rate).play('ball',.79,rate*1.4)
        return
      case 'rebuild':case 'spawn':case 'erase':{
        const erase=kind==='erase'
        m.play(m.world,'click',.124,rate*m.slow,t,.128)
        m.at(point,.24,16,.29)?.play('sweep',.77,erase?-1.84:1.68)
          .play(erase?'unwind':'field',.72,rate*1.41)
          .play(erase?'click':'latch',.83,rate,erase?.277:.083)
          .play(erase?'scuff':e.material,.51,rate,erase?.127:.069)
        return
      }
    }
  }
}
