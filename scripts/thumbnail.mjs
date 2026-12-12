import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import { createServer } from 'vite'
const live=process.env.GAME_URL
const server=live?null:await createServer({configFile:false,server:{host:'127.0.0.1',port:5351,hmr:false,watch:null},optimizeDeps:{entries:['scripts/models.html']}})
if(server)await server.listen()
const url=live??server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal']})
try {
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e.message))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1200))})
 await page.goto(new URL('/scripts/models.html',url).href,{timeout:90000})
 await page.waitForFunction(()=>window.atlas,undefined,{timeout:120000})
 const {atlas,items}=await page.evaluate(()=>({atlas:window.atlas,items:window.items}))
 const bytes=Buffer.from(atlas.split(',')[1],'base64')
 await writeFile('src/ui/toybox.webp',bytes)
 console.log('Created',items.length,'thumbnails in',bytes.length,'bytes')
}finally{
 await browser.close()
 await server?.close()
}
