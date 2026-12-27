// Block game resources in a disposable Playwright context. No live connection is needed.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium,webkit}=createRequire(import.meta.url)('playwright')
const browser=process.env.SAFARI?await webkit.launch():await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--mute-audio']
})
try{
  if(!process.env.GAME_URL){server.listen(0,'127.0.0.1');await once(server,'listening')}
  const base=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/'
  const p=await browser.newPage()
  p.setDefaultTimeout(100000)
  const buttons=p.locator('#load-retry')
  let pages=0
  p.on('framenavigated',f=>{if(f===p.mainFrame())pages++})
  const entries=new Set()
  await p.route(/\/src\/(main|boot-[\w-]+)\.js(?:\?.*)?$/,r=>{
    entries.add(r.request().url())
    return r.abort('connectionreset')
  })
  await p.goto(base+'?solo&hold&clean')
  await p.waitForFunction(()=>document.querySelector('#load p').textContent.includes('Check your connection'))
  await p.waitForTimeout(2100)
  assert.equal(entries.size,2,'one automatic retry with a fresh script URL')
  assert.equal(pages,1,'no full page restart')
  assert.ok(await buttons.isVisible())
  console.log('Two interrupted entries, one automatic retry, then a visible button')
  await p.unrouteAll()
  await p.route('**/data/flora.bin',r=>r.abort('connectionreset'))
  await buttons.click()
  await p.waitForFunction(()=>window.ready==='error')
  assert.ok(await buttons.isVisible())
  await p.waitForTimeout(1800)
  assert.equal(pages,1,'asset failure requires deliberate reload')
  console.log('Interrupted foliage, retry available without restarting the session automatically')
  await p.unrouteAll()
  await buttons.click()
  await p.waitForFunction(()=>window.ready===true)
  assert.equal(pages,2)
  assert.equal(await buttons.isVisible(),false)
  assert.ok(await p.evaluate(()=>G.playing))
  console.log('PASS recovery into solo play',base)
}finally{
  await browser.close()
  if(server.listening)server.close()
}
