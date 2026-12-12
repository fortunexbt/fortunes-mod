export const field=/* glsl */`
  uniform highp sampler3D field;
  uniform vec3 epicenter;
  uniform vec3 seed;
  uniform vec3 tint;
  uniform vec3 fogTint;
  uniform float fogDensity;
  uniform float radius;
  uniform float seconds;
  uniform float life;
  uniform float giant;
  uniform float inward;
  uniform float energy;
  uniform float sunlight;
  uniform float wave;
  uniform float waveFade;
  uniform float groundY;
  uniform vec4 crown;
  uniform vec3 breeze;

  float saturate1(float x){return clamp(x,0.,1.);}
  float square(float x){return x*x;}
  vec4 flow(vec3 p){return textureLod(field,p,0.);}
  vec3 heat(float v){
    float t=saturate1(v);
    vec3 ember=vec3(.52,.017,.001);
    vec3 gold=vec3(4.17,.54,.026);
    vec3 color=mix(ember,gold,smoothstep(.04,.64,t));
    color+=vec3(8.7,6.1,1.74)*smoothstep(.64,1.,t);
    vec3 electric=mix(tint,vec3(.74,1.,1.),t*t)*(.72+11.*t);
    color*=mix(vec3(1.),.6+1.12*tint,.17*(1.-giant));
    return mix(color,electric,inward)*smoothstep(.0,.23,t);
  }
  float haze(float d){float x=d*fogDensity;return 1.-exp(-x*x);}
`

export const volumeVertex=/* glsl */`
  varying vec3 vWorld;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    vWorld=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`

/** March the actual view ray through the advected cloud. Output the first
 * dense sample's depth, allowing solid geometry to cut across the plume. */
