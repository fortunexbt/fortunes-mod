import notices from '../../THIRD_PARTY.txt?raw'
import type { Play } from '../play'
import { maps, type MapId } from '../locations'
import { lineTime, trials } from '../sim/routes'
import { tools } from '../sim/hand'
import { TIERS } from '../render/optics'
import { destinations, logo, ratings } from './branding'
import { icon, key, esc } from './icons'
import { library, paintBox } from './library'
import { workshop } from './workshop'
import { places } from './places'
import { couch } from './split'
import { courseLibrary, coursePause, courseResult, nameCourse } from './courses'
import { editing } from './director'
import { touchHints } from './guidance'
import { online } from './online'

export type Screen='home'|'game'|'pause'|'tests'|'result'|'inventory'|'workshop'|'map'|'options'|'guide'|'places'|'saves'|'photo'|'loading'|'confirm'|'couch'|'credits'|'courses'|'course-name'|'course-result'|'arcade'|'online'

export const action=(cmd:string,text:string,image='',cls='',value:string|number='')=>
  `<button type="button" class="rect ${cls}" data-cmd="${cmd}" data-value="${esc(String(value))}">${image?icon(image):''}${text}</button>`

export const square=(cmd:string,label:string,image:string,cls='box',value='')=>
  `<button type="button" data-cmd="${cmd}" data-value="${esc(value)}" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}">${icon(image)}</button>`

export function sheet(title:string,html:string,cls='',end=''){
  return `<div class="curtain"><section class="sheet ${cls}" aria-label="${title}">
    <header class="sheet-head"><h2>${title}</h2>${end}${square('back','Back','close')}</header>${html}
  </section></div>`
}

function front(a:Play,home:boolean){
  if(!home&&a.scene.courses.active)return coursePause(a)
  const scene=a.scene,trial=scene.trials.current
  const p=a.runtime.prefs
  const item=(cmd:string,label:string,symbol?:string,main=false)=>`<button type="button" data-cmd="${cmd}" class="main-link ${main?'primary':''}">${symbol?icon(symbol):''}<span>${label}</span>${main?icon('arrow'):''}</button>`
  const title=home?logo:`<h2 class="pause-title">Paused</h2><p class="pause-area">${trial?trial.name:scene.name===scene.area?scene.name:scene.name+' · '+scene.area}</p>`
  const play=home?(a.runtime.worlds.get(a.choice)?.started?'Resume sandbox':'Play sandbox'):'Resume'
  return `<section class="lobby ${home?'home':'paused'}">
    <div class="toolbar">
      ${square('mute',p.muted?'Unmute':'Mute sound',p.muted?'mute':'volume','control')}
      ${document.fullscreenEnabled?square('fullscreen',document.fullscreenElement?'Leave fullscreen':'Fullscreen','fullscreen','control'):''}
    </div>
    <div class="lobby-column">
      ${title}
      <nav class="actions" aria-label="Game menu">
        ${item('start',play,'play',true)}
        ${!home&&trial?item('retry','Retry test','retry'):''}
        ${!home&&!trial?item('inventory','Spawn menu','cube')+item('map','Map & world','map'):''}
        ${!trial&&!a.online.on?item('couch',a.paired?'Two players':'Split screen','pair'):''}
        ${!trial?item('online',a.online.on?'Online · '+(a.online.status?.members.length??1)+' players':'Play online','flag'):''}
        ${a.online.guest?'':item('tests','Field tests','tests')}
        ${!trial?item('saves','Saved games','files'):''}
        ${home?item('places','Change map','map'):''}
        ${!home?item('photo','Photo & replay','camera'):''}
        ${item('options','Settings','settings')}
        ${item('guide','How to play','keyboard')}
        ${!home?(trial?item('leave','End field test','home'):item('home','Main menu','home')):''}
      </nav>
    </div>
    ${home?`<div class="edition type">v1.0.0</div>
    <button class="pass" data-cmd="places" aria-label="Change map, ${maps[a.choice]}">
      ${icon('pin')}<span><small>Location</small><strong>${maps[a.choice]}</strong></span>${icon('forward')}
    </button>`:`<div class="lobby-foot type">${key('Esc')} Resume</div>`}
  </section>`
}

