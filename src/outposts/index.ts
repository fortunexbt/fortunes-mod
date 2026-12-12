import type { Surface } from '../world-contract'
import type { Station } from '../station'
import { Yard, type Breakage } from '../station/build'
import type { Collapse } from '../station/destruction'
import { Graphics } from '../station/graphics'
import { cove } from './cove'
import { echoRidge } from './echo'
import { northwatch } from './northwatch'

export function createOutposts(surface:Surface,breakable:Breakage,collapse?:Collapse):Station {
  const g=new Yard(surface,breakable)
  g.damage.collapse=collapse
  g.root.name='Outer stations'
  const art=new Graphics(g,1024)
  const beacon=northwatch(g,art)
  echoRidge(g,art)
  cove(g,art)
  g.bake('Outer stations')
  art.bake(g)
  return {
    root:g.root,
    impact(point,energy,radius){g.damage.impact(point,energy,radius)},
    restoreDamage(hits){g.damage.restore(hits)},
    update(time,dt,_eye,night) {
      g.damage.update(dt)
      beacon(time,night)
      g.materials.lamp.color.setHex(0xffe1ad).multiplyScalar(1.18+night*5.72)
      g.materials.red.color.setHex(0xff2511).multiplyScalar((time%2<.24?4.7:.68)*(1+night*1.74))
    },
  }
}
