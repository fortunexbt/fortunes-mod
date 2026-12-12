import { Vector3 } from 'three'
import type { Explorer } from '../sim/explorer'
import type { Hand } from '../sim/hand'
import type { Piece } from '../sim/types'
import type { Ride } from '../sim/vehicles'
import type { Mixer, Mode } from './mixer'
import { elevation, ground } from './ground'
import { between, unit } from './synthesis'

export class Motion {
  private readonly loop
  private readonly fan=new Vector3()
  private readonly well=new Vector3()
  private readonly washer=new Vector3()
  private fanPower=0
  private wellPower=0
  private washPower=0
  private desk?:Piece
  private horse?:Piece
  private globe?:Piece
  private rocker=0
  private nextGlobe=0
  private nextSeat=0
  private nextTrack=0
  private lift=0
  private thrust=0
  private nextScan=0
  private nextRattle=0
  private nextCaster=0
  private nextReverse=0
  private pump=0
  private readonly ray=new Vector3()
  private rolling?:Piece
  private passing?:Piece
  private nextReel=0
  private rideId=0
  private inAir=0
  private descending=0
  private lastMode:Mode='menu'

  constructor(private mix:Mixer){
    const sustain=(shape:number|number[])=>mix.sustain(shape,mix.world)
    this.loop={
      drive:sustain([.89,.32,.13,.29,.12,.08,.23,.04,.031,.067]),
      inverter:sustain([.86,.22,.077,.05,.024]),
      pump:sustain([.66,.47,.15,.28,.26,.24,.05]),hydraulic:sustain(1.91),
      resonance:sustain(2.42),tires:sustain(.97),tread:sustain(1.33),
      slide:sustain(8.6),traction:sustain(3.43),
      turbine:sustain([1,.3,.25,.61,.09,.16,.12,.063,.13]),
      blades:sustain(1.04),jet:sustain(1.66),
      airL:sustain(.81),airR:sustain(.78),flutter:sustain(2.2),
      hold:sustain([1,.13,.38,.04,.16,.07,.08]),field:sustain(3.61),
      focus:sustain([1,.38,.092,.243,.012]),fan:sustain(1.08),
      well:sustain([1,.24,.14,.075,.36]),vapor:sustain(1.56),
      roll:sustain(1.19),scrape:sustain(1.44),pass:sustain(1.67),washer:sustain([1,.36,.19,.52,.11,.13]),
      impeller:sustain(1.11),rotor:sustain([.61,1,.28,.13,.24,.14]),bearing:sustain(4.36),
      exhaust:sustain(.97),driveFan:sustain([1,.16,.41,.13,.22]),fabric:sustain(1.33),
      guestMotor:sustain([1,.53,.17,.31,.16,.12,.19,.09]),guestRoad:sustain(.97),
      spool:mix.sustain([1,.42,.23,.081,.29,.144],mix.ui),tape:mix.sustain(1.81,mix.ui),
    }
  }

