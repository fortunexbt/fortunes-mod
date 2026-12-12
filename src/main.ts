import { element } from './ui/dom'
import R from '@dimforge/rapier3d-compat'
import { preparePeople } from './people'
import { Play } from './play'
import './ui/base.css'
import './ui/menu.css'
import './ui/library.css'
import './ui/hud.css'
import './ui/workshop.css'
import './ui/mobile.css'
import './ui/courses.css'
import './ui/arcade.css'
import './ui/split.css'
import './ui/director.css'
import './ui/online.css'
import { fromHash } from './net/code'

const start=element<HTMLElement>('#start')
const progress=element<HTMLProgressElement>('#progress')
const status=element<HTMLLabelElement>('#status')
const canvas=element<HTMLCanvasElement>('#viewport')

async function stage(percent:number,message:string){
  progress.value=percent
  status.textContent=message
  // Allow the browser to paint before building the next scene.
  await new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
}

function interruption(error:unknown){
  console.error(error)
  start.hidden=false
  progress.hidden=true
  status.textContent=error instanceof Error&&/webgl|context/i.test(error.message)?
    '3D graphics are unavailable. Enable graphics acceleration or try a WebGL 2 browser.':
    'The yard could not open. Reload the page to try again.'
  if(!start.querySelector('button')){
    const button=document.createElement('button')
    button.className='rect primary'
    button.textContent='Reload'
    button.onclick=()=>window.location.reload()
    element('section',start).append(button)
  }
}

async function boot(){
  await stage(15,'Loading the physics engine…')
  await Promise.all([R.init(),preparePeople(),document.fonts.load('900 88px Dock'),document.fonts.load('720 20px Bay')])
  await stage(36,'Opening the harbor…')
  const app=new Play(canvas)
  await stage(58,'Moving the furniture…')
  app.setup()
  await stage(81,'Switching on the lights…')
  app.run()
  if(import.meta.env.DEV)Object.assign(window,{yard:app})
  await stage(100,'Ready')
  start.hidden=true
  // An invite link opens Join prefilled; connecting still waits for a click.
  const code=fromHash(location.hash)
  if(code){
    history.replaceState(null,'',location.pathname+location.search)
    app.online.open(code)
  }
}

canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  interruption(new Error('WebGL context lost'))
})

void boot().catch(interruption)
