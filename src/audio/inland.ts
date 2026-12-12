import { type Group, Vector3 } from 'three'
import { lake, lower, upper } from '../alpine/plan'
import { circuit } from '../campo/plan'
import type { Explorer } from '../sim/explorer'
import { ground } from './ground'
import type { Mixer } from './mixer'
import { between, unit } from './synthesis'

type Habitat={update(player:Explorer,day:number,wind:number):void}

export function inland(m: Mixer):Habitat{
  if(m.map==='galleria')return new Mall(m)
  if(m.map==='district')return new District(m)
  if(m.map==='alpine')return new Mountain(m)
  return new Airfield(m)
}

const reach=(d:number,r:number)=>1/(1+(d/r)**2)
const sign=()=>Math.random()<.5?-1:1

class Mall {
  private readonly bed
  private readonly hub=new Vector3(0,1.5,1.5)
  private readonly machine=new Vector3(-10.34,2.8,16.3)
  private readonly cabinets=new Vector3(28,7,25.5)
  private readonly kitchen=new Vector3(7,6.7,-47)
  private readonly pa=new Vector3(0,10,9)
  private jets?:{visible:boolean}
  private nextToken=0
  private nextCall=0
  private step=-1

  constructor(private m:Mixer){
    this.nextCall=m.time+between(7,13)
    this.bed={
      motor:m.sustain([1,.6,.22,.07,.29,.17],m.world),
      tread:m.sustain(1.1,m.world),tap:m.sustain(.83,m.world),hiss:m.sustain(1.29,m.world),
      ballast:m.sustain([.18,1,.08,.2,.17],m.world),hood:m.sustain(.98,m.world),
    }
  }

  update(player:Explorer){
    const m=this.m,t=m.time,b=this.bed,{bay}=player
    if(!this.jets){
      const hall=bay.surroundings[0] as {root?:Group}|undefined
      this.jets=hall?.root?.getObjectByName('I quattordici getti')
    }
    const flow=this.jets?.visible?reach(m.ear.distanceTo(this.hub),9):0
    const pan=m.pan(this.hub)
    b.tap(flow*(.055+.012*Math.sin(1.7*t)),946+78*Math.sin(.63*t),pan*.83-.14,.13)
    b.hiss(flow*(.037+.009*Math.sin(1.49*t)),3590,pan*.83+.14,.12)
    const motors=reach(m.ear.distanceTo(this.machine),8)
    b.motor(.032*motors,49.94+.08*Math.sin(3*t),m.pan(this.machine),.16)
    b.tread(.026*motors,208+17*Math.sin(8*t),m.pan(this.machine),.16)
    const link=Math.floor(bay.time*2.8)
    if(this.step!==link){
      this.step=link
      if(motors>.14)m.at(this.machine,.04,7,.22)?.play('latch',.57,link%2?.56:.69)
    }
    const hood=reach(m.ear.distanceTo(this.kitchen),11)
    b.ballast((.006*m.roof+.014*hood),50.02,m.pan(this.kitchen),.22)
    b.hood(.033*hood,312+22*Math.cos(1.28*t),m.pan(this.kitchen),.23)
    if(t>=this.nextToken&&m.ear.distanceToSquared(this.cabinets)<24**2){
      this.nextToken=t+between(4.1,9.3)
      m.at(this.cabinets,.067,11,.43)?.play('relay',.28,1.3).play('token',1,Math.random()<.5?1:1.5,.12)
    }
    if(t>=this.nextCall){
      this.nextCall=t+between(43,65)
      m.at(this.pa,.092,31,.64)?.play('relay',.31,.91).play('closing',1,1,.24).play('relay',.26,.72,3.55)
    }
  }
}

class District {
  private readonly bed
  private readonly car=new Vector3()
  private readonly tram=new Vector3()
  private readonly plant=new Vector3(-29,4,-21)
  private readonly works=new Vector3(-86,13,-101)
  private nextCar:number
  private nextTram:number
  private nextAxle=0
  private nextBell=0
  private nextWorks:number
  private passing=0
  private lane=0
  private direction=1
  private rail=0
  private outbound=1

