import { Group, type Vector3 } from 'three'
import { SEA_LEVEL, type Outdoor, type Surface, type WorldHit } from '../world-contract'
import { CoastChart } from './coast'
import { DamageField } from './damage'
import { makeIslands } from './islands'
import { waterDetail } from './noise'
import { makeOcean } from './ocean'
import { makeSky } from './sky'
import { makeWhale } from './whale'
import { wildlife } from './wildlife'

interface Scenery extends Outdoor {
  chart():HTMLCanvasElement
  aboard(out?:Vector3):Vector3
  weather(rain:number,strobe:number):void
  impact(point:Vector3,energy:number,radius:number):void
  wake(point:Vector3,power:number):void
  restoreDamage(hits:WorldHit[]):void
}

export function createScenery(surface:Surface):Scenery {
  const root=new Group()
  root.name='Tumble Bay'
  const {sky,uniforms}=makeSky(waterDetail())
  root.add(sky)
  const damage=new DamageField(new CoastChart())
  const islands=makeIslands(root,surface,damage,uniforms.detail.value,uniforms.time)
  const life=wildlife(root,uniforms.time)
  const whale=makeWhale(root,uniforms.detail.value,surface,uniforms.time,uniforms.rain)
  const ocean=makeOcean(root,surface,uniforms,damage.chart.finish())
  return {
    root,
    aboard:whale.aboard,
    chart:()=>damage.chart.relief(),
    weather(rain,strobe) {
      uniforms.rain.value=rain
      uniforms.lightning.value=strobe
    },
    impact(point,energy,radius) {
      const hit:WorldHit={p:[point.x,point.y,point.z],energy,radius}
      damage.impact(hit)
      life.impact(point,energy,radius)
      whale.impact(point,energy,radius)
      const reach=radius*1.6+1.4
      const splash=1-Math.abs(point.y-SEA_LEVEL)/reach
      if(splash>0)ocean.wake(point,splash*energy*1.4)
    },
    wake(point,power) {
      ocean.wake(point,power)
      life.wake(point,power)
    },
    restoreDamage(hits) {
      damage.restore(hits)
      ocean.reset()
      life.reset()
      whale.reset()
    },
    update(time,delta,eye,night) {
      uniforms.time.value=time
      uniforms.night.value=night
      damage.update(delta)
      life.update(time,eye,night)
      whale.update(time,delta)
      ocean.update(eye)
      islands(eye)
    },
  }
}
