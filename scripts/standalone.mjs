import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {dirname,extname,resolve} from 'node:path'

const dist=resolve('dist')
const read=path=>readFile(resolve(dist,path),'utf8')
const doc=await read('index.html')
const script=doc.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/)
const sheet=doc.match(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)
if(!script||!sheet)throw new Error('Expected the Vite entry point and style sheet')
const js=(await read(script[1])).replace(/<\/script/gi,'<\\/script')
// The site can defer the spawn atlas and map cards. A saved file must travel alone.
let css=await read(sheet[1])
const folder=dirname(resolve(dist,sheet[1]))
for(const [token,url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
  if(url.startsWith('data:'))continue
  const mime={'.webp':'image/webp','.woff2':'font/woff2'}[extname(url)]
  if(!mime)throw new Error(`Unsupported resource in the offline stylesheet: ${url}`)
  const data=await readFile(resolve(folder,url))
  css=css.replaceAll(token,`url(data:${mime};base64,${data.toString('base64')})`)
}
const page=doc
  .replace(script[0],()=>`<script type="module">${js}</script>`)
  .replace(sheet[0],()=>`<style>${css}</style>`)
if(/["']\.\/assets\//.test(page))throw new Error('A resource was left out of the offline build')
await mkdir('build',{recursive:true})
await writeFile('build/Fortunes-Mod-2027.html',page)
console.log(`Offline game ready in build/Fortunes-Mod-2027.html (${(Buffer.byteLength(page)/1e6).toFixed(2)} MB)`)