  private vehicle(ride:Ride|undefined,rain:number,cockpit:boolean) {
    const m=this.mix,t=m.time,b=this.loop,r=m.slow
    const speed=ride?.speed??0,rpm=ride?unit(ride.rpm):0,level=unit(speed/37)
    const estate=ride?.p.spec.item==='wagon',launch=ride?.p.spec.item==='launch'
    const forks=ride?.p.fork,machine=ride?.machine
    const wheels=machine?.axles??0
    const byRoad=ride&&!launch&&ride.ground>0
    const surface=byRoad?ground(m.map,ride.p.previous,m.roof):'concrete'
    const powder=surface==='snow'||surface==='salt',ice=surface==='ice',turf=surface==='grass'
    const soft=powder||turf
    const plane=ride?.p.spec.item==='avion'
    const car=!!forks||estate||ride?.p.spec.item==='buggy',jet=ride?.p.spec.item==='jet'
    const boost=ride?.boosting?1:0
    const contact=ride?unit(ride.ground/(machine?Math.max(1,wheels*.67):2)):0
    const slip=(ride?.slipping??0)*contact
    const worn=ride?1-unit(ride.p.health):0
    const gear=speed<8?1:speed<16?2:speed<25?3:speed<35?4:5
    const engine=(plane?29+rpm*87:launch?31+rpm*127+Math.sin(t*21)*1.6:forks?32+rpm*39+speed*2.7:estate?33+rpm*46+speed*8.6/gear:38+rpm*113+level*38)*r
    const load=1+boost*.29
    const motor=plane?(.039+rpm*.074)*load:launch?(.032+rpm*.076)*load:car?(.033+rpm*.083)*load:wheels?(.012+rpm*.064+level*.019)*load:0
    const road=contact*Math.sqrt(level)*(car||plane||wheels?1:machine?.68:0)
    const drag=1+Math.sin(t*23+Math.sin(t*11))*(.015+.025*worn)
    const rate=forks?.pump??0
    const tilt=forks?unit(Math.abs(forks.angle-forks.prevAngle)*83):0
    const working=unit(Math.abs(rate)*.79+tilt*.57)
    if(forks&&ride){
      if(this.pump>.37&&working<.12)m.play(m.world,'latch',.063,.63*r,t)
      if(ride.p.prevVel.dot(this.ray.set(0,0,1).applyQuaternion(ride.p.prevRot))>.56&&t>this.nextReverse){
        m.play(m.world,'chime',.086,2.1*r,t,-.2,.195)
        this.nextReverse=t+.73
      }
    }
    this.pump=working
    b.pump(working*(rate>0?.047:.022),(183+119*working+Math.sin(t*23)*3)*r,-.06,.062)
    b.hydraulic(working*(rate>0?.031:.053),(rate>0?665:1226)*r,.16,.069)
    b.drive(motor,engine*drag*(machine?1.82:1),-.09,.046)
    b.inverter(motor*(estate?.067:.15+.16*rpm),engine*3.86+1.23,.143,.078)
    b.resonance(motor*1.04,(136+rpm*320)*r,0,.063)
    b.tires(road*(.103+.042*rain)*(ice?.58:soft?.82:1),
      (ice?1070+831*level:soft?558+473*level:363+781*level)*r,-.147,.071)
    b.tread(road*(.079+.026*boost),(83+124*level)*r,.173,.077)
    const squeal=(741+level*293+Math.sin(22*t)*38+Math.sin(t*7.7)*72)*r
    const side=ride?ride.steer:0
    b.slide(.071*slip*(1-rain*.36)*(soft?.39:1),squeal*(ice?1.78:1),side,.024)
    b.traction(.046*slip*(soft?.67:1),squeal*1.53,-side*.71,.028)
    if(ride&&road>.08&&(soft||ice||rain>.24)&&t>=this.nextTrack){
      this.nextTrack=t+between(.102,.231)*(1.13-.46*level)
      const scrape=powder?'snow':ice?'ice':turf?'grass':'spray'
      m.play(m.world,scrape,road*(ice?.062:.087),between(.61,.96)*r,t,between(-.68,.68))
    }
    const thrust=machine?this.thrust*(.29+rpm*.71)*load:0
    const lift=machine?this.lift*(.35+rpm*.42+level*.27):0
    const wash=launch?ride.ground*unit(level*.96+Math.abs(ride.throttle??0)*rpm*.58):0
    b.exhaust(.147*thrust+wash*.073,(launch?201+322*rpm:354+621*rpm)*r,.23,.073)
    b.driveFan(.036*thrust,(78+93*rpm)*r,-.13,.061)
    b.fabric(.068*lift*(1+.14*Math.sin(t*7.7)),(611+level*243)*r,.21,.23)
    const fan=plane?(.034+rpm*.061)*load:jet?(.084+rpm*.079)*load:0
    const bladeBeat=1+.088*Math.sin((ride?.spin??0)*2)
    b.turbine(fan*.56,(55+rpm*62)*r,.04,.134)
    b.blades(fan*bladeBeat,(plane?62+rpm*127:186+rpm*218)*r,-.41,.054)
    b.jet(fan*.73+wash*.078,(755+rpm*982)*r,launch?side:.48,.136)
    if(ride){
      const item=ride.p.spec.item
      const seating=item==='toilet'?'ceramic':item==='sofa'?'cloth':item==='cart'?'rattle':'hinge'
      if(this.rideId!==ride.p.spec.id){
        this.rideId=ride.p.spec.id
        this.inAir=0
        this.descending=0
        if(machine)m.play(m.world,seating,.146,.93*r,t+.045)
        else m.play(m.world,'field',jet?.17:.116,jet?.73:1.21,t+.051)
        m.play(m.world,'latch',.148,.81,t,-.18)
      }
      if(machine&&t>this.nextSeat&&(road>.091||lift>.25||thrust>.17)){
        const bump=unit(.41+road+Math.abs(ride.steer)*.35)
        this.nextSeat=t+between(.73,1.81)*(1.21-.53*bump)
        m.play(m.world,seating,.083*bump,between(.74,1.29)*r,t,between(-.29,.29))
        if(wheels)m.play(m.world,'click',.061*bump,.81*r,t+.07,.14)
        if(lift>.1)m.play(m.world,'rubber',.056*lift,.74*r,t+.124,-.19)
      }
      if((car||machine)&&ride.ground&&this.inAir>.113){
        const force=unit(.33+this.descending/18)
        m.play(m.world,'weight',.342*force,r,t)
        m.play(m.world,machine?seating:'chassis',.197*force,.8*r,t+.018,-.22)
        m.play(m.world,'latch',.101*force,.83*r,t+.055,.27)
      }
      if(car&&road>.29&&t>this.nextRattle) {
        this.nextRattle=t+between(.43,1.34)*(1.2-level*.46)
        m.play(m.world,'latch',(.039+.04*worn)*road*(cockpit?1.42:1),between(.62,1.06)*r,t,between(-.5,.5))
      }
      this.inAir=ride.air
      this.descending=Math.max(0,-ride.p.prevVel.y)
    }else if(this.rideId){
      this.rideId=0
      m.play(m.world,'unwind',.117,.81,t)
      m.play(m.world,'latch',.152,.97,t+.074,-.21)
    }
  }

