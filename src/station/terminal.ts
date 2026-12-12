import type { XYZ } from '../world-contract'
import { bollard, guard, stairs } from './access'
import { Yard, mix, plus, scale, v, xyz } from './build'
import { amber, ash, coal, ink, navy, oxide, pearl, safety, salt, steel } from './finish'
import type { Graphics } from './graphics'

const X = 33.4, Z = -20.6

function windows(g:Yard,p:XYZ,w:number,h:number,d:number,cut:number,flare:number) {
  const {lower,upper}=g.rims(p,w,h,d,cut,flare)
  for(let i=0;i<8;i++) {
    const j=(i+1)%8
    const a=lower[i],b=lower[j],c=upper[j],e=upper[i]
    const count=Math.ceil(v(a).distanceTo(v(b))/2.13)
    for(let k=0;k<count;k++) {
      const t=k/count,u=(k+1)/count
      const pane=[mix(a,b,t),mix(a,b,u),mix(e,c,u),mix(e,c,t)]
      g.damage.section({role:'pane',strength:.68},()=>{
        g.face(pane,(k+i)%3===0?0x305b74:0x366980,'window')
        g.surface.mesh(new Float32Array(pane.flat()),new Uint32Array([0,1,2,0,2,3]))
      })
      g.span(mix(a,b,t),mix(e,c,t),.132,.155,coal,'iron',true)
    }
    const offset=xyz(v(mix(a,b,.5)).sub(v(p)).setY(0).normalize().multiplyScalar(.042))
    const strip=(h:number) => [plus(mix(a,e,h),offset),plus(mix(b,c,h),offset)] as const
    g.span(...strip(.17),.095,.097,ink,'iron')
    for(let k=0;k<5;k++) g.span(...strip(.824+k*.034),.096,.037,salt,'coat')
    if(i%2===0) {
      const [a,b]=strip(.75)
      for(let k=0;k<count;k++) g.span(mix(a,b,(k+.08)/count),mix(a,b,(k+.92)/count),.063,.055,0xaddeec,'cold')
    }
  }
}

function radio(g:Yard,x:number,base:number,z:number,h:number) {
  g.post(x,z,base,1.52,.38,ink,'iron',10)
  g.pipe([x,base+1.35,z],[x,base+h,z],.17,pearl,'coat',10,.061)
  for(let i=1;i<4;i++) {
    const yy=base+h*(.38+i*.139)
    g.span([x-.53,yy,z],[x+.54,yy,z],.088,.085,steel,'iron')
    for(const s of [-1,1]) g.post(x+s*.494,z,yy-.28,.56,.035,ink,'iron',6)
  }
  g.post(x,z,base+h-.9,.41,.098,safety,'coat',8)
  g.post(x,z,base+h,.235,.127,0xffffff,'red')
}

function trackingRadar(g:Yard) {
  const dev = new Yard(g.surface,g.breakable,g.materials)
  dev.post(0,0,0,.56,.82,oxide,'coat',16)
  dev.post(0,0,.56,.31,.64,steel,'iron',16)
  dev.box([1.54,.56,.94],[0,1.13,0],ink,'iron')
  for(const s of [-1,1]) {
    dev.span([s*.44,1.24,0],[s*2.52,1.9,0],.125,.132,steel,'iron')
    dev.span([s*.44,1.24,0],[s*.44,2.1,0],.142,.14,steel,'iron')
  }
  dev.shell([0,2.19,0],6.42,.81,.76,.17,salt)
  dev.box([6.22,.14,.82],[0,2.57,0],safety)
  dev.box([5.9,.45,.05],[0,2.17,.399],ink)
  for(let i=-21;i<=21;i++) dev.box([.046,.39,.06],[i*.133,2.17,.433],steel,'iron')
  for(const s of [-1,1]) dev.box([.36,.84,.83],[s*2.99,2.19,0],safety)
  dev.bake('Signal array')
  dev.root.position.set(X,27.53,Z)
  g.root.add(dev.root)
  return dev.root
}

