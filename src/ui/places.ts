import { maps, type MapId } from '../locations'
import type { Play } from '../play'
import { clamp } from '../sim/kit'
import { action, sheet, slider } from './menu'
import { icon } from './icons'

export function places(a:Play){
  const scene=a.scene,{settings:s}=scene.bay
  const p=scene.player.position,angle=-scene.player.yaw
  const points=scene.sites.map((_,i)=>scene.pointAt(i))
  const xs=points.map(v=>v.x),zs=points.map(v=>v.z)
  const left=Math.min(...xs),top=Math.min(...zs)
  const right=Math.max(...xs),bottom=Math.max(...zs)
  const span=Math.max(right-left,bottom-top)*1.21+40
  const x0=clamp((left+right-span)/2,-360,360-span)
  const z0=clamp((top+bottom-span)/2,-360,360-span)
  const mark=(x:number,z:number)=>`left:${clamp((x-x0)/span*100,2.4,97.6)}%;top:${clamp((z-z0)/span*100,2.4,97.6)}%`
  const nodes=scene.sites.map((site,i)=>`<button data-cmd="jump" data-value="${i}" class="mark" data-x="${(xs[i]-x0)/span}" data-y="${(zs[i]-z0)/span}" style="${mark(xs[i],zs[i])}" title="${site.name}" aria-label="Travel to ${site.name}">${i+1}</button>`).join('')
  const player=`<span class="player-dot" style="${mark(p.x,p.z)};--face:${angle}rad"></span>`
  const entries=scene.sites.map((site,i)=>`<button data-cmd="jump" data-value="${i}" class="site"><b>${i+1}</b><span><strong>${site.name}</strong><small>${site.kind}</small></span>${icon('forward')}</button>`).join('')
  const world=(id:string,label:string,n:number,max:number)=>slider('world-'+id,label,n,0,max,.01,'%',100)
  const tab=(id:MapId)=>action('world',maps[id],'',scene.id===id?'chosen':'',id)
  return sheet('Map & world',`<div class="atlas scroller">
    <div class="map-tabs switches">${(Object.keys(maps) as MapId[]).map(tab).join('')}</div>
    <div class="plan">
      <img src="${scene.chart}" alt="Map of ${scene.name}" style="width:${720/span*100}%;left:${(-360-x0)/span*100}%;top:${(-360-z0)/span*100}%">
      <svg class="leaders" aria-hidden="true"></svg>${nodes}${player}
      <div class="north">↑ N</div>
    </div>
    <div class="locations scroller">${entries}</div>
    <div class="climate">
      <h3>Conditions</h3>
      <div class="switches">
        ${action('hour','Day','','',0)}${action('hour','Dusk','','',.48)}${action('hour','Night','','',.96)}
      </div>
      ${world('night','Darkness',s.night,1)}
      <label class="tick"><span>Day & night cycle</span><input type="checkbox" data-input="world-cycle" ${s.cycle?'checked':''}></label>
      ${world('rain',scene.id==='alpine'?'Snow':'Rain',s.rain,1)}
      ${world('gust','Wind',s.gust,1)}
      ${world('gravity','Gravity',s.gravity,2)}
      ${world('damage','Breakage',s.damage,3)}
      <button class="rect" data-cmd="reset">${icon('retry')}Reset ${scene.name}</button>
    </div>
  </div>`,'map-sheet')
}

// A moving destination can pass through a fixed one. Keep the point on
// the chart and move just the button, connecting them with a short line.
export function alignMarkers(){
  const map=document.querySelector<HTMLElement>('.plan')
  const player=map?.querySelector<HTMLElement>('.player-dot')
  const leaders=map?.querySelector<SVGElement>('.leaders')
  if(!map||!player||!leaders||!map.clientWidth)return
  const w=map.clientWidth,h=map.clientHeight
  const occupied=[
    {x:player.offsetLeft,y:player.offsetTop,r:12},
    {x:w-26,y:21,r:24},
  ]
  const paths:string[]=[]
  for(const node of map.querySelectorAll<HTMLButtonElement>('.mark')){
    const px=Number(node.dataset.x)*w,py=Number(node.dataset.y)*h
    const radius=node.offsetWidth*.5,edge=radius+3
    let x=0,y=0
    search:for(let distance=0;distance<140;distance+=4){
      for(let j=0;j<20;j++){
        const angle=Math.PI*j*.1
        x=clamp(px+Math.cos(angle)*distance,edge,w-edge)
        y=clamp(py+Math.sin(angle)*distance,edge,h-edge)
        if(occupied.every(q=>Math.hypot(x-q.x,y-q.y)>q.r+radius+2))break search
      }
    }
    occupied.push({x,y,r:radius})
    node.style.left=x+'px'
    node.style.top=y+'px'
    if(Math.hypot(px-x,py-y)>radius)paths.push(`<line x1="${px}" y1="${py}" x2="${x}" y2="${y}"/>`)
  }
  leaders.innerHTML=paths.join('')
}
