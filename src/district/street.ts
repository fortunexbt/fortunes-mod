import { mix, plus } from '../station/build'
import type { Range } from '../station/destruction'
import type { XYZ } from '../world-contract'
import { paint as p, type Block, type Estate, letter } from './estate'
import { notice } from './paper'
import { drainage } from './utilities'

function wire(g:Block,a:XYZ,b:XYZ,drop:number,r=.021) {
  const pos=(t:number):XYZ=>plus(mix(a,b,t),[0,-drop*4*t*(1-t),0])
  for(let i=0;i<12;i++)g.pipe(pos(i/12),pos((i+1)/12),r,p.black,'rubber',5,r,false)
}

function pillar(g:Block,x:number,z:number,side:number,fine=true) {
  const foot:XYZ=[x,0,z]
  const at=(d:number,h:number,n=0):XYZ=>[x+d*side,h,z+n]
  return g.damage.section({role:'fixture',strength:1.75,hinge:at(0,.153),axis:[.68,0,.717*side],turn:1.508,seconds:1.09},()=>{
    g.pipe(at(0,.009),at(0,8.739),.196,p.slab,'cement',8,.101)
    g.surface.cylinder(.166,8.724,plus(foot,[0,4.369,0]))
    g.pipe(at(0,.073),at(0,1.233),.217,p.granite,'coat',8,.19)
    g.pipe(at(0,.93),at(0,1.136),.218,p.limestone,'coat',8,.21)
    g.pipe(at(0,8.011),at(-1.107,8.958),.066,p.metal,'iron',7)
    g.pipe(at(-1.107,8.958),at(-3.177,9.117),.064,p.metal,'iron',7)
    g.box([1.267,.237,.45],at(-3.213,9.106),p.frame,'iron')
    g.box([1.047,.113,.356],at(-3.228,8.953),p.cream,'lamp')
    g.glow(x-3.23*side,z,9.85,12.41,true)
    g.pipe(at(0,7.639),at(-1.613,8.98),.035,p.frame,'iron',6)
    if(!fine)return g.damage.current
    for(const h of [2.4,5.87,6.45,7.45])g.pipe(at(0,h),at(0,h+.093),.182,p.frame,'iron',7)
    g.pipe(at(0,.128,.234),at(0,6.461,.151),.038,p.frame,'rubber',6)
    g.box([.418,.609,.193],at(0,2.138,.235),p.green,'iron')
    g.box([.316,.234,.043],at(0,2.141,.342),p.ochre)
    g.text('380',[x,2.147,z+.375],.251,.13,p.black)
    for(const dz of [-.39,0,.39])g.post(x,z+dz,7.536,.186,.078,p.limestone,'coat',7)
    g.box([.189,.134,1.056],at(0,7.485),p.granite,'iron')
    notice(g,at(.008,1.533,.205),side<0?2:4,.236)
    return g.damage.current
  })
}

function overhead(g:Block) {
  let previous:Range['part'][]=[]
  const spans=[-31.172,-12.031,6.686,33.52,57.02]
  for(let i=0;i<spans.length;i++) {
    const z=spans[i],extent=i===4?8.115:8.451
    const anchors=[-1,1].map(s=>pillar(g,s*extent,z,s))
    g.damage.section({role:'rope',strength:.55},()=>{
      // The trolley wires use the same breakaway mount as panes in a frame.
      for(const post of [...anchors,...previous])post.panes.push(g.damage.current)
      for(const s of [-1,1]) {
        const a:XYZ=[s*extent,7.519,z],joint:XYZ=[s*1.548,6.482,z]
        wire(g,a,joint,.13)
        g.pipe(joint,plus(joint,[0,-.243,0]),.038,p.frame,'iron',5)
        g.box([.247,.126,.347],plus(joint,[0,-.257,0]),p.frame,'iron')
        if(i>0) {
          const prev=spans[i-1]
          for(const d of [-.241,.241])wire(g,[s*1.548+d,6.19,z],[s*1.548+d,6.19,prev],.189,.024)
          wire(g,[s*extent,7.612,z],[s*8.451,7.612,prev],.411+.26*(s+1),.027)
        }
      }
      wire(g,[-1.561,6.482,z],[1.561,6.482,z],.086)
      if(i===2)wire(g,[8.44,7.658,z],[14.12,8.203,1.102],1.113,.047)
      if(i===1)wire(g,[-8.462,7.686,z],[-20.13,11.131,-36.79],1.531,.044)
    })
    previous=anchors
  }
  for(const s of [-1,1])for(const z of [-55.454,-87.251,-121.78,89.41,127.71])pillar(g,s*8.402,z,s,false)
  for(const x of [-54,-21,23,48,69,101,132])pillar(g,x,32.42,x<0?-1:1,false)
}