function tests(a:Play){
  const records=a.best
  const chapters=[...new Set(trials.map(t=>t.map))]
  const tabs=chapters.map(id=>action('chapter',maps[id],'',id===a.chapter?'chosen':'',id)).join('')
  const entries=trials.map((t,i)=>{
    if(t.map!==a.chapter)return ''
    const best=records[t.id]
    const medal=!best?0:best<=t.medals[0]?3:best<=t.medals[1]?2:1
    return `<button type="button" class="test" data-cmd="trial" data-value="${i}">
      <span class="test-copy"><span class="test-kind type">${t.category}</span><strong>${t.name}</strong><span>${t.goal}</span></span>
      <span class="test-footer"><span class="medal m${medal}">${medal?icon('tests')+ratings[medal]+' · '+lineTime(best):'Gold in '+t.medals[0]+'s'}</span>${icon('arrow')}</span>
    </button>`
  }).join('')
  return sheet('Field tests',`<div class="test-bar"><nav class="switches" aria-label="Test location">${tabs}</nav><p>Your sandbox stays intact. The clock starts on your first move.</p></div><div class="test-grid scroller">${entries}</div>`,'test-sheet',
    `${a.scene.trials.current?'':action('courses','My courses','tests','course-link')}<span class="test-count type">${trials.filter(t=>records[t.id]).length} / ${trials.length} passed</span>`)
}

function result(a:Play){
  const t=a.scene.trials,goal=t.current
  if(!goal)return tests(a)
  const won=t.state==='won',i=trials.indexOf(goal)
  const next=won&&i<trials.length-1
  return `<div class="curtain"><section class="sheet result">
    <p class="medal m${t.rate}">${icon(won?'tests':'retry')} ${won?ratings[t.rate]+' medal':'Test incomplete'}</p>
    <h2>${goal.name}</h2>
    ${won?`<div class="scoreline"><strong>${lineTime(t.scoreTime)}</strong><span>Best ${lineTime(t.best[goal.id])}</span></div>
      <p class="dim">${t.rate===3?'Gold standard.':`Gold in ${goal.medals[0]}s · Silver in ${goal.medals[1]}s`}</p>`:
    `<p>${esc(t.reason||(a.input.touch?touchHints[goal.id]:goal.hint))}</p>`}
    <div class="result-bar">
      ${next?action('trial','Next test','arrow','primary',i+1):''}
      ${action('retry','Retry','retry',next?'':'primary')}
      ${action('tests','All tests')}
      ${action('leave','Sandbox','home')}
    </div>
  </section></div>`
}

function saves(a:Play){
  const list=a.saves
  const buttons=list.map(s=>{
    const d=new Date(s.time)
    const when=d.toLocaleDateString(undefined,{month:'short',day:'numeric'})+' · '+d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})
    const title=esc(s.name)
    return `<div class="save-entry">
      <button data-cmd="load" data-value="${esc(s.id)}">
        <img src="${esc(s.image)}" width="160" height="90" alt="">
        <span><strong>${title}</strong><span>${maps[s.map]} · ${s.count} parts</span><small>${when}</small></span>
      </button>
      ${square('export-slot','Download '+s.name,'download','box',s.id)}
      ${square('delete','Delete '+s.name,'trash','box',s.id)}
    </div>`
  }).join('')
  return sheet('Saved games',`<div class="save-controls">
    ${a.cover?'':`<form id="save-form"><input type="text" name="label" aria-label="Save name" maxlength="60" placeholder="${a.scene.area}" autocomplete="off">
    <button class="rect primary">${icon('save')}Save new</button></form>`}
    <div class="row">${action('import','Open .bay','upload')}${a.cover?'':action('export','Export current','download')}</div>
  </div>
  <div class="save-list scroller">${buttons||`<div class="empty-state"><h3>${a.saveError?'Local storage unavailable':'No saved games yet'}</h3>
    <p>${a.saveError?'You can still export and open .bay files.':'Pause a sandbox to save a scene here. You can also bring a .bay file from another device.'}</p></div>`}</div>
  <p class="sheet-foot">Saves stay in this browser. Download a copy to take it with you.</p>`,'save-sheet')
}

