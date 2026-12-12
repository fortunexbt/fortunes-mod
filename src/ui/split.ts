import type { Play } from '../play'
import { action, sheet } from './menu'
import { key } from './icons'

const controls=[
  ['Move','Left stick','I J K L'],
  ['Look','Right stick','Arrows'],
  ['Grab or place','RT','Enter'],
  ['Pin, cancel or brake','LT','Right Shift'],
  ['Use, get up or toggle snap','X',';'],
  ['Jump or raise','A',','],
  ['Throw or tip forks','Y','.'],
  ['Choose a prop','B','\\'],
  ['Tools or reach','LB RB','[ ]'],
  ['Turn or flip','D-pad ↓','Backspace'],
  ['Fly','D-pad ↑','O'],
  ['Camera','D-pad ←','='],
  ['Dive or eject','View','−'],
  ['Run or boost','L3','/'],
  ['Crouch or descend','R3',"'"]
]

export function couch(a:Play){
  const gamepads=navigator.getGamepads?.().filter(g=>g?.connected).length??0
  const label=gamepads===0?'Press a button on your gamepad or share the keyboard.':gamepads===1?'One gamepad connected. Player two gets the pad.':'Two gamepads connected. Player two gets the first pad.'
  return sheet('Split screen',`<div class="scroller co-op">
    <p>Two players, one machine. You share the map, the mess and the rewind button.</p>
    <p>${label} Player one keeps the mouse and WASD, with ${key('N')} to dive and ${key('F3')} for the flashlight.</p>
    <h3>Player two</h3>
    <table><thead><tr><th>Action</th><th>Gamepad</th><th>Keyboard</th></tr></thead>
    <tbody>${controls.map(([action,pad,keys])=>`<tr><td>${action}</td><td>${key(pad)}</td><td>${key(keys)}</td></tr>`).join('')}</tbody></table>
    <p>Use the D-pad or arrows to browse props. Press A or Enter to choose one. Grab a friend while they’re a ragdoll and throw them with the same controls as any other prop.</p>
    <p>Changes to the player count start a new rewind history. Your creations stay in place. Field tests are solo and will bring both players back when you finish.</p></div>
    <div class="sheet-foot row">
    ${a.paired?action('solo','Play solo','close'):''}<span class="grow"></span>
    ${a.paired&&!a.cover?action('regroup','Regroup','pin'):''}
    ${action('join',a.paired?'Resume':'Start split screen','pair','primary')}</div>`,'co-op-sheet')
}
