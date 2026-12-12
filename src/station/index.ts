import type { Collapse } from './destruction'
import { lightApron } from './lighting'
import { gardens } from './garden'
import { banks } from './banks'
import { terminal } from './terminal'
import { demolition } from './demolition'
import type { Vector3 } from 'three'
import type { Outdoor, Surface, WorldHit } from '../world-contract'
import { apron } from './apron'
import { Yard, type Breakage } from './build'
import { crane } from './crane'
import { Graphics } from './graphics'

export interface Station extends Outdoor {
  impact(point:Vector3,energy:number,radius:number):void
  restoreDamage(hits:WorldHit[]):void
}

export function createStation(surface: Surface, breakable: Breakage, collapse?: Collapse): Station {
  const g = new Yard(surface,breakable)
  g.damage.collapse=collapse
  const art = new Graphics(g)
  g.root.name = 'Tumble Bay ∙ Test Works'
  apron(g,art)
  crane(g,art)
  demolition(g,art)
  banks(g,art)
  const radar=terminal(g,art)
  const wind=gardens(g)
  const lights=lightApron(g)
  g.bake()
  art.bake(g)
  return {
    root:g.root,
    impact(point,energy,radius) {g.damage.impact(point,energy,radius)},
    restoreDamage(hits) {g.damage.restore(hits)},
    update(time,dt,_eye,night) {
      wind.value=time
      g.damage.update(dt,radar,time*.71)
      lights(time,night)
    },
  }
}
