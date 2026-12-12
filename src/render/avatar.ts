import { Group, Quaternion, Vector3 } from 'three'
import { avionSeat } from '../objects/avionFrame'
import { launchSeat } from '../objects/launch'
import { humanPart, setExpression } from '../people'
import { driveable, type Item } from '../sim/catalog'
import type { Explorer } from '../sim/explorer'
import type { Hand } from '../sim/hand'
import { clamp, heading, vec, zero } from '../sim/kit'
import { type Bone, centers, jointPosition, type Person, pivots, skeleton, paired } from '../sim/people'

type Stance=Pick<Explorer,'pitch'|'yaw'|'lean'|'velocity'|'swimming'|'flying'|'grounded'|'stride'|'verticalOffset'>

const seatOffset=(item:Item,offset:Vector3)=>{
  switch(item){
    case 'forklift':return offset.set(-.018,.503,.163)
    case 'avion':return offset.set(...avionSeat)
    case 'launch':return offset.set(...launchSeat)
    case 'wagon':return offset.set(-.386,-.07,-.009)
    case 'chair':return offset.set(0,.098,-.034)
    case 'cart':return offset.set(0,.37,.31)
    case 'toilet':return offset.set(0,.146,-.069)
    case 'sofa':return offset.set(-.37,.065,-.076)
    default:return offset.set(0,-.077,-.012)
  }
}

export class Avatar{
  readonly root=new Group()
  readonly palm=new Vector3()
  private body=new Map<string,Group>()
  private head?:Group
  private job?:Person
  private tint?:number
  private feet=new Vector3()
  private offset=new Vector3()
  private orientation=new Quaternion()
  constructor(){
    this.root.name='Driver'
    this.root.visible=false
  }

  private part(name:Bone,s=1){
    const part=this.body.get(name+s)
    if(!part)throw new Error('Missing avatar bone '+name)
    return part
  }
  private dress(job:Person,tint?:number){
    if(this.job===job&&this.tint===tint)return
    this.job=job
    this.tint=tint
    this.body.clear()
    this.root.clear()
    const anchor=(bone:Bone,s:number)=>vec(bone==='hips'?centers('hips',1):jointPosition(bone,s))
    for(const {bone,side} of skeleton){
      const offset=anchor(bone,side)
      const pivot=pivots[bone]
      const node=new Group()
      const part=humanPart(job,bone,side,tint)
      part.position.copy(vec(centers(bone,side))).sub(offset)
      node.add(part)
      if(bone==='head')this.head=part
      if(pivot){
        const parentSide=paired(pivot.from)?side:1
        node.position.copy(offset).sub(anchor(pivot.from,parentSide))
        this.part(pivot.from,parentSide).add(node)
      }else this.root.add(node)
      this.body.set(bone+side,node)
    }
  }

  update(hand:Hand,time:number,alpha:number,job:Person,tint?:number){
    this.dress(job,tint)
    const {player}=hand
    const selected=player.fleet.current
    const ride=selected?.p.body.isValid()?selected:undefined
    const arm=!!(hand.held||hand.pin||hand.stamp||hand.firing||hand.charge>=0||hand.beam||player.grapple)
    if(ride){
      const {p}=ride
      this.root.quaternion.copy(p.prevRot).slerp(this.orientation.copy(p.body.rotation()),alpha)
      this.root.position.copy(p.previous).lerp(p.body.translation(),alpha)
    }else this.root.position.copy(player.previous).lerp(player.position,alpha)
    this.pose(player,time,arm,ride?.p.spec.item,ride?.p.spec.item==='avion'?-ride.steer*.72:ride?.steer,ride?.boosting,ride?.yaw)
    this.palm.set(0,-.183,0)
    this.part('palm').localToWorld(this.palm)
  }

  // A replay drives the same joints in local space, with no live physics bodies.
  replay(job:Person,item?:Item,velocity=zero,stride=0){
    this.dress(job)
    this.root.visible=true
    this.root.position.setScalar(0)
    this.root.quaternion.identity()
    this.pose({pitch:0,yaw:0,lean:0,velocity,swimming:false,flying:false,grounded:Math.abs(velocity.y)<2,stride,verticalOffset:0},0,false,item)
    this.root.updateMatrixWorld()
  }
  get segments(){return Array.from(this.body.values(),joint=>joint.children[0])}