  // These are render-side copies of the previous physics step. Never issue
  // extra ray casts or read each rigid body back through the WASM boundary.
  private scan(player:Explorer,hand:Hand) {
    const {ear}=this.mix
    this.nextScan=this.mix.time+.076
    this.fanPower=this.wellPower=this.washPower=0
    this.rolling=this.passing=this.desk=this.horse=this.globe=undefined
    this.lift=this.thrust=0
    const machine=player.fleet.current?.machine
    let bestRoll=0,bestPass=0
    for(const p of player.bay.pieces.values()){
      const {spec,previous,prevVel}=p
      const id=spec.item
      if(p.powered&&p.controlled&&machine?.ids.has(spec.id)){
        if(id==='thruster')this.thrust=unit(this.thrust+.72)
        if(id==='buoy')this.lift=unit(this.lift+.71)
      }
      if(p.powered&&(id==='deskFan'||id==='horse'||id==='globe')){
        const key=id==='deskFan'?'desk':id
        if(previous.distanceToSquared(ear)<(this[key]?.previous.distanceToSquared(ear)??27*27))this[key]=p
      }
      if(p.powered&&(!p.controlled||!machine?.ids.has(spec.id))&&(id==='thruster'||id==='vortex'||id==='washer')){
        const reach=1/(1+previous.distanceToSquared(ear)/149)
        if(id==='washer'&&reach>this.washPower){
          this.washPower=reach
          this.washer.copy(previous)
        }
        if(id==='thruster'&&reach>this.fanPower){
          this.fanPower=reach
          this.fan.copy(previous)
        }
        if(id==='vortex'&&reach>this.wellPower){
          this.wellPower=reach
          this.well.copy(previous)
        }
      }
      const speed2=prevVel.lengthSq()
      if(speed2<1.6||spec.id===player.fleet.driver||machine?.ids.has(spec.id)||hand.held===p||id==='shard'||id==='limb')continue
      const d2=previous.distanceToSquared(ear)
      if(d2>34*34)continue
      const power=speed2/(1+d2/41)
      if(power>bestPass&&speed2>17*17&&spec.mass>1.3){
        this.passing=p
        bestPass=power
      }
      if(power<bestRoll||Math.abs(prevVel.y)>1.65||spec.material==='cloth'&&id!=='chair')continue
      const floor=elevation(this.mix.map,previous)
      if(previous.y<floor-.31||previous.y>floor+spec.size[1]*.5+.21)continue
      this.rolling=p
      bestRoll=power
    }
  }

