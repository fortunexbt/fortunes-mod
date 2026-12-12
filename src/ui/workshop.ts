import type { Play } from '../play'
import type { Blueprint } from '../sim/blueprint'
import { parts, type Item } from '../sim/catalog'
import { esc, icon } from './icons'
import { toy } from './library'
import { action, sheet, square } from './menu'

const starter:Item[]=['trolley','boardroom','airchair','commode','drone','couchsurf','dispatch','carousel']
function stats(plan:Blueprint){
  const n=plan.components.length
  const kg=Math.round(plan.components.reduce((s,c)=>s+c.spec.mass,0))
  return `${n} ${n===1?'part':'parts'} · ${kg} kg`
}

export function designList(a:Play){
  const list=a.workshop.patterns
  return list.map(({id,image,design})=>`<article class="design">
    <button data-cmd="place-design" data-value="${esc(id)}" aria-label="Place ${esc(design.name)}">
      <img src="${esc(image)}" width="512" height="320" alt=""><strong>${esc(design.name)}</strong>
    </button>
    <div><small>${stats(design)}</small>
      ${square('export-design','Download '+design.name,'download','box',id)}
      ${square('delete-design','Delete '+design.name,'trash','box',id)}
    </div>
  </article>`).join('')||`<p class="workshop-note">${a.workshop.local?'Your saved builds will appear here. Place a starter below or weld two parts together.':'Browser storage unavailable. Use Download to keep a file you can open again.'}</p>`
}

export function workshop(a:Play){
  const bench=a.workshop,selected=bench.draft
  const focus=selected?`<img src="${selected.image}" width="512" height="320" alt="Selected build">
    <div class="row"><strong class="grow">In your sights</strong><small>${stats(selected.design)}</small></div>
    <form id="design-form"><input name="label" type="text" maxlength="48" autocomplete="off" aria-label="Design name" placeholder="${esc(selected.design.name)}">
      <div class="row"><button class="rect primary">${icon('save')}Save design</button>${square('download-draft','Download this design','download')}</div>
    </form>`:`<h3>Capture a design</h3><p>${esc(bench.detail)}</p>${action('resume','Back to the yard','cross')}`
  const ready=starter.map(id=>`<button class="toy" data-cmd="spawn" data-value="${id}" title="${esc(parts[id].description)}">${toy(id)}<span>${esc(parts[id].label)}</span></button>`).join('')
  return sheet('Workshop',`<div class="workshop-body scroller">
    <aside class="capture">${focus}
      <p>Save the linked parts, paint and joints. Place the whole thing on any map or share a .machine file.</p>
    </aside>
    <section class="collection"><h3>Your designs</h3><div id="designs">${designList(a)}</div>
      <h3>Starter builds</h3>
      <div class="starter-builds">${ready}</div>
      <p>Try Express checkout. Aim at the basket and press E to drive. Aim at a fan instead to send it off without you.</p>
    </section>
  </div>`,'workshop',action('open-design','Open .machine','upload'))
}
