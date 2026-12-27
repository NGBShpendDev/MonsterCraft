import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {server} from '../serve.js'

test('LAN game negotiates text compression and preserves binary assets', async t=>{
  server.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const get=(file,accept,options={})=>fetch('http://127.0.0.1:'+server.address().port+'/'+file,{
    ...options,headers:{'Accept-Encoding':accept,...options.headers}
  })
  const js='src/main.js',source=readFileSync(new URL('../'+js,import.meta.url),'utf8')
  const packed=await get(js,'br, gzip, deflate')
  assert.equal(packed.headers.get('content-encoding'),'gzip')
  assert.equal(packed.headers.get('vary'),'Accept-Encoding')
  assert.equal(await packed.text(),source)
  const headers={'If-None-Match':packed.headers.get('etag')}
  assert.equal((await get(js,'gzip',{headers})).status,304)
  const plain=await get(js,'gzip;q=0, identity',{headers})
  assert.equal(plain.status,200)
  assert.equal(plain.headers.get('content-encoding'),null)
  assert.equal(await plain.text(),source)
  const head=await get(js,'gzip',{method:'HEAD'})
  assert.equal(head.headers.get('etag'),headers['If-None-Match'])
  assert.equal(await head.text(),'')
  const data=await get('data/flora.bin','gzip',{method:'HEAD'})
  assert.equal(data.status,200)
  assert.equal(data.headers.get('content-encoding'),null)
})
