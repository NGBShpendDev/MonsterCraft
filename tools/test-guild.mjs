// A fresh profile, no saves, no shared worlds. Point GAME_URL to a deployed game to verify the release.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error'||m.type()==='log')console.log(m.text().slice(0,160))})
  const shot=async name=>{
    if(!process.env.SHOTS)return
    mkdirSync(process.env.SHOTS,{recursive:true})
    await page.evaluate(()=>{for(const a of document.getAnimations())if(a.effect?.getTiming().iterations===1)a.finish()})
    await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:93})
  }
  const url=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/'
  await page.goto(url+'?solo&clean&castle&nightwatch&hold',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.ready,null,{timeout:100000})
  assert.equal(await page.evaluate(()=>window.ready),true)
  await page.evaluate(()=>{
    G.input.grab=()=>{}
    window.B=G.build
    window.check=(ok,text)=>{if(!ok)throw Error(text)}
    window.one=k=>[...B.list.values()].find(q=>q.k===k)
    window.step=n=>{for(let i=0;i<n;i++)G.tick(1/30)}
    window.press=a=>{G.input.pressed.add(a);G.tick(1/60)}
    window.use=k=>{const o=B.house.offer(one(k).station);check(o,'missing '+k);o[1]()}
    G.run(80)
    check(B.pieces.length===55&&one('nightfire')&&one('wardrum'),'practice area')
    for(const {g} of B.made.values())check(Number.isFinite(g.boundingSphere.radius),'invalid geometry')
    press('build');press('lock')
  })
  const click=s=>page.locator(s).first().click({timeout:5000})
  await click('[data-do=bcat][data-v=Plans]')
  await click('[data-part=feast] .bc-card');await click('[data-cut]')
  const canvas=page.locator('.maquette canvas')
  const bytes=()=>canvas.evaluate(c=>c.toDataURL().slice(0,90000))
  const front=await bytes()
  await click('[data-turn]')
  assert.notEqual(front===await bytes(),true)
  await shot('hall')
  await click('[data-part=feast] [data-star]')
  await click('[data-do=bcat][data-v=Star]')
  assert.equal(await page.locator('.sample').count(),1)
  await click('[data-more]');await click('[data-pin]')
  assert.deepEqual(await page.evaluate(()=>G.save.buildGoal),{id:'feast',n:2})
  await page.fill('.workbook input','thunder')
  assert.equal(await page.locator('.sample').count(),1)
  await page.evaluate(()=>G.save.bag.hide=0)
  await click('[data-ready]');assert.equal(await page.locator('.sample').count(),0)
  await click('[data-do=bcat][data-v=Decor]')
  await click('[data-part=iris] .bc-card')
  await shot('decor')
  for(const [width,height] of [[980,640],[740,580],[400,720],[1440,900]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{
      for(const q of ['.workbook','.model-card','.draft-actions','.samples']){
        const el=document.querySelector(q)
        check(el.clientHeight>0&&el.scrollWidth<=el.clientWidth+2,'overflow '+q+' at '+innerWidth)
      }
    })
  }
  await click('[data-do=bcat][data-v=Plans]')
  await click('[data-part=bower] .bc-card')
  await shot('garden')
  await click('.lay')
  await page.evaluate(()=>{
    G.run(10)
    check(B.pieces[B.index].id==='bower'&&B.active,'place selected')
    check(B.goal().includes('Banquet hall'),'tracker')
    const drum=one('wardrum')
    G.player.reset(drum.x,drum.z+1.47,0,drum.y)
    G.camera.position.set(drum.x,drum.y+4.5,drum.z+2);G.camera.lookAt(drum.x,drum.y+.65,drum.z)
    G.camera.updateMatrixWorld();G.player.arm=1.8
    press('aim');check(B.pieces[B.index].id==='wardrum','copy piece '+B.pieces[B.index].id)
    B.toggle(false)
    console.log('Passed 55 choices, model rotation, interior view, search, filters, tracking, copy and four window sizes')
    const y=one('nightfire').y
    for(const [plan,x] of [['feast',42],['bower',54],['outpost',66]]){
      const n=B.list.size
      check(G.world.op({k:'plan',id:plan,plan,x,y,z:264,r:0}),'place '+plan)
      check(B.list.size===n+B.pieces.find(p=>p.id===plan).tiles.length,'expansion '+plan)
    }
    check(one('hearth').station.kind==='cook','hearth')
    const s=G.count('silk'),f=G.count('fibre')
    use('loom');check(G.count('silk')===s+1&&G.count('fibre')===f-6,'weaving')
    const h=G.count('herb')
    G.stats.health=45;G.ail.poison=G.t+28;use('bath')
    check(G.stats.health>=65&&G.ail.poison===0&&G.count('herb')===h-1,'bath')
    const n=G.count('arrow')
    use('quiver');check(G.count('arrow')===n+12,'rack')
    const beacon=one('nightfire')
    G.player.reset(beacon.x,beacon.z+1.7,0,y)
    G.graceUntil=G.t+1000;step(2)
    check(G.survival.look()?.label.includes('Start Nightwatch'),'start prompt '+G.survival.look()?.label)
    press('use');step(260)
    window.mobs=()=>G.beasts.filter(m=>m.spot==='siege'&&!m.dead&&!m.gone)
    check(mobs().length===4&&document.querySelector('#siege').textContent.includes('Nightwatch'),'elite start')
    check(B.war.offer(beacon)[0]==='Withdraw from Nightwatch','host beacon prompt')
    G.camera.position.set(34,11.5,277);G.camera.lookAt(25.5,3.4,264);for(let i=0;i<8;i++)G.draw(.1)
    console.log('Passed all new plans, bath, loom, hearth, ammunition and elite start')
  })
  await page.waitForFunction(()=>mobs().every(m=>m.body))
  await shot('nightwatch')
  await page.evaluate(()=>{
    const m=mobs()[0],drum=one('wardrum'),n=G.count('resin')
    m.pos.copy(G.p);m.pos.x+=4
    const hp=m.hp
    use('wardrum');use('wardrum')
    check(G.count('resin')===n-1&&m.hp<hp&&m.stunned>G.t,'drum cooldown and stun')
    const pay=G.coins,awards=[];G.coins=n=>{awards.push(n);pay(n)}
    for(const expected of [4,6,8]){
      check(mobs().length===expected,'wrong elite wave '+expected)
      for(const m of mobs())G.combat.damage(m,2000,{dot:true})
      step(290)
    }
    check(awards.filter(a=>a===165).length===1&&!B.war.active&&G.save.stats.nightwatch===1,'elite payout')
    G.saveNow()
    check(!localStorage.getItem('mirewild.ape')&&!localStorage.getItem('mirewild.world'),'practice wrote a save')
    console.log('Passed thunder drum, cooldown, 4/6/8 attackers, one elite award and no save writes')
  })
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
