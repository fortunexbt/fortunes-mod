import * as T from 'three'
import { Kit, type P, front, half, pi, sides, tau, top } from './kit'
import { alloy, brass, dark, graphite, hero, ink, light, paint, rubber, steel, zinc } from './surfaces'
import { Cabinet, detent, enamel, testCard } from './cctvPrint'

export { testCard } from './cctvPrint'
export const cameraSize:P=[.38,.46,.70]
export const cameraEye:P=[0,.086,-.339]
export const televisionSize:P=[.8,.616,.60]
export const screenCenter:P=[.078,-.017,-.268]
const zero:P=[0,0,0],back:P=[half,0,0]
const cream=paint(0xe9dfbf),olive=paint(0x53634b),maroon=paint(0xb0371e),amber=paint(0xf4a722)
const black=rubber(0x111618),bakelite=paint(0x242c2b),nickel=steel(0xe6ddc9),bronze=steel(0xb49b70)
const broadcast=light(0xcc351c)
const idle=new T.MeshStandardMaterial({color:0x651e15,metalness:.18,roughness:.22})
const live=new T.MeshStandardMaterial({color:0xff502c,emissive:0xff3316,emissiveIntensity:2,roughness:.18})

function screw(k:Kit,x:number,y:number,z:number,r=.006){
  k.pole(dark,[x,y,z-.001],[x,y,z+.001],r*1.12,r*1.12,12)
  k.pole(nickel,[x,y,z],[x,y,z+.0028],r,r*.83,12)
  k.box(black,[x,y,z+.0029],[r*1.32,r*.23,.0005],0,[0,0,(x*32+y*41)%pi])
}

function socket(k:Kit,x:number,y:number,z:number,reach:number,color=nickel){
  const at=(d:number):P=>[x,y,z+d*reach]
  k.pole(ink,at(0),at(.13),.022,.022,20)
  k.pole(color,at(.11),at(.36),.021,.02,6)
  k.pole(zinc,at(.35),at(.76),.014,.014,20)
  k.pole(color,at(.76),at(1),.015,.0145,20)
  k.pole(black,at(.96),at(1.01),.011,.011,20)
  k.pole(cream,at(1.01),at(1.02),.0074,.0074,20)
  k.pole(brass,at(1.02),at(1.03),.0035,.0035,16)
  k.pole(ink,at(1.03),at(1.04),.0019,.0019,12)
  k.pole(alloy,[x-.017,y,z+reach*.67],[x+.017,y,z+reach*.67],.0025,.0025,8)
}

function pilot(k:Kit,lamps:Kit,at:P,r:number,rot=zero){
  k.frame(at,rot,()=>{
    k.pole(black,zero,[0,0,.003],r*1.48,r*1.48,24)
    k.pole(nickel,[0,0,.003],[0,0,.006],r*1.35,r*1.21,24)
    k.pole(ink,[0,0,.006],[0,0,.0068],r*1.1,r*1.1,24)
  })
  lamps.frame(at,rot,()=>lamps.orb(broadcast,[0,0,.006],[r,r,r*.75],zero,24))
}

function dial(){
  const k=new Cabinet()
  k.lathe(black,zero,[[.025,.001],[.039,.002],[.04,.006],[.039,.01],[.034,.012],
    [.031,.031],[.028,.034],[0,.034]],back,48)
  k.ring(bronze,[0,0,.01],.035,.0016,zero,40)
  for(let i=0;i<32;i++)k.frame(zero,[0,0,i*tau/32],()=>{
    k.box(graphite,[0,.031,.023],[.0035,.005,.019],.0013,[-.14,0,0])
  })
  k.pole(nickel,[0,0,.032],[0,0,.035],.026,.025,32)
  k.pole(bakelite,[0,0,.035],[0,0,.036],.023,.022,32)
  k.box(cream,[0,.004,.037],[.012,.05,.01],.004)
  k.box(amber,[0,.031,.019],[.007,.03,.007],.002,[-.78,0,0])
  k.box(amber,[0,.039,.01],[.007,.014,.005],.001)
  return k.part('selector')
}

