import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three'
import { type Block, type Estate, letter } from '../district/estate'
import { bench } from '../district/street'
import { TAU } from '../scenery/noise'
import { east, scale } from '../station/build'
import type { Range } from '../station/destruction'
import { palm } from '../station/garden'
import type { XYZ } from '../world-contract'
import { anchor } from './gallery'
import type { Lighting } from './lights'
import { paint as p } from './plan'
import { disc } from './signs'

const hub=1.5
const radial=(a:number,r:number,y:number):XYZ=>[Math.cos(a)*r,y,hub+Math.sin(a)*r]

function jets(g:Block,pump:Range['part']) {
  const pos:number[]=[],st:number[]=[],tri:number[]=[]
  const n=20
  for(let i=0;i<14;i++) {
    const angle=i*TAU/14
    for(let j=0;j<=n;j++) {
      const t=j/n,r=.92+2.874*t,y=1.39-.99*t+(i%2?7.34:5.53)*t*(1-t)
      const mid=radial(angle,r,y)
      for(let k=0;k<4;k++) {
        const a=k*TAU/4,offset=.042*Math.sin(a)
        pos.push(mid[0]-Math.sin(angle)*offset,mid[1]+.045*Math.cos(a),mid[2]+Math.cos(angle)*offset)
        st.push(i,t)
      }
      if(!j)continue
      const base=pos.length/3-4
      for(let k=0;k<4;k++){
        const a=base+k,b=base+(k+1)%4
        tri.push(a-4,b-4,b,a-4,b,a)
      }
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(st,2))
  geo.setIndex(tri)
  const clock={value:0}
  const water=new Mesh(geo,new ShaderMaterial({
    uniforms:{clock},side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      uniform float clock;
      varying vec2 stream;
      void main(){
        stream=uv;
        vec3 p=position;
        p.y+=sin(clock*2.7+uv.x*2.65)*uv.y*(1.-uv.y)*.71;
        p.x+=.018*uv.y*sin(uv.y*63.+uv.x*17.-clock*4.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 stream;
      uniform float clock;
      void main(){
        float foam=pow(max(0.,cos(stream.y*37.-clock*17.+stream.x)),8.);
        float flow=.35+.26*cos(stream.y*213.-clock*33.+stream.x*4.);
        vec3 col=vec3(.29,1.04,1.26)+foam*vec3(.85,1.4,1.4)+flow*.39;
        gl_FragColor=vec4(col,.54+foam*.36+flow*.14);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  water.name='I quattordici getti'
  g.root.add(water)
  return (time:number)=>{clock.value=time;water.visible=!pump.failed}
}

function fountain(g:Block,light:Lighting) {
  g.post(0,hub,0,.373,4.52,p.sea,'coat',40,true)
  g.post(0,hub,.373,.046,4.32,p.teal,'window',40)
  g.post(0,hub,.418,.016,4.314,p.ice,'lantern',40)
  for(let i=0;i<32;i++) {
    const a=TAU*i/32,b=TAU*(i+1)/32
    g.span(radial(a,4.437,.339),radial(b,4.437,.339),.461,.606,p.rose,'coat',true)
    g.span(radial(a,4.651,.324),radial(b,4.651,.324),.076,.105,p.ice,'cold')
    g.span(radial(a,4.462,.689),radial(b,4.462,.689),.626,.13,p.ivory,'coat')
    if(i%2===0) {
      const [x,,z]=radial(a,4.041,.411)
      g.post(x,z,.427,.068,.123,p.white,'cold',8)
    }
  }
  let water:(time:number)=>void=()=>{}
  g.damage.section({role:'fixture',strength:2.91,hinge:[0,.51,hub],axis:[.36,0,.87],turn:1.524,seconds:.84,material:'concrete'},()=>{
    g.post(0,hub,.394,.907,1.057,p.mint,'coat',20,true)
    g.post(0,hub,1.257,.129,1.11,p.brass,'iron',20)
    g.pipe([0,.53,hub],[0,2.52,hub],.633,p.white,'coat',16,.252)
    g.post(0,hub,1.41,1.1,.35,p.pine,'coat',14,true)
    g.pipe([0,2.25,hub],[0,2.938,hub],.27,p.brass,'iron',24,1.68)
    g.post(0,hub,2.897,.129,1.677,p.lemon,'lamp',28)
    g.post(0,hub,2.691,.307,1.29,p.brass,'iron',20,true)
    const ring=(angle:number,t:number):XYZ=>[1.49*Math.sin(t)*Math.cos(angle),4.4+1.49*Math.cos(t),hub+1.49*Math.sin(t)*Math.sin(angle)]
    for(const angle of [-.72,.94])for(let i=0;i<24;i++) {
      g.pipe(ring(angle,TAU*i/24),ring(angle,TAU*(i+1)/24),.106,p.brass,'iron',8,.106,false)
    }
    g.pipe([0,2.938,hub],[0,5.896,hub],.098,p.ivory)
    for(let j=0;j<10;j++) {
      const a=j*Math.PI/10,b=(j+1)*Math.PI/10
      g.pipe([0,4.4-.74*Math.cos(a),hub],[0,4.4-.74*Math.cos(b),hub],.741*Math.sin(a)+.002,p.lemon,'lamp',20,.741*Math.sin(b)+.002,false)
    }
    g.surface.cylinder(1.087,2.837,[0,4.421,hub])
    water=jets(g,g.damage.current)
    light.add(g,0,0,hub,9.37,9.37,0x4ad9e3)
  })
  return water
}

function clock(g:Block) {
  const x=6.481,y=11.482,z=-32.5
  const face=g.press.plate('Orologio',306,306,c=>{
    disc(c,153,153,151,'#f3dbb3')
    for(let i=0;i<60;i++) {
      c.save()
      c.translate(153,153)
      c.rotate(i*Math.PI/30)
      c.fillStyle='#164854'
      c.fillRect(i%5?-1:-3.6,-145,i%5?2.1:7.2,i%5?9:22)
      c.restore()
    }
    letter(c,'AURORA',113,79,80,14,'#923e4e')
    letter(c,'1994',134,204,38,12,'#8e735a')
    for(const [angle,length] of [[-1.34,76],[1.24,109]]) {
      c.save()
      c.translate(153,153)
      c.rotate(angle)
      c.fillStyle='#233045'
      c.fillRect(-6,-length,12,length+18)
      c.restore()
    }
    disc(c,153,153,11,'#c0443e')
  },.035)
  for(const s of [-1,1])g.pipe([x+s*1.218,y+1.44,z],anchor(x+s*1.218,z),.05,p.brass)
  g.damage.section({role:'fixture',strength:1.9,hinge:[x,y,z],axis:[1,0,0],turn:1.492,slide:[.41,-10.03,1.23],seconds:1.53},()=>{
    g.pipe([x,y,z-.317],[x,y,z+.317],2.239,p.pine,'coat',28)
    g.surface.cylinder(2.23,.636,[x,y,z],[Math.PI*.5,0,0])
    for(const s of [-1,1]){
      g.pipe([x,y,z+s*.294],[x,y,z+s*.355],2.125,p.lemon,'lamp',28)
      g.pipe([x,y,z+s*.325],[x,y,z+s*.373],2.017,p.brass,'iron',28)
      g.put(face,[x,y,z+s*.392],3.946,3.946,0xffffff,scale(east,s))
    }
  })
}

function kiosk(g:Block,x:number,z:number,light:Lighting) {
  const menu=g.press.plate('Foto tessera',228,338,(c,w,h)=>{
    c.fillStyle='#6d2240'
    c.fillRect(0,0,w,h)
    letter(c,'4 FOTO',12,13,204,46,'#fff0c1')
    for(let j=0;j<4;j++) {
      const x=15+(j%2)*104,y=72+Math.floor(j/2)*103
      c.fillStyle='#fff4d6'
      c.fillRect(x,y,94,99)
      c.fillStyle='#43838b'
      c.fillRect(x+4,y+4,86,91)
      disc(c,x+49,y+43,25,'#ffc34a')
      disc(c,x+54,y+39,3,'#201e2e')
      c.fillStyle='#ce5230'
      c.fillRect(x+63,y+47,22,10)
      c.fillStyle='#ffc34a'
      c.fillRect(x+18,y+66,58,29)
    }
    letter(c,'L.  5.000',30,288,168,34,'#ffd978')
  },.102)
  g.damage.section({role:'fixture',strength:1.9,hinge:[x+.81,0,z],axis:[0,0,1],turn:-1.375},()=>{
    g.box([2.34,2.219,1.674],[x,1.122,z],p.rose,'coat',true)
    g.box([2.46,.425,1.779],[x,2.44,z],p.plum)
    g.box([2.491,.079,1.828],[x,2.693,z],p.ice,'cold')
    g.text('FOTOTESSERA',[x,2.442,z+.914],2.132,.273,p.white)
    g.put(menu,[x-.638,1.172,z+.857],.887,1.334)
    for(let i=0;i<13;i++)g.box([.092,1.786,.107],[x-.054+.094*i,1.261,z+.87],i%2?p.teal:p.sea)
    g.box([.62,.132,.209],[x-.634,.348,z+.857],p.ink)
    light.add(g,x,0,z,4.13,3.73,0xde647f)
  })
}

export function piazza(town:Estate,light:Lighting) {
  let water:(time:number)=>void=()=>{}
  town.block('Piazza del sole',0,1.5,327,g=>{
    water=fountain(g,light)
    clock(g)
    kiosk(g,11.76,14.31,light)
    for(const [x,z,h] of [[-8.51,.19,5.08],[9.74,2.14,6.53],[10.78,23.91,5.76],[-10.644,-25.63,6.26],[-11.26,32.45,5.29],[11.68,-7.94,4.53]]) {
      g.post(x,z,0,.175,1.172,p.sea,'coat',16)
      g.pipe([x,.11,z],[x,.772,z],.917,p.clay,'coat',16,1.243)
      g.post(x,z,.744,.137,1.268,p.ivory,'coat',16)
      g.post(x,z,.882,.042,1.144,p.walnut,'timber',16)
      g.surface.cylinder(1.155,.904,[x,.452,z])
      g.damage.section({role:'palm',strength:1.97,hinge:[x,.847,z],axis:[.26,0,1],turn:Math.sign(x)*1.462,seconds:1.267},()=>{
        palm(g,[x,.859,z],h,[-Math.sign(x)*.443,0,.25])
      })
      light.add(g,x,0,z,3.5,4.2,0xf5bd69)
    }
    for(const [x,z] of [[-8.51,-1.62],[9.88,4.11],[10.69,25.89],[-10.61,-23.68],[-11.31,30.51],[11.69,-6.02]])bench(g,x,z,z<0?-1:1)
  },12)
  town.prop('trolley',[-3.61,.632,26.36],-.229)
  town.prop('cart',[-5.61,.567,27.56],.613)
  town.prop('cart',[-6.437,.558,26.821],.742)
  town.prop('auditor',[4.37,.936,23.943],2.903)
  town.prop('standee',[10.13,.955,15.46],-.339)
  town.prop('buggy',[6.63,.957,34.07])
  town.prop('duck',[-2.35,1.079,3.31],-.814)
  town.prop('melon',[2.639,.634,3.28])
  town.prop('ball',[-4.34,.647,17.41])
  town.prop('vending',[13.093,1.024,-29.46],1.979)
  return water
}
