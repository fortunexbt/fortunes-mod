import { paintContext } from '../station/finish'
import * as T from 'three'
import { randomStream } from '../sim/kit'

let sheet:T.Mesh | undefined

function claimForm(){
  const p=paintContext(512,724)
  const c=p.canvas
  const random=randomStream(869)
  p.fillStyle='#fffcf0'
  p.fillRect(0,0,c.width,c.height)
  p.fillStyle='#182331'
  p.font='bold 22px Arial'
  p.fillText('TUMBLE BAY',34,63)
  p.font='14px monospace'
  p.fillText('PORT AUTHORITY',39,85)
  p.fillText('Claims Department',330,63)
  p.fillText('Form 27 / Accident',330,85)
  p.fillRect(33,110,446,4)
  p.font='bold 33px Arial'
  p.fillText('REPORT OF DAMAGE',31,160)
  p.font='15px Arial'
  const lines=['Employee name','Department','Nature of incident','Date','Location','Vehicle involved','Estimated cost','Was a duck present?','Was this necessary?','Signature']
  for(const [i,line] of lines.entries()){
    if(i%2===0){p.fillStyle='#e3e3da';p.fillRect(33,197+i*36,446,36)}
    p.fillStyle='#333940'
    p.fillText(line,39,219+i*36)
    p.fillStyle='#777b7b'
    p.fillRect(211,223+i*36,228,1)
  }
  for(let i=0;i<5;i++){
    for(let x=36;x<447;x+=23)p.fillRect(x,604+i*8,6+random()*16,2)
  }
  p.save()
  p.translate(320,408)
  p.rotate(-.43)
  p.lineWidth=7
  p.fillStyle=p.strokeStyle='#c13e2b'
  p.strokeRect(-109,-39,218,78)
  p.font='bold 42px Arial'
  p.fillText('DENIED',-84,16)
  p.restore()
  p.fillStyle='#222526'
  for(let x=37;x<161;x+=4)if(random()>.13)p.fillRect(x,662,random()*2+1,19)
  p.font='14px monospace'
  p.fillText('Keep a copy for your records.',224,678)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const geometry=new T.PlaneGeometry(.21,.297,3,7).rotateX(-Math.PI/2)
  const pos=geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++)pos.setY(i,(pos.getX(i)**2+.4*pos.getZ(i)**2)*.94)
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.94}))
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

export function printout(){
  const group=new T.Group()
  sheet??=claimForm()
  group.add(sheet.clone())
  return group
}