function mount(k:Cabinet){
  for(const s of sides)for(const d of sides){
    const x=s*.148,z=.052+d*.133
    k.pole(black,[x,-.23,z],[x,-.218,z],.024,.028,20)
    k.frame([x,-.171,z],top,()=>screw(k,0,0,0,.011))
  }
  k.box(ink,[0,-.214,.052],[.372,.018,.352],.008)
  k.box(olive,[0,-.197,.052],[.38,.044,.36],.021,zero,2)
  k.box(olive,[0,-.176,.052],[.355,.015,.332],.007)
  k.decal('plate',[0,-.168,-.077],.137,.058,[-half,0,pi])
  k.lathe(dark,[0,0,.052],[[.04,-.17],[.108,-.169],[.11,-.16],[.09,-.151],[.086,-.141],[.071,-.14]],zero,40)
  k.pole(bronze,[0,-.145,.052],[0,-.137,.052],.087,.087,40)
  k.pole(ink,[0,-.137,.052],[0,-.124,.052],.081,.081,40)
  for(let i=0;i<36;i++)k.frame([0,-.13,.052],[0,i*tau/36,0],()=>{
    k.box(i===18?amber:cream,[0,0,.081],[.0024,i%3?.006:.011,.001])
  })
  k.pole(olive,[0,-.125,.052],[0,-.092,.052],.08,.054,32)
  k.box(olive,[0,-.087,.052],[.307,.043,.115],.017,zero,2)
  for(const s of sides){
    const y=.086,z=.052
    k.box(olive,[s*.14,-.001,z],[.028,.211,.104],.013)
    k.box(dark,[s*.1545,-.026,z],[.002,.073,.04],.001)
    k.box(olive,[s*.156,-.026,z],[.003,.067,.034],.001)
    const p=(x:number):P=>[s*x,y,z]
    k.pole(ink,p(.123),p(.135),.043,.044,28)
    k.pole(olive,p(.135),p(.158),.052,.05,28)
    k.pole(bronze,p(.158),p(.162),.041,.041,28)
    k.pole(graphite,p(.162),p(.174),.033,.033,24)
    k.pole(nickel,p(.174),p(.18),.017,.017,6)
    k.pole(black,p(.18),p(.181),.01,.01,6)
    for(let i=0;i<14;i++){
      const a=i*tau/14
      k.pole(black,[s*.164,y+.031*Math.cos(a),z+.031*Math.sin(a)],
        [s*.173,y+.031*Math.cos(a),z+.031*Math.sin(a)],.004,.0038,6)
    }
  }
}

function optics(k:Cabinet){
  k.frame([0,.086,-.187],top,()=>{
    k.lathe(black,zero,[[.066,0],[.1,0],[.102,.008],[.097,.017],[.081,.02],[.078,.035],
      [.071,.042],[.071,.068],[.081,.084],[.087,.096],[.085,.137],[.069,.14]],zero,56)
    k.pole(bronze,[0,.023,0],[0,.029,0],.083,.083,48)
    k.pole(nickel,[0,.042,0],[0,.065,0],.076,.076,48)
    k.pole(ink,[0,.045,0],[0,.062,0],.077,.077,48)
    for(let i=0;i<36;i++)k.frame(zero,[0,i*tau/36,0],()=>{
      k.box(i%9===0?amber:cream,[0,.052,.0772],[i%9===0?.004:.002,i%3?.006:.012,.001])
    })
    for(let i=0;i<48;i++)k.frame(zero,[0,i*tau/48,0],()=>{
      k.box(graphite,[0,.097,.085],[.006,.034,.006],.0015,[.12,0,0])
    })
    k.pole(maroon,[0,.113,0],[0,.12,0],.089,.089,56)
    k.lathe(bakelite,zero,[[.081,.117],[.09,.12],[.095,.148],[.094,.157],[.09,.157],
      [.068,.146],[.065,.139],[.064,.132],[.05,.129]],zero,64)
    k.ring(nickel,[0,.157,0],.092,.0015,top,64)
    k.ring(brass,[0,.145,0],.067,.0012,top,56)
    for(let i=0;i<4;i++)k.ring(ink,[0,.141+i*.002,0],.064+i*.002,.0012,top,52)
  })
  k.optic([0,.086,-.323],.064,.016)
}

