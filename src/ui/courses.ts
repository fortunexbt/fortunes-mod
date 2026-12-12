import type { Play } from '../play'
import { maps } from '../locations'
import { courseStart, GATE_LIMIT, type Course } from '../sim/course'
import { parts } from '../sim/catalog'
import { lineTime } from '../sim/routes'
import { action, sheet, square } from './menu'
import { esc, icon } from './icons'

function sketch(course:Course){
  const points=[courseStart(course.save),...course.gates]
  const x=points.map(p=>p[0]),z=points.map(p=>p[2])
  const x0=Math.min(...x),z0=Math.min(...z)
  const width=Math.max(...x)-x0,height=Math.max(...z)-z0
  const scale=Math.min(116/(width||1),61/(height||1))
  const path=points.map((_,i)=>[70+(x[i]-x0-width*.5)*scale,42+(z[i]-z0-height*.5)*scale])
  return `<svg class="route-plan" viewBox="0 0 140 84" aria-hidden="true">
    <polyline points="${path.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#fdc631" stroke-width="2.1" stroke-linejoin="round"/>
    ${path.map(([u,v],i)=>`<circle cx="${u}" cy="${v}" r="${i&&i<path.length-1?2.45:5}" fill="${i===0?'#64eece':i===path.length-1?'#ffbf2e':'white'}" stroke="#141f26" stroke-width="1.25"/>`).join('')}
  </svg>`
}

function features(course:Course){
  const {world,pilot}=course.save.data
  const ride=world.bodies.find(b=>b.spec.id===pilot.ride)
  const count=course.gates.length
  return `${maps[course.save.map]} · ${ride?parts[ride.spec.item].label:'On foot'} · ${count} ${count===1?'gate':'gates'}`
}

export function courseLibrary(a:Play){
  const book=a.courses
  const mode=a.scene.player.fleet.current
  const start=mode?parts[mode.p.spec.item].label:'On foot'
  const runs=book.list.map(e=>`<div class="save-entry">
    <button data-cmd="race" data-value="${esc(e.id)}">${sketch(e.course)}
      <span><strong>${esc(e.course.name)}</strong><span>${features(e.course)}</span>
      <small>${e.record?'Best '+lineTime(e.record.time):'Race this course'}${book.inMemory(e.id)?' · This session only':''}</small></span>
    </button>
    ${square('export-course','Export '+e.course.name,'download','box',e.id)}
    ${square('delete-course','Delete '+e.course.name,'trash','box',e.id)}
  </div>`).join('')
  const image=a.scene.id
  return sheet('My courses',`<div class="scroller courses">
    <div class="course-start">
      <span class="place-img ${image}" aria-hidden="true"></span>
      <div>
        <p class="type">${maps[image]} · ${start}</p>
        <h3>Start where you stand.</h3>
        <p>Take a lap on foot or in a vehicle. Drop gates as you go, then race your best run. A shared course includes the starting scene.</p>
        <div class="row">${action('lay','Lay a course','plus','primary')}${action('import-course','Open .course','upload')}</div>
      </div>
    </div>
    ${book.unavailable?'<p class="course-warning">Storage is limited. Download your new courses before closing the game.</p>':''}
    ${runs?`<div class="run-list">${runs}</div>`:''}
  </div>`,'course-sheet')
}

export function coursePause(a:Play){
  const {draft,run}=a.scene.courses
  const title=draft?'Laying a course':esc(run?.course.name??'Race')
  return `<div class="curtain"><section class="sheet result">
    <p class="medal">${icon('tests')} Paused</p>
    <h2>${title}</h2>
    <p>${draft?`${draft.gates.length} of ${GATE_LIMIT} gates · Move at least 5 m between gates. The last gate is the finish line.`:
      `${run?.score} of ${run?.course.gates.length} gates · ${lineTime(run?.scoreTime??0)}`}</p>
    <div class="result-bar">
      ${action('resume','Resume','play','primary')}
      ${draft?(draft.gates.length?action('finish-course','Finish','tests')+action('remove-gate','Undo gate','back'):''):action('retry','Retry','retry')}
      ${action('options','Settings','settings')}
      ${action('end-course',draft?'Discard':'Exit race','home')}
    </div>
  </section></div>`
}

export function nameCourse(a:Play){
  const draft=a.scene.courses.draft
  if(!draft)return ''
  return sheet('Finish course',`<form id="course-form" class="scroller">
    ${sketch(draft)}
    <div>
      <label for="course-name">Course name</label>
      <input id="course-name" name="label" maxlength="48" type="text" autocomplete="off" value="${esc(draft.name)}" required>
      <p>${features(draft)}</p>
      <button class="rect primary" type="submit">${icon('play')} Save and race</button>
    </div>
  </form>`,'course-finish')
}

export function courseResult(a:Play){
  const run=a.scene.courses.run
  if(!run)return ''
  const book=a.courses,won=run.state==='won'
  const prior=book.previous
  const detail=book.improved?prior?`${(prior-run.scoreTime).toFixed(2)} s faster than your last best.`:'Race again to chase your ghost.':
    `Your best run is ${lineTime(prior)}.`
  return `<div class="curtain"><section class="sheet result">
    <p class="medal m${won?3:0}">${icon(won?'tests':'retry')} ${won?book.improved?'Personal best':'Finished':'Course incomplete'}</p>
    <h2>${esc(run.course.name)}</h2>
    ${won?`<div class="scoreline"><strong>${lineTime(run.scoreTime)}</strong><span>${run.score} / ${run.course.gates.length} gates</span></div>`:''}
    <p>${won?detail:esc(run.reason)}</p>
    <div class="result-bar">
      ${action('retry',won?'Race ghost':'Retry','retry','primary')}
      ${action('export-course','Share file','download')}
      ${action('course-list','My courses','files')}
      ${action('end-course','Sandbox','home')}
    </div>
  </section></div>`
}
