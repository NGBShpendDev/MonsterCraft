// Generate an even spread of camp, lookout and ruin sites, independent
// of the original island's chest sequence. Commit the list with the grids.
import {writeFileSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {random} from '../src/noise.js'
import {passes} from '../src/frontier.js'
import {unpackHeights,unpackMask} from '../src/land.js'
import {size,half} from '../src/layout.js'
const url=name=>new URL('../'+name,import.meta.url)
const read=name=>gunzipSync(readFileSync(url('data/'+name+'.bin')))
const h=unpackHeights(read('uplands'),size+1),m=unpackMask(read('habitats'),half)
const floor=(x,z)=>h[(z+half)*(size+1)+x+half]/400-32
const sites=[],rnd=random(14758)
const {round,hypot,abs,max,sin,cos}=Math
for(let n=0;n<64;n++){
  const p=passes[n%8]
  let best,score=-1
  for(let t=0;t<12000;t++){
    const x=round(p.x+(rnd()-.5)*1220),z=round(p.z+(rnd()-.5)*1220)
    const edge=max(abs(x),abs(z))
    if(edge<799||edge>1550||floor(x,z)<.99)continue
    let uneven=0
    for(let i=0;i<12;i++){
      const u=round(x+10*sin(i*.524)),v=round(z+10*cos(i*.524))
      const road=m[((v+half>>1)*half+(u+half>>1))*4]
      uneven=max(uneven,abs(floor(u,v)-floor(x,z)),road/54)
    }
    if(uneven>1.85)continue
    const near=Math.min(...sites.map(([u,v])=>hypot(x-u,z-v)),...passes.map(q=>hypot(x-q.x,z-q.z)))
    if(near<130)continue
    const s=near-95*uneven
    if(s>score){best=[x,z];score=s}
  }
  if(!best)throw Error('No clear site for '+p.name)
  sites.push(best)
}
writeFileSync(url('src/outposts.js'),'// Baked by tools/mirewild/waystations.mjs. Order defines persistent chest IDs.\nexport const outposts=[\n'+sites.map(p=>'  ['+p+']').join(',\n')+'\n]\n')
