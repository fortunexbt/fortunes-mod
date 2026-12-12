import {
  BackSide, BufferGeometry, DataTexture, Float32BufferAttribute, Group, LinearFilter,
  LinearMipmapLinearFilter, Mesh, Points, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3, Vector4,
} from 'three'
import { noise, random, TAU } from '../scenery/noise'
import { SUN } from '../world-contract'
import { height } from './plan'

function weatherNoise() {
  const size=512,data=new Uint8ClampedArray(size*size*4),rand=random(4453)
  for(let i=0;i<size*size;i++) {
    const x=(i%size)/size,z=Math.floor(i/size)/size,n=i*4
    let a=0
    for(let k=4;k<=256;k*=2)a+=noise(x*k,z*k,k-1)*.39*(4/k)**.694
    data[n]=(a+.5)*255
    data[n+1]=(.5+noise(x*32,z*32,31)*.39+noise(x*128,z*128,127)*.16)*255
    data[n+2]=rand()*255
    data[n+3]=255
  }
  const map=new DataTexture(new Uint8Array(data.buffer),size,size)
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function sky() {
  const field={
    mountainNoise:{value:weatherNoise()},alpineSun:{value:new Vector3(...SUN).normalize()},
    time:{value:0},night:{value:0},storm:{value:0},flash:{value:0},buffet:{value:new Vector4(0,0,-100,0)},
  }
  const dome=new Mesh(new SphereGeometry(1,32,14),new ShaderMaterial({
    side:BackSide,uniforms:field,depthWrite:false,
    vertexShader:`
      varying vec3 bearing;
      void main(){
        bearing=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 bearing;
      uniform sampler2D mountainNoise;
      uniform float time,night,storm,flash;
      uniform vec3 alpineSun;
      void main(){
        vec3 dir=normalize(bearing);
        float h=max(.0,dir.y);
        float veil=exp(-h*4.);
        float dusk=pow(max(0.,sin(night*3.141592)),4.);
        vec3 sun=normalize(mix(alpineSun,vec3(.39,.21,-.896),dusk));
        float glare=clamp(dot(dir,sun),0.,1.);
        vec2 st=dir.xz/(h+.125)*vec2(.13,.21)+vec2(.013+time*.00094,.092-time*.0002);
        float n=texture2D(mountainNoise,st).x;
        float back=texture2D(mountainNoise,st+sun.xz*.049).x;
        float filament=texture2D(mountainNoise,st*vec2(.85,2.1)+time*.00024).x;
        float cloud=smoothstep(.39,.686,n*.74+filament*.26+storm*.47);
        vec3 horizon=mix(vec3(.884,1.08,1.22),vec3(1.34,.544,.321),dusk);
        vec3 gradient=mix(vec3(.068,.226,.474),horizon,veil);
        vec3 vapor=mix(vec3(.377,.425,.503),vec3(1.41,1.36,1.246),clamp(.65+n-back,0.,1.));
        vapor=mix(vapor,vec3(1.533,.676,.39)*(.61+glare*.72),dusk);
        vec3 day=mix(gradient,vapor,cloud);
        day+=vec3(1.,.876,.63)*(pow(glare,9.)*.23+pow(glare,154.)*1.1+smoothstep(.999858,.999958,glare)*8.);
        day=mix(day,vec3(.192,.252,.34)+n*.317,storm*.93);
        vec3 midnight=mix(vec3(.003,.011,.036),vec3(.081,.128,.21),veil);
        midnight+=vec3(.039,.038,.061)*cloud*(1.12-back);
        midnight+=vec3(.466,.581,.76)*(pow(glare,95.)*.142+smoothstep(.99988,.99995,glare))*(1.-cloud*.95);
        vec2 stars=dir.xz*1.713/(h+.4);
        float pin=texture2D(mountainNoise,stars).z;
        midnight+=vec3(.54,.65,.82)*smoothstep(.909,.997,pin)*smoothstep(.14,.46,h)*(1.-cloud);
        vec3 col=mix(day,midnight,smoothstep(.39,1.,night))+flash*vec3(.81,.914,1.)*(n+.54);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  dome.frustumCulled=false
  dome.renderOrder=4000
  dome.name='Cirrus · Western Alps'
  const root=new Group()
  root.add(dome,range(field),powder(field))
  return {field,root}
}

export type Climate=ReturnType<typeof sky>['field']
type Weather={
  mountainNoise:{value:DataTexture};alpineSun:{value:Vector3}
  time:{value:number};night:{value:number};storm:{value:number};flash:{value:number};buffet:{value:Vector4}
}

// A chain of glaciated cirques surrounds the playable slopes. The outer
// ridge has its own atmospheric falloff so the spires read through valley fog.
function range(field:Weather) {
  const pos:number[]=[],tri:number[]=[]
  const n=442,rows=32
  const peaks=[
    [-.18,.25,241],[.064,.178,333],[.17,.145,259],[.368,.108,186],
    [.76,.234,253],[1.04,.297,194],[1.427,.184,247],[2.093,.218,238],
    [2.78,.175,173],[3.27,.334,227],[3.596,.149,206],[4.13,.321,289],
    [4.75,.194,234],[5.01,.229,294],[5.423,.18,228],[5.817,.272,218],
  ]
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++) {
    const angle=i/n*TAU,t=j/rows
    const a=Math.sin(angle),b=-Math.cos(angle)
    const r=360/Math.max(Math.abs(a),Math.abs(b))
    const distance=r+t*351
    const x=a*distance,z=b*distance
    const wide=noise(x*.014,z*.015)
    const warp=angle+wide*.049+noise(x*.043,z*.047)*.016
    let mass=76
    for(const [center,width,size] of peaks) {
      const d=Math.acos(Math.max(-1,Math.min(1,Math.cos(warp-center))))
      mass=Math.max(mass,62+size*Math.exp(-((d/width)**2)*1.69))
    }
    const ridge=1-Math.abs(noise(x*.022,z*.018))
    const buttress=1-Math.abs(noise(x*.064,z*.061))
    const shape=mass*(1-.89*Math.abs(t-.539)*1.47)+ridge*31+wide*42+buttress*16
    const blend=Math.min(1,t*3.6)
    const start=height(a*r,b*r)-6.3
    pos.push(x,start*(1-blend)+shape*blend,z)
    if(i&&j) {
      const k=j*(n+1)+i,l=k-n-1
      tri.push(l-1,l,k-1,l,k,k-1)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setIndex(tri)
  geometry.computeVertexNormals()
  const mat=new ShaderMaterial({
    uniforms:field,
    vertexShader:`
      varying vec3 worldPos,hillNormal;
      void main(){worldPos=position;hillNormal=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 worldPos,hillNormal;
      uniform vec3 alpineSun;
      uniform float night,storm,flash;
      uniform sampler2D mountainNoise;
      void main(){
        vec3 face=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
        vec3 slope=normalize(mix(normalize(hillNormal),face,.358));
        vec2 p=worldPos.xz*.00185+worldPos.y*vec2(.00033,.00016);
        vec2 across=vec2(dot(worldPos.xz,vec2(.0064,.0047)),worldPos.y*.0051);
        vec3 n=texture2D(mountainNoise,p).xyz;
        vec3 talus=texture2D(mountainNoise,across+n.xy*.024).xyz;
        vec3 detail=texture2D(mountainNoise,across*4.782+talus.xy*.028).xyz;
        float crease=abs(talus.r-.487);
        float angle=slope.y*.691+.157*n.y+.328*talus.g+.213*detail.x+.194*n.x;
        float ice=smoothstep(.553,.791,angle+.23*crease);
        vec3 rock=mix(vec3(.073,.073,.099),vec3(.341,.326,.329),talus.x);
        rock*=.421+detail.r*.731+smoothstep(.0,.234,crease)*.316;
        vec3 snow=vec3(.719,.826,.918)*(.592+detail.x*.422+talus.g*.166);
        float facing=max(0.,dot(slope,alpineSun)*.91+(detail.y-.47)*.15);
        float dusk=pow(max(0.,sin(3.141592*night)),4.);
        vec3 sun=mix(vec3(1.33,1.216,1.043),vec3(2.449,.751,.263),dusk);
        vec3 color=mix(rock,snow,ice)*(vec3(.386,.486,.621)+sun*facing);
        float haze=clamp(.498-.000982*worldPos.y+length(worldPos.xz-cameraPosition.xz)*.000277+storm*.427,.16,.982);
        vec3 air=mix(vec3(.634,.819,1.01),vec3(1.04,.565,.422),dusk);
        color=mix(color,air,haze);
        color=mix(color,color*vec3(.04,.087,.148),smoothstep(.32,1.,night));
        color+=flash*vec3(.54,.69,.79);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const peaksMesh=new Mesh(geometry,mat)
  peaksMesh.name='Glacial divide'
  return peaksMesh
}

function powder(field:Weather) {
  const rand=random(8136),vertices:number[]=[],seeds:number[]=[]
  for(let i=0;i<3400;i++) {
    vertices.push(rand()*84,rand()*37,rand()*84)
    seeds.push(rand(),rand(),rand())
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geometry.setAttribute('seed',new Float32BufferAttribute(seeds,3))
  const material=new ShaderMaterial({
    uniforms:field,depthWrite:false,transparent:true,
    vertexShader:`
      attribute vec3 seed;
      uniform float time,storm,night;
      uniform vec4 buffet;
      varying float strength;
      void main() {
        vec3 drift=vec3((.64+storm*3.1+seed.x*.416)*time+sin(seed.z*49.+time*.521),-(1.14+seed.y*1.37)*time,time*.41);
        vec3 span=vec3(84.,37.,84.);
        vec3 pos=mod(position+drift-cameraPosition+span*.5,span)-span*.5;
        float d=length(pos);
        pos+=cameraPosition;
        vec2 gap=pos.xz-buffet.xy;
        pos.xz+=gap*exp(-abs(time-buffet.z)*3.27-length(gap)*.287)*buffet.w*.87;
        vec4 mv=viewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.36+seed.y)*29./max(3.,-mv.z),.9,8.);
        strength=step(seed.z,.058+storm*.942)*smoothstep(.9,4.,d)*(1.-smoothstep(27.,41.,d))*(.344+storm*.413)*(1.-night*.33);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        float opacity=(1.-smoothstep(.09,.47,length(gl_PointCoord-.5)))*strength;
        gl_FragColor=vec4(.894,.953,1.,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const draw=new Points(geometry,material)
  draw.name='Windblown snow'
  draw.frustumCulled=false
  draw.renderOrder=4
  return draw
}
