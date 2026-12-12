import { type Item, parts } from '../sim/catalog'
import { masonry } from '../sim/construction'
import { half, Kit, type P, sides } from './kit'
import { type Skin, brass, dark, hero, paint, rand, steel, zinc } from './surfaces'

const green=0x31716d
const oxide:Skin=['oxidized',0x51382f]
const rivet=steel(0xa6a292)
const coal=steel(0x283237)
const ochre=paint(0xffbe47)
const stone=paint(0xdac7a7)
const brick=paint(0xa3543c)
const bolts=(k:Kit,x:number,y:number,d:number)=>{
  for(const s of sides)k.pole(rivet,[x,y,s*(d-.009)],[x,y,s*d],.017,.016,6)
}

function deck(k:Kit,size:number){
  const edge=size/2
  // Reclaimed planks sit in a steel tray. Underside joists stay visible
  // when this deck becomes the ceiling of the room below.
  const planks=size*4
  const pine:Skin=['pine',null]
  k.box(coal,[0,.02,0],[size-.04,.026,size-.04])
  for(let i=0;i<planks;i++){
    const z=(i+.5-planks/2)*.25
    k.box(pine,[0,.08,z],[size-.102,.09,.243],.003)
    for(const s of sides){
      const x=s*(edge-.17)
      k.box(oxide,[x,.1245,z],[.02,.002,.021])
    }
  }
  for(const s of sides){
    for(const a of [0,half])k.frame([0,0,0],[0,a,0],()=>{
      k.box(dark,[0,-.013,s*(edge-.035)],[size-.025,.202,.045])
      k.box(paint(green),[0,.094,s*(edge-.025)],[size-.002,.058,.05],.006)
      k.box(oxide,[0,-.103,s*(edge-.049)],[size-.015,.044,.095],.004)
      for(let j=0;j<size;j++)k.box(rivet,[j+.5-edge,-.012,s*(edge-.012)],[.044,.044,.024])
    })
  }
  for(let i=1;i<size;i++){
    const x=i-edge
    k.box(oxide,[x,-.045,0],[.041,.124,size-.16])
    k.box(dark,[x,-.109,0],[.15,.032,size-.16],.004)
  }
}

function girder(k:Kit,post:boolean){
  const len=post?2.75:3,w=post?.5:.25
  const end=len/2
  k.frame([0,0,0],[0,0,post?half:0],()=>{
    k.box(hero,[0,0,0],[len-.03,w-.058,.07],.006)
    for(const s of sides){
      k.box(hero,[0,s*(w/2-.022),0],[len-.02,.044,.44],.006)
      k.box(oxide,[s*(end-.015),0,0],[.03,w,.5],.004)
      k.box(hero,[s*(end-.065),0,0],[.068,w-.09,.376],.005)
      for(const row of sides){
        const x=s*(end-.174)
        k.box(dark,[x,0,row*.043],[.23,w-.09,.02])
        k.box(ochre,[x,0,row*.057],[.042,w-.092,.01])
      }
      for(const n of sides)bolts(k,s*(end-.24),n*(w/2-.071),.061)
      if(post){
        for(const z of sides){
          k.box(ochre,[s*(end-.278),z*.23,0],[.081,.04,.447])
          k.box(oxide,[s*(end-.355),z*.23,0],[.037,.04,.447])
        }
      }
    }
  })
}

function brickwork(k:Kit,id:Item){
  const rng=rand(709)
  const blocks=masonry(id)??[{at:[0,0,0] as P,size:parts[id].size}]
  for(const {at:[x,y,z],size:[w,h,d]} of blocks){
    if(w<.1){
      k.box(hero,[x,y,z],[w,h,d],.007)
      continue
    }
    k.box(stone,[x,y,z],[w,h,d-.054],.003)
    const rows=Math.max(1,Math.round(h/.148))
    const row=h/rows
    for(let j=0;j<rows;j++){
      const u=y+(j+.5)*row-h/2
      const cols=Math.max(1,Math.round(w/.38))
      const step=w/cols
      for(let i=0;i<cols+j%2;i++){
        const a=Math.max(0,i-.5*(j%2)),b=Math.min(cols,i+1-.5*(j%2))
        const col=rng()<.22?paint(0x904737):rng()<.28?paint(0xc16e4e):brick
        k.box(col,[x+(a+b)*step/2-w/2,u,z],[step*(b-a)-.009,row-.009,d-.04])
      }
    }
  }
  if(id==='bayWindow'){
    k.box(dark,[0,-.96,.113],[1.09,.432,.019],.008)
    k.label('unit',[0,-.96,.124],1.034,.388,[0,0,0])
    for(const x of [-.516,.516])for(const y of [-.793,-1.127])bolts(k,x,y,.125)
  }
  for(const s of sides){
    k.box(hero,[0,1.31,s*.113],[3,.13,.024],.003)
    k.box(stone,[0,1.212,s*.114],[2.99,.051,.021])
    if(id==='bayWindow'){
      for(const y of [-.54,1.043])k.box(hero,[0,y,s*.112],[2.61,.083,.026],.005)
      for(const side of sides)k.box(hero,[side*1.229,.25,s*.107],[.062,1.54,.034],.004)
      k.box(stone,[0,-.62,s*.108],[2.694,.069,.034],.004)
    }else if(id==='bayArch'){
      for(const side of sides){
        k.box(hero,[side*.793,-.25,s*.112],[.085,2.25,.026],.004)
        k.box(oxide,[side*.793,-1.23,s*.119],[.089,.289,.012])
      }
      k.box(hero,[0,.933,s*.111],[1.82,.116,.028],.005)
      k.box(ochre,[0,1.112,s*.111],[.476,.131,.028],.004)
      for(const x of [-.165,-.055,.055,.165])k.box(coal,[x,1.112,s*.122],[.045,.13,.006],0,[0,0,-.41])
    }else{
      k.box(hero,[0,-1.244,s*.112],[3,.235,.026])
      k.box(stone,[0,-1.084,s*.113],[3,.076,.024])
    }
  }
}

