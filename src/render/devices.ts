import * as T from 'three'
import { Kit, type P, front, half, pi, sides, tau, top } from '../objects/kit'
import { type Skin, alloy, brass, dark, graphite, hero, ink, ivory, light, paint, rand, steel, surface, warm, yellow, zinc } from '../objects/surfaces'

const zero:P=[0,0,0]
const gold=steel(0xffc767), nickel=steel(0xf6f2e7)
const garnet=paint(0xbd211b), bone=paint(0xebe0c0)
const print:Skin=['print',0xffffff]
const violet=light(0xcbafff)
const clock={value:0}
export function setDeviceTime(time:number){clock.value=time}

const labels=['fee','hours','gravity','dial','water','corn','butter','sun','receipt'] as const
type Plate=typeof labels[number]
const heights=[148,148,164,512,344,188,128,172,226]
const size=512,pitch=524,res=pitch*3

function windowUV(tag:Plate) {
  const i=labels.indexOf(tag),h=heights[i]
  return [(i%3*pitch+6)/res,1-(Math.floor(i/3)*pitch+6+h)/res,size/res,h/res]
}

let decal:T.MeshStandardMaterial|undefined
function stationery() {
  if(decal)return decal
  const paper='#fff0c8',ink='#192e36', red='#b22111', ochre='#ffc55c'
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=res
  const ctx=canvas.getContext('2d')
  if(!ctx)throw new Error('A canvas context is required for device labels')
  const c=ctx
  const seed=rand(47857)
  c.textAlign='center'
  function title(text:string,y:number,pixels:number,color:string,w=436,family='Arial Black, Arial') {
    c.font=`900 ${pixels}px ${family}`
    c.fillStyle=color
    c.fillText(text,256,y,w)
  }
  function rule(x:number,y:number,w:number,h:number,color:string) {
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function star(x:number,y:number,r:number,color:string){
    c.fillStyle=color
    c.beginPath()
    for(let i=0;i<10;i++){
      const radius=i%2?r*.41:r
      c.lineTo(x+Math.sin(pi*i/5)*radius,y-Math.cos(pi*i/5)*radius)
    }
    c.fill()
  }
  for(const [i,name] of labels.entries()){
    c.save()
    c.translate(i%3*pitch+6,Math.floor(i/3)*pitch+6)
    const h=heights[i]
    function panel(bg:string,fg:string){
      rule(0,0,512,h,bg)
      c.strokeStyle=fg
      c.lineWidth=4
      c.strokeRect(9,9,494,h-18)
      c.lineWidth=1.5
      c.strokeRect(16,16,480,h-32)
    }
    if(name==='fee'||name==='hours'){
      const fg='#ffe4a0'
      panel('#342a20',fg)
      title(name==='fee'?'LATE FEE':'12:01 – 12:02',89,79,fg,402,'Georgia, serif')
      title(name==='fee'?'PLEASE  RING  ONCE':'PUBLIC  OPENING  HOURS',123,24,fg,390,'Courier New')
    }else if(name==='gravity'){
      panel('#102435','#b7d9d4')
      title('OFFICE  OF  WEIGHTS  &  MEASURES',47,23,paper,423,'Courier New')
      title('GRAVITY',126,88,paper,368,'Georgia, serif')
      for(const s of sides)star(256+207*s,98,19,ochre)
    }else if(name==='dial'){
      rule(0,0,512,512,paper)
      const mark=(a:number,r:number)=>[256+Math.sin(a)*r,256-Math.cos(a)*r] as const
      for(let j=0;j<=60;j++){
        const a=(j/60-.5)*4.74, main=j%5===0
        c.strokeStyle=j>=46?red:ink
        c.lineWidth=main?6:2
        c.beginPath()
        c.moveTo(...mark(a,224))
        c.lineTo(...mark(a,main?184:201))
        c.stroke()
        if(main){
          c.font='bold 34px Arial'
          c.fillStyle=c.strokeStyle
          const [x,y]=mark(a,153)
          c.fillText(String(j/5),x,y+11)
        }
      }
      c.lineWidth=15
      c.strokeStyle=red
      c.beginPath()
      c.arc(256,256,232,1.19-half,2.4-half)
      c.stroke()
      title('STRESS',206,42,ink)
      title('AT  WORK',329,26,ink,205,'Courier New')
      title('TOTALLY FINE',411,25,red,218)
      title('TB-110',449,21,ink,150,'Courier New')
    }else if(name==='water'){
      panel(paper,ink)
      rule(20,21,472,50,ink)
      title('M U N I C I P A L    W A T E R W O R K S',55,24,paper,432,'Courier New')
      title('UNDER',163,93,ink)
      title('PRESSURE',247,98,ink,458)
      rule(27,267,458,5,red)
      title('ONE PROBLEM AT A TIME',307,31,red,435,'Courier New')
    }else if(name==='corn'){
      panel('#ae1a12',ochre)
      for(const s of sides)star(256+209*s,87,25,ochre)
      title('P O P C O R N',126,112,'#601d0e',362,'Georgia, serif')
      title('P O P C O R N',119,112,paper,362,'Georgia, serif')
      title('T H E    B A Y    P A L A C E',160,21,ochre,362,'Arial')
    }else if(name==='butter'){
      panel(paper,red)
      title('EXTRA  BUTTER',91,70,red,434,'Georgia, serif')
    }else if(name==='sun'){
      panel(paper,ink)
      title('D E P T.    O F    D A Y L I G H T',51,23,ink,420,'Arial')
      rule(29,65,454,4,red)
      title('SUNSET CLAUSE',135,68,ink,442)
    }else{
      panel('#ffcf50',ink)
      title('ONE (1) SUN',92,72,ink,432)
      title('RETURN BY 17:00',141,44,red,431,'Courier New')
      for(let x=39;x<469;x+=4){
        const w=Math.ceil(seed()*4)
        rule(x,153,w,43,ink)
        x+=w
      }
    }
    c.globalCompositeOperation='source-atop'
    for(let j=0;j<2100;j++){
      c.globalAlpha=seed()*.23
      rule(512*seed(),h*seed(),1+seed()**9*15,.8+seed(),seed()>.4?'#5c4124':'#fffadf')
    }
    c.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  decal=new T.MeshStandardMaterial({map,roughness:.52,metalness:.09,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  decal.name='Device screen print'
  return decal
}

const plate=new T.PlaneGeometry()
const bulbs=new T.MeshBasicMaterial({color:new T.Color().setScalar(1.82),vertexColors:true})
class Shop extends Kit {
  sign(tag:Plate,at:P,w:number,h:number,rot=front){
    this.add(print,plate,at,[w,h,1],rot,windowUV(tag))
  }
  band(tag:Plate,y:number,r:number,w:number,h:number,a=pi){
    this.add(print,new T.CylinderGeometry(r,r,h,32,1,true,a-w/r*.5,w/r),[0,y,0],undefined,undefined,windowUV(tag))
  }
  bolt(at:P,r:number,side:Skin=nickel) {
    const [x,y,z]=at
    this.pole(dark,[x,y-r*.35,z],[x,y,z],r*1.12,r*1.12,12)
    this.pole(side,at,[x,y+r*.48,z],r*.88,r*.84,6)
    this.pole(ink,[x,y+r*.47,z],[x,y+r*.51,z],r*.39,r*.39,6)
  }
  finish(tint:number){
    const g=this.build(tint)
    for(const o of g.children)if(o instanceof T.Mesh){
      if(o.material.name==='print'&&typeof document!=='undefined')o.material=stationery()
      if(o.material.name==='light')o.material=bulbs
    }
    return g
  }
}

function bell() {
  const k=new Shop()
  k.lathe(ink,zero,[[0,-.14],[.217,-.14],[.231,-.139],[.241,-.132],[.245,-.124],[.245,-.114],[.241,-.109],[.226,-.104],[0,-.104]],zero,64)
  k.lathe(hero,zero,[[.207,-.115],[.237,-.113],[.239,-.105],[.239,-.096],[.231,-.091],[.219,-.087],[.209,-.074],[.202,-.054],[.196,-.05],[0,-.05]],zero,64)
  k.ring(gold,[0,-.11,0],.239,.0028,top,64)
  k.ring(brass,[0,-.089,0],.226,.0022,top,64)
  k.ring(ink,[0,-.052,0],.177,.008,top,56)
  k.pole(dark,[0,-.05,0],[0,-.032,0],.158,.158,40)
  k.lathe(nickel,zero,[[.126,-.034],[.172,-.039],[.187,-.036],[.188,-.029],[.184,-.023],[.178,-.021],[.174,-.005],[.163,.019],[.149,.039],[.133,.054],[.111,.068],[.081,.08],[.046,.089],[.021,.091],[0,.091]],zero,72)
  k.ring(brass,[0,-.029,0],.186,.003,top,64)
  k.ring(zinc,[0,-.019,0],.178,.0016,top,64)
  k.ring(gold,[0,.089,0],.029,.004,top,36)
  k.pole(dark,[0,.089,0],[0,.1,0],.019,.019,24)
  k.pole(gold,[0,.097,0],[0,.128,0],.011,.011,24)
  k.lathe(gold,zero,[[0,.121],[.022,.121],[.034,.125],[.035,.13],[.033,.135],[0,.136]],zero,40)
  k.orb(hero,[0,.134,0],[.032,.006,.032],zero,24)
  for(const s of sides)k.frame(zero,[0,s>0?0:pi,0],()=>{
    const rim=[[.233,-.098],[.244,-.098],[.244,-.096],[.209,-.047],[.202,-.047],[.198,-.051],[.233,-.098]]
    k.add(gold,new T.LatheGeometry(rim.map(([r,y])=>new T.Vector2(r,y)),36,pi-.556,1.112))
    k.add(print,new T.CylinderGeometry(.213,.244,.042,32,1,true,pi-.429,.858),
      [0,-.0725,0],undefined,undefined,windowUV(s===1?'fee':'hours'))
    for(const d of sides)k.frame(zero,[0,.492*d,0],()=>{
      k.frame([0,-.073,-.227],[-.953,0,0],()=>k.bolt(zero,.0056,gold))
    })
  })
  return k.finish(0xb72218)
}

// A small, tileable volume supplies two scales of curling convection on both globes.
let vapor:T.Data3DTexture|undefined
const lamps=new Map<boolean,T.ShaderMaterial>()
export function atmosphere(sun:boolean) {
  const saved=lamps.get(sun)
  if(saved)return saved
  if(!vapor){
    const noise=rand(3987),n=32
    vapor=new T.Data3DTexture(Uint8Array.from({length:4*n*n*n},()=>noise()*256),n,n,n)
    vapor.wrapS=vapor.wrapT=vapor.wrapR=T.RepeatWrapping
    vapor.magFilter=vapor.minFilter=T.LinearFilter
    vapor.needsUpdate=true
  }
  const lamp=new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),mist:{value:vapor},seconds:clock},
    fog:true,
    defines:sun?{DAYLIGHT:1}:{},
    vertexShader:/*glsl*/`
      #include <fog_pars_vertex>
      varying vec3 uvw;
      varying vec3 norm;
      varying vec3 view;
      void main(){
        vec3 transformed=position;
        #include <project_vertex>
        #include <fog_vertex>
        vec3 N=normal;
        #ifdef USE_INSTANCING
          N=mat3(instanceMatrix)*N;
        #endif
        uvw=normal;
        norm=normalMatrix*N;
        view=-mvPosition.xyz;
      }`,
    fragmentShader:/*glsl*/`
      #include <fog_pars_fragment>
      uniform highp sampler3D mist;
      uniform float seconds;
      varying vec3 uvw;
      varying vec3 norm;
      varying vec3 view;
      vec4 eddy(vec3 p){return texture(mist,p/32.)-.5;}
      void main(){
        vec3 p=normalize(uvw);
        float fr=1.-clamp(dot(normalize(view),normalize(norm)),0.,1.);
        float t=seconds;
        vec3 flow=eddy(p*3.1+vec3(t*.13,-t*.54,.5)).grb;
        flow+=eddy(p*6.9-flow*1.6-vec3(.11,t*.3,t*.21)).bgr*.53;
        vec3 q=9.*p+flow*3.6;
        vec4 n=eddy(q)+.55*eddy(q.zxy*2.15+1.7*flow.yzx)+.24*eddy(q.yzx*4.86+1.1*flow.zxy);
        #ifdef DAYLIGHT
          float cells=abs(n.x-.02)+abs(n.y+.05)*.52;
          float lines=pow(max(0.,1.-cells*2.2),3.);
          float temp=smoothstep(-.51,.64,n.z*.75+flow.x-.38*cells+.27);
          vec3 rgb=mix(vec3(.78,.045,.002),vec3(3.6,.59,.008),temp);
          rgb+=vec3(3.3,1.58,.22)*(temp*temp*temp+lines*.61);
          rgb*=1.-.52*fr*fr;
          rgb+=vec3(2.,.57,.026)*pow(fr,7.);
        #else
          float tide=max(.0,.63+flow.g*.78+n.y*.29);
          float rim=fr*(1.9-fr);
          float streaks=sin(28.*(p.y+.18*flow.z+.07*n.z)+t*1.7);
          vec3 rgb=vec3(.016,.004,.068)+vec3(.39,.091,.93)*pow(tide,2.);
          rgb+=vec3(.25,.083,1.37)*smoothstep(.77,1.,streaks)*tide;
          rgb*=smoothstep(.03,.34,fr+n.w*.043);
          rgb+=vec3(.99,.52,3.8)*exp(-1600.*pow(abs(rim-.49-.058*flow.y),2.));
          rgb+=vec3(.35,.76,1.7)*smoothstep(.29,.50,n.x)*tide+vec3(.91,.32,1.92)*pow(fr,2.);
        #endif
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  lamp.name=sun?'Daylight':'Gravity well'
  lamps.set(sun,lamp)
  return lamp
}

function sphere(g:T.Group,sun:boolean,r:number) {
  g.add(new T.Mesh(new T.SphereGeometry(r,56,36),atmosphere(sun)))
  return g
}

function gravity(){
  const k=new Shop()
  for(let i=0;i<3;i++){
    const r=[.489,.4,.32][i]
    const axis:P[]=[[0,0,0],[.93,-.62,.02],[-.47,-.31,1.19]]
    k.frame(zero,axis[i],()=>{
      const h=i===0?.065:.026
      k.lathe(i===0?hero:i===1?gold:dark,zero,[
        [r-.035,-h],[r-.012,-h],[r,-h+.011],[r,h-.011],
        [r-.012,h],[r-.035,h],[r-.045,h-.009],[r-.045,-h+.009],[r-.035,-h]
      ],zero,56)
      for(const s of sides)k.ring(i?ink:gold,[0,s*(h-.012),0],r-.002,.0049,top,52)
      k.ring(i===1?dark:violet,zero,r-.043,.006,top,52)
      if(i===2)k.ring(violet,zero,r,.0045,top,52)
      if(i<2)for(let j=0;j<64;j++){
        const a=tau*j/64
        if(!i&&Math.abs(Math.sin(a))<.435)continue
        k.box(i?ink:ivory,[(r+.0002)*Math.sin(a),0,(r+.0002)*Math.cos(a)],
          [j%4===0?.012:.004,j%4===0?h*1.37:h*.57,.003],0,[0,a,0])
      }
      if(!i)for(const a of [0,pi])k.band('gravity',0,.491,.397,.106,a)
    })
  }
  for(const s of sides){
    k.frame(zero,[0,0,s===1?0:pi],()=>{
      k.lathe(hero,zero,[[0,.216],[.083,.224],[.139,.295],[.118,.34],[.076,.383],[.069,.442],[0,.442]],zero,32)
      k.ring(ink,[0,.314,0],.13,.011)
      k.ring(gold,[0,.333,0],.119,.005)
      k.ring(violet,[0,.262,0],.117,.009)
      k.pole(dark,[0,.43,0],[0,.474,0],.092,.078,24)
      k.pole(steel(0xffda88),[0,.473,0],[0,.487,0],.066,.062,24)
      k.bolt([0,.486,0],.015)
    })
    k.frame(zero,[0,0,s*half],()=>{
      k.pole(gold,[0,.307,0],[0,.461,0],.05,.05,12)
      k.pole(dark,[0,.438,0],[0,.482,0],.091,.089,28)
      k.ring(gold,[0,.48,0],.07,.009)
      k.pole(ink,[0,.475,0],[0,.489,0],.055,.052,24)
      k.ring(violet,[0,.488,0],.037,.003)
      k.bolt([0,.488,0],.011)
      for(let j=0;j<8;j++)k.bolt([.071*Math.sin(j*pi/4),.486,.071*Math.cos(j*pi/4)],.005)
    })
    k.ring(gold,zero,.4335,.009,[0,s*.49,0],56)
    k.ring(ink,zero,.418,.006,[0,s*.49,0],56)
    k.ring(violet,zero,.26,.004,[.32,s*.76,.35],48)
  }
  return sphere(k.finish(0x218187),false,.248)
}

function pressure() {
  const k=new Shop()
  k.lathe(hero,zero,[
    [0,-.767],[.542,-.767],[.558,-.704],[.559,.452],[.553,.5],
    [.505,.575],[.387,.627],[.293,.648],[0,.648]
  ],zero,56)
  k.lathe(ink,zero,[[0,-.83],[.58,-.83],[.612,-.812],[.63,-.781],[.63,-.733],[.595,-.72],[0,-.72]],zero,52)
  for(const [y,r] of [[-.689,.59],[-.473,.572],[.077,.56],[.496,.595]]) {
    k.pole(y===.077?bone:dark,[0,y-.037,0],[0,y+.038,0],r,r,52)
    k.ring(y===.077?gold:alloy,[0,y-.027,0],r,.012,top,52)
    k.ring(y===.077?brass:zinc,[0,y+.027,0],r,.012,top,52)
  }
  for(const a of [0,pi])k.band('water',-.195,.561,.674,.38,a)
  for(let i=0;i<32;i++){
    const a=i/32*tau
    k.box(ink,[.56*Math.sin(a),-.582,.56*Math.cos(a)],[.046,.113,.005],0,[0,a,.43])
  }
  for(const s of sides){
    for(const a of [s*.82,s*2.33])k.frame(zero,[0,a,0],()=>{
      k.box(dark,[0,-.085,.57],[.134,1.249,.04],.012)
      k.box(bone,[0,-.085,.595],[.117,1.176,.037],.016)
      for(const y of [-.61,-.47,.05,.444]){
        k.frame([0,y,.612],[half,0,0],()=>k.bolt(zero,.022))
      }
      k.box(ink,[0,-.214,.614],[.048,.233,.008],.004)
      for(let j=0;j<4;j++)k.box(j===3?garnet:warm,[0,-.291+j*.051,.618],[.031,.02,.007],.003)
    })
    k.frame(zero,[0,s*half,0],()=>{
      k.box(dark,[0,.265,.54],[.31,.337,.064],.026)
      k.box(ink,[0,.257,.577],[.243,.257,.012],.005)
      for(let i=0;i<5;i++)k.box(zinc,[0,.158+i*.05,.591],[.232,.026,.031],.004,[.31,0,0])
      k.path(nickel,[[-.267,.488,.511],[-.267,.63,.511],[-.214,.69,.512],[.214,.69,.512],[.267,.63,.511],[.267,.488,.511]],.028)
      k.pole(ink,[-.193,.695,.512],[.193,.695,.512],.046,.046,16)
      for(let i=-6;i<=6;i++){
        const d=.028*i
        k.pole(graphite,[d-.004,.695,.512],[d+.004,.695,.512],.047,.047,16)
      }
    })
  }
  for(const a of [pi,0])k.frame(zero,[0,a,0],()=>{
    k.frame([0,.293,-.531],[.108,0,0],()=>{
      k.pole(ink,[0,0,.048],[0,0,-.022],.218,.218,48)
      k.pole(zinc,zero,[0,0,-.041],.202,.202,48)
      k.ring(nickel,[0,0,-.048],.191,.016,zero,48)
      k.pole(ink,[0,0,-.034],[0,0,-.045],.18,.18,48)
      k.add(print,new T.CircleGeometry(.17,56),[0,0,-.046],undefined,front,windowUV('dial'))
      k.frame([0,0,-.047],[0,0,1.855],()=>{
        k.box(garnet,[0,.056,-.004],[.009,.185,.005],.0018)
        k.box(garnet,[0,-.031,-.004],[.018,.034,.007],.003)
      })
      k.pole(dark,[0,0,-.047],[0,0,-.058],.016,.016,16)
      k.pole(brass,[0,0,-.055],[0,0,-.062],.008,.008)
    })
  })
  k.pole(dark,[0,.632,0],[0,.708,0],.192,.166,24)
  k.ring(zinc,[0,.682,0],.176,.011)
  k.pole(brass,[0,.69,0],[0,.792,0],.075,.075)
  k.ring(garnet,[0,.788,0],.282,.041,top,56)
  for(let i=0;i<5;i++){
    const a=i*tau/5
    k.pole(garnet,[0,.762,0],[.28*Math.sin(a),.789,.28*Math.cos(a)],.032,.023)
  }
  k.pole(garnet,[0,.742,0],[0,.801,0],.084,.089,20)
  k.bolt([0,.8,0],.038)
  return k.finish(0xf48b19)
}

let pane:T.MeshStandardMaterial|undefined
function popcorn() {
  const k=new Shop()
  k.lathe(ink,zero,[[0,-.695],[.638,-.695],[.694,-.68],[.704,-.655],[.699,-.622],[0,-.622]],zero,52)
  k.lathe(hero,zero,[[0,-.671],[.674,-.671],[.706,-.655],[.709,-.606],[.691,-.594],[.676,-.569],[.676,-.351],[.692,-.334],[.698,-.292],[.664,-.274],[0,-.274]],zero,56)
  k.ring(gold,[0,-.643,0],.705,.008,top,56)
  k.ring(brass,[0,-.34,0],.694,.011,top,56)
  k.ring(nickel,[0,-.28,0],.664,.012,top,56)
  for(let i=0;i<32;i++) {
    const a=i/32*tau
    if(Math.abs(Math.sin(a))>.58)k.box(brass,[.677*Math.sin(a),-.467,.677*Math.cos(a)],[.018,.198,.011],.004,[0,a,0])
  }
  for(const a of [pi,0]){
    k.frame(zero,[0,a,0],()=>{
      k.box(gold,[0,-.471,-.646],[.744,.244,.065],.021)
      k.box(garnet,[0,-.471,-.681],[.719,.218,.019],.008)
      k.sign('butter',[0,-.438,-.692],.487,.105)
      k.path(nickel,[[-.19,-.541,-.688],[-.182,-.541,-.733],[.182,-.541,-.733],[.19,-.541,-.688]],.014,15)
      for(const s of sides)k.frame([s*.315,-.473,-.694],[-half,0,0],()=>k.bolt(zero,.017,gold))
    })
    k.band('corn',.376,.781,.931,.253,a)
  }
  for(let i=0;i<6;i++)k.frame(zero,[0,(i+.5)*tau/6,0],()=>{
    k.box(hero,[0,.026,.635],[.08,.621,.067],.027)
    k.box(gold,[0,.026,.67],[.026,.627,.013],.006)
    for(const y of [-.244,.219])k.box(brass,[0,y,.638],[.101,.069,.094],.013)
    k.box(nickel,[-.04,.023,.634],[.011,.568,.061],.004)
  })
  k.pole(ink,[0,.24,0],[0,.323,0],.767,.771,64)
  k.pole(hero,[0,.248,0],[0,.499,0],.777,.777,64)
  k.ring(gold,[0,.254,0],.774,.019,top,64)
  k.ring(gold,[0,.497,0],.77,.018,top,64)
  for(let j=0;j<40;j++) {
    const a=tau*j/40
    if(Math.abs(Math.sin(a))>.609)k.frame(zero,[0,a,0],()=>{
      k.box(j%2?ivory:gold,[0,.374,.774],[.041,.205,.013],.004)
    })
    const x=.73*Math.sin(a),z=.73*Math.cos(a)
    k.pole(dark,[x,.244,z],[x,.211,z],.032,.032,8)
    k.orb(warm,[x,.204,z],[.027,.034,.027],zero,8)
  }
  const cap=[[.754,.505],[.726,.527],[.563,.552],[.281,.608],[.108,.644],[0,.641]]
  for(let i=0;i<28;i++)k.add(i%2?bone:hero,
    new T.LatheGeometry(cap.map(([x,y])=>new T.Vector2(x,y)),3,tau*i/28,tau/28))
  k.pole(brass,[0,.634,0],[0,.66,0],.109,.104,24)
  k.orb(gold,[0,.656,0],[.083,.039,.083],zero,20)
  // Suspended kettle, hinge and counterweight.
  k.frame([0,.156,0],[.39,0,-.126],()=>{
    k.lathe(zinc,zero,[[0,-.157],[.159,-.146],[.225,-.122],[.247,-.095],[.264,.025],[.253,.034],[.233,.024],[.221,-.066],[.195,-.113],[0,-.13]],zero,40)
    k.ring(nickel,[0,.027,0],.262,.013,top,40)
    k.ring(brass,[0,-.095,0],.242,.011,top,40)
    k.pole(dark,[-.342,-.059,0],[.342,-.059,0],.021)
  })
  for(const s of sides)k.box(alloy,[.314*s,.153,0],[.028,.24,.055],.008)
  k.pole(gold,[0,-.276,0],[0,-.174,0],.596,.583,48)
  const random=rand(4085)
  const flake=new T.IcosahedronGeometry(1,1)
  const p=flake.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const s=.939+.193*Math.cos(4*x-1)*Math.sin(4*z+1)+.192*Math.cos(y*5-x)*Math.sin(x+4*z)
    p.setXYZ(i,x*s,y*s,z*s)
  }
  flake.computeVertexNormals()
  const n=flake.getAttribute('normal'),dir=new T.Vector3(),radial=new T.Vector3()
  for(let i=0;i<n.count;i++){
    dir.fromBufferAttribute(n,i).lerp(radial.fromBufferAttribute(p,i).normalize(),.72).normalize()
    n.setXYZ(i,dir.x,dir.y,dir.z)
  }
  const germ=new T.IcosahedronGeometry(1)
  const colors=[paint(0xebbc67),paint(0xffdf8d),paint(0xffecb2),paint(0xe4c087),paint(0xffeda2)]
  for(const [r,y,count] of [[.552,-.201,28],[.535,-.125,26],[.436,-.139,22],[.316,-.119,17],[.178,-.108,11],[.067,-.104,4]]){
    for(let i=0;i<count;i++){
      const a=i*tau/count+.18*random()
      const x=Math.sin(a)*r,z=Math.cos(a)*r,h=y+.065*random()
      k.frame([x,h,z],[random(),a,random()],()=>{
        k.add(colors[Math.floor(random()*colors.length)],flake,zero,[.072,.066,.079])
        k.add(colors[2],germ,[.033,.036,-.018],[.053,.052,.044])
        k.add(brass,germ,[-.018,.06,-.024],[.014,.016,.018])
      })
    }
  }
  for(const [x,y,z] of [[-.19,.041,-.34],[.24,.116,-.378],[-.078,-.029,.362]]){
    k.add(colors[2],flake,[x,y,z],[.049,.059,.051],[x,y,z])
    k.add(colors[1],germ,[x+.032,y+.026,z],[.034,.037,.036])
  }
  const g=k.finish(0xb91d19)
  pane??=new T.MeshStandardMaterial({color:0xc2ecec,transparent:true,opacity:.135,roughness:.126,metalness:.48,
    depthWrite:false,envMapIntensity:2,side:T.DoubleSide,forceSinglePass:true})
  const glass=new T.Mesh(new T.CylinderGeometry(.627,.627,.522,56,1,true),pane)
  glass.position.y=-.018
  g.add(glass)
  return g
}

let dome:T.MeshStandardMaterial|undefined
function daylight(){
  const k=new Shop()
  for(const s of sides)for(const d of sides){
    for(const axis of [zero,[half,0,0],[0,half,0]] as P[])k.frame(zero,axis,()=>{
      k.box(dark,[.658*s,.658*d,0],[.243,.243,1.454],.058)
      k.box(hero,[.698*s,.698*d,0],[.179,.179,1.287],.036)
    })
    for(const z of sides){
      k.box(ink,[.689*s,.689*d,.689*z],[.223,.223,.223],.061)
      k.frame([.701*s,.701*d,.701*z],[Math.atan2(z,d),0,-Math.asin(s/Math.sqrt(3))],()=>{
        k.orb(hero,zero,[.145,.122,.145],zero,14)
        k.pole(ink,[0,.092,0],[0,.128,0],.085,.08,16)
        k.pole(brass,[0,.128,0],[0,.14,0],.067,.064,16)
        k.pole(dark,[0,.139,0],[0,.141,0],.038,.036,6)
      })
    }
  }
  const cap=new T.SphereGeometry(.672,36,9,0,tau,0,1.145)
  const arch=new T.TorusGeometry(.664,.009,5,14,2.25)
  const faces:P[]=[zero,[0,pi,0],[0,half,0],[0,-half,0],[half,0,0],[-half,0,0]]
  for(const [j,axis] of faces.entries())k.frame(zero,axis,()=>{
    k.lathe(dark,zero,[[.564,.642],[.839,.642],[.848,.807],[.821,.889],[.793,.946],[.597,.946],[.564,.924],[.564,.642]],top,44)
    k.lathe(bone,zero,[[.716,.853],[.836,.853],[.836,.891],[.804,.948],[.759,.96],[.735,.954],[.716,.853]],top,44)
    k.ring(gold,[0,0,-.788],.844,.016,zero,44)
    k.ring(ink,[0,0,-.96],.673,.044,zero,44)
    k.ring(brass,[0,0,-.975],.615,.023,zero,44)
    k.ring(light(0xff9a31),[0,0,-.961],.585,.009,zero,44)
    k.add(['lens',0xffffff],cap,[0,0,-.686],undefined,top)
    // Clear lighthouse glass can disappear against the sky. Thin curved guards
    // pick out its silhouette and show where it contacts the ground as it rolls.
    for(const a of [-.69,.69])k.frame(zero,[0,0,a],()=>{
      k.frame([0,0,-.686],top,()=>{
        k.add(brass,arch,zero,undefined,[0,0,half-1.125])
      })
    })
    k.ring(gold,[0,0,-1.088],.537,.012,zero,40)
    k.ring(nickel,[0,0,-1.111],.519,.005,zero,40)
    for(let i=0;i<12;i++){
      k.frame(zero,[0,0,tau*i/12],()=>{
        if(i%3===0){
          k.box(hero,[0,.751,-.96],[.263,.187,.117],.032)
          k.box(dark,[0,.764,-1.018],[.197,.084,.029],.009)
          k.box(gold,[0,.762,-1.026],[.107,.046,.026],.009)
          for(const d of sides)k.frame([.094*d,.708,-1.022],top,()=>k.bolt(zero,.019))
        }else{
          k.frame([0,.777,-.958],top,()=>k.bolt(zero,.024,zinc))
          k.box(yellow,[0,.757,-.961],[.165,.028,.009],0,[0,0,0])
        }
      })
    }
    for(const d of sides)k.frame(zero,[0,0,d*pi/4],()=>{
      k.box(hero,[0,.837,-.844],[.178,.107,.196],.023)
      k.box(ink,[0,.848,-.921],[.097,.111,.044],.014)
      k.pole(nickel,[-.083,.837,-.95],[.083,.837,-.95],.031,.031,10)
    })
    if(j>=4)return
    k.frame([0,-.645,-1.009],[.076,0,0],()=>{
      k.box(dark,zero,[.76,.21,.076],.029)
      k.box(brass,[0,0,-.036],[.736,.192,.03],.011)
      k.sign(j<2?'sun':'receipt',[0,0,-.054],.604,.171)
      for(const d of sides)k.frame([.334*d,0,-.053],top,()=>k.bolt(zero,.017))
    })
  })
  const g=k.finish(0xf16918)
  dome??=new T.MeshStandardMaterial({color:0xffe6b3,roughness:.105,transparent:true,opacity:.115,metalness:.48,
    envMapIntensity:3.1,depthWrite:false})
  for(const o of g.children)if(o instanceof T.Mesh&&o.material.name==='lens'){
    o.material=dome
    o.castShadow=false
  }
  return sphere(g,true,1.037)
}

const devices:Record<string,()=>T.Group>={puck:bell,flux:gravity,shock:pressure,scatter:popcorn,nova:daylight}
const templates=new Map<string,T.Group>()
export function deviceModel(id:string,tint?:number):T.Group {
  let template=templates.get(id)
  if(!template){
    if(!Object.hasOwn(devices,id))throw new RangeError(`Unknown sandbox device: ${id}`)
    template=devices[id]()
    template.name=id
    templates.set(id,template)
  }
  const group=template.clone()
  if(tint!==undefined)for(const part of group.children){
    if(part instanceof T.Mesh&&part.userData.paint)part.material=surface(part.userData.paint,tint)
  }
  return group
}
