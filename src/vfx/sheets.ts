import * as T from 'three'
import { field } from './cloud'
import { SEA_LEVEL } from '../world-contract'

type Add=(name:string,geometry:T.BufferGeometry,vertexShader:string,fragmentShader:string,order:number,
  options?:T.ShaderMaterialParameters)=>T.Mesh<T.BufferGeometry,T.ShaderMaterial>

function shower(count:number,links=1) {
  const shape=new T.InstancedBufferGeometry()
  const data=new Float32Array(count*4)
  let code=97831
  for(let i=0;i<count*4;i++){
    code=(Math.imul(code,1664525)+1013904223)>>>0
    data[i]=(i&3)===3?Math.floor(i/4)/count:code/4294967296
  }
  const points:number[]=[],triangles:number[]=[]
  for(let j=0;j<=links;j++){
    const y=j/links-.5
    points.push(-.5,y,0,.5,y,0)
    if(j<links){
      const a=j*2
      triangles.push(a,a+1,a+2,a+2,a+1,a+3)
    }
  }
  shape.setIndex(triangles)
  shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
  shape.setAttribute('salt',new T.InstancedBufferAttribute(data,4))
  shape.instanceCount=count
  return shape
}

export function sheets(){
  return {
    wall:new T.SphereGeometry(1,72,36),
    rim:new T.CylinderGeometry(1,1,1,104,10,true),
    screen:new T.PlaneGeometry(1,1),
    sea:new T.PlaneGeometry(3.2,3.2,24,24),
    arcs:shower(41,24),
    dust:shower(170),
    sparks:shower(518),
  }
}

const film=/* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const overlay=/* glsl */`
  uniform float elapsed;
  uniform float glare;
  uniform float clock;
  uniform float motes;
  varying vec2 local;
  varying vec3 worldPos;
`
const flat=/* glsl */`
  varying vec2 local;
  varying vec3 worldPos;
  void main(){
    local=position.xy;
    vec4 world=modelMatrix*vec4(position.x*.56,0.,position.y*.56,1.);
    worldPos=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`
const chars=/* glsl */`${field}${overlay}
  void main(){
    float r=length(local)*2.;
    if(r>1.)discard;
    vec4 n=flow(vec3(local*3.1,seed.y)+seed);
    vec4 q=flow(vec3(local*8.9,seed.z)+seed+n.rgb*.43);
    float extent=r+.31*n.g+.14*q.g-.21;
    float filled=1.-smoothstep(.15,.83,extent);
    float light=exp(-extent*extent*8.)*(.25+2.6*energy);
    float splat=smoothstep(.15,.78,n.g+.64*q.g-.26);
    float opacity=filled*(.72+.24*splat)*smoothstep(.03,.24,wave)*(1.-smoothstep(.79,1.,life));
    vec3 coal=vec3(.024,.014,.009)*(.32+n.r*.69);
    vec3 hot=heat(energy*.59*q.r*splat);
    vec3 color=coal+hot+mix(vec3(1.,.26,.055),tint,inward)*light*energy;
    gl_FragColor=vec4(mix(color,fogTint,haze(length(cameraPosition-worldPos))),opacity);
    ${film}
  }
`
const waterVertex=/* glsl */`${overlay}
  void main(){
    local=position.xy;
    vec4 p=modelMatrix*vec4(position.x,0.,position.y,1.);
    p.y+=.022*sin(dot(p.xz,vec2(.847,.532))*.36-clock*1.58);
    p.y+=.012*sin(dot(p.xz,vec2(.56,-.825))*.69-clock*2.4);
    worldPos=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const reflection=/* glsl */`${field}${overlay}
  void main(){
    vec2 eye=(cameraPosition.xz-epicenter.xz)/radius;
    vec2 dir=normalize(eye+vec2(.0001));
    float ramp=dot(dir,local);
    float lateral=abs(dot(vec2(-dir.y,dir.x),local));
    float falloff=smoothstep(-.2,.03,ramp)*(1.-smoothstep(.1,1.57,ramp));
    float glint=exp(-square(lateral/(.092+.18*max(ramp,0.)))*1.9);
    float edge=1.-smoothstep(1.1,1.55,length(local));
    if(edge*falloff*glint<.001)discard;
    vec3 p=vec3(dot(worldPos.xz,vec2(-dir.y,dir.x)),dot(worldPos.xz,dir),clock*.63);
    vec3 small=flow(p*vec3(.048,.107,.116)).rgb;
    float breakUp=flow(vec3(p.x*.074,p.y*.46,.134*p.z)+small*.28).g;
    float stripe=smoothstep(.27,.75,breakUp*small.g+small.r*.37);
    float shimmer=energy*edge*falloff*glint*(.025+stripe*1.57);
    shimmer*=smoothstep(.5,3.2,cameraPosition.y-worldPos.y);
    shimmer*=smoothstep(2.,11.,length(cameraPosition-worldPos));
    float near=1.-smoothstep(.93,1.05,ramp/max(.01,length(eye)));
    vec3 color=mix(vec3(3.37,.78,.093),vec3(3.52,2.4,1.03),glare);
    gl_FragColor=vec4(color,shimmer*near*(1.-haze(length(cameraPosition-worldPos))));
    ${film}
  }