  constructor(private m:Mixer){
    this.nextCar=m.time+between(.07,.96)
    this.nextTram=m.time+between(4.6,11.8)
    this.nextWorks=m.time+between(6,23)
    this.bed={
      streetL:m.sustain(.91),streetR:m.sustain(1.14),
      road:m.sustain(.82),motor:m.sustain([1,.6,.4,.29,.16,.22,.11,.08,.05]),
      rails:m.sustain(1.36),motorRail:m.sustain([1,.28,.17,.33,.041]),
      freezer:m.sustain([.41,1,.26,.23,.09,.19],m.world),
    }
  }

  update(player:Explorer,day:number){
    const m=this.m,t=m.time,b=this.bed,{night,rain}=player.bay.settings
    const {x,z,y}=m.ear
    const busy=1-.52*night
    const street=Math.min(Math.abs(x),Math.abs(z-40),Math.abs(z+60),Math.abs(x+160),Math.abs(x-156))
    const traffic=(.022+.033*reach(street,28))*busy/(1+Math.max(0,y-9)*.026)
    b.streetL(traffic*(1+.17*Math.sin(.63*t)),151+29*Math.sin(.71*t),-.58,.38)
    b.streetR(traffic*(.86+.16*Math.cos(.83*t)),231+84*Math.sin(.44*t),.56,.36)
    const fridge=reach(m.ear.distanceTo(this.plant),10)
    b.freezer(.021*fridge*(.83+.17*Math.cos(.29*t)),49.89+.14*Math.sin(.8*t),m.pan(this.plant),.24)
    if(t>this.nextWorks){
      this.nextWorks=t+between(8,24)
      if(day>.24)m.outdoors(this.works,.125*day,43,.62)?.play('steel',.89,.81)
        .play('sheet',.86,.49,.136).play('steel',.63,.69,.582)
    }
    if(t>=this.nextCar){
      this.direction=sign()
      this.lane=Math.abs(z-40)<Math.abs(z+60)?40:-60
      this.passing=t+between(3.1,4.6)
      this.nextCar=t+between(9.4,16.9)/busy
    }
    // Distant cross traffic moves along the avenues. Let the sound recede
    // naturally behind a block rather than following the listener around.
    const dt=t-this.passing
    if(this.passing&&Math.abs(dt)<6.4){
      const vx=22*this.direction
      this.car.set(vx*dt,.87,this.lane+this.direction*2.7)
      const d=m.ear.distanceTo(this.car),pan=m.pan(this.car,d)
      const ratio=343/(343+vx*(this.car.x-x)/(d+2))
      const weight=unit(1.52-Math.abs(dt)*.253)*reach(d,41)*(.82+.18*busy)
      b.road(weight*(.061+.042*rain),712*ratio,pan,.145)
      b.motor(.034*weight,(79+4*dt)*ratio,pan,.114)
    }else{
      b.road(0,600)
      b.motor(0,75)
    }
    if(t>=this.nextTram){
      this.outbound=sign()
      this.rail=t+7
      this.nextTram=t+between(28,57)/busy
      this.nextAxle=t+1.35
      this.nextBell=t+between(4.2,6)
    }
    const phase=t-this.rail
    if(this.rail&&Math.abs(phase)<7.8){
      this.tram.set(1.55*this.outbound,2.1,12+phase*14*this.outbound)
      const d=m.ear.distanceTo(this.tram),pan=m.pan(this.tram,d)
      const weight=unit(1.82-Math.abs(phase)*.24)*reach(d,43)
      const ratio=343/(343+14*this.outbound*(this.tram.z-z)/(d+2))
      b.rails(weight*.068,278*ratio,pan,.113)
      b.motorRail(weight*.018,(189+.7*phase)*ratio,pan,.167)
      if(t>=this.nextAxle){
        this.nextAxle=t+between(1.51,1.77)
        m.outdoors(this.tram,.096*weight,38,.44)?.play('bogie',1,ratio)
      }
      if(t>=this.nextBell){
        this.nextBell=Infinity
        const tram=m.outdoors(this.tram,.079,45,.51)
        if(Math.random()<.73)tram?.play('bell',.72,1.13).play('bell',.56,1.15,.231)
        tram?.play('brake',.76,between(.78,1.12),.759)
      }
    }else{
      b.rails(0,278)
      b.motorRail(0,189)
    }
  }
}

class Mountain {
  private readonly bed
  private readonly cabins
  private readonly heights=new Vector3()
  private readonly lakeEdge=new Vector3()
  private nextCrack:number
  private nextPine:number
  private found=false

