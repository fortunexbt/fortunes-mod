import * as T from 'three'
import { poolColors, whiteBall } from '../../sim/props'
import { half, pi, sides, tau, top } from '../kit'
import { brass, ink, ivory, paint, rubber, steel } from '../surfaces'
import { Bench, brown, cream, iron, oxide, pitch, zero } from './print'

const walnut=paint(0x653421),gold=steel(0xcf9d59),hide=rubber(0x412b20)

export function billiards(tint=0x167561){
  const k=new Bench(),felt=rubber(tint)
  k.box(walnut,[0,.215,0],[1.146,.21,2.788],.016)
  k.box(felt,[0,.325,0],[1.15,.019,2.791],.003)
  for(const s of sides){
    const x=s*.674
    k.box(brown,[s*.805,.251,0],[.056,.256,2.866],.016)
    k.box(walnut,[0,.251,s*1.455],[1.608,.256,.059],.017)
    k.box(brass,[s*.833,.181,0],[.005,.014,2.848],.002)
    k.box(brass,[0,.181,s*1.484],[1.564,.014,.003],.001)
    k.box(walnut,[0,.397,s*1.409],[1.158,.122,.153],.013)
    k.box(felt,[0,.38,s*1.334],[1.145,.093,.052],.011)
    k.box(gold,[0,.324,s*1.486],[1.251,.009,.005],.002)
    k.decal('horse',[0,.249,s*1.487],.118,.118,[0,s>0?0:pi,0])
    for(const z of [-1.322,0,1.322]){
      k.lathe(pitch,[x,0,z],[[0,.087],[.081,.087],[.096,.129],[.11,.354],[.107,.369],
        [.1,.373],[.092,.341],[.081,.123],[0,.113]],undefined,24)
      k.ring(hide,[x,.356,z],.109,.013,top,26)
      k.ring(gold,[x,.364,z],.115,.005,top,26)
      for(let j=0;j<12;j++){
        const a=tau*j/12
        k.pole(brown,[x+Math.sin(a)*.097,.151,z+Math.cos(a)*.097],
          [x+Math.sin(a+.7)*.11,.334,z+Math.cos(a+.7)*.11],.004,.004,5)
      }
    }
    for(const z of [-1.09,-.817,-.54,-.27,.27,.54,.817,1.09]){
      k.box(ivory,[s*.765,.459,z],[.019,.003,.019],.001,[0,.786,0])
    }
    for(const d of sides){
      const zz=d*.66
      k.box(walnut,[s*.675,.216,zz],[.218,.222,1.11],.017)
      k.box(felt,[s*.672,.325,zz],[.204,.019,1.11],.003)
      k.box(walnut,[s*.761,.396,zz],[.146,.123,1.104],.014)
      k.box(felt,[s*.692,.38,zz],[.058,.092,1.112],.011)
      for(const end of [-1,1])k.box(gold,[s*.761,.403,zz+end*.526],[.148,.113,.039],.007)
      k.box(iron,[s*.492,.103,d*1.105],[.236,.118,.232],.013)
      k.lathe(walnut,[s*.49,0,d*1.107],[
        [0,-.444],[.096,-.444],[.089,-.409],[.071,-.39],[.071,-.362],[.09,-.352],
        [.077,-.324],[.066,-.281],[.089,-.116],[.094,-.054],[.063,-.034],[.067,-.007],
        [.096,.003],[.094,.039],[.079,.062],[.096,.112],[0,.112]],undefined,18)
      k.pole(gold,[s*.49,-.46,d*1.107],[s*.49,-.433,d*1.107],.094,.093,18)
      k.ring(gold,[s*.49,-.343,d*1.107],.087,.005,top,18)
      k.box(iron,[s*.747,.326,d*1.394],[.137,.171,.143],.021)
      k.pole(brass,[s*.747,.404,d*1.394],[s*.747,.416,d*1.394],.039,.039,14)
    }
  }
  k.box(cream,[0,.335,.815],[1.31,.001,.005])
  for(const z of [-.432,.808])k.pole(cream,[0,.334,z],[0,.336,z],.015,.015,18)
  return k.part('billiards')
}

