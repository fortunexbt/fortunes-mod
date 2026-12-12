import { Euler, Quaternion, type Vector3 } from 'three'
import { Block, type Estate } from '../district/estate'
import { guard, stairs } from '../station/access'
import { along, east, mix, plus, scale, v } from '../station/build'
import type { Range } from '../station/destruction'
import type { Surface, WorldHit, XYZ } from '../world-contract'
import { baseDeck, height, highDeck, lane, lineX, lower, paint as p, plaza, snowline, upper } from './plan'

export const dwell=8,run=23,half=dwell+run
const yoke=6.432
const center=(side:number)=>lineX+side*lane
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
function deck(travel:number) {
  return baseDeck+(highDeck-baseDeck)*travel-29.1*travel*(1-travel)
}
function location(side:number,t:number):XYZ {
  return [center(side),deck(t),lower+t*(upper-lower)]
}
export function carAt(side:number,seconds:number) {
  const phase=seconds+(side>0?0:half)
  const cycle=((phase%(2*half))+2*half)%(2*half)
  const t=clamp((cycle%half-dwell)/run)
  const eased=t*t*(3-2*t)
  return location(side,cycle>=half?1-eased:eased)
}

function wagon(g:Block,side:number) {
  const tint=side>0?p.red:0xae402a
  g.shell([0,-.238,0],4.21,.438,5.08,.255,p.ash,'iron')
  g.box([4.32,.196,5.134],[0,-.098,0],p.steel,'rubber',true)
  g.box([4.37,.174,5.192],[0,2.911,0],p.cream,'coat',true)
  g.shell([0,3.073,0],4.58,.192,5.355,.279,tint)
  g.shell([0,3.179,0],4.396,.061,5.196,.237,p.snow)
  for(const s of [-1,1]) {
    const z=2.463*s
    g.box([4.173,.941,.178],[0,.47,z],tint,'coat')
    g.box([4.211,.154,.229],[0,.16,z],p.ash,'rubber')
    g.box([4.261,.167,.246],[0,.911,z],p.cream)
    g.box([4.281,.119,.243],[0,2.759,z],tint)
    g.surface.box([4.25,2.83,.166],[0,1.416,z])
    for(const x of [-2.034,-.821,.821,2.034])g.box([.092,1.91,.197],[x,1.881,z],p.ash,'iron')
    for(const x of [-1.416,0,1.416])g.box([x?1.124:1.518,1.719,.028],[x,1.849,z],0x76979f,'lantern')
    g.text(side>0?'01':'02',[0,.546,z+s*.105],.69,.418,p.cream,scale(east,s))
    for(const x of [-1.724,1.724]) {
      g.box([.213,.154,.083],[x,.577,z+.104*s],p.ash)
      g.box([.134,.092,.067],[x,.577,z+.151*s],p.cream,'red')
    }
    const x=2.071*side
    g.box([.137,.849,2.393],[x,.437,1.204*s],tint)
    g.box([.144,.134,2.421],[x,.861,1.201*s],p.cream)
    g.box([.031,1.796,2.273],[x,1.825,1.217*s],0x6e96a1,'lantern')
    g.box([.17,2.826,.146],[x,1.418,s*2.326],p.ash,'iron')
    // A wide, permanent entrance on the platform side lets loose cargo
    // and players ride together, even with no interaction prompt.
    g.box([.141,.886,1.103],[-x,.449,1.864*s],tint)
    g.box([.096,1.854,1.032],[-x,1.813,1.864*s],0x7197a0,'lantern')
    for(const u of [1.32,2.364])g.box([.193,2.836,.131],[-x,1.418,u*s],p.ash,'iron')
    g.surface.box([.159,2.821,1.101],[-x,1.409,1.868*s])
    if(s>0)g.box([.571,.109,4.114],[side*1.737,.472,0],p.oak,'timber',true)
    g.box([.126,.361,.132],[side*1.767,.234,1.69*s],p.ash)
    g.pipe([-.91*s,2.597,-2.212],[-.91*s,2.597,2.212],.039,p.amber,'iron',7)
    for(const z of [-1.691,.084,1.691])g.pipe([-.91*s,2.597,z],[-.91*s,2.837,z],.029,p.ash,'iron',6)
    g.box([2.169,.059,.13],[0,2.798,s*1.295],p.cream,'lamp')
  }
  g.surface.box([.161,2.833,4.728],[2.074*side,1.421,0])
  g.box([.154,2.71,.134],[2.07*side,1.352,0],p.ash,'iron')
  g.box([.111,.131,2.527],[-2.08*side,2.621,0],p.amber)
  for(const x of [-.68,.68]) {
    for(const z of [-1.686,1.686])g.span([x,3.213,z],[0,3.72,0],.139,.183,p.ash,'iron')
    g.span([x*.13,3.293,0],[x*.21,6.314,.628],.18,.183,p.steel,'iron')
  }
  g.box([.53,.357,2.16],[0,6.153,0],p.ash,'iron')
  for(const z of [-.887,-.381,.381,.887]) {
    g.pipe([-.26,yoke+.076,z],[.26,yoke+.076,z],.196,p.ash,'rubber',10)
    g.pipe([-.277,yoke+.076,z],[.277,yoke+.076,z],.099,p.alloy,'iron',8)
  }
  g.box([.81,.183,2.586],[0,6.763,0],p.red)
  g.box([.921,.041,2.673],[0,6.869,0],p.snow)
}

