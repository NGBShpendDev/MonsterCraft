import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {gzipSync} from 'node:zlib'
import {packHeights,packMask} from './encode-land.mjs'
import {unpackHeights,unpackMask} from '../src/land.js'
import {loadWorld} from '../src/world.js'
import {heart as size} from '../src/frontier.js'

test('terrain residuals wrap without losing extreme heights or mixing mask channels',()=>{
  const heights=Uint16Array.of(0,65535,0,65535,0,65535,31500,32768,128)
  const mask=Uint8Array.of(255,0,5,6,0,255,7,8,90,10,255,0,80,100,0,255)
  assert.deepEqual(unpackHeights(packHeights(heights,3),3),heights)
  assert.deepEqual(unpackMask(packMask(mask,2),2),mask)
  assert.throws(()=>unpackHeights(new Uint8Array(7),2),/size/)
  assert.throws(()=>unpackMask(new Uint8Array(17),2),/size/)
})

for(const [name,width,encode,decode] of [
  ['height',size+1,packHeights,unpackHeights],
  ['mask',size/2,packMask,unpackMask]
]){
  test(name+' data round-trips and reduces compressed downloads',()=>{
    const bytes=readFileSync(new URL('../data/'+name+'-delta.bin',import.meta.url))
    const raw=decode(bytes,width)
    assert.deepEqual(Buffer.from(encode(raw,width)),bytes)
    assert.ok(gzipSync(bytes).length<gzipSync(raw).length)
  })
}

test('world startup uses only the two preloaded maps and reuses the height workspace',async t=>{
  const page=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const preloads=[...page.matchAll(/<link rel="preload"[^>]+href="(data\/[^"]+\.bin)"/g)].map(m=>m[1])
  const requests=[]
  t.mock.method(globalThis,'fetch',async url=>{
    requests.push(url)
    return new Response(readFileSync(new URL('../'+url,import.meta.url)))
  })
  await loadWorld('data/')
  assert.deepEqual(requests.sort(),['data/habitats.bin','data/uplands.bin'])
  assert.deepEqual(preloads.sort(),requests)
  const buffer=new Uint16Array(4)
  assert.equal(unpackHeights(new Uint8Array(8),2,buffer),buffer)
  assert.throws(()=>unpackHeights(new Uint8Array(8),2,new Uint16Array(3)),/size/)
})
