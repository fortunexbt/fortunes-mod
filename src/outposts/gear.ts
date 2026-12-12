import type { XYZ } from '../world-contract'
import type { Yard } from '../station/build'
import { amber, ash, coal, ink, oxide, pearl, steel } from '../station/finish'
import type { Graphics } from '../station/graphics'
import { darkOak, point, tau, teak } from './kit'

export function cableDrum(g:Yard,art:Graphics,base:XYZ) {
  const p=point(base),h=.759
  g.damage.section({role:'fixture',strength:1.55,material:'wood',hinge:p(.72,.6,0),
    axis:[0,0,1],turn:-1.84,slide:[.35,-.493,.05],seconds:.83},()=>{
    g.surface.cylinder(.758,1.14,p(0,h,0),[Math.PI*.5,0,0])
    for(const s of [-1,1]) {
      g.pipe(p(0,h,s*.47),p(0,h,s*.559),.758,teak,'timber',24)
      g.pipe(p(0,h,s*.56),p(0,h,s*.586),.235,ink,'iron',14)
      g.pipe(p(0,h,s*.582),p(0,h,s*.604),.097,coal,'rubber',12)
      for(let j=0;j<9;j++) {
        const a=tau*j/9,dx=.514*Math.sin(a),dy=.514*Math.cos(a)
        g.pipe(p(dx,h+dy,s*.556),p(dx,h+dy,s*.579),.038,darkOak,'iron',6)
      }
    }
    for(let i=0;i<15;i++) {
      const t=-.472+i*.063
      g.pipe(p(0,h,t),p(0,h,t+.059),.533,i<2?oxide:coal,'rubber',20,.537,false)
    }
    art.mark('CU–18',p(0,h+.348,.574),.43,.123,ink)
    art.mark('warning',p(0,h-.362,.574),.186,.153,0xffffff)
  })
}

export function relayCabinet(g:Yard,art:Graphics,base:XYZ) {
  const p=point(base)
  g.box([1.54,.166,.93],p(0,.063,0),ash,'cement',true)
  g.damage.section({role:'fixture',strength:1.86,hinge:p(.07,.16,.34),axis:[1,0,0],turn:1.42,seconds:.51},()=>{
    g.box([1.33,1.75,.655],p(0,1.014,0),0x637062,'coat',true)
    g.box([1.41,.148,.749],p(0,1.934,0),ink,'iron')
    g.box([1.406,.067,.71],p(0,2.035,0),ash,'iron')
    for(const s of [-1,1]) {
      const x=s*.325
      g.box([.632,1.59,.055],p(x,1.016,.356),ink,'iron')
      g.box([.604,1.54,.066],p(x,1.016,.384),s===1?0x889386:0x9ca08d)
      for(let i=0;i<8;i++)g.box([.444,.021,.033],p(x,.374+i*.051,.426),ink,'iron',false,[.21,0,0])
      g.box([.067,.224,.069],p(.077*s,1.048,.449),ink,'iron')
      g.box([.035,.148,.069],p(.077*s,1.048,.478),steel,'iron')
      for(let i=0;i<3;i++)g.box([.064,.111,.063],p(.621*s,.415+.606*i,.403),steel,'iron')
    }
    for(const d of [-.54,-.284]) {
      g.pipe(p(d,1.454,.42),p(d,1.454,.477),.105,coal,'rubber',12)
      g.pipe(p(d,1.454,.478),p(d,1.454,.482),.081,pearl,'coat',12)
      g.span(p(d,1.454,.487),p(d+.026,1.516,.487),.008,.01,oxide)
    }
    g.box([.42,.22,.049],p(.317,1.139,.429),ink)
    art.mark('HV / 04',p(.317,1.141,.462),.34,.097,amber)
    art.mark('warning',p(.321,1.511,.432),.341,.298,0xffffff)
    art.mark('#rust1',p(0,1.316,.432),1.22,.903,0xffffff)
    const hose=(t:number):XYZ=>p(-.612-.239*Math.sin(Math.PI*t),1.29-.981*t,.19-.391*t)
    for(let i=0;i<14;i++)g.pipe(hose(i/14),hose((i+1)/14),.029,coal,'rubber',6,.029,false)
  })
}
