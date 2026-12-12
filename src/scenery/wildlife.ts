import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D,
  type Group, Vector3, InstancedBufferAttribute,
} from 'three'
import type { XYZ } from '../world-contract'
import { random, TAU } from './noise'

function alarm(mesh:InstancedMesh,time:{value:number},underwater:boolean) {
  const effects=Array.from({length:mesh.count},()=>({x:0,z:0,lift:0,stamp:-100}))
  const alarm=new InstancedBufferAttribute(new Float32Array(mesh.count),1)
  mesh.geometry.setAttribute('alert',alarm)
  const here=new Vector3()
  return {
    disturb(point:Vector3,power:number,radius:number) {
      if(!mesh.visible)return
      const range=radius*3+power*(underwater?9:17)+4
      for(let i=0;i<effects.length;i++) {
        const a=effects[i]
        here.fromArray(mesh.instanceMatrix.array,i*16+12)
        const d=here.distanceTo(point)
        if(d>range)continue
        const fright=Math.min(1,power*(1-d/range)*1.67)
        const heading=Math.atan2(here.z-point.z,here.x-point.x)+Math.sin(i*37.34)*.64
        a.x=Math.cos(heading)*fright*(underwater?6:15)
        a.z=Math.sin(heading)*fright*(underwater?6:15)
        a.lift=fright*(underwater?-2.25:11)
        a.stamp=time.value
      }
    },
    motion(frame:Object3D,i:number) {
      const a=effects[i],age=Math.max(0,time.value-a.stamp)
      if(age>10)return
      const k=(1-Math.exp(-age*3.1))*Math.exp(-age*.64)
      const rush=Math.exp(-age*.86)*Math.min(1,Math.abs(a.lift))
      frame.position.x+=a.x*k
      frame.position.y+=a.lift*k
      frame.position.z+=a.z*k
      const turn=Math.atan2(-a.z,a.x)-frame.rotation.y
      frame.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*rush
      frame.rotation.z+=rush*(underwater?-.17:.26)
      alarm.setX(i,rush)
      alarm.needsUpdate=true
    },
    reset() {
      for(const effect of effects)effect.stamp=-100
      alarm.array.fill(0)
      alarm.needsUpdate=true
    },
  }
}

class Creature {
  private positions:number[]=[]
  private colors:number[]=[]
  private index:number[]=[]
  point(p:XYZ,tint:number) {
    this.positions.push(...p)
    const c=new Color(tint)
    this.colors.push(c.r,c.g,c.b)
    return this.positions.length/3-1
  }
  strip(a:number,b:number,c:number,d:number) {
    this.index.push(a,b,c,c,b,d)
  }
  body(shape:[number,number,number,number][],top:number,bottom:number,slices:number) {
    const start=this.positions.length/3
    shape.forEach(([x,y,ry,rz],i)=>{
      for(let j=0;j<slices;j++) {
        const a=j*TAU/slices
        this.point([x,y+ry*Math.sin(a),rz*Math.cos(a)],Math.sin(a)>.28?top:bottom)
        if(i===shape.length-1)continue
        const k=start+i*slices+j,l=start+i*slices+(j+1)%slices
        this.strip(k,k+slices,l,l+slices)
      }
    })
  }
  mesh(count:number,time:{value:number},motion:string) {
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new Float32BufferAttribute(this.colors,3))
    geo.setIndex(this.index)
    geo.computeVertexNormals()
    const mat=new MeshStandardMaterial({roughness:.72,vertexColors:true,side:DoubleSide})
    mat.customProgramCacheKey=()=>motion
    mat.onBeforeCompile=shader=>{
      shader.uniforms.flightTime=time
      shader.vertexShader='uniform float flightTime; attribute float alert;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n'+motion)
    }
    const mesh=new InstancedMesh(geo,mat,count)
    mesh.frustumCulled=false
    return mesh
  }
}

