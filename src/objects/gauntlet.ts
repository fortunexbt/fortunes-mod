import * as T from 'three'
import { Kit, type P, half, pi, sides, tau, top } from './kit'
import { brass, cloth, dark, graphite, ink, ivory, lens, light, paint, rubber, zinc } from './surfaces'

const leather = rubber(0x293339)
const gripPad = rubber(0x41494b)
const weave = cloth(0x4a5353)
const thread = cloth(0xc5c6b6)
const shell = paint(0xf6efda)
const blaze = paint(0xfa661b)
const signal = light(0xffffff)
const axisZ: P = [half,0,0]
const segmentLength = .033

interface Finger {
  start:P
  lengths:P
  width:number
  spread:number
  curl:P
  roll:number
}

const fingers: Finger[] = [
  { start:[-.033,.004,-.096], lengths:[.04,.028,.022],width:1, spread:.244, curl:[-.06,-.32,-.22],roll:-.1 },
  { start:[-.009,.005,-.101], lengths:[.043,.03,.024],width:1.04,spread:.082,curl:[-.09,-.36,-.23],roll:-.02 },
  { start:[.015,.004,-.096], lengths:[.04,.028,.022], width:.99,spread:-.115,curl:[-.14,-.452,-.25],roll:.042 },
  { start:[.037,.001,-.086], lengths:[.032,.023,.02], width:.88,spread:-.274,curl:[-.22,-.54,-.281],roll:.17 },
  { start:[-.033,-.006,-.03], lengths:[.035,.034,.027],width:1.21,spread:1.037,curl:[.037,-.136,-.168],roll:.967 },
]

function bolt(k:Kit,at:P,r:number) {
  const [x,y,z]=at
  k.pole(zinc,[x,y-r*.35,z],[x,y+r*.25,z],r,r*.94,10)
  k.pole(ink,[x,y+r*.24,z],[x,y+r*.29,z],r*.49,r*.48,6)
}

function knuckle(stage:number) {
  const k = new Kit()
  const tip = stage===2
  const diameter = stage===0?.023:tip?.0205:.022
  const w = diameter/2
  k.orb(ink,[0,.0001,0],[w*1.03,w*1.015,.011],undefined,14)
  k.box(leather,[0,-.0005,-.016],[diameter,.021,.039],.009,undefined,2)
  k.box(gripPad,[0,-.009,-.017],[diameter*.82,.008,.024],.0032,undefined,2)
  for (let j=0;j<3;j++) k.box(ink,[0,-.0127,-.011-j*.005],[diameter*.502,.00083,.0017])
  k.box(ink,[0,.008,-.015],[diameter*.97,.009,.025],.0044)
  k.box(stage===0?blaze:gripPad,[0,.011,-.014],[diameter*.83,.0061,.022],.003)
  for (const s of sides) {
    k.box(gripPad,[s*w*.884,.001,-.016],[.003,.009,.022],.0014)
    k.pole(dark,[s*w*.91,.001,0],[s*w*1.09,.001,0],.0046,.0045,12)
    k.pole(zinc,[s*w*1.085,.001,0],[s*w*1.12,.001,0],.0027,.0026,6)
  }
  if (tip) {
    k.orb(leather,[0,-.0006,-.029],[w,.01,.012],undefined,14)
    k.box(ink,[0,.0092,-.028],[.015,.004,.015],.0018)
    k.box(blaze,[0,.011,-.026],[.012,.002,.003],.0009)
  } else {
    k.box(stage===0?ivory:ink,[0,.014,-.02],[diameter*.71,.0009,.003])
    for (let j=0;j<2;j++) k.box(ink,[0,.014,-.008-j*.004],[diameter*.53,.001,.0017])
  }
  return k.build()
}