function control(g:Yard,art:Graphics) {
  const x=X,z=Z
  g.damage.section({role:'core',strength:Infinity,hinge:[x-5.26,6.12,z],axis:[0,0,1],turn:1.51,slide:[-.9,.43,0],seconds:1.45},()=>{
    g.shell([x,12.21,z],10.48,12.55,11.02,1.1,pearl,'cement',-.83,true)
    g.shell([x,6.52,z],11.13,1.18,11.69,1.33,ink,'coat',0,true)
    g.shell([x,7.44,z],10.85,.68,11.45,1.14,safety,'coat')
    g.shell([x,17.92,z],9.69,1.45,10.48,.93,navy,'coat',0,true)
    for(const s of [-1,1]) {
      const lo:XYZ=[x+s*4.79,6.04,z+4.41], hi:XYZ=[x+s*4.06,17.8,z+4.04]
      g.span(lo,hi,.57,.73,pearl,'coat',true)
      g.span(plus(lo,[0,.02,.395]),plus(hi,[0,.02,.395]),.16,.11,steel,'iron')
      g.span([x+s*6.46,6.08,z-3.33],[x+s*4.5,14.7,z-2.95],1.2,1.37,pearl,'cement',true)
      for (let k=0;k<4;k++) {
        const x0=x+s*(5.32+k*.29)
        g.span([x0,7.49,z+.3],[x0-s*.61,17.68,z+.3],.153,.94,k<2?ink:safety,'coat')
      }
      const left=x+s*5.79
      for(let j=0;j<4;j++) {
        g.span([left,7.65,z-3.23+j*.5],[left-s*.48,17.55,z-3.23+j*.5],.34,.224,steel,'iron')
      }
    }
    // Oversized identity panel, standing off the cast service core.
    g.box([7.21,9.97,.56],[x,12.39,z+5.25],safety)
    g.box([6.76,.17,.145],[x,8.28,z+5.55],oxide)
    art.mark('06',[x,13.07,z+5.557],5.59,5.25,salt)
    art.mark('CONTROL',[x,9.5,z+5.56],5.51,.82,salt)
    for(const xx of [x-3.42,x+3.42]) g.box([.1,8.32,.1],[xx,12.7,z+5.56],oxide)
    for(let i=0;i<4;i++) {
      g.box([.87,8.95,.47],[x-5.19,12.51,z+1.57+i*.85],i===0?navy:ash,'coat')
      g.box([.115,8.58,.176],[x-5.68,12.52,z+1.57+i*.85],i===0?0x8de8eb:ink,i===0?'cold':'iron')
    }
    for(let i=0;i<2;i++) {
      art.mark(`#rust${2-i}`,[x-1.715+3.43*i,14.395,z+5.586],3.38,5.83,0xffffff)
    }
    for(const xx of [30.74,35.88]) {
      g.box([1.24,.26,.54],[xx,17.26,-14.86],ink,'iron')
      g.box([.95,.067,.37],[xx,17.1,-14.813],salt,'lamp')
    }
  })
  g.damage.section({role:'crown',strength:Infinity,hinge:[x,18.74,z],axis:[1,0,0],turn:.127,slide:[3.54,-10.65,2.02],seconds:1.67},()=>{
    g.shell([x,18.75,z],10.7,1.62,11.24,1.49,pearl,'coat',2.41,true)
    g.shell([x,19.65,z],16.03,.4,16.04,2.75,ink,'iron',0,true)
    g.shell([x,19.99,z],16.42,.32,16.33,2.85,salt,'coat')
    g.shell([x,20.23,z],15.51,.29,15.46,2.21,navy,'coat',0,true)
    g.shell([x,20.897,z],4.49,1.04,3.98,.77,steel,'coat',0,true)
    g.shell([x,21.5,z],4.92,.17,4.24,.82,ink,'coat')
    g.post(x,z,21.591,.063,1.61,0x7feff4,'cold',32)
    g.post(x,z,21.66,.05,1.52,0x255563,'window',32)
    for(const dir of [-1,1]) {
      const oz=z+dir*4.86
      g.box([7.98,1.04,1.12],[x,20.9,oz],ink,'coat',true)
      g.box([8.18,.096,1.29],[x,21.47,oz],ash,'coat')
      for(let j=-2;j<=2;j++) {
        const xx=x+j*1.52
        g.box([1.37,.78,.111],[xx,22.03,oz],coal,'iron')
        g.box([.138,.244,.092],[xx,21.581,oz],steel,'iron')
        g.box([1.24,.68,.069],[xx,22.02,oz-dir*.067],j%2?0x236e7c:0x2a6088,'cold')
        g.box([.81,.045,.36],[xx,21.529,oz-dir*.36],navy,'rubber')
      }
      g.box([9.07,.15,.41],[x,24.086,z+dir*3.13],ink,'coat')
      g.box([8.71,.095,.33],[x,23.983,z+dir*3.13],salt,'lamp')
    }
    windows(g,[x,22.26,z],13.87,3.98,13.84,2.21,1.17)
    g.shell([x,24.27,z],17.39,.31,17.38,3.07,navy,'iron',0,true)
    g.shell([x,24.64,z],17.87,.52,17.79,3.21,salt,'coat')
    g.shell([x,25.15,z],17.39,.59,17.37,3.11,safety,'coat',-.32,true)
    g.shell([x,25.62,z],16.82,.38,16.83,2.92,pearl,'coat',-.61)
    g.shell([x,26.24,z],10.89,.94,10.51,1.61,ash,'coat',0,true)
    g.shell([x,26.81,z],11.27,.38,10.9,1.79,navy,'iron')
    g.post(x,z,26.99,.56,1.57,steel,'iron',24)
    for(let i=0;i<4;i++) {
      const xx=x+(i%2===0?4.8:-4.8),zz=z+(i<2?4:-4)
      if(i===1||i===2) radio(g,xx,26.99,zz,i===2?6.28:3.37)
      else {
        g.post(xx,zz,27,.56,.71,ink,'iron',12)
        g.post(xx,zz,27.55,.18,.56,0xffffff,'red',12)
      }
    }
    for(const s of [-1,1]) {
      guard(g,[x-4.84,27,z+s*4.71],[x+4.84,27,z+s*4.71],steel,false)
      const a:XYZ=[x+s*3.86,17.2,z+4.1]
      g.span(a,[x+s*5.22,19.61,z+7.13],.68,.78,ink,'iron')
      g.span(plus(a,[0,0,.1]),[x+s*5.22,19.61,z+7.27],.24,.91,amber)
    }
  })
  return trackingRadar(g)
}