  private machines(player:Explorer,hand:Hand) {
    const m=this.mix,t=m.time,b=this.loop
    if(t>this.nextScan)this.scan(player,hand)
    const phase=player.bay.time
    const desk=this.desk?.previous,globe=this.globe?.previous
    const air=desk?.104/(1+desk.distanceToSquared(m.ear)/27):0
    const fanPan=desk?m.pan(desk):0
    b.impeller(air*(1+.141*Math.sin(phase*14.23)),526*m.slow,fanPan,.28)
    b.rotor(air*.27,(52.21+.53*Math.sin(phase*3.1))*m.slow,fanPan,.32)
    b.bearing(globe?.033/(1+globe.distanceToSquared(m.ear)/16):0,
      (733+51*Math.cos(phase*4.1))*m.slow,globe?m.pan(globe):0,.163)
    if(globe&&t>this.nextGlobe){
      this.nextGlobe=t+between(1.43,2.38)
      m.at(globe,.046,5,.16)?.play('click',.68,1.37)
    }
    const rocker=Math.floor((phase*5.7+Math.PI*.5)/Math.PI)
    if(this.horse&&this.rocker!==rocker){
      m.at(this.horse.previous,.106,7,.21)?.play('wood',.66,rocker%2?.87:1.13)
        .play('hinge',.41,between(.81,1.14),.025)
    }
    this.rocker=rocker
    // Two voices follow the nearest partner's vehicle.
    let guest:Ride|undefined,near=Infinity
    for(const f of player.fleet.crew){
      const ride=f.current,d=ride?ride.p.previous.distanceToSquared(m.ear):Infinity
      if(d<near){guest=ride;near=d}
    }
    if(guest){
      const {previous,prevVel,spec}=guest.p
      this.ray.subVectors(previous,m.ear)
      const distance=this.ray.length(),side=m.pan(previous,distance)
      const radial=(prevVel.dot(this.ray)-player.velocity.dot(this.ray))/(distance+.16)
      const ratio=343/(343+Math.max(-125,Math.min(125,radial)))
      const jet=spec.item==='jet'||spec.item==='avion',load=unit(guest.rpm),road=unit(guest.speed/29)
      const reach=1/(1+distance*distance/279)
      const motor=guest.machine&&!guest.machine.axles?0:(.049+.067*load)
      b.guestMotor(motor*reach,(jet?56+64*load:37+107*load+32*road)*ratio*m.slow,side,.067)
      b.guestRoad(reach*(jet?.129:(guest.ground?.093:.047)*Math.sqrt(road)),(361+road*613)*ratio*m.slow,side,.062)
    }else{
      b.guestMotor(0,65)
      b.guestRoad(0,450)
    }
    const pan=m.pan(this.well),spin=1+.107*Math.sin(t*11)
    const wobble=Math.sin(player.bay.time*24.6)
    b.washer((.053+.019*wobble)*this.washPower,(59+4.1*wobble)*m.slow,m.pan(this.washer),.039)
    b.fan(.19*this.fanPower,(391+47*Math.sin(t*13))*m.slow,m.pan(this.fan))
    b.well(.085*this.wellPower,(73+7*Math.sin(t*2.7))*m.slow,pan)
    b.vapor(.114*this.wellPower*spin,(316+115*Math.sin(t*4.6))*m.slow,pan)
    if(this.passing){
      const {previous,prevVel}=this.passing
      this.ray.subVectors(previous,m.ear)
      const distance=this.ray.length()
      const radial=(prevVel.dot(this.ray)-player.velocity.dot(this.ray))/(distance+.16)
      const doppler=343/(343+Math.max(-125,Math.min(125,radial)))
      const strength=unit((prevVel.length()-11)/32)/(1+distance*distance/29)
      b.pass(.172*strength,(414+180*strength)*doppler*m.slow,m.pan(previous),.029)
    }else b.pass(0,420,0,.068)
    if(this.rolling){
      const {spec,previous,prevVel}=this.rolling
      const id=spec.item,speed=prevVel.length()
      const smooth=spec.material==='rubber'||id==='bowling'||id==='drum'
      const caster=id==='cart'||id==='chair'
      const speedRatio=unit(speed/17),side=m.pan(previous)
      const level=Math.sqrt(speedRatio)/(1+previous.distanceToSquared(m.ear)/88)
      b.roll(level*(smooth?.103:.071),(97+184*speedRatio)*m.slow,side,.053)
      b.scrape(level*(smooth?.019:.077),(caster?962:587+340*speedRatio)*m.slow,side,.067)
      if(caster&&speed>.9&&t>this.nextCaster){
        this.nextCaster=t+between(.12,.22)+.38/speed
        m.at(previous,.065+speedRatio*.083,7,.13)?.play('rattle',.69,between(1.37,1.81))
          .play('click',.77,between(.74,1.11),.038)
      }
    }else{
      b.roll(0,143)
      b.scrape(0,812)
    }
  }