/** One instance per digit of each joint. Flexion and splay are evaluated in palm space. */
function articulate(hand:T.Group) {
  const rows:T.InstancedMesh[][] = [0,1,2].map(stage=>{
    const meshSet:T.InstancedMesh[]=[]
    for (const child of knuckle(stage).children) {
      const part = child as T.Mesh
      const mesh = new T.InstancedMesh(part.geometry,part.material,5)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled=false
      hand.add(mesh)
      meshSet.push(mesh)
    }
    return meshSet
  })
  const frame = new T.Matrix4(), matrix = new T.Matrix4(), temp = new T.Matrix4()
  const euler = new T.Euler(), scale = new T.Vector3()
  const thumbCurl=[.146,.322,.295], curl=[.37,.55,.31]
  return (g:number,time:number)=>{
    for (let i=0;i<fingers.length;i++) {
      const finger = fingers[i]
      const thumb = i===4
      frame.makeTranslation(...finger.start)
      const spread = finger.spread*(1-g*(thumb?.038:.65))
      const roll = thumb?finger.roll+.14*g:finger.roll
      frame.multiply(temp.makeRotationFromEuler(euler.set(0,spread,roll,'YXZ')))
      for (let j=0;j<3;j++) {
        const idle = .016*Math.sin(time*1.6+i*.91+j*.1)
        const bend=finger.curl[j]+idle-g*(thumb?thumbCurl:curl)[j]
        frame.multiply(temp.makeRotationX(bend))
        matrix.copy(frame).scale(scale.set(finger.width,finger.width,finger.lengths[j]/segmentLength))
        for (const mesh of rows[j]) mesh.setMatrixAt(i,matrix)
        frame.multiply(temp.makeTranslation(0,0,-finger.lengths[j]))
      }
    }
    for (const row of rows) for (const mesh of row) mesh.instanceMatrix.needsUpdate=true
  }
}

function glove() {
  const k = new Kit()
  k.box(weave,[.001,-.001,-.054],[.096,.042,.114],.021,undefined,3)
  k.orb(leather,[0,-.005,-.048],[.047,.023,.061],undefined,22)
  k.orb(leather,[-.031,-.009,-.044],[.025,.022,.042],[0,.54,0],18)
  k.orb(weave,[-.045,-.007,-.048],[.018,.017,.031],[0,.636,0],17)
  k.box(ink,[0,.013,-.064],[.095,.019,.066],.009,undefined,2)
  k.box(graphite,[0,.021,-.063],[.087,.01,.049],.005)
  for (let i=0;i<4;i++) {
    const [x,y,z] = fingers[i].start
    k.orb(ink,[x,y+.006,z+.005],[.013,.014,.017],undefined,16)
    k.box(ink,[x,.02,z+.014],[.022,.013,.034],.006,[.105,0,0])
    k.box(shell,[x,.026,z+.012],[.019,.009,.028],.0044,[.132,0,0],2)
    k.box(dark,[x,.03,z+.014],[.013,.0017,.003],.0008,[.132,0,0])
    k.box(signal,[x,.0302,z+.008],[.011,.0012,.0023],.0005,[.132,0,0])
    k.box(gripPad,[x,.023,z+.032],[.019,.008,.013],.0036)
    for (let n=0;n<3;n++) k.box(ink,[x,.027,z+.027+n*.004],[.016,.002,.0012])
  }
  for (const s of sides) {
    k.path(thread,[[s*.044,.006,-.012],[s*.048,.01,-.042],[s*.049,.008,-.073],[s*.044,.008,-.084]],.00074,14,5)
    for (let n=0;n<7;n++) k.box(thread,[s*.0478,.004,-.032-n*.006],[.0019,.0009,.0032])
  }
  return k.build()
}

