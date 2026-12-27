import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {gzipSync} from 'node:zlib'
import {packHeights,packMask} from './encode-land.mjs'
import {unpackHeights,unpackMask} from '../src/land.js'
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
