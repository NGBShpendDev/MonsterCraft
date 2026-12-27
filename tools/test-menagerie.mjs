// Use a throwaway browser profile, including on a hosted game. No shared world or player save.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
  if(!process.env.GAME_URL){server.listen(0,'127.0.0.1');await once(server,'listening')}
  const base=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/'
  const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
  const dir=process.env.SHOTS,errors=[]
  if(dir)mkdirSync(dir,{recursive:true})
  p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  p.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push([r.status(),r.url()])})
  p.setDefaultTimeout(40000)
  const go=async()=>{
    await p.goto(base+'?solo&hold',{waitUntil:'domcontentloaded',timeout:90000})
    await p.waitForFunction(()=>window.ready,null,{timeout:150000})
    assert.equal(await p.evaluate(()=>window.ready),true)
    await p.evaluate(()=>{
      G.input.grab=()=>{}
      window.q=s=>document.querySelector(s)
      window.check=(t,msg)=>{if(!t)throw Error(msg)}
      window.step=(n=1)=>{while(n--)G.tick(1/60)}
      G.run(6)
    })
  }
  const key=async k=>{await p.keyboard.press(k);await p.evaluate(()=>step())}
  const button=(k,v)=>p.locator('#menu [data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]')).first()
  const click=(k,v)=>button(k,v).click()
  const shot=async(name,keep=false)=>{
    if(!dir)return
    if(!keep)await p.mouse.move(6,6)
    await p.evaluate(()=>step(3))
    await p.waitForTimeout(650)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  }
  const expect=async(fn,name)=>assert.ok(await p.evaluate(fn),name)
  const face=async name=>{
    await p.waitForFunction(()=>{
      step(2)
      const canvas=q('#menu canvas[data-live]')
      return canvas&&canvas.clientWidth>160&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(i=>i>70)
    },null,{timeout:85000})
    await shot(name)
  }
  await go();await key('o')
  await face('start')
  await click('pin','recipe:bait-sweet')
  await expect(()=>G.save.recipePin==='recipe:bait-sweet','bait pin')
  await click('keeperRecipe','bait-sweet')
  await expect(()=>G.ui.page==='craft'&&q('.formula h2').textContent==='Sweet Bait','workshop route')
  await p.evaluate(async()=>{
    const {species}=await import('./src/beasts.js'),{tames}=await import('./src/pets.js')
    const s=G.save
    G.ui.close()
    window.kinds=Object.keys(species)
    window.tamable=Object.keys(tames)
    window.friend=(kind,i)=>({kind,id:'b'+i,name:['Juniper','Bramble','Kestrel','Ember','Willow','Pebble'][i]||'Wildling',trait:i?'swift':'gentle',tint:0,lvl:i?6:8,bond:i?66:39,hp:i?1:.51,sk:{},kills:8,xp:52,day:3,down:0})
    s.pets=['stag','gator','frost','crab','imp','hopper'].map(friend)
    for(const k of kinds)if(k!=='viper')s.guide[k]={k:k==='stag'?15:1,t:0}
    Object.assign(s.bag,{fruit:4,petal:2,herb:4,'bait-sweet':3})
    s.coins=500
    G.pets.call(s.pets[0]);G.ui.open('beasts')
    step(2)
  })
  await face('stable')
  await click('denPage','train');await shot('training')
  await click('denPage','compare');await shot('compare')
  await click('denPage','care')
  await click('denSpecies','stag')
  await p.waitForFunction(()=>!q('#menu [data-mug]:not(.ready)'),null,{timeout:120000})
  await click('species','frost');await face('guide')
  await click('beastView','fly');await face('flight')
  await p.locator('.study-zoom input').focus()
  await p.keyboard.press('ArrowRight');await click('denPause')
  await expect(()=>q('[data-live]').dataset.still==='true'&&q('.study-zoom input').valueAsNumber>1,'zoom retained, pose paused')
  const canvas=p.locator('.den-window canvas'),bounds=await canvas.boundingBox()
  await p.mouse.move(bounds.x+45,bounds.y+70);await p.mouse.down();await p.mouse.move(bounds.x+142,bounds.y+70);await p.mouse.up()
  await click('denPause');await click('beastStar','frost')
  const filter=p.locator('.den-find select'),search=p.locator('.den-find input')
  await filter.selectOption('stars')
  assert.equal(await p.locator('.den-row:visible').count(),1)
  await filter.selectOption('done')
  assert.equal(await p.locator('.den-row:visible').count(),1)
  await filter.selectOption('all')
  await search.fill('spirit bait')
  assert.ok(await button('species','frost').isVisible())
  await search.fill('viper')
  assert.equal(await p.locator('.den-row:visible').count(),0)
  await click('clearDen');await click('species','viper')
  await expect(()=>q('.silhouette')&&!q('[data-do=beastStar]')&&!q('[data-do=tameTrail]'),'undiscovered remains secret')
  await p.evaluate(()=>{
    for(const k of kinds){
      q('[data-do=species][data-v="'+k+'"]').click()
      check(q('.den-window canvas').dataset.live===k+':0',k+' model')
      check(!!q('[data-do=tameTrail]')===(k!=='viper'&&tamable.includes(k)),k+' track option')
      if(k!=='viper')check(document.querySelectorAll('.den-levels li').length===3,k+' tiers')
    }
    check(kinds.length>=28,'incomplete guide')
  })
  await click('species','stag');await click('denVisit','b0')
  await search.fill('gentle')
  assert.equal(await p.locator('.mate:visible').count(),1)
  await search.fill('');await search.press('Enter');await p.keyboard.press('ArrowDown')
  await expect(()=>q('#petname').value==='Bramble','keyboard roster navigation')
  await click('pet','b0');await click('stance','calm')
  await expect(()=>G.save.stance==='calm'&&q('.den-meal').innerText.includes('6.5'),'trait forecast')
  await click('petfeed','fruit')
  await expect(()=>G.save.pets[0].bond===45.5&&G.count('fruit')===3&&G.pets.out[0].hp>G.pets.out[0].max*.85,'bond crossing')
  await click('petfeed','fruit')
  await expect(()=>G.save.pets[0].bond===45.5&&G.count('fruit')===2&&q('[data-do=petfeed]').disabled,'feeding cooldown')
  await p.locator('#petname').fill('Juniper 2');await p.locator('#petname').press('Enter')
  await expect(()=>G.save.pets[0].name==='Juniper 2','rename')
  await click('petfree');await click('cancelChoice')
  await expect(()=>G.save.pets.length===6,'release cancelled')
  await click('denPage','train');await click('petskill','0:0')
  await expect(()=>G.save.pets[0].sk[0]===0&&G.save.coins===500,'first skill free')
  await click('petskill','0:1')
  await expect(()=>G.save.coins===500&&G.save.pets[0].sk[0]===0,'retraining requires confirmation')
  await click('cancelChoice')
  await click('petskill','0:1');await click('petskill','0:1')
  await expect(()=>G.save.coins===300&&G.save.pets[0].sk[0]===1&&q('[data-v="2:0"][data-do=petskill]').disabled,'paid once, locked level')
  await click('denPage','compare')
  await p.selectOption('.den-opponent select','b2')
  await expect(()=>q('.den-compare').innerText.includes('Kestrel')&&G.pets.out[0].kind==='stag','non-destructive comparison')
  await click('swapCompare','b2')
  await expect(()=>q('.den-opponent select').value==='b0'&&q('#petname').value==='Kestrel','comparison swap')
  console.log('PASS species, hidden entries, tiers, zoom, controls, filters, comparison, feeding, stance, rename, skills and cancellation')
  await click('denPage','care');await click('pet','b5')
  await click('petfree');await click('petfree')
  await expect(()=>G.save.pets.length===5&&!G.pets.find('b5'),'confirmed release')
  await click('denSpecies','stag');await filter.selectOption('ready')
  await expect(()=>q('.den-row[data-v=stag]:not([hidden])')&&q('.den-notes h4').innerText.toLowerCase().includes('prepared'),'stable place unlocked')
  await filter.selectOption('all')
  await click('species','gator');await click('tameTrail','gator')
  await p.evaluate(()=>{
    G.ui.close()
    const m=G.beastsys.spawn('gator',G.p.x+11,G.p.z+4,{yaw:.3})
    m.hp=m.max*.6;m.frozen=G.t+10;G.graceUntil=G.t+30
    step(20);G.run(2)
    check(q('.den-gauge')&&q('#mates').innerText.includes('Juniper 2')&&q('.tame-trail').innerText.includes('45%'),'field tracking')
    G.saveNow()
  })
  await shot('hud')
  await go()
  await expect(()=>G.save.beastStars.includes('frost')&&G.save.tameTrail==='gator'&&G.save.pets[0].name==='Juniper 2'&&G.save.pets[0].sk[0]===1&&G.save.coins===300,'reload')
  await key('o')
  await expect(()=>q('[data-live]').dataset.live==='gator:0'&&q('[data-do=tameTrail]').getAttribute('aria-pressed')==='true','return from HUD')
  await click('tameTrail','gator')
  await click('btab','mine');await click('pet','b1');await click('petcall','b1')
  await expect(()=>G.pets.out.length===1&&G.pets.out[0].kind==='gator','replace in full team')
  await click('petrest','b1');await click('pet','b0');await click('petcall','b0')
  await expect(()=>G.pets.out[0].kind==='stag','rest and recall')
  console.log('PASS confirmed release, readiness, HUD, saved progress, tracker return and team replacement')
  await p.emulateMedia({reducedMotion:'reduce'})
  await click('btab','mine')
  await click('pet','b1')
  for(const [width,height] of [[1440,900],[1280,720],[1100,680],[1024,640],[960,540],[800,600],[700,600],[640,360],[390,844],[360,740]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>{
      const fit=label=>{
        for(const el of document.querySelectorAll('#menu main,.beast-book,.den-grid,.den-list,.den-book,.den-notes,.den-stage,.den-pose,.den-food,.den-actions,.den-tabs,.den-rank,.den-top,.den-find,.den-branch,.den-compare')){
          check(el.clientWidth>0&&el.clientHeight>0&&el.scrollWidth<=el.clientWidth+2,[innerWidth,label,el.className,el.clientWidth,el.clientHeight,el.scrollWidth].join(' '))
        }
        check(q('.den-list').clientHeight>38,'selection list too short '+innerWidth)
        check(q('.den-window canvas').clientHeight>=170,'preview too short '+innerWidth)
      }
      const act=(k,v)=>q('[data-do="'+k+'"][data-v="'+v+'"]').click()
      for(const tab of ['train','compare','care']){act('denPage',tab);fit(tab)}
      act('btab','guide');fit('guide')
      act('btab','mine');fit('stable');step()
    })
    await expect(()=>q('.beast-book.low-motion')&&q('[data-live]').dataset.still==='true','reduced motion')
    if([1280,640,390].includes(width))await face('compact-'+width)
  }
  console.log('PASS 10 layouts for stable, skills, comparison and guide')
  assert.deepEqual(errors,[])
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
