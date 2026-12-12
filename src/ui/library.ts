import { catalog, categories, type Item, parts } from '../sim/catalog'
import { emitters } from '../sim/chaos'
import { tools } from '../sim/hand'
import { swatches } from '../sim/kit'
import type { Play } from '../play'
import { esc, icon, key } from './icons'
import { square } from './menu'

const hex=(n:number)=>`#${n.toString(16).padStart(6,'0')}`
const rows=Math.ceil(catalog.length/6)
export const toy=(id:Item)=>{
  const i=catalog.indexOf(id)
  return `<span class="mini" style="background-size:600% ${rows*100}%;background-position:${i%6*20}% ${Math.floor(i/6)*100/(rows-1)}%"></span>`
}

function matched(a:Play){
  const search=a.search.trim().toLowerCase()
  const items=catalog.filter(id=>{
    const p=parts[id]
    if(search)return [p.label,p.category,p.description,id].join(' ').toLowerCase().includes(search)
    return a.category==='All'||p.category===a.category
  })
  return items
}

function choices(items:Item[]){
  return items.map(id=>`<button class="toy" data-cmd="spawn" data-value="${id}" aria-label="Place ${esc(parts[id].label)}">${toy(id)}<span>${esc(parts[id].label)}</span></button>`).join('')||
    `<p class="empty-state">No matching props. Try “chair” or “cart”.</p>`
}
export function paintBox(a:Play,clothing=false){
  const cmd=clothing?'outfit':'color'
  const color=clothing?a.runtime.prefs.outfit:a.paintIndex
  const swatch=(n:number,index:number)=>`<button data-cmd="${cmd}" data-value="${index}" class="color ${color===index?'selected':''}" style="--swatch:${hex(n)}" aria-label="Paint ${['orange','yellow','ivory','charcoal','teal','blue','purple','pink','green'][index]}"></button>`
  return `<div class="colors"><button aria-label="Original finish" data-cmd="${cmd}" data-value="-1" class="color reset ${color===-1?'selected':''}"></button>${swatches.map(swatch).join('')}</div>`
}

export function preview(id:Item){
  const p=parts[id]
  return `<div class="picked">${toy(id)}<div><h3>${esc(p.label)}</h3><p>${esc(p.description)}</p></div></div>`
}

function revealChoice(row:HTMLElement){
  if(row.scrollWidth>row.clientWidth+1)
    row.querySelector('.chosen,.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
}

export function alignLibrary(){
  for(const row of document.querySelectorAll<HTMLElement>('.library :is(.categories,.specimen,.rack)')){
    const edges=()=>{
      row.classList.toggle('more-left',row.scrollLeft>1)
      row.classList.toggle('more-right',row.scrollWidth-row.clientWidth-row.scrollLeft>1)
    }
    revealChoice(row)
    row.onscroll=edges
    edges()
  }
}

export function filterToys(a:Play){
  const grid=document.querySelector<HTMLElement>('.toys')
  if(!grid)return
  const matches=matched(a)
  grid.innerHTML=choices(matches)
  const info=document.getElementById('picked')
  if(info)info.innerHTML=matches.length?preview(matches[0]):''
  grid.scrollTop=0
  const rail=document.querySelector<HTMLElement>('.categories')
  if(!rail)return
  rail.querySelectorAll('button').forEach(button=>{
    button.classList.toggle('chosen',button.dataset.value===a.category&&!a.search)
  })
  revealChoice(rail)
}

export function library(a:Play){
  const {hand}=a.scene
  const items=matched(a)
  const active=items.includes(hand.lastItem)?hand.lastItem:items[0]
  const tab=(v:string)=>`<button data-cmd="category" data-value="${v}" class="${!a.search&&a.category===v?'chosen':''}">${v}</button>`
  return `<div class="curtain"><section class="sheet library" aria-label="Spawn menu">
    <header class="sheet-head"><h2>Spawn menu</h2>
      <label class="search">${icon('search')}<input type="search" aria-label="Find a prop" placeholder="Find a prop" value="${esc(a.search)}" autocomplete="off"></label>
      ${square('back','Back to sandbox','close')}
    </header>
    <div class="store">
      <nav class="categories scroller" aria-label="Prop categories"><button class="workshop-link" data-cmd="workshop">${icon('wrench')}Workshop</button>${['All',...categories].map(tab).join('')}</nav>
      <div class="toys scroller">${choices(items)}</div>
      <div class="specimen scroller">
        <div id="picked">${active?preview(active):''}</div>
        <div id="finish"><strong>Finish</strong>${paintBox(a)}</div>
        <div class="emitters"><strong>Emitters</strong>${emitters.map((e,i)=>
          `<button data-cmd="emitter" data-value="${i}" style="--signal:${hex(e.color)}" title="${e.description}">${icon('arc')}${e.name}</button>`).join('')}</div>
      </div>
    </div>
    <nav class="rack" aria-label="Select tool">${tools.map((t,i)=>`<button data-cmd="tool" data-value="${i}" class="${i===hand.active?'selected':''}" title="${esc(t.description)}"><small>${(i+1)%10}</small>${icon(t.id)} <span>${t.label}</span></button>`).join('')}</nav>
    <footer class="sheet-foot tip">${key('Click')} Place ${key('Shift')} Place several ${key('F')} Fix to world ${key('R')} Rotate ${key('G')} Grid</footer>
  </section></div>`
}
