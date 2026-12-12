import type { Item } from '../sim/catalog'
import type { XYZ } from '../world-contract'

// These indices are saved on the chassis. Low byte = missing assemblies, high byte = broken glass.
// Centers are measured in vehicle space, independent of the animated hinge origins.
type Panel={id:Item;name:string;center:XYZ;out:XYZ}
export const panels:Panel[]=[
  {id:'estateFL',name:'doorFL',center:[-.8712,.181,-.372],out:[-1,0,0]},
  {id:'estateFR',name:'doorFR',center:[.8712,.181,-.372],out:[1,0,0]},
  {id:'estateRL',name:'doorRL',center:[-.782,.181,.5565],out:[-1,0,0]},
  {id:'estateRR',name:'doorRR',center:[.782,.181,.5565],out:[1,0,0]},
  {id:'estateHood',name:'hood',center:[0,.1062,-1.5595],out:[0,1,0]},
  {id:'estateNose',name:'bumperF',center:[0,-.28,-2.076],out:[0,0,-1]},
  {id:'estateTail',name:'bumperR',center:[0,-.28,2.076],out:[0,0,1]},
  {id:'estateLoad',name:'luggage',center:[0,1.1218,1.0545],out:[0,1,0]},
]

export const sidePoint=(s:number,y:number,z:number):XYZ=>[s*(.821-(y-.19)*.235),y,z]
type Pane={name:string;corners:XYZ[];normal:XYZ}
function side(name:string,s:number,a:number,b:number,c:number,d:number):Pane {
  return {name,corners:[sidePoint(s,.223,a),sidePoint(s,.223,b),sidePoint(s,.734,c),sidePoint(s,.734,d)],normal:[s,.235,0]}
}
export const panes:Pane[]=[
  side('glassFL',-1,-.832,.13,.13,-.349),
  side('glassFR',1,-.832,.13,.13,-.349),
  side('glassRL',-1,.206,.912,.912,.206),
  side('glassRR',1,.206,.912,.912,.206),
  {name:'windscreen',corners:[[-.781,.204,-.89],[.781,.204,-.89],[.673,.751,-.391],[-.673,.751,-.391]],normal:[0,.499,-.547]},
  {name:'glassRear',corners:[[-.758,.224,2.067],[.758,.224,2.067],[.653,.748,1.924],[-.653,.748,1.924]],normal:[0,.143,.524]},
  side('glassQL',-1,1.006,2.011,1.858,1.006),
  side('glassQR',1,1.006,2.011,1.858,1.006),
]
