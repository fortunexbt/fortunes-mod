import { Kit, type P, front, half, pi, sides, top } from './kit'
import { type Skin, alloy, dark, graphite, hero, ink, ivory, orange, paint, rand, steel, teal, yellow, zinc } from './surfaces'

const pine = (color:number|null):Skin => ['pine',color]
const wood: Skin = pine(null)
const bare = pine(0xe4b981)
const steelSkin: Skin = ['oxidized',null]
const rust: Skin = ['oxidized',0x9e4722]
const noRotation: P = [0,0,0]
const faces: P[] = [front,noRotation,[0,half,0],[0,-half,0],top,[half,0,0]]

export function crate() {
  const k = new Kit()
  const planks = [0xc99761,0xe6b77a,0xd7a76c,0xe9bd88,0xdbae79,0xdbad74]
  const rng = rand(52)
  k.box(pine(0x875937),[0,.043,0],[1.077,.99,1.077])
  for(const x of sides)for(const z of sides)
    k.box(bare,[.535*x,-.535,.535*z],[.157,.171,.157],.005)
  faces.forEach((face,index)=>{
    k.frame(index===5?[0,.115,0]:noRotation,face,()=>{
      for (let j=0;j<6;j++) {
        const y=(j-2.5)*.181+(j===0&&index<4?.041:0)
        k.box(pine(planks[(j+index)%6]),[0,y,.532],[1.089,.179,.043],.004)
        for (const s of sides) {
          const x = s*(.406+.033*rng())
          k.pole(dark,[x,y,.551],[x,y,.556],.009,.008,7)
        }
      }
      for (const s of sides) {
        const low=s<0&&index<4
        k.box(wood,[0,low?-.456:s*.532,.584],[1.227,low?.101:.146,.069],.008)
        k.box(wood,[s*.532,0,.584],[.912,.146,.069],.008,[0,0,half])
        for (const t of sides) {
          k.box(zinc,[t*.532,s*.532,.618],[.149,.148,.009],.004)
          k.pole(dark,[t*.533,s*.532,.62],[t*.533,s*.532,.625],.026,.022,6)
          k.pole(alloy,[t*.46,s*.532,.617],[t*.46,s*.532,.622],.011,.011,7)
        }
      }
      if (index!==0 && index!==2) {
        k.box(bare,[0,0,.582],[1.184,.114,.057],.007,[0,0,(index%2===0?1:-1)*.7854])
        for (const s of sides) k.pole(zinc,[s*.346,(index%2===0?1:-1)*s*.346,.61],[s*.346,(index%2===0?1:-1)*s*.346,.614],.019,.016,6)
        k.label('manifest',[-.237,(index%2===0?1:-1)*.269,.557],.305,.123,[0,0,.083])
      } else {
        k.label(index===0?'cargo':'fragile',[0,.088,.558],.683,.257,noRotation)
        k.label('manifest',[.172,-.282,.557],.332,.133,[0,0,-.077])
        k.box(ink,[0,.36,.556],[.307,.061,.012],.006)
        k.box(zinc,[0,.388,.57],[.328,.022,.03],.009)
      }
    })
  })
  return k.build(0xd2a266)
}

export function plank() {
  const k = new Kit()
  k.box(wood,[0,0,0],[3.5,.17,.6],.009,[0,half,0])
  for (const s of sides) {
    for (const x of sides) {
      k.pole(zinc,[x*.213,-.084,s*1.587],[x*.213,.086,s*1.587],.017,.017,8)
      k.box(dark,[x*.213,.086,s*1.587],[.023,.002,.003],0,[0,.7*x,0])
    }
    k.box(teal,[0,0,s*1.679],[.601,.171,.035])
    k.box(ink,[0,0,s*1.637],[.601,.171,.012])
  }
  k.label('cargo',[0,.086,.854],.492,.181,top)
  return k.build(0xe1b178)
}