export function poolBall(tint=0x151819){
  const k=new Bench()
  k.orb(paint(tint),zero,[.053,.053,.053],undefined,28)
  const n=poolColors.indexOf(tint)
  if(tint!==whiteBall){
    const number=n===4||n<0?7:n>4&&n<8?n-1:n
    const cap=new T.SphereGeometry(.0532,28,5,0,tau,0,.427)
    const p=cap.getAttribute('position'),uv=cap.getAttribute('uv')
    for(let i=0;i<p.count;i++)uv.setXY(i,.5-p.getX(i)*21.6,.5+p.getZ(i)*21.6)
    for(const s of sides){
      k.glyph('numbers',number,zero,1,[s*half+.127,0,0],cap)
      if(n>=8)k.add(ivory,new T.SphereGeometry(.0531,28,9,0,tau,0,.996),zero,undefined,[s>0?pi:0,0,0])
    }
  }
  return k.part('poolBall')
}

export function football(tint=0xe7dcbf){
  const k=new Bench(),leather=rubber(tint)
  k.orb(pitch,zero,[.125,.125,.125],undefined,36)
  // Truncate the icosahedron along each edge. Crown each hexagonal leather
  // panel slightly, leaving the twelve black pentagons and seams recessed.
  const ico=new T.IcosahedronGeometry(1,0).getAttribute('position')
  for(let i=0;i<ico.count;i+=3){
    const points=[0,1,2].map(n=>new T.Vector3().fromBufferAttribute(ico,i+n))
    const center=points[0].clone().add(points[1]).add(points[2]).normalize()
    const ring=points.flatMap((p,j)=>[1/3,2/3].map(a=>p.clone().lerp(points[(j+1)%3],a)
      .normalize().lerp(center,.025).normalize()))
    const vertices:number[]=[],normals:number[]=[],uv:number[]=[],indices:number[]=[]
    for(let j=0;j<6;j++){
      const a=ring[j],b=ring[(j+1)%6]
      const cuts=4
      for(let row=0;row<=cuts;row++){
        const f=row/cuts,start=vertices.length/3
        for(let v=0;v<=row;v++){
          const edge=a.clone().lerp(b,v/Math.max(1,row))
          const normal=center.clone().lerp(edge,f).normalize()
          normals.push(...normal.toArray())
          uv.push(.5+(normal.x-center.x),.5+(normal.y-center.y))
          vertices.push(...normal.multiplyScalar(.1275-.0009*f**5).toArray())
          if(row===cuts)continue
          const current=start+v,next=current+row+1
          indices.push(current,next,next+1)
          if(v<row)indices.push(current,next+1,current+1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    k.add(leather,g,zero)
  }
  return k.part('football')
}

export function hopper(tint=0xd53522){
  const k=new Bench()
  const red=paint(tint)
  k.orb(red,[0,-.09,0],[.384,.385,.384],undefined,42)
  for(const y of [-.111,-.098,-.085,-.072]){
    k.ring(red,[0,y,0],.382,.0036,top,44)
  }
  for(const s of sides){
    const x=s*.13
    k.pole(red,[x,.22,-.041],[x,.268,-.055],.084,.062,20)
    k.pole(red,[x,.26,-.051],[x,.428,-.119],.052,.038,20)
    k.orb(red,[x,.43,-.118],[.045,.045,.045])
    for(let j=0;j<5;j++)k.ring(red,[x,.365+.012*j,-.092-.005*j],.041-j*.0007,.003,[-1.95,0,0],20)
  }
  k.pole(pitch,[0,.207,.226],[0,.224,.236],.032,.026)
  k.orb(cream,[0,.225,.236],[.023,.014,.02])
  k.graphic('horse',new T.SphereGeometry(.386,22,12,Math.PI*1.39,.69,Math.PI*.323,.69),[0,-.09,0])
  return k.part('hopper')
}

export function horse(tint=0xc09566){
  const k=new Bench()
  const ash=paint(tint),mane=rubber(0x4e301d),hoof=paint(0x33231b)
  for(const s of sides){
    const x=s*.205
    const rocker=(z:number)=>-.54+.35*z*z
    for(let j=-5;j<5;j++){
      const z=j*.139,z2=(j+1)*.139
      k.beam(oxide,[x,rocker(z),z],[x,rocker(z2),z2],.067,.064,.005)
      k.pole(gold,[s*.239,rocker(z),z],[s*.239,rocker(z2),z2],.005,.005,5)
    }
    for(const z of [-.406,.412]){
      k.box(brown,[0,-.442,z],[.416,.041,.093],.006)
      k.pole(steel(0xb78a38),[s*.232,-.48,z],[s*.248,-.48,z],.021,.02,8)
      const xx=s*.132
      k.orb(ash,[xx,-.109,z*.63],[.087,.159,.129],[-.293*Math.sign(z),0,0],16)
      k.pole(ash,[xx,-.112,z*.64],[xx,-.31,z*.915],.083,.054,12)
      k.orb(ash,[xx,-.304,z*.911],[.062,.062,.062],undefined,12)
      k.pole(ash,[xx,-.308,z*.91],[xx,-.399,z],.052,.045)
      k.pole(hoof,[xx,-.383,z],[xx,-.435,z],.059,.077)
      k.ring(gold,[xx,-.399,z],.06,.006,top,12)
    }
  }
  k.orb(ash,[0,-.011,.028],[.193,.185,.427],undefined,28)
  k.orb(ash,[0,.166,-.289],[.136,.302,.141],[-.437,0,0],24)
  k.orb(ash,[0,.376,-.43],[.128,.129,.19],[-.188,0,0],21)
  k.orb(ash,[0,.321,-.555],[.109,.086,.155],[-.314,0,0],19)
  k.orb(paint(0x79523a),[0,.293,-.635],[.092,.067,.083],[-.295,0,0],17)
  k.pole(walnut,[-.28,.302,-.358],[.28,.302,-.358],.026,.026,16)
  k.box(oxide,[0,.127,.078],[.368,.077,.405],.036,zero,3)
  k.box(hide,[0,.178,.076],[.327,.071,.328],.031,zero,3)
  k.orb(hide,[0,.193,.21],[.168,.07,.092],undefined,16)
  for(let i=0;i<10;i++)k.orb(mane,[0,.099+.042*i,-.135-.021*i],[.061,.059,.052],undefined,10)
  for(const s of sides){
    k.pole(ash,[s*.079,.443,-.375],[s*.117,.568,-.404],.044,.009,12)
    k.orb(cream,[s*.109,.404,-.496],[.024,.029,.03],undefined,12)
    k.orb(ink,[s*.126,.404,-.504],[.012,.02,.02],undefined,13)
    k.orb(hoof,[s*.049,.302,-.7],[.014,.009,.014],undefined,10)
    k.path(hide,[[s*.064,.469,-.409],[s*.128,.376,-.421],[s*.101,.29,-.593],[s*.058,.263,-.616]],.011)
    k.ring(gold,[s*.104,.294,-.58],.026,.005,[0,half,0],16)
    k.path(hide,[[s*.11,.295,-.57],[s*.14,.16,-.377],[s*.148,.184,-.189],[s*.108,.183,-.066]],.006,16,5)
    k.box(oxide,[s*.175,.052,.077],[.042,.162,.286],.016)
    k.decal('horse',[s*.197,.052,.087],.133,.132,[0,s*half,0])
    k.pole(hide,[s*.192,.077,-.038],[s*.192,-.139,-.04],.012)
    k.ring(gold,[s*.192,-.16,-.04],.044,.006,[0,half,0],15)
    k.pole(gold,[s*.26,.302,-.358],[s*.28,.302,-.358],.029,.026,12)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.016
    k.path(mane,[[x,.046,.387],[x,.047,.485],[x*.89,-.067,.552],[x*.84,-.189,.561],[x,-.256,.618]],.015,14,6)
  }
  return k.part('horse')
}
