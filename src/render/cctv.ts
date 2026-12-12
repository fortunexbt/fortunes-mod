import * as T from 'three'
import { cameraEye, offAir, poseCCTV, testCard } from '../objects/cctv'
import type { Location } from '../locations'
import type { Circuits } from '../sim/circuit'
import type { Piece } from '../sim/types'

const dark=new T.MeshBasicMaterial({color:0x11161a})
const projection=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(new T.Vector3(),.5)
const rotation=new T.Quaternion(),direction=new T.Vector3(),delta=new T.Vector3()

export function throughCamera(lens:T.PerspectiveCamera,p:Piece,alpha:number){
  p.body.rotation(lens.quaternion)
  p.body.translation(lens.position)
  if(p.body.isDynamic()&&alpha<1){
    lens.position.lerp(p.previous,1-alpha)
    lens.quaternion.slerp(p.prevRot,1-alpha)
  }
  lens.position.add(direction.fromArray(cameraEye).applyQuaternion(lens.quaternion))
}

// One shared texture per tuned channel, regardless of the number of sets.
// The CRT receives linear light and goes through the player's film pass once.
class Picture{
  readonly target:T.WebGLRenderTarget
  readonly material:T.ShaderMaterial
  last=-Infinity
  source?:Piece
  constructor(width:number){
    this.target=new T.WebGLRenderTarget(width,width*.75,{type:T.HalfFloatType})
    this.material=new T.ShaderMaterial({
      uniforms:{picture:{value:this.target.texture}},
      vertexShader:`
        varying vec2 uv0;
        void main(){
          uv0=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 uv0;
        uniform sampler2D picture;
        void main(){
          vec3 color=texture2D(picture,uv0).rgb;
          float y=uv0.y*213.;
          float gate=1.-smoothstep(.15,.55,fwidth(y));
          float mask=.955+.044*gate*cos(y*6.283185);
          vec2 pos=uv0-.5;
          vec3 rgb=(color*vec3(1.,1.11,1.19)+.016)*mask*(1.12-.43*dot(pos,pos));
          gl_FragColor=vec4(rgb,1.);
        }`
    })
  }
  dispose(){
    this.target.dispose()
    this.material.dispose()
  }
}

export class Broadcast{
  private readonly lens=new T.PerspectiveCamera(67,4/3,.048,910)
  private readonly channels=new Map<number,Picture>()
  private readonly aired:(Piece|undefined)[]=[]
  private capturing=false
  private next=0
  private last=-1
  constructor(private circuits:Circuits){}
  get active(){return this.circuits.receivers.size&&this.circuits.cameras.size}
  clear(){
    for(const feed of this.channels.values())feed.dispose()
    this.channels.clear()
    this.aired.length=0
    this.last=-1
    this.next=0
  }
  pose(root:T.Group,p:Piece,time:number){
    const channel=p.spec.dial??0
    const signal=this.aired[channel]
    const tx=p.spec.item==='camera'
    const live=tx?signal===p:p.powered&&!!signal
    poseCCTV(root,channel+1,live)
    if(tx)return
    const screen=root.getObjectByName('screen') as T.Mesh
    const feed=this.channels.get(channel)
    // An on-camera monitor gets a color card. This prevents a WebGL feedback loop.
    screen.material=!p.powered?dark:!signal?offAir(time):this.capturing||feed?.source!==signal?testCard():feed.material
  }
  update(scene:Location,alpha:number,t:number,clock:number){
    const {cameras,receivers}=this.circuits
    if(!cameras.size&&!receivers.size&&!this.channels.size)return
    this.aired.length=0
    for(const p of cameras){
      if(!p.powered)continue
      const ch=p.spec.dial??0
      if((this.aired[ch]?.spec.id??0)<p.spec.id)this.aired[ch]=p
    }
    const {camera,quality}=scene.optics
    const width=quality==='cinematic'?640:quality==='balanced'?480:320
    if(receivers.size&&cameras.size){
      camera.updateMatrixWorld(true)
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection)
    }
    let tuned=0,visible=0
    for(const p of receivers){
      const ch=p.spec.dial??0
      if(!this.aired[ch]||!p.powered)continue
      tuned|=1<<ch
      p.body.translation(sphere.center)
      delta.subVectors(camera.position,sphere.center)
      if(delta.lengthSq()>38**2||!frustum.intersectsSphere(sphere))continue
      p.body.rotation(rotation)
      if(direction.set(0,0,-1).applyQuaternion(rotation).dot(delta)<.21)continue
      visible|=1<<ch
    }
    for(const [ch,feed] of this.channels){
      if(!(tuned&(1<<ch))||feed.target.width!==width||clock-feed.last>4&&!(visible&(1<<ch))){
        this.channels.delete(ch)
        feed.dispose()
      }
    }
    if(!visible||clock===this.last)return
    const interval=quality==='performance'?1/16:quality==='cinematic'?1/60:1/30
    for(let i=0;i<8;i++){
      const ch=(i+this.next)%8
      const p=this.aired[ch]
      if(!p||!(visible&(1<<ch)))continue
      const feed=this.channels.get(ch)??new Picture(width)
      if(feed.source===p&&clock-feed.last<interval-.002)continue
      this.last=feed.last=clock
      this.next=(ch+1)%8
      feed.source=p
      this.channels.set(ch,feed)
      this.capture(scene,feed.target,p,alpha,t)
      return
    }
  }
  private capture(scene:Location,target:T.WebGLRenderTarget,p:Piece,alpha:number,t:number){
    const {lens}=this
    const {optics:o,avatar,player,second,fields}=scene
    throughCamera(lens,p,alpha)
    const {renderer}=o
    const oldTarget=renderer.getRenderTarget()
    const shadows=renderer.shadowMap.autoUpdate
    const first=avatar.root.visible,other=second?.avatar.root.visible
    const primaryFields=fields.root.visible,secondaryFields=second?.fields.root.visible
    this.capturing=true
    try{
      avatar.root.visible=!player.tumbling
      fields.root.visible=false
      if(second){
        second.fields.root.visible=false
        second.avatar.root.visible=!second.player.tumbling
      }
      for(const area of scene.areas)area.update(t,0,lens.position,o.night)
      scene.solid.update(lens,alpha)
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(o.scene,lens)
    }finally{
      renderer.setRenderTarget(oldTarget)
      renderer.shadowMap.autoUpdate=shadows
      this.capturing=false
      avatar.root.visible=first
      fields.root.visible=primaryFields
      if(second){
        second.fields.root.visible=!!secondaryFields
        second.avatar.root.visible=!!other
      }
    }
  }
}