  constructor(private m:Mixer){
    this.bed={sleet:m.sustain(.84),trees:m.sustain(.95),pass:m.sustain(8.67)}
    this.cabins=['Cabina 01','Cabina 02'].map(name=>({
      name,position:undefined as Vector3|undefined,
      wheels:m.sustain(1.51),gear:m.sustain([1,.5,.18,.27,.12,.19,.09]),
      lastZ:NaN,lastTime:0,next:0,
    }))
    this.nextCrack=m.time+between(2.1,7.6)
    this.nextPine=m.time+between(4,11)
  }

  update(player:Explorer,_day:number,wind:number){
    const m=this.m,b=this.bed,t=m.time
    const {x,y,z}=m.ear,{rain,gust}=player.bay.settings
    const altitude=unit((y-39)/91)
    const cold=unit(.24+.54*altitude+rain*.28+gust*.33)
    const ice=unit(1.48-lake(x,z))*unit(1.18-y/51)
    b.sleet((.013*rain+.017*cold)*wind,2431+262*wind,.67*Math.sin(t*.51),.32)
    b.pass(.021*cold*wind,306+64*wind+36*altitude,.42*Math.sin(t*.3),.31)
    b.trees(.033*wind*(1-.83*altitude)*(1-.89*ice),873+198*wind,-.68,.37)
    if(t>=this.nextCrack){
      this.nextCrack=t+between(9,24)
      this.lakeEdge.set(55+between(-73,73),.16,-225+between(-43,43))
      m.outdoors(this.lakeEdge,.139,36,.64)?.play('fissure',1,between(.61,1.23))
    }
    if(t>=this.nextPine){
      this.nextPine=t+between(11,28)
      this.heights.set(sign()*between(54,88),between(56,73),between(2,111))
      m.outdoors(this.heights,.068,37,.58)?.play('hinge',.47,.53)
        .play('wood',.66,.47,.16).play('snow',.71,.41,.26)
    }
    // Cache the rendered positions, including any interrupted run or fall.
    // The animation and its physics platform share the same world origins.
    if(!this.found){
      for(const area of player.bay.surroundings){
        const root=(area as {root?:Group}).root
        if(!root)continue
        for(const cabin of this.cabins)cabin.position??=root.getObjectByName(cabin.name)?.position
      }
      this.found=true
    }
    const now=player.bay.time
    for(const c of this.cabins){
      const p=c.position
      if(!p)continue
      const elapsed=now-c.lastTime
      if(elapsed>0&&elapsed<.5&&Number.isFinite(c.lastZ)){
        const velocity=(p.z-c.lastZ)/elapsed
        const speed=unit(Math.abs(velocity)/13.96)
        const d=m.ear.distanceTo(p),pan=m.pan(p,d)
        const level=reach(d,29)*speed
        const rate=(343/(343+velocity*(p.z-z)/(d+2)))*m.slow
        c.wheels(.084*level,(202+124*speed)*rate,pan,.121)
        c.gear(.038*level,(51+43*speed)*rate,pan,.149)
        const end=(p.z===lower||p.z===upper)
        const start=(c.lastZ===lower||c.lastZ===upper)
        if(start!==end){
          const carriage=m.outdoors(p,.157,36,.59)
          if(end)carriage?.play('brake',.61,.71).play('latch',.77,.68,.193)
          else carriage?.play('bell',.71,.86).play('bell',.51,.875,.263).play('cable',.48,.57,.341)
        }
        if((p.z+14)*(c.lastZ+14)<0||(p.z+96)*(c.lastZ+96)<0){
          m.outdoors(p,.151,32,.31)?.play('bogie',.83,1.39)
        }else if(speed>.47&&t>c.next){
          c.next=t+between(2.3,4.7)
          m.outdoors(p,.072,27,.39)?.play('rattle',.68,.79).play('cable',.29,1.47,.11)
        }
      }else if(elapsed<0||elapsed>=.5||m.mode==='pause'||m.mode==='menu'){
        c.wheels(0,200)
        c.gear(0,51)
      }
      c.lastTime=now
      c.lastZ=p.z
    }
  }
}

