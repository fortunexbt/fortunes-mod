import {
  BackSide, Mesh, RepeatWrapping, ShaderMaterial, SphereGeometry, TextureLoader, Vector3,
  type Texture,
} from 'three'
import { SUN } from '../world-contract'
import cumulusURL from './cumulus.webp?inline'

export function makeSky(detail: Texture) {
  // The channels store opacity, direct sunlight and diffuse skylight integrated
  // through the same noise volume. Drift the view through the cloud layer.
  const clouds = new TextureLoader().load(cumulusURL)
  clouds.wrapS = RepeatWrapping
  const uniforms = {
    sun: { value: new Vector3(...SUN).normalize() },
    time: { value: 0 },
    rain: { value: 0 },
    lightning: { value: 0 },
    night: { value: 0 },
    detail: { value: detail },
    cloudMap: { value: clouds },
  }
  const sky = new Mesh(new SphereGeometry(1, 36, 20), new ShaderMaterial({
    uniforms,
    side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: `
      uniform vec3 sun;
      uniform float time;
      uniform float rain;
      uniform float lightning;
      uniform float night;
      uniform sampler2D detail;
      uniform sampler2D cloudMap;
      varying vec3 ray;
      float hash(vec3 p) {
        p = fract(p * vec3(.1031,.1030,.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x+p.y)*p.z);
      }
      float stars(vec3 p) {
        vec3 cell = floor(p);
        float id = hash(cell);
        float distanceToStar = length(fract(p) - .5);
        float glow = (1. - smoothstep(.015,.205,distanceToStar)) * step(.972,id);
        return glow * (.8 + .2*sin(2600.*id + time*2.7)) * (.65 + (id-.972)*23.);
      }
      void main() {
        vec3 r = normalize(ray);
        float y = max(0.,r.y);
        float mu = max(0.,dot(r,sun));
        float nearSun = pow(mu,8.);
        float air = exp(-y*5.2);
        vec3 horizon = vec3(.65,.94,1.26);
        vec3 day = mix(vec3(.018,.136,.407),vec3(.062,.369,.791),pow(1.-y,2.4));
        day = mix(day,horizon,air*.87);
        day += (nearSun*.19 + pow(mu,120.)*.29 + pow(mu,2400.)*.65)*vec3(1.,.865,.68);
        day += (1. - smoothstep(.009,.011,length(r-sun)))*vec3(32.,29.,23.);
        vec3 dusk = mix(vec3(.003,.009,.031),vec3(.027,.073,.15),air);
        if (night>.01) {
          dusk += vec3(.63,.78,1.) * (stars(r*135.)+stars(r*221.)*.45)*smoothstep(.02,.28,y);
          vec3 q = (r - sun) * 55.;
          vec2 uv = vec2(dot(q,normalize(vec3(-sun.z,0.,sun.x))),q.y*1.35);
          float lunar = texture2D(detail, uv*.19).b*.7 + texture2D(detail,uv*.43).b*.3;
          float crater = mix(1.,.48,smoothstep(.45,.65,lunar));
          float mask = 1.-smoothstep(.0165,.0187,length(r-sun));
          dusk += vec3(.72,.86,1.)*(pow(mu,22.)*.06 + pow(mu,270.)*.14 + mask*crater*2.2);
        }
        float twilight = pow(max(0.,sin(night*3.14159265)),4.);
        vec3 sunset = mix(vec3(.09,.16,.38),vec3(1.,.49,.21),exp(-y*4.8));
        vec3 sky = mix(mix(day,dusk,night),sunset,twilight*.72);
        float theta = time*.0011;
        vec3 drift = normalize(r + vec3(-.14*sin(theta),0.,.078*(cos(theta)-1.))*y);
        vec2 uv = vec2(atan(drift.x,-drift.z)*.15915494+.465,asin(clamp(drift.y,0.,1.))*.63661977);
        uv.y += .079 * sin(uv.y * 3.141593);
        vec2 curl = texture2D(detail,uv*vec2(4.,1.)+time*.0009).rg-.5;
        uv += curl*vec2(.00067,.0026)*sin(time*.023);
        vec3 layer = texture2D(cloudMap,uv).rgb;
        float mist = smoothstep(.003,.20,y);
        vec3 cloud = layer.r*vec3(.212,.328,.491) + layer.b*vec3(.49,.48,.45);
        cloud += layer.g*vec3(1.64,1.50,1.27)*(1.+nearSun*1.8);
        cloud += layer.r*nearSun*vec3(.12,.09,.06);
        vec3 moonlight = layer.r*vec3(.011,.026,.057) + layer.b*vec3(.03,.042,.08);
        moonlight += layer.g*vec3(.055,.105,.17)*(1.+nearSun*3.);
        cloud = mix(cloud,moonlight,night);
        cloud = mix(cloud,cloud*vec3(1.63,.93,.69),twilight);
        sky = sky*(1.-layer.r*mist) + cloud*mist;
        sky = mix(mix(horizon,vec3(.021,.052,.11),night),sky,smoothstep(-.012,.045,r.y));
        if (rain>.001) {
          vec3 overcast=mix(vec3(.105,.156,.223),vec3(.27,.39,.501),exp(-y*3.1));
          overcast *= .81 + layer.g*.71 + layer.b*.22 + layer.r*.055;
          sky = mix(sky,overcast*(1.-night*.89),rain*.986);
        }
        sky+=lightning*(.34+layer.g)*vec3(.81,.914,1.);
        gl_FragColor = vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  sky.name = 'Maritime sky'
  sky.frustumCulled = false
  sky.renderOrder = 4000
  return { sky, uniforms }
}