function shutter(g:Yard,art:Graphics,x:number,z:number,width:number,n:number) {
  g.box([width,5,.3],[x,2.5,z],navy,'iron',true)
  g.box([width-.64,4.35,.15],[x,2.175,z+.174],steel,'coat')
  for(let i=0;i<=20;i++) g.box([width-.61,.032,.036],[x,.15+i*.206,z+.258],ink,'iron')
  g.box([width-.63,.74,.042],[x,2.85,z+.273],safety)
  for(let i=-1;i<=1;i++) {
    const xx=x+i*width*.248
    g.box([width*.212,.47,.057],[xx,2.85,z+.304],coal,'rubber')
    g.box([width*.19,.39,.057],[xx,2.85,z+.315],0x3d6471,'window')
  }
  for(const s of [-1,1]) {
    g.box([.29,4.46,.38],[x+s*(width*.5-.151),2.23,z+.274],ink,'iron')
    g.box([.13,1.25,.04],[x+s*(width*.5-.151),.84,z+.486],amber)
  }
  g.box([width,.51,.51],[x,4.62,z+.27],ash)
  g.box([width*.76,.083,.086],[x,4.35,z+.408],salt,'lamp')
  art.mark(`B–0${n}`,[x,1.33,z+.289],1.85,.72,salt)
  art.mark('hazard',[x,.16,z+.303],width-.74,.2,0xffffff)
  art.mark('#rust1',[x,3.54,z+.288],width-.77,1.58,0xffffff)
  art.mark('#damp',[x,.52,z+.315],width-.76,1.01,0xffffff)
}