function cameraBody(k:Cabinet,lamps:Kit){
  mount(k)
  k.box(hero,[0,.086,.036],[.254,.222,.438],.021,zero,3)
  k.box(ink,[0,.086,-.166],[.255,.217,.022],.008)
  k.box(olive,[0,.086,-.18],[.257,.219,.02],.009)
  k.box(black,[0,.086,-.19],[.232,.196,.006],.003)
  for(const s of sides){
    k.frame([s*.127,.086,0],[0,s*half,0],()=>{
      k.decal('agency',[-s*.024,.069,.001],.17,.031,zero)
      for(let j=0;j<6;j++){
        const x=s*(.038+j*.019)
        k.box(ink,[x,-.031,.001],[.009,.076,.003],.001)
        k.box(olive,[x-.003,-.03,.003],[.004,.077,.006],.001)
      }
      k.box(olive,[-s*.2,-.019,.001],[.036,.124,.006],.002)
      k.box(nickel,[-s*.2,-.016,.005],[.024,.071,.011],.004)
      k.box(dark,[-s*.2,-.02,.011],[.011,.049,.004],.001)
      for(const h of [-.068,.032])screw(k,-s*.2,h,.006)
    })
    k.frame([s*.107,.003,-.193],front,()=>screw(k,0,0,0,.007))
    k.box(olive,[s*.102,.205,.048],[.024,.024,.367],.004)
    k.box(hero,[s*.147,.202,-.045],[.014,.042,.61],.006)
    k.box(olive,[s*.137,.186,-.257],[.008,.06,.182],.003)
    k.box(amber,[s*.154,.188,.005],[.002,.007,.449],.001)
    for(const z of [-.125,.157]){
      k.box(olive,[s*.124,.198,z],[.037,.028,.027],.005)
      k.frame([s*.154,.204,z],[0,s*half,0],()=>screw(k,0,0,0,.008))
    }
  }
  k.box(hero,[0,.2225,-.045],[.307,.014,.61],.007)
  k.box(olive,[0,.212,-.255],[.284,.009,.184],.004)
  k.decal('title',[0,.23,.043],.228,.041,top)
  optics(k)
  pilot(k,lamps,[-.101,.031,-.193],.0096,front)

  k.box(ink,[0,.086,.25],[.254,.222,.016],.007)
  k.box(hero,[0,.086,.262],[.253,.219,.017],.008)
  k.box(olive,[0,.086,.272],[.23,.193,.006],.002)
  k.decal('scale',[.052,.079,.2755],.115,.115,zero)
  k.decal('tally',[.039,.156,.2755],.073,.028,zero)
  pilot(k,lamps,[.093,.155,.275],.009)
  for(const s of sides)for(const a of sides)screw(k,s*.104,.086+a*.086,.275)
  k.decal('plate',[-.057,.026,.2755],.07,.03,zero)
  socket(k,-.058,.083,.275,.032,brass)
  k.pole(ink,[-.058,.145,.275],[-.058,.145,.284],.026,.026,16)
  k.pole(nickel,[-.058,.145,.284],[-.058,.145,.298],.022,.022,6)
  k.pole(black,[-.058,.145,.298],[-.058,.145,.338],.019,.018,24)
  for(let i=0;i<5;i++){
    const z=.301+i*.007
    k.pole(graphite,[-.058,.145,z],[-.058,.145,z+.004],.021,.021,24)
  }
  k.pole(black,[-.058,.145,.338],[-.058,.145,.35],.017,.015,24)
  k.path(black,[[-.058,.145,.341],[-.088,.118,.34],[-.129,.034,.319],[-.134,-.084,.294],
    [-.109,-.155,.259],[-.109,-.198,.23]],.008,28,8)
  k.pole(bronze,[-.109,-.194,.229],[-.109,-.194,.242],.018,.016,8)
  k.pole(black,[-.109,-.194,.241],[-.109,-.187,.247],.013,.011,16)
  return [.052,.079,.276] as P
}

