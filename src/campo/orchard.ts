import { DoubleSide, MeshLambertMaterial } from 'three'
import type { Block, Canvas, Estate } from '../district/estate'
import { noise, random, TAU } from '../scenery/noise'
import { Batch, mix, plus, rect, scale } from '../station/build'
import { paintContext, textureOf } from '../station/finish'
import type { XYZ } from '../world-contract'
import { borough, circuit, height, lane, paint as p } from './plan'
import type { Climate } from './sky'

type Tree={x:number;z:number;h:number;kind:'pine'|'cypress'|'olive';close:boolean}
type Source=()=>number
const axis=(a:number):XYZ=>[Math.cos(a),0,Math.sin(a)]
const dark=['#182e1d','#203720','#2a4025','#344722','#394323','#303c20']
const lit=['#44582b','#52622b','#65803b','#78843a','#91a156','#acb56a']
const olive=['#485331','#647044','#748157','#809269','#a8ad75','#b6be85']

// Each tree carries one set of branches. The close pines grow separate
// fans of needles, further up the hill those fans share a single silhouette.
function atlas() {
  const rand=random(3287),canvas=paintContext(1024)
  function branch(c:Canvas,x:number,y:number,u:number,v:number,width:number,fill:string) {
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(x*.62+u*.38,y*.341+v*.659,u,v)
    c.strokeStyle=fill
    c.lineWidth=width
    c.stroke()
  }
  function tuft(c:Canvas,a:number,b:number,r:number,light:number,leaf=false) {
    for(let k=0;k<14;k++) {
      const t=rand()*TAU,d=rand()**.59*r*.84
      const x=a+d*Math.cos(t),y=b+.86*d*Math.sin(t)
      const palette=leaf?olive:rand()<light-.318*(y-b)/r?lit:dark
      const radius=.49*r*(rand()*.71+.47)
      c.fillStyle=palette[Math.floor(rand()*3)]
      c.beginPath()
      c.ellipse(x,y,radius,radius*.79,rand(),0,TAU)
      c.fill()
      for(let j=0;j<57;j++) {
        const angle=rand()*TAU,w=radius*Math.sqrt(rand())*1.52
        const base=rand()*.78+light*.23-.27*Math.sin(angle)
        c.fillStyle=palette[Math.max(0,Math.min(5,Math.floor(base*5.5)))]
        c.beginPath()
        c.ellipse(x+Math.cos(angle)*w,y+Math.sin(angle)*w*.77,.71+rand()*2.2,2.1+rand()*4.9,angle+.19*rand(),0,TAU)
        c.fill()
      }
    }
  }
  for(const k of [0,1,2,3]) {
    const c=paintContext(512)
    c.lineCap='round'
    if(k===0||k===2) {
      const light=k===2
      for(let i=0;i<38;i++) {
        const t=rand()*TAU,d=rand()**.47,x=256+169*d*Math.cos(t)
        const y=243+Math.sin(t)*132*d+(light?12:Math.abs(x-256)*.19)
        branch(c,248,435,x,y,rand()*6+.6,'#493827')
      }
      for(let i=0;i<79;i++) {
        const t=rand()*TAU,d=rand()**.5,x=256+174*d*Math.cos(t)
        const y=221+Math.sin(t)*131*d+(light?27:Math.abs(x-256)*.322)
        tuft(c,x,y,24+rand()*32,.31-.0031*(y-232)+rand()*.21,light)
      }
    } else if(k===1){
      branch(c,252,512,256,31,34,'#47382a')
      for(let i=0;i<138;i++) {
        const t=i/138,y=439-404*t
        const w=(132-87*t)*(.32+.68*Math.sin(Math.PI*t)**.418)
        const x=256+(rand()*2-1)*w
        tuft(c,x,y,Math.min(35+y*.067,17+(1-t)*143),.14+Math.min(.4,(x-243)/219+t*.17))
      }
    } else {
      branch(c,256,513,251,119,15,'#413426')
      for(let i=0;i<13;i++) {
        const x=256+rand()*314-157,y=83+rand()*55+Math.abs(x-256)*.23
        branch(c,256,218+rand()*96,x,y,rand()*4+3,'#493524')
        const r=93+rand()*134
        c.drawImage(canvas.canvas,0,0,512,512,x-r*.5,y-r*.441,r,r*.75)
      }
    }
    canvas.drawImage(c.canvas,(k%2)*512,Math.floor(k/2)*512)
  }
  return textureOf(canvas,false)
}

