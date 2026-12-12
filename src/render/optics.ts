import * as T from 'three'
import { Marks } from './marks'
import type { Bay } from '../sim/bay'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { clamp, mix } from '../sim/kit'
import { SEA_LEVEL, SUN } from '../world-contract'

export type Tier='performance'|'balanced'|'cinematic'
export const TIERS:Tier[]=['performance','balanced','cinematic']
const tier = {
  performance:{pixel:1,cap:1390000,samples:0,shadow:1536,ao:0},
  balanced:{pixel:1.28,cap:2360000,samples:0,shadow:3072,ao:10},
  cinematic:{pixel:2,cap:4530000,samples:4,shadow:4096,ao:16}
} as const
const sun=new T.Vector3(...SUN).normalize()
const fullScreen=/*glsl*/`
  varying vec2 tex;
  void main(){ tex=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const occlusion=/*glsl*/`
  uniform sampler2D depth;
  uniform vec2 pixel;
  uniform vec2 lens;
  uniform float clipNear;
  uniform float clipFar;
  uniform int samples;
  varying vec2 tex;
  float metres(vec2 t){
    float z=texture2D(depth,t).x;
    return clipNear*clipFar/max(.00001,clipFar-z*(clipFar-clipNear));
  }
  vec3 positionAt(vec2 t){
    vec2 nearest=(floor(t/pixel)+.5)*pixel;
    return vec3((nearest*2.-1.)*lens,-1.)*metres(nearest);
  }
  vec3 shorter(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
  void main(){
    // Ambient occlusion is half resolution. Sample the center of a depth
    // texel so the neighbors never alias the same point during reconstruction.
    vec2 center=(2.*floor(gl_FragCoord.xy)+.5)*pixel;
    vec3 P=positionAt(center);
    float d=-P.z;
    if(d>126.||samples<1){
      gl_FragColor=vec4(1.,d,0.,1.);return;
    }
    vec2 x=vec2(pixel.x,0.), y=vec2(0.,pixel.y);
    vec3 N=normalize(cross(shorter(positionAt(center+x)-P,P-positionAt(center-x)),
                           shorter(positionAt(center+y)-P,P-positionAt(center-y))));
    float spread=clamp(1.02/(2.*d*lens.y),pixel.y*3.,.112);
    float radius=spread*2.*d*lens.y;
    float offset=6.283185*fract(52.982*.01*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))*100.);
    float blur=0.;
    vec2 dir=vec2(cos(offset),sin(offset));
    for(int i=0;i<16;++i){
      if(i>=samples)break;
      float u=(float(i)+.5)/float(samples);
      vec2 t=center+dir*spread*vec2(pixel.x/pixel.y,1.)*(.055+.945*u*u);
      vec3 diff=positionAt(t)-P;
      float r2=dot(diff,diff);
      float falloff=max(0.,1.-r2/(radius*radius*1.65));
      float ao=max(0.,dot(N,diff)-.007-max(0.,d-8.)*.00054)*inversesqrt(r2+.00008);
      blur+=ao*falloff*falloff;
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    float shade=max(.36,1.-blur*3.65/float(samples));
    gl_FragColor=vec4(shade,d,0.,1.);
  }
`
const downsample=/*glsl*/`
  uniform sampler2D inputTex;
  uniform vec2 offset;
  uniform float threshold;
  varying vec2 tex;
  void main(){
    vec2 d=offset;
    vec3 color=texture2D(inputTex,tex).rgb*4.;
    color+=texture2D(inputTex,tex+d).rgb;
    color+=texture2D(inputTex,tex-d).rgb;
    color+=texture2D(inputTex,tex+vec2(-d.x,d.y)).rgb;
    color+=texture2D(inputTex,tex+vec2(d.x,-d.y)).rgb;
    color*=.125;
    float high=max(color.r,max(color.g,color.b));
    vec3 bright=color*max(0.,high-threshold)/max(high,.001);
    gl_FragColor=vec4(min(bright,vec3(6.)),1.);
  }
