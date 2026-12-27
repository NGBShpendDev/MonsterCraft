// Stage only the browser game. Never include local saves, server files or avatars.
import {execFileSync} from 'node:child_process'
import {mkdirSync,copyFileSync,existsSync,readdirSync} from 'node:fs'
import {dirname,resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
if(!process.argv[2])throw Error('Specify an empty export directory')
const out=resolve(process.argv[2])
if(existsSync(out)&&readdirSync(out).length)throw Error('Export directory must be empty')
const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0')
let count=0
for(const f of files){
  if(!/^(index\.html$|style\.css$|(?:ape|data|fonts|icons|models|src|textures|vendor)\/)/.test(f))continue
  if(/meebits|^models\/crowd\.|^src\/icon-bake\.js$|^ape\/art\/hero\/(?:brocade|kingfisher\.glb|moonwood|reedbound|robes|staff|wizards)/i.test(f))continue
  if(/^icons\/icon-/.test(f)&&!/(?:mire|amulet|ring)\.webp$/.test(f))continue
  const dest=join(out,f)
  mkdirSync(dirname(dest),{recursive:true})
  copyFileSync(join(root,f),dest)
  count++
}
console.log('Exported',count,'files to',out)
