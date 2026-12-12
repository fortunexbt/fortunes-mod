import { Vector3 } from 'three'
import { Estate } from '../district/estate'
import type { Breakage } from '../station/build'
import type { Collapse } from '../station/destruction'
import type { Surface } from '../world-contract'
import { espressoBar } from './bar'
import { borgo } from './borgo'
import { chart } from './chart'
import { circuit } from './circuit'
import { Meadow } from './grass'
import { hangar } from './hangar'
import { fieldCover } from './land'
import { groves } from './orchard'
import { type Campo, sites } from './plan'
import { relay } from './radio'
import { ramps } from './ramps'
import { countrySky } from './sky'
import { Course } from './terrain'
import { vasca } from './vasca'

export type { Campo } from './plan'

export function createCampo(surface:Surface,breakable:Breakage,collapse?:Collapse):Campo {
  const area=new Estate(surface,breakable,collapse)
  const {root,field}=countrySky()
  const cover=fieldCover(field)
  const terrain=new Course(surface,cover.ground)
  const meadow=new Meadow(field,cover.map)
  area.root.name='Campo Volo'
  area.root.add(root,terrain.root,meadow.mesh)
  ramps(area)
  const signals=circuit(area)
  espressoBar(area)
  hangar(area)
  relay(area)
  vasca(area)
  borgo(area)
  groves(area,field)
  area.lights.install(area.root)
  const position=new Vector3()
  let plan:HTMLCanvasElement|undefined
  return {
    root:area.root,sites,props:area.props,
    chart(){plan??=chart(area);return plan},
    step(time){field.time.value=time;signals(time)},
    weather(rain,flash){field.rain.value=rain;field.flash.value=flash},
    wake(p,power){field.wake.value.set(p.x,p.z,field.time.value,power)},
    impact(point,energy,radius) {
      terrain.impact(point,energy,radius)
      meadow.scar(point.x,point.y,point.z,radius)
      for(const {g,reach} of area.zones)if(reach.distanceToPoint(point)<=radius)g.damage.impact(point,energy,radius)
      field.wake.value.set(point.x,point.z,field.time.value,energy)
    },
    restoreDamage(hits) {
      terrain.restore(hits)
      area.lights.reset()
      meadow.restore(hits)
      for(const {g,reach} of area.zones)g.damage.restore(hits.filter(h=>reach.distanceToPoint(position.set(...h.p))<=h.radius))
      field.wake.value.z=-200
    },
    update(time,delta,eye,night) {
      field.time.value=time
      field.night.value=night
      area.tick(delta,eye,night)
    },
  }
}