type Fall={at:number;from:XYZ;to:XYZ}

class Carrier {
  private cabin:Block
  private move?:ReturnType<NonNullable<Surface['movingBoxes']>>
  private stress=0
  private fall?:Fall
  private shake?:{at:number;amount:number}
  private slam=false
  private last=0
  private collapse?:Estate['collapse']
  constructor(city:Estate,readonly side:number) {
    this.collapse=city.collapse
    const boxes:{size:XYZ;center:XYZ;rotation?:XYZ}[]=[]
    const hull:Surface={
      box(size,center,rotation){boxes.push({size,center,rotation});return undefined},
      cylinder(){return undefined},mesh(){return undefined},
    }
    this.cabin=new Block(hull,city.breakable,city.materials,city.press,city.lights)
    wagon(this.cabin,side)
    this.cabin.finish(side===1?'Cabina 01':'Cabina 02')
    city.root.add(this.cabin.root)
    this.move=city.surface.movingBoxes?.(boxes,.93)
    this.pose(0,true)
    this.pose(0,false)
  }
  private swing(time:number) {
    if(!this.shake)return 0
    const amplitude=this.shake.amount*Math.exp(-Math.max(0,time-this.shake.at)*2.1)
    return amplitude<.00031?0:amplitude
  }
  private transform(time:number) {
    const fall=this.fall
    let pos=carAt(this.side,time),fraction=0
    const angles:XYZ=[0,0,this.swing(time)*Math.sin(time*8.14)*.095]
    if(fall) {
      fraction=clamp((time-fall.at)/Math.sqrt(Math.max(.23,(fall.from[1]-fall.to[1])/6.2)))
      pos=mix(fall.from,fall.to,fraction*fraction)
      angles[0]=-.087*fraction
      angles[2]=-.265*this.side*fraction
    }
    return {pos,angles,fraction}
  }
  hit(hit:WorldHit,replay?:WorldHit[]) {
    const t=hit.time??this.last
    const {pos,angles}=this.transform(t)
    const local=v(hit.p).sub(v(pos))
    if(local.lengthSq()>(7.42+hit.radius)**2)return
    local.applyQuaternion(new Quaternion().setFromEuler(new Euler(...angles)).invert())
    if(Math.abs(local.x)>2.24+hit.radius||Math.abs(local.z)>2.56+hit.radius||local.y<-.5-hit.radius||local.y>6.56+hit.radius)return
    if(replay)replay.push({p:local.toArray(),energy:hit.energy,radius:hit.radius})
    else this.cabin.damage.impact(local,hit.energy,hit.radius)
    if(this.fall)return
    this.shake={at:t,amount:Math.min(1,this.swing(t)+hit.energy*.43)}
    this.stress+=hit.energy
    if(this.stress>6.1)this.release(t,!!replay)
  }
  release(time:number,replaying=false) {
    if(this.fall)return
    const from=carAt(this.side,time),to:XYZ=[from[0]+this.side*1.21,0,from[2]-.5]
    to[1]=Math.min(from[1],height(to[0],to[2])+1.087)
    this.fall={at:time,from,to}
    this.slam=!replaying
  }
  restore(hits:WorldHit[],releaseAt=-1) {
    const local:WorldHit[]=[]
    this.fall=undefined
    this.shake=undefined
    this.stress=0
    this.slam=false
    for(const [i,hit] of hits.entries()) {
      this.hit(hit,local)
      if(i===releaseAt)this.release(hit.time??this.last,true)
    }
    this.cabin.damage.restore(local)
  }
  pose(seconds:number,physics:boolean) {
    const {pos,angles,fraction}=this.transform(seconds)
    if(physics) {
      this.last=seconds
      this.move?.(pos,angles)
    } else {
      this.cabin.root.position.set(...pos)
      this.cabin.root.rotation.set(...angles)
      if(fraction===1&&this.slam) {
        this.slam=false
        this.collapse?.(v(pos),'steel',1.842)
      }
    }
  }
}