export function drum() {
  const k = new Kit()
  k.lathe(steelSkin,[0,0,0],[
    [0,-.611],[.364,-.611],[.39,-.618],[.396,-.593],[.391,-.553],[.391,-.245],
    [.402,-.226],[.401,-.19],[.393,-.176],[.393,.176],[.401,.19],[.401,.226],
    [.391,.245],[.391,.55],[.396,.588],[.39,.613],[.363,.601],[0,.601],
  ],undefined,48)
  for (const s of sides) {
    k.ring(zinc,[0,.614*s,0],.395,.018,top,48)
    k.ring(steelSkin,[0,.208*s,0],.397,.022,top,48)
    k.pole(ivory,[0,.265*s,0],[0,.338*s,0],.392,.392,48)
    k.pole(orange,[0,.348*s,0],[0,.363*s,0],.393,.393,48)
    const x = .248*s, r=s<0?.069:.042
    k.pole(dark,[x,.597,0],[x,.612,0],r*1.22,r*1.13,16)
    k.pole(alloy,[x,.611,0],[x,.63,0],r,r*.94,8)
    k.box(zinc,[x,.632,0],[r*1.27,.005,.012],0,[0,s*.71,0])
  }
  k.ring(dark,[0,.601,0],.357,.004,top,48)
  k.ring(steelSkin,[0,-.579,0],.395,.005,top,48)
  k.wrap('oil',[0,0,0],.396,.671,.254)
  k.wrap('manifest',[0,-.437,0],.394,.32,.115,pi-.645)
  k.wrap('warning',[0,.018,0],.397,.46,.17,0)
  return k.build(0x186681)
}

export function cone() {
  const k = new Kit()
  k.box(ink,[0,-.407,0],[.56,.084,.56],.038,undefined,2)
  k.box(graphite,[0,-.367,0],[.508,.027,.508],.013)
  k.lathe(hero,[0,0,0],[
    [.047,.4],[.037,.448],[.032,.45],[.037,.437],[.04,.399],
  ],undefined,32)
  k.lathe(hero,[0,0,0],[
    [.145,-.366],[.226,-.366],[.229,-.346],[.208,-.338],[.199,-.326],[.057,.392],[.052,.439],[.046,.45],[.031,.45],[.032,.427],
  ],undefined,32)
  k.pole(ink,[0,.396,0],[0,.427,0],.032,.031,24)
  for (const [a,b] of [[-.168,-.024],[.094,.209]]) {
    const radius = (y:number)=>.201-.142*(y+.326)/.718
    k.pole(ivory,[0,a,0],[0,b,0],radius(a),radius(b),32)
  }
  for (const x of sides) for (const z of sides) k.pole(ink,[x*.204,-.354,z*.204],[x*.204,-.35,z*.204],.015,.014,12)
  return k.build(0xff5b0a)
}

