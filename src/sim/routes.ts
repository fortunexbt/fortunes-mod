import type { XYZ } from '../world-contract'
import type { FieldSave } from './record'

export type Site={name:string;pos:XYZ;yaw:number;pitch:number;short:string;kind:string}
export const sites:Site[]=[
  {name:'Test Deck',pos:[0,.92,25],yaw:0,pitch:-.112,short:'The main yard',kind:'Launch ramp · Workshop'},
  {name:'Crash Hall',pos:[-27.8,.92,31.9],yaw:0,pitch:.16,short:'Three test bays',kind:'Fracture · Load tests'},
  {name:'Breakwater',pos:[-47.6,.92,0],yaw:Math.PI*.5,pitch:-.057,short:'A bridge to the docks',kind:'Cruise · Cargo pier'},
  {name:'Landing Pier',pos:[0,.92,-111],yaw:Math.PI,pitch:.004,short:'Across the gap',kind:'Stunt landing'},
  {name:'Northwatch',pos:[-98,26.92,-190],yaw:0,pitch:.26,short:'The lighthouse',kind:'Sea cliffs'},
  {name:'Echo Ridge',pos:[154,15.92,-94],yaw:0,pitch:.34,short:'The signal station',kind:'Radio array'},
  {name:'Driftwood Cove',pos:[-132,-.08,105.5],yaw:0,pitch:.096,short:'The coast road',kind:'Fishing village'},
  {name:'Cloud nine',pos:[0,54,-120],yaw:-1.6,pitch:-.19,short:'Ride the whale',kind:'Moving observation deck'},
  {name:'Launch berth',pos:[12.11,.92,-104.5],yaw:-Math.PI*.5,pitch:-.775,short:'Landing Pier east',kind:'Twin harbor launches'},
]
export type TestId='basket'|'strike'|'demolition'|'gap'|'air'|'freight'|'forms'|'bounce'|'ducks'|'parking'|'ballast'|'tour'
  |'penalty'|'checkout'|'dive'|'annex'|'viaduct'|'skyline'
  |'ski'|'curling'|'repair'|'tram'|'slalom'|'summit'
  |'loading'|'fan'|'bank'|'sled'|'salvage'|'landing'
  |'express'|'matinee'|'refectory'|'upstairs'|'flume'|'bridge'|'clearance'|'plunge'|'nightShift'|'wake'|'solo'|'postale'
