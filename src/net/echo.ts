import type { Vector3 } from 'three'
import { type Bay, fromLocal, toLocal } from '../sim/bay'
import type { Blueprint } from '../sim/blueprint'
import { emitters } from '../sim/chaos'
import { canWire, isControl } from '../sim/circuit'
import type { Explorer } from '../sim/explorer'
import { Hand, type Tool, tools, type Wield } from '../sim/hand'
import { clamp, heading, STEP, swatches, up, v, vec, type XYZW } from '../sim/kit'
import type { Hint } from '../sim/partner'
import type { Stamp } from '../sim/placement'
import type { Hit, Piece, SoundKind } from '../sim/types'
import { fnv1a } from './ctl'
import type { WireOrder } from './wire'

// Section 4.8: the guest's hand. Every mutator Input or Play calls predicts its
// visible result here and queues the matching deed for the host. Bodies are the
// host's, so nothing here moves one.
export class Echo extends Hand{
  now=0
  // rtt+delay+250, kept current by Visiting.
  ttl=500
  // Last contiguous deed the host has run.
  acked=0
  intern:(b:Blueprint)=>number=b=>fnv1a(JSON.stringify(b))
  designs:(id:number)=>Blueprint|undefined=()=>undefined
  // Placed stamps shown until the host's make with that act lands.
  ghosts:{k:number;stamp:Stamp;until:number}[]=[]
  // The host's grip offset on the held piece, from its newest wield.
  hostAt?:Vector3
  private pending:{k:number;until:number}[]=[]
  private plays:{k:number;kind:SoundKind;until:number}[]=[]
  private sent={flavor:0,tint:0}
  private quiet=false
  private readonly shift=v()
  constructor(bay:Bay,player:Explorer,private readonly out:(o:WireOrder)=>number){
    super(bay,player)
  }
  played(act:number,kind:SoundKind){
    return this.plays.some(p=>p.k===act&&p.kind===kind)
  }
  made(act:number){
    this.ghosts=this.ghosts.filter(g=>g.k!==act)
  }
  // A prediction stands until the host has run its deed or it expires; then the
  // host's wield wins for held, pin, stamp presence and the tool.
  adopt(w:Wield,now:number){
    this.now=now
    this.hostAt=w.held?vec(w.held.at):undefined
    this.pending=this.pending.filter(p=>p.k>this.acked&&p.until>now)
    this.plays=this.plays.filter(p=>p.until>now)
    this.ghosts=this.ghosts.filter(g=>g.until>now)
    if(this.pending.length)return
    this.active=w.tool
    this.flavor=this.sent.flavor=w.flavor
    this.tintIndex=this.sent.tint=w.tint
    const held=w.held&&this.bay.pieces.get(w.held.id)
    if(held!==this.held){
      if(held)this.targetRotation.copy(held.body.rotation())
      this.held=held
    }
    if(w.held)this.offset.fromArray(w.held.at)
    const pin=w.pin&&(w.pin.id?this.bay.pieces.get(w.pin.id):undefined)
    if(!w.pin)this.pin=undefined
    else if(!this.pin||this.pin.part!==pin)this.pin={part:pin,offset:vec(w.pin.at),normal:up.clone(),spring:false}
    const s=w.stamp
    if(!s)this.stamp=undefined
    else if(!this.stamp&&!this.player.fleet.driver&&!this.player.tumbling){
      this.quietly(()=>super.placing(s.item,s.tint===undefined?undefined:swatches[s.tint],s.design?this.designs(s.design):undefined))
      if(this.stamp)Object.assign(this.stamp,{yaw:s.yaw,pitch:s.pitch,depth:s.depth})
    }
  }
  // Section 4.6: how far the held assembly is drawn ahead of the host's pose,
  // read after the mirror has written the host's pose for this frame.
  lead(dt:number){
    const L=this.shift,p=this.held
    if(p&&this.bay.pieces.get(p.spec.id)===p){
      const {eye,direction}=this.player
      const local=eye.clone().addScaledVector(direction,this.depth)
      L.lerp(local.sub(fromLocal(p,this.hostAt??this.offset)),1-Math.exp(-18*dt)).clampLength(0,4)
    }else{
      L.multiplyScalar(Math.exp(-15*dt))
      if(L.lengthSq()<1e-8)L.set(0,0,0)
    }
    return L
  }
  // Local clear with no effect and no deed.
  clear(){
    this.firing=false
    this.held=undefined
    this.stamp=undefined
    this.pin=undefined
    this.charge=-1
    this.beam=undefined
    this.player.grapple=undefined
  }
  override primary(alt=false,repeat=false){
    const {player}=this
    if(player.fleet.driver||player.tumbling)return
    this.target()
    const hit=this.hover,p=hit?.piece
    if(p&&this.tool.id==='lift'&&!this.stamp&&[...this.team].some(h=>h.held===p))return this.notice('Already held')
    if(this.stamp){
      if(!alt)return this.place(repeat)
      this.clear()
      this.deed({verb:'primary',alt})
      return
    }
    const hint=this.hint()
    const k=this.deed({verb:'primary',...(alt?{alt}:{}),...(repeat?{repeat}:{}),...(hint?{hint}:{})})
    switch(this.tool.id){
      case 'lift':
        if(alt)this.held=undefined
        else if(p&&hit)this.hold(hit,k)
        else if(hit){
          player.grapple=hit.point.clone()
          this.play(k,'grip',hit.point,.75)
        }
        break
      case 'pulse':
        if(alt)this.blast(true,k)
        else this.charge=0
        break
      case 'weld':case 'axle':case 'cable':case 'wire':
        if(hit)this.link(hit,alt,this.tool.id,k)
        else this.pin=undefined
        break
      case 'paint':
        // The host cycles the same way, so the swatch is already in step.
        if(alt)this.tintIndex=this.sent.tint=(this.tintIndex+1)%swatches.length
        break
      case 'arc':
        if(alt){
          this.flavor=this.sent.flavor=(this.flavor+1)%emitters.length
          this.firing=false
          this.notice(emitters[this.flavor].name)
        }else this.firing=true
    }
  }
  // A fixed placement goes as a throw: the host's launch places fixed, and its
  // primary would read alt as cancel.
  override place(repeat:boolean,fixed=false){
    const s=this.stamp
    if(!s)return
    const k=this.deed(fixed?{verb:'throw'}:{verb:'primary',...(repeat?{repeat}:{}),place:{at:s.point.toArray(),rot:s.rotation.toArray() as XYZW}})
    this.ghosts.push({k,stamp:{...s,point:s.point.clone(),rotation:s.rotation.clone()},until:this.now+this.ttl})
    this.play(k,'spawn',s.point,.76)
    this.glint(.45)
    if(!repeat||fixed)this.stamp=undefined
  }
  override grasp(hit:Hit){
    const p=hit.piece
    this.hold(hit,this.deed({verb:'primary',...(p?{hint:{id:p.spec.id,at:toLocal(p,hit.point).toArray(),d:hit.distance}}:{})}))
  }
  override gripPin(_p:Piece,whole=false){
    const hint=this.hint()
    this.deed({verb:'primary',alt:true,...(whole?{repeat:true}:{}),...(hint?{hint}:{})})
    this.held=undefined
  }
  override end(){
    const k=this.deed({verb:'end'})
    if(this.charge>=0)this.blast(false,k)
    this.firing=false
    this.charge=-1
    this.letGo(k)
    this.player.grapple=undefined
  }
  override launch(){
    if(this.stamp)return this.place(false,true)
    const k=this.deed({verb:'throw'})
    const p=this.held
    if(this.player.fleet.driver||!p)return
    const at=v(p.body.translation())
    this.letGo(k)
    this.play(k,'launch',at,1.05,this.player.direction.clone(),p)
    this.beam={to:at,kind:'lift',time:.18}
    this.glint(.95)
  }
  override interact(){
    const hint=this.hint()
    this.deed(hint?{verb:'use',hint}:{verb:'use'})
  }
  override tapRotate(){
    if(this.stamp)this.stamp.yaw+=Math.PI*.25
    else if(this.held)this.targetRotation.premultiply(heading(Math.PI*.25))
    else if(this.player.fleet.current)this.deed({verb:'turn'})
  }
  override flip(){
    this.deed({verb:'turn'})
  }
  override select(i:number){
    this.clear()
    this.active=(i+tools.length)%tools.length
    this.glint(.13)
    // Play sets flavor and then selects the emitter, so the flavor rides along.
    this.deed(this.active===8&&this.flavor!==this.sent.flavor?{verb:'emitter',n:this.flavor}:{verb:'tool',n:this.active})
    this.used('cycle')
  }
  override wheel(amount:number){
    if(this.stamp)this.stamp.depth=clamp(this.stamp.depth+amount*.75,2,75)
    else if(this.held)this.depth=clamp(this.depth+amount*.72,1.35,48)
    else if(this.tool.id==='paint'){
      this.tintIndex=(this.tintIndex+Math.sign(amount)+swatches.length)%swatches.length
      this.deed({verb:'tint',n:this.tintIndex})
    }
    else this.select(this.active+Math.sign(amount))
  }
  // Stamp and held rotation travel in the grip block.
  override rotate(dx:number,dy:number){
    super.rotate(dx,dy)
  }
  override placing(item=this.lastItem,tint=this.lastTint,design?:Blueprint){
    if(this.quiet)return super.placing(item,tint,design)
    const {player}=this
    // The host exits or recovers first; this side waits for its wield.
    if(!player.fleet.driver&&!player.tumbling)this.quietly(()=>super.placing(item,tint,design))
    const i=tint===undefined?-1:swatches.indexOf(tint)
    this.deed(design?{verb:'design',id:this.intern(design)}:i<0?{verb:'spawn',item}:{verb:'spawn',item,tint:i})
  }
  override repeat(){
    const {player}=this
    if(!player.fleet.driver&&!player.tumbling)this.quietly(()=>super.repeat())
    this.deed({verb:'again'})
  }
  override copy(){
    const hint=this.hint()
    this.deed(hint?{verb:'copy',hint}:{verb:'copy'})
  }
  override repair(){
    const hint=this.hint()
    this.deed(hint?{verb:'repair',hint}:{verb:'repair'})
  }
  override burst(pull:boolean){
    this.blast(pull,this.deed({verb:'burst',pull}))
  }
  override cancel(){
    this.clear()
    if(!this.quiet)this.deed({verb:'cancel'})
  }
  override release(){
    this.held=undefined
  }
  override step(){
    this.target()
    if(this.charge>=0)this.charge=clamp(this.charge+STEP*1.35,0,1)
    this.fade(STEP)
  }
  private quietly(f:()=>void){
    const was=this.quiet
    this.quiet=true
    try{f()}finally{this.quiet=was}
  }
  private deed(o:WireOrder){
    if(o.verb==='emitter')this.sent.flavor=o.n
    if(o.verb==='tint')this.sent.tint=o.n
    else if(this.tintIndex!==this.sent.tint)this.deed({verb:'tint',n:this.tintIndex})
    const k=this.out(o)
    this.pending.push({k,until:this.now+this.ttl})
    return k
  }
  private hint():Hint|undefined{
    const h=this.hover,p=h?.piece
    return h&&p?{id:p.spec.id,at:toLocal(p,h.point).toArray(),d:h.distance}:undefined
  }
  private play(k:number,kind:SoundKind,point:Vector3,power:number,normal=up,piece?:Piece){
    this.bay.effect(kind,point,power,normal,piece)
    // The host's cue arrives up to 250 ms after its render time.
    this.plays.push({k,kind,until:this.now+this.ttl*2+250})
  }
  private glint(flash:number){
    this.flash=flash
    this.kick++
  }
  private hold(hit:Hit,k:number){
    const p=hit.piece
    if(!p||this.bay.pieces.get(p.spec.id)!==p||hit.distance>76)return
    this.held=p
    this.offset.copy(toLocal(p,hit.point))
    this.depth=clamp(hit.distance,2.4,8.5)
    this.targetRotation.copy(p.body.rotation())
    this.play(k,'grip',hit.point,.65,hit.normal,p)
  }
  private letGo(k:number){
    const p=this.held
    if(p?.body.isValid())this.play(k,'release',fromLocal(p,this.offset),.5,up,p)
    this.held=undefined
  }
  private blast(pull:boolean,k:number){
    const {direction,eye}=this.player,hit=this.hover
    const power=pull?1:.92+clamp(this.charge,0,1)*1.48
    const point=hit?hit.point.clone():eye.clone().addScaledVector(direction,11)
    this.play(k,pull?'pull':'pulse',point,power,hit?hit.normal.clone().negate():direction.clone())
    this.beam={to:point,time:.215,kind:'pulse'}
    this.glint(power)
    this.charge=-1
  }
  private link(hit:Hit,alt:boolean,type:Tool,k:number){
    const p=hit.piece,pin=this.pin
    if(alt&&type!=='cable'||!this.bay.canLink()){
      this.pin=undefined
      return
    }
    if(!pin){
      if(type==='wire'&&(!p||!isControl(p.spec.item)))return
      this.pin={part:p,offset:toLocal(p,hit.point),normal:hit.normal.clone(),spring:alt}
      this.play(k,'pin',hit.point,.52,hit.normal,p)
      return
    }
    this.pin=undefined
    if(p===pin.part)return
    if(type==='wire'&&(!p||!pin.part||!canWire(pin.part.spec.item,p.spec.item)||this.bay.circuits.linked(pin.part,p)))return
    this.play(k,type==='wire'?'key':'weld',hit.point,.87,hit.normal,p)
    this.beam={to:hit.point.clone(),from:fromLocal(pin.part,pin.offset),kind:type,time:.26}
    this.glint(.63)
  }
}
