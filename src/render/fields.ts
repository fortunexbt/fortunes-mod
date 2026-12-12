import { createDials } from './workglove'
import * as T from 'three'
import { createGauntlet } from '../objects/gauntlet'
import { fromLocal } from '../sim/bay'
import type { Hand } from '../sim/hand'
import { clamp, down, quat, right, up, v, vec, } from '../sim/kit'
import type { Piece } from '../sim/types'
import { parts } from '../sim/catalog'
import type { CourseSession } from '../sim/courseSession'
import { gateNormal, gateRadius } from '../sim/course'
import { CourseGhost } from './courseGhost'
import type { Trials } from '../sim/trials'
import type { Optics } from './optics'
import { previewDesign, releaseDesign } from './workshop'
import { preview } from './parts'

const vector=new T.Vector3(),axis=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3(),z=new T.Vector3(0,0,1)
const matrix=new T.Matrix4(),scale=new T.Vector3(),spin=new T.Quaternion(),rgb=new T.Color()
// Follow a piece between physics steps, as the solid view draws it.
function attached(p:Piece|undefined,local:T.Vector3,alpha:number){
  if(!p||alpha===1)return fromLocal(p,local)
  const turn=quat(p.body.rotation()).slerp(p.prevRot,1-alpha)
  return local.clone().applyQuaternion(turn).add(v(p.body.translation()).lerp(p.previous,1-alpha))
}
const glowM=(c:number,power=1)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(power),toneMapped:false})
class Strings {
  readonly root=new T.Group()
  private readonly cable=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7,1,true),new T.MeshStandardMaterial({roughness:.48,metalness:.26}),5000)
  private readonly couplings=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshStandardMaterial({roughness:.41,metalness:.4}),1400)
  private readonly filament=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,6,1,true),new T.MeshBasicMaterial({toneMapped:false}),500)
  private readonly sparks=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({toneMapped:false}),80)
  private readonly previous=new T.Vector3()
  private readonly current=new T.Vector3()
  constructor(){
    for(const mesh of [this.cable,this.couplings,this.filament,this.sparks]){
      mesh.frustumCulled=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,rgb)
      mesh.count=0
      this.root.add(mesh)
    }
    this.cable.castShadow=this.cable.receiveShadow=true
  }
  begin(){this.cable.count=this.couplings.count=this.filament.count=this.sparks.count=0}
  ball(p:T.Vector3,r:number,c:number,lit=false){
    const mesh=lit?this.sparks:this.couplings
    if(mesh.count>=mesh.instanceMatrix.count)return
    mesh.setMatrixAt(mesh.count,matrix.makeScale(r,r,r).setPosition(p))
    mesh.setColorAt(mesh.count++,rgb.setHex(c).multiplyScalar(lit?2.54:1))
  }
  line(a:T.Vector3,b:T.Vector3,r:number,c:number,lit=false){
    const mesh=lit?this.filament:this.cable
    if(mesh.count>=mesh.instanceMatrix.count)return
    vector.subVectors(b,a)
    const length=vector.length()
    if(length<.0002)return
    spin.setFromUnitVectors(up,vector.divideScalar(length))
    scale.set(r,length+r*.29,r)
    vector.copy(a).lerp(b,.5)
    mesh.setMatrixAt(mesh.count,matrix.compose(vector,spin,scale))
    mesh.setColorAt(mesh.count++,rgb.setHex(c).multiplyScalar(lit?2.7:1))
  }
  tie(a:T.Vector3,b:T.Vector3,length:number,elastic:boolean){
    const span=a.distanceTo(b)
    if(span<.032)return
    this.previous.copy(a)
    const sag=elastic?0:Math.min(length*.5,Math.sqrt(Math.max(0,length**2-span**2))*.435+span*.021)
    const steps=elastic?32:clamp(Math.ceil(span*1.67),7,30)
    axis.subVectors(b,a).normalize()
    across.crossVectors(axis,Math.abs(axis.y)>.96?right:up).normalize()
    normal.crossVectors(axis,across)
    for(let i=1;i<=steps;i++){
      const t=i/steps
      this.current.lerpVectors(a,b,t)
      if(elastic){
        const angle=t*16*Math.PI
        const amp=.064*Math.min(1,Math.sin(t*Math.PI)*4)
        this.current.addScaledVector(across,Math.cos(angle)*amp).addScaledVector(normal,Math.sin(angle)*amp)
      }else this.current.y-=4*t*(1-t)*sag
      this.line(this.previous,this.current,elastic?.019:.025,elastic?0x10ba99:i%4===0?0xf9ac23:0x283942)
      this.previous.copy(this.current)
    }
    this.ball(a,.069,0xff950b)
    this.ball(b,.069,0xff950b)
  }
  wire(a:T.Vector3,b:T.Vector3,high:boolean,clock:number){
    const span=a.distanceTo(b)
    if(span<.001)return
    const steps=clamp(Math.ceil(span*1.35),5,16)
    const sag=Math.min(.24,span*.046,Math.abs(a.y-b.y)*.21+.014)
    across.set(b.z-a.z,0,a.x-b.x).normalize().multiplyScalar(Math.min(.27,span*.065))
    const point=(t:number)=>{
      const factor=4*t*(1-t)
      this.current.lerpVectors(a,b,t).addScaledVector(across,factor)
      this.current.y-=factor*sag
      return this.current
    }
    this.previous.copy(a)
    for(let i=1;i<=steps;i++){
      this.line(this.previous,point(i/steps),.016,high?0x10ba71:0x26524e)
      this.previous.copy(this.current)
    }
    this.ball(a,.045,0xff963a)
    this.ball(b,.042,high?0x46fe97:0x1d343b,high)
    if(high)this.ball(point(clock*3.6/clamp(span,2.1,10)%1),.033,0x68ffa6,true)
  }
  beam(start:T.Vector3,end:T.Vector3,c:number,time:number,intensity=1){
    const length=start.distanceTo(end)
    if(length<.01)return
    axis.subVectors(end,start).normalize()
    across.crossVectors(axis,Math.abs(axis.y)>.965?right:up).normalize()
    normal.crossVectors(axis,across)
    for(let portion=-1;portion<=1;portion++){
      this.previous.copy(start)
      for(let j=1;j<=24;j++){
        const t=j/24
        const angle=t*4.11*Math.PI+time*8
        const amplitude=portion*.038*intensity*Math.sin(t*Math.PI)*Math.min(3,length*.24)
        this.current.lerpVectors(start,end,t).addScaledVector(normal,Math.cos(angle)*amplitude).addScaledVector(across,Math.sin(angle)*amplitude)
        const radius=(.0023+Math.min(.016,.00085*length)*t)*intensity
        this.line(this.previous,this.current,portion?radius*.46:radius*1.36,portion?c:0xedffff,true)
        this.previous.copy(this.current)
      }
    }
    this.ball(end,.054*intensity,c,true)
    for(let j=0;j<7;j++){
      const t=(time*1.35+j/7)%1
      this.ball(this.current.lerpVectors(start,end,t),(.01+.019*t)*intensity,c,true)
    }
  }
  upload(){
    for(const m of [this.cable,this.couplings,this.filament,this.sparks]){
      m.visible=!!m.count
      if(!m.visible)continue
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        if(!attr)continue
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,attr.itemSize*m.count)
        attr.needsUpdate=true
      }
    }
  }
}

