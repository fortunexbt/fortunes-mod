import { launchWash } from '../objects/launch'
import { paintContext } from '../station/finish'
import * as T from 'three'
import { SEA_LEVEL } from '../world-contract'
import { clamp, down, randomStream, up, v, } from '../sim/kit'
import type { Bay } from '../sim/bay'
import type { Explorer } from '../sim/explorer'
import type { Effect } from '../sim/types'
import type { Optics } from './optics'

const rand=randomStream(4432)
type Mode='smoke'|'dust'|'chip'|'spark'|'spray'|'star'|'bubble'|'ember'
type Particle={
  pos:T.Vector3
  vel:T.Vector3
  angle:number
  rate:number
  duration:number
  age:number
  size:number
  gravity:number
  spin:number
  mode:Mode
  tint:T.Color
}
interface Ripple {age:number;life:number;radius:number;center:T.Vector3;normal:T.Vector3;color:number}
const max=1850
const matrix=new T.Matrix4(),scale=new T.Vector3()
const z=new T.Vector3(0,0,1),rotation=new T.Quaternion(),twist=new T.Quaternion()
const color=new T.Color(),local=new T.Vector3()

function sprayTexture() {
  const N=128,n=4,c=paintContext(N*n)
  const cnv=c.canvas
  const cloud=(x:number,y:number,r:number,a:number,fall=.34)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'rgba(255,255,255,'+a+')')
    g.addColorStop(fall,'rgba(255,255,255,'+a*.71+')')
    g.addColorStop(1,'#ffffff00')
    c.fillStyle=g
    c.fillRect(x-r,y-r,2*r,2*r)
  }
  for(let i=0;i<16;i++){
    c.save()
    c.translate(i%4*N+64,Math.floor(i/4)*N+64)
    c.beginPath()
    c.rect(-63,-63,126,126)
    c.clip()
    if(i<6){
      cloud(0,0,60,.56)
      for(let j=0;j<68;j++) {
        const a=rand()*6.28,r=rand()**.68*42
        cloud(r*Math.cos(a),r*Math.sin(a),6+rand()*19,.29)
      }
      c.globalCompositeOperation='destination-out'
      for(let j=0;j<64;j++)cloud((rand()-.5)*113,(rand()-.5)*113,9+rand()*21,.22)
    }else if(i===6){
      cloud(0,0,47,.34)
      c.scale(.18,1)
      cloud(0,0,59,1,.48)
    }else if(i===7){
      cloud(0,0,58,.65)
      cloud(0,0,19,.98)
      c.scale(.07,1)
      cloud(0,0,61,.96)
    }else if(i===8){
      c.strokeStyle='#e1ffffc9'
      c.lineWidth=2
      c.beginPath()
      c.arc(0,0,45,0,Math.PI*2)
      c.stroke()
      cloud(-17,-34,11,.73)
      cloud(28,27,9,.81)
    }else if(i===9||i===10){
      for(let j=0;j<170;j++){
        const a=rand()*Math.PI*2,r=rand()**.55*54
        cloud(r*Math.cos(a),r*Math.sin(a),1.25+rand()**3*9,.74)
      }
    }else if(i===11){
      cloud(0,0,48,.94,.18)
    }else{
      c.strokeStyle='#ffffff'
      c.lineWidth=1.6
      for(let j=0;j<5;j++){
        c.beginPath()
        c.ellipse(0,0,45+j*2,45+j*2,0,rand()*3,Math.PI*(1.15+rand()))
        c.stroke()
        c.rotate(rand()*1.7)
      }
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(cnv)
  tex.anisotropy=4
  return tex
}

class Swarm {
  readonly mesh:T.InstancedMesh
  readonly cells=new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage)
  used=0
  constructor(texture:T.Texture,additive:boolean){
    const geometry=new T.PlaneGeometry()
    geometry.setAttribute('info',this.cells)
    const material=new T.ShaderMaterial({
      uniforms:{atlas:{value:texture}},
      vertexShader:`
        attribute vec3 info;
        varying vec4 pigment;
        varying vec2 uv0;
        void main(){
          pigment=vec4(instanceColor,info.z);
          uv0=vec2((uv.x+info.x)*.25,1.-(1.-uv.y+info.y)*.25);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 pigment;
        varying vec2 uv0;
        uniform sampler2D atlas;
        void main(){
          float alpha=texture2D(atlas,uv0).a*pigment.a;
          gl_FragColor=vec4(pigment.rgb,alpha);
        }`,
      transparent:true,blending:additive?T.AdditiveBlending:T.NormalBlending,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    })
    this.mesh=new T.InstancedMesh(geometry,material,max)
    this.mesh.setColorAt(0,new T.Color())
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=additive?7:5
  }
  draw(at:T.Matrix4,tint:T.Color,opacity:number,cell:number) {
    if(this.used>=max)return
    this.mesh.setMatrixAt(this.used,at)
    this.mesh.setColorAt(this.used,tint)
    this.cells.setXYZ(this.used++,cell%4,Math.floor(cell/4),opacity)
  }
  upload(){
    const n=this.used
    this.mesh.count=n
    this.mesh.visible=n>0
    if(!n)return
    for(const attr of [this.mesh.instanceMatrix,this.mesh.instanceColor,this.cells]){
      if(!attr)continue
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,n*attr.itemSize)
      attr.needsUpdate=true
    }
    this.used=0
  }
}

