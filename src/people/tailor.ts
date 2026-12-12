import { type P, Kit, tau } from '../objects/kit'
import { graphite, zinc } from '../objects/surfaces'
import { type Bone, type Person, anatomy } from '../sim/people'
import { Stitch, bell, clamp, ease, mix, profile, type UV } from './mesh'

type Garment = Exclude<Bone,'head'|'palm'|'shoe'>
type Sign = -1 | 1
// Sections are in mm above the floor, then the two radii, z, lateral offset,
// reference image row, and the distance and width of the corresponding cloth panel.
const patterns:Record<Garment,number[][]>={
  chest:[
    [993,168,113,-3,0,442,0,97],[1007,186,128,-2,0,434,0,99],[1026,191,129,-1,0,425,0,99],
    [1055,192,132,-3,0,411,0,96],[1095,189,136,-4,0,391,0,92],[1136,183,135,-6,0,370,0,88],
    [1170,185,132,-4,0,353,0,89],[1211,190,126,0,0,332,0,90],[1260,197,122,1,0,307,0,90],
    [1314,209,127,1,0,279,0,91],[1361,220,123,4,0,254,0,97],[1409,233,113,6,0,229,0,101],
    [1437,235,102,7,0,213,0,108],[1456,226,98,8,0,202,0,113],[1473,199,92,7,0,194,0,101],
    [1495,143,84,7,0,181,0,71],[1519,86,75,5,0,166,0,42],[1532,69,67,6,0,157,0,34],[1544,55,61,7,0,152,0,26],
  ],
  hips:[
    [828,186,121,7,0,526,0,111],[837,202,133,4,0,521,0,110],[865,206,138,4,0,504,0,106],
    [910,204,139,4,0,481,0,105],[964,198,134,2,0,454,0,100],[1013,194,133,0,0,431,0,97],
    [1037,184,125,-1,0,419,0,94],[1049,168,107,-1,0,415,0,93],
  ],
  upper:[
    [1085,36,49,-2,290,378,125,23],[1100,51,60,-2,290,369,124,23],
    [1121,57,65,0,287,359,123,23],[1153,56,66,2,286,341,122,22],
    [1198,59,68,2,281,316,119,22],[1250,61,73,3,275,290,116,22],
    [1293,64,76,2,268,268,112,22],[1347,68,79,2,261,244,111,20],
    [1382,69,79,4,251,226,109,17],[1416,67,75,5,241,211,108,14],
    [1444,56,65,6,233,202,107,10],[1461,36,44,7,228,198,106,7],[1469,12,23,7,221,197,104,4],
  ],
  elbow:[
    [861,43,47,-48,290,501,155,16],[866,45,49,-47,291,499,155,17],[875,45,49,-45,292,494,155,17],
    [883,51,55,-43,293,489,154,18],[929,51,55,-37,296,465,151,19],[974,54,58,-29,298,440,148,19],
    [1015,57,61,-22,298,416,141,21],[1056,61,65,-15,294,391,134,22],
    [1096,59,64,-6,290,375,128,22],[1122,57,61,0,287,357,123,22],[1144,51,55,1,286,347,122,20],
    [1159,32,38,1,285,344,122,17],
  ],
  thigh:[
    [457,48,53,-9,109,721,62,31],[468,65,72,-8,108,715,62,32],[490,72,81,-7,108,706,61,33],
    [529,73,87,-4,108,684,61,35],[578,79,89,1,107,662,59,35],[628,86,96,7,106,637,58,39],
    [684,90,104,10,104,609,56,43],[734,93,106,9,102,584,54,44],[795,99,112,7,100,556,54,46],
    [845,102,117,6,99,538,52,47],[879,94,105,6,101,536,51,45],[907,67,70,6,101,536,51,43],
  ],
  calf:[
    [103,57,60,8,106,899,62,22],[115,60,67,10,107,894,62,23],[139,64,68,14,109,882,62,24],
    [163,66,70,19,110,869,63,26],[195,65,71,22,110,857,64,26],[217,72,73,27,110,845,63,29],
    [247,69,77,28,110,831,63,30],[288,71,80,28,109,811,63,31],[346,72,86,23,108,781,62,31],
    [396,70,82,13,108,756,62,31],[439,69,80,2,108,733,62,31],[479,70,78,-6,108,711,62,32],
    [503,68,72,-8,108,700,62,32],[520,52,57,-8,108,690,62,31],
  ],
}

