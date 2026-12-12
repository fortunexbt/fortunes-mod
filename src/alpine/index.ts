import { Vector3 } from 'three'
import { Estate } from '../district/estate'
import type { Breakage } from '../station/build'
import type { Collapse } from '../station/destruction'
import type { Surface } from '../world-contract'
import { arrival } from './arrival'
import { tram } from './cable'
import { sky } from './climate'
import { forest } from './forest'
import { jumps } from './jump'
import { lakeside } from './lake'
import { Illumination, lights } from './lighting'
import { belvedere } from './lodge'
import { type Alpine, sites } from './plan'
import { cimaSorda } from './summit'
import { chart, snowCover } from './surface'
import { Mountain } from './terrain'

export type { Alpine } from './plan'

export function createAlpine(surface:Surface,breakable:Breakage,collapse?:Collapse):Alpine {
  const town=new Estate(surface,breakable,collapse)
  const {root,field}=sky()
  const snow=snowCover(field)
  const ground=new Mountain(surface,snow)
  town.root.name='Val Brina'
  town.root.add(root,ground.root)
  const lift=tram(town)
  jumps(town)
  belvedere(town)
  const illumination=new Illumination()
  forest(town,illumination)
  arrival(town,illumination)
  lakeside(town,illumination)
  cimaSorda(town,illumination)
  lights(town,illumination)
  illumination.install(town,snow)
  town.prop('buggy',[-14,55.01,65])
  town.prop('buggy',[0,55.036,79])
  town.prop('wagon',[8.17,54.73,63.4],-.09,0xb7a388)
  town.prop('wagon',[32,.73,-211],-.41,0xc0ad89)
  town.prop('jet',[32,54.89,101],-.54)
  town.prop('auditor',[4.6,54.93,86.29],2.42)
  let plan:HTMLCanvasElement|undefined
  const position=new Vector3()
  return {
    root:town.root,props:town.props,sites,
    step(time){lift.step(time)},
    chart(){plan??=chart(town);return plan},
    wake(point,power){field.buffet.value.set(point.x,point.z,field.time.value,power)},
    weather(rain,flash){field.storm.value=rain;field.flash.value=flash},
    impact(point,energy,radius) {
      ground.impact(point,energy,radius)
      for(const {g,reach} of town.zones)if(reach.distanceToPoint(point)<=radius)g.damage.impact(point,energy,radius)
      lift.impact(point,energy,radius)
      field.buffet.value.set(point.x,point.z,field.time.value,energy)
    },
    restoreDamage(hits) {
      ground.restore(hits)
      for(const {g,reach} of town.zones)g.damage.restore(hits.filter(h=>reach.distanceToPoint(position.set(...h.p))<=h.radius))
      lift.restore(hits)
      illumination.reset()
      field.buffet.value.z=-100
    },
    update(time,delta,eye,night) {
      field.time.value=time
      field.night.value=night
      lift.render(time)
      town.tick(delta,eye,night)
      illumination.tick(night)
    },
  }
}
