import type { Group, Mesh } from 'three'
import { crate, plank, drum, cone, container, beam, plate, cube } from './cargo'
import { sofa, fridge, piano } from './furniture'
import { ball, buoy, duck, thruster } from './toys'
import { head, torso, arm, leg } from './pip'
import { surface } from './surfaces'
import { buggy, tire, jet } from './vehicles'

export { cockpit } from './vehicles'

const builders: Record<string,()=>Group> = {
  buggy, tire, jet, head, torso, arm, leg, crate, plank, drum, cone, container,
  beam, plate, cube, sofa, fridge, piano, ball, buoy, duck, thruster,
}
const models = new Map<string,Group>()

/** Geometry and materials are shared. Transforms, wheel pivots and rotors belong to the caller. */
export function model(id:string,tint?:number): Group {
  let template = models.get(id)
  if (!template) {
    const build = builders[id]
    if (!build) throw new RangeError(`Unknown model ${id}`)
    template = build()
    template.name = id
    models.set(id,template)
  }
  const group = template.clone()
  if (tint !== undefined) group.traverse(part=>{
    if (part.userData.paint) (part as Mesh).material = surface(part.userData.paint,tint)
  })
  return group
}