type RouteId='postale'|'wake'|'express'|'air'|'skyline'|'summit'|'slalom'|'bank'
export type Trial={
  map:FieldSave['map']
  name:string
  goal:string
  hint:string
  category:string
  spot:XYZ
  target:XYZ
  radius:number
  total:number
  medals:[number,number]
}&({id:RouteId;route:XYZ[]}|{id:Exclude<TestId,RouteId>;route?:undefined})
export const route:XYZ[]=[
  [0,9,-58],[0,13,-98],[47,10,-128],[77,8,-171],[104,12,-210],[140,34,-149],[142,32,-51],[64,23,20]
]
const skyline:XYZ[]=[[-112,32,-21],[-111,38,-74],[-95,39,-126],[-38,35,-124],[0,20,-90]]
const slalom:XYZ[]=[[-16.7,55.4,8],[-9.8,45.45,-29],[-18.35,27.86,-69],[-9.8,10.87,-109],[-17,2.28,-151]]
const summit:XYZ[]=[[-20,89,7],[-21,107,-50],[-22,129,-108],[-30,151,-166],[-68,151,-210]]
const bank:XYZ[]=[[-232,2.4,-148],[-228,5.9,-197],[-210,6.45,-225],[-183,5.9,-243],[-150,3,-247],[-92,2.4,-247]]
const express:XYZ[]=[[17.8,4.9,77],[17.8,7.2,38],[17.8,7.2,-19],[17.8,7.2,-50],[17.8,2.1,-82]]
const wake:XYZ[]=[
  [-80.8,-3.65,19],[-80.8,-3.65,-19],[-72,-3.65,-49],[-18,-3.65,-67],
  [17,-3.65,-67],[64,-3.65,-115],[77,-3.65,-171],[92,-3.65,-216]
]
const postale:XYZ[]=[
  [-24,14,5],[-20,23,-62],[7,26,-115],[64,27,-138],
  [119,19,-115],[144,13,-59],[137,20,2],[98,31,59],
  [34,32,63],[-23,32,29],[-87,28,23],[-149,25,65],
]
export const trials:Trial[]=[
  {map:'bay',id:'basket',name:'Nothing but air',category:'Precision',goal:'Send a beach ball through the floating ring.',hint:'Hold left click on a ball. Aim through the ring and press F to throw.',spot:[0,.92,11.4],target:[0,4.52,-12],radius:3.34,total:1,medals:[5,14]},
  {map:'bay',id:'strike',name:'Ten down',category:'Physics',goal:'Knock over all ten pins on the test deck.',hint:'Press F on the wrecking ball. Use Pulse (2) to clear any stragglers.',spot:[0,.92,17],target:[0,.6,-6.2],radius:3,total:10,medals:[4,12]},
  {map:'bay',id:'demolition',name:'Bring the house down',category:'Demolition',goal:'Break 28 pieces of Crash Hall.',hint:'Hold left click to charge Pulse. Release at a support, then aim for the windows.',spot:[-29.5,.92,33],target:[-26,4.2,24.4],radius:15,total:28,medals:[8,22]},
  {map:'bay',id:'gap',name:'Pier pressure',category:'Driving',goal:'Land the buggy on the far pier.',hint:'Hold W straight up the ramp. For gold, add a short burst of Shift at the start.',spot:[0,1.08,27],target:[0,1,-108],radius:12.6,total:1,medals:[5.6,8.5]},
  {map:'bay',id:'air',route,name:'Airmail',category:'Flight',goal:'Fly the skimmer through every gate in order.',hint:'W flies forward. A and D turn. Space climbs, Ctrl descends. Ease off W in turns.',spot:[0,4,-21],target:route[0],radius:9.25,total:route.length,medals:[34,55]},
  {map:'bay',id:'freight',name:'Special delivery',category:'Construction',goal:'Deliver the orange crate to the ring across the bridge.',hint:'Click the crate, then the center of the rear bumper. Press E and drive with W.',spot:[-20.05,.92,2.77],target:[-116,.85,0],radius:6,total:1,medals:[12,28]},
  {map:'bay',id:'forms',name:'In triplicate',category:'Office hours',goal:'Print a damage report through each hoop.',hint:'Aim at the copier behind the lit hoop and press E. Follow the light.',spot:[-124,.92,5.6],target:[-123.894,1.52,.1],radius:.91,total:3,medals:[4.5,10]},
  {map:'bay',id:'bounce',name:'Paid leave',category:'Ragdolls',goal:'Bounce Pip through the overhead ring.',hint:'Hold left click on the orange tray. Lift it over the launch pad and release.',spot:[-1.7,.92,-90.5],target:[0,4.85,-100],radius:3.5,total:1,medals:[5,12]},
  {map:'bay',id:'ducks',name:'Flock control',category:'Gravity',goal:'Pull ten rubber ducks into the circle.',hint:'Carry the purple orb to the center with Lift. Press E to start the countdown.',spot:[0,.92,-5.7],target:[0,.114,-13],radius:4.2,total:10,medals:[5.5,12]},
  {map:'bay',id:'parking',name:'Courtesy shuttle',category:'Driving',goal:'Make two full stops on Landing Pier.',hint:'Drive with W. Release W and hold Space to brake inside each ring.',spot:[0,.702,-84],target:[0,.114,-99],radius:4.4,total:2,medals:[8,16]},
  {map:'bay',id:'ballast',name:'Excess baggage',category:'Construction',goal:'Send the balloon platform through the sky ring.',hint:'Left click both orange weights with Recycle. Keep all four balloons.',spot:[-124,.92,8.05],target:[-124,6.2,-1.5],radius:3.75,total:3,medals:[4,10]},
  {map:'bay',id:'tour',name:'Site inspection',category:'Teamwork',goal:'Lead both visitors to the bridge entrance.',hint:'Press E on the clerk. Turn around, find the foreman at the ring and press E again.',spot:[-19,.92,0],target:[-35.5,.114,0],radius:5,total:3,medals:[12,22]},
  {map:'district',id:'penalty',name:'Hat trick',category:'Sports',goal:'Put three beach balls between the goalposts.',hint:'Aim at the center of each ball and press F. Keep the shots low.',spot:[-112,.92,25],target:[-112,1.15,1.45],radius:1.2,total:3,medals:[4,10]},
  {map:'district',id:'checkout',name:'Unexpected item',category:'Groceries',goal:'Put both watermelons in the trolley intact.',hint:'Hold left click to lift a melon. Lower it over the basket and release.',spot:[-30,.92,-4.4],target:[-30,1,-9.2],radius:.72,total:2,medals:[8,20]},
  {map:'district',id:'dive',name:'Dry run',category:'Diving',goal:'Jump off the diving board and land in the ring.',hint:'Walk forward with W. Tap Space just before the edge. The pool is closed.',spot:[75.352,5.274,-34.43],target:[75.352,-2.548,-25.9],radius:2.35,total:1,medals:[2.6,5]},
  {map:'district',id:'annex',name:'Open plan',category:'Renovation',goal:'Open the brick wall and step inside. Keep both columns.',hint:'Tap Pulse at the center. Walk to the ring and jump over any rubble.',spot:[-78,.92,-91.5],target:[-78,1.15,-99.82],radius:1.85,total:2,medals:[5,13]},
  {map:'district',id:'viaduct',name:'Missing link',category:'Driving',goal:'Jump the viaduct in the wagon and park at the far end.',hint:'Hold W and Shift up the ramp. Release both and brake with Space before the stop.',spot:[0,.702,-8],target:[0,7.5,-75],radius:5.2,total:2,medals:[8,16]},
  {map:'district',id:'skyline',route:skyline,name:'Rent control',category:'Flight',goal:'Fly over the stands, round the crane and down to the road.',hint:'W flies forward. Climb with Space and descend with Ctrl. Ease off W to turn.',spot:[-112,15,39],target:skyline[0],radius:9.5,total:skyline.length,medals:[16,28]},
  {map:'alpine',id:'ski',name:'Winter tires',category:'Ski jump',goal:'Fly off the high jump and land the buggy on the ice.',hint:'Hold W on the way down. Go straight through the ring. Leave Shift alone.',spot:[25,99.89,30],target:[25,100.8,12],radius:7.8,total:3,medals:[9.6,14]},
  {map:'alpine',id:'curling',name:'Executive curling',category:'Ice sports',goal:'Slide the office chair to a stop on the painted target.',hint:'Aim at the backrest and press E to give it a spin. Let it coast.',spot:[43,.92,-242],target:[43,.114,-263],radius:3.95,total:1,medals:[6,12]},
  {map:'alpine',id:'repair',name:'Room service',category:'Maintenance',goal:'Fix the monitor, copier and piano at the Belvedere.',hint:'Press H on each lit object. The copier is behind you, the piano across the lobby.',spot:[49,54.92,50.5],target:[47.065,55.53,51.23],radius:.84,total:3,medals:[6,14]},
  {map:'alpine',id:'tram',name:'Hand luggage',category:'Construction',goal:'Weld both cases together and raise them above the ring.',hint:'Click each case with Weld. Switch to Lift (1), grab either case and look up.',spot:[-30.54,58.52,49.79],target:[-30.54,58.89,46.9],radius:1.41,total:2,medals:[5,12]},
  {map:'alpine',id:'slalom',route:slalom,name:'Pista 7',category:'Slalom',goal:'Thread the buggy through the downhill gates in order.',hint:'Use short taps of A and D. Release W on the steep section to keep control.',spot:[-14,54.9,37],target:slalom[0],radius:4.15,total:slalom.length,medals:[12,22]},
  {map:'alpine',id:'summit',route:summit,name:'Above the line',category:'Flight',goal:'Follow the cableway up and turn over the summit.',hint:'Climb with Space. Hold W along the cables and turn left over the top station.',spot:[-20,74,54],target:summit[0],radius:10.75,total:summit.length,medals:[16,26]},
  {map:'campo',id:'loading',name:'Handle with care',category:'Forklift',goal:'Lift the pallet, carry it into the ring and set down all four cartons.',hint:'Drive under with W. Lift with Space, coast into the ring and lower with Ctrl.',spot:[-69,.76,18],target:[-69,.114,8.35],radius:3.3,total:3,medals:[9,20]},
  {map:'campo',id:'fan',name:'Table fan',category:'Mechanisms',goal:'Fit an axle and spin the turntable twice.',hint:'Click the top of the orange deck, then the blue base. Press E on either fan.',spot:[29,.92,10.6],target:[29,1.35,6],radius:1.75,total:3,medals:[5,12]},
  {map:'campo',id:'bank',route:bank,name:'Right of way',category:'Circuit',goal:'Take the estate car through the banked north bend.',hint:'Hold W on the straight. Tap D through the bend and aim for the next gate.',spot:[-232,.714,-94],target:bank[0],radius:9.75,total:bank.length,medals:[14,24]},
  {map:'campo',id:'sled',name:'Assembly required',category:'Workshop',goal:'Complete the drag sled and send it through the gate.',hint:'Weld the orange fan to the blue deck. Press E on either fan to start both.',spot:[-27,.92,26],target:[-27,1.8,-19],radius:5,total:2,medals:[6,14]},
  {map:'campo',id:'salvage',name:'Deep storage',category:'Salvage',goal:'Raise the sunken deck through the ring.',hint:'Tether the orange balloon to a blue one. Press E on a balloon to start the lift.',spot:[141,.92,-58.8],target:[141,-2.1,-72],radius:4,total:2,medals:[10,18]},
  {map:'campo',id:'landing',name:'Dead center',category:'Long jump',goal:'Land the buggy inside the smallest painted circle.',hint:'Hold W in the center lane. For gold, add a brief burst of Shift at the start.',spot:[0,.9,34],target:[0,18,-124],radius:12,total:2,medals:[9,15]},
  {map:'galleria',id:'express',route:express,name:'Drive-through',category:'Driving',goal:'Take the buggy upstairs and out through the back windows.',hint:'Hold W. Stay straight past the shops, through the glass and into the car park.',spot:[17.8,.997,111],target:express[0],radius:4.15,total:express.length,medals:[8,14]},
  {map:'galleria',id:'refectory',name:'Bottomless soda',category:'Wiring',goal:'Wire a timer to the vending machine and collect three cans.',hint:'Click the orange timer, then the vending machine. E on the timer changes the rate.',spot:[0,.92,-24],target:[1.53,.968,-30],radius:1.55,total:3,medals:[6,15]},
  {map:'galleria',id:'matinee',name:'Four on the floor',category:'Music',goal:'Play the four pianos by crossing their beams in order.',hint:'Run through the rings with W and Shift. Watch for the lights on the pianos.',spot:[0,.92,-13.1],target:[0,1.11,-19],radius:2.23,total:4,medals:[3.1,7]},
  {map:'galleria',id:'upstairs',name:'Going up',category:'Delivery',goal:'Carry the parcel up the escalator and leave it at the top.',hint:'Grab the box. Aim at the landing, walk up the left escalator, then release.',spot:[-11.61,.92,27.8],target:[-11.61,6.42,8.35],radius:2.67,total:1,medals:[6,21]},
  {map:'galleria',id:'flume',name:'Water optional',category:'Physics',goal:'Roll the wrecking ball down the dry flume and through the ring.',hint:'Right click the orange ball to unpin it. The slide will do the rest.',spot:[87.914,5.68,-22.05],target:[83.78,-1.23,3.8],radius:2.44,total:1,medals:[6.5,12]},
  {map:'galleria',id:'clearance',name:'Everything must go',category:'Demolition',goal:'Remove all six panes of the appliance shop window.',hint:'Charge Pulse on the glass. Check both sides of the doorway for survivors.',spot:[15.1,.92,8.5],target:[22.06,1.811,5.25],radius:1.42,total:6,medals:[5,16]},
  {map:'galleria',id:'nightShift',name:'Night shift',category:'Precision',goal:'Keep the beacon on with the orange shipping crate.',hint:'Lift the crate onto the striped pressure pad. Let it come to rest before walking away.',spot:[-50,.92,-28.6],target:[-46.5,.075,-33.5],radius:1.22,total:1,medals:[4,13]},
  {map:'galleria',id:'bridge',name:'Half price',category:'Demolition',goal:'Drop the left half of the skybridge. Keep the right half standing.',hint:'Aim up at the lit ring. Charge Pulse and hit the underside twice if necessary.',spot:[-3.23,.92,-8.7],target:[-3.26,5.16,-14.5],radius:1.7,total:1,medals:[4.8,12]},
  {map:'galleria',id:'plunge',name:'No running',category:'Stunt',goal:'Dive through the hoop above the empty swimming pool.',hint:'Sprint with Shift and W. Press K at the edge to dive. Use Space to kick.',spot:[80,.92,24],target:[80,1.31,10.6],radius:2.65,total:1,medals:[1.6,4]},
  {map:'bay',id:'wake',name:'No wake zone',category:'Powerboat',goal:'Race under Breakwater and through Needle Arch. The jump is optional.',hint:'W for throttle. Turn right through the gap, then left. Hold Shift after gate six.',spot:[-80.8,-3.85,53],target:wake[0],route:wake,radius:9,total:wake.length,medals:[22.5,34]},
  {map:'campo',id:'solo',name:'First solo',category:'Flight school',goal:'Fly through the hoop, then land and stop inside the glowing ring.',hint:'Hold W to take off. At the chime, let go and hold S for a gentle landing.',spot:[-24,1.19,116],target:[-24,20,-33],radius:20,total:2,medals:[18.5,32]},
  {map:'campo',id:'postale',name:'Last collection',category:'Air race',goal:'Race around Radio Campo, skim La Vasca and turn left over the hangar.',hint:'Hold W. Bank early with A and D. Tap Ctrl over the pool and Space near the bar.',spot:[-24,1.19,116],target:postale[0],route:postale,radius:16,total:postale.length,medals:[36.5,53]},
]
export function siteName(x:number,y:number,z:number){
  if(y<-4.4)return 'Below the tide'
  if(Math.abs(x)<=53&&Math.abs(z)<=53){
    if(x<-15&&z>9&&z<28)return 'Crash Hall'
    if(x>15&&z<-5)return 'Control'
    if(x>15&&z>10&&z<31)return 'Skate Park'
    if(x<-16&&z<-8)return 'Crane Yard'
    if(z<-31)return 'Launch'
    return 'Test Deck'
  }
  if(Math.abs(z)<18.5&&x< -51&&x> -142)return x> -109?'Breakwater':'Freight Pier'
  if(Math.abs(x)<14&&z< -78&&z> -139)return 'Landing Pier'
  for(const s of sites.slice(4,7))if(Math.hypot(s.pos[0]-x,s.pos[2]-z)<50)return s.name
  if(Math.hypot(77-x,-171-z)<38)return 'Needle Arch'
  if(Math.hypot(-196-x,38-z)<38)return 'West Channel'
  return y>2.5?'Outer Islands':'Open Water'
}
export function lineTime(secs:number) {
  const ticks=Math.floor(Math.max(0,secs)*100)
  const two=(n:number)=>String(n).padStart(2,'0')
  return `${two(Math.floor(ticks/6000))}:${two(Math.floor(ticks/100)%60)}.${two(ticks%100)}`
}