export class Motion {
  readonly root=new T.Group()
  private readonly soft:Swarm
  private readonly hot:Swarm
  private readonly fragments=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.71}),max)
  private readonly particles:Particle[]=[]
  private readonly waves:Ripple[]=[]
  private lightPower=0
  private readonly rain=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xc2e9ff,transparent:true,opacity:.36,depthWrite:false}))
  private drops=new Float32Array(2600*6)
  shake=0
  private windT=0
  private lastTime=0
  private swash=0
  private damageBurst=0
  constructor(readonly view:Optics,readonly bay:Bay,readonly player:Explorer,readonly rainStreaks=true){
    const atlas=sprayTexture()
    this.soft=new Swarm(atlas,false)
    this.hot=new Swarm(atlas,true)
    this.root.add(this.soft.mesh,this.hot.mesh,this.fragments,this.rain)
    this.rain.geometry.setAttribute('position',new T.BufferAttribute(this.drops,3).setUsage(T.DynamicDrawUsage))
    this.rain.frustumCulled=false
    this.fragments.frustumCulled=false
    this.fragments.setColorAt(0,new T.Color(0xffffff))
  }
  clear(){
    this.shake=this.lightPower=0
    this.particles.length=this.waves.length=0
    this.view.lamps[0].intensity=0
  }
  private flurry(mode:Mode,at:T.Vector3,along:T.Vector3,count:number,power:number,pigment:number){
    const hot=mode==='spark'||mode==='ember'
    const mist=mode==='smoke'||mode==='dust'
    const size=mode==='spark'?.062:mode==='star'?.16:mode==='smoke'?1.72:mode==='dust'?1.1:mode==='spray'?.48:mode==='bubble'?.09:.059
    const gravity=mist?-1.35:mode==='bubble'?-2.4:mode==='star'?.12:hot?9.8:15
    const strength=mist?1.44:mode==='chip'?6.9:mode==='spark'?14.8:mode==='spray'?7.7:mode==='bubble'?.81:2.9
    for(let i=0;i<count&&this.particles.length<max;i++){
      const vel=new T.Vector3().randomDirection()
      if(mode!=='star')vel.y=Math.abs(vel.y)*.73
      vel.addScaledVector(along,.25+rand()*.65)
      const pos=at.clone().addScaledVector(vel,rand()*(mist?.69:.17)*power).addScaledVector(up,.04)
      vel.multiplyScalar(strength*(.25+rand()*.91)*Math.sqrt(power))
      const tint=new T.Color(pigment).multiplyScalar((hot?3.6:.74)+rand()*.65)
      this.particles.push({mode,pos,vel,size:size*(.46+rand()*.88)*Math.sqrt(power),
        spin:rand()*8-4,gravity,angle:rand()*6.28,rate:rand(),age:0,
        duration:(mist?1.78:mode==='chip'?1.56:mode==='bubble'?1.8:hot?.47:.79)*(.61+rand()*.86),tint})
    }
  }
  ring(at:T.Vector3,normal:T.Vector3,radius:number,color:number,life=.52){
    if(this.waves.length>50)this.waves.shift()
    this.waves.push({center:at.clone(),normal:normal.clone(),radius,color,age:0,life})
  }
  light(point:T.Vector3,energy:number,tint:number){
    if(energy<this.lightPower*.6)return
    const lamp=this.view.lamps[0]
    this.lightPower=energy
    lamp.position.copy(point)
    lamp.color.setHex(tint)
  }
  event(e:Effect) {
    const {point:p,kind,power:k,normal:n,material:m,tint}=e
    const near=clamp(1-p.distanceTo(this.player.position)/58,0,1)
    if(!near && !['pulse','smash','splash','complete'].includes(kind))return
    const glass=m==='glass',metal=m==='steel',wood=m==='wood'
    const pigment=glass?0xbde9ef:metal?0x8e9da1:wood?0xbd9161:m==='brick'?0xb7765b:0xcabfaa
    const impact=kind==='smash'||kind==='tear'
    if(kind==='spark'){
      this.flurry('spark',p,n,Math.round(k*14),k,0xffaa43)
      this.flurry('dust',p,n,3,k,0xe5e2cd)
      this.light(p,7*k,0xffc470)
    }else if(kind==='cast'){
      this.flurry('spark',p,n,5,.36,tint??0xccddff)
      this.shake=Math.max(this.shake,.046*k)
    }else if(kind==='rupture'){
      this.flurry('spray',p,n,12,.51,0x6a0503)
    }else if(kind==='aftershock'){
      this.shake=Math.max(this.shake,k*.85)
    }else if(impact||kind==='clink'){
      const massive=impact||k>.88
      if(massive){
        this.shake=Math.max(this.shake,near*Math.min(.65,k*(impact?.46:.23)))
        if(e.item!=='shard'){
          if(metal||glass){
            this.flurry('spark',p,n,impact?24:8,k,glass?0x9cdbed:0xffae51)
            if(metal)this.light(p,impact?22:8,0xffac43)
          }
          if(m==='concrete'||m==='brick'||wood||impact){
            this.flurry('chip',p,n,impact?31:7,k,tint??pigment)
            this.flurry('dust',p,n,impact?12:3,k,pigment)
          }
          if(impact&&!glass)this.flurry('smoke',p,n,6,k,wood?0x967d5f:0x9e9a90)
        }
      }
    }else if(kind==='pulse'||kind==='pull'){
      const pull=kind==='pull'
      this.shake=Math.max(this.shake,(pull?.2:.59)*Math.min(1,k)*Math.max(.26,near))
      const hue=pull?0x37baff:0xff9653
      const outward=n.clone().negate()
      const origin=p.clone().addScaledVector(outward,.15)
      this.light(p.clone().addScaledVector(outward,.57),pull?35:106*k,hue)
      this.ring(origin,outward,2.1*k,hue,.34)
      this.flurry('star',origin,outward,23,k,hue)
      this.flurry('spark',origin,outward,34,k,hue)
      if(!pull){
        this.flurry('dust',origin,outward,22,k,0xb7b5af)
        this.flurry('chip',origin,outward,19,k,pigment)
      }
    }else if(kind==='splash'){
      this.flurry('spray',p,up,53,k,0xd4faff)
      this.flurry('bubble',p.clone().addScaledVector(up,-.85),up,16,k,0xbbefff)
      this.ring(p,up,1.9*k,0xbeefff,.92)
    }else if(kind==='skid'){
      this.flurry('smoke',p,n,3,.54*k,0xd4d7d3)
      this.flurry('dust',p,n,3,.52*k,0x959b95)
    }else if(kind==='spawn'||kind==='pin'||kind==='erase'||kind==='weld'||kind==='key'||kind==='rebuild'){
      const color=kind==='erase'?0xff7058:kind==='weld'?0xffcc48:0x56faff
      this.flurry(kind==='weld'?'spark':'star',p,n,kind==='weld'?21:12,.62,color)
      this.light(p,14,color)
      this.ring(p,n,.47,color,.31)
    }else if(kind==='launch'||kind==='boost'){
      this.flurry('spark',p,n,9,.68,0xb2edff)
      this.shake=Math.max(this.shake,.16*k)
    }else if(kind==='complete'||kind==='ring'){
      for(const hue of [0xfaffda,0x29ead2,0xff832e,0xffc937]){
        this.flurry('star',p,up,48,1.4,hue)
        this.flurry('chip',p,up,31,1.5,hue)
      }
      this.light(p,85,0xffd789)
    }else if(kind==='land'){
      this.shake=Math.max(this.shake,.145*k)
    }
  }
  update(dt:number,time:number,wake:(p:T.Vector3,strength:number)=>void){
    const {camera,night,rain,lamps}=this.view
    const brightness=1-night*.72
    this.windT+=dt
    this.shake*=Math.exp(-dt*12)
    this.lightPower*=Math.exp(-dt*11)
    lamps[0].intensity=this.lightPower
    if(time<this.lastTime)this.clear()
    this.lastTime=time
    this.swash-=dt
    this.damageBurst-=dt
    const ride=this.player.fleet.current
    if(this.swash<=0){
      this.swash=.108
      const wakeAt=(axis:T.Vector3,force:number)=>{
        if(Math.abs(axis.y-SEA_LEVEL)>1.65)return
        axis.y=SEA_LEVEL+.1
        wake(axis,force)
        this.flurry('spray',axis,up,7,force*.37,0xebfcff)
      }
      if(this.player.swimming&&this.player.velocity.length()>.74)wakeAt(this.player.position.clone(),.39)
      for(const p of this.bay.pieces.values()) {
        if(p.body.isSleeping()||p.body.isFixed()||p.spec.item==='shard')continue
        if(p.spec.item==='launch'){
          const boat=this.player.fleet.rides.get(p.spec.id)
          if(boat)launchWash(boat,wake,(at,dir,power)=>this.flurry('spray',at,dir,6,power,0xe6fcff))
          continue
        }
        const speed=p.prevVel.length()
        if(speed>2.6)wakeAt(v(p.body.translation()),clamp(speed*.068,.12,1))
        if(p.powered&&p.spec.item==='thruster'){
          const vec=down.clone().applyQuaternion(p.body.rotation())
          const base=v(p.body.translation()).addScaledVector(vec,.54)
          this.flurry('spark',base,vec,4,.26,0x26d6ff)
        }
        if(p.powered&&p.spec.item==='vortex'){
          this.ring(v(p.body.translation()).addScaledVector(up,.42),up,2.2,0x73fff9,1)
        }
      }
      if(ride?.boosting&&ride.p.spec.item!=='launch'&&ride.p.spec.item!=='avion'){
        const q=ride.p.body.rotation()
        const nozzle=z.clone().applyQuaternion(q)
        const center=v(ride.p.body.translation()).addScaledVector(nozzle,1.82)
        for(const x of [-.61,.61]){
          const tip=center.clone().add(new T.Vector3(x,0,0).applyQuaternion(q))
          this.flurry('spark',tip,nozzle,5,.24,0x6dccfc)
        }
      }
      if(ride&&ride.p.health<.62)this.flurry('smoke',this.player.position.clone().addScaledVector(up,.55),up,2,.63,0x44484c)
    }
    if(camera.position.y<SEA_LEVEL&&rand()<dt*11)this.flurry('bubble',camera.position.clone().add(new T.Vector3().randomDirection().multiplyScalar(2)),up,2,.51,0xaeedfa)
    let pieces=0
    for(let i=this.particles.length-1;i>=0;i--){
      const p=this.particles[i]
      p.age+=dt
      const life=p.age/p.duration
      if(life>=1){this.particles[i]=this.particles[this.particles.length-1];this.particles.pop();continue}
      const {mode,vel,pos}=p
      const mist=mode==='smoke'||mode==='dust'
      vel.y-=p.gravity*dt
      if(mist){
        vel.x+=dt*(this.bay.settings.gust*3+1.1)
        vel.multiplyScalar(Math.exp(-dt*1.52))
      }
      const floor=pos.y>-.005&&Math.abs(pos.x)<52&&Math.abs(pos.z)<52
      pos.addScaledVector(vel,dt)
      if(floor&&pos.y<0&&vel.y<0&&(mode==='chip'||mode==='spark')){
        pos.y=.01
        vel.y*=-.37
        vel.x*=.81
        vel.z*=.81
      }
      p.angle+=dt*p.spin*(mist?.077:1)
      if(mode==='chip'){
        const s=p.size*(1-clamp((life-.75)*4,0,1))
        scale.set(s,s*(.42+.3*p.rate),s*1.3)
        rotation.setFromAxisAngle(up,p.angle).multiply(twist.setFromAxisAngle(z,p.age*p.spin*2))
        this.fragments.setMatrixAt(pieces,matrix.compose(pos,rotation,scale))
        this.fragments.setColorAt(pieces++,p.tint)
      }else{
        const isSpark=mode==='spark'
        if(isSpark){
          local.copy(vel).applyQuaternion(rotation.copy(camera.quaternion).invert())
          p.angle=Math.atan2(-local.x,local.y)
        }
        rotation.copy(camera.quaternion).multiply(twist.setFromAxisAngle(z,p.angle))
        const size=p.size*(mist?.62+life*1.97:mode==='spray'?.83+life*1.75:1)
        scale.set(size,isSpark?size*(1+vel.length()*.58):size,1)
        matrix.compose(pos,rotation,scale)
        const hot=isSpark||mode==='star'
        const cell=mist?Math.floor(p.rate*6):isSpark?6:mode==='star'?7:mode==='bubble'?8:mode==='spray'?9:11
        const fade=mist?clamp(life*10,0,1)*(1-life)**2*.52:(1-life)**.8
        if(hot)this.hot.draw(matrix,p.tint,fade,cell)
        else this.soft.draw(matrix,color.copy(p.tint).multiplyScalar(brightness),fade,cell)
      }
    }
    this.fragments.visible=pieces>0
    this.fragments.count=pieces
    if(pieces){
      this.fragments.instanceMatrix.needsUpdate=true
      if(this.fragments.instanceColor)this.fragments.instanceColor.needsUpdate=true
    }
    for(let i=this.waves.length-1;i>=0;i--){
      const w=this.waves[i]
      w.age+=dt
      const age=w.age/w.life
      if(age>=1){this.waves.splice(i,1);continue}
      const radius=2*w.radius*(1-(1-age)**2)
      scale.set(radius,radius,1)
      rotation.setFromUnitVectors(z,w.normal)
      this.hot.draw(matrix.compose(w.center,rotation,scale),color.setHex(w.color).multiplyScalar(2),(1-age)**2,12)
    }
    this.soft.upload()
    this.hot.upload()
    this.rain.visible=this.rainStreaks&&rain>.01&&camera.position.y>SEA_LEVEL
    if(this.rain.visible){
      const o=camera.position
      const drops=Math.round(rain*2600)
      for(let j=0;j<drops;j++){
        const i=j*6
        const t=this.windT*(18+(j%17)*.47)
        const x=((j*7.1437+t*.18-o.x)%33+33)%33-16.5+o.x
        const y=((j*17.76033-t-o.y)%23+23)%23-9+o.y
        const z=((j*113.17389-o.z)%34+34)%34-17+o.z
        this.drops[i]=x
        this.drops[i+1]=y
        this.drops[i+2]=z
        this.drops[i+3]=x-.086
        this.drops[i+4]=y+.44
        this.drops[i+5]=z+.024
      }
      this.rain.geometry.setDrawRange(0,drops*2)
      this.rain.geometry.attributes.position.needsUpdate=true
      this.rain.material.opacity=rain*.33
    }
  }
}