function support(g:Block,z:number,id:number) {
  const x=lineX,base=height(x,z),top=deck((lower-z)/(lower-upper))+yoke
  for(const s of [-1,1])for(const q of [-1,1]) {
    const a=x+s*2.612,b=z+q*2.314
    const floor=height(a,b)-2.51
    if(floor>base-.135)continue
    g.box([1.37,base-floor,1.56],[a,(base+floor)*.5,b],p.stone,'cement',true)
  }
  return g.damage.section({role:'landmark',strength:6.19,hinge:[x,base+.24,z],axis:[0,0,1],turn:1.521,
    slide:[.16,.33,-.74],seconds:1.96},()=>{
    g.box([6.73,.974,6.43],[x,base+.236,z],p.concrete,'cement',true)
    const n=Math.max(2,Math.ceil((top-base)/5.49))
    const pt=(s:number,i:number,q:number):XYZ=>{
      const t=i/n
      return [x+s*(2.614-1.687*t),base+.441+(top-base-1.091)*t,z+q*(2.351-1.677*t)]
    }
    for(const s of [-1,1])for(const q of [-1,1]) {
      g.span(pt(s,0,q),pt(s,n,q),.342,.359,p.teal,'iron',true)
      for(let i=0;i<n;i++) {
        const a=pt(s,i,q),b=s*q>0?pt(-s,i+1,q):pt(s,i+1,-q)
        g.span(a,b,.137,.148,p.steel,'iron')
        if(i%2===0)g.span(a,s*q>0?pt(-s,i,q):pt(s,i,-q),.169,.168,p.ash,'iron')
      }
    }
    g.box([14.66,.711,1.74],[x,top-.037,z],p.teal,'iron',true)
    g.box([14.97,.121,1.86],[x,top+.352,z],p.snow)
    for(const s of [-1,1]) {
      const px=center(s)
      g.span([x,top-5.22,z],[px*.94+x*.06,top-.56,z],.33,.27,p.steel,'iron')
      g.box([.717,.839,4.771],[px,top+.129,z],p.ash)
      for(let j=0;j<7;j++) {
        const u=z+(j-3)*.65
        g.pipe([px-.501,top-.182,u],[px+.501,top-.182,u],.342,p.ash,'rubber',9)
        g.pipe([px-.514,top-.182,u],[px+.514,top-.182,u],.178,p.alloy,'iron',8)
      }
      g.box([.257,.278,.309],[x+s*7.017,top+.53,z],p.red,'red')
    }
    g.box([1.711,1.629,.137],[x,top-1.531,z+1.195],p.amber)
    g.text(String(id),[x,top-1.531,z+1.282],.812,1.153,p.coal)
    return g.damage.current
  })
}