`
const wallVertex=/* glsl */`${field}${overlay}
  void main(){
    local=uv;
    float ripple=flow(position*1.8+seed).r;
    vec4 world=modelMatrix*vec4(position*(1.+(ripple-.5)*.021),1.);
    worldPos=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`
const membrane=/* glsl */`${field}${overlay}
  void main(){
    vec3 delta=worldPos-epicenter;
    vec3 normal=normalize(delta);
    vec3 eye=cameraPosition-worldPos;
    float facing=abs(dot(normalize(eye),normal));
    float rim=1.-smoothstep(0.,.36,facing);
    float limb=1.-smoothstep(0.,.071,facing);
    float foot=exp(-abs(normal.y)*26.);
    float edge=pow(1.-facing,3.);
    vec4 noise=flow(normal*2.5+seed+elapsed*.19);
    float veil=smoothstep(.09,.87,noise.g+.17*noise.b);
    float roll=abs(normal.y-.136+.014*noise.g);
    float cuff=exp(-roll*72.)*smoothstep(.25,.87,noise.r+.11);
    float w=(.009+.047*edge+.053*rim+.19*limb+.054*foot+cuff*.16)*waveFade;
    vec3 sky=mix(vec3(1.43,1.09,.86),vec3(.72,1.11,1.38),smoothstep(.08,.38,wave));
    vec3 tinting=mix(sky,tint,inward*.79);
    float opacity=w*(.73+.37*veil)*(1.-haze(length(eye)));
    gl_FragColor=vec4(tinting,opacity);
    ${film}
  }
`
const ringVertex=/* glsl */`${field}${overlay}
  void main(){
    float h=position.y+.5;
    vec2 radial=position.xz;
    float noise=flow(vec3(radial*1.8,elapsed*.05)+seed).r;
    float radiusNow=wave*(1.-.071*h*h+.014*(noise-.5));
    float height=(.01+.095*wave)*(.42+noise);
    vec4 p=modelMatrix*vec4(radial.x*radiusNow,height*h-.005,radial.y*radiusNow,1.);
    float wet=giant*smoothstep(48.,58.,max(abs(p.x),abs(p.z)));
    p.y+=mix(groundY*radius,${SEA_LEVEL.toFixed(1)}-epicenter.y,wet);
    local=vec2(uv.x,h);
    worldPos=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const ring=/* glsl */`${field}${overlay}
  void main(){
    float y=local.y;
    vec3 p=(worldPos-epicenter)/radius;
    vec4 eddy=flow(p*3.+seed);
    vec4 grain=flow(p*8.73+eddy.rgb*.27+vec3(0.,-elapsed*.22,0.));
    float impact=smoothstep(.15,.92,eddy.r*.74+grain.g*.51)*square(1.-y);
    float cap=exp(-55.*abs(y-.29))*grain.g;
    float foam=exp(-18.*abs(y-.111));
    float glow=foam*.57+.61*impact+.18*cap;
    vec3 tinting=mix(mix(vec3(1.55,1.72,1.75),vec3(3.14,1.45,.52),energy*.69),tint*2.7,inward);
    gl_FragColor=vec4(tinting,waveFade*glow*(1.-haze(length(cameraPosition-worldPos))));
    ${film}
  }
`
const veilVertex=/* glsl */`${overlay}
  void main(){
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    vec2 fov=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    local=position.xy*2./fov;
    worldPos=center.xyz;
    gl_Position=vec4(position.xy*2.,.5,1.);
  }
`
const sunrise=/* glsl */`${field}${overlay}
  void main(){
    vec3 dir=normalize(vec3(local,-1.));
    float face=max(0.,dot(dir,normalize(worldPos+1e-5)));
    float dist=length(worldPos)/radius;
    float power=1.-smoothstep(.02,.74,dist);
    float halo=.38*pow(face,4.)+1.94*pow(face,17.);
    float core=pow(face,127.)*1.8;
    float luminosity=.12+.68*power+halo+core;
    vec3 warm=mix(vec3(2.98,1.07,.22),vec3(4.5,4.,3.),glare);
    vec3 color=mix(warm,tint*3.1,inward);
    float opacity=glare*luminosity/(1.+dist*dist*(giant>.5?.54:3.47));
    gl_FragColor=vec4(color,opacity);
    ${film}
  }
`
const instanced=/* glsl */`${field}${overlay}
  attribute vec4 salt;
  varying vec4 layer;
`
const dustVertex=/* glsl */`${instanced}
  uniform float swell;
  varying float clearance;
  varying float wet;
  void main(){
    if(salt.w>motes*mix(.19,1.,giant)){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    float theta=salt.w*170.*2.399963+seed.x*6.283;
    vec2 dir=vec2(cos(theta),sin(theta));
    float lag=clamp(salt.x*1.79-.38,0.,1.);
    float inner=step(.49,salt.y);
    float speed=mix(wave,swell,inner);
    float distance=speed*mix(.94-.19*lag,.63-.29*lag,inner);
    float radiusNow=mix(distance,1.-distance,inward);
    float growth=.2+.8*smoothstep(.0,.39,speed);
    float width=(.055+.153*salt.z)*growth*(1.+inner*.62);
    float h=width*(.36+.32*salt.x);
    vec3 p=vec3(dir.x*radiusNow,.012*speed*(salt.z+inner*.42)+.146*h,dir.y*radiusNow);
    vec4 center=modelMatrix*vec4(p,1.);
    wet=giant*smoothstep(48.,58.,max(abs(center.x),abs(center.z)));
    float land=mix(epicenter.y+groundY*radius,${SEA_LEVEL.toFixed(1)},wet);
    center.y=land+p.y*radius;
    vec4 view=viewMatrix*center;
    vec2 extent=position.xy*vec2(width*1.83,h)*radius;
    view.xy+=extent;
    clearance=(center.y-land+extent.y*viewMatrix[1].y)/(h*radius);
    gl_Position=projectionMatrix*view;
    float front=dot(dir,normalize(cameraPosition.xz-epicenter.xz+vec2(.0001)));
    float side=smoothstep(-.72,.23,front);
    float opacity=mix(.42,.65,side)*mix(1.-smoothstep(.14,.28,life),1.,inner);
    opacity*=mix(side,1.,1.-smoothstep(.1,.55,abs(front)));
    opacity*=mix(.45,1.,smoothstep(.10,.31,length(center.xyz-cameraPosition)/radius));
    local=position.xy;
    worldPos=center.xyz;
    layer=vec4(salt.xyz,opacity);
  }
`
const dustFragment=/* glsl */`${field}${overlay}
  varying vec4 layer;
  uniform float smoke;
  varying float clearance;
  varying float wet;
  void main(){
    float r=length(local)*2.;
    if(r>1.||layer.w<.004)discard;
    vec3 q=vec3(local*vec2(.78,.52),elapsed*.073)+layer.xyz+seed;
    vec4 first=flow(q);
    vec4 fine=flow(q*3.41+first.rgb*.24+vec3(.0,-elapsed*.28,.0));
    float d=.72-r+.59*(first.g-.49)+.28*(fine.r-.5);
    float fog=smoothstep(-.24,.47,d);
    float light=saturate1(.56+local.y+.34*(first.r-first.a)+.19*(fine.r-fine.a));
    vec3 soot=mix(vec3(.063,.059,.046),vec3(.49,.417,.33),light);
    soot=mix(soot,mix(vec3(.16,.29,.379),vec3(.77,.85,.86),light),wet);
    soot*=.24+.76*sunlight;
    soot+=energy*mix(vec3(1.31,.37,.075),tint,inward)*(.09+light*.56)*(1.-.73*wet);
    fog*=smoothstep(-.01,.19,clearance);
    vec3 color=mix(soot,fogTint,haze(length(cameraPosition-worldPos)));
    gl_FragColor=vec4(color,smoke*layer.w*fog*(1.-smoothstep(.81,1.,r)));
    ${film}
  }
`
const sparkVertex=/* glsl */`${instanced}
  void main() {
    if(salt.w>motes*mix(.21,1.,giant)){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    float angle=salt.w*518.*2.39996+seed.y*6.28;
    float arc=pow(salt.x,.82);
    vec3 velocity=vec3(cos(angle),.05+arc*.94,sin(angle));
    velocity.xz*=sqrt(max(0.,1.-arc*arc));
    velocity*=.18+salt.z*.44;
    float delay=pow(salt.y,3.)*mix(.62,3.42,giant);
    float t=(elapsed-delay)/mix(.7,3.9,giant);
    float ttl=.59+.71*salt.x+.86*salt.z;
    if(t<0.||t>ttl){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    float dr=(1.-exp(-t*1.13))*.885;
    vec3 point=velocity*dr;
    point.y+=.036-.144*t*t+delay*.041;
    vec3 tangent=velocity*exp(-t*1.13)-vec3(0.,.288*t,0.);
    point=mix(point,velocity*(1.-dr)*.79,inward);
    tangent=mix(tangent,-velocity,inward);
    vec4 center=modelMatrix*vec4(point,1.);
    vec4 view=viewMatrix*center;
    vec3 motion=mat3(viewMatrix)*tangent;
    vec2 along=normalize(motion.xy+vec2(1e-7));
    vec2 across=vec2(along.y,-along.x);
    float wide=radius*mix(.0029,.00153,giant)*(.23+.94*salt.y);
    wide=max(wide,-view.z*.00093);
    float streak=wide+radius*length(motion.xy)*mix(.057,.03,giant)*(.53+.81*salt.z);
    view.xy+=across*(position.x*wide)+along*(position.y*streak);
    gl_Position=projectionMatrix*view;
    layer=vec4(salt.y,salt.z,1.-smoothstep(.31,1.,t/ttl),t);
    local=position.xy+.5;
    worldPos=center.xyz;
  }
`
const sparkFragment=/* glsl */`${field}${overlay}
  varying vec4 layer;
  void main(){
    float glow=(1.-smoothstep(.0,.5,abs(local.x-.5)))*smoothstep(.0,.91,local.y);
    vec3 color=heat(.31+.39*layer.x+.33*local.y-.24*layer.w);
    gl_FragColor=vec4(color,glow*layer.z*(1.-haze(length(cameraPosition-worldPos))));
    ${film}
  }
`

const trailVertex=/* glsl */`${instanced}
  void main(){
    if(salt.w>motes*mix(.24,1.,giant)){
      gl_Position=vec4(3.,3.,3.,1.);
      return;
    }
    float theta=salt.w*41.*2.39996+seed.y*6.283;
    vec2 dir=vec2(cos(theta),sin(theta));
    float path=position.y+.5;
    float t=(elapsed-salt.x*.29)/(giant>.5?2.45:.67);
    float h=max(0.,t-(1.-path)*.78);
    float speed=.18+.49*salt.y;
    float arc=.054+.52*salt.z;
    vec2 radial=dir*(speed*h/(1.+h*.74));
    vec3 p=vec3(radial.x,.012+h*(arc-.264*h),radial.y);
    p.xz+=.013*(flow(p*3.+seed).rg-.5);
    vec3 tangent=vec3(dir.x*speed/square(1.+h*.74),arc-.528*h,dir.y*speed/square(1.+h*.74));
    vec4 center=modelMatrix*vec4(p,1.);
    vec4 view=viewMatrix*center;
    vec2 motion=(mat3(viewMatrix)*tangent).xy;
    vec2 crossSection=normalize(vec2(motion.y,-motion.x)+.0001);
    float widen=mix(.0034,.018,1.-path)*(.36+salt.x);
    view.xy+=crossSection*position.x*radius*widen;
    gl_Position=projectionMatrix*view;
    layer=vec4(salt.yz,smoothstep(.04,.31,h)*(1.-smoothstep(.72,1.58,h)),t);
    local=vec2(position.x,path);
    worldPos=center.xyz;
  }
`
const trailFragment=/* glsl */`${field}${overlay}
  varying vec4 layer;
  void main(){
    float rim=abs(local.x)*2.;
    vec3 coord=(worldPos-epicenter)/radius;
    float n=flow(coord*8.46+seed+vec3(0.,-elapsed*.14,0.)).g;
    float smear=smoothstep(.04,.57,local.y)*(1.-smoothstep(.07,.55+n*.54,rim));
    float tail=1.-smoothstep(.92,1.,layer.w);
    float lit=exp(-92.*abs(1.-local.y))*tail;
    float age=1.-smoothstep(.59,1.84,layer.w);
    float opacity=layer.z*smear*(.15+.56*n)*age;
    vec3 color=mix(vec3(.04,.024,.016),vec3(.39,.23,.106),n)*(.21+.79*sunlight);
    color+=heat(.86*lit+.39*tail*pow(local.y,5.));
    gl_FragColor=vec4(color,opacity*(1.-haze(length(cameraPosition-worldPos))));
    ${film}
  }
`

export function accents(shape:ReturnType<typeof sheets>,add:Add) {
  const additive={blending:T.AdditiveBlending}
  const double={side:T.DoubleSide}
  const sea=add('Water glints',shape.sea,waterVertex,reflection,1,{...double,...additive})
  const mark=add('Hot ash',shape.screen,flat,chars,2,double)
  const wall=add('Pressure wave',shape.wall,wallVertex,membrane,5,double)
  const rim=add('Foam front',shape.rim,ringVertex,ring,3,double)
  const dust=add('Dust veil',shape.dust,dustVertex,dustFragment,7)
  const trail=add('Smouldering arcs',shape.arcs,trailVertex,trailFragment,6)
  const spark=add('Flying embers',shape.sparks,sparkVertex,sparkFragment,8,additive)
  const glare=add('Sunrise',shape.screen,veilVertex,sunrise,9,{...additive,depthTest:false})
  for(const node of [glare,dust,spark,trail,rim,mark])node.frustumCulled=false
  return {sea,mark,wall,rim,dust,spark,trail,glare}
}