function glassFront(g:Yard,art:Graphics) {
  const x=32.55,z=-6.06
  // These panes, framing and lintels can be driven through. The fixed bulkhead
  // behind the shop sits far enough back to form a usable interior.
  for(let j=0;j<2;j++) {
    const xc=x-2.19+j*4.38
    const key=`Observation bay ${j+1}`
    for(const s of [-1,1]) {
      g.breakable([.134,4.97,.19],[xc+s*2.115,2.49,z],'steel',navy,undefined,key)
      g.breakable([1.981,3.45,.12],[xc+s*1.024,1.749,z],'glass',0x66abbc,undefined,key)
      g.breakable([1.981,1.26,.12],[xc+s*1.024,4.293,z],'glass',0x8fc7ce,undefined,key)
    }
    g.breakable([4.081,.127,.201],[xc,3.571,z],'steel',ink,undefined,key)
    g.breakable([.058,4.94,.165],[xc,2.48,z+.151],'steel',steel,undefined,key)
    g.breakable([4.378,.217,.282],[xc,5.093,z],'steel',ash,undefined,key)
  }
  g.box([9.11,5.45,.42],[x,2.73,-13.21],ink,'coat',true)
  g.box([8.96,2.47,.12],[x,3.08,-12.94],pearl,'coat')
  art.mark('//',[x-2.79,3.08,-12.864],1.75,1.2,safety)
  art.mark('TEST   WORKS',[x+1.04,3.09,-12.864],5.31,.82,ink)
  g.box([4.63,1.08,1.45],[x+.93,.54,-10.67],steel,'iron',true)
  g.box([4.89,.138,1.54],[x+.93,1.145,-10.67],pearl)
  for(let i=-1;i<=1;i++) {
    g.box([1.05,.64,.14],[x+.94+i*1.32,1.78,-10.64],navy,'iron')
    g.box([.93,.53,.022],[x+.94+i*1.32,1.79,-10.554],0x276281,'cold')
    g.box([.127,.37,.11],[x+.94+i*1.32,1.332,-10.64],ink)
  }
  for(const xx of [28.02,37.08]) g.box([.26,5.41,7.42],[xx,2.704,-9.6],ash,'cement',true)
}

// The conduit continues behind the exposed boxes and wraps over the drive
// aisle. Each slack run hangs from a pair of steel brackets under the fascia.
function serviceRun(g:Yard,art:Graphics) {
  const x=18.38,z=-5.705
  g.box([1.51,.789,.088],[x,2.35,z+.055],steel,'iron')
  art.mark('@days',[x,2.35,z+.11],1.46,.74,0xffffff)
  for(const [a,b] of [[-30.58,-17.64],[-17.64,-6.43]]) {
    for(let wire=0;wire<4;wire++) {
      const px=17.77+.11*wire
      const pt=(t:number):XYZ=>[px,4.78-(.36+wire*.187)*4*t*(1-t),a+(b-a)*t]
      for(let j=0;j<20;j++)g.pipe(pt(j/20),pt((j+1)/20),wire<2?.046:.029,wire===1?oxide:coal,'rubber',6,wire<2?.046:.029,false)
    }
    g.box([.91,.094,.24],[17.94,4.72,a],ink,'iron')
    for(let k=0;k<2;k++) {
      g.pipe([17.64+k*.19,4.953,a],[17.64+k*.19,4.953,b],.067,k===0?steel:oxide,'iron')
    }
    for(let i=1;i<=5;i++) {
      const zz=a+i*(b-a)/6
      g.box([.52,.083,.15],[17.71,4.862,zz],steel,'iron')
      g.pipe([17.49,4.88,zz],[17.49,5.24,zz],.025,ink,'iron',6)
    }
  }
  for(const zz of [-6.43,-17.64,-30.58]) {
    const xx=17.69
    for(const dx of [-.205,-.056,.11]) {
      g.pipe([xx,1.94,zz+dx],[xx,4.72,zz+dx],.046,steel,'iron',8)
      for(let i=0;i<3;i++)g.pipe([xx,2.2+i*.99,zz+dx],[xx,2.26+i*.99,zz+dx],.067,ink,'iron',8)
    }
    g.box([.263,.77,.741],[xx,1.742,zz],ink,'iron')
    g.box([.048,.718,.692],[xx-.147,1.742,zz],ash)
    art.west('warning',[xx-.184,1.823,zz],.29,.253,0xffffff)
    for(let k=-1;k<=1;k++)g.box([.069,.026,.389],[xx-.163,1.51+k*.048,zz],ink,'iron')
    const pt=(t:number):XYZ=>[xx-.05-.12*Math.sin(Math.PI*t),1.37-.57*Math.sin(Math.PI*t),zz-.19+.38*t]
    for(let i=0;i<10;i++)g.pipe(pt(i/10),pt((i+1)/10),.028,coal,'rubber',6,.028,false)
  }
  // Old rubber hose rolled around a reel beneath the stair landing.
  const hub:XYZ=[17.43,1.85,-17.16]
  g.pipe([17.52,1.85,-17.16],[17.97,1.85,-17.16],.21,oxide,'iron',14)
  for(let n=0;n<3;n++) {
    const pt=(t:number):XYZ=>plus(hub,[-.008*n,.328*Math.cos(t),.322*Math.sin(t)+n*.023])
    for(let k=0;k<16;k++)g.pipe(pt(k*Math.PI/8),pt((k+1)*Math.PI/8),.044,coal,'rubber',7,.044,false)
    hub[0]+=.09
  }
  g.pipe([17.434,1.925,-16.852],[17.37,.367,-16.754],.04,coal,'rubber')
  g.pipe([17.37,.367,-16.754],[17.353,.266,-16.708],.056,amber,'iron')
}

