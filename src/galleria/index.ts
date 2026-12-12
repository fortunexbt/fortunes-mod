import { Vector3 } from 'three'
import { Estate } from '../district/estate'
import { overcast } from '../district/weather'
import { construct } from '../sim/assembly'
import type { Bay } from '../sim/bay'
import { heading,vec } from '../sim/kit'
import type { Breakage } from '../station/build'
import type { Collapse } from '../station/destruction'
import type { Surface } from '../world-contract'
import { chart } from './chart'
import { drive } from './drive'
import { food } from './food'
import { gallery } from './gallery'
import { lido } from './lido'
import { Lighting } from './lights'
import { piazza } from './piazza'
import { type Galleria,sites } from './plan'
import { shops } from './shops'
import { street } from './street'
import { transit } from './transit'

export type { Galleria } from './plan'

export function createGalleria(surface:Surface,breakable:Breakage,collapse?:Collapse):Galleria {
  const town=new Estate(surface,breakable,collapse)
  const {sky,field}=overcast()
  const light=new Lighting()
  sky.name='Sera in periferia'
  town.root.name='Galleria Aurora'
  town.root.add(sky)
  gallery(town,light)
  const escalators=transit(town)
  const water=piazza(town,light)
  shops(town,light)
  food(town,light)
  drive(town,light)
  street(town,light)
  lido(town,light)
  light.install(town)
  let map:HTMLCanvasElement|undefined
  const p=new Vector3()
  return {
    root:town.root,sites,props:town.props,
    chart(){map??=chart();return map},
    weather(rain,flash){field.rain.value=rain;field.strobe.value=flash},
    wake(point,power){field.gust.value.set(point.x,point.z,field.time.value,power)},
    step(time){escalators.step(time)},
    impact(point,energy,radius) {
      for(const {g,reach} of town.zones)if(reach.distanceToPoint(point)<=radius)g.damage.impact(point,energy,radius)
      field.gust.value.set(point.x,point.z,field.time.value,energy)
    },
    restoreDamage(hits) {
      for(const {g,reach} of town.zones)g.damage.restore(hits.filter(h=>reach.distanceToPoint(p.set(...h.p))<=h.radius))
      field.gust.value.z=-100
    },
    update(time,delta,eye,night) {
      field.time.value=time
      field.night.value=night
      water(time)
      escalators.render(time)
      town.tick(delta,eye,night)
      light.update(night)
    },
  }
}

export function populateGalleria(b:Bay) {
  const town=createGalleria(b.surface,b.structure,b.collapse.bind(b))
  for(const p of town.props){
    const group=construct(b,p.item,vec(p.pos),heading(p.yaw??0),p.tint)
    // Tele Aurora occupies channel eight, leaving channel one free for newcomers.
    if(p.item==='camera'||p.item==='television')group[0].spec={...group[0].spec,dial:7}
  }
  return {terrain:town,parts:[town],points:town.sites}
}