export function slider(id:string,label:string,value:number,min:number,max:number,step:number,suffix='',factor=1){
  return `<label class="slider"><span>${label}</span>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-input="${id}" data-suffix="${suffix}" data-factor="${factor}">
    <output>${Number((factor*value).toFixed(2))}${suffix}</output>
  </label>`
}
const tick=(id:string,label:string,value:boolean)=>`<label class="tick"><span>${label}</span><input type="checkbox" data-input="${id}" ${value?'checked':''}></label>`

function options(a:Play){
  const p=a.runtime.prefs
  const volume=(id:string,label:string,value:number)=>slider('pref-'+id,label,value,0,1,.01,'%',100)
  return sheet('Settings',`<div class="settings scroller"><div>
    <fieldset><legend>Picture</legend>
      <div class="switches">${TIERS.map(t=>action('quality',t,'',p.quality===t?'chosen':'',t)).join('')}</div>
      ${tick('pref-adaptive','Adaptive resolution',p.adaptive)}
      ${tick('pref-showFps','Frame rate',p.showFps)}
      ${slider('pref-fov','Field of view',p.fov,55,102,1,'°')}
      ${volume('motion','Camera shake',p.motion)}
    </fieldset>
    <fieldset><legend>Gameplay</legend>
      ${tick('pref-thirdPerson','Third person on foot',p.thirdPerson)}
      ${tick('pref-guidance','Control hints',p.guidance)}
      ${tick('pref-gore','Blood and dismemberment',p.gore)}
    </fieldset>
  </div><div>
    <fieldset><legend>Sound</legend>
      ${volume('volume','Master',p.volume)}
      ${volume('effects','Effects',p.effects)}
      ${volume('music','Music',p.music)}
      ${tick('pref-muted','Mute all',p.muted)}
    </fieldset>
    <fieldset><legend>Character</legend>
      <div class="switches">${action('avatar','Foreman','',p.avatar==='foreman'?'chosen':'','foreman')+action('avatar','Accountant','',p.avatar==='auditor'?'chosen':'','auditor')}</div>
      ${paintBox(a,true)}
    </fieldset>
    <fieldset><legend>Look</legend>
      ${slider('pref-sensitivity','Sensitivity',p.sensitivity,.22,2.6,.02,'×')}
      ${tick('pref-invert','Invert vertical look',p.invert)}
    </fieldset>
  </div></div><div class="sheet-foot row">${action('defaults','Restore defaults','retry')+action('credits','Credits')}<span class="grow"></span>${action('back','Done','check','primary')}</div>`,'settings-sheet')
}

const bindings=[
  ['W A S D','Move or drive'],['Shift','Sprint or boost'],['Space','Jump, brake or climb'],['Ctrl','Crouch or descend'],
  ['E','Use a prop, talk, enter or exit'],['F','Throw a prop or anchor a placement'],['Q','Open the spawn menu'],['Y','Capture and place a design'],['B','Place the last prop again'],
  ['1–9, 0','Choose a tool'],['R','Rotate a prop or right a vehicle'],['Wheel','Change reach, paint or tool'],['C','Duplicate an assembly'],
  ['H','Repair, revive or help your partner up'],['X','Fly through walls'],['V','Switch cameras'],['K','Dive, eject or get up'],['L','Flashlight'],['C','Honk while driving'],['G','Snap while placing or brake a skimmer or forklift'],
  ['Z','Hold to rewind'],['Ctrl Z','Undo the last edit'],['Tab','Hold for slow motion'],['T','Toggle slow motion'],
  ['M','Map and world settings'],['P','Freeze and move the camera'],['F2','Take a picture'],['U','Hide the HUD'],
  ['F5','Quick save'],['F9','Open quick save'],['F1','This guide'],['Esc','Go back or pause']
]