function gate(faded:boolean){
  const root=new T.Group()
  const main=glowM(faded?0x80e5ee:0xff9c16,faded?1.31:2.1)
  const white=glowM(faded?0xffefb7:0xfff9d3,1.9)
  const arc=(r:number,w:number,material:T.Material,span=Math.PI*2,angle=0)=>{
    const mesh=new T.Mesh(new T.TorusGeometry(r,w,8,Math.ceil(span*14),span),material)
    mesh.rotation.z=angle
    root.add(mesh)
  }
  arc(1,.018,main)
  arc(1.041,.006,white)
  for(let i=0;i<6;i++)arc(1.08,.013,i===1?white:main,Math.PI*.196,i*Math.PI/3)
  const aura=new T.Mesh(new T.RingGeometry(.88,1.125,80),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{pigment:{value:main.color}},
    vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p; uniform vec3 pigment;void main(){gl_FragColor=vec4(pigment,.57*exp(-abs(length(p.xy)-1.)*33.));}`
  }))
  root.add(aura)
  return root
}
const design=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{time:{value:0},ink:{value:new T.Color(0x49ffdb)}},
  vertexShader:`
    varying vec3 normalView;
    varying vec3 pos;
    void main(){
      normalView=normalMatrix*normal;
      vec4 world=modelMatrix*vec4(position,1.);
      pos=world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
  fragmentShader:`
    varying vec3 pos;
    varying vec3 normalView;
    uniform vec3 ink;
    uniform float time;
    void main(){
      float n=pow(1.-abs(normalize(normalView).z),2.);
      float stripe=step(.73,fract(pos.y*10.-time));
      gl_FragColor=vec4(ink*(.77+n*.82+stripe*.3),.18+.26*n+.15*stripe);
    }`
})

// A soft falloff keeps the 25 cm guide local to the part under construction.
function constructionPlane(){
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 metres;
      varying vec2 coord;
      void main(){
        coord=position.xy;
        metres=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz))*coord;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 metres;
      varying vec2 coord;
      float grid(vec2 p,float width){
        vec2 aa=max(fwidth(p),vec2(.0001));
        vec2 weight=1.-smoothstep(vec2(0.),aa*width,abs(fract(p+.5)-.5));
        weight*=1.-smoothstep(vec2(.25),vec2(.50),aa);
        return max(weight.x,weight.y);
      }
      void main(){
        float minor=grid(metres*4.,1.);
        float major=grid(metres,1.35);
        vec2 d=abs(metres)/max(fwidth(metres),vec2(.0001));
        float axis=1.-smoothstep(.2,2.,min(d.x,d.y));
        float fade=1.-smoothstep(.24,.50,length(coord));
        vec3 ink=mix(vec3(.18,1.,1.3),vec3(2.,1.4,.22),axis);
        gl_FragColor=vec4(ink,fade*(.04+max(max(minor*.48,major*.77),axis*.92)));
      }`
  }))
}

export class Fields {
  readonly root=new T.Group()
  private readonly handModel=createGauntlet()
  private readonly dials=createDials(this.handModel.tip)
  private readonly strings=new Strings()
  readonly ghost=new CourseGhost()
  private readonly current=gate(false)
  private readonly next=gate(true)
  private readonly stamp=new T.Group()
  private readonly grid=constructionPlane()
  private lastStamp:unknown
  private readonly marker=new T.Mesh(new T.RingGeometry(.865,1,54),new T.MeshBasicMaterial({color:0xf8ffef,transparent:true,opacity:.81,side:T.DoubleSide,depthWrite:false}))
  private readonly aim=new T.Vector3()
  swingX=0
  swingY=0
  constructor(readonly view:Optics,readonly hand:Hand,readonly trials:Trials,private readonly secondary=false,private courses?:CourseSession){
    this.root.add(this.strings.root,this.ghost.root,this.current,this.next,this.stamp,this.marker,this.grid)
    view.front.add(this.handModel.root)
  }
  set visible(v:boolean){this.handModel.root.visible=v;this.root.visible=v}
  set foreground(v:boolean){this.handModel.root.visible=v}
  private gates(time:number){
    const {current:t,goal,normal:n,score}=this.trials
    this.next.visible=this.current.visible=false
    if(this.courses?.active){
      const {run,draft}=this.courses
      const course=draft??run?.course
      if(!course)return
      if(run)this.ghost.draw(run.scoreTime)
      const i=run?run.score:course.gates.length-1
      if(!course.gates[i])return
      this.current.visible=true
      this.current.position.fromArray(course.gates[i])
      this.current.scale.setScalar(gateRadius(course))
      this.current.quaternion.setFromUnitVectors(z,run?.normal??gateNormal(course,i))
      this.current.rotateZ(time*.27)
      const j=run?i+1:i-1
      if(course.gates[j]){
        this.next.visible=true
        this.next.position.fromArray(course.gates[j])
        this.next.scale.copy(this.current.scale)
        this.next.quaternion.setFromUnitVectors(z,gateNormal(course,j))
        this.next.rotateZ(-time*.17)
      }
      return
    }
    if(!t||t.id==='demolition'||t.id==='strike')return
    const disk=t.id==='gap'||t.id==='freight'
    this.current.visible=true
    const radius=t.id==='gap'?9.5:t.radius
    this.current.position.copy(goal)
    this.current.scale.setScalar(radius)
    if(disk)this.current.position.y=.114
    this.current.quaternion.setFromUnitVectors(z,disk?up:n)
    this.current.rotateZ(time*.27)
    if(t.route&&score<t.route.length-1){
      this.next.visible=true
      this.next.position.fromArray(t.route[score+1])
      this.next.quaternion.setFromUnitVectors(z,axis.subVectors(goal,this.next.position).normalize())
      this.next.rotateZ(-time*.17)
      this.next.scale.setScalar(t.radius)
    }
  }
  update(time:number,dt:number,active:boolean,palm?:T.Vector3,alpha=1){
    const {hand,handModel,view,strings}=this
    const {bay,player}=hand
    this.gates(time)
    strings.begin()
    if(!this.secondary)for(const {spec} of bay.ties.values()){
      if(spec.internal)continue
      const a=fromLocal(bay.pieces.get(spec.a),vec(spec.anchorA)),b=fromLocal(bay.pieces.get(spec.b),vec(spec.anchorB))
      if(spec.type==='cable'||spec.type==='elastic')strings.tie(a,b,spec.length,spec.type==='elastic')
      else if(spec.type==='wire')strings.wire(a,b,!!bay.pieces.get(spec.a)?.powered,bay.time)
      else strings.ball(a,.069,spec.type==='weld'?0xffad31:0x1bc8af)
    }
    if(!this.secondary)for(const [sensor,{start,end}] of bay.circuits.beams){
      if(start.equals(end))continue
      const color=sensor.powered?0x2dffb1:0xff2b10
      strings.line(start,end,.005,color,true)
      strings.ball(end,.021,color,true)
    }
    if(!this.secondary)for(const shot of bay.chaos.bolts) {
      const hue=[0x7adfef,0xffc35d,0xbb8cff,0xff6038][shot.flavor]
      const r=[.034,.029,.127,.144][shot.flavor]
      const here=vec(shot.at)
      strings.ball(here,r,hue,true)
      strings.line(here,here.clone().addScaledVector(vec(shot.velocity),-.019),r*.39,hue,true)
    }
    if(!this.secondary)for(const p of bay.pieces.values())if(p.spec.cue!==undefined){
      const size=Math.max(...p.spec.size),time=p.spec.cue-bay.time
      const origin=v(p.body.translation()).addScaledVector(up,size*.57)
      strings.ball(origin,Math.max(.039,size*.062),Math.sin(time*(time<1?32:13))>0?0xff3312:0xb26b42,true)
    }
    const show=active&&!player.fleet.driver
    this.stamp.visible=show&&!!hand.stamp
    this.grid.visible=false
    this.marker.visible=false
    view.lamps[1].intensity=0
    if(show){
      this.swingX*=Math.exp(-dt*10)
      this.swingY*=Math.exp(-dt*10)
      const root=handModel.root
      root.position.set(
        clamp((view.camera.aspect-1.6)*.067,-.067,.038)+Math.sin(player.stride)*player.bob*.28+this.swingX,
        Math.sin(time*1.78)*.002+Math.cos(player.stride*2)*player.bob*.21-player.landing*.14+this.swingY,
        0
      )
      root.rotation.z=player.lean*.42+Math.sin(time*1.12)*.0042
      const grip=hand.held||hand.pin||player.grapple?1:hand.stamp?.36:Math.max(0,hand.charge)
      handModel.update(time,dt,grip,hand.flash,hand.color)
      this.dials(hand.tool.id==='arc'?hand.flavor:-1,time,hand.flash)
      const tip=handModel.tip.getWorldPosition(this.aim)
      const fovRatio=Math.tan(view.camera.fov*Math.PI/360)/Math.tan(view.nearCam.fov*Math.PI/360)
      tip.x*=fovRatio
      tip.y*=fovRatio
      tip.applyQuaternion(view.camera.quaternion).add(view.camera.position)
      if(palm)tip.copy(palm)
      const target=(hand.held&&attached(hand.held,hand.offset,alpha))??player.grapple??hand.beam?.to
      if(target){
        strings.beam(hand.beam?.from??tip,target,hand.color,time,hand.beam?1.72:1)
        if(hand.held){
          view.lamps[1].position.copy(target).addScaledVector(player.direction,-.32)
          view.lamps[1].color.setHex(hand.color)
          view.lamps[1].intensity=1.94
        }
      }
      if(hand.charge>=0){
        const k=hand.charge
        view.lamps[1].position.copy(tip)
        view.lamps[1].color.setHex(hand.color)
        view.lamps[1].intensity=1.87+k*4.1
        strings.ball(tip,.012+k*.035,hand.color,true)
      }
      const first=hand.pin&&attached(hand.pin.part,hand.pin.offset,alpha)
      if(first){
        strings.ball(first,.078,hand.color,true)
        const end=hand.aim??hand.hover?.point??player.eye.clone().addScaledVector(player.direction,6)
        strings.line(first,end,.014,hand.color,true)
      }
      const stamp=hand.stamp
      if(stamp){
        const key=stamp.design??stamp.item
        if(key!==this.lastStamp){
          releaseDesign(this.stamp)
          this.stamp.clear()
          const model=stamp.design?previewDesign(stamp.design):preview(stamp.item)
          model.traverse(o=>{if(o instanceof T.Mesh){o.material=design;o.castShadow=false;o.receiveShadow=false}})
          this.stamp.add(model)
          this.lastStamp=key
        }
        design.uniforms.time.value=time
        this.stamp.position.copy(stamp.point)
        this.stamp.quaternion.copy(stamp.rotation)
        if(stamp.grid){
          const {axis,normal,point}=stamp.grid
          this.grid.visible=true
          this.grid.position.copy(point).addScaledVector(normal,.012)
          this.grid.quaternion.setFromRotationMatrix(matrix.makeBasis(axis,across.crossVectors(normal,axis),normal))
          const span=Math.max(...(stamp.design?.size??parts[stamp.item].size))
          this.grid.scale.setScalar(clamp(span*1.7+1,3.8,13))
        }
      }
      const held=hand.held
      const p=stamp?.point??(held?.body.isValid()?v(held.body.translation()):undefined)
      const size=stamp?stamp.design?.size??parts[stamp.item].size:held?.spec.size
      if(p&&size&&!stamp?.grid){
        const hit=bay.cast(p,down,100,player.body,c=>bay.bodyPiece(c)!==hand.held||!hand.held)
        if(hit){
          this.marker.visible=true
          this.marker.position.copy(hit.point).addScaledVector(hit.normal,.024)
          this.marker.quaternion.setFromUnitVectors(z,hit.normal)
          this.marker.scale.setScalar(Math.max(size[0],size[2])*.48)
          this.marker.material.color.setHex(stamp?0x5cffee:hand.color)
        }
      }
    }
    strings.upload()
  }
}