class Airfield {
  private readonly bed
  private readonly plane=new Vector3()
  private readonly grass=new Vector3()
  private readonly shop=new Vector3(-68,2,-31)
  private readonly radio=new Vector3(53,8,-86)
  private nextBird:number
  private nextCricket:number
  private nextRelay:number
  private nextFlyby:number
  private closest=0
  private direction=1
  private altitude=0

  constructor(private m:Mixer){
    this.nextBird=m.time+between(.61,2.34)
    this.nextCricket=m.time+between(.47,1.77)
    this.nextRelay=m.time+between(6,19)
    this.nextFlyby=m.time+between(1.2,4.3)
    this.bed={
      reedsL:m.sustain(1.26),reedsR:m.sustain(1.74),shop:m.sustain(1.38,m.world),
      prop:m.sustain([.71,.54,.27,.72,.24,.14,.12,.079,.084,.06]),
      whirr:m.sustain(1.05),slipstream:m.sustain(.84),asphalt:m.sustain(1.78),
    }
  }
  update(player:Explorer,day:number,wind:number){
    const m=this.m,t=m.time,b=this.bed,{night,rain}=player.bay.settings
    const {x,z,y}=m.ear
    const meadow=ground('campo',m.ear)==='grass'
    const edge=meadow?.045:.018
    const near=unit(1-Math.max(0,y-2)/23)
    b.reedsL(edge*near*wind,1581+224*Math.sin(.876*t),-.71,.25)
    b.reedsR(edge*near*(1.63-wind*.57),1894+263*Math.sin(.77*t),.73,.26)
    b.shop(.043*reach(m.ear.distanceTo(this.shop),12)*(1+.12*Math.sin(1.79*t)),129+wind*12,m.pan(this.shop),.25)
    b.asphalt(near*.03*reach(circuit(x,z),27),328+wind*122,.21,.23)
    if(t>=this.nextRelay){
      this.nextRelay=t+between(12,31)
      m.outdoors(this.radio,.069,14)?.play('relay',1,.84).play('arc',.42,1.63,.069)
      m.at(this.shop,.092,14,.32)?.play('latch',.74,.81).play('brake',.33,.68,.09)
    }
    if(t>=this.nextBird){
      this.nextBird=t+between(2.73,8.17)/(day+.24)
      if(day>.09){
        this.grass.set(x+sign()*between(8,38),between(4,12),z+between(-31,31))
        const f=between(.79,1.18)
        const bird=m.outdoors(this.grass,.053*day,25,.26)
        const call=Math.random()<.43?'finch':'thrush'
        bird?.play(call,.91,f)
        if(Math.random()<.48)bird?.play(call,.75,f*between(.95,1.04),between(1.43,2.36))
      }
    }
    if(t>=this.nextCricket){
      const dusk=unit((night-.21)*2.34)*(1-rain*.94)
      this.nextCricket=t+between(.54,1.47)/(dusk+.25)
      if(dusk>.08){
        this.grass.set(x+sign()*between(6,19),.39,z+between(-14,14))
        const f=between(.81,1.17)
        m.outdoors(this.grass,dusk*(meadow?.024:.014),15,.12)
          ?.play('cricket',.93,f).play('cricket',.77,f*1.013,between(.84,1.14))
      }
    }
    if(t>=this.nextFlyby){
      this.direction=sign()
      this.altitude=between(59,89)
      this.closest=t+between(5.47,7.42)
      this.nextFlyby=t+between(36,72)*(1+.7*night+rain)
    }
    const dt=t-this.closest
    if(this.closest&&Math.abs(dt)<10){
      const v=42*this.direction
      this.plane.set(dt*v,this.altitude+1.7*dt,-53+dt*9)
      const d=m.ear.distanceTo(this.plane),pan=m.pan(this.plane,d)
      const radial=((this.plane.x-x)*v+(this.plane.z-z)*9)/(d+1)
      const pitch=(91+1.2*Math.sin(.82*t))*343/(343+radial)
      const level=reach(d,137)*unit(2.18-Math.abs(dt)*.218)*(1-.53*rain-.24*night)
      b.prop(.039*level*(1+.073*Math.sin(21*t)),pitch,pan,.154)
      b.whirr(.057*level,pitch*3.1,pan,.22)
      b.slipstream(.045*level,pitch*8.74,pan,.18)
    }else{
      b.prop(0,91)
      b.whirr(0,300)
      b.slipstream(0,830)
    }
  }
}