function onScreenGuide(a:Play){
  const trial=a.scene.trials.current
  const intro=trial?`<p><strong>${trial.name}</strong> · ${trial.goal}</p><p>${touchHints[trial.id]}</p>`:
    '<p><strong>Try the accountant.</strong> Aim at his jacket, hold Grab, then swipe up with another finger and tap Throw. Hold Rewind to bring him back.</p>'
  const actions=[
    ['Lift','Hold Grab to lift a prop. Tap Pin to freeze it. On a wall, Grab pulls you to it.'],
    ['Pulse','Hold Charge, then let go. Pull draws nearby props together.'],
    ['Weld','Tap Join once on each object. Cut removes its links.'],
    ['Tether','Tap Tie at both ends of a cable. Spring makes it stretch.'],
    ['Axle','Tap Axle on a part, then on its support, to make a hinge.'],
    ['Paint','Pick Color, then tap Paint on any part.'],
    ['Recycle','Erase removes a part. Group removes its whole assembly.'],
    ['Direct','Aim at a standing actor. Tap Gesture to change the routine, or Face + and Face − to change the expression.'],
    ['Emitter','Tap Mode to choose an effect. Hold Fire.'],
    ['Wire','Tap Link on a switch, pad, sensor or timer. Tap Link again on a machine. Cut disconnects it.']
  ]
  return sheet('How to play',`<div class="guide scroller">
    ${intro}
    <h3>Move and look</h3><p>Drag the stick with your left thumb. Swipe across the view with your right to aim. The buttons change as you look at different objects. Hold Slow for more time.</p>
    ${trial?'':'<p>With empty hands, aim at a prop and tap Repair. Use Revive for a staff member or Help up for your partner.</p>'}
    ${trial?'':'<h3>Build</h3><p>Tap Spawn and choose a prop. Turn it, adjust its distance with Near and Far, then tap Place or Fix. Grid snaps to the surface. To tilt, hold Turn and drag with another finger.</p><p>Weld a seat to a thruster and tap Drive. To save a machine, aim at a connected part, open Spawn and tap Workshop.</p>'}
    <h3>Tools</h3><p>Tap either Tool arrow to change tools.</p>
    <div class="tool-guide">${actions.map(([name,description],i)=>`<div>${icon(tools[i].id)}<span><strong>${name}</strong> ${description}</span></div>`).join('')}</div>
    <h3>Drive</h3><p>Tap Drive near a vehicle. Push the stick forward to accelerate and pull back to reverse. Tap Right if you flip over, View to switch cameras and Exit to get out.</p>
    <p>For a forklift, drive straight into a pallet at walking speed, hold Raise and use Tip to bring the load back. Tap Lower to set it down.</p>
    ${trial?'':'<h3>Stunts</h3><p>Tap Dive on foot or Eject in a car. Steer your tumble with the stick, then tap Get up.</p>'}
  </div>`,'guide-sheet')
}