// A swept rubber gasket leaves a real aperture around the convex tube.
function bezel(k:Cabinet){
  let last:P[]=[]
  const rim=(w:number,h:number,r:number,z:number,skin=black)=>{
    const ring:P[]=[]
    for(let i=0;i<4;i++)for(let j=0;j<=7;j++){
      const a=half*(i+j/7)
      ring.push([(i===0||i===3?1:-1)*(w/2-r)+r*Math.cos(a)-.078,
        (i<2?1:-1)*(h/2-r)+r*Math.sin(a)-.017,z])
    }
    for(let i=0;i<last.length;i++){
      const j=(i+1)%last.length
      k.quad(skin,last[i],last[j],ring[j],ring[i])
    }
    last=ring
  }
  rim(.602,.462,.041,-.002)
  rim(.601,.461,.041,.009,graphite)
  rim(.592,.452,.04,.016,nickel)
  rim(.585,.445,.039,.019,black)
  rim(.58,.44,.038,.019,graphite)
  rim(.576,.436,.037,.023,bakelite)
  rim(.564,.425,.036,.024,ink)
  rim(.553,.414,.034,.016)
  rim(.553,.414,.034,.005)
}

function crt(){
  const geometry=new T.PlaneGeometry(.556,.417,48,36)
  const p=geometry.getAttribute('position')
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i)
    const a=Math.max(0,Math.abs(x)-.242),b=Math.max(0,Math.abs(y)-.1725)
    if(a&&b){
      const f=1-Math.max(a,b)/Math.hypot(a,b)
      x-=Math.sign(x)*a*f
      y-=Math.sign(y)*b*f
    }
    p.setXYZ(i,x,y,.016*(1-(x/.278)**2)*(1-(y/.2085)**2))
  }
  geometry.computeVertexNormals()
  const screen=new T.Mesh(geometry,testCard())
  screen.name='screen'
  screen.rotation.y=pi
  screen.position.set(...screenCenter)
  const glass=new T.Mesh(geometry,new T.MeshStandardMaterial({
    name:'Vetro',color:0xb6d5e0,transparent:true,opacity:.073,depthWrite:false,roughness:.16,metalness:.27,envMapIntensity:1.55,
  }))
  glass.name='glass'
  glass.position.copy(screen.position)
  glass.position.z-=.0009
  glass.rotation.y=pi
  return [screen,glass]
}