function sign(g:Block,x:number,z:number,side:number,stop=false) {
  const plate=g.press.plate(stop?'Bridge works':'Pedestrian crossing',224,224,(c,w,h)=>{
    c.fillStyle=stop?'#b49939':'#e3e1cb'
    c.fillRect(0,0,w,h)
    c.fillStyle=stop?'#b06431':'#305d7b'
    c.fillRect(5,5,214,214)
    c.fillStyle='#eee6c9'
    c.beginPath()
    c.moveTo(112,17)
    c.lineTo(211,202)
    c.lineTo(13,202)
    c.closePath()
    c.fill()
    c.fillStyle='#242627'
    if(stop) {
      c.fillRect(103,69,18,77)
      c.fillRect(103,156,18,21)
    } else {
      c.beginPath()
      c.arc(107,83,11,0,Math.PI*2)
      c.fill()
      c.lineCap=c.lineJoin='round'
      c.lineWidth=12
      c.strokeStyle='#222321'
      for(const [x,y,a,b] of [[108,101,115,137],[108,103,87,129],[108,103,134,119],[115,137,96,164],[115,137,141,161]]) {
        c.beginPath()
        c.moveTo(x,y)
        c.lineTo(a,b)
        c.stroke()
      }
      for(let j=0;j<5;j++)c.fillRect(53+j*25,177,17,10)
    }
  },.46)
  g.damage.section({role:'fixture',strength:.93,hinge:[x,.03,z],axis:[.82,0,side*.44],turn:1.49},()=>{
    g.post(x,z,0,3.319,.046,p.slab,'iron',7,true)
    g.post(x,z,0,.312,.127,p.granite,'cement',7)
    g.box([.945,.937,.061],[x,2.86,z+.061],p.slab,'iron',true)
    g.put(plate,[x,2.86,z+.104],.909,.913)
    g.put(plate,[x,2.86,z+.023],.909,.913,0xffffff,[-1,0,0])
  })
}

export function bench(g:Block,x:number,z:number,facing=1) {
  g.damage.section({role:'fixture',strength:1.149,material:'wood',hinge:[x,.06,z],axis:[1,0,0],turn:-facing*1.557},()=>{
    for(const sign of [-1,1]) {
      const px=x+sign*.94
      for(const d of [-.196,.196])g.pipe([px,.037,z+d],[px,.468,z+d],.047,p.frame,'iron',6)
      g.span([px,.449,z-.318],[px,.449,z+.316],.127,.084,p.metal,'iron')
      g.span([px,.421,z-.187*facing],[px,.952,z-.288*facing],.06,.062,p.green,'iron')
    }
    for(let i=0;i<4;i++)g.box([2.531,.062,.117],[x,.499,z-.181+i*.128],i===1?p.brown:0x806340,'timber')
    for(let i=0;i<3;i++)g.box([2.543,.103,.057],[x,.626+i*.129,z-(.174+i*.025)*facing],i===1?p.green:0x5c6951,'timber')
    g.surface.box([2.49,.511,.524],[x,.258,z])
    g.surface.box([2.5,.394,.071],[x,.753,z-.202*facing])
  })
}

function shelter(g:Block,x:number,z:number) {
  const color=p.blue,name='Trolleybus shelter'
  for(let i=0;i<4;i++) {
    const pos=x-3.15+i*2.097
    g.breakable([.134,2.721,.157],[pos,1.365,z],'steel',color,undefined,name)
    if(i>0) {
      g.breakable([1.947,2.183,.089],[pos-1.051,1.36,z],'glass',0x719398,undefined,name)
      g.breakable([1.979,.128,.188],[pos-1.049,.229,z],'steel',color,undefined,name)
    }
  }
  for(const s of [-1,1]) {
    const px=x+s*3.145
    g.breakable([.115,2.681,.164],[px,1.34,z+1.858],'steel',color,undefined,name)
    g.breakable([.083,2.106,1.669],[px,1.38,z+.926],'glass',0x83a6a6,undefined,name)
    g.breakable([.147,.128,1.719],[px,.258,z+.935],'steel',color,undefined,name)
  }
  for(let i=0;i<3;i++)g.breakable([6.664,.152,.814],[x,2.807,z-.024+i*.826],'steel',color,[.026,0,0],name)
  bench(g,x-.547,z+.576)
  g.damage.section({role:'fixture',strength:1.022,hinge:[x+2.13,.027,z+1.91],axis:[1,0,0],turn:1.483},()=>{
    g.post(x+2.13,z+1.91,0,3.687,.064,p.frame,'iron',7,true)
    g.box([1.394,1.031,.109],[x+2.13,3.539,z+1.964],p.limestone,'iron',true)
    g.box([1.264,.552,.052],[x+2.133,3.719,z+2.022],p.blue)
    g.text('17   41',[x+2.13,3.733,z+2.061],1.077,.36,p.bone)
    g.text('НОВЫЙ ДВОР',[x+2.13,3.226,z+2.036],1.212,.159,p.blue)
    g.box([.718,.931,.111],[x+2.137,1.774,z+1.957],p.granite,'iron')
    const timetable=g.press.plate('Trolleybus timetable',217,281,(c,w,h)=>{
      c.fillStyle='#e7e2c7'
      c.fillRect(0,0,w,h)
      letter(c,'РАСПИСАНИЕ',13,17,188,23,'#212720')
      c.fillStyle='#31322f'
      for(let i=0;i<13;i++) {
        c.fillRect(16,54+i*16,187,.89)
        letter(c,`${i+6}   05   18   35   45   57`,18,58+i*16,173,9,'#29261d')
      }
    })
    g.put(timetable,[x+2.137,1.774,z+2.023],.673,.864)
  })
}