function guide(a:Play){
  if(a.input.touch)return onScreenGuide(a)
  return sheet('How to play',`<div class="guide scroller">
    <p><strong>Try the accountant.</strong> Aim at his jacket and hold the left mouse button to pick him up. Look up, then press F. Hold Z to give him another chance.</p>
    <p>Click a wall with Lift to pull yourself to it. Right click a held object to freeze it in place. Hold Shift while right clicking to pin or release an entire machine. Hold R and move the mouse to turn it freely.</p>
    <h3>Tools</h3><div class="tool-guide">${tools.map((t,i)=>`<div>${key(String((i+1)%10))}${icon(t.id)}<span><strong>${t.label}</strong> ${t.description}</span></div>`).join('')}</div>
    <h3>Controls</h3><div class="bindings">${bindings.map(([k,label])=>`<div><span>${label}</span>${key(k)}</div>`).join('')}</div>
    <h3>Stunts</h3><p>Press K to dive, or bail out of a moving car. Steer the tumble with WASD. Hold Space to kick, then press K or E to get up. On a controller, click both sticks to dive. Use V to see your character and change clothes in Settings.</p>
    <h3>Air mail</h3><p>At Campo Volo, open the map and pick Air mail. Press E to board the mail biplane. Hold W for takeoff. Bank with A or D, climb with Space, descend with Ctrl and brake with S.</p>
    <h3>Forklift</h3><p>Drive into the slots of a pallet at walking speed. Hold Space to raise the forks, Ctrl to lower them, and F to tip the load. Press R to set the truck upright.</p>
    <h3>Workshop</h3><p>Weld a chair, a sofa, a shopping cart or a toilet to a set of thrusters and press E on the seat to drive. Add lift balloons and use Space and Ctrl for altitude. Tires on axles become powered wheels. Press R to right the entire machine.</p>
    <p>Aim at any connected part and press Y. Give your machine a name, save it in this browser, then place it on another map. The download button writes a .machine file you can share. A new copy starts with its countdowns off.</p>
    <h3>Building</h3><p>Open the spawn menu and pick a prop. Click to place it, or use F to fix it to the world. Hold Shift to place several. Press G to snap to a 25 cm grid with 15° turns. Hold R and drag to turn an object, or tap R to rotate 45°. With Weld, Tether or Axle, click once on each object to join them. You can attach them to a floor or wall too.</p>
    <h3>Touch and controllers</h3><p>Move with the left stick, drag on the right to look and hold Grab to lift a prop. Tap Grid while placing to toggle snapping.</p>
    <h3>Construction</h3><p>Start with a Works floor. Turn on the grid with G, aim at a corner and add a column. Snap the next floor onto a column to line it up with the one below. Parts weld to each other on the grid. E opens and closes a door. Try the signal box for a finished example.</p>
    <h3>Directing</h3><p>Spawn an accountant or a foreman. Press 8, then E to give them a routine. Keep tapping E to get to Disco or to let them rest. Cast two people in the same routine and they’ll stay in sync. Switch back to Lift to have them follow you.</p>
    <h3>Make a movie</h3><p>In the sandbox, press P and open Replay. Drag through the last 18 seconds. Use In and Out to trim and change the playback speed. Follow a player, switch to a studio feed or fly the free camera. Set a mark, move in time, reframe and set a second mark. Choose Camera path to travel between them. U folds the controls. F2 saves the frame. MP4 export depends on your browser’s video encoder.</p>
    <h3>Public access</h3><p>Spawn a studio camera and a television from Controls. Press E to match their channels. The most recently placed camera on a channel goes live. Wire a sensor or a switch to either end. Try welding a camera to a car, or pick Public access in Assemblies for a ready-made studio.</p>
    <h3>Orbita 84</h3><p>Visit the arcade upstairs in Galleria Aurora. Look at any cabinet and press E to play. A and D steer, Space is Action, P pauses. A controller works too. Try all three games. High scores stay on this device.</p>
    <h3>Make a course</h3><p>Choose Field tests → My courses. Start on foot or in a vehicle. Press E at each checkpoint, Backspace to remove the last gate and Enter to save and race. A controller uses X, LT and B. Your best run returns as a ghost. Download the course to share the starting scene with a friend.</p>
    <h3>Remote controls</h3><p>Fix a pressure pad to the floor. Place a soda machine. Select Wire with 0, click the pad and then the machine. Step on the pad for a free drink. Wire a timer between them to keep the cans coming. E adjusts a control. Several sensors can run one machine. Any one of them can turn it on.</p>
    <p>On a controller, use the sticks to move and look, the triggers to use tools and the bumpers to switch tools. A jumps, X interacts or toggles the grid, Y throws and B opens the spawn menu.</p>
    <p>Player one can press D-pad Down to turn a prop or right a vehicle. With empty hands in the sandbox, aim and press Down to repair, revive or help your partner up. In Room service, press D-pad Up to repair.</p>
  </div>`,'guide-sheet')
}