function crease(bone:Garment,h:number,a:number,u:number) {
  const fine=.86*Math.sin(a*7+h*.013)+.73*Math.sin(a*4-h*.047)
  const front=clamp(Math.cos(a))
  switch(bone){
    case 'chest':return fine+front*(
      2.8*Math.sin(.124*h+Math.abs(u)*7)*bell(h-1143,58)
      -4*bell(h-1155-63*Math.abs(u),12)
      +1.8*Math.sin(u*19)*bell(h-1339,111))
    case 'upper':return fine+2.6*Math.sin(h*.156+u*5.2)*bell(h-1160,71)
    case 'elbow':return fine+3.1*Math.sin(h*.149+.551+u*4)*bell(h-1081,83)
    case 'hips':return fine+1.6*Math.sin(a*8)*bell(h-891,71)
    case 'thigh':return fine+2.7*Math.sin(h*.137+u*4)*bell(h-544,70)+2.4*Math.cos(a*4)*front
    case 'calf':return fine+3.6*Math.sin(h*.172+u*3)*bell(h-194,72)+2.2*Math.sin(h*.159-u*5)*bell(h-451,66)
  }
}

function sections(pattern:number[][],spacing:number) {
  const rows=[pattern[pattern.length-1][0]]
  for(let i=pattern.length-1;i>0;i--){
    const a=pattern[i][0],b=pattern[i-1][0],count=Math.ceil((a-b)/spacing)
    for(let k=1;k<=count;k++)rows.push(mix(a,b,k/count))
  }
  return rows
}

/** Raise the actual folds over the tailored body so collars keep their profile edge-on. */
function chestFolds(mesh:Stitch,worker:boolean,k:Kit) {
  const pattern=patterns.chest
  const chart=pattern.slice().reverse().map(([h,,,,,v])=>[v,h])
  const origin=worker?1002:216
  let previous:number[]=[]
  for(const [offset,width] of [[15,60],[15,64],[11,67],[2,69],[-12,75],[-18,78]]){
    const row:number[]=[]
    for(let i=0;i<=26;i++) {
      const t=2.24*(2*i/26-1)
      const h=1535+offset-12*(1-Math.cos(t))-25*ease(1.6,2.24,Math.abs(t))
      const x=width*Math.sin(t),z=5+(width+4)*Math.cos(t)
      const p:P=[x*.001,h*.001-anatomy.chest.center[1],z*.001]
      const tex:UV=worker?[1404+29*Math.sin(t),153-offset*.32]:[196+Math.sin(t)*4,221-offset*.59]
      row.push(mesh.point(p,tex,tex,0,worker?1:.91))
    }
    if(previous.length)mesh.join(previous,row)
    previous=row
  }
  function locate(x:number,v:number,raise:number):P {
    const [h]=profile(chart,v)
    const [rx,rz,z,,,,span]=profile(pattern,h)
    const u=Math.max(-.99,Math.min(.99,(x-origin)/Math.min(span,worker?94:span)))
    const a=Math.asin(u)
    const fold=crease('chest',h,a,u)
    const out=(rx+fold+raise)*u
    const front=(rz+fold+raise)*Math.cos(a)
    return [-out*.001,h*.001-anatomy.chest.center[1],(z-front)*.001]
  }
  // Each cross section gives source y, left edge, right edge and fullness in mm.
  function layer(pattern:number[][]) {
    let previous:number[]=[]
    for(const [v,x1,x2,depth] of pattern) {
      const row:number[]=[]
      for(const u of [0,.035,.16,.37,.57,.79,.965,1]) {
        const x=mix(x1,x2,u)
        const edge=u===0||u===1
        const rise=edge?-1:depth*(.72+.28*Math.sin(u*Math.PI))
        const p=locate(x,v,rise)
        const value=edge?.53:1+.08*Math.sin(u*Math.PI)
        row.push(mesh.point(p,[x,v],[x,v],0,value))
      }
      if(previous.length)mesh.join(previous,row)
      previous=row
    }
  }
  if(worker) {
    layer([[165,963,971,3],[174,958,973,8],[182,956,979,11],[193,954,973,13],[205,951,958,9],[208,951,953,-1]])
    layer([[165,1035,1042,3],[178,1034,1049,9],[189,1028,1053,12],[200,1040,1055,11],[208,1051,1057,-1]])
    layer([[202,949,958,1],[224,943,965,6],[264,939,971,9],[313,941,975,6],[358,943,977,5],[380,943,977,4],[423,942,977,3],[438,943,976,-1]])
    layer([[201,1056,1062,1],[229,1048,1068,5],[269,1042,1072,8],[320,1038,1073,8],[358,1036,1072,6],[384,1036,1071,4],[422,1036,1074,3],[438,1036,1071,-1]])
    for(const y of [228,277,325,375,425]) {
      const p=locate(1006,y,1.8)
      k.pole(zinc,p,[p[0],p[1],p[2]-.0023],.0058,.0055,10)
    }
  } else {
    layer([[158,180,185,1],[173,177,193,5],[188,181,203,12],[197,183,195,14],[208,185,188,-1]])
    layer([[158,247,252,1],[171,239,254,5],[186,229,254,13],[198,242,253,10],[206,251,253,-1]])
    layer([[186,198,235,2],[190,204,234,11],[196,209,232,18],[204,213,229,15],[212,216,226,11],[215,218,226,4]])
    layer([[210,216,226,4],[216,216,227,9],[235,209,235,11],[253,207,239,13],[280,207,242,13],[304,210,239,10],[324,216,232,7],[350,223,225,-1]])
    layer([[159,177,180,2],[175,158,181,5],[188,149,184,9],[198,166,185,11],[206,146,186,7],[230,156,190,10],[263,169,200,9],[290,186,209,9],[323,204,217,5],[353,219,224,1],[362,222,224,-1]])
    layer([[159,252,254,2],[174,252,273,6],[190,251,287,8],[199,252,274,11],[207,251,289,9],[231,248,281,11],[263,244,268,9],[292,239,257,7],[325,229,244,6],[352,223,229,2],[362,223,225,-1]])
    const p=locate(225,367,3)
    k.pole(graphite,p,[p[0],p[1],p[2]-.0038],.009,.0083,14)
  }
}