function garage(g:Yard,art:Graphics) {
  g.shell([31.5,5.68,-18.5],29,.86,27,1.6,pearl,'cement',0,true)
  g.shell([31.5,5.27,-18.5],28.99,.2,26.98,1.6,navy,'iron')
  g.shell([31.5,6.13,-18.5],29.27,.28,27.27,1.69,ink,'iron',0,true)
  g.box([25.84,1.54,.55],[31.49,5.72,-5.22],ink,'coat',true)
  g.box([10.01,1.51,.125],[23.59,5.72,-4.88],safety)
  art.mark('//',[19.99,5.725,-4.801],1.8,.93,salt)
  art.mark('TEST   WORKS',[24.48,5.725,-4.801],6.74,.84,salt)
  art.mark('#rust0',[23.59,5.72,-4.79],9.98,1.46,0xffffff)
  art.west('#rust1',[16.992,5.67,-12.1],9.39,.54,0xffffff)
  art.west('#rust2',[16.992,5.67,-24.26],10.07,.54,0xffffff)
  art.mark('OBSERVATION',[32.47,5.76,-4.932],6.27,.66,salt)
  art.mark('03',[41.42,5.74,-4.932],1.43,.93,amber)
  art.west('TUMBLE   BAY',[16.957,5.716,-15.86],8.41,.63,ink)
  art.west('//',[16.957,5.716,-21.42],1.47,.66,safety)
  for(const xx of [18.38,27.86,37.24,44.63]) {
    const zs=xx===18.38?[-6.43,-17.64,-30.58]:[-6.43,-30.58]
    for(const zz of zs) {
      g.shell([xx,2.685,zz],1.19,5.37,1.45,.18,pearl,'cement',0,true)
      g.shell([xx,.63,zz],1.31,1.26,1.57,.22,navy,'coat')
      g.shell([xx,1.02,zz],1.339,.24,1.59,.23,amber)
      g.shell([xx,4.81,zz],1.22,.57,1.48,.18,steel,'coat',.24)
      g.box([.087,2.64,.18],[xx-.607,2.94,zz+.31],steel,'iron')
      if(zz!==-30.58)art.mark('#rust2',[xx,3.52,zz+.737],.813,2.05,0xffffff)
      art.west('#rust0',[xx-.605,3.32,zz],1.02,2.41,0xffffff)
      art.west('#damp',[xx-.604,1.58,zz],1.04,.68,0xffffff)
    }
  }
  for(let i=0;i<5;i++) {
    const zz=-8.08-i*5.24
    g.box([26.02,.37,.38],[31.49,5.063,zz],ink,'iron')
    for(const x of [22.96,32,41]) {
      g.box([4.39,.17,.42],[x,4.862,zz],steel,'iron')
      g.box([4.1,.07,.29],[x,4.749,zz],salt,'lamp')
    }
  }
  for(const xx of [20.73,25.19]) {
    g.pipe([xx,4.806,-30.55],[xx,4.806,-6.59],.092,safety,'coat',10)
    for(let j=0;j<5;j++) g.pipe([xx,4.806,-30+j*5.24],[xx,4.806,-29.76+j*5.24],.125,steel,'iron',10)
  }
  for(let i=0;i<4;i++) {
    const zz=-10-i*5.96
    art.ground('arrow',23,zz,2.54,1.5,pearl)
  }
  g.box([10.63,5.33,13.87],[33.4,2.665,-20.71],pearl,'cement',true)
  g.box([7.92,5.36,8.2],[41.06,2.68,-10.38],ash,'cement',true)
  g.box([6.68,5.36,13.98],[41.51,2.68,-20.72],ink,'coat',true)
  shutter(g,art,40.95,-5.99,6.22,3)
  for(let i=0;i<7;i++) {
    const z=-14.84-i*1.92
    g.box([.12,3.68,1.74],[28.03,2.44,z],ink,'coat')
    g.box([.13,3.39,1.5],[27.978,2.44,z],i===3?safety:steel,'coat')
    for(let j=0;j<12;j++) g.box([.12,.059,1.32],[27.88,1.21+j*.22,z],navy,'iron')
  }
  for(let i=0;i<16;i++) g.box([.18,4.47,.24],[44.92,2.63,-12.41-i*.9],steel,'iron')
  for(const x of [28.59,36.57,38.04,43.98]) bollard(g,x,-4.1)
  glassFront(g,art)
  serviceRun(g,art)
  guard(g,[18.55,6.24,-5.37],[28.1,6.24,-5.37],amber)
  guard(g,[37.22,6.24,-5.37],[44.54,6.24,-5.37],amber)
  guard(g,[45.78,6.19,-30.2],[45.78,6.19,-6.44],steel)
  guard(g,[27,6.19,-31.79],[44.61,6.19,-31.79],steel)
  guard(g,[17.31,6.19,-30.5],[17.31,6.19,-23.48],steel)
  stairs(g,[15.21,0,-8.17],[15.21,6.13,-20.63],2.65)
  g.box([3.78,.44,3.38],[15.39,5.91,-22.32],steel,'iron',true)
  guard(g,[13.61,6.13,-20.56],[13.61,6.13,-23.92])
  guard(g,[13.61,6.13,-23.92],[17.11,6.13,-23.92])
  for (const z of [-20.95,-23.58]) g.post(14.03,z,0,5.72,.167,ink,'iron',10,true)
  // North access has a full-width driveable incline, aligned to the roof.
  const a:XYZ=[22.31,0,-48.9],b:XYZ=[22.31,6.19,-31.81]
  const norm=xyz(v([0,b[2]-a[2],-b[1]]).normalize())
  const lower=scale(norm,-.205)
  g.span(plus(a,lower),plus(b,lower),8.33,.41,ash,'cement',true)
  for(const s of [-1,1]) {
    const off:XYZ=[s*3.94,0,0]
    g.span(plus(a,off),plus(b,off),.26,.057,amber)
    for(let k=1;k<=4;k++) {
      const [x,y,z]=mix(plus(a,off),plus(b,off),k/5)
      g.box([.43,y-.38,.45],[x,(y-.38)/2,z],steel,'iron',true)
    }
  }
  const forward=xyz(v(b).sub(v(a)).normalize())
  for(let j=0;j<5;j++) art.mark('arrow',plus(mix(a,b,.14+j*.18),scale(norm,.012)),4.25,1.55,j===0?amber:salt,[-1,0,0],forward)
}

