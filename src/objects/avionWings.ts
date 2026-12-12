import type { Group } from 'three'
import { type P, half, sides } from './kit'
import { type Skin, alloy, brass, dark, hero, light, paint, steel, zinc } from './surfaces'
import { Airframe, blue, gold, linen, stripe } from './avionFinish'

const chord=[0,.012,.044,.105,.199,.325,.474,.627,.775,.883,.967,1]
const cable=steel(0x69767a),tape=paint(0xe4c999)
const stations=(start:number,end:number,count:number)=>Array.from({length:count+1},(_,i)=>start+(end-start)*i/count)

function wing(k:Airframe,root:Group,s:number,upper:boolean){
  const halfSpan=upper?4.77:4.08,hinge=.775
  const at=(x:number,t:number,side=1,lift=0):P=>{
    const clip=Math.max(0,1-(halfSpan-x)/.58)
    const cut=upper?.325*Math.max(0,1-x/.7)**2:0
    const width=((upper?1.528:1.393)-cut-x*.022)*Math.sqrt(1-.999*clip**2)
    const z=(upper?-.641:-.382)+x*.042-cut*.5+width*(t-.5)
    const thickness=.55*width*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4)
    const sag=Math.sin(Math.PI*x/.29)**2*.005
    const y=(upper?1.309:-.302)+x*(upper?.035:.041)+.104*t*(1-t)*width
    return [s*x,y+side*(thickness+.004-sag*4*t*(1-t)+lift),z]
  }
  const flap=new Airframe()
  const fabric=(frame:Airframe,xs:number[],ts:number[],skin:Skin)=>{
    for(const d of sides)frame.sheet(skin,xs.map(x=>ts.map(t=>at(x,t,d))),s*d<0)
    for(const t of [ts[0],ts[ts.length-1]])
      frame.sheet(skin,xs.map(x=>[at(x,t,-1),at(x,t)]),s*(t-.5)>0)
  }
  const stripes:[number,Skin][]=[[0,linen],[2.03,linen],[halfSpan-1.11,hero],[halfSpan-.92,stripe],
    [halfSpan-.84,hero],[halfSpan-.66,linen],[halfSpan-.535,blue],[halfSpan-.486,hero],[halfSpan,hero]]
  for(let i=0;i<stripes.length-1;i++){
    const [a,skin]=stripes[i],b=stripes[i+1][0]
    const xs=stations(a,b,b===halfSpan?10:Math.ceil((b-a)/.145))
    if(upper&&a>=2.03&&b<=halfSpan-.535){
      fabric(k,xs,chord.slice(0,9),skin)
      fabric(flap,xs,[hinge+.009,...chord.slice(9)],skin)
      if(a===2.03||b===halfSpan-.535){
        const x=a===2.03?a:b
        flap.sheet(tape,chord.slice(8).map(t=>[at(x,t,-1),at(x,t)]),s*(a===2.03?-1:1)<0)
      }
    }else fabric(k,xs,chord,skin)
  }
  const tip=chord.map(t=>[at(halfSpan,t,-1),at(halfSpan,t)])
  k.sheet(hero,tip,s<0)
  for(let i=1;i*.29<halfSpan-1.13;i++){
    const x=i*.29
    const tapeAt=(u:number,t:number)=>at(u,t,1,.0024)
    k.sheet(tape,[x-.009,x+.009].map(u=>chord.slice(1,upper&&x>2?9:11).map(t=>tapeAt(u,t))),s<0)
    if(i%2===0)k.pole(alloy,at(x,.662,1,.002),at(x,.674,1,.002),.004,.004,5)
  }
  if(upper){
    const xs=stations(.545,3.56,24),ts=stations(.198,.718,8)
    k.sheet(stripe,xs.map(x=>ts.map(t=>at(x,t,1,.007))),s<0,s<0?'posta':'lenta',
      (i,j)=>[s>0?i/24:1-i/24,1-j/8])
    const pivot=at(3.12,hinge)
    for(const x of [2.28,3.14,4.027]){
      const p=at(x,hinge,1,.008)
      k.pole(dark,[p[0]-.042,p[1],p[2]],[p[0]+.042,p[1],p[2]],.012,.012,7)
      flap.box(brass,[p[0],p[1]-.003,p[2]+.051],[.036,.016,.081])
    }
    const lamp=at(halfSpan-.027,.395)
    k.orb(dark,lamp,[.062,.039,.096],undefined,10)
    k.orb(light(s<0?0xd92316:0x00d983),[lamp[0]+s*.035,lamp[1]+.012,lamp[2]-.028],[.043,.032,.066],undefined,10)
    root.add(flap.part(s<0?'aileronL':'aileronR',pivot))
  }else{
    for(const x of [.675,.996,1.321]){
      k.sheet(blue,[x,x+.286].map(u=>chord.slice(3,10).map(t=>at(u,t,1,.008))),s<0)
      for(let j=0;j<7;j++){
        const a=at(x+.034,.221+j*.091,1,.013),b=at(x+.249,.221+j*.091,1,.013)
        k.pole(zinc,a,b,.006,.006,5)
      }
    }
  }
}