function door(k:Kit){
  k.box(hero,[0,0,0],[1.46,2.19,.079],.009)
  for(const s of sides){
    for(const x of [-.635,.635])k.box(hero,[x,0,s*.044],[.107,2.133,.028],.006)
    for(const y of [-.97,.012,.97])k.box(hero,[0,y,s*.044],[1.346,.105,.029],.006)
    k.box(coal,[0,.635,s*.046],[.73,.337,.019],.01)
    for(let j=0;j<5;j++)k.box(dark,[0,.515+j*.058,s*.058],[.686,.032,.039],0,[s*.33,0,0])
    k.box(zinc,[0,-.917,s*.06],[1.31,.246,.019],.005)
    k.box(ochre,[.561,-.007,s*.061],[.132,.326,.029],.008)
    k.box(coal,[.483,.039,s*.082],[.236,.042,.026],.009)
    k.box(brass,[.559,-.079,s*.074],[.041,.067,.017],.01)
    for(const y of [-.76,.76]){
      k.box(oxide,[-.612,y,s*.058],[.23,.128,.037],.006)
      k.pole(brass,[-.706,y-.099,s*.053],[-.706,y+.099,s*.053],.024,.024,8)
    }
  }
  for(const x of [-.587,0,.587])for(const y of [-1.004,-.837])bolts(k,x,y,.078)
}

function rail(k:Kit){
  for(const x of [-.78,0,.78]){
    k.box(hero,[x,-.015,0],[.069,.95,.07],.006)
    k.box(oxide,[x,-.466,0],[.186,.068,.25],.006)
    k.box(ochre,[x,.37,0],[.083,.078,.084])
  }
  k.box(hero,[0,-.394,0],[1.746,.164,.035],.005)
  for(const y of [-.065,.461])k.pole(y>0?ochre:hero,[-.875,y,0],[.875,y,0],.039,.039,8)
}

function stairs(k:Kit){
  const angle=Math.atan(.75)
  const count=16,step=4/count,rise=3/count
  k.box(hero,[0,-2+rise/2,1.975],[1.81,rise,.05],.004)
  for(let j=0;j<count;j++){
    const z=2-(j+.5)*step,y=-2+(j+1)*rise
    k.box(dark,[0,y-.029,z],[1.81,.058,step],.005)
    k.box(ochre,[0,y-.026,z+.11],[1.809,.054,.03])
    for(const offset of [-.065,.022])k.box(zinc,[0,y-.002,z+offset],[1.72,.007,.013])
  }
  for(const s of sides){
    const x=s*.935
    k.box(hero,[x,-.5,0],[.13,.16,4.78],.006,[angle,0,0])
    for(let j=0;j<=4;j++){
      const z=1.94-j*.97,y=-.5-z*.75
      k.box(hero,[x,y+.47,z],[.057,.992,.058],.004)
      k.box(oxide,[x,y+.066,z],[.092,.218,.099])
      k.box(ochre,[x,y+.144,z],[.096,.04,.102])
    }
    for(const y of [.46,1.017])k.pole(y>.5?ochre:hero,[x,y-1.955,1.94],[x,y+.955,-1.94],.035,.035,8)
  }
}

export function buildingPart(id:Item,tint?:number){
  const k=new Kit()
  switch(id){
    case 'bayFloor':case 'bayLanding':deck(k,parts[id].size[0]);break
    case 'bayWindow':case 'bayArch':case 'bayWall':brickwork(k,id);break
    case 'bayPost':case 'bayBeam':girder(k,id==='bayPost');break
    case 'bayLeaf':door(k);break
    case 'bayRail':rail(k);break
    case 'bayStairs':stairs(k);break
    default:throw new Error(`Unknown building part ${id}`)
  }
  return k.build(tint??(id==='bayFloor'||id==='bayLanding'?0xd29b60:id==='bayLeaf'?0xb64527:green))
}
