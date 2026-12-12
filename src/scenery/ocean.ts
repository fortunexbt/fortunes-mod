import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, PlaneGeometry,
  ShaderMaterial, type Group, type Texture, type Vector3, Vector4,
} from 'three'
import { SEA_LEVEL, type Surface } from '../world-contract'
import { BED, CHART_SPAN } from './coast'
import { TAU } from './noise'
import type { makeSky } from './sky'

type Weather = ReturnType<typeof makeSky>['uniforms']

function waveGrid() {
  // Closely spaced rings under the viewer, with long triangles near the horizon.
  const segments = 152, rings = 111
  const p = [0,0,0], indices: number[] = []
  for (let j = 0; j < rings; j++) {
    const radius = (Math.exp((j+1)*.056)-1)*2.87
    for (let i=0; i<segments; i++) {
      const a = i * TAU / segments
      p.push(Math.cos(a)*radius, 0, Math.sin(a)*radius)
      const k = j * segments + i + 1, next = j * segments + (i+1) % segments + 1
      if (j === 0) indices.push(0,next,k)
      else indices.push(k-segments,next,k,k-segments,next-segments,next)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(p,3))
  geo.setIndex(indices)
  return geo
}

function addBed(root: Group, weather: Weather, surface: Surface) {
  const bed = new Mesh(new PlaneGeometry(2080,2080),new MeshStandardMaterial({
    color: 0x7c9f96, roughness: 1,
  }))
  bed.name = 'Continental shelf'
  bed.rotation.x = -Math.PI/2
  bed.position.y = BED
  bed.material.onBeforeCompile = shader => {
    shader.uniforms.detail = weather.detail
    shader.uniforms.tide = weather.time
    shader.vertexShader = 'varying vec3 seabed;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n seabed = (modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader = 'varying vec3 seabed; uniform sampler2D detail; uniform float tide;\n' +
      shader.fragmentShader.replace('#include <color_fragment>',`
        vec2 st = seabed.xz;
        vec4 sand = texture2D(detail,st*.083);
        vec4 fine = texture2D(detail,st*.49);
        float ripples = sin(st.y*13.+sand.b*9.+fine.b*2.);
        vec4 a = texture2D(detail,st*.055+tide*.009+sand.rg*.009);
        vec4 b = texture2D(detail,st*.067-tide*.013+a.rg*.009);
        diffuseColor.rgb *= (.54 + sand.b*.56 + fine.b*.28 + ripples*.052);
        diffuseColor.rgb += vec3(.14,.28,.22) * pow(a.a+b.a,2.);
      `)
  }
  root.add(bed)
  surface.box([2080,2,2080],[0,BED-1,0])
}

export function makeOcean(root: Group, surface: Surface, weather: Weather, chart: Texture) {
  addBed(root,weather,surface)
  const ripples=Array.from({length:18},()=>new Vector4(0,0,-200,0))
  const wakeCount={value:0}
  const water = new Mesh(waveGrid(),new ShaderMaterial({
    uniforms: { ...weather, chart: { value: chart }, impacts:{value:ripples},wakeCount },
    defines: { SPAN: CHART_SPAN.toFixed(1), SEA_Y: SEA_LEVEL.toFixed(1) },
    side: DoubleSide, transparent: true, depthWrite: true,
    vertexShader: `
      uniform float time;
      uniform float rain;
      varying vec3 world;
      varying vec2 slope;
      varying float crest;
      varying float churn;
      uniform vec4 impacts[18];
      uniform int wakeCount;
      void swell(vec2 dir,float k,float height, float speed) {
        float a = dot(world.xz,dir)*k - time*speed;
        height *= 1.+rain*.52;
        world.y += height*sin(a);
        slope += height*k*dir*cos(a);
      }
      void main(){
        world = (modelMatrix*vec4(position,1.)).xyz;
        slope = vec2(0.);
        swell(vec2(.847,.532),.36,.137,1.58);
        swell(vec2(.56,-.825),.69,.056,2.4);
        swell(vec2(-.106,.994),.94,.035,2.55);
        swell(vec2(.973,.231),1.68,.016,3.8);
        crest = world.y - SEA_Y;
        churn = 0.;
        float impulse = 0.;
        for(int i=0;i<18;i++){
          if(i>=wakeCount)break;
          vec4 hit=impacts[i];
          vec2 offset=world.xz-hit.xy;
          float d2=dot(offset,offset);
          if(d2>520.) continue;
          float t=max(0.,time-hit.z);
          float d=sqrt(max(d2,.001));
          float width=.57 + hit.w*.21 + t*.14;
          float x=(d-t*(3.25+hit.w*.46))/width;
          float envelope=hit.w*exp(-t*.91-.73*x*x);
          impulse+=.163*envelope*cos(x*3.1);
          slope-=offset/d*(.32*envelope*sin(x*3.1));
          churn+=envelope*.63+hit.w*exp(-d2*.37-t*1.41)*.53;
        }
        world.y+=clamp(impulse,-.41,.63);
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      varying vec3 world;
      varying vec2 slope;
      varying float crest;
      varying float churn;
      uniform sampler2D detail;
      uniform sampler2D cloudMap;
      uniform sampler2D chart;
      uniform float night;
      uniform float lightning;
      uniform float time;
      uniform float rain;
      uniform vec3 sun;

      vec3 reflectedSky(vec3 r) {
        float y = clamp(r.y,0.,1.);
        float air = exp(-y*4.4);
        vec3 sky = mix(vec3(.029,.17,.46),vec3(.50,.83,1.035),air);
        vec2 skyUv = vec2(atan(r.x,-r.z)*.15915494+.465,asin(y)*.63661977*1.16);
        vec3 cloud = textureLod(cloudMap,skyUv,3.).rgb;
        sky = sky*(1.-cloud.r*.79) + cloud.r*vec3(.29,.397,.51) + cloud.g*vec3(.86,.78,.62);
        return mix(sky, mix(vec3(.002,.009,.032),vec3(.018,.049,.097),air),night);
      }
      // A height-map trace gives moving, broken silhouettes of islands and
      // pier edges without rendering a second view of the physics scene.
      vec3 reflection(vec3 r, vec3 sky) {
        float hit = 0.;
        vec3 wall = vec3(0.);
        float reach = .65;
        for(int i=0; i<10; i++) {
          reach = reach*1.65 + .66;
          vec3 q = world + r*reach;
          vec4 sampleLand = textureLod(chart,q.xz/SPAN+.5,log2(1.+reach*.064));
          float dh = sampleLand.g*85. + SEA_Y - q.y;
          float occlusion = smoothstep(-.33-reach*.044,.16+reach*.032,dh) * smoothstep(.001,.036,sampleLand.g) * (1.-hit);
          vec3 land = mix(vec3(.22,.172,.12), vec3(.026,.078,.061),smoothstep(.0,.13,sampleLand.g));
          vec2 boundary=abs(q.xz)-vec2(51.5);
          float quay=(1.-smoothstep(-.6,.6,max(boundary.x,boundary.y)))*(1.-smoothstep(-.5,.4,q.y));
          land=mix(land,vec3(.062,.117,.152),quay*.79);
          occlusion=max(occlusion,quay*(1.-hit)*.81);
          wall += mix(land * (1.-night*.9),sky,clamp(reach*.0029,0.,1.))*occlusion;
          hit += occlusion;
        }
        return sky*(1.-hit)+wall;
      }
      void main(){
        vec3 view = cameraPosition-world;
        float dist = length(view);
        vec3 v = view/dist;
        vec2 p = world.xz;
        vec2 wind = time*vec2(.043,.021);
        mat2 turn = mat2(.799,.602,-.602,.799);
        vec4 longWave = texture2D(detail,p*.022 - wind*.21);
        vec4 middle = texture2D(detail,turn*p*.059 + wind*.32 + longWave.rg*.012);
        vec4 shortWave = texture2D(detail,turn*turn*p*.137 - wind*.77 + middle.rg*.009);
        vec4 caps = texture2D(detail,p*.289-wind*1.21+shortWave.rg*.012);
        float gust = smoothstep(.18,.75,longWave.b);
        vec2 chop = (longWave.xy-.5)*.148 + (middle.xy-.5)*.164;
        chop += ((shortWave.xy-.5)*.13 + (caps.xy-.5)*.109) * (.49+gust*.69);
        vec2 n = slope*(1.-smoothstep(70.,240.,dist)) + chop*(1.+rain*.78);
        n += rain*.118 * (texture2D(detail,p*.67-wind*2.7).rg-.5);
        vec3 normal = normalize(vec3(-n.x,1.,-n.y));
        float cosV = clamp(dot(v,normal),.0,1.);
        vec3 r = reflect(-v,normal);
        r.y = max(.013,abs(r.y));
        vec4 bed = texture2D(chart,p/SPAN+.5);
        float depth = max(.0,20.-bed.r*31.875+crest);
        float deep = smoothstep(.3,20.,depth + (longWave.b-.5)*2.);
        float shallow = 1.-smoothstep(.15,5.3,depth);
        float fresnel = .024+.976*pow(1.-cosV,4.5);
        vec3 sky = reflectedSky(r);
        vec3 mirror = reflection(r,sky);
        mirror = mix(mirror,mirror*vec3(.39,.55,.654),rain*.89);
        mirror += lightning*.72;
        vec3 ocean = mix(vec3(.022,.388,.315),vec3(.003,.101,.177),deep);
        ocean = mix(ocean,vec3(.129,.55,.416),shallow*.76);
        ocean *= .79+.48*longWave.b+crest*.48;
        ocean *= mix(vec3(1.),vec3(.11,.18,.23),night);
        float sunDot = max(0.,dot(r,sun));
        float glint = pow(sunDot,145.)*.44+pow(sunDot,1340.)*4.7+pow(sunDot,5700.)*21.;
        vec3 spec = mix(vec3(1.,.925,.796),vec3(.094,.166,.25),night) * glint;
        vec3 c = mix(ocean,mirror,fresnel*.87) + spec*(1.-rain*.97);
        vec2 rim = abs(p)-vec2(51.84);
        float pier = abs(max(rim.x,rim.y));
        float lee = 1. - smoothstep(-1.,4.7,max(rim.x,rim.y)+longWave.b*1.35);
        c *= 1.-.33*lee;
        float tideLine = depth + .36*sin(time*1.78 + middle.b*5.7 + depth*3.);
        float edge = max(bed.b,1.-smoothstep(.05,2.4,tideLine));
        edge *= .37+.63*smoothstep(.15,.67,middle.b+shortWave.b*.26);
        edge = max(edge,(.28+.57*middle.b)*(1.-smoothstep(.0,1.34,pier+shortWave.b*.71)));
        float bubbles = middle.b*.24+shortWave.b*.38+caps.b*.24+caps.a*.27;
        float tips = texture2D(detail,p*.47+wind*.84+shortWave.rg*.021).b;
        bubbles += (tips-.45)*.34;
        float whiteWater = smoothstep(.7,1.05,edge*.65+bubbles);
        float whitecaps = smoothstep(.167-rain*.02,.277,crest)*smoothstep(.47,.80,bubbles);
        float wash=min(.91,churn*.92)*smoothstep(.24,.79,bubbles+(.43-tips)*.41);
        float foam = max(max(whiteWater*edge,whitecaps),wash) * (1.-smoothstep(120.,290.,dist));
        c = mix(c,mix(vec3(1.05,1.18,1.17),vec3(.053,.102,.136),night),foam);
        vec3 haze = mix(vec3(.63,.91,1.23),vec3(.024,.06,.11),night);
        haze = mix(haze,vec3(.27,.39,.501)*(1.-night*.89),rain);
        float fog = (1.-exp(-dist*dist*(.0000085+rain*.000047))) * (1.-.19*smoothstep(.04,.44,v.y));
        c = mix(c,haze,fog);
        float alpha = min(1.,.32+.68*smoothstep(.05,5.4,depth)+fresnel+foam);
        if (!gl_FrontFacing) {
          float window = smoothstep(.57,.72,dot(-v,normal));
          c = mix(vec3(.007,.15,.19),vec3(.187,.52,.65),window)*(1.-night*.81);
          alpha = .95-window*.6;
        }
        gl_FragColor = vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  water.name = 'North Pacific'
  water.material.forceSinglePass = true
  water.position.y = SEA_LEVEL
  water.renderOrder = -20
  water.frustumCulled = false
  root.add(water)
  return {
    wake(point:Vector3,power:number) {
      if(power<.035)return
      const slot=ripples[ripples.length-1]
      ripples.pop()
      ripples.unshift(slot.set(point.x,point.z,weather.time.value,Math.min(3.2,power)))
      wakeCount.value=Math.min(ripples.length,wakeCount.value+1)
    },
    reset() { wakeCount.value=0 },
    update(eye:Vector3) {
      water.position.x=eye.x
      water.position.z=eye.z
      while(wakeCount.value && weather.time.value-ripples[wakeCount.value-1].z>4.8)wakeCount.value--
    },
  }
}