function platformLift(g:Yard,art:Graphics) {
  const x=42.32,z=-23.75
  g.box([4.66,.25,6.51],[x,6.245,z],ink,'iron',true)
  g.damage.section({role:'lift',strength:3.33,slide:[0,-2.36,0],seconds:.72},()=>{
    g.box([4.96,.29,6.72],[x,8.935,z],amber,'coat',true)
    g.box([4.83,.116,6.56],[x,9.131,z],steel,'iron',true)
    art.mark('hazard',[x,8.937,z+3.375],4.49,.252,0xffffff)
    for(const side of [-1,1]) {
      g.damage.section({role:'jack',strength:1.97},()=>{
        for(const dir of [-1,1]) {
          for(let k=0;k<2;k++) {
            const xx=x+side*(1.73+.119*dir)
            const y=6.37+1.23*k
            g.span([xx,y,z+dir*2.4],[xx,y+1.23,z-dir*2.4],.207,.235,safety,'coat',true)
            g.pipe([xx-.18,y+.61,z],[xx+.18,y+.61,z],.208,navy,'iron',12)
          }
        }
      })
      guard(g,[x+side*2.33,9.19,z-3.16],[x+side*2.33,9.19,z+3.17],amber)
    }
    guard(g,[x-2.33,9.19,z-3.16],[x+2.33,9.19,z-3.16],amber)
  })
  stairs(g,[42.31,6.12,-14.29],[42.31,9.19,-20.44],2.1)
}

export function terminal(g:Yard,art:Graphics) {
  garage(g,art)
  platformLift(g,art)
  return control(g,art)
}
