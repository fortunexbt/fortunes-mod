import {
  BackSide, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, ShaderMaterial,
  SphereGeometry, Vector3, Vector4,
} from 'three'
import { noise } from '../scenery/noise'
import { SUN } from '../world-contract'

// Tileable cloud masses. The second sample sits upstream of the first,
// leaving a bright ragged edge along the sun-facing side of each bank.
function vapour() {
  const size=512
  const pixels=new Uint8ClampedArray(size*size*4)
  for(let i=0;i<size*size;i++) {
    const x=(i%size)/size,z=Math.floor(i/size)/size
    const u=x+noise(x*8,z*8,7)*.035,v=z+noise(x*8+9,z*8+2,7)*.019
    let density=.5
    for(let n=4;n<=256;n*=2)density+=noise(u*n,v*n,n-1)*.34*(4/n)**.74
    pixels[i*4]=density*255
    pixels[i*4+1]=(noise(u*8+11,v*8-14,7)*.47+.5)*255
    pixels[i*4+2]=(noise(x*64,z*64,63)*.47+.5)*255
    pixels[i*4+3]=255
  }
  const map=new DataTexture(new Uint8Array(pixels.buffer),size,size)
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

export function overcast() {
  const field={
    weatherMap:{value:vapour()},sunDir:{value:new Vector3(...SUN).normalize()},
    time:{value:0},night:{value:0},rain:{value:0},strobe:{value:0},
    gust:{value:new Vector4(0,0,-100,0)},
  }
  const sky=new Mesh(new SphereGeometry(1,32,18),new ShaderMaterial({
    uniforms:field,depthWrite:false,side:BackSide,
    vertexShader:`
      varying vec3 bearing;
      void main() {
        bearing=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 bearing;
      uniform float rain,time,night,strobe;
      uniform sampler2D weatherMap;
      uniform vec3 sunDir;
      void main() {
        vec3 dir=normalize(bearing);
        float h=max(dir.y,.0);
        float hazy=exp(-h*4.);
        vec2 uv=dir.xz*.163/(h+.16)+vec2(.02+time*.00066,.312+time*.00013);
        vec3 n=texture2D(weatherMap,uv).rgb;
        float brk=texture2D(weatherMap,uv*2.7+time*.00024).r;
        float vapour=n.r+brk*.139+rain*.34;
        float back=texture2D(weatherMap,uv+sunDir.xz*.034).r;
        float open=smoothstep(.33,.6,vapour);
        float ndl=clamp(dot(dir,sunDir),0.,1.);
        vec3 horizon=vec3(.75,.876,.98);
        vec3 blue=mix(vec3(.115,.277,.514),horizon,hazy);
        vec3 cloud=mix(vec3(.299,.346,.413),vec3(1.386,1.365,1.254),clamp(.65+n.r-back+.4-vapour,0.,1.));
        cloud+=vec3(.193,.204,.212)*(brk-.3);
        cloud=mix(cloud,vec3(.125,.167,.218)+.27*n.r,rain);
        vec3 day=mix(blue,cloud,open);
        vec3 moon=vec3(.994,.863,.72);
        day+=moon*(.17*pow(ndl,10.)+.27*pow(ndl,86.)+1.93*pow(ndl,1300.));
        day+=vec3(12.)*smoothstep(.999914,.999968,ndl);
        vec3 midnight=mix(vec3(.006,.011,.029),vec3(.044,.067,.117),hazy);
        midnight+=vec3(.056,.067,.093)*open*(.93-back);
        midnight+=vec3(.38,.48,.66)*(pow(ndl,112.)*.17+smoothstep(.99979,.99992,ndl))*(1.-open*.76);
        day=mix(day,horizon,hazy*.69);
        vec3 dusk=vec3(.70,.217,.045)*exp(-h*5.2)*pow(sin(night*3.14159),4.);
        vec3 col=mix(day,midnight,night)+dusk+strobe*vec3(.776,.851,1.)*(n.g+.5);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  sky.name='Low cloud over Новый Двор'
  sky.frustumCulled=false
  sky.renderOrder=4000
  return {sky,field}
}
export type Climate=ReturnType<typeof overcast>['field']
