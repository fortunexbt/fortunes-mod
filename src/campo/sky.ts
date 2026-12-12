import {
  BackSide, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, ShaderMaterial,
  SphereGeometry, Vector3, Vector4,
} from 'three'
import { noise, TAU } from '../scenery/noise'
import { SEA_LEVEL, SUN } from '../world-contract'
import { grainMap } from './land'
import { basinX, half, height } from './plan'

function air() {
  return {
    clouds:{value:grainMap()},sun:{value:new Vector3(...SUN).normalize()},
    time:{value:0},night:{value:0},rain:{value:0},flash:{value:0},
    wake:{value:new Vector4(0,0,-200,0)},
  }
}

export type Climate=ReturnType<typeof air>
const common=`
  uniform sampler2D clouds;
  uniform vec3 sun;
  uniform float time,night,rain,flash;
  uniform vec4 wake;
  float dusk(){return pow(max(0.,sin(night*3.141592)),4.);}
  vec3 horizon(){
    vec3 clear=mix(vec3(.763,.917,.959),vec3(1.43,.563,.238),dusk());
    vec3 air=mix(clear,vec3(.318,.394,.471),rain*.887);
    return mix(air,vec3(.04,.062,.105),smoothstep(.418,1.,night));
  }
`
const encode=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

function valley(uniforms:Climate) {
  const pos:number[]=[],tri:number[]=[]
  const spokes=312,rings=29
  for(let j=0;j<=rings;j++)for(let i=0;i<=spokes;i++) {
    const theta=i*TAU/spokes,a=Math.sin(theta),b=-Math.cos(theta)
    const r=half/Math.max(Math.abs(a),Math.abs(b)),t=j/rings
    const radius=r+t*553,x=a*radius,z=b*radius
    const hills=noise(x*.0062,z*.0068)*34+noise(x*.0148,z*.0149)*9.1+noise(x*.045,z*.049)*3.2
    const ridge=44+Math.sin(theta*5+t*9.39)*16.84+hills
    const far=172+Math.sin(theta*6-t*2.176)*36+noise(x*.009,z*.016)*50+hills*.71
    const y=ridge+(far-ridge)*Math.max(0,Math.sin((t-.49)*Math.PI*2))**.81
    const edge=height(a*r,b*r)-9
    const fade=Math.min(1,t*9)
    pos.push(x,y*fade+edge*(1-fade),z)
    if(i&&j) {
      const k=j*(spokes+1)+i,l=k-spokes-1
      tri.push(l-1,l,k-1,l,k,k-1)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  const mat=new ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 at,slope;
      void main(){at=position;slope=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`${common}
      varying vec3 at,slope;
      void main(){
        vec2 st=at.xz;
        vec3 detail=texture2D(clouds,st*.004).rgb-.5;
        vec3 fine=texture2D(clouds,st*.0252).rgb-.5;
        float fields=texture2D(clouds,floor(mat2(.62,.776,-.776,.62)*st/76.+detail.g*.154)*.19231).g;
        float grove=smoothstep(.22,.547,fields+.146*detail.g+fine.b*.09);
        vec3 grass=mix(vec3(.337,.264,.086),vec3(.159,.212,.064),grove);
        float wood=1.-smoothstep(.586,.938,slope.y+detail.g*.131+fine.b*.041);
        vec3 soil=mix(grass,vec3(.061,.108,.04),wood);
        float face=max(0.,dot(normalize(slope),sun)+fine.b*.12);
        vec3 gain=mix(vec3(1.51,1.362,1.103),vec3(2.07,.88,.4),dusk());
        vec3 color=soil*(.62+face*gain)*(1.+detail.b*.242+fine.g*.423+detail.g*.42);
        color*=1.-smoothstep(.122,1.,night)*.914;
        float d=distance(at,cameraPosition);
        float v=clamp(.12+smoothstep(122.,1046.,d)*.672+rain*.378,.14,.983);
        vec3 fog=horizon()*mix(vec3(.79,.88,1.),vec3(.39,.58,.735),smoothstep(36.,157.,at.y));
        gl_FragColor=vec4(mix(color,fog,v)+flash*vec3(.46,.529,.73),1.);
        ${encode}
      }
    `,
  })
  const mesh=new Mesh(geo,mat)
  mesh.name='Valle del Tevere'
  return mesh
}

function water(uniforms:Climate) {
  const geo=new PlaneGeometry(61.7,86.5,31,45)
  geo.rotateX(-Math.PI/2)
  geo.translate(basinX,SEA_LEVEL,-103)
  const mat=new ShaderMaterial({
    uniforms,side:DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`${common}
      varying vec3 at;
      void main(){
        at=position;
        at.y+=.057*sin(at.x*.65+time*1.6)+.041*sin(at.z*1.12-time*1.87);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
      }
    `,
    fragmentShader:`${common}
      varying vec3 at;
      void main(){
        vec3 viewDir=normalize(cameraPosition-at);
        vec2 st=at.xz;
        float age=abs(time-wake.z);
        vec2 delta=st-wake.xy;
        float dist=length(delta);
        float wave=sin(dist*3.3-age*8.)*exp(-abs(age*3.-dist)*.617-age*.68)*min(3.,wake.w);
        vec3 a=texture2D(clouds,st*vec2(.045,.15)+time*vec2(.019,.011)).rgb-.5;
        vec3 b=texture2D(clouds,st*vec2(.118,.04)-time*.0141).rgb-.5;
        vec2 v=(a.bg+b.gb)*(.162+rain*.112)+delta/max(1.,dist)*wave*.36;
        vec3 n=normalize(vec3(v.x,1.,v.y));
        float fr=pow(1.-clamp(abs(dot(n,viewDir)),0.,1.),4.);
        vec3 ref=reflect(-viewDir,n);
        float spec=pow(clamp(dot(sun,ref),.0,1.),330.);
        vec2 d=abs(st-vec2(141.,-103.))-vec2(21.,34.);
        float shore=length(max(d,0.))+min(0.,max(d.x,d.y))-4.;
        float edge=smoothstep(-4.,.76,shore+a.b*.4);
        vec3 water=mix(vec3(.034,.178,.168),vec3(.234,.433,.398),edge);
        water+=vec3(.038,.093,.104)*(a.b+b.g)*.62;
        water*=1.-night*.8;
        float froth=smoothstep(-.86,.18,shore+a.g*.85+b.b*.38)+abs(wave)*.193;
        vec3 color=mix(water,horizon()*.786,.061+fr*.821)+spec*(1.-rain)*(1.-night)*2.1;
        color+=vec3(.38,.41,.359)*froth*(1.-night*.76);
        gl_FragColor=vec4(color+flash*.36,.716+fr*.243);
        ${encode}
      }
    `,
  })
  const mesh=new Mesh(geo,mat)
  mesh.renderOrder=2
  mesh.name='Vasca prove di galleggiamento'
  return mesh
}

export function countrySky() {
  const field=air()
  const sky=new Mesh(new SphereGeometry(1,36,18),new ShaderMaterial({
    side:BackSide,uniforms:field,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;}`,
    fragmentShader:`${common}
      varying vec3 ray;
      void main(){
        vec3 r=normalize(ray);
        float h=max(.0,r.y),tw=dusk();
        vec3 light=normalize(mix(sun,vec3(.28,.136,-.951),tw));
        float shine=clamp(dot(r,light),.0,1.);
        float gauze=exp(-h*4.);
        vec2 uv=r.xz/(h+.216)*vec2(.19,.254)+vec2(.19+time*.00103,.081-time*.00033);
        vec3 n=texture2D(clouds,uv).rgb;
        float curl=texture2D(clouds,uv*2.417+n.g*.073).g;
        float feather=texture2D(clouds,uv*5.41+curl*.038-time*.00033).g;
        float cloud=n.g*.735+curl*.19+feather*.075+rain*.324;
        float mask=smoothstep(.517,.608,cloud)*smoothstep(.038,.148,h);
        vec2 off=light.xz*.052;
        float lightSide=texture2D(clouds,uv+off).g;
        float shade=clamp(.63+(n.g-lightSide)*1.72-(cloud-.53)*2.1+(feather-.5)*.81+n.b*.154,.041,1.);
        vec3 silver=mix(vec3(.507,.574,.672),vec3(1.64,1.504,1.333),shade);
        silver*=mix(vec3(1.),vec3(1.387,.637,.362),tw);
        silver=mix(silver,vec3(.227,.285,.363)*(.681+shade),rain*.958);
        vec3 blue=mix(vec3(.027,.184,.52),vec3(.152,.452,.736),pow(1.-h,2.38));
        blue=mix(blue,vec3(.094,.137,.312),tw*.893);
        vec3 day=mix(blue,horizon(),gauze*.94);
        day+=vec3(.88,.726,.39)*(pow(shine,8.)*.35+pow(shine,156.)*1.55+smoothstep(.999852,.999934,shine)*14.);
        day=mix(day,silver,mask);
        vec3 dark=mix(vec3(.003,.008,.021),vec3(.037,.062,.132),gauze);
        float salt=texture2D(clouds,r.xz/(h+.21)*1.89).r;
        dark+=smoothstep(.943,.99,salt)*smoothstep(.11,.35,h)*vec3(.612,.69,.759);
        dark+=vec3(.57,.674,.86)*(pow(shine,144.)*.157+smoothstep(.99986,.999929,shine));
        dark=mix(dark,vec3(.032,.054,.096)*(.673+shade),mask*.86);
        vec3 color=mix(day,dark,smoothstep(.46,1.,night));
        color=mix(horizon(),color,smoothstep(-.009,.042,r.y));
        gl_FragColor=vec4(color+flash*(.5+cloud)*vec3(.67,.79,.92),1.);
        ${encode}
      }
    `,
  }))
  sky.frustumCulled=false
  sky.renderOrder=4000
  sky.name='Ponente'
  const root=new Group()
  root.name='Umbrian hills'
  root.add(sky,valley(field),water(field))
  return {root,field}
}