function gulls(root:Group,time:{value:number}) {
  const shape=new Creature()
  shape.body([[-.59,.05,.021,.19],[-.28,-.01,.058,.068],[.0,0,.112,.123],
    [.26,.05,.083,.086],[.36,.097,.085,.089],[.446,.1,.041,.045]],0xadbcc1,0xfffcf4,7)
  shape.body([[.42,.09,.037,.039],[.565,.074,.006,.003]],0xf8a040,0xc5781b,5)
  const wing=[
    [.069,.04,.16,-.25],[.286,.153,.161,-.238],[.512,.202,.087,-.202],
    [.751,.141,-.024,-.193],[.96,.032,-.18,-.236],[1.062,.019,-.28,-.30],
  ]
  for(const s of [-1,1]){
    let a=0,b=0
    wing.forEach(([z,y,front,back],i)=>{
      const c=shape.point([front,y,z*s],i>3?0x2b343a:0xe9f1f3)
      const d=shape.point([back,y-.026,z*s],i>2?0x31343c:0x9ca9ae)
      if(i)shape.strip(a,b,c,d)
      a=c;b=d
    })
  }
  const paths=[
    [-14,-64,40,17,14,7],[72,-87,23,29,17,6],[-83,-24,24,51,13,6],
    [-43,77,39,14,9,5],[74,47,19,43,11,4],[12,-157,31,16,24,5],
  ]
  const rng=random(247123)
  const flock=paths.flatMap(([x,z,rx,rz,y,n])=>Array.from({length:n},()=>({
    x:x+rng()*6,z:z+rng()*6,rx:rx*(.79+rng()*.31),rz:rz*(.73+rng()*.41),y:y+rng()*5.4,
    phase:rng()*TAU,speed:(3.9+rng()*3.2)/Math.max(rx,rz),size:.72+rng()*.54,
  })))
  const birds=shape.mesh(flock.length,time,`
    float offset=float(gl_InstanceID)*3.276;
    float phase=flightTime*(8.1+sin(offset)*1.1)+offset;
    float effort=max(alert,smoothstep(.07,.51,sin(offset+flightTime*1.07)));
    float reach=smoothstep(.11,.96,abs(position.z));
    float flap=sin(phase-reach*.85)*.41;
    transformed.y+=reach*(.041+flap*effort);
    transformed.z*=1.-reach*abs(flap)*.44*effort;
  `)
  birds.name='Wheeling gulls'
  root.add(birds)
  const frame=new Object3D()
  const response=alarm(birds,time,false)
  const update=(t:number,night:number)=>{
    birds.visible=night<.96
    if(!birds.visible)return
    for(let i=0;i<flock.length;i++){
      const bird=flock[i],a=bird.phase+t*bird.speed
      const x=Math.sin(a),z=Math.cos(a)
      frame.position.set(bird.x+bird.rx*x,bird.y+Math.sin(2*a)*2.1+Math.cos(t*1.03+i)*.37,bird.z+bird.rz*z)
      frame.rotation.set(.21+.125*Math.sin(a*2.7),Math.atan2(bird.rz*x,bird.rx*z),.07*Math.cos(t*1.03+i),'YXZ')
      response.motion(frame,i)
      frame.scale.setScalar(bird.size)
      frame.updateMatrix()
      birds.setMatrixAt(i,frame.matrix)
    }
    birds.instanceMatrix.needsUpdate=true
  }
  return {update,...response}
}

function shoals(root:Group,time:{value:number}){
  const shape=new Creature()
  shape.body([[-.38,0,.109,.008],[-.241,0,.021,.011],[-.012,0,.098,.061],
    [.167,.005,.081,.047],[.272,-.008,.016,.009]],0x286a83,0xacc5b4,6)
  const rng=random(427)
  const grounds=[[-13,-69],[-68,-6],[72,6],[24,70],[89,-49],[-35,86],[-83,36],[40,-111]]
  const fish=grounds.flatMap(([x,z])=>Array.from({length:18},()=>({
    x,z,dx:(rng()-.5)*8,dz:(rng()-.5)*7,y:-7.7-rng()*3.18,size:.41+rng()*.82,
  })))
  const school=shape.mesh(fish.length,time,`
    float phase=flightTime*(9.5+alert*7.)+float(gl_InstanceID)*3.152;
    transformed.z+=sin(phase-position.x*6.)*smoothstep(.0,.56,.18-position.x)*.083;
  `)
  school.name='Silver shoals'
  root.add(school)
  const frame=new Object3D()
  const response=alarm(school,time,true)
  const update=(t:number,eye:Vector3)=>{
    school.visible=eye.y< -3.4
    if(!school.visible)return
    for(let i=0;i<fish.length;i++) {
      const f=fish[i],a=Math.floor(i/18)*1.64+t*.217+Math.sin(i*3.47+t*.39)*.27
      frame.position.set(f.x+f.dx+Math.sin(a)*8.8,f.y+.7*Math.sin(t*.58+i),f.z+f.dz+Math.cos(a)*7.1)
      frame.rotation.set(0,a,.13*Math.cos(t*.58+i))
      response.motion(frame,i)
      frame.scale.setScalar(f.size)
      frame.updateMatrix()
      school.setMatrixAt(i,frame.matrix)
    }
    school.instanceMatrix.needsUpdate=true
  }
  return {update,...response}
}

export function wildlife(root:Group,time:{value:number}) {
  const fly=gulls(root,time),swim=shoals(root,time)
  return {
    update(t:number,eye:Vector3,night:number) {
      fly.update(t,night)
      swim.update(t,eye)
    },
    impact(point:Vector3,energy:number,radius:number) {
      fly.disturb(point,energy,radius)
      swim.disturb(point,energy,radius)
    },
    wake(point:Vector3,power:number) {
      swim.disturb(point,power,1)
    },
    reset() {
      fly.reset()
      swim.reset()
    },
  }
}
