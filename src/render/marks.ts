import { paintContext } from '../station/finish'
import * as T from 'three'
import { clamp, quat, randomStream, vec } from '../sim/kit'
import type { Bay } from '../sim/bay'
import type { MarkStyle } from '../sim/types'

const kinds:MarkStyle[]=['scuff','crack','dent','rubber','scorch','sole','scrape','glass','chip','blood','pool','trail']
const rnd=randomStream(38)
function atlas(){
  const c=paintContext(1792)
  const cnv=c.canvas
  const side=256
  function stain(r:number,alpha:number,light=false) {
    const g=c.createRadialGradient(0,0,r*.09,0,0,r)
    const col=light?'217,237,235':'24,19,17'
    g.addColorStop(0,'rgba('+col+','+alpha+')')
    g.addColorStop(.52,'rgba('+col+','+alpha*.42+')')
    g.addColorStop(1,'rgba('+col+',0)')
    c.fillStyle=g
    c.fillRect(-r,-r,r*2,r*2)
  }
  function branch(x:number,y:number,a:number,length:number,width:number,level:number,glass:boolean){
    const count=Math.floor(length/5)+2
    const points=[[x,y]]
    for(let i=1;i<=count;i++){
      const direction=a+(rnd()-.5)*(glass?.62:1.55)
      x+=Math.cos(direction)*length/count
      y+=Math.sin(direction)*length/count
      points.push([x,y])
      if(level>0&&i>1&&i<count*.85&&rnd()>.81)
        branch(x,y,a+(rnd()<.5?1:-1)*(.35+rnd()),length*(.31+rnd()*.29),width*.53,level-1,glass)
    }
    for(const light of [true,false]){
      for(let i=1;i<points.length;i++){
        c.beginPath()
        c.moveTo(points[i-1][0],points[i-1][1]+(light?width*.71:0))
        c.lineTo(points[i][0],points[i][1]+(light?width*.71:0))
        c.lineWidth=Math.max(.56,width*(1-i/count)*(light?1.5:1))
        c.strokeStyle=light?(glass?'#f1ffffef':'#f1ebd59d'):(glass?'#273e4487':'#141515ee')
        c.stroke()
      }
    }
  }
  for(const [index,kind] of kinds.entries()){
    for(let version=0;version<4;version++){
      const cell=index*4+version
      c.save()
      c.translate((cell%7+.5)*side,(Math.floor(cell/7)+.5)*side)
      c.beginPath()
      c.rect(-127,-127,254,254)
      c.clip()
      c.lineCap=c.lineJoin='round'
      const glass=kind==='glass'
      if(kind==='blood'||kind==='pool'||kind==='trail'){
        const pooled=kind==='pool',spray=kind==='blood'
        const bloodDrop=(x:number,y:number,r:number,d:number,a:number)=>{
          c.save()
          c.translate(x,y)
          c.rotate(a)
          c.scale(1,d)
          const shape=new Path2D()
          const k=rnd()*6.28
          for(let j=0;j<=16;j++){
            const t=j*Math.PI/8
            const radius=r*(.96+Math.sin(k+t*3)*.07+Math.cos(k*.66+t*5)*.064+rnd()*.043)
            shape.lineTo(Math.cos(t)*radius,Math.sin(t)*radius)
          }
          c.fillStyle=rnd()<.42?'#660805f6':'#820b08fa'
          c.fill(shape)
          c.lineWidth=.85+Math.min(1.7,r*.16)
          c.strokeStyle='#3d0608d7'
          c.stroke(shape)
          if(r>2.6){
            c.beginPath()
            c.arc(-r*.12,-r*.09,r*.66,3.8,4.63)
            c.strokeStyle='#fa9e80af'
            c.lineWidth=Math.min(1.44,.15*r)
            c.stroke()
          }
          c.restore()
        }
        if(pooled){
          for(let i=0;i<42;i++){
            const r=rnd()*59,a=rnd()*6.28
            bloodDrop(r*Math.cos(a),r*Math.sin(a),22+rnd()*23,.82+rnd()*.33,a)
          }
        }else if(!spray){
          for(let i=0;i<32;i++){
            const r=2+rnd()*9
            const y=rnd()*153-77
            const f=.17+Math.pow((y+83)/160,.57)
            bloodDrop((rnd()-.5)*68*f,y,r*f,1+rnd()*6,.043*(rnd()-.5))
          }
        }else{
          for(let i=0;i<9;i++){
            const r=rnd()*28,a=rnd()*6.28
            bloodDrop(r*Math.cos(a),r*Math.sin(a),6+rnd()*19,.41+rnd()*.99,a)
          }
          for(let i=0;i<23;i++){
            const a=rnd()*6.28
            c.fillStyle='#750707eb'
            c.beginPath()
            c.moveTo(Math.cos(a-.094)*16,Math.sin(a-.094)*16)
            const d=32+rnd()*65
            c.lineTo(Math.cos(a)*d,Math.sin(a)*d)
            c.lineTo(Math.cos(a+.24)*13,Math.sin(a+.24)*13)
            c.fill()
          }
        }
        for(let i=0;i<(pooled?31:115);i++){
          const a=rnd()*6.28,r=(pooled?71:16)+rnd()**1.25*(pooled?42:99)
          bloodDrop(r*Math.sin(a),r*Math.cos(a),.34+rnd()**3*3.2,.69+rnd()*1.23,a)
        }
      }else if(kind==='rubber'){
        for(let i=-106;i<=106;i++){
          const gap=Math.abs(i%58)<5
          c.fillStyle='rgba(20,19,19,'+(gap?.073:.4+rnd()*.43)+')'
          c.fillRect(i,-127,1.32,254)
        }
        c.globalCompositeOperation='destination-out'
        for(let i=0;i<15;i++)for(const s of [-1,1]){
          c.strokeStyle='rgba(0,0,0,.4)'
          c.lineWidth=4
          c.beginPath()
          c.moveTo(s*40,-140+19*i)
          c.lineTo(s*118,-117+19*i)
          c.stroke()
        }
        c.globalCompositeOperation='source-over'
      }else if(kind==='sole'){
        c.rotate((rnd()-.5)*.064)
        c.fillStyle='#33271e67'
        c.beginPath()
        c.roundRect(-68,-118,136,135,[59,59,24,24])
        c.roundRect(-57,38,116,76,[18,18,28,28])
        c.fill()
        c.globalCompositeOperation='destination-out'
        c.fillStyle='#000'
        for(let i=-117;i<128;i+=17) {
          c.beginPath()
          c.moveTo(-79,i)
          c.lineTo(-8,i+10)
          c.lineTo(76,i)
          c.lineWidth=6
          c.stroke()
        }
        c.fillRect(-7,-77,14,205)
        c.globalCompositeOperation='source-over'
      }else if(kind==='scrape'){
        for(let i=0;i<96;i++){
          const x=(rnd()-.5)*100,y=(rnd()-.5)*128
          c.fillStyle=rnd()>.5?'#131a1aad':'#e0e5e3b4'
          c.fillRect(x,y,1+rnd()*3,rnd()*(90-y))
        }
      }else{
        if(kind==='scorch'||kind==='scuff') {
          stain(120,kind==='scorch'?.93:.67)
          for(let i=0;i<36;i++){
            const angle=rnd()*Math.PI*2
            c.save()
            c.rotate(angle)
            c.translate(10+rnd()*70,0)
            c.scale(1+rnd()*.4,.39+rnd()*.53)
            stain(12+rnd()*31,.38)
            c.restore()
          }
        }
        if(kind==='dent'||kind==='chip'){
          stain(89,.76)
          c.beginPath()
          c.ellipse(0,0,65,56,0,.4,2.77)
          c.lineWidth=5
          c.strokeStyle='#eddfcdbb'
          c.stroke()
        }
        if(glass||kind==='crack'||kind==='scorch'){
          const n=glass?18:kind==='crack'?11:6
          stain(glass?31:65,.66,glass)
          for(let i=0;i<n;i++)branch(0,0,(i+rnd())*Math.PI*2/n,56+rnd()*71,glass?2.1:2.4+rnd()*5,2,glass)
          if(glass){
            for(let i=0;i<15;i++){
              c.beginPath()
              const start=rnd()*Math.PI*2
              c.arc(0,0,8+rnd()*77,start,start+rnd()*1.04)
              c.strokeStyle='#cff3ffdb'
              c.lineWidth=.47+rnd()
              c.stroke()
            }
          }
        }
        for(let i=0;i<410;i++){
          const a=rnd()*Math.PI*2,r=rnd()**.7*116
          const x=Math.cos(a)*r,y=Math.sin(a)*r
          c.fillStyle=rnd()<.18?'#f3ede392':'#241d208a'
          c.fillRect(x,y,.37+rnd()**3*3,.5+rnd()**2*4)
        }
      }
      c.globalCompositeOperation='destination-out'
      for(let i=0;i<(kind==='pool'||kind==='blood'||kind==='trail'?350:2900);i++){
        c.fillStyle='rgba(0,0,0,'+rnd()*.91+')'
        c.fillRect((rnd()-.5)*256,(rnd()-.5)*256,rnd()*2.2,rnd()*2.2)
      }
      c.restore()
    }
  }
  const map=new T.CanvasTexture(cnv)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Screen-space decals are clipped by the actual scene depth. Tire tracks and
// craters therefore follow a deformed deck instead of floating above it.
export class Marks {
  readonly scene=new T.Scene()
  readonly rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private readonly geo=new T.BoxGeometry()
  private readonly cells=new T.InstancedBufferAttribute(new Float32Array(1120*3),3).setUsage(T.DynamicDrawUsage)
  private readonly normal=new T.Vector3(0,0,1)
  private readonly basis=new T.Matrix4()
  private readonly matrix=new T.Matrix4()
  private readonly rot=new T.Quaternion()
  private readonly pos=new T.Vector3()
  private readonly size=new T.Vector3()
  private readonly material=new T.ShaderMaterial({
    uniforms:{sceneDepth:{value:null},marks:{value:atlas()},unprojectMatrix:{value:new T.Matrix4()},pixel:{value:new T.Vector2()}},
    vertexShader:`
      attribute vec3 cell;
      varying vec3 region;
      varying mat4 localFromWorld;
      void main(){
        region=cell;
        mat4 W=modelMatrix*instanceMatrix;
        localFromWorld=inverse(W);
        gl_Position=projectionMatrix*viewMatrix*W*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D sceneDepth;
      uniform sampler2D marks;
      uniform mat4 unprojectMatrix;
      uniform vec2 pixel;
      varying vec3 region;
      varying mat4 localFromWorld;
      void main(){
        vec2 st=gl_FragCoord.xy*pixel;
        float z=texture2D(sceneDepth,st).x;
        vec4 P=unprojectMatrix*vec4(st*2.-1.,z*2.-1.,1.);
        vec3 local=(localFromWorld*vec4(P.xyz/P.w,1.)).xyz;
        if(max(max(abs(local.x),abs(local.y)),abs(local.z))>.499) discard;
        vec2 uv=vec2(local.x+.5,.5-local.y)*.994+.003;
        uv=(region.xy+uv)/7.;
        vec4 dust=texture2D(marks,vec2(uv.x,1.-uv.y));
        gl_FragColor=vec4(dust.rgb,dust.a*region.z*(1.-smoothstep(.39,.5,abs(local.z))));
      }
    `,side:T.BackSide,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  })
  private readonly decals=new T.InstancedMesh(this.geo,this.material,1120)
  constructor(){
    this.geo.setAttribute('cell',this.cells)
    this.decals.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.decals.frustumCulled=false
    this.scene.add(this.decals)
  }
  draw(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,depth:T.DepthTexture,w:number,h:number,bay:Bay){
    this.rt.setSize(w,h)
    let i=0
    for(const m of bay.marks){
      const fluid=m.kind==='blood'||m.kind==='pool'||m.kind==='trail'
      if(fluid&&!bay.actors.gore)continue
      const p=m.body?bay.pieces.get(m.body):undefined
      if(m.body&&!p)continue
      this.pos.fromArray(m.point)
      const normal=vec(m.normal)
      this.rot.setFromUnitVectors(this.normal,normal).multiply(quat().setFromAxisAngle(this.normal,m.angle))
      const [x,y]=m.size
      const spread=m.kind==='pool'?.53+.47*clamp((bay.time-m.time)*.34,0,1):1
      this.size.set(x*spread,y*spread,fluid?clamp(x*.31,.07,.155):m.kind==='scorch'?y*1.25:m.kind==='rubber'?.12:clamp(y*.42,.071,.76))
      this.matrix.compose(this.pos,this.rot,this.size)
      if(p){
        const q=quat(p.body.rotation())
        this.pos.applyQuaternion(q).add(p.body.translation())
        this.matrix.premultiply(this.basis.makeRotationFromQuaternion(q).setPosition(p.body.translation().x,p.body.translation().y,p.body.translation().z))
      }
      if(camera.position.distanceToSquared(this.pos)>Math.max(x,y)*17000)continue
      const cell=kinds.indexOf(m.kind)*4+(m.seed&3)
      this.cells.setXYZ(i,cell%7,Math.floor(cell/7),m.kind==='sole'?.51:m.kind==='rubber'?.87:1)
      this.decals.setMatrixAt(i++,this.matrix)
      if(i>=1120)break
    }
    if(!i)return false
    this.decals.count=i
    this.decals.instanceMatrix.needsUpdate=this.cells.needsUpdate=true
    const u=this.material.uniforms
    u.sceneDepth.value=depth
    u.pixel.value.set(1/w,1/h)
    u.unprojectMatrix.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    renderer.setClearColor(0,0)
    renderer.setRenderTarget(this.rt)
    renderer.clear()
    renderer.render(this.scene,camera)
    renderer.setClearColor(old,alpha)
    return true
  }
}
