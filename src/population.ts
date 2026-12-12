import { createScenery } from './scenery'
import { createStation } from './station'
import { createOutposts } from './outposts'
import { createAlpine } from './alpine'
import { populateGalleria } from './galleria'
import type { FieldSave } from './sim/record'
import { createCampo } from './campo'
import { createDistrict } from './district'
import { createHarbor } from './render/harbor'
import type { Bay } from './sim/bay'
import { construct, startPopulation } from './sim/assembly'
import { sites } from './sim/routes'
import { heading, vec } from './sim/kit'
import type { XYZ } from './world-contract'

const loaders={bay:populateBay,alpine:populateAlpine,district:populateDistrict,campo:populateCampo,galleria:populateGalleria}
export function populate(b:Bay,id:FieldSave['map']){
  b.settings.night=id==='galleria'?.68:id==='bay'?.113:id==='district'?.21:.069
  if(id==='alpine')b.settings.rain=.24
  return loaders[id](b)
}

function populateCampo(b:Bay) {
  const town=createCampo(b.surface,b.structure,b.collapse.bind(b))
  for(const p of town.props)construct(b,p.item,vec(p.pos),heading(p.yaw??0),p.tint)
  return {terrain:town,parts:[town],points:town.sites}
}

function populateAlpine(b:Bay) {
  const town=createAlpine(b.surface,b.structure,b.collapse.bind(b))
  for(const p of town.props)construct(b,p.item,vec(p.pos),heading(p.yaw??0),p.tint)
  return {terrain:town,parts:[town],points:town.sites}
}

function populateDistrict(b:Bay) {
  const town=createDistrict(b.surface,b.structure,b.collapse.bind(b))
  const place=(id:Parameters<typeof construct>[1],xyz:XYZ,yaw=0,tint?:number)=>
    construct(b,id,vec(xyz),heading(yaw),tint)
  for(const p of town.props)place(p.item,p.pos,p.yaw,p.tint)
  place('buggy',[-3.88,.9,18],-.13)
  place('wagon',[-4.7,.751,25.17],.21,0xc0ad75)
  place('auditor',[.09,.93,20.23],Math.PI)
  place('office',[4.67,.8,17],2.4)
  place('washer',[-5.37,.51,12.41],2.74)
  place('commode',[2.32,.68,11.43],-.3)
  place('foreman',[-26.8,.93,9.87],1.91)
  place('jet',[7.31,.86,37.28],-1.42)
  return {terrain:town,parts:[town],points:town.sites}
}

function populateBay(b:Bay) {
  const terrain=createScenery(b.surface)
  const collapse=b.collapse.bind(b)
  const parts=[terrain,createStation(b.surface,b.structure,collapse),createHarbor(b.surface,b.structure,collapse),createOutposts(b.surface,b.structure,collapse)]
  startPopulation(b)
  return {terrain,parts,points:sites}
}
