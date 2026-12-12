import { Vector3 } from 'three'
import type { Breakage } from '../station/build'
import type { Collapse } from '../station/destruction'
import type { Surface } from '../world-contract'
import { baths } from './baths'
import { construction } from './construction'
import { Estate, sites, type District } from './estate'
import { housing } from './housing'
import { lockups } from './lockups'
import { market } from './market'
import { Prefab } from './panels'
import { pitch } from './pitch'
import { streetMap } from './paving'
import { roads } from './roads'
import { skyline } from './skyline'
import { street } from './street'
import { Ground } from './terrain'
import { verges } from './verges'
import { overcast } from './weather'

export type { District, DistrictProp } from './estate'

export function createDistrict(surface:Surface,breakable:Breakage,collapse?:Collapse):District {
  const city=new Estate(surface,breakable,collapse)
  const {sky,field}=overcast()
  const ground=new Ground(surface,field.rain)
  const facades=new Prefab()
  city.root.add(sky,ground.root)
  housing(city,facades)
  market(city)
  skyline(city,facades,field)
  roads(city)
  baths(city)
  construction(city)
  street(city)
  pitch(city)
  lockups(city)
  verges(city,field)
  city.lights.install(city.root)
  const point=new Vector3()
  let map:HTMLCanvasElement|undefined
  return {
    root:city.root,sites,props:city.props,
    chart() {
      map??=streetMap(city)
      return map
    },
    weather(rain,strobe) {
      field.rain.value=rain
      field.strobe.value=strobe
    },
    wake(point,power){field.gust.value.set(point.x,point.z,field.time.value,power)},
    impact(point,energy,radius) {
      ground.impact(point,energy,radius)
      for(const {g,reach} of city.zones)if(reach.distanceToPoint(point)<=radius)g.damage.impact(point,energy,radius)
      field.gust.value.set(point.x,point.z,field.time.value,energy)
    },
    restoreDamage(hits) {
      ground.restore(hits)
      for(const {g,reach} of city.zones)g.damage.restore(hits.filter(h=>reach.distanceToPoint(point.set(...h.p))<=h.radius))
      city.lights.reset()
      field.gust.value.z=-100
    },
    update(time,delta,eye,night) {
      field.time.value=time
      field.night.value=night
      facades.update(night)
      city.tick(delta,eye,night)
    },
  }
}