function driveWheel(g:Block,high:boolean) {
  const d=high?-1:1,land=high?upper:lower
  const y=(high?highDeck:baseDeck)+yoke
  const z=land+d*3.131
  const hub:XYZ=[lineX,y,z]
  const onRim=(i:number,r=lane,h=0):XYZ=>[
    lineX+r*Math.cos(i/28*Math.PI*2),y+h,z+r*Math.sin(i/28*Math.PI*2),
  ]
  const section=g.damage.section({role:'landmark',strength:4.973,hinge:hub,axis:[1,0,.171],
    turn:d*.628,slide:[.672,-3.39,d*.775],seconds:1.021},()=>{
    g.post(lineX,z,y-.232,.642,1.123,p.red,'coat',16)
    g.post(lineX,z,y-.348,1.861,.519,p.ash,'iron',12)
    g.surface.cylinder(4.556,.362,hub)
    for(let i=0;i<28;i++){
      const a=onRim(i),b=onRim(i+1)
      g.span(a,b,.281,.369,p.teal,'iron')
      if(i%2===0) {
        g.span(hub,a,.211,.218,p.steel,'iron')
        g.box([.19,.089,.19],onRim(i,.831,-.348),p.stone,'iron')
      }
    }
    return g.damage.current
  })
  const loop=g.damage.section({role:'rope',strength:2.971},()=>{
    section.panes.push(g.damage.current)
    for(let i=high?14:0;i<(high?28:14);i++){
      g.pipe(onRim(i,4.611),onRim(i+1,4.611),.072,p.coal,'rubber',6,.072,false)
    }
    for(const s of [-1,1])g.pipe([center(s),y,land],[center(s),y,z],.081,p.coal,'rubber',6)
    return g.damage.current
  })
  for(const s of [-1,1]) {
    const px=center(s)
    g.box([.686,1.241,2.411],[px,y+.818,z],p.ash,'iron')
    g.box([1.173,.212,2.789],[px,y+1.316,z],p.red)
    for(let j=0;j<4;j++) {
      const a=z+(.641*j-.97)*d
      g.pipe([px-.219,y+.232,a],[px+.219,y+.232,a],.285,p.steel,'iron',8)
    }
  }
  return {
    section,loop,
    turn(angle:number) {
      // The collision volume is a cylinder. Its rotating spokes can be
      // drawn in the intact assembly until a fracture takes over the pose.
      const group=section.group
      if(!group||section.failed)return
      const c=Math.cos(angle),s=Math.sin(angle)
      group.matrix.makeRotationY(angle)
      group.matrix.setPosition(lineX-c*lineX-s*z,0,z+s*lineX-c*z)
      group.matrixWorldNeedsUpdate=true
    },
  }
}

function terminal(g:Block,high:boolean) {
  const z=high?upper:lower,y=high?highDeck:baseDeck,dir=high?-1:1,land=high?snowline:plaza
  const pt=(x:number,rise:number,d:number):XYZ=>[lineX+x,y+rise,z+dir*d]
  const axis:XYZ=[dir,0,0]
  const deckLength=high?21.69:8.81
  g.box([4.54,.494,deckLength],pt(0,-.247,(deckLength-8)*.5),p.concrete,'cement',true)
  for(const s of [-1,1]) {
    g.box([.201,.047,deckLength],pt(2.044*s,.016,(deckLength-8)*.5),p.amber)
    const depth=high?22.67:10.08
    g.box([5.367,.49,depth],pt(s*9.548,-.25,(depth-8)*.5),p.concrete,'cement',true)
    for(const dz of [-3.23,1.55]) {
      const X=lineX+s*9.97,Z=z+dir*dz,b=height(X,Z)-.62
      g.box([.873,y-b+7.82,.886],[X,(y+b+7.82)*.5,Z],p.concrete,'cement',true)
      g.box([.914,.948,.952],pt(s*9.97,1.164,dz),p.red)
    }
    guard(g,pt(12.034*s,0,-3.96),pt(12.034*s,0,depth-4.18),p.red)
    const end=high?17.26:7.8
    for(const dz of [-3.18,end-1.19]) {
      const X=lineX+s*1.508,Z=z+dir*dz,b=height(X,Z)-.834
      g.box([.648,y-b-.41,.684],[X,(y+b-.41)*.5,Z],p.concrete,'cement',true)
    }
  }
  const link=high?17.73:4.83
  g.box([24.194,.536,3.921],pt(0,-.267,link+1.813),p.concrete,'cement',true)
  const start=link+3.718
  const stairLength=high?10.491:9.724
  stairs(g,pt(0,land-y,start+stairLength),pt(0,0,start-.064),4.217)
  // Portals have a clear opening above the entire hanger, even at the
  // uphill end of the run where the cable climbs through the front arch.
  g.damage.section({role:'shed',strength:6.64,hinge:pt(-10,7.805,1),axis:[0,0,1],turn:-.36,
    slide:[.452,-5.7,.3],material:'concrete',seconds:1.61},()=>{
    const depth=high?20.73:14.831
    g.box([25.326,.62,depth],pt(0,8.16,2.785),p.concrete,'cement',true)
    g.box([25.77,.293,depth+.411],pt(0,8.612,2.785),p.snow,'coat',true)
    for(const s of [-1,1]) {
      g.box([.276,1.411,depth],pt(s*12.628,7.87,2.785),p.teal)
      g.box([25.398,1.216,.268],pt(0,7.791,2.785+s*depth*.5),p.red)
      for(let i=-1;i<2;i++)g.box([3.81,.134,.238],pt(i*6.367,7.769,2.785+3.432*s),p.white,'lamp')
    }
    const title=high?'C I M A   S O R D A':'F U N I V I A'
    const front=2.785+depth*.5+.159
    g.text(title,pt(0,7.805,front),11.38,.784,p.white,axis)
    g.text(high?'2 4 8 0':'V A L   B R I N A',pt(0,7.796,2.78-depth*.5-.165),8.43,.687,p.cream,scale(axis,-1))
    for(let i=0;i<6;i++)g.box([.18,.604,.097],pt((i<3?-1:1)*(9.8+i%3*.38),7.824,front),p.cream)
  })
  for(const s of [-1,1]) {
    const group=high?'Summit glazing':'Valley glazing'
    const depth=high?3.14:2.021
    for(let i=0;i<5;i++) {
      const dz=-3.856+i*depth
      g.breakable([.184,7.23,.186],pt(s*11.927,3.632,dz),'steel',p.teal,undefined,group)
      if(i<4)for(let k=0;k<2;k++) {
        g.breakable([.114,3.416,depth-.224],pt(s*11.927,1.829+k*3.487,dz+depth*.5),'glass',0x739599,undefined,group)
      }
    }
  }
}

