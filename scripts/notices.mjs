import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const modules=JSON.parse(await readFile('package.json','utf8')).dependencies
const sections=['Fortune’s Mod (2027)\nThird-party software and typefaces\n']
for(const [id,version] of Object.entries(modules)){
  const location=resolve('node_modules',id)
  const manifest=JSON.parse(await readFile(resolve(location,'package.json'),'utf8'))
  if(manifest.version!==version)throw new Error('Reinstall '+id+' before collecting notices')
  const license=(await readFile(resolve(location,'LICENSE'),'utf8')).replaceAll('\r\n','\n').trim()
  sections.push(`${id}  ${version}\n\n${license}\n`)
}
const content=sections.join('\n──────────────────────────────────────────\n\n')
if(process.argv.includes('--write'))await writeFile('THIRD_PARTY.txt',content)
else if(await readFile('THIRD_PARTY.txt','utf8')!==content)throw new Error('Run npm run notices to refresh third-party notices.')
console.log('Verified '+Object.keys(modules).length+' packaged dependencies.')