  private time(){
    const m=this.mix,t=m.time,b=this.loop
    const back=m.mode==='rewind',slow=m.mode==='slow'
    if(m.mode!==this.lastMode){
      if(back){
        m.play(m.ui,'sweep',.221,-1.34,t)
        m.play(m.ui,'field',.162,.71,t)
      }else if(this.lastMode==='rewind'){
        m.play(m.ui,'unwind',.16,1.13,t)
        m.play(m.ui,'latch',.119,1.24,t+.019)
      }else if(slow||this.lastMode==='slow'){
        m.play(m.ui,'sweep',.112,slow?.7:-1.27,t)
      }
      this.lastMode=m.mode
    }
    b.spool(back?.043:0,158+14*Math.sin(t*4.9),-.11,.048)
    b.tape(back?.107:0,1250+650*Math.sin(t*5.4),.15,.048)
    if(back&&t>this.nextReel){
      this.nextReel=t+between(.167,.39)
      m.play(m.ui,'click',.09,-between(.73,1.44),t,between(-.7,.7))
      m.play(m.ui,Math.random()<.54?'cable':'splash',.074,-between(1.35,2.01),t,between(-.46,.46))
    }
  }

  update(player:Explorer,hand:Hand){
    const m=this.mix,b=this.loop,t=m.time
    const ride=player.fleet.current
    const speed=player.velocity.length()
    const rush=unit((speed-4)/39)*(player.cockpit?.75:1)
    const billow=.94+.09*Math.sin(t*5.3)+.037*Math.sin(t*12)
    b.airL(.113*rush*billow,(246+rush*338)*m.slow,-.58)
    b.airR(.116*rush/billow,(311+rush*296)*m.slow,.58)
    b.flutter(.08*rush*rush,(94+43*billow)*m.slow,0)
    const grab=!!hand.held||!!player.grapple,charging=hand.charge>=0
    const charge=unit(hand.charge)
    const strain=hand.held?unit(hand.held.prevVel.length()/23):player.grapple?.88:0
    const power=charging?.039+.072*charge:grab?.028+.036*strain:0
    const pitch=(90+strain*31+charge**2*188)*m.slow
    b.hold(power,pitch*(1+.012*Math.sin(17*t)),.104,.032)
    b.focus(power*(charging?.56:.226),pitch*2.03+4.1,.19,.031)
    b.field(power*(.71+.21*Math.sin(t*16)),pitch*4.16,.144,.041)
    this.vehicle(ride,m.map==='alpine'?0:player.bay.settings.rain*(1-m.roof),player.cockpit)
    this.machines(player,hand)
    this.time()
  }
}
