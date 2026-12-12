import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh,
  MeshStandardMaterial, Object3D, type Group, type Vector3,
} from 'three'
import { groundAt, type Terrain } from './elevation'
import { noise, random, TAU } from './noise'

function floweringGrass() {
  const shape=new BufferGeometry()
  const points:number[]=[],tints:number[]=[],indices:number[]=[]
  const rng=random(6877)
  const base=new Color(0x46512a),mid=new Color(0x98a840),top=new Color(0xd7cf84)
  for(let i=0;i<8;i++) {
    const a=TAU*(i+rng()*.86)/8
    const dx=Math.cos(a),dz=Math.sin(a)
    const w=.009+rng()*.013,h=.23+rng()*.33,bend=.04+rng()*.205
    const x=(rng()-.5)*.24,z=(rng()-.5)*.24
    points.push(x+dz*w,-.042,z-dx*w,x-dz*w,-.042,z+dx*w,
      x+dz*w*.73+dx*bend*.31,h*.56,z-dx*w*.73+dz*bend*.31,
      x-dz*w*.73+dx*bend*.31,h*.56,z+dx*w*.73+dz*bend*.31,
      x+dx*bend,h,z+dz*bend)
    for(const c of [base,base,mid,mid,top])tints.push(c.r,c.g,c.b)
    const k=i*5
    indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  shape.setAttribute('position',new Float32BufferAttribute(points,3))
  shape.setAttribute('color',new Float32BufferAttribute(tints,3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}

export function meadow(root:Group,time:{value:number}) {
  const material=new MeshStandardMaterial({roughness:.92,side:DoubleSide,vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 plant=instanceMatrix[3].xyz;
      float breeze=sin(plant.x*1.17+plant.z*.89+windTime*2.52);
      float bend=max(.0,position.y);
      transformed.x+=bend*bend*(.35+.32*breeze);
      float press=1.-smoothstep(.1,.85,length(cameraPosition.xz-plant.xz));
      float range=1.-smoothstep(17.,25.,length(cameraPosition-plant));
      transformed.y*=range*(1.-press*.81);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(normal*.36+mat3(viewMatrix)*vec3(.11,.95,.1));
    `)
  }
  const cap=1880
  const mesh=new InstancedMesh(floweringGrass(),material,cap)
  mesh.count=0
  mesh.visible=false
  mesh.name='Coastal bunchgrass'
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  root.add(mesh)
  const obj=new Object3D(),color=new Color()
  let prevX=Infinity,prevZ=Infinity,revision=-1,previous:Terrain|undefined
  return (eye:Vector3,land?:Terrain) => {
    if(!land||eye.y< -4 || eye.y>land.island.h*1.46+22) {
      mesh.visible=false
      return
    }
    const cx=Math.round(eye.x/6)*6,cz=Math.round(eye.z/6)*6
    const version=land.ground.geometry.getAttribute('position')
    const stamp='version' in version?version.version:0
    if(land===previous && cx===prevX && cz===prevZ && revision===stamp){
      mesh.visible=mesh.count>0
      return
    }
    prevX=cx
    prevZ=cz
    revision=stamp
    previous=land
    const {island,positions,normals,biome,sizeX,sizeZ}=land
    let count=0
    for(let dz=-29;dz<=29&&count<cap;dz++)for(let dx=-29;dx<=29&&count<cap;dx++) {
      if(dx*dx+dz*dz>840)continue
      const x=cx+dx,z=cz+dz
      const i=Math.round((x-land.x0)/island.pitch),j=Math.round((z-land.z0)/island.pitch)
      if(i<1||j<1||i>=sizeX-1||j>=sizeZ-1)continue
      const k=(i+j*sizeX)*3
      if(positions[k+1]<-1.6 || normals[k+1]<.69 || biome[k+1]<.49)continue
      const pad=island.pad
      const clear=pad && Math.hypot(x-pad[0],z-pad[2])<pad[3]+.25
      const richness=noise(x*.161,z*.161)+noise(x*.047,z*.047)*.74
      const seed=(x*135379871 ^ z*177920897)>>>0
      const rng=random(seed)
      const patches=clear?(rng()<.34?1:0):Math.max(0,Math.floor(1.05+richness*1.45+rng()))
      for(let a=0;a<patches&&count<cap;a++) {
        const px=x+rng(),pz=z+rng(),py=groundAt(land,px,pz)
        const height=(.47+rng()*.84)*(clear?.34:1)
        obj.position.set(px,py-.034,pz)
        obj.scale.set(1.13,height,1.13)
        obj.rotation.y=rng()*TAU
        obj.updateMatrix()
        mesh.setMatrixAt(count,obj.matrix)
        color.setRGB(1,.92,.87)
        if(py<1.6)color.setRGB(1.46,1.04,.91)
        color.multiplyScalar((.64+rng()*.53)*biome[k])
        mesh.setColorAt(count++,color)
      }
    }
    mesh.count=count
    mesh.visible=count>0
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    mesh.computeBoundingSphere()
  }
}