function wires(k:Airframe,s:number){
  const line=(a:P,b:P,thick=false)=>{
    k.pole(cable,a,b,thick?.009:.006,undefined,5)
    for(const [x,y,z,t] of [[...a,.057],[...b,.943]]){
      const p:P=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
      k.pole(brass,[x,y,z],p,.014,.011,7)
    }
  }
  for(const z of [-1.019,-.098]){
    const a:P=[s*.401,.28,z+.178],b:P=[s*.817,1.327,z]
    k.pole(blue,a,b,.033,.031,10)
    k.pole(brass,a,[s*.447,.398,z+.157],.041,.039,9)
    const high:P=[s*3.153,1.421,z+.105],low:P=[s*2.821,-.14,z+.423]
    k.pole(blue,low,high,.041,.039,10)
    k.pole(gold,[low[0],low[1],low[2]],[s*2.849,-.016,z+.397],.044,.044,9)
    k.pole(zinc,high,[s*3.12,1.26,z+.138],.044,.043,9)
    line([s*.389,-.303,z+.379],high,true)
    line(b,low)
    if(z<-.5)line([s*.422,-.295,z+.441],[high[0],high[1],high[2]+.067])
  }
  line([s*2.821,-.14,-.592],[s*3.153,1.421,.003])
  line([s*2.821,-.14,.321],[s*3.153,1.421,-.914])
  k.pole(blue,[s*.399,.233,-1.524],[s*.824,1.325,-1.013],.028,.027,9)
  k.pole(blue,[s*.401,.213,-.302],[s*.825,1.326,-1.016],.028,.027,9)
  k.pole(cable,[s*.339,.285,.943],[s*1.251,.13,2.964],.006,.006,6)
  line([s*1.236,.118,2.901],[s*.044,.782,2.905])
}

function tail(k:Airframe,root:Group){
  const rudder=new Airframe(),elevator=new Airframe()
  for(const s of sides){
    const edge=(x:number,t:number,d:number):P=>{
      const a=Math.sqrt(Math.max(.003,1-(x/1.53)**2))
      return [s*x,.126+d*(.015+.044*a*(1-t)),2.995-.637*a*(1-t)+.058*x]
    }
    const xs=stations(0,1.53,17)
    for(const d of sides){
      const fore=xs.map(x=>[edge(x,0,d),edge(x,1,d)])
      k.sheet(linen,fore,s*d<0)
      const aft=xs.map(x=>{
        const p=edge(x,1,d)
        p[2]+=.014
        return [p,[p[0],p[1],p[2]+.513*Math.sqrt(Math.max(.002,1-(x/1.53)**2))] as P]
      })
      elevator.sheet(hero,aft,s*d<0)
      for(let i=0;i<2;i++){
        const a=.883+i*.196
        k.sheet(hero,[a,a+.112].map(x=>[edge(x,0,d),edge(x,1,d)].map(([x,y,z])=>[x,y+d*.004,z])),s*d<0)
      }
    }
    k.sheet(linen,xs.map(x=>[edge(x,0,-1),edge(x,0,1)]),s<0)
    k.path(stripe,xs.map(x=>edge(x,0,0)),.016,25,7)
    k.pole(dark,[s*.144,-.203,2.58],[s*1.18,.091,2.883],.021,.018,8)
    k.pole(zinc,[s*.426,.115,3.014],[s*1.224,.115,3.043],.023,.024,8)
    const fin=(z:number,y:number):P=>[s*.042,y,z]
    const arc:P[]=[fin(2.28,.157),fin(2.491,.567),fin(2.655,.881),fin(2.84,1.024),fin(3.062,1.044)]
    k.sheet(stripe,arc.map(p=>[fin(p[2],.126),p]),s<0)
    k.path(hero,arc,.047,16,8)
    const hinges=stations(.009,1.043,14)
    const back=hinges.map(y=>3.077+.464*Math.sqrt(Math.max(.001,1-((y-.519)/.526)**2)))
    rudder.sheet(hero,hinges.map((y,i)=>[fin(3.081,y),fin(back[i],y)]),s>0)
    rudder.sheet(hero,hinges.map((y,i)=>[fin(back[i],y),[0,y,back[i]] as P]),s>0)
    rudder.sign('serial',[s*.046,.591,3.28],.379,.421,[0,s*half,0])
    k.pole(alloy,[s*.041,.031,3.073],[s*.041,1.012,3.073],.013,.013,6)
    for(const y of [.209,.832])k.pole(brass,[s*.04,y,3.073],[s*.04,y+.067,3.073],.021,.021,7)
  }
  k.pole(stripe,[0,.991,2.876],[0,1.127,2.876],.018)
  k.orb(light(0xffe6bf),[0,1.132,2.876],[.031,.033,.03],undefined,10)
  root.add(elevator.part('elevator',[0,.126,3.051]),rudder.part('rudder',[0,0,3.074]))
}

export function wings(k:Airframe,root:Group){
  for(const s of sides){
    wing(k,root,s,true)
    wing(k,root,s,false)
    wires(k,s)
  }
  tail(k,root)
}