export function tram(city:Estate) {
  const carriers=[new Carrier(city,1),new Carrier(city,-1)]
  const lines:Range['part'][]=[]
  const pylons:Range['part'][]=[]
  const wheels:ReturnType<typeof driveWheel>[]=[]
  city.plan(lineX,lower+2.7,25.4,14.86)
  city.plan(lineX,upper-4.1,25.4,23.41)
  city.block('Funivia · Val Brina',lineX,lower,640,g=>terminal(g,false))
  city.block('Funivia · Cima Sorda',lineX,upper,760,g=>terminal(g,true))
  city.block('Funivia · crossing',lineX,-61,910,g=>{
    for(const [index,z] of [-14,-96].entries())pylons.push(support(g,z,index+1))
    wheels.push(driveWheel(g,false),driveWheel(g,true))
    for(const wheel of wheels)pylons.push(wheel.section,wheel.loop)
    for(const s of [1,-1])g.damage.section({role:'rope',strength:3.71},()=>{
      lines.push(g.damage.current)
      for(const post of pylons)post.panes.push(g.damage.current)
      // A playable cable, including from above. Its support is removed
      // along with the visible line as soon as the drive or a pylon fails.
      for(let i=0;i<16;i++) {
        const a=plus(location(s,i/16),[0,yoke,0]),b=plus(location(s,(i+1)/16),[0,yoke,0])
        const rotation=new Euler().setFromQuaternion(along(a,b).q)
        g.surface.box([.142,.177,v(a).distanceTo(v(b))],mix(a,b,.5),[rotation.x,rotation.y,rotation.z])
      }
      for(let i=0;i<46;i++) {
        const a=location(s,i/46),b=location(s,(i+1)/46)
        for(const [off,h,r] of [[0,yoke,.079],[0,yoke+.649,.044],[.513,yoke+.148,.033]]) {
          g.pipe(plus(a,[off,h,0]),plus(b,[off,h,0]),r,p.coal,'rubber',6,r,false)
        }
      }
    })
  })
  const crossing=city.zones.at(-1)?.g.damage
  let last=0
  return {
    step(time:number) {
      last=time
      for(const c of carriers)c.pose(time,true)
    },
    render(time:number) {
      for(const c of carriers)c.pose(time,false)
      const angle=lines.some(l=>l.failed)?0:(lower-carAt(1,time)[2])/lane
      for(const wheel of wheels)wheel.turn(angle)
    },
    impact(point:Vector3,energy:number,radius:number) {
      for(const [i,c] of carriers.entries()) {
        c.hit({p:point.toArray(),energy,radius,time:last})
        if(lines[i].failed)c.release(last)
      }
    },
    restore(hits:WorldHit[]) {
      for(const [i,c] of carriers.entries()) {
        // A later strike elsewhere must never change where a cabin fell.
        // Look up the first failed support along the monotone damage history.
        if(!crossing||!lines[i].failed) {
          c.restore(hits)
          continue
        }
        let lo=1,hi=hits.length
        while(lo<hi) {
          const mid=(lo+hi)>>1
          crossing.restore(hits.slice(0,mid))
          if(lines[i].failed)hi=mid
          else lo=mid+1
        }
        crossing.restore(hits)
        c.restore(hits,lo-1)
      }
    },
  }
}