  private pose(player:Stance,time:number,arm:boolean,item?:Item,steering=0,boosting=false,yaw=0){
    const speed=player.velocity.length()
    const hips=this.part('hips'),chest=this.part('chest'),head=this.part('head')
    const breath=Math.sin(time*2.15)*.011
    const spin=Math.sin(time*3.47)*.009
    const atHelm=item==='launch'||item==='avion',machine=item&&!driveable(item)
    const lift=player.swimming||player.flying
    const crouch=clamp(-player.verticalOffset/.48,0,1)
    const walking=clamp(speed/4.7,0,1)
    const phase=player.stride*1.65
    const stride=player.grounded&&!lift?walking:0
    const airborne=!lift&&!player.grounded
    const moving=lift?Math.sin(time*4):Math.sin(phase)
    this.feet.copy(player.velocity).applyQuaternion(heading(-player.yaw))
    const swing=moving*stride
    const headingSign=this.feet.z>.07?-1:1
    if(item){
      seatOffset(item,this.offset)
      this.root.position.add(this.offset.applyQuaternion(this.root.quaternion))
      const scale=machine?1:item==='forklift'?.93:atHelm?.86:item==='wagon'?.83:.79
      this.root.scale.setScalar(scale)
      const look=Math.atan2(Math.sin(player.yaw-yaw),Math.cos(player.yaw-yaw))
      hips.rotation.set(0,0,0)
      chest.rotation.set(-.084+breath-(boosting?(atHelm?.044:.129):0),-.088*steering,-.094*steering)
      head.rotation.set(.05+.18*player.pitch-breath,clamp(look,-1.23,1.23)-steering*.16,steering*.044)
    }else{
      this.root.position.y+=.067-crouch*.371+Math.cos(phase*2)*stride*.034
      this.root.quaternion.copy(heading(player.yaw,lift?player.pitch:0,player.lean*.36))
      this.root.scale.setScalar(1)
      hips.rotation.set(player.swimming?-1.03:player.flying?-.43:0,swing*.132,0)
      chest.rotation.set(-.13*stride+breath-crouch*.25+player.pitch*.15,-swing*.25,-.045*swing+player.lean*.53)
      head.rotation.set(player.pitch*.65+stride*.136+spin,0,-.028*swing)
    }
    if(this.head)setExpression(this.head,Math.min(1,Math.max(0,speed-17)*.069))
    for(const s of [-1,1]){
      const thigh=this.part('thigh',s),calf=this.part('calf',s),shoe=this.part('shoe',s)
      const upper=this.part('upper',s),elbow=this.part('elbow',s),palm=this.part('palm',s)
      if(item){
        const reach=machine ? .99 : .67
        thigh.rotation.set(1.43,0,s*.14)
        calf.rotation.set(machine?-1.28:-.98,0,0)
        shoe.rotation.set(machine?-.15:-.36,0,0)
        upper.rotation.set(reach+steering*s*.22,-s*.098,atHelm?s*.046-steering*.17:s*.091)
        elbow.rotation.set(.99-steering*s*.094,s*.21,-s*(atHelm?.415:.27))
        palm.rotation.set(-.04,s*.51,s*.14)
      }else{
        const forward=clamp(-this.feet.z/5,-1,1)
        const side=clamp(this.feet.x/5,-1,1)
        const up=lift?-.41+s*moving*.27:airborne?(s===1?.715:.21):crouch*1.05+(.55*swing*s*forward+.071)*stride
        const legBend=airborne?-.92:lift?-.42:-crouch*2.06-stride*(.125+.81*Math.max(0,-s*Math.cos(phase)*headingSign))
        thigh.rotation.set(up,0,.074*s+side*.51*s*swing)
        calf.rotation.set(legBend,0,0)
        shoe.rotation.set(clamp(-up-legBend,-.43,1.2),0,0)
        const raised=arm||s===1&&!player.swimming
        upper.rotation.set(raised?(arm?1.18:.44)+player.pitch*.65:-s*swing*headingSign*.48+.035,0,.11*s)
        elbow.rotation.set(raised?arm?.57:.84:.19+stride*.26,s*.146,-s*.069)
        palm.rotation.set(-.072,0,0)
      }
    }
  }
}
