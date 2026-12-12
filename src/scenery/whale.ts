import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3,
  type Material, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Surface, XYZ } from '../world-contract'
import { TAU, clamp } from './noise'

type Rib = [number, number, number, number]
const profile: Rib[] = [
  [-27,5.25,.84,1.42],[-24.5,4.35,1.73,2.1],[-20,1.68,2.91,3.0],[-15,.54,4.83,4.84],
  [-8,.35,6.93,6.81],[1,.55,8.65,8.42],[11,.65,9.52,9.06],[18,.42,8.95,8.32],
  [23.2,.1,7.44,6.93],[26.8,.24,5.55,5.12],[29.21,.02,3.02,2.92],[30.13,-.45,.02,.02],
]

function spline(rows: number[][], t: number) {
  const pos = clamp(t)*(rows.length-1)
  const k = Math.min(rows.length-2,Math.floor(pos)), f=pos-k
  const p = rows[Math.max(0,k-1)], a=rows[k], b=rows[k+1], q=rows[Math.min(rows.length-1,k+2)]
  return a.map((x,i) => x + .5*f*(b[i]-p[i]+f*(2*p[i]-5*x+4*b[i]-q[i]+f*(3*(x-b[i])+q[i]-p[i]))))
}

function rib(x: number) {
  let a=0, b=1
  for (let i=0; i<14; i++) {
    const t=.5*(a+b)
    if (spline(profile,t)[0]<x) a=t
    else b=t
  }
  return spline(profile,(a+b)*.5)
}

function loft(length: number, slices: number, reverse: boolean, point:(t:number,a:number)=>XYZ) {
  const vertices: number[]=[], indices: number[]=[], uvs: number[]=[]
  for (let i=0; i<=length; i++) for (let j=0; j<=slices; j++) {
    vertices.push(...point(i/length,j*TAU/slices))
    uvs.push(i/length,j/slices)
    if (i===length || j===slices) continue
    const a=i*(slices+1)+j, b=a+slices+1
    if (reverse) indices.push(a,a+1,b,a+1,b+1,b)
    else indices.push(a,b,a+1,a+1,b,b+1)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uvs,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const normal=geo.getAttribute('normal')
  const n = new Vector3()
  for (let i=0; i<=length; i++) {
    const a=i*(slices+1), b=a+slices
    n.fromBufferAttribute(normal,a).add(new Vector3().fromBufferAttribute(normal,b)).normalize()
    normal.setXYZ(a,n.x,n.y,n.z)
    normal.setXYZ(b,n.x,n.y,n.z)
  }
  return geo
}

function fabric(detail: Texture, fin = false) {
  const material = new MeshStandardMaterial({roughness:.71,metalness:.055,side:DoubleSide})
  material.customProgramCacheKey=()=>fin?'flukes':'envelope'
  material.onBeforeCompile=shader=>{
    shader.uniforms.detail = { value:detail }
    const varying='varying vec3 canvasPoint; varying vec2 ribUv;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      canvasPoint=position;
      ribUv=uv;
    `)
    shader.fragmentShader=varying+'uniform sampler2D detail;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float x=canvasPoint.x;
      float theta=ribUv.y*6.2831853;
      float height=sin(theta);
      vec2 sheet=vec2(x,ribUv.y*53.0);
      vec4 patina=texture2D(detail,sheet*.043);
      vec4 weave=texture2D(detail,sheet*.387);
      float bellyEdge=-.407 + .167*smoothstep(9.,19.,x)-.222*smoothstep(21.,29.,x);
      float jaw=height-bellyEdge + .018*(patina.b-.5);
      float belly=1.-smoothstep(-.012,.013,jaw);
      float stripe=1.-smoothstep(.007,.032,abs(jaw-.019));
      float side=smoothstep(-.33,.81,height);
      vec3 blue=mix(vec3(.031,.297,.521),vec3(.009,.058,.176),side);
      blue*=.78+patina.b*.35+weave.b*.094;
      float pleats=sin(theta*27.+.23*x)*.5+.5;
      vec3 ivory=mix(vec3(.37,.431,.384),vec3(.83,.786,.624),smoothstep(.0,.32,pleats));
      ivory=mix(vec3(.68,.676,.548),ivory,smoothstep(-14.,3.,x));
      vec3 dye=mix(blue,ivory,belly);
      dye=mix(dye,vec3(.015,.041,.070),stripe);
      float pinstripe=(1.-smoothstep(.004,.017,abs(jaw-.066)))*(1.-smoothstep(10.,17.,x));
      dye=mix(dye,vec3(.646,.415,.164),pinstripe*.89);
      float edge=abs(fract(ribUv.x*16.+.5)-.5);
      float seam=1.-smoothstep(.008,.036,edge);
      float tape=smoothstep(.062,.121,edge);
      float rivet=1.-smoothstep(.003,.018,abs(fract(ribUv.y*98.+.5)-.5));
      dye*=.94+.06*tape-.24*seam;
      dye+=vec3(.31,.229,.105)*rivet*seam;
      float welt=1.-smoothstep(.008,.052,abs(fract(ribUv.y*24.+.5)-.5));
      dye*=1.-welt*.18;
      float speckles=smoothstep(.762,.86,patina.b)*smoothstep(.46,.79,weave.b);
      dye+=speckles*vec3(.31,.38,.35)*(1.-belly);
      ${fin ? `
        float trim=1.-smoothstep(-.60,-.41,height);
        dye=mix(blue*.95,vec3(.71,.695,.546),trim);
        dye=mix(dye,vec3(.97,.406,.084),1.-smoothstep(.011,.026,abs(ribUv.x-.82)));
        dye*=.94+.06*tape-.22*seam;
      ` : ''}
      diffuseColor.rgb=dye;
    `).replace('#include <normal_fragment_maps>',`
      normal = normalize(normal + vec3(weave.rg-.5,0.)*.057);
    `)
  }
  return material
}