export function container() {
  const k = new Kit()
  const rng = rand(1952)
  const inside = paint(0x373635)
  k.box(inside,[0,0,0],[2.299,2.38,5.802])
  for (const s of sides) {
    k.frame(noRotation,[0,s*half,0],()=>{
      k.box(steelSkin,[0,0,1.155],[5.789,2.41,.039])
      for (let j=0;j<21;j++) {
        const x=(j-10)*.2666
        k.box(steelSkin,[x,0,1.187],[.122,2.377,.075])
        for (const d of sides) k.box(steelSkin,[x+.081*d,0,1.196],[.087,2.379,.014],0,[0,d*.865,0])
        if (j%3===0) {
          const y=.08+rng()*.39
          k.box(rust,[x-.053,-1.192+y/2,1.226],[.008+rng()*.013,y,.004])
        }
      }
      for (const d of sides) {
        k.box(steelSkin,[0,1.236*d,1.189],[5.809,.128,.116],.009)
        k.box(steelSkin,[2.911*d,0,1.171],[.174,2.555,.152],.014)
        for (let j=0;j<8;j++) {
          const width = rng()*.22+.04
          k.box(rust,[(rng()-.5)*5.5,d*(1.189+.092*rng()),1.248],[width,.004+.015*rng(),.002])
        }
      }
      k.box(steelSkin,[-1.001,.381,1.224],[2.948,1.026,.013])
      k.label('ship',[-1.001,.381,1.235],2.713,1.018,noRotation)
      k.box(steelSkin,[2.246,.87,1.225],[.924,.399,.012])
      k.label('serial',[2.246,.87,1.236],.872,.325,noRotation)
    })
    k.box(steelSkin,[0,1.203*s,0],[2.347,.074,5.824])
    for (let j=0;j<21;j++) k.box(steelSkin,[0,1.255*s,(j-10)*.2666],[2.297,.036,.127])
    k.frame(noRotation,[0,s<0?pi:0,0],()=>{
      k.box(steelSkin,[0,0,2.909],[2.365,2.513,.037])
      if (s<0) {
        for (const d of sides) {
          k.box(ink,[.568*d,0,2.924],[1.128,2.456,.029])
          k.box(steelSkin,[.568*d,0,2.94],[1.097,2.406,.031],.013)
          for (let j=0;j<4;j++) k.box(steelSkin,[.568*d,-.916+.582*j,2.958],[1.026,.07,.032],.014)
          for (let j=0;j<3;j++) {
            const y = .904*(j-1)
            k.box(zinc,[d*1.109,y,2.978],[.211,.092,.032],.009)
            k.pole(dark,[d*1.131,y-.067,2.985],[d*1.131,y+.067,2.985],.022,.022,9)
          }
          for (const x of [.151*d,.972*d]) {
            k.pole(zinc,[x,-1.214,2.977],[x,1.221,2.977],.022,.022,10)
            for (const y of [-1.104,-.372,.369,1.101]) k.box(alloy,[x,y,2.981],[.079,.059,.042],.009)
            k.box(dark,[x+.048*d,-.53,2.983],[.123,.067,.039],.011)
            k.box(alloy,[x+(.5-Math.abs(x))*.263*d,-.535,3.008],[.269,.033,.019],.009)
          }
        }
        k.label('serial',[.566,1.032,2.963],.627,.232,noRotation)
        k.label('limit',[-.566,.485,2.963],.561,.203,noRotation)
        k.label('manifest',[.557,-.214,2.963],.427,.161,noRotation)
      } else {
        for (let j=-4;j<=4;j++) k.box(steelSkin,[j*.24,0,2.955],[.116,2.387,.065])
      }
      for (const y of sides) for (const d of sides) {
        k.box(dark,[1.159*d,1.216*y,2.927],[.18,.167,.165],.012)
        k.box(ink,[1.159*d,1.214*y,3.008],[.089,.05,.009],.004)
      }
    })
  }
  return k.build(0xb9522e)
}

export function beam() {
  const k=new Kit()
  k.box(steelSkin,[0,0,0],[.037,.286,2.995],.004)
  for (const s of sides) {
    k.box(steelSkin,[0,s*.132,0],[.3,.036,3],.005)
    k.box(zinc,[s*.149,.147,0],[.003,.005,2.992])
    for (const z of sides) for (const x of sides) {
      k.pole(dark,[x*.099,s*.142,z*1.399],[x*.099,s*.151,z*1.399],.019,.019,10)
    }
    k.label('stripe',[s*.02,0,1.167],.471,.183,[0,s*half,0])
  }
  return k.build(0xdb7234)
}

export function plate() {
  const k = new Kit()
  k.box(steelSkin,[0,0,0],[2,.198,3.2],.03)
  const grip = steel(0x636e74)
  for (const s of sides) {
    k.box(dark,[.942*s,.097,0],[.061,.006,3.121])
    k.box(yellow,[.864*s,.098,0],[.027,.007,3.08])
    for (let j=-4;j<=4;j++) k.pole(zinc,[.942*s,.098,j*.34],[.942*s,.102,j*.34],.024,.022,6)
    for (let z=-6;z<7;z++) for (let x=0;x<5;x++) {
      k.box(grip,[s*(.084+x*.159),.1,z*.224],[.1,.005,.024],0,[0,(x+z)%2===0?.735:-.735,0])
    }
  }
  return k.build(0x657785)
}

export function cube() {
  const k = new Kit()
  k.box(hero,[0,0,0],[.998,.998,.998],.041,undefined,2)
  for (const face of faces) k.frame(noRotation,face,()=>{
    for (const s of sides) for (const d of sides) {
      k.pole(zinc,[s*.404,d*.404,.497],[s*.404,d*.404,.5],.022,.022,10)
      k.pole(dark,[s*.404,d*.404,.5],[s*.404,d*.404,.501],.01,.01,6)
    }
  })
  return k.build(0xf0f0e2)
}
