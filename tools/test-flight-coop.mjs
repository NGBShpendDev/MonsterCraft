// Fly in an isolated room and verify the second browser's actual rider rig.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {existsSync,unlinkSync} from 'node:fs'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const code=randomBytes(4).toString('hex').toUpperCase()
const file=new URL('../saves/'+code+'.json',import.meta.url)
assert(!existsSync(file))
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  async function join(create){
    const page=await browser.newPage({viewport:{width:1024,height:720}})
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
    await page.goto('http://127.0.0.1:'+server.address().port+'/?clean&hold')
    await page.waitForFunction(()=>window.ready===true)
    await page.evaluate(async({code,create})=>{
      G.input.grab=()=>{}
      await G.play({code,create})
      G.ui.ready()
      G.graceUntil=1000
      G.player.reset(create?26:32,262)
      window.step=n=>{for(let i=0;i<n;i++)G.tick(1/60)}
      window.peer=()=>[...G.net.peers.values()][0]
      window.mount=()=>[...(peer()?.pets?.values()||[])][0]
      step(10)
    },{code,create})
    return page
  }
  const host=await join(true),guest=await join(false)
  for(const kind of ['heron','moth','ray','wyvern','frost','cinder','umbra']){
    await host.evaluate(kind=>{
      G.player.reset(26,262,0)
      G.save.bag.saddle=1
      const q={kind,id:'bird-'+kind,name:'Kestrel',trait:'swift',tint:0,lvl:6,bond:68,hp:1,sk:{},kills:0,xp:0,day:1}
      G.save.pets.push(q);G.pets.call(q);step(20)
    },kind)
    await host.waitForFunction(()=>G.pets.out[0]?.body)
    await guest.waitForFunction(k=>mount()?.kind===k&&mount()?.body&&peer()?.hero,kind)
    const advance=async n=>{
      for(let i=0;i<n;i++){
        await host.evaluate(()=>step(5))
        await guest.evaluate(()=>step(5))
        await guest.waitForTimeout(22)
      }
      const data=await guest.evaluate(()=>{
        const e=mount(),p=peer(),r=p.hero.root
        return {mounted:e.mounted,air:e.motion.air,bank:e.motion.bank,dive:e.motion.dive,alt:e.clearance,
          seat:r.position.distanceTo(e.tack.getWorldPosition(G.p.clone())),ride:p.d[24]>0}
      })
      if(data.ride)assert.ok(data.mounted&&data.seat<.025,JSON.stringify(data))
      return data
    }
    await host.evaluate(()=>G.pets.ride())
    assert.ok((await advance(12)).ride)
    await host.evaluate(()=>{
      G.input.held.add('forward');G.input.held.add('jump');G.input.pressed.add('jump')
    })
    const cruise=await advance(37)
    assert.ok(cruise.air>.98&&cruise.alt>12,JSON.stringify(cruise))
    await host.evaluate(()=>{G.input.held.delete('jump');G.input.held.add('right')})
    const turn=await advance(7)
    assert.ok(Math.abs(turn.bank)>.18,JSON.stringify(turn))
    await host.evaluate(()=>{G.input.held.delete('right');G.input.held.add('low')})
    const dive=await advance(9)
    assert.ok(dive.dive>.45,JSON.stringify(dive))
    console.log(kind,'Second browser saw a climb, bank and dive. Saddle offset in metres',turn.seat.toFixed(3))
    let ground=await advance(20)
    for(let i=0;ground.air>=.01&&i<9;i++)ground=await advance(5)
    assert.ok(ground.air<.01&&ground.ride,JSON.stringify(ground))
    await host.evaluate(()=>{G.input.held.clear();G.input.pressed.add('ride')})
    const off=await advance(9)
    assert.ok(!off.ride&&!off.mounted,JSON.stringify(off))
    assert.deepEqual(errors,[])
    console.log('Guest saw the landing and dismount')
  }
}finally{
  await browser.close()
  await new Promise(r=>server.close(r))
  if(existsSync(file))unlinkSync(file)
}