class Fittings {
  private parts = new Map<Material,BufferGeometry[]>()
  add(mat:Material, geo:BufferGeometry) {
    const parts=this.parts.get(mat)
    if(parts)parts.push(geo)
    else this.parts.set(mat,[geo])
  }
  rod(mat: Material, a:XYZ,b:XYZ,r:number,segments=6) {
    const from = new Vector3(...a), to = new Vector3(...b)
    const axis = to.clone().sub(from)
    const g = new CylinderGeometry(r,r,axis.length(),segments)
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.normalize()))
    const mid=from.lerp(to,.5)
    this.add(mat,g.translate(mid.x,mid.y,mid.z))
  }
  box(mat: Material, size: XYZ, center: XYZ) {
    this.add(mat,new BoxGeometry(...size).translate(...center))
  }
  oval(mat:Material,size:XYZ,center:XYZ,segments=12) {
    this.add(mat,new SphereGeometry(1,segments,segments/2).scale(...size).translate(...center))
  }
  finish(root:Group) {
    for(const [mat,parts] of this.parts) {
      const geo=mergeGeometries(parts)
      const mesh=new Mesh(geo,mat)
      mesh.name='Airship fittings'
      root.add(mesh)
      for (const g of parts) g.dispose()
    }
  }
}

function paint(color:number, roughness=.56, metalness=.21, glow=0) {
  return new MeshStandardMaterial({color,roughness,metalness,emissive:new Color(glow)})
}

