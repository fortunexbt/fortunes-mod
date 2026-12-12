import type { Director } from '../director'
import { movieSupported } from '../movie'
import { icon } from './icons'

const seconds=(s:number)=>s.toFixed(2)+'s'
const square=(cmd:string,name:string,label:string)=>`<button class="box" data-cmd="${cmd}" title="${label}" aria-label="${label}">${icon(name)}</button>`
const fold=(folded:boolean)=>square('fold','camera',folded?'Show controls':'Hide controls')
const close=square('back','close','Leave replay')

export function editing(d:Director,lens:string){
  const {app,reel}=d
  if(d.printing)return `<aside class="editor writing" aria-live="polite">
    <strong>Saving movie</strong>
    <div class="row"><progress class="grow" id="writing" value="${d.progress}"></progress><span>${Math.floor(d.progress*100)}%</span></div>
    <button class="rect" data-cmd="cancel-export">Cancel</button>
  </aside>`
  const play=square('reel-play',d.playing?'pause':'play',d.playing?'Pause':'Play')
  if(app.folded)return `<aside class="editor rolled">${play}${fold(true)}${close}</aside>`
  const cameras=[['follow','Follow player'],...(app.paired?[['guest','Follow guest']]:[]),
    ['free','Free camera'],...(d.canTrack?[['track','Camera path']]:[]),
    ...reel.channels.map(i=>['ch'+i,'Channel '+(i+1)])]
  const percent=(n:number)=>(n/reel.length*100).toFixed(3)+'%'
  const keys=d.rail.marks.map((mark,i)=>`<button class="cue" aria-label="Camera mark ${i+1}" title="Camera mark ${i+1}" data-cmd="reel-jump" data-value="${mark.time}" style="left:${percent(mark.time)}"></button>`).join('')
  const camera=d.camera==='free'
  return `${camera?`<aside class="photo-controls lens">
    <strong>Free camera</strong>${lens}
    <p class="dim">${app.input.touch?'Fold controls to move. Tap the camera to bring them back.':'Drag to look. WASD to move. Space / Ctrl for height.'}</p>
  </aside>`:''}
  <aside class="editor">
    <div class="take-bar">
      <strong>Replay</strong>
      <span class="timecode"><output id="timecode">${seconds(d.time)}</output> / ${seconds(reel.length)}</span>
      <span class="grow"></span>
      <button class="control rate" data-cmd="reel-speed" aria-label="Playback speed">${d.speed}×</button>
      ${square('snap','save','Save this frame')+fold(false)+close}
    </div>
    <div class="track">
      ${play}
      <div class="scrub" style="--in:${percent(d.start)};--out:${percent(d.end)}">
        <div class="edit-span"></div>
        <input id="playhead" data-input="reel-time" aria-label="Replay time" type="range" min="0" max="${reel.length}" step="0.001" value="${d.time}">${keys}
      </div>
    </div>
    <div class="cut-bar">
      <div class="trim">
        <button data-cmd="reel-in" class="control" title="Start the clip here">In <b>${seconds(d.start)}</b></button>
        <button data-cmd="reel-out" class="control" title="End the clip here">Out <b>${seconds(d.end)}</b></button>
        ${square('reel-reset','retry','Clear trim')}
      </div>
      <div class="exposure">
        <select data-input="reel-view" aria-label="Replay camera">${cameras.map(([value,name])=>`<option value="${value}" ${value===d.camera?'selected':''}>${name}</option>`).join('')}</select>
        ${camera?' <button class="control" data-cmd="reel-mark">Set mark</button>':''}
        <button class="box" data-cmd="reel-remove" aria-label="Remove camera mark" ${d.mark?'':'hidden'}>${icon('erase')}</button>
      </div>
      <div class="print">
      ${movieSupported()?`<button data-cmd="reel-quality" class="control" title="Change movie resolution">${d.quality}p</button>
        <button data-cmd="reel-print" class="rect primary">Save MP4 · ${seconds(d.duration)}</button>`:
        '<button class="rect primary" data-cmd="snap">Save photo</button>'}
      </div>
    </div>
    <p id="no-signal" hidden>Off air · following player</p>
  </aside>`
}

export function paintTime(d:Director){
  const slider=document.querySelector<HTMLInputElement>('#playhead')
  if(!slider)return
  const output=document.getElementById('timecode')
  if(d.playing||Math.abs(slider.valueAsNumber-d.time)>.001)slider.value=String(d.time)
  if(output&&output.textContent!==seconds(d.time))output.textContent=seconds(d.time)
  const status=document.getElementById('no-signal')
  if(status&&status.hidden===d.offline)status.hidden=!d.offline
  const remove=document.querySelector<HTMLButtonElement>('[data-cmd="reel-remove"]')
  if(remove&&remove.hidden===!!d.mark)remove.hidden=!d.mark
  const button=document.querySelector<HTMLButtonElement>('[data-cmd="reel-play"]')
  if(button){
    const label=d.playing?'Pause':'Play'
    if(button.title!==label){
      button.title=label
      button.setAttribute('aria-label',label)
      button.innerHTML=icon(d.playing?'pause':'play')
    }
  }
}