function kiosk(g:Block) {
  const x=15.561,z=12.34
  g.damage.section({role:'shed',strength:4.29,hinge:[x-1.91,.083,z],axis:[0,0,1],turn:1.507,slide:[.08,.12,.19],material:'steel'},()=>{
    g.box([4.036,2.84,2.769],[x,1.426,z],p.blue,'coat',true)
    for(const y of [.23,2.246])g.box([4.15,.152,2.823],[x,y,z],p.limestone)
    g.box([4.438,.232,3.341],[x,2.967,z+.13],p.slab,'iron',true)
    g.box([4.432,.338,.252],[x,2.754,z+1.798],p.blue)
    g.text('П Е Ч А Т Ь',[x,2.756,z+1.937],2.713,.238,p.bone)
    const display=g.press.plate('News stand',544,211,(c,w,h)=>{
      const colors=['#886444','#823e2b','#657477','#6a8055','#495962']
      const labels=['СПОРТ','ЖИЗНЬ','УТРО','НОВОСТИ','МИР']
      c.fillStyle='#252b2a'
      c.fillRect(0,0,w,h)
      for(let i=0;i<9;i++)for(let j=0;j<2;j++) {
        const k=(i+j*3)%5,x=4+60*i,y=6+j*102
        c.fillStyle='#c9c4a9'
        c.fillRect(x,y,55,94)
        c.fillStyle=colors[k]
        c.fillRect(x+3,y+3,49,12)
        c.fillRect(x+7,y+24,39,24)
        letter(c,labels[k],x+5,y+5,45,7,'#f1e4ce')
        c.fillStyle='#494234'
        for(let l=0;l<7;l++)c.fillRect(x+5,y+53+5*l,44,2)
      }
    },.93)
    g.put(display,[x,1.519,z+1.403],3.66,1.282)
    g.put(display,[x-2.034,1.5,z],2.56,1.322,0xffffff,[0,0,1])
    for(const dx of [-1.893,-.662,.62,1.894])g.box([.087,1.437,.113],[x+dx,1.501,z+1.422],p.metal,'iron')
    g.box([3.97,.106,.315],[x,.832,z+1.493],p.granite,'iron')
    for(let i=0;i<4;i++)notice(g,[x-1.64+i*.456,.544,z+1.413],i,.371)
  })
}

function curb(g:Block,x:number,a:number,b:number,flush=false) {
  const n=Math.ceil((b-a)/1.78)
  for(let i=0;i<n;i++) {
    const z=a+(i+.5)*(b-a)/n
    const h=flush?.03:.126+g.rand()*.037
    g.box([.191,h,(b-a)/n-.017],[x,h*.5-.017,z],i%4?p.slab:p.granite,'cement')
  }
  if(!flush)g.surface.box([.193,.113,b-a],[x,.056,(a+b)*.5])
}

export function street(city:Estate) {
  city.block('Street fixtures',0,0,242,g=>{
    overhead(g)
    drainage(g)
    for(const s of [-1,1]) {
      for(const [a,b] of [[-33.44,-7.422],[-4.414,3.226],[8.572,27.333]])curb(g,7.113*s,a,b,a>8)
      sign(g,7.42*s,7.654,s)
      sign(g,7.669*s,-41.557,s,true)
    }
    shelter(g,-15.86,8.691)
    kiosk(g)
    bench(g,22.591,10.122)
    bench(g,-39,18.614,-1)
    bench(g,16.01,-20.732)
    bench(g,37.318,13.474)
  },14)
  city.prop('bin',[-22.226,.758,13.229],1.5,0x655947)
  city.prop('bottle',[-16.388,.711,9.31])
  city.prop('cart',[-11.016,.561,9.465],-.31)
  city.prop('chair',[16.12,.577,15.419],-1.92)
  city.prop('vending',[15.585,.992,14.48],1.27)
  city.prop('standee',[-12.435,.967,10.223],-2.36)
  city.prop('billiards',[-12.16,.481,20.83],-.224)
  city.prop('watercooler',[6.44,.811,18.54],1.976)
}
