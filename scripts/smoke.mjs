import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

// Exercise the file that goes in the release, without a web server or developer hooks.
const offline=new URL('../build/Fortunes-Mod-2027.html',import.meta.url)
const live=process.argv[2]
const browser=await chromium.launch({
  channel:process.env.CHROME_CHANNEL||undefined,
  args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']
})
try{
  const page=await browser.newPage({viewport:{width:960,height:600}})
  const failures=[]
  page.setDefaultTimeout(120000)
  page.on('pageerror',error=>failures.push(error.message))
  page.on('console',message=>{if(message.type()==='error')failures.push(message.text().slice(0,800))})
  if(!live){
    page.on('request',request=>{if(/^https?:/.test(request.url()))failures.push(request.url())})
    await page.context().setOffline(true)
  }else{
    page.on('response',response=>{if(response.status()>=400)failures.push(response.url())})
  }
  await page.goto(live||offline.href)
  const click=(cmd,value)=>page.locator(`button[data-cmd="${cmd}"]`+
    (value==null?'':`[data-value="${value}"]`)).first().click()
  const screen=name=>page.locator(`#menu[data-screen="${name}"]`).waitFor({state:'attached'})
  const key=name=>page.keyboard.press(name)

  await page.locator('#start').waitFor({state:'hidden'})
  await screen('home')
  assert.ok(await page.title().then(title=>title.includes('Fortune’s Mod')))
  assert.ok(await page.evaluate(()=>!('yard' in window)))
  assert.equal(await page.locator('.edition').textContent(),'v'+JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version)
  await click('places')
  await screen('places')
  assert.equal(await page.locator('[data-cmd="world"]').count(),5)
  await click('back')
  await screen('home')
  console.log('Title loaded')
  if(process.platform==='linux'){
    // Software rasterizers spend several seconds per frame on the large shadow map.
    await click('options')
    await click('quality','performance')
    await page.locator('[data-cmd=quality][data-value=performance].chosen').waitFor()
    await click('back')
  }
  await click('start')
  await screen('game')
  await page.locator('#part-name',{hasText:/accountant/i}).waitFor()
  await key('q')
  await screen('inventory')
  const count=await page.locator('[data-cmd=spawn]').count()
  assert.ok(count>=109,'Missing props')
  await page.getByLabel('Find a prop').fill('crate')
  await click('spawn','crate')
  await screen('game')
  await key('g')
  await page.locator('#snap').waitFor()
  await key('r')
  await key('f')
  await page.locator('#snap').waitFor({state:'hidden'})
  // A slow frame can outlast the notification. Observe the actual visible
  // text from before the key press instead of polling after the message fades.
  await page.locator('#note').evaluate(note=>{
    const observer=new MutationObserver(()=>{
      if(note.matches('.show')&&note.getClientRects().length&&note.textContent==='Undone'){
        observer.disconnect()
        window.undoShown=true
      }
    })
    observer.observe(note,{attributes:true,childList:true})
  })
  await key('Control+z')
  await page.waitForFunction(()=>window.undoShown)
  console.log('Crate placed, snapped, rotated and undone')
  await key('Escape')
  await screen('pause')
  await click('saves')
  const download=page.waitForEvent('download')
  await click('export')
  const data=await download
  assert.match(data.suggestedFilename(),/\.bay$/)
  const save=JSON.parse(await readFile(await data.path(),'utf8'))
  assert.equal(save.map,'bay')
  const bodies=save.data.world.bodies
  assert.ok(bodies.some(p=>p.spec.human?.job==='auditor'))
  assert.ok(!bodies.some(p=>p.spec.item==='crate'&&p.spec.born>0),'Found a player-placed crate after undo')
  await click('back')
  await screen('pause')
  await click('couch')
  await click('join')
  await screen('game')
  await page.locator('body.split #second').waitFor()
  console.log('Joined second player')
  await key('Backslash')
  await page.locator('.partner-box').waitFor()
  await key('ArrowRight')
  await key('Enter')
  await page.locator('.partner-target',{hasText:'Place'}).waitFor()
  await key('Enter')
  await page.locator('.partner-target',{hasText:'Place'}).waitFor({state:'hidden'})
  await key('Escape')
  await screen('pause')
  await click('tests')
  await click('trial',0)
  await screen('game')
  await page.locator('#objective',{hasText:'Nothing but air'}).waitFor()
  await page.locator('#second').waitFor({state:'hidden'})
  await key('Escape')
  await screen('pause')
  await click('leave')
  await screen('game')
  await page.locator('body.split #second').waitFor()
  assert.deepEqual(failures,[])
  console.log(`${live?'Live':'Offline'} smoke passed. ${count} props, placement, undo, split screen and return from a field test.`)
}finally{
  await browser.close()
}