function controls(k:Cabinet){
  k.box(bakelite,[.3,-.017,.003],[.15,.458,.009],.004)
  k.decal('scale',[.3,.092,.008],.142,.142,zero)
  k.decal('tally',[.278,.187,.008],.086,.034,zero)
  k.decal('controls',[.3,.001,.008],.131,.034,zero)
  for(const s of sides){
    const x=.3+s*.037
    k.pole(black,[x,-.045,.007],[x,-.045,.012],.025,.025,24)
    k.pole(nickel,[x,-.045,.012],[x,-.045,.016],.023,.022,24)
    k.pole(graphite,[x,-.045,.016],[x,-.045,.037],.02,.018,24)
    k.pole(black,[x,-.045,.037],[x,-.045,.038],.015,.015,24)
    k.frame([x,-.045,.038],[0,0,s*.71],()=>{
      k.box(cream,[0,.009,0],[.003,.018,.002])
      for(let j=0;j<16;j++)k.frame(zero,[0,0,j*tau/16],()=>{
        k.box(ink,[0,.019,-.012],[.002,.003,.018],.0008)
      })
    })
  }
  k.box(black,[.3,-.115,.008],[.13,.076,.006],.003)
  for(let j=0;j<9;j++)k.box(dark,[.3,-.083-j*.008,.012],[.127,.0038,.003],.001)
  k.box(black,[.279,-.198,.011],[.091,.066,.013],.006)
  k.decal('meter',[.279,-.198,.018],.082,.056,zero)
  k.box(ink,[.351,-.198,.013],[.035,.059,.016],.007)
  k.frame([.351,-.198,.021],[.25,0,0],()=>{
    k.box(maroon,zero,[.029,.049,.015],.004)
    k.box(cream,[0,.011,.0078],[.0025,.013,.0007])
    k.ring(cream,[0,-.011,.008],.005,.001,zero,12)
  })
}

function televisionBody(k:Cabinet,lamps:Kit){
  k.shell(hero,[[-.227,.38,-.275,.221],[-.21,.39,-.277,.227],[.132,.39,-.277,.227],
    [.16,.382,-.265,.218],[.237,.318,-.21,.169],[.252,.296,-.189,.147]],.025,olive)
  k.box(ink,[0,-.025,-.202],[.794,.512,.024],.012)
  k.box(cream,[0,-.025,-.226],[.792,.51,.05],.022,zero,2)
  k.frame([0,0,-.251],front,()=>{
    bezel(k)
    controls(k)
    for(const s of sides){
      k.box(olive,[s*.388,-.025,.02],[.024,.471,.058],.011)
      for(const d of sides)screw(k,s*.36,d*.235-.023,.0005,.007)
    }
    k.box(cream,[-.078,-.26,0],[.104,.022,.005],.002)
    k.decal('brand',[-.078,-.26,.0028],.098,.0195,zero)
    for(const s of sides)for(let i=0;i<7;i++){
      k.box(olive,[-.078+s*(.111+i*.022),-.257,.001],[.016,.005,.002])
    }
  })
  pilot(k,lamps,[-.349,.187,-.259],.012,front)
  for(const s of sides){
    for(const z of [-.141,.112]){
      const x=s*.308
      k.pole(zinc,[x,-.284,z],[x,-.273,z],.046,.048,16)
      k.pole(black,[x,-.308,z],[x,-.283,z],.036,.044,16)
    }
    k.frame([s*.39,0,0],[0,s*half,0],()=>{
      for(let j=0;j<11;j++){
        const x=s*(.052-j*.016)
        k.box(black,[x,.096,0],[.01,.155,.004],.001)
        k.box(olive,[x-.004,.097,.003],[.004,.151,.006],.001)
      }
      k.decal('agency',[s*.005,-.058,.0008],.219,.041,zero)
      for(const d of sides){
        const x=s*.173,y=d*.149-.026
        k.box(ink,[x,y,.001],[.051,.105,.006],.003)
        k.box(zinc,[x,y,.005],[.042,.098,.006],.003)
        k.box(nickel,[x,y+.006,.007],[.027,.058,.004],.002)
        k.box(graphite,[x,y+.006,.0095],[.018,.032,.001])
        for(const v of sides)screw(k,x,y+v*.039,.0065,.004)
      }
    })
    for(let j=0;j<12;j++)k.box(ink,[s*(.189+j*.014),.2274,.044],[.008,.0018,.118],.0008)
    k.box(dark,[s*.158,.232,-.026],[.073,.022,.111],.01)
    k.pole(nickel,[s*.136,.251,-.026],[s*.18,.251,-.026],.016,.016,16)
    k.box(olive,[s*.158,.269,-.026],[.029,.066,.033],.014)
    k.box(nickel,[s*.138,.293,-.026],[.054,.02,.025],.009)
    for(const d of sides)k.frame([s*.158,.243,-.026+d*.04],top,()=>screw(k,0,0,0,.005))
  }
  k.box(black,[0,.291,-.026],[.241,.034,.046],.016,zero,2)
  for(let i=-9;i<=9;i++)k.box(graphite,[i*.012,.292,-.026],[.004,.031,.048],.002)
  k.decal('agency',[0,.228,.106],.21,.039,top)
  k.box(ink,[0,-.025,.253],[.568,.318,.018],.009)
  k.box(olive,[0,-.025,.263],[.555,.309,.014],.007)
  for(const s of sides)for(const d of sides)screw(k,s*.255,d*.133-.025,.27,.008)
  k.decal('service',[.145,-.097,.2706],.177,.09,zero)
  k.decal('warning',[-.123,-.107,.2706],.205,.045,zero)
  for(let j=0;j<8;j++){
    const y=.087-j*.015
    k.box(black,[.145,y,.271],[.174,.009,.003],.001)
    k.box(olive,[.145,y+.004,.274],[.179,.005,.008],.002,[-.27,0,0])
  }
  k.box(bakelite,[-.109,.027,.271],[.238,.137,.005],.002)
  k.decal('sockets',[-.109,.063,.274],.228,.045,zero)
  for(const i of [-1,0,1])socket(k,-.109+.076*i,-.002,.274,.025,i===1?brass:nickel)
  return [-.3,.092,-.258] as P
}

