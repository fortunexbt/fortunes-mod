import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const version=JSON.parse(await readFile('package.json','utf8')).version
const base='Fortunes-Mod-2027'
const archive=base+'-'+version+'-source.zip'
const file=base+'.html'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
if(git('status','--porcelain'))throw new Error('Create a release from a clean checkout.')
const commit=git('rev-parse','HEAD')
git('archive','--format=zip','--prefix=fortunes-mod/','-o',join('build',archive),commit)
const paths=[file,archive]
const hashes=[]
for(const name of paths){
  const bytes=await readFile(join('build',name))
  const hash=createHash('sha256').update(bytes).digest('hex')
  hashes.push(hash+'  '+name)
}
await writeFile('build/SHA256SUMS',hashes.join('\n')+'\n')
console.log('v'+version,commit)
console.log(hashes.join('\n'))