export const volumeFragment=/* glsl */`${field}
  varying vec3 vWorld;
  uniform vec3 low;
  uniform vec3 high;
  uniform int samples;
  uniform float detail;
  uniform float thickness;
  uniform float churn;
  uniform mat4 projectionMatrix;
  float jitter(vec2 uv) {
    return fract(52.982*.01*fract(dot(uv,vec2(.06711056,.00583715)))*100.);
  }

  void main(){
    vec3 origin=(cameraPosition-epicenter)/radius;
    vec3 ray=normalize(vWorld-cameraPosition);
    vec3 reciprocal=1./(ray+vec3(1e-7));
    vec3 a=(low-origin)*reciprocal,b=(high-origin)*reciprocal;
    vec3 near3=min(a,b),far3=max(a,b);
    float entry=max(max(near3.x,near3.y),max(0.,near3.z));
    float stop=min(min(far3.x,far3.y),far3.z);
    if(stop<=entry)discard;
    float stride=(stop-entry)/float(samples);
    float cur=entry+stride*(.06+.21*jitter(gl_FragCoord.xy));
    float coast=cur;
    vec4 lit=vec4(0.);
    float summit=crown.x,width=crown.y,depth=crown.z,base=crown.w;
    float big=smoothstep(.12,2.1,seconds)*giant;
    float heatUp=energy*energy;
    float scale=.49/max(width,.058);
    float phase=seconds*.26+seed.x*11.;
    vec2 wind=vec2(sin(phase),cos(phase));
    float reach=(.051+.865*width)*base;
    float decay=smoothstep(.52,.98,life);
    float preheat=.153*heatUp;
    vec3 ambient=mix(vec3(.015,.018,.026),vec3(.046,.052,.059),sunlight);
    vec3 daylight=mix(vec3(.067,.093,.13),vec3(.49,.435,.382),sunlight);
    vec3 under=mix(vec3(1.,.181,.031),tint,inward);
    float capAlpha=thickness*53./max(width/.21,.47);
    for(int k=0;k<64;k++){
      if(k>=samples||lit.a>.989||cur>=stop)break;
      vec3 p=origin+ray*cur;
      float climb=saturate1((p.y+.008)/max(summit,.015));
      p.xz-=breeze.xz*climb*climb;
      float r=length(p.xz);
      float y=p.y-summit;
      float bulb=depth*(1.-length(vec2(r/width,y/depth)));
      float roll=.695*depth-length(vec2((r-.682*width)*.98,y+.16*depth));
      float cap=max(bulb,roll-.13*depth*(1.-big));
      float stemWidth=width*(.239+.18*square(1.-climb)+.303*climb*climb*climb);
      float shaft=min(stemWidth-r,min(p.y+.006,summit-p.y));
      shaft-=(1.-big)*mix(.084,.023,giant);
      float ground=.041*base;
      float floorLayer=min(.4*(reach-r),ground-abs(p.y-groundY-ground*.24));
      float body=max(cap,max(shaft*1.22,floorLayer*1.76));
      float skirt=1.-smoothstep(.077,.16,p.y-groundY);
      float roughness=mix(depth,.052*base,skirt);
      if(body<-.28*roughness){
        cur+=max(stride*.42,(-body-.18*roughness)*.59);
        continue;
      }

      // Roll the outer lip down while feeding a stream of material up the core.
      vec2 torus=vec2(r-.59*width,y+.19*depth);
      float twist=churn*big*exp(-dot(torus,torus)/(1.24*depth*depth));
      vec2 spin=vec2(torus.x*cos(twist)+torus.y*sin(twist),torus.y*cos(twist)-torus.x*sin(twist));
      vec3 q=p;
      q.xz+=p.xz*((spin.x-torus.x)/(.026+r))*.67;
      q.y+=spin.y-torus.y;
      q.y-=summit*.41+seconds*.035+.067*(1.-climb)*big;
      q.xz+=.008*wind*climb;
      q=q*scale+seed;
      vec4 f=flow(q);
      vec3 fine=q*3.68+(f.rgb-.5)*.39+vec3(.023,-.113,.024)*seconds;
      vec4 g=flow(fine);
      float billow=.71*(f.r-.5)+.34*(g.r-.5)+.49*(f.g-.52)+.17*(g.g-.5);
      float grain=0.;
      if(detail>.7)grain=flow(fine*2.83+f.rgb*.22).g-.51;
      billow+=grain*.115;
      float breakup=big*.31*decay;
      float surface=body+(billow-breakup)*roughness*(.81+.21*decay);
      float shell=roughness*(.079+breakup*.34)+stride*.127;
      float fog=smoothstep(-shell,shell*1.44,surface);
      fog*=smoothstep(-.014,.006,p.y-groundY);
      float stepSize=mix(.43,.87,smoothstep(.11,.84,lit.a))*stride;
      if(fog<.004){cur+=max(stride*.48,min(.43*-surface,stride));continue;}
      float density=fog*(.35+.91*f.r);
      float alpha=1.-exp(-density*capAlpha*stepSize);
      if(lit.a<.077)coast=cur;
      float rise=saturate1((p.y-summit)/depth*.5+.5);
      float shine=saturate1(.49+(f.r-f.a)*1.79+(g.r-g.a)*.82+.28*rise-.41*fog);
      float lightLeak=saturate1(.17+rise*.78+.32*(r/width-.5));
      float top=saturate1(shine*.88+.16*rise);
      vec3 ash=ambient*(.45+.55*top)+daylight*(top*top)*lightLeak;
      float hotRegion=.72*(1.-rise)+.32*(f.g-.47)+.56*(f.b-.49)+.52*(g.g-.45)+.31*grain;
      float source=energy*(.58+hotRegion)+.095*heatUp-.744;
      source+=.38*energy*saturate1(surface/depth*3.);
      source-=.75*skirt*smoothstep(.035,.22,r);
      vec3 fire=heat(source);
      vec3 shade=ash+fire;
      shade+=under*preheat*(.5+shine)*max(.08,.3+hotRegion);
      float scatter=(1.-lit.a)*alpha;
      lit+=vec4(shade*scatter,scatter);
      cur+=stepSize;
    }
    if(lit.a<.004)discard;
    vec3 color=lit.rgb/max(.001,lit.a);
    float mist=haze(coast*radius*.67);
    vec3 front=epicenter+(origin+ray*coast)*radius;
    vec4 clip=projectionMatrix*viewMatrix*vec4(front,1.);
    gl_FragDepth=clamp(.5+.5*clip.z/max(.0001,clip.w),0.,1.);
    gl_FragColor=vec4(mix(color,fogTint,mist),lit.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