export function tailored(person:Person,bone:Garment,side:Sign) {
  const worker=person==='foreman'
  const [x0,y0,z0]=anatomy[bone].center
  const mesh=new Stitch('cloth')
  const k=new Kit()
  const whole=bone==='chest'||bone==='hips'
  const pattern=patterns[bone]
  const front=worker?1002:216,back=worker?1404:601
  const columns=whole?48:26
  let previous:number[]=[]
  for(const height of sections(pattern,bone==='chest'?10:12)) {
    const [rx,rz,z,x,v,axis,w]=profile(pattern,height)
    let reach=axis,span=w,imageRow=v
    const sleeve=bone==='upper'||bone==='elbow'
    if(sleeve&&!worker){
      imageRow=v+17*(1-ease(192,271,v))
      span=w*.8
    }
    if(bone==='thigh'||bone==='calf')span=w*.845
    if(worker) {
      if(bone==='chest'||bone==='hips'){
        span=height>1450?Math.min(w,99):height>1290?Math.min(w,94):Math.min(w,97)
        imageRow=height>1490?Math.max(163,v):v
      } else if(sleeve) {
        imageRow=Math.min(492,v+56*(1-ease(195,346,v)))
        const [u,max]=profile([[236,116,6],[256,119,8],[278,123,12],[331,132,18],[375,137,19],[430,151,19],[467,157,14],[490,159,11]],imageRow)
        reach=u
        span=max
      } else span*=.95
    }
    let backReach=reach,backSpan=span
    if(!worker&&sleeve)backReach=reach-4.3*ease(391,470,v)
    if(!worker&&(bone==='thigh'||bone==='calf')){
      backReach=reach-5
      backSpan=span*.93
    }
    if(worker&&sleeve)backReach=reach+3.2
    const row:number[]=[]
    for(let j=0;j<columns;j++) {
      const a=(j/columns-.25)*tau
      const u=Math.sin(a),c=Math.cos(a)
      const f=crease(bone,height,a,u)
      const dx=x*side-u*(rx+f),dy=height,dz=z-c*(rz+f)
      const pos:P=[dx*.001-x0*side,dy*.001-y0,dz*.001-z0]
      const frontX=front-reach*side+u*span
      const backX=back+backReach*side-u*backSpan
      const rearRow=whole?imageRow-(worker?1:5):imageRow+(bone==='calf'?5:0)
      const value=1.04+f*.023-.15*ease(.84,1,Math.abs(u))
      row.push(mesh.point(pos,[frontX,imageRow],[backX,rearRow],ease(.32,-.32,c),value))
    }
    if(previous.length)mesh.join(previous,row,true)
    else mesh.cap(row)
    previous=row
  }
  mesh.cap(previous,true)
  if(bone==='chest')chestFolds(mesh,worker,k)
  if(bone==='elbow') {
    for(let j=0;j<(worker?1:3);j++) {
      const y=-.094+j*.018
      k.pole(worker?zinc:graphite,[side*.04,y,.013],[side*.05,y,.013],.0063,.006,10)
    }
  }
  const group=k.build()
  const garment=mesh.finish()
  garment.userData.uniform=true
  group.add(garment)
  return group
}