function timberPlank(color:number,detail:Texture) {
  const material=paint(color,.776,.064)
  material.onBeforeCompile=shader=>{
    shader.uniforms.detail={value:detail}
    const varying='varying vec3 plank; varying vec3 grainAxis;\n'
    shader.vertexShader=varying+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n plank=position; grainAxis=normalMatrix[2];')
    shader.fragmentShader=varying+'uniform sampler2D detail;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        float board=floor(plank.z/.35+.5);
        float centre=plank.z-.35*board;
        vec2 st=vec2(plank.x+board*1.193,plank.z);
        vec4 grain=texture2D(detail,st*vec2(.047,.789));
        vec4 pores=texture2D(detail,st*vec2(.33,3.187)+.016*grain.rb);
        float knot=length(vec2((fract(st.x*.255)-.5)*1.17,centre+.04*(grain.r-.5)));
        float timber=sin(centre*186.+grain.b*11.7+pores.b*3.1+exp(-knot*15.)*12.);
        float edge=smoothstep(.137,.171,abs(centre));
        float shadow=1.-.27*edge-.44*(1.-smoothstep(.004,.033,knot));
        diffuseColor.rgb*=shadow*(.656+.352*grain.b+.27*pores.b+.077*timber);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.142,.094),.14*pores.r);
      `).replace('#include <normal_fragment_maps>',`
        normal=normalize(normal+grainAxis*(.048*(grain.b-.5)+.086*timber+.058*(pores.g-.5)+sign(centre)*edge*.42));
      `)
  }
  return material
}

function windsock(group:Group,time:{value:number},rain:{value:number}) {
  const sleeve=loft(15,14,true,(t,a)=>{
    const radius=.267-.127*t
    return [-2.94-2.27*t,deckHeight+3.04+Math.sin(a)*radius,-2.671+Math.cos(a)*radius]
  })
  const material=new MeshStandardMaterial({roughness:.846,side:DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time
    shader.uniforms.gale=rain
    shader.vertexShader='varying float stripe; uniform float windTime; uniform float gale;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        stripe=uv.x;
        float flap=windTime*5.1-uv.x*6.28;
        transformed.y+=uv.x*(.092*sin(flap)-.215+gale*.16+.083*sin(flap*.47));
        transformed.z+=uv.x*(.182*cos(flap*.74)+gale*.132*sin(flap*1.71));
      `)
    shader.fragmentShader='varying float stripe;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        diffuseColor.rgb=mix(vec3(.71,.063,.017),vec3(.82,.748,.599),step(.5,fract(stripe*2.5)));
      `)
  }
  const sock=new Mesh(sleeve,material)
  sock.name='Wind sleeve'
  group.add(sock)
}

const deckHeight=10.55
function observationDeck(craft:Fittings,steel:Material,brass:Material,china:Material,red:Material,lamp:Material,detail:Texture) {
  const edge=deckHeight
  const oak=timberPlank(0x98603f,detail),pine=timberPlank(0xaa724c,detail)
  const collision:BufferGeometry[]=[]
  const block=(size:XYZ,center:XYZ) => collision.push(new BoxGeometry(...size).translate(...center))
  craft.box(steel,[12.92,.34,6.11],[3.25,edge-.28,0])
  block([12.95,.49,6.11],[3.25,edge-.245,0])
  for(let i=0;i<17;i++) {
    const z=(i-8)*.35
    craft.box(i%3===0?oak:pine,[12.75,.115,.338],[3.25,edge-.0575,z])
    for(const x of [-2.84,9.34])craft.oval(brass,[.045,.014,.045],[x,edge,z],6)
  }
  for(const s of [-1,1]) {
    const z=2.965*s,x=3.25+6.37*s
    craft.box(brass,[12.88,.17,.095],[3.25,edge-.055,z])
    for(const h of [.46,1.05]) {
      craft.rod(h>1?brass:china,[-3.14,edge+h,z],[9.64,edge+h,z],h>1?.056:.032,8)
      craft.rod(h>1?brass:china,[x,edge+h,-2.96],[x,edge+h,2.96],h>1?.056:.032,8)
    }
    block([12.81,1.08,.096],[3.25,edge+.54,z])
    block([.096,1.08,5.93],[x,edge+.54,0])
    for(let i=0;i<9;i++) {
      const px=-3.11+i*1.59
      craft.rod(steel,[px,edge-.355,z],[px,edge+1.07,z],.05)
      craft.oval(brass,[.077,.077,.077],[px,edge+1.056,z],8)
      if(i%4===0) {
        craft.rod(steel,[px,edge+1.05,z],[px,edge+1.27,z],.098,8)
        craft.oval(lamp,[.134,.14,.134],[px,edge+1.29,z],8)
        craft.rod(steel,[px,edge+1.39,z],[px,edge+1.44,z],.132,8)
      }
    }
    for(const p of [-1.48,0,1.48])craft.rod(steel,[x,edge,p],[x,edge+1.06,p],.047)
    for(const px of [-2.5,1.2,5.2,8.85]) {
      craft.rod(steel,[px,edge-.28,z],[px,7.53,z*.75],.105,8)
      craft.rod(steel,[px,edge-.28,z],[px+.86,7.56,z*.75],.063)
    }
  }
  for(const r of [1.32,1.448])craft.add(brass,new TorusGeometry(r,.018,5,48).rotateX(Math.PI*.5).translate(3.1,edge+.016,0))
  for(let i=0;i<8;i++) {
    const angle=i*TAU/8
    craft.rod(brass,[3.1+.31*Math.cos(angle),edge+.017,.31*Math.sin(angle)],
      [3.1+1.32*Math.cos(angle),edge+.017,1.32*Math.sin(angle)],i%2?.014:.027)
  }
  craft.add(brass,new CylinderGeometry(.323,.323,.039,24).translate(3.1,edge+.021,0))
  craft.rod(steel,[7.8,edge,0],[7.8,edge+1.1,0],.193,10)
  craft.rod(brass,[7.85,edge+1.086,0],[7.236,edge+1.086,0],.125,10)
  craft.add(oak,new TorusGeometry(.51,.058,7,24).rotateY(Math.PI*.5).translate(7.31,edge+1.086,0))
  for(let i=0;i<8;i++){
    const step=i*TAU/8
    const cap:XYZ=[7.31,edge+1.086+.69*Math.cos(step),.69*Math.sin(step)]
    craft.rod(brass,[7.31,edge+1.086,0],cap,.026)
    craft.oval(pine,[.052,.065,.052],cap,8)
  }
  block([.67,1.61,1.22],[7.62,edge+.805,0])
  craft.add(red,new TorusGeometry(.364,.104,8,24).rotateY(Math.PI*.5).translate(-3.01,edge+.554,.8))
  for(let i=0;i<4;i++)craft.add(china,new TorusGeometry(.364,.112,8,4,.34).rotateZ(i*Math.PI*.5).rotateY(Math.PI*.5).translate(-3.01,edge+.554,.8))
  const pole:XYZ=[-2.85,edge,-2.67]
  craft.rod(brass,pole,[-2.85,edge+3.46,-2.67],.069,8)
  craft.oval(lamp,[.114,.131,.114],[-2.85,edge+3.46,-2.67],10)
  block([.154,3.46,.154],[-2.85,edge+1.73,-2.67])
  return collision
}

function cabin(group:Group,detail:Texture) {
  const craft = new Fittings()
  const brass=paint(0xdf9546,.36,.61)
  const steel=paint(0x243b48,.37,.45)
  const cable=paint(0x403730,.8,.14)
  const china=paint(0xece2c3)
  const red=paint(0xd95227,.47,.29)
  const glass=paint(0x132937,.11,.58,0x041820)
  const lamp=paint(0xffefd9,.17,.1,0xffa855)
  const spinners: Group[]=[]
  // The cradle cables leave the envelope tangent to its inflated profile.
  for (const side of [-1,1]) {
    const eyeX=18.4
    const [,eyeY,eyeH,eyeW]=rib(eyeX)
    const eyeZ=eyeW*Math.cos(.092)
    const py=eyeY-eyeH*Math.sin(.092)
    craft.oval(steel,[1.34,1.34,.28],[eyeX,py,eyeZ*side],20)
    craft.add(brass,new TorusGeometry(1.11,.152,8,28).translate(eyeX,py,(eyeZ+.22)*side))
    craft.oval(glass,[1.,1.,.317],[eyeX,py,(eyeZ+.19)*side],24)
    craft.oval(lamp,[.207,.207,.10],[eyeX+.29,py+.32,(eyeZ+.475)*side],8)
    for (let i=0;i<8;i++) {
      const a=i*TAU/8
      craft.oval(china,[.056,.056,.077],[eyeX+1.106*Math.cos(a),py+1.106*Math.sin(a),(eyeZ+.37)*side],6)
    }
    for (const x of [-14,-8,0,8,15.2]) {
      const [,y,h,w]=rib(x)
      const attachment: XYZ=[x,y-h*.57,(w*.83)*side]
      const cradle: XYZ=[x*.51+1.8,-12.49,side*2.15]
      craft.rod(cable,attachment,cradle,.062)
      craft.oval(brass,[.24,.24,.24],attachment,8)
      if (x===-14 || x===15.2 || x===0) {
        craft.rod(cable,attachment,[(x>0?-1:4),-12.49,side*2.17],.047)
      }
    }
    for(const y of [-12.18,-11.89]) craft.rod(brass,[-5,y,side*2.26],[9.2,y,side*2.26],.047)
    for(let i=0;i<11;i++) craft.rod(brass,[-4.8+i*1.36,-12.58,side*2.26],[-4.8+i*1.36,-11.89,side*2.26],.047)
    for(let i=0;i<=8;i++) craft.box(china,[.157,1.62,.12],[-4.13+i*1.54,-13.57,side*1.903])
    for(let i=0;i<5;i++) {
      const x=-2.6+i*2.29
      craft.oval(glass,[.269,.269,.12],[x,-14.92,1.85*side],10)
      craft.add(brass,new TorusGeometry(.27,.052,5,12).translate(x,-14.92,1.92*side))
    }
    craft.rod(brass,[-4.96,-14.39,1.941*side],[8.53,-14.39,1.941*side],.103)
    craft.rod(steel,[-.7,-13.38,1.7*side],[-4.72,-12.79,4.41*side],.18)
    craft.rod(steel,[-3.92,-14.57,1.69*side],[-5.48,-12.78,4.41*side],.13)
    craft.oval(red,[2.52,.83,.83],[-4.43,-12.75,4.54*side],16)
    craft.rod(brass,[-6.93,-12.75,4.54*side],[-7.55,-12.75,4.54*side],.276,12)
    const spinner = new Group()
    const turbine = new Fittings()
    for (let k=0;k<3;k++) {
      const a=k*TAU/3
      turbine.add(steel,new SphereGeometry(1,10,6).scale(.119,1.59,.316).translate(0,1.49,0).rotateX(a))
      turbine.add(china,new BoxGeometry(.135,.34,.293).translate(0,2.79,0).rotateX(a))
    }
    turbine.oval(brass,[.51,.44,.44],[0,0,0],12)
    turbine.finish(spinner)
    spinner.position.set(-7.49,-12.75,4.54*side)
    group.add(spinner)
    spinners.push(spinner)
    craft.oval(lamp,[.19,.19,.19],[8.7,-12.51,side*2.14],10)
  }
  craft.box(steel,[14.7,.34,4.83],[2.12,-12.64,0])
  craft.box(red,[14.06,.22,4.39],[2.12,-12.39,0])
  craft.box(glass,[12.52,1.69,3.78],[2,-13.59,0])
  craft.box(china,[13.34,1.09,3.76],[2.04,-14.92,0])
  craft.oval(steel,[7.1,.94,1.89],[1.97,-15.37,0],20)
  craft.oval(glass,[1.45,1.51,1.89],[8.21,-13.96,0],16)
  craft.oval(china,[1.94,.76,1.89],[7.82,-14.92,0],16)
  for(const z of [-1,0,1]) craft.rod(brass,[9.33,-12.78,z],[9.625-Math.abs(z)*.23,-14.61,z],.086)
  craft.oval(lamp,[.41,.4,.4],[9.58,-14.73,0],12)
  craft.rod(steel,[-4.1,-15.4,0],[-4.1,-17.74,0],.07)
  craft.oval(red,[.22,.22,.22],[-4.1,-17.75,0],8)
  const collision=observationDeck(craft,steel,brass,china,red,lamp,detail)
  craft.finish(group)
  return {spinners,lamp,collision}
}

export function makeWhale(root:Group, detail:Texture, surface:Surface,time:{value:number},rain:{value:number}) {
  const whale=new Group()
  whale.name='Survey whale · TB-04'
  root.add(whale)
  const shell=(t:number,a:number):XYZ=>{
    const [x,y,h,w]=spline(profile,t)
    const p=1-.0078*Math.pow((1+Math.cos(a*24))*.5,2)-.0037*Math.cos(t*TAU*16)
    return [x,y+h*p*Math.sin(a),w*p*Math.cos(a)]
  }
  const envelope=loft(75,96,false,shell)
  const balloon=new Mesh(envelope,fabric(detail))
  balloon.name='Whale envelope'
  whale.add(balloon)
  const finMaterial=fabric(detail,true)
  const fins:Mesh[]=[],tail:Mesh[]=[]
  for (const side of [-1,1]) {
    const finProfile=[
      [10.6,-2.14,6.65,2.72,.79],[9.63,-3.18,8.95,3.93,.84],[6.71,-4.58,12.7,3.04,.54],
      [2.91,-6.45,15.46,2.24,.42],[-.89,-7.41,18.32,1.14,.29],[-3.57,-7.73,19.94,.012,.02],
    ]
    const finGeo = loft(18,16,side>0,(t,a)=>{
      const [x,y,z,w,h]=spline(finProfile,t)
      return [x-10+Math.cos(a)*w,y+2+Math.sin(a)*h,z*side-6.7*side]
    })
    const fin=new Mesh(finGeo,finMaterial)
    fin.position.set(10,-2,6.7*side)
    whale.add(fin)
    fins.push(fin)
    const flukes=[
      [-26.2,5.02,0,2.33,.97],[-27.94,5.9,2.1,3.41,1.28],[-29.39,6.77,5.21,4.26,1.09],
      [-30.03,7.7,8.85,3.4,.74],[-32.15,8.95,11.67,1.99,.39],[-34.83,10.11,13.47,.014,.026],
    ]
    const fluke = new Mesh(loft(17,18,side>0,(t,a)=>{
      const [x,y,z,w,h]=spline(flukes,t)
      return [x+26+Math.cos(a)*w-(side<0?t*t*2.36:0),y-5+side*z*.354+Math.sin(a)*h,z*side]
    }),finMaterial)
    fluke.position.set(-26,5,0)
    whale.add(fluke)
    tail.push(fluke)
  }
  const dorsal = new Mesh(loft(12,14,false,(t,a)=>{
    const [x,y,w,h]=spline([[-10.8,5.29,4.36,1.014],[-11.46,7.38,2.16,.692],[-13.43,8.83,.9,.387],[-15.17,9.41,.012,.014]],t)
    return [x+Math.cos(a)*w,y,Math.sin(a)*h]
  }),finMaterial)
  whale.add(dorsal)
  const {spinners:engines,lamp,collision}=cabin(whale,detail)
  windsock(whale,time,rain)
  collision.push(loft(26,20,false,shell),new BoxGeometry(14.53,3.76,4.27).translate(2.12,-14.27,0))
  for(const side of [-1,1]){
    collision.push(new BoxGeometry(15.8,1.13,4.31).rotateY(side*.747).rotateZ(.324).translate(4,-4.67,side*12.71))
    collision.push(new BoxGeometry(7.1,1.53,14.18).rotateX(-.42).rotateY(-side*.28).translate(-29.62,7.2+side*2.9,side*6.92))
  }
  const hull=mergeGeometries(collision)
  if(!hull.index)throw new Error('Missing airship hull indices')
  const move=surface.movingMesh?.(hull.getAttribute('position').array as Float32Array,Uint32Array.from(hull.index.array),.94)
  for(const geo of collision)geo.dispose()
  hull.dispose()
  const euler=new Euler()
  const rotation:XYZ=[0,0,0],center:XYZ=[0,0,0]
  const local=new Vector3()
  let alarm=0,elapsed=100,side=1
  const update=(time:number,delta:number) => {
    elapsed+=delta
    const recoil=alarm*Math.exp(-elapsed*.46)
    const climb=recoil*(1-Math.exp(-elapsed*2.7))
    lamp.emissiveIntensity=.9+recoil*(2+1.91*Math.sin(elapsed*17))
    const a=time/72-.145
    const x=162*Math.sin(a), z=-120*Math.cos(a)
    whale.position.set(x,40.5+Math.sin(time*.201)*1.32+Math.cos(time*.094)*1.5+Math.max(0,z)*.35+climb*8.6,z)
    whale.rotation.set(.027*Math.cos(time*.14)+side*climb*.34,-Math.atan2(120*Math.sin(a),162*Math.cos(a)),.038*Math.sin(time*.21)+recoil*.147*Math.sin(elapsed*2.6),'YXZ')
    if(move) {
      euler.setFromQuaternion(whale.quaternion,'XYZ')
      rotation[0]=euler.x
      rotation[1]=euler.y
      rotation[2]=euler.z
      whale.position.toArray(center)
      move(center,rotation)
    }
    for(let i=0;i<2;i++) {
      fins[i].rotation.x=(i===0?1:-1)*(.139*Math.sin(time*.42)+.268*climb)
      tail[i].rotation.z= .09*Math.sin(time*.33)+climb*.176*Math.sin(elapsed*5.2)
      engines[i].rotation.x=(i===0?1:-1)*(time*8.46+alarm*(1-Math.exp(-elapsed*.6))*9.1)
    }
  }
  update(0,0)
  return {
    update,
    aboard(out=new Vector3()) {
      return out.set(3.1,deckHeight+.18,0).applyQuaternion(whale.quaternion).add(whale.position)
    },
    impact(point:Vector3,energy:number,radius:number) {
      local.copy(point).sub(whale.position).applyQuaternion(whale.quaternion.clone().invert())
      const d=Math.hypot(Math.max(0,Math.abs(local.x)-27),local.y,local.z)
      const response=clamp(energy*(1-d/(31+radius*9.4)))
      if(response<.08 || response<alarm*Math.exp(-elapsed*.46))return
      elapsed=0
      alarm=response
      side=local.z>0?1:-1
    },
    reset() {
      alarm=0
      elapsed=100
    },
  }
}
