import type { XYZ } from '../world-contract'

export const categories = ['Rides','People','Chaos','Junk','Machinery','Materials','Salvage','Assemblies','Oddities'] as const
export type Category = typeof categories[number]
export type Matter = 'steel'|'concrete'|'brick'|'wood'|'glass'|'rubber'|'cloth'|'plastic'|'foam'
export type Building = 'steel'|'concrete'|'brick'|'wood'|'glass'
export type Shape = 'box'|'ball'|'cylinder'|'tire'|'buggy'|'wagon'|'forklift'|'pallet'|'jet'|'duck'|'couch'|'chair'|'toilet'|'bin'|'stop'|'desk'|'capsule'|'cone'|'wedge'|'debris'
export type Part = {
  label: string
  category: Category
  description: string
  size: XYZ
  mass: number
  material: Matter
  shape?: Shape
  bounce?: number
  strength?: number
  hidden?: boolean
}
const part = (category: Category, label: string, description: string, size: XYZ, mass: number, material: Matter, opt: Partial<Part>={}):Part =>
  ({category,label,description,size,mass,material,...opt})
export const parts = {
  buggy: part('Rides','Stunt buggy','Long-travel suspension and an overdrive motor. Press E to drive.',[2.34,1.58,3.6],680,'steel',{shape:'buggy'}),
  wagon: part('Rides','Family estate','Three suitcases, four doors and a taxi meter. Press E to drive.',[1.87,1.93,4.52],1320,'steel',{shape:'wagon'}),
  forklift: part('Rides','Forklift','Rear steer. Space raises, Ctrl lowers and F tips the forks.',[1.5,2.52,4.11],2480,'steel',{shape:'forklift'}),
  jet: part('Rides','Fan skimmer','Twin electric fans. Hold Space to climb or Ctrl to descend.',[3.4,1.35,3.8],335,'steel',{shape:'jet'}),
  puck: part('Chaos','Late fee','A very loud desk bell. E starts the countdown.',[.49,.28,.49],6,'steel',{shape:'cylinder'}),
  flux: part('Chaos','Gravity bomb','Folds loose objects into a tight knot. E to start.',[.99,.99,.99],24,'steel',{shape:'ball'}),
  shock: part('Chaos','Pressure drum','An industrial shockwave in a battered can. E to start.',[1.26,1.66,1.26],94,'steel',{shape:'cylinder'}),
  scatter: part('Chaos','Popcorn machine','Splits into a shower of secondary bursts. E to start.',[1.59,1.39,1.59],105,'steel',{shape:'cylinder'}),
  nova: part('Chaos','Sunset clause','An artificial sun for one very bad day. The shock rolls across the map. E to start.',[2.72,2.72,2.72],378,'steel',{shape:'ball'}),
  auditor: part('People','The accountant','Arrived for a routine audit. Press E to make him follow you.',[.71,1.81,.36],81,'cloth'),
  foreman: part('People','Shift supervisor','Keeps walking into things. Press E to ask him along.',[.71,1.84,.36],81,'cloth'),
  toilet: part('Junk','Porcelain toilet','A conventional fixture. Flush with E.',[.475,.86,.785],32,'concrete',{shape:'toilet',strength:386}),
  chair: part('Junk','Office chair','Five casters. No brakes.',[.682,1.13,.685],14,'cloth',{shape:'chair'}),
  bin: part('Junk','Dumpster','Rusted steel, mostly empty. Rings beautifully.',[2.12,1.46,1.38],168,'steel',{shape:'bin',strength:1890}),
  stop: part('Junk','Stop sign','A sign on a weighted concrete base.',[.79,2.4,.51],24,'steel',{shape:'stop',strength:831}),
  bottle: part('Junk','Glass bottle','Green glass. Poor structural integrity.',[.102,.326,.102],.88,'glass',{shape:'cylinder',strength:8}),
  monitor: part('Junk','CRT monitor','A surprisingly heavy home computer display.',[.568,.497,.543],21,'plastic',{strength:218}),
  washer: part('Junk','Washing machine','Press E for the spin cycle. It may travel.',[.71,.935,.731],86,'steel',{strength:1320}),
  cart: part('Junk','Shopping trolley','A steel basket on four badly aligned wheels.',[.64,1.083,1.102],21,'steel',{shape:'bin'}),
  form: part('Junk','Damage report','A rejected insurance claim.',[.21,.012,.297],.016,'cloth',{hidden:true}),
  printer: part('Junk','Photocopier','The machine that started it all. Press E to print.',[.811,1.131,.721],78,'plastic',{strength:860}),
  desk: part('Junk','Office desk','Veneer top, steel legs, three drawers stuck shut.',[1.74,.784,.814],47,'wood',{shape:'desk',strength:950}),
  melon: part('Junk','Watermelon','A field test for the laws of motion.',[.358,.334,.358],5.3,'foam',{shape:'ball',strength:20}),
  boardroom: part('Assemblies','Middle management','A swivel chair, four live axles and nowhere important to be. Press E on the chair.',[2.82,1.93,3.2],146,'steel'),
  airchair: part('Assemblies','Corporate ladder','A chair on a balloon platform. Press E on the cushion, then Space to take off.',[3.8,5,4],98,'steel'),
  couchsurf: part('Assemblies','Sofa express','An overstuffed two-seater on a powered skid. Press E on the cushions.',[2.45,1.28,3.2],172,'steel'),
  drone: part('Assemblies','First class','A porcelain quadcopter. Sit down with E and press Space to leave the ground.',[2.92,1.38,3.2],196,'steel'),
  dispatch: part('Assemblies','Mobile office','Six tyres, a trolley and a photocopier. Use the basket to drive or the copier to print.',[2.82,1.93,3.2],265,'steel'),
  carousel: part('Assemblies','Mandatory fun','Office furniture on a turntable. Press E on a motor and stand well back.',[6.1,2.1,6.1],205,'steel'),
  swing: part('Assemblies','Lunch break','A park bench suspended on two ropes. Give it a push with Lift.',[4.2,4.6,2.6],223,'steel'),
  dominoes: part('Assemblies','Exit interview','Twenty-four bricks on end. Nudge the first one to start a chain reaction.',[4.7,1.2,17.8],840,'brick'),
  suspension: part('Assemblies','Swing bridge','A timber footbridge. Anchor the ends over water and let the middle sag.',[3.5,.17,7.44],216,'wood'),
  tower: part('Assemblies','Building permit','Nine stories of interlocked timber. Try pulling a plank from the bottom.',[3.5,1.57,3.5],810,'wood'),
  cradle: part('Assemblies','Desk ornament','Five wrecking balls on cables. Lift an end ball and release.',[8,6.4,1.4],2203,'steel'),
  trolley: part('Assemblies','Express checkout','Twin fans on a shopping trolley. Press E on the basket to drive.',[1.87,1.14,1.85],71,'steel'),
  commode: part('Assemblies','Executive transport','A porcelain throne on a powered skid. Press E on the seat to drive.',[2,1.18,3.2],117,'steel'),
  office: part('Assemblies','Entire department','An office, packed flat for easy deployment.',[3.4,1.51,2.1],157,'wood'),
  bottles: part('Assemblies','Bottle bank','Twenty-one glass bottles in a tight formation.',[1.4,.336,.76],18.5,'glass'),
  auditHead:part('People','The accountant','',[.206,.284,.232],5.2,'cloth',{hidden:true}),
  workerHead:part('People','Shift supervisor','',[.217,.313,.232],5.4,'cloth',{hidden:true}),
  limb:part('People','Ragdoll','',[.21,.33,.2],3.06,'cloth',{hidden:true}),
  pip: part('Oddities','Pip','A very patient crash-test volunteer. Six articulated parts.',[1,1.88,.5],63,'cloth'),
  ball: part('Oddities','Beach ball','Float it, bounce it or send it through a ring.',[1.2,1.2,1.2],3.7,'rubber',{shape:'ball',bounce:.87}),
  duck: part('Oddities','Rubber duck','Excellent buoyancy. Questionable steering.',[1.35,1.2,1.48],8,'rubber',{shape:'duck',bounce:.5}),
  buoy: part('Machinery','Lift balloon','Tie it to cargo with a cable. Adds lift as soon as it spawns.',[1.3,1.7,1.3],5,'cloth',{shape:'ball',bounce:.52}),
  thruster: part('Machinery','Thruster','Attach with a weld. Press E to toggle its thrust.',[.72,.98,.72],25,'steel',{shape:'cylinder'}),
  tire: part('Machinery','All-terrain tire','Grippy tread. Use an axle to build a trailer.',[.35,.94,.94],17,'rubber',{shape:'tire',bounce:.37}),
  spring: part('Machinery','Launch pad','Anchor to a floor. Kicks anything that lands on it high into the air.',[3,.36,3],82,'steel'),
  vortex: part('Machinery','Gravity well','Press E to draw loose objects into a swirling column.',[1.64,.52,1.64],52,'steel',{shape:'cylinder'}),
  bowling: part('Oddities','Wrecking ball','One solid steel sphere. Try a pendulum swing.',[1.32,1.32,1.32],430,'steel',{shape:'ball',bounce:.11}),
  pendulum: part('Oddities','Pendulum','Hardened steel.',[1.32,1.32,1.32],430,'steel',{shape:'ball',bounce:.986,hidden:true}),
  pin: part('Oddities','Bowling pin','Weighted at the base for a spectacular strike.',[.53,1.48,.53],7,'plastic',{shape:'capsule'}),
  cube: part('Materials','Build block','A one-metre cube. A solid start for any machine.',[1,1,1],36,'plastic'),
  plank: part('Materials','Scaffold plank','Light timber for a bridge, a ramp or a raft.',[.6,.17,3.5],18,'wood',{strength:500}),
  beam: part('Materials','Steel beam','Structural steel for frames and swinging arms.',[.3,.3,3],53,'steel'),
  plate: part('Materials','Chassis plate','A rigid foundation for something faster.',[2,.2,3.2],64,'steel'),
  skid: part('Materials','Skid plate','Waxed steel for a sled or a towed load. Slides well on rough ground.',[2,.2,3.2],64,'steel'),
  ramp: part('Materials','Kick ramp','Angle the jump with the rotate control. Anchor it to stay put.',[4,1.58,5.6],145,'steel',{shape:'wedge'}),
  pane: part('Materials','Glass pane','A brittle safety pane. High impacts shatter it.',[2.2,2,.09],20,'glass',{strength:85}),
  wall: part('Materials','Concrete slab','Reinforced cladding. Fractures under heavy impact.',[3,2.4,.33],280,'concrete',{strength:990}),
  brick: part('Materials','Brickwork','Lay a wall or stack a line of giant dominoes.',[1.2,.6,.35],35,'brick',{strength:390}),
  pallet: part('Salvage','Wooden pallet','Two fork pockets. Drive straight in between the runners.',[1.4,.2,1.22],24,'wood',{shape:'pallet',strength:440}),
  freight: part('Assemblies','Loaded pallet','Four fragile cartons, one pallet and no straps.',[1.4,.82,1.22],88,'wood'),
  carton: part('Salvage','Freight carton','',[.652,.61,.568],16,'wood',{strength:174,hidden:true}),
  horse: part('Oddities','Rocking horse','The staff gym. Press E to start rocking.',[.56,1.14,1.44],24,'wood',{strength:555}),
  billiards: part('Oddities','Pool table','Six working pockets. E racks the balls. Press E again to break.',[1.674,.924,2.98],196,'wood',{strength:1890}),
  poolBall: part('Oddities','Pool ball','Stand behind it and press E to take the shot.',[.106,.106,.106],.31,'plastic',{shape:'ball',bounce:.88}),
  deskFan: part('Machinery','Desk fan','Point the cage at loose objects. E starts the motor.',[693/1000,910/1000,462/1000],8.4,'steel',{strength:235}),
  beacon: part('Machinery','Road beacon','Press E for a rotating amber warning light.',[.326,.409,.326],3.1,'plastic',{shape:'cylinder',strength:135}),
  vending: part('Junk','Soda machine','No change given. Press E to dispense a can.',[1.06,1.91,.891],173,'steel',{strength:1820}),
  soda: part('Junk','Warm soda','Shake well. Press E to open away from face.',[.086,.146,.086],.39,'steel',{shape:'cylinder',strength:26}),
  tape: part('Junk','Packing tape','A cast metal dispenser. E snaps off a length of tape.',[.225,.266,.396],2.7,'steel',{strength:180}),
  standee: part('People','Employee of the month','One colleague on cardboard. Press E to knock him flat or stand him up.',[.674,1.846,.46],5.4,'wood',{strength:97}),
  hopper: part('Oddities','Space hopper','An inflatable seat with no restraint. E gives it a bounce.',[.77,.951,.77],4.6,'rubber',{bounce:.803}),
  angleLamp: part('Junk','Drafting lamp','Press E to raise the shade and switch the light on.',[.39,.829,.633],5.8,'steel',{strength:169}),
  globe: part('Junk','Office globe','The world before rezoning. Press E to spin it.',[.512,.675,.462],4.8,'wood',{strength:162}),
  typewriter: part('Junk','Typewriter','A portable records office. E ejects a fresh report.',[.527,.327,.462],12.2,'steel',{strength:323}),
  turntable: part('Junk','Record player','Press E to play the municipal hold music.',[.603,.213,.456],9.2,'wood',{strength:279}),
  watercooler: part('Junk','Water cooler','Press E to open the tap. Bring your own cup.',[.463,1.587,.522],32,'plastic',{strength:469}),
  football: part('Oddities','Football','Stitched leather. Stand behind it and press E to kick.',[.255,.255,.255],.51,'rubber',{shape:'ball',bounce:.68}),
  crate: part('Salvage','Shipping crate','Splintering pine. Stacks well and floats in salt water.',[1.25,1.25,1.25],42,'wood',{strength:510}),
  drum: part('Salvage','Oil drum','Hollow sheet steel. Rolls on its side.',[.84,1.27,.84],33,'steel',{shape:'cylinder',strength:940}),
  cone: part('Salvage','Traffic cone','Mark out your next circuit.',[.56,.9,.56],4,'rubber',{shape:'cone'}),
  fridge: part('Salvage','Refrigerator','Heavy, top-biased and surprisingly aerodynamic.',[.97,2,.86],96,'steel',{strength:1640}),
  sofa: part('Salvage','Two-seater','Soft landing for an unfortunate passenger.',[2.45,1.05,.95],58,'cloth',{shape:'couch',bounce:.32}),
  piano: part('Salvage','Upright piano','Plays a different chord every time you drop it.',[1.8,1.38,.8],165,'wood',{strength:1420}),
  container: part('Salvage','Freight container','Corrugated walls. Add thrusters for express delivery.',[2.5,2.6,6],510,'steel'),
  rig: part('Assemblies','Balloon rig','A ready-to-fly platform on four cables.',[3.8,5,4],84,'steel'),
  sled: part('Assemblies','Drag sled','Twin fans and a steel deck. Press E on a motor to light both.',[2,1.15,3.85],114,'steel'),
  stack: part('Assemblies','Crate pyramid','Fifteen breakable boxes. One very satisfying collapse.',[6.28,6.32,1.26],630,'wood'),
  pins: part('Assemblies','Ten pins','A complete rack. Bring your own wrecking ball.',[3.4,1.48,3.4],70,'plastic'),
  chain: part('Assemblies','Wrecking crane','A suspended three-link pendulum with a steel ball.',[2.1,6.4,2.1],560,'steel'),
  head: part('Oddities','Pip · Helmet','',[.49,.49,.49],7,'plastic',{shape:'ball',hidden:true}),
  torso: part('Oddities','Pip · Suit','',[.57,.67,.37],23,'cloth',{hidden:true}),
  arm: part('Oddities','Pip · Glove','',[.22,.57,.24],6,'cloth',{shape:'capsule',hidden:true}),
  leg: part('Oddities','Pip · Boot','',[.25,.67,.37],10.5,'cloth',{hidden:true}),
  structure: part('Materials','Structure','',[1,1,1],1,'concrete',{hidden:true}),
  estateFL: part('Salvage','Front left door','',[.472,1.15,1.072],29,'steel',{hidden:true}),
  estateFR: part('Salvage','Front right door','',[.472,1.15,1.072],29,'steel',{hidden:true}),
  estateRL: part('Salvage','Rear left door','',[.293,1.15,.769],22,'steel',{hidden:true}),
  estateRR: part('Salvage','Rear right door','',[.293,1.15,.769],22,'steel',{hidden:true}),
  estateHood: part('Salvage','Engine hood','',[1.465,.173,1.124],21,'steel',{hidden:true}),
  estateNose: part('Salvage','Front bumper','',[1.83,.174,.368],12,'steel',{hidden:true}),
  estateTail: part('Salvage','Rear bumper','',[1.83,.174,.368],11,'steel',{hidden:true}),
  estateLoad: part('Salvage','Holiday luggage','',[1.226,.443,1.337],43,'cloth',{hidden:true}),
  shard: part('Materials','Debris','',[1,1,1],1,'concrete',{shape:'debris',hidden:true}),
} satisfies Record<string,Part>
export type Item = keyof typeof parts
export const catalog = (Object.keys(parts) as Item[]).filter(id=> !parts[id].hidden)
export const driveable = (id: Item) => id==='buggy' || id==='wagon' || id==='forklift' || id==='jet'
export const mechanism = (id: Item) => id==='thruster'||id==='vortex'||id==='buoy'||id==='spring'||id==='washer'

export const noiseMaker=(id:Item)=>['duck','piano','printer','chair','toilet','melon','desk','stop','bin','monitor','bottle','cart'].includes(id)