function photo(a:Play){
  const p=a.runtime.rig.photo
  const lens=`${slider('photo-lens','Lens',p.lens,21,106,1,'°')}
    ${slider('photo-roll','Roll',p.roll,-45,45,1,'°')}
    ${slider('photo-depth','Focus',p.depth,.4,60,.2,' m')}
    ${slider('photo-blur','Aperture',p.blur,0,6,.1)}`
  if(a.director)return editing(a.director,lens)
  const {timeline,trials,courses}=a.scene
  const canPlay=!trials.current&&!courses.active&&timeline.duration>=.1
  return `<aside class="photo-controls">
    <div class="row"><strong class="grow">Photo mode</strong>${square('fold','Toggle camera controls','camera')+square('back','Return to game','close')}</div>
    ${a.folded?'':`${lens}
    <p class="dim">${a.input.touch?'Drag to look. Tap the camera above to move and change height.':'Drag to look. WASD to move. Space and Ctrl change height.'}</p>`}
    ${canPlay&&!a.folded?`<button data-cmd="review" class="rect" ${a.preparing?'disabled':''}>${icon('rewind')}${a.preparing?'Preparing replay…':'Replay · '+timeline.duration.toFixed(1)+'s'}</button>`:''}
    <button data-cmd="snap" class="rect primary">${icon('camera')}Save photo</button>
  </aside>`
}

export function menu(a:Play){
  switch(a.screen){
    case 'home':return front(a,true)
    case 'arcade':return a.arcade?.html()??''
    case 'pause':return front(a,false)
    case 'tests':return tests(a)
    case 'couch':return couch(a)
    case 'result':return result(a)
    case 'courses':return courseLibrary(a)
    case 'course-name':return nameCourse(a)
    case 'course-result':return courseResult(a)
    case 'options':return options(a)
    case 'online':return online(a)
    case 'credits':return sheet('Fortune’s Mod',`<div class="scroller guide">
      <h3>Design and development</h3><p>fortune · 2027</p>
      <h3>Tools and type</h3><p>Three.js · Rapier · Manrope · Barlow Condensed · IBM Plex Mono</p>
      <details class="credits"><summary>Third-party notices</summary><pre>${esc(notices)}</pre></details>
    </div>`,'guide-sheet')
    case 'saves':return saves(a)
    case 'guide':return guide(a)
    case 'photo':return photo(a)
    case 'inventory':return library(a)
    case 'workshop':return workshop(a)
    case 'map':return places(a)
    case 'places':return sheet('Choose a map',`<div class="places scroller">${(Object.keys(maps) as MapId[]).map(id=>{
      const w=destinations[id]
      return `<button data-cmd="world" data-value="${id}" class="place ${a.choice===id?'active':''}"><span class="place-img ${id}"></span><span class="place-title">${w.title}</span><span>${w.detail}</span><b>${a.runtime.worlds.get(id)?.started?'Resume':'Start sandbox'} ${icon('arrow')}</b></button>`
    }).join('')}</div>`,'world-sheet')
    case 'loading':return `<div class="curtain"><div class="loading-copy">${esc(a.message)}<progress></progress></div></div>`
    case 'confirm':return `<div class="curtain"><section class="sheet confirm"><h2>${esc(a.confirm.title)}</h2><p>${esc(a.confirm.detail)}</p><div class="row">${action('back','Cancel')}${action('accept',a.confirm.label,'','danger')}</div></section></div>`
    default:return ''
  }
}