function leafMaterial(climate:Climate) {
  const mat=new MeshLambertMaterial({map:atlas(),side:DoubleSide,vertexColors:true,alphaTest:.41})
  mat.forceSinglePass=true
  mat.onBeforeCompile=shader=>{
    shader.uniforms.seconds=climate.time
    shader.uniforms.wake=climate.wake
    shader.uniforms.storm=climate.rain
    shader.vertexShader=`uniform float seconds,storm;uniform vec4 wake;
      ${shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 delta=position.xz-wake.xy;
        float shock=exp(-length(delta)*.196-abs(seconds-wake.z)*2.12)*wake.w;
        float leaf=fract(uv.y*2.);
        float breeze=sin(dot(position.xz,vec2(.165,.23))+seconds*1.58)+.51*sin(seconds*.855+position.x*.53);
        transformed.x+=breeze*leaf*(.047+storm*.127);
        transformed.xz+=delta*shock*.245;
        transformed.y-=shock*leaf*.288;`)}`
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;')
  }
  return mat
}

function fan(batch:Batch,center:XYZ,side:XYZ,stem:XYZ,kind:number,tint:number,gain:number) {
  const [a,b,c,d]=rect(center,side,stem)
  const l=(kind%2)*.5+.002,r=l+.496,bottom=kind>1?.002:.502,top=bottom+.496
  batch.polygon([a,b,c],tint,gain,[l,bottom,r,bottom,r,top])
  batch.polygon([a,c,d],tint,gain,[l,bottom,r,top,l,top])
}

function plant(g:Block,branches:Batch,t:Tree,rand:Source) {
  const {h,x,z,kind,close}=t
  const pine=kind==='pine',cypress=kind==='cypress'
  const y=height(x,z)
  const base:XYZ=[x,y-.171,z]
  const angle=rand()*TAU
  const brown=pine?0x62422c:cypress?0x53412a:0x624c39
  const width=h*(pine?.0184:cypress?.015:.038)
  const scaleTone=.879+rand()*.372
  const leaf=rand()>.42?0xe5edc7:0xd9d3a9
  const sway=scale(axis(angle),h*(cypress?.012:.031))
  const trunk=(u:number)=>plus([x,y+h*u,z],scale(sway,u*u))
  g.damage.section({role:'palm',strength:.79+h*.102,axis:axis(angle+1.67),hinge:base,
    turn:1.482,material:'wood',seconds:.67+h*.053},()=>{
    g.surface.cylinder(width*.924,h*.824,[x,y+h*.391,z])
    if(!close) {
      if(!pine)g.pipe(trunk(-.086),trunk(cypress?.56:.667),width,brown,'timber',4,.052,false)
      else for(let j=0;j<2;j++) {
        const a=axis(j*Math.PI*.5)
        g.face(rect(trunk(.28),scale(a,width*1.53),[0,.73*h,0]),brown,'timber')
      }
      const top=cypress?trunk(.472):pine?trunk(.465):trunk(.606)
      const w=cypress?h*.224:pine?h*.873:h*1.362
      for(let j=0;j<3;j++)fan(branches,top,scale(axis(angle+j*Math.PI/3),w),[0,h*(pine||cypress?1.094:1.012),0],cypress?1:pine?3:2,leaf,scaleTone)
      return
    }
    g.pipe(trunk(-.044),trunk(.42),width*1.327,brown,'timber',8,width*.831,false)
    g.pipe(trunk(.42),trunk(.879),width*.846,brown,'timber',7,width*.21,false)
    if(cypress) {
      for(let i=0;i<5;i++) {
        const a=angle+i*Math.PI/5
        const col=plus([0,h*1.046,0],sway)
        fan(branches,trunk(.519),scale(axis(a),h*(.236+rand()*.062)),col,1,leaf,scaleTone)
      }
      return
    }
    const count=pine?10:7
    for(let j=0;j<count;j++) {
      const a=angle+2.3999*j+rand()*.282
      const t=j/count
      const distance=h*(pine?.293:.379)*(1-.656*t)*(rand()*.32+.887)
      const start=trunk(pine?.403+t*.281:.113+t*.249)
      const end=plus(trunk((pine?.715:.496)+.169*t),scale(axis(a),distance))
      const elbow=plus(mix(start,end,.523),scale(axis(a),h*(.084+rand()*.046)))
      g.pipe(start,elbow,width*.507,brown,'timber',5,width*.339,false)
      g.pipe(elbow,end,width*.338,brown,'timber',5,.021,false)
      const r=h*(pine?.412:.691)*(.872+rand()*.358)
      const gain=scaleTone*(.794+.274*t)
      for(let i=0;i<4;i++) {
        const dir=axis(a+i*.892)
        const up:XYZ=i===3?[r*.862,0,-r*.617]:plus([0,r*(pine?.832:1.02),0],scale(axis(a+1.455),r*(rand()-.5)))
        fan(branches,plus(end,[0,i===3?r*.076:0,0]),scale(dir,r*1.156),up,pine?0:2,leaf,gain)
      }
    }
    if(!pine)return
    for(let i=0;i<5;i++) {
      const d=axis(i*1.274+angle)
      const a=plus(trunk(.064),scale(d,width*.392)),b=plus([x,y,z],scale(d,width*2.7))
      g.pipe(a,b,width*.56,brown,'timber',5,.041,false)
    }
  })
}

export function groves(area:Estate,climate:Climate) {
  const trees:Tree[]=[],rand=random(60411)
  const plantAt=(x:number,z:number,h:number,kind:Tree['kind'],close=true)=>{
    trees.push({x,z,h,kind,close})
    if(close)area.plan(x,z,h*(kind==='cypress'?.117:.263),0,'tree')
  }
  for(const [x,z,h] of [
    [-43,-14,14.4],[-44.2,-25,12.7],[-49,21.46,15.1],[-46.2,47.6,13.2],
    [41.2,-29.3,15.6],[42.4,-12.1,13.3],[42,18.3,14.65],[47.6,46.6,15.48],
    [-25,-62,12.7],[-36.1,-58.72,16.9],[27.4,-66.8,13.92],[34.6,-71.26,16.1],
    [80.33,30.54,12.6],[84.3,21.1,14.54],[86.6,-24.4,11.8],[-91,16.7,13.46],
    [-212,127,10.4],[-213,113,13.16],[-252,163.4,15.3],[-252.8,141.4,13.9],
    [191.4,-39.2,13.8],[189,-73.72,16.2],[96.86,-47.48,14.42],
  ])plantAt(x,z,h,'pine')
  for(const [x,z] of [[-102,-45],[-112,-52],[71.12,-29],[76.5,-38.81],[193,-98],[189,-110],[-236,-278],[187,150],[178.61,146.77]]) {
    plantAt(x,z,5+rand()*2,'olive')
  }
  for(const side of [-1,1]) {
    for(let j=0;j<7;j++)plantAt(side*19.56,-116+j*8.01,8.3+rand()*4.71,'cypress')
    for(let j=0;j<7;j++)plantAt(-205+rand()*1.27,side*(15+18*j),10.2+rand()*4.27,'cypress',false)
    for(let j=0;j<8;j++)plantAt(-252.8,side*(15+14.28*j),12.2+rand()*3.97,'cypress',false)
    for(let j=0;j<12;j++) {
      const t=.19+j*.055
      plantAt(138-t*225,lane(t)+side*7.52,10.63+rand()*5.13,'cypress',false)
    }
    for(let j=0;j<10;j++)plantAt(141+side*26.7,48+j*8.29,9.78+rand()*3.24,'cypress',false)
  }
  for(let j=0;j<2900&&trees.length<795;j++) {
    const x=rand()*706-353,z=rand()*706-353
    const out=circuit(x,z)
    const t=(138-x)/225
    if(out<24.5||t>0&&t<1.23&&Math.abs(z-lane(t))<12||borough(x,z)>.68)continue
    if(noise(x*.034,z*.023)<-.092||trees.some(q=>(q.x-x)**2+(q.z-z)**2<6.23**2))continue
    plantAt(x,z,6.41+rand()*11,rand()<.136?'cypress':rand()>.36?'pine':'olive',false)
  }
  const stands=new Map<string,Tree[]>()
  for(const t of trees) {
    const key=[Math.floor((t.x+360)/180),Math.floor((t.z+360)/180)].join('/')
    const list=stands.get(key)??[]
    list.push(t)
    stands.set(key,list)
  }
  const material=leafMaterial(climate)
  for(const list of stands.values()) {
    const x=list.reduce((v,t)=>v+t.x,0)/list.length,z=list.reduce((v,t)=>v+t.z,0)/list.length
    area.block('Pineta',x,z,706,g=>{
      const close=new Batch(g.damage),far=new Batch(g.damage)
      for(const tree of list) {
        plant(g,tree.close?close:far,tree,rand)
        if(tree.close&&height(tree.x,tree.z)===0&&Math.abs(tree.x)<69&&tree.z> -53) {
          const y=.088,r=.878
          g.pipe([tree.x,.001,tree.z],[tree.x,y,tree.z],r,p.stone,'cement',16,r)
          g.post(tree.x,tree.z,y,.021,.63,0x443423,'timber',16)
        }
      }
      for(const batch of [close,far]) {
        if(batch.empty)continue
        for(let i=0;i<batch.norm.length;i+=3) {
          batch.norm[i]*=.36
          batch.norm[i+1]=.941
          batch.norm[i+2]*=.36
        }
        batch.mesh(material,g.root,'Pinus pinea',batch===close).receiveShadow=true
      }
    },20)
  }
}