function cuff() {
  const k = new Kit()
  k.pole(cloth(0xe56826),[0,-.001,.029],[0,-.014,.328],.046,.075,24)
  k.pole(weave,[0,0,-.009],[0,-.004,.151],.041,.056,32)
  k.pole(leather,[0,0,.002],[0,-.003,.076],.047,.055,32)
  k.pole(blaze,[0,-.003,.052],[0,-.006,.137],.055,.061,32)
  k.pole(ink,[0,-.006,.131],[0,-.007,.152],.064,.063,32)
  for (const z of [.131,.148]) k.ring(weave,[0,-.007,z],.063,.0022,axisZ,32)
  for (let i=0;i<42;i++) {
    const t=i*tau/42
    k.box(thread,[.064*Math.cos(t),-.007+.064*Math.sin(t),.14],[.001,.005,.0013],0,[0,0,t])
  }
  k.ring(ink,[0,-.001,.004],.046,.0048,axisZ,36)
  k.ring(dark,[0,-.002,.058],.055,.0033,axisZ,36)
  k.ring(zinc,[0,-.003,.067],.055,.0022,axisZ,36)
  for (const s of sides) {
    k.frame([s*.038,.026,.076],[0,0,-s*.673],()=>{
      k.box(ink,[0,0,0],[.048,.022,.113],.009,undefined,2)
      k.box(shell,[0,.009,.001],[.044,.017,.108],.008,undefined,2)
      k.box(blaze,[0,.017,.027],[.038,.0024,.019],.001)
      k.box(ink,[0,.018,.02],[.037,.002,.002])
      for (let n=0;n<4;n++) k.box(ink,[0,.0175,-.012-n*.007],[.027,.0015,.0034],.0007,[0,.16*s,0])
      for (const t of sides) bolt(k,[t*.014,.0175,.046],.003)
    })
  }
  k.box(ink,[0,.047,.086],[.055,.027,.093],.012,undefined,2)
  k.box(blaze,[0,.058,.081],[.052,.014,.085],.007,undefined,2)
  k.box(ink,[0,.064,.091],[.044,.004,.022],.0017)
  k.label('unit',[0,.0662,.091],.041,.0154,top)
  for (let i=0;i<4;i++) {
    k.box(ink,[.011*i-.0165,.065,.067],[.008,.003,.011],.0015)
    k.box(signal,[.011*i-.0165,.067,.067],[.005,.002,.007],.001)
  }
  return k.build()
}

function cable(k:Kit) {
  const curve = new T.CatmullRomCurve3([
    [-.043,.027,-.004],[-.057,.029,.001],[-.073,.022,.022],
    [-.076,.016,.051],[-.071,.009,.089],[-.058,.004,.11],
  ].map(p=>new T.Vector3(...p)))
  k.add(ink,new T.TubeGeometry(curve,48,.0067,12,false))
  const basis = curve.computeFrenetFrames(56,false)
  for (const s of sides) {
    const path:P[]=[]
    for (let i=0;i<=56;i++) {
      const a=i/56,rot=a*13*tau+s*pi/2
      path.push(curve.getPointAt(a).addScaledVector(basis.normals[i],Math.sin(rot)*.00642)
        .addScaledVector(basis.binormals[i],Math.cos(rot)*.00642).toArray())
    }
    k.path(s===1?zinc:gripPad,path,.00089,125,5)
  }
  for (const station of [.068,.931]) {
    const p0=curve.getPointAt(station-.044).toArray(), p1=curve.getPointAt(station+.044).toArray()
    k.pole(brass,p0,p1,.0093,.0095,8)
    k.pole(dark,curve.getPointAt(station-.021).toArray(),curve.getPointAt(station+.021).toArray(),.0096,.0096,10)
  }
}

function housing() {
  const k = new Kit()
  k.box(leather,[0,.022,-.005],[.112,.031,.119],.015,undefined,2)
  k.box(blaze,[0,.035,-.004],[.111,.028,.118],.014,undefined,3)
  k.box(shell,[0,.043,-.004],[.108,.02,.114],.0099,undefined,2)
  for (const s of sides) {
    k.box(graphite,[s*.051,.025,-.002],[.02,.036,.065],.01)
    k.box(blaze,[s*.057,.028,-.002],[.013,.032,.054],.006)
    for (const d of sides) {
      bolt(k,[s*.041,.053,d*.043-.004],.0036)
      k.box(ink,[s*.047,.053,d*.03-.004],[.005,.002,.013],.001,[0,-s*d*.49,0])
    }
    k.box(ink,[s*.018,.053,.045],[.017,.002,.003],.001)
  }
  cable(k)
  k.frame([0,.052,-.007],[0,0,0],()=>{
    k.pole(ink,[0,-.002,0],[0,.006,0],.049,.048,48)
    k.ring(zinc,[0,.0056,0],.045,.0027,top,48)
    k.pole(dark,[0,.004,0],[0,.008,0],.042,.042,48)
    k.ring(ink,[0,.008,0],.038,.004,top,48)
    k.ring(signal,[0,.0095,0],.034,.0018,top,48)
    k.ring(brass,[0,.008,0],.03,.0011,top,48)
    k.pole(lens,[0,.007,0],[0,.008,0],.029,.029,40)
    for (let j=0;j<36;j++) {
      const a=j*tau/36
      k.box(j%3===0?signal:zinc,[.039*Math.sin(a),.0118,.039*Math.cos(a)],[.0017,.0011,j%3===0?.0048:.002],0,[0,a,0])
    }
    k.pole(ink,[0,.008,0],[0,.012,0],.015,.015,24)
    k.ring(signal,[0,.013,0],.011,.0018,top,32)
    k.orb(signal,[0,.012,0],[.006,.0025,.006],undefined,22)
  })
  return k.build()
}