`
const composite=/*glsl*/`
  uniform sampler2D source;
  uniform sampler2D scars;
  uniform float marked;
  uniform sampler2D depth;
  uniform sampler2D glow;
  uniform sampler2D haze;
  uniform sampler2D ao;
  uniform vec2 sunScreen;
  uniform float sunPower;
  uniform vec2 pixel;
  uniform float clipNear;
  uniform float clipFar;
  uniform float wet;
  uniform float rain;
  uniform float night;
  uniform float speed;
  uniform float rewind;
  uniform float time;
  uniform float freeze;
  uniform float aoStrength;
  uniform float grain;
  uniform float sharpen;
  uniform float focus;
  uniform float aperture;
  varying vec2 tex;
  float metres(vec2 t){
    float z=texture2D(depth,t).x;
    return clipNear*clipFar/max(.00001,clipFar-z*(clipFar-clipNear));
  }
  float noise(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float luma(vec3 x){return dot(x,vec3(.23,.64,.13));}
  vec3 aa(vec2 t){
    vec3 M=texture2D(source,t).rgb;
    vec3 N=texture2D(source,t+vec2(0.,pixel.y)).rgb;
    vec3 S=texture2D(source,t-vec2(0.,pixel.y)).rgb;
    vec3 E=texture2D(source,t+vec2(pixel.x,0.)).rgb;
    vec3 W=texture2D(source,t-vec2(pixel.x,0.)).rgb;
    float m=luma(M),n=luma(N),s=luma(S),e=luma(E),w=luma(W);
    float high=max(m,max(max(n,s),max(e,w)));
    float low=min(m,min(min(n,s),min(e,w)));
    if(high-low<max(.037,high*.14))return max(vec3(0.),M+(M-.25*(N+S+W+E))*sharpen);
    vec2 d=vec2(s-n,e-w);
    d=clamp(d/max(min(abs(d.x),abs(d.y))+.135*(n+s+e+w)+.026,.03),-2.25,2.25)*pixel;
    vec3 smoothPair=(texture2D(source,t+d*.42).rgb+texture2D(source,t-d*.42).rgb)*.5;
    float nearEdge=abs((n+s+e+w)*.25-m)/(high-low);
    return mix(M,smoothPair,smoothstep(.04,.44,nearEdge)*.58);
  }
  float occlusionAt(vec2 t,float d){
    if(aoStrength<.01 || d>126.)return 1.;
    vec2 value=vec2(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 delta=vec2(float(i),float(j))*pixel*1.91;
      vec2 data=texture2D(ao,t+delta).xy;
      float k=1./(1.+abs(data.y-d)*13./(1.+d*.045));
      value+=vec2(data.x,1.)*k;
    }
    return mix(1.,value.x/max(value.y,.015),aoStrength*(1.-smoothstep(68.,126.,d)));
  }
  void main(){
    vec2 shift=tex-.5;
    vec2 t=tex;
    float rad=length(shift);
    if(wet>.01){
      t+=wet*.0017*vec2(sin(t.y*31.+time*2.7),cos(t.x*35.+time*1.82));
    }
    float rush=speed*.5+rewind;
    if(rewind>.0)t.x+=sin(floor(t.y*120.)+time*19.)*.0015*rewind;
    float d=metres(t);
    vec3 color=aa(t);
    if(aperture>0.){
      float coc=clamp(abs(d-focus)/max(d,.2)*aperture,0.,19.);
      vec3 blur=color;
      float count=1.;
      vec2 k=vec2(.89,.46);
      for(int i=0;i<20;i++){
        vec2 st=t+k*sqrt((float(i)+.5)/20.)*pixel*coc;
        float z=metres(st);
        float w=smoothstep(-.4,.4,z-min(d,focus));
        blur+=texture2D(source,st).rgb*w;
        count+=w;
        k=mat2(-.73737,.67549,-.67549,-.73737)*k;
      }
      color=blur/count;
    }
    if(rush>.01){
      vec2 dir=shift*max(0.,rad-.18)*.048*rush;
      vec3 streaks=vec3(0.);
      for(int i=1;i<=5;i++)streaks+=texture2D(source,t-dir*float(i)).rgb;
      color=mix(color,streaks*.2,min(.66,rush*.81));
    }
    if(marked>.5){
      vec4 scar=texture2D(scars,t);
      color=color*(1.-scar.a)+scar.rgb*(.18+min(1.05,luma(color)*1.6));
    }
    color*=occlusionAt(t,d);
    vec3 sparkle=texture2D(glow,t).rgb;
    vec3 bloom=texture2D(haze,t).rgb;
    color+=sparkle*.072+bloom*(.132+night*.22);
    if(sunPower>.001){
      vec2 ray=sunScreen-t;
      float energy=0.;
      for(int k=0;k<8;k++){
        vec2 sampleUV=t+ray*(float(k)+noise(gl_FragCoord.xy))*.108;
        float sky=step(.99991,texture2D(depth,sampleUV).r);
        energy+=sky*.125;
      }
      vec2 aspect=vec2(pixel.y/pixel.x,1.);
      float sunlight=energy*exp(-length(ray*aspect)*3.)*sunPower;
      color+=sunlight*vec3(.35,.225,.124);
      if(texture2D(depth,sunScreen).x>.99988) {
        float ring=length((shift+(sunScreen-.5)*.49)*aspect);
        vec3 lens=vec3(.19,.272,.24)*(1.-smoothstep(.0,.062,ring));
        lens+=vec3(.31,.185,.092)*exp(-abs(ring-.105)*310.);
        float iris=length((shift+(sunScreen-.5)*1.02)*aspect);
        lens+=vec3(.082,.122,.161)*(1.-smoothstep(.13,.135,iris));
        color+=lens*sunPower*.58;
      }
    }
    if(wet>0.) {
      vec3 water=mix(vec3(.006,.176,.26),vec3(.018,.46,.56),t.y)*mix(1.,.21,night);
      color=mix(color,mix(color*vec3(.49,.85,.98),water,1.-exp(-d*.061)),wet);
      color+=vec3(.02,.095,.105)*max(0.,sin(t.x*24.+time*.8+sin(t.x*43.2+time)))*pow(t.y,2.)*wet;
    }
    float grey=luma(color);
    color=mix(color,vec3(grey),rain*.18);
    color*=mix(vec3(1.),vec3(.77,.85,.98),rain);
    color=mix(color,color*vec3(.76,.94,1.12),freeze*.35+rewind*.92);
    color+=vec3(0.,.042,.065)*rewind*(.36+.5*sin(t.y/pixel.y*1.58));
    color*=1.-pow(rad,2.32)*(.35+wet*.59+rewind*.51);
    // Warm faces to the sun, cool ambient shadows.
    color=max(color,vec3(0.));
    color*=mix(vec3(.91,.995,1.054),vec3(1.045,1.005,.965),smoothstep(.032,.93,grey));
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    float Y=luma(gl_FragColor.rgb);
    gl_FragColor.rgb=mix(vec3(Y),gl_FragColor.rgb,1.069);
    gl_FragColor.rgb=clamp((gl_FragColor.rgb-.27)*1.028+.275,0.,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(noise(gl_FragCoord.xy+fract(time)*734.)-.5)*grain;
  }
`

const mat=(fragmentShader:string,uniforms:Record<string,T.IUniform>,toneMapped=false)=>new T.ShaderMaterial({
  uniforms,vertexShader:fullScreen,fragmentShader,depthTest:false,depthWrite:false,toneMapped
})
const target=(withDepth=false)=>new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,depthBuffer:withDepth,stencilBuffer:false,
  ...(withDepth?{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)}:{}),
})

export class Optics {
  readonly renderer:T.WebGLRenderer
  readonly scene=new T.Scene()
  readonly camera=new T.PerspectiveCamera(69,1,.065,1500)
  readonly sun=new T.DirectionalLight(0xffefd6,3.35)
  readonly sky=new T.HemisphereLight(0xe7f5ff,0x9b9083,1.65)
  readonly fog=new T.FogExp2(0xb5d9ec,.0025)
  readonly front=new T.Scene()
  readonly nearCam=new T.PerspectiveCamera(64,1,.015,8)
  readonly lamps=[new T.PointLight(0xffffff,0,9),new T.PointLight(0xffffff,0,6)]
  readonly torch=new T.SpotLight(0xffedc4,0,75,.39,.61,1.68)
  readonly source=target(true)
  readonly marks=new Marks()
  bay?:Bay
  readonly ambient=target()
  readonly glows=[target(),target(),target(),target()]
  readonly quad = new FullScreenQuad()
  private pixel={value:new T.Vector2()}
  private near={value:this.camera.near}
  private far={value:this.camera.far}
  private bloom=mat(downsample,{inputTex:{value:this.source.texture},offset:{value:new T.Vector2()},threshold:{value:1}})
  private shade=mat(occlusion,{
    depth:{value:this.source.depthTexture},pixel:this.pixel,lens:{value:new T.Vector2()},
    clipNear:this.near,clipFar:this.far,samples:{value:10}
  })
  private film=mat(composite,{
    source:{value:this.source.texture},scars:{value:this.marks.rt.texture},marked:{value:0},depth:{value:this.source.depthTexture},pixel:this.pixel,
    clipNear:this.near,clipFar:this.far,glow:{value:this.glows[1].texture},haze:{value:this.glows[3].texture},ao:{value:this.ambient.texture},
    wet:{value:0},rain:{value:0},night:{value:0},rewind:{value:0},speed:{value:0},time:{value:0},freeze:{value:0},
    sunScreen:{value:new T.Vector2()},sunPower:{value:0},aoStrength:{value:1},grain:{value:.009},sharpen:{value:.18},
    focus:{value:4},aperture:{value:0}
  },true)
  private nearLight=new T.DirectionalLight(0xffefd6,3.35)
  private nearSky=new T.HemisphereLight(0xe7f5ff,0x9b9083,1.65)
  private env?:T.WebGLRenderTarget
  private readonly origin=new T.Vector3()
  private readonly temp=new T.Vector3()
  private shadowFocus=new T.Vector3()
  private readonly sunDay=new T.Color(0xffe6c6)
  private readonly moonColor=new T.Color(0x9bbdff)
  private readonly ambientColor=new T.Color(0xe1f4ff)
  private readonly nightColor=new T.Color(0x698dd1)
  private readonly fogColor=new T.Color(0xb7d4e4)
  private readonly stormColor=new T.Color(0x889aae)
  private readonly nightFog=new T.Color(0x182b48)
  private readonly sunSet=new T.Color(0xff8653)
  quality:Tier='balanced'
  scale=1
  width=1
  height=1
  night=0
  rain=0
  rewind=0
  rush=0
  slow=0
  strobe=0
  focus=6
  aperture=0
  flashlight=false
  vehicleLight?:'work'|'road'|'reverse'
  private readonly headlamp=new T.Vector3()
  private readonly beamEnd=new T.Vector3()
  workLights(position:T.Vector3,rotation:T.Quaternion,lifting:boolean,reverse:boolean){
    this.vehicleLight=reverse?'reverse':lifting?'work':'road'
    if(reverse){
      this.headlamp.set(0,-.12,lifting?1.38:2.26)
      this.beamEnd.set(0,-.79,7.2)
    }else if(lifting){
      this.headlamp.set(0,1.33,-1.34)
      this.beamEnd.set(0,-.75,-6.8)
    }else{
      this.headlamp.set(0,-.048,-2.253)
      this.beamEnd.set(0,-.72,-10.9)
    }
    this.headlamp.applyQuaternion(rotation).add(position)
    this.beamEnd.applyQuaternion(rotation).add(position)
  }
  constructor(readonly canvas:HTMLCanvasElement) {
    const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false,alpha:false})
    this.renderer=renderer
    renderer.autoClear=false
    renderer.info.autoReset=false
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=.93
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    this.scene.fog=this.fog
    this.scene.background=new T.Color(0x8bc1df)
    this.scene.add(this.sky,this.sun,this.sun.target,this.torch,this.torch.target,...this.lamps)
    this.front.add(this.nearLight,this.nearSky)
    this.sun.castShadow=true
    const light=this.sun.shadow
    light.camera.near=.7
    light.camera.far=290
    light.camera.top=light.camera.right=57
    light.camera.bottom=light.camera.left=-57
    light.camera.updateProjectionMatrix()
    light.bias=-.000099
    light.normalBias=.021
    light.radius=2
    this.size()
  }
  environment(){
    const gen=new T.PMREMGenerator(this.renderer)
    const scene=new T.Scene()
    const sky=new T.Mesh(new T.SphereGeometry(160,28,16),new T.ShaderMaterial({
      vertexShader:`varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 dir;
        void main(){
          vec3 n=normalize(dir);
          vec3 sky=mix(vec3(1.38,1.61,1.8),vec3(.23,.54,1.18),pow(max(0.,n.y),.46));
          sky+=vec3(12.,10.,7.)*pow(max(0.,dot(n,normalize(vec3(.55,.72,-.43)))),340.);
          vec3 ground=mix(vec3(.28,.28,.266),vec3(.57,.61,.58),1.+min(0.,n.y));
          gl_FragColor=vec4(mix(ground,sky,smoothstep(-.12,.1,n.y)),1.);
        }`,side:T.BackSide
    }))
    scene.add(sky)
    const box=new T.BoxGeometry(1,1,1)
    const colors=[0x3e4c57,0xfffcf3,0x314758,0x798684]
    const mats=colors.map(color=>new T.MeshBasicMaterial({color}))
    for(let i=0;i<36;i++){
      const n=new T.Mesh(box,mats[i%4])
      const angle=Math.PI*2*i/36
      n.position.set(Math.sin(angle)*35,-4+Math.cos(i*13.8)*4,Math.cos(angle)*35)
      n.rotation.y=angle
      n.scale.set(2+(i*3.17)%8,4+(i*5.2)%18,4)
      scene.add(n)
    }
    this.env=gen.fromScene(scene,.018,.1,320,{size:128})
    this.front.environment=this.scene.environment=this.env.texture
    sky.geometry.dispose()
    sky.material.dispose()
    box.dispose()
    for(const m of mats)m.dispose()
    gen.dispose()
  }
  private paired=false
  stacked=false
  split(on:boolean){
    if(this.paired===on)return
    this.paired=on
    this.size()
  }
  size(width=window.innerWidth,height=window.innerHeight,native=false) {
    const t=tier[this.quality]
    const pixelRatio=native?1:Math.min(t.pixel,window.devicePixelRatio||1,Math.sqrt(t.cap/(width*height)))*this.scale
    this.stacked=this.paired&&width/height<1.17
    const columns=this.paired&&!this.stacked?2:1,rows=this.stacked?2:1
    const w=Math.max(2,Math.floor(width*pixelRatio/(columns*2))*2)
    const h=Math.max(2,Math.floor(height*pixelRatio/(rows*2))*2)
    if(this.sun.shadow.mapSize.x!==t.shadow){
      this.sun.shadow.mapSize.setScalar(t.shadow)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map=null
    }
    if(this.source.samples!==t.samples){this.source.samples=t.samples;this.source.dispose()}
    this.shade.uniforms.samples.value=t.ao
    this.film.uniforms.aoStrength.value=t.ao?1:0
    this.width=w
    this.height=h
    this.renderer.setSize(w*columns,h*rows,false)
    this.camera.aspect=this.nearCam.aspect=w/h
    this.camera.updateProjectionMatrix()
    this.nearCam.updateProjectionMatrix()
    this.pixel.value.set(1/w,1/h)
    this.source.setSize(w,h)
    this.ambient.setSize(w/2,h/2)
    this.ambient.texture.minFilter=this.ambient.texture.magFilter=T.NearestFilter
    this.glows.forEach((g,i)=>{g.setSize(Math.ceil(w/(4*(i+1))),Math.ceil(h/(4*(i+1))))})
  }
  private drawPass(m:T.ShaderMaterial,out:T.WebGLRenderTarget|null){
    this.renderer.setRenderTarget(out)
    this.quad.material=m
    this.quad.render(this.renderer)
  }
  light(){
    const {camera,night,rain,strobe}=this
    const mid=Math.sin(night*Math.PI)**4
    this.sun.color.copy(this.sunDay).lerp(this.moonColor,night).lerp(this.sunSet,mid*.83)
    this.sun.intensity=(mix(3.55,.73,night)*(1-rain*.773)+strobe*3)
    this.sky.color.copy(this.ambientColor).lerp(this.nightColor,night)
    this.sky.intensity=mix(1.46,.63,night)*(1-rain*.14)+strobe
    this.scene.environmentIntensity=mix(.43,.17,night)
    this.renderer.toneMappingExposure=mix(.87,1.12,night)
    this.fog.color.copy(this.fogColor).lerp(this.stormColor,rain).lerp(this.nightFog,night)
    this.fog.density=.00247+rain*.0047
    if(camera.position.y<SEA_LEVEL){
      this.fog.color.setHex(0x007492)
      this.fog.density=.039
    }
    const ahead=camera.getWorldDirection(this.temp)
    ahead.y*=.4
    const target=this.origin.copy(camera.position).addScaledVector(ahead,19)
    if(this.shadowFocus.distanceTo(target)>2.12){
      this.shadowFocus.copy(target)
      // Quantize the focus in light space to keep shadows stable under slow camera pans.
      const size=114/this.sun.shadow.mapSize.x
      const basis=new T.Quaternion().setFromUnitVectors(sun,new T.Vector3(0,0,1))
      this.shadowFocus.applyQuaternion(basis).divideScalar(size).round().multiplyScalar(size).applyQuaternion(basis.invert())
    }
    this.sun.target.position.copy(this.shadowFocus)
    this.sun.position.copy(this.sun.target.position).addScaledVector(sun,140)
    // Reuse the fixed light slot to avoid a shader recompile each time a driver gets in.
    const mode=this.flashlight?undefined:this.vehicleLight
    if(mode){
      this.torch.position.copy(this.headlamp)
      this.torch.target.position.copy(this.beamEnd)
      this.torch.intensity=mode==='reverse'?mix(2,31,night):mode==='work'?mix(4,36,night):mix(13,290,night)
      this.torch.angle=mode==='road'?.47:.677
    }else{
      this.torch.position.copy(camera.position)
      this.torch.target.position.copy(camera.position).add(camera.getWorldDirection(this.temp))
      this.torch.intensity=this.flashlight?270:0
      this.torch.angle=.39
    }
    this.nearLight.color.copy(this.sun.color)
    this.nearLight.intensity=this.sun.intensity*.73
    this.nearLight.position.copy(sun).applyQuaternion(camera.quaternion.clone().invert())
    this.nearSky.color.copy(this.sky.color)
    this.nearSky.intensity=this.sky.intensity*1.29
    this.front.environmentIntensity=this.scene.environmentIntensity*1.32
    this.nearCam.position.setScalar(0)
    this.nearCam.quaternion.identity()
  }
  render(time:number,showFront=false,second=false) {
    const {camera,renderer,source,film,shade}=this
    renderer.info.reset()
    this.light()
    renderer.setRenderTarget(source)
    renderer.clear()
    renderer.render(this.scene,camera)
    this.film.uniforms.marked.value=this.bay&&this.source.depthTexture&&this.marks.draw(renderer,camera,this.source.depthTexture,this.width,this.height,this.bay)?1:0
    const fov=Math.tan(camera.fov*Math.PI/360)
    shade.uniforms.lens.value.set(camera.aspect*fov,fov)
    if(shade.uniforms.samples.value)this.drawPass(shade,this.ambient)
    for(let i=0;i<this.glows.length;i++){
      const input=i===0?source:this.glows[i-1]
      this.bloom.uniforms.inputTex.value=input.texture
      this.bloom.uniforms.offset.value.set(1.36/input.width,1.36/input.height)
      this.bloom.uniforms.threshold.value=i===0?.97:0
      this.drawPass(this.bloom,this.glows[i])
    }
    const sunVis=clamp(sun.dot(camera.getWorldDirection(this.temp)),0,1)
    const uv=this.temp.copy(camera.position).addScaledVector(sun,200).project(camera)
    film.uniforms.sunScreen.value.set(uv.x*.5+.5,uv.y*.5+.5)
    film.uniforms.sunPower.value=sunVis**4*(1-this.night*.83)*(1-this.rain)*clamp((1.17-Math.max(Math.abs(uv.x),Math.abs(uv.y)))*5,0,1)
    film.uniforms.time.value=time
    film.uniforms.wet.value=clamp((SEA_LEVEL+.045-camera.position.y)*12,0,1)
    film.uniforms.speed.value=this.rush
    film.uniforms.freeze.value=this.slow
    film.uniforms.rewind.value=this.rewind
    film.uniforms.rain.value=this.rain
    film.uniforms.night.value=this.night
    film.uniforms.focus.value=this.focus
    film.uniforms.aperture.value=this.aperture
    // The full-resolution post stack is reused. Only the final composite
    // and the near pass write to a player's half of the back buffer.
    if(this.paired)renderer.setViewport(this.stacked||!second?0:this.width,this.stacked&&!second?this.height:0,this.width,this.height)
    this.drawPass(film,null)
    if(showFront){
      renderer.clearDepth()
      renderer.render(this.front,this.nearCam)
    }
  }
}
