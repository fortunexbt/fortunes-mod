import * as T from 'three'
import { humanPart, setExpression } from '../people'
import { centers, skeleton } from '../sim/people'
import { clamp, heading, randomStream } from '../sim/kit'
import { printout } from './paper'
import { prototype } from './parts'
import type { Optics } from './optics'

// The game pauses behind a slow-motion accident. Keep the clerk in focus as
// the aspect ratio changes. All of the objects here also exist in the sandbox.
export class Title {
  readonly root=new T.Group()
  private readonly car=prototype('buggy')
  private readonly chair=prototype('chair')
  private readonly monitor=prototype('monitor')
  private readonly cone=prototype('cone')
  private readonly papers:T.Group[]=[]
  private readonly employee=new T.Group()
  private readonly skull=new T.Group()
  private readonly fill=new T.DirectionalLight(0xffe6c6,0)
  private readonly tires:T.Object3D[]
  private readonly drift=new T.Vector2()
  private readonly falling:{x:number;y:number;z:number;phase:number}[]=[]
  constructor(readonly view:Optics){
    this.root.add(this.car,this.employee,this.chair,this.cone,this.monitor)
    for(const {bone,side} of skeleton){
      const part=humanPart('auditor',bone,side)
      const [x,y,z]=centers(bone,side)
      if(bone==='head'){
        this.skull.position.set(x,y-.13,z)
        part.position.y=.13
        this.skull.add(part)
        this.employee.add(this.skull)
        setExpression(part,.058)
      }else{
        part.position.set(x,y,z)
        if(bone==='upper')part.rotation.z=.049*side
        this.employee.add(part)
      }
    }
    const rand=randomStream(132)
    for(let i=0;i<24;i++){
      const paper=printout()
      this.papers.push(paper)
      const z=-(1.4+rand()**1.25*7.7)
      const x=rand()<.26?.89+rand()*.16:rand()*.83-.52
      this.falling.push({x,y:rand()*1.34-.67,z,phase:rand()*15.6})
      paper.scale.setScalar(.82+rand()*.69)
      this.root.add(paper)
    }
    this.tires=['FL','FR','RL','RR'].map(n=>{
      const tire=this.car.getObjectByName(n)
      if(!tire)throw new Error('Missing wheel '+n)
      return tire
    })
    this.root.traverse(n=>{n.castShadow=false;n.receiveShadow=false})
    view.scene.add(this.root,this.fill,this.fill.target)
  }
  set visible(v:boolean){
    this.root.visible=v
    this.fill.intensity=v?1.18:0
    if(!v)this.view.aperture=0
  }
  update(time:number,mouseX:number,mouseY:number){
    const c=this.view.camera
    const a=clamp(c.aspect,.43,2.65)
    const portrait=a<.91
    this.drift.lerp(new T.Vector2(mouseX,mouseY),.062)
    const x=this.drift.x,y=this.drift.y
    c.fov=52
    c.position.set(.35+Math.sin(time*.12)*.5,2.73+Math.sin(time*.18)*.22,16.9)
    c.quaternion.copy(heading(.235+Math.sin(time*.078)*.063+x*.024,.071+Math.sin(time*.18)*.026-y*.012,.029))
    c.updateProjectionMatrix()
    this.root.position.copy(c.position)
    this.root.quaternion.copy(c.quaternion)
    const z=portrait?1.26:1.021
    this.view.aperture=portrait?3.5:3.85
    this.view.focus=z-.078
    this.fill.position.copy(c.position).add(new T.Vector3(-3.55,3.54,3.6))
    this.fill.target.position.copy(c.position)
    const k=time*.43
    this.employee.position.set((portrait?.247:.21)*a*z+x*.011+.0028*Math.sin(time*.67),portrait?-.435:-.623+(Math.sin(time*1.72)*.003-y*.009),-z)
    this.employee.rotation.set(.05,Math.PI-.28+.044*Math.cos(k),.015+.01*Math.sin(k))
    this.skull.rotation.set(-.143+.009*Math.sin(time*1.9)-y*.096,-.023+.042*Math.cos(time*.61)-x*.148,.039+.013*Math.sin(k),'YXZ')
    this.car.position.set(-.017*a*8.6+.17*Math.sin(k),1.2+.22*Math.cos(k),-8.6)
    this.car.rotation.set(.127+Math.sin(k-.4)*.068,2.26+Math.sin(k*.66)*.125,-.33+.095*Math.cos(k*.9),'ZXY')
    for(let i=0;i<4;i++)this.tires[i].rotation.set(-time*.77,i<2?.11:0,0,'YXZ')
    this.chair.position.set(1.95*a+.077*Math.cos(k),.76+.18*Math.cos(k*.7),-4.88)
    this.chair.rotation.set(1.11+.28*Math.sin(k*.57),time*.33,-1.03+.23*Math.cos(k*.8))
    this.monitor.position.set(1.02*a+.38*Math.sin(k*.41),1.99+.22*Math.cos(k*.36),-5.56)
    this.monitor.rotation.set(.21+time*.13,2.7+.17*Math.sin(k),.55+time*.11)
    this.cone.position.set(-.173*a+.08*Math.cos(k),-.69+.06*Math.sin(k*.55),-2.14)
    this.cone.rotation.set(.4+.37*Math.sin(k),time*.37,1.14+.15*Math.sin(k))
    for(const [i,paper] of this.papers.entries()){
      const {x:px,y:py,z:depth,phase}=this.falling[i]
      const t=k*.65+phase
      paper.position.set(-depth*px*.47*a+.18*Math.sin(t)+x*.086,(-depth*py+.19*Math.cos(t*1.36)),depth)
      paper.rotation.set(t*1.63,t*.71,t*.34)
    }
  }
}