function halo() {
  const n=96
  const px=new Uint8Array(n*n*4)
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const r=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2
    const a=4*(x+y*n)
    px[a]=px[a+1]=px[a+2]=255
    px[a+3]=255*Math.max(0,1-r)**2.4
  }
  const map=new T.DataTexture(px,n,n)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const sprite = new T.Sprite(new T.SpriteMaterial({map,transparent:true,opacity:.35,depthTest:false,depthWrite:false,blending:T.AdditiveBlending}))
  sprite.scale.setScalar(.129)
  return sprite
}

export function createGauntlet() {
  const root = new T.Group()
  const forearm = new T.Group()
  const hand = glove()
  const cuffGroup=cuff(), field=housing()
  root.name='Field glove'
  root.add(forearm)
  forearm.add(cuffGroup,field,hand)
  const pose = articulate(hand)
  const tip = new T.Object3D()
  tip.name='Field origin'
  tip.position.set(0,.068,-.007)
  field.add(tip)
  const glow = halo()
  tip.add(glow)
  const track=new Kit()
  for (let j=0;j<3;j++) {
    const a=j*tau/3
    track.frame([0,0,0],[0,a,0],()=>{
      track.ring(signal,[0,0,0],.023,.0012,top,14,1.39)
      track.box(signal,[.023,0,0],[.0038,.0018,.0038],.0008)
    })
  }
  const dial=track.build()
  dial.position.set(0,.062,-.007)
  field.add(dial)
  const leds = cuffGroup.children.find(o=>o instanceof T.Mesh && o.material.name==='light') as T.Mesh
  const level = leds.geometry.getAttribute('color') as T.BufferAttribute
  level.setUsage(T.DynamicDrawUsage)
  const locations = leds.geometry.getAttribute('position')
  const lamps = new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  root.traverse(o=>{
    if (!(o instanceof T.Mesh)) return
    o.castShadow=false
    o.receiveShadow=false
    if (o.material.name==='light') o.material=lamps
  })
  let closing = 0, lastCharge = -1
  function update(time:number,delta:number,grip:number,kick:number,color:number) {
    closing += (grip-closing)*(1-Math.exp(-delta*14))
    const pulse=.5+.5*Math.sin(time*3.1)
    forearm.position.set(.175-.014*closing,-.159+.01*closing+.004*kick,-.342-.018*closing+.008*kick)
    forearm.rotation.set(.367+.069*closing+.058*kick,.385+.044*closing,.331-.07*closing,'YXZ')
    hand.rotation.x=.09+closing*.184+kick*.041
    pose(closing,time)
    dial.rotation.y+=delta*(.68+closing*2.7+kick*6)
    lamps.color.setHex(color).multiplyScalar(1.71+pulse*.26+closing*.72+kick*1.2)
    const charge=Math.round(Math.min(3,closing*3.1+kick*4)*255)/255
    if (charge!==lastCharge) {
      for (let i=0;i<level.count;i++) {
        const index=Math.round((locations.getX(i)+.0165)/.011)
        const energy=Math.min(1,Math.max(.018,1+charge-index))
        level.setXYZ(i,energy,energy,energy)
      }
      level.needsUpdate=true
      lastCharge=charge
    }
    glow.material.color.setHex(color)
    glow.material.opacity=.25+pulse*.068+closing*.146+kick*.241
    glow.scale.setScalar(.114+.015*pulse+.028*closing+.087*kick)
  }
  update(0,0,0,0,0x55edff)
  return {root,tip,update}
}