const templates=new Map<'camera'|'television',T.Group>()
function equipment(id:'camera'|'television',tint:number){
  let template=templates.get(id)
  if(!template){
    const k=new Cabinet(),lamps=new Kit(),monitor=id==='television'
    const at=monitor?televisionBody(k,lamps):cameraBody(k,lamps)
    template=k.part(id)
    const knob=dial()
    knob.position.set(...at)
    if(!monitor)knob.scale.setScalar(.115/.142)
    const lamp=lamps.build().children[0] as T.Mesh
    lamp.name='pilot'
    template.add(knob,lamp)
    if(monitor)template.add(...crt())
    templates.set(id,template)
  }
  const root=template.clone()
  for(const child of root.children){
    if(child instanceof T.Mesh&&!child.name)child.material=enamel(tint)
    if(child.name==='selector')for(const m of child.children)if(m instanceof T.Mesh)m.material=enamel(tint)
  }
  poseCCTV(root,1,false)
  return root
}

export const camera=(tint=0xe5dabc)=>equipment('camera',tint)
export const television=(tint=0x52654d)=>equipment('television',tint)

const snow=new T.ShaderMaterial({
  name:'Fuori onda',uniforms:{clock:{value:0}},
  vertexShader:`
    varying vec2 at;
    void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
    varying vec2 at;
    uniform float clock;
    void main(){
      vec2 p=floor(at*vec2(512.,384.));
      float seed=mod(floor(clock*24.),83.);
      float n=fract(52.982*fract(dot(p+seed,vec2(.06711,.005837))));
      float roll=smoothstep(.86,1.,fract(at.y+clock*.28));
      float v=.024+.28*n*n+roll*.06;
      gl_FragColor=vec4(vec3(.86,.95,1.)*v,1.);
    }
  `
})

export function offAir(time=0){
  snow.uniforms.clock.value=time
  return snow
}

export function poseCCTV(root:T.Object3D,channel:number,onAir:boolean,time?:number){
  const knob=root.getObjectByName('selector')
  if(knob)knob.rotation.set(0,knob.position.z<0?pi:0,-detent(channel))
  const lamp=root.getObjectByName('pilot')
  if(lamp instanceof T.Mesh)lamp.material=onAir?live:idle
  if(time!==undefined)snow.uniforms.clock.value=time
}
