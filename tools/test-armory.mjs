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
  p.setDefaultTimeout(22000)
  const go=async()=>{
    await p.goto(base+'?solo&hold',{waitUntil:'domcontentloaded',timeout:90000})
    await p.waitForFunction(()=>window.ready,null,{timeout:105000})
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
    await p.waitForTimeout(650)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  }
  await go()
  await key('i')
  const art=()=>p.waitForFunction(()=>{step(3);const c=q('[data-hunter]');return c?.width!==300&&c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>60)})
  await art()
  await shot('starter')
  await p.evaluate(()=>{
    Object.assign(G.save,{gear:{boots:'reed-boots',chest:'reed-chest'},owned:['reed-boots','reed-chest','eclipse-boots','bloom-helmet','bloom-gloves','bloom-ring','bloom-amulet','pyre-boots','rime-boots'],arms:['fists','club','woodbow','woodsword','ironaxe','ironsword','stonespear'],showArmour:true,coins:145})
    Object.assign(G.save.bag,{fruit:9,stew:2,meat:2,tonic:2,tea:1,arrow:8,'arrow-fire':4,ore:7,hide:6,silk:8,herb:2,bone:11,core:7,crystal:6,gloom:5,petal:12})
    G.save.favourites=['tea','stew'];G.refresh()
    Object.assign(G.stats,{health:78,hunger:56,mana:18,stamina:120})
    G.ui.draw()
  })
  const expect=async(fn,label)=>assert.ok(await p.evaluate(fn),label)
  const hover=async(k,v)=>{
    await p.mouse.move(4,4)
    await button(k,v).hover()
    await p.waitForSelector('#field-tip:not([hidden])')
    const box=await p.locator('#field-tip').boundingBox(),{width,height}=p.viewportSize()
    assert.ok(box.x>=5&&box.y>=5&&box.x+box.width<width&&box.y+box.height<height,'tooltip inside viewport')
    return p.locator('#field-tip').innerText()
  }
  await click('item','stew');await art();await shot('pack')
  await expect(()=>q('.forecast b').textContent.includes('78 → 100')&&q('.facts-pack').innerText.includes('Attack power'),'capped healing and buff')
  assert.match(await hover('item','tea'),/18 → 78/)
  await shot('supplies',true)
  await p.evaluate(()=>{G.stats.mana=78})
  await p.waitForFunction(()=>q('#field-tip .tip-now')?.innerText.includes('78 → 100'))
  await p.evaluate(()=>{G.stats.mana=18})
  await p.mouse.move(1,1)
  const input=await p.context().newCDPSession(p)
  await input.send('Emulation.setTouchEmulationEnabled',{enabled:true})
  const rect=await button('item','fruit').boundingBox()
  const point={x:rect.x+rect.width/2,y:rect.y+rect.height/2}
  const tap=type=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[point]:[]})
  await tap('touchStart');await p.waitForSelector('#field-tip:not([hidden])')
  assert.match(await p.locator('#field-tip').textContent(),/Star Fruit/)
  await tap('touchEnd');await p.waitForSelector('#field-tip',{state:'hidden'})
  await expect(()=>q('.stack.on').dataset.v==='stew','holding previews without selecting')
  await tap('touchStart');await tap('touchEnd')
  await p.waitForSelector('.stack.on[data-v=fruit]')
  await input.send('Emulation.setTouchEmulationEnabled',{enabled:false})
  await input.detach()
  console.log('PASS tooltip changes with live stats and touch hold is separate from tap')
  await click('item','meat')
  await expect(()=>q('.forecast.risk')&&!q('[data-do=quick]')&&q('.stack.on').draggable===false,'unsafe food')
  await click('layout')
  const search=p.locator('#pack-search')
  await search.fill('mana food')
  await expect(()=>q('.ledger .stack.on').dataset.v==='tea'&&q('.ledger .coin').textContent==='13','effect filter and price')
  await search.fill('Eclipse Greaves')
  assert.equal(await p.locator('.ledger .stack').count(),3)
  await search.fill('')
  await p.selectOption('#pack-sort','value')
  await expect(()=>q('.ledger .stack').dataset.v==='core','highest total first')
  await shot('ledger')
  await p.selectOption('#pack-sort','default')
  await click('layout')
  await click('item','wood')
  await click('recipeLink','basics:1')
  await p.waitForSelector('.from-pack[data-recipe="tool:1"]')
  await click('page','bag');await click('item','fibre')
  await click('pin','gear:reed-helmet')
  await expect(()=>G.save.recipePin==='gear:reed-helmet'&&q('.stack.on .reserved'),'pin linked armour recipe')
  await shot('plans')
  await click('recipeLink','armour:reed-helmet')
  await p.waitForSelector('.from-pack[data-recipe="gear:reed-helmet"]')
  await click('page','bag')
  console.log('PASS recovery limits, timed effects, unsafe food, value and recipe search, tool and armour links, direct pins')
  const drag=(id,slot)=>button('item',id).dragTo(button('belt',slot))
  await drag('fruit','potion')
  await expect(()=>G.save.quick==='salve','reject incompatible drop')
  await drag('tonic','potion');await drag('fruit','food');await drag('arrow-fire','ammo')
  await expect(()=>G.save.quick==='tonic'&&G.save.snack==='fruit'&&G.save.arrow==='arrow-fire','three assignments')
  await click('belt','ammo')
  await expect(()=>q('.stack.on').dataset.v==='arrow-fire','belt jump')
  assert.match(await hover('item','arrow'),/Recovery[\s\S]*75%/)
  await click('kind','all')
  await click('collection','open');await click('collection','bloom')
  await art();await shot('sets')
  assert.equal(await p.locator('.set-piece').count(),30)
  await expect(()=>q('.bonus-track').innerText.includes('Every hit heals 2')&&q('.facts-pack').innerText.includes('146'),'set effects')
  assert.match(await hover('piece','eclipse-boots'),/Lose Reedwalker/)
  await shot('comparison',true)
  await click('setMode','full')
  await expect(()=>!q('[data-do=equipSet]')&&q('.facts-pack').textContent.includes('(lost)')&&G.stats.maxHealth===100,'full set is preview-only')
  await click('piece','bloom-chest')
  await expect(()=>q('.project b').innerText==='Bloom Shoulders'&&q('.project small').innerText.includes('Silk Heart'),'chest trophy')
  await p.evaluate(()=>{
    window.oldGear=JSON.stringify(G.save.gear)
    window.appearances=0
    const look=G.net.look
    G.net.look=()=>{window.appearances++;look()}
    G.danger=true
  })
  await click('equipSet','bloom')
  await expect(()=>JSON.stringify(G.save.gear)===oldGear&&!appearances,'safe swap required')
  await p.evaluate(()=>{G.danger=false;G.player.lastHurt=-100})
  await click('equipSet','bloom')
  await expect(()=>G.stats.maxHealth===146&&G.stats.maxStamina===120&&G.setCount.bloom===4&&G.save.gear.chest==='reed-chest'&&appearances===1,'partial collection single commit')
  await click('equipSet','undo')
  await expect(()=>JSON.stringify(G.save.gear)===oldGear&&G.stats.maxHealth===100&&appearances===2,'restore only armour')
  await click('piece','eclipse-boots')
  await click('zoomHunter');await art()
  await expect(()=>q('[data-hunter]').dataset.low==='true'&&q('[data-hunter]').dataset.zoom==='true'&&q('.facts-pack').textContent.includes('Reduction'),'boot camera and comparison')
  await shot('greaves')
  await click('turnHunter','right');await art();await click('turnHunter','left')
  await click('slot','weapon');await click('tryOn','ironaxe')
  await expect(()=>q('.facts-pack').innerText.includes('Woodcutting')&&q('.power-track')&&G.save.weapon==='fists','comparison before wielding')
  await click('zoomHunter');await art();await shot('weapons')
  console.log('PASS three belt slots, safe swap, restore, gear preview, 30 pieces, set breaks, rotations, zoom and weapon comparisons')
  await click('slot','')
  await click('close')
  await p.evaluate(()=>{
    G.give('hide',1)
    G.pay({tonic:2})
    step(24)
    check(q('.pickup[data-id=hide][data-progress=met] small')?.textContent.includes('Reedwalker Cap'),'recipe pickup progress')
    check(q('#quick [data-backup]'),'backup marked')
  })
  await p.keyboard.down('Backquote');await p.evaluate(()=>step(12))
  await expect(()=>q('.watch-sheet').innerText.includes('Backup')&&q('.watch-sheet').innerText.includes('Reed Tonic'),'backup explained')
  await shot('backup')
  await p.keyboard.up('Backquote')
  await p.evaluate(()=>{G.give('tonic');step(24);check(!q('#quick [data-backup]'),'preference returns');G.saveNow()})
  await go()
  await expect(()=>G.save.quick==='tonic'&&G.save.snack==='fruit'&&G.save.arrow==='arrow-fire'&&G.save.recipePin==='gear:reed-helmet','saved assignments')
  console.log('PASS pinned material on HUD, belt backup and restock, local save reload')
  await p.emulateMedia({reducedMotion:'reduce'})
  await key('i')
  const bounds=async layout=>{
    await p.evaluate(layout=>{
      step(3)
      for(const el of document.querySelectorAll('.pack-layout,.inspector,.supplies,.outfit,.stash,.set-catalog,.pack-tools,.belt,.pack-heading,.hunter-title,.pack-plan,.project')){
        check(el.scrollWidth<=el.clientWidth+2,[layout,innerWidth,el.className,el.scrollWidth,el.clientWidth].join(' '))
      }
      const nav=q('.turn-label').getBoundingClientRect()
      for(const slot of document.querySelectorAll('.rack button')){
        const r=slot.getBoundingClientRect()
        check(nav.top>=r.bottom||nav.left>=r.right||nav.right<=r.left,'camera controls overlap at '+innerWidth)
      }
      const list=q('.stash,.set-catalog')
      check(list.clientHeight>42,'available list space '+innerWidth+' '+list.clientHeight)
    },layout)
  }
  for(const [width,height] of [[1440,900],[1280,720],[1024,768],[960,540],[820,450],[768,1024],[640,360],[430,932],[360,740]]){
    await p.setViewportSize({width,height})
    await click('item','wood');await bounds('grid')
    await click('layout');await bounds('ledger')
    await click('layout')
    await click('collection','open');await click('collection','bloom')
    await bounds('sets')
    if([1280,820,360].includes(width))await shot('sets-'+width)
    await click('slot','');await click('item','stew')
    if([1280,820,360].includes(width))await shot('pack-'+width)
  }
  await p.setViewportSize({width:1280,height:800})
  const totals=await p.evaluate(async()=>{
    const {items,sets,gear,weapons,vests}=await import('./src/items.js')
    const s=G.save
    s.bag=Object.fromEntries(Object.keys(items).map(id=>[id,50]))
    s.owned=[];s.gear={};s.arms=Object.keys(weapons);s.vests=Object.keys(vests)
    Object.assign(s.perks,{master:1,fitted:1})
    G.refresh();G.ui.close();G.ui.open('bag')
    const select=(act,id)=>q('#menu [data-do="'+act+'"][data-v="'+id+'"]').click()
    const links=new Set()
    for(const id of Object.keys(items)){
      select('item',id)
      check(q('.inspector h2').textContent===items[id].name,'inspect '+id)
      for(const b of document.querySelectorAll('.pack-plan [data-do="recipeLink"]'))links.add(b.dataset.v)
    }
    for(const id of Object.keys(gear))check(links.has('armour:'+id),'ingredient route '+id)
    select('collection','open')
    for(const key of Object.keys(sets)){
      select('collection',key)
      check(q('.bonus-track').innerText.includes('1 pc')&&q('.bonus-track').innerText.includes('3 pc'),'fitted '+key)
      check(!q('[data-do="equipSet"]'),'unowned set '+key)
    }
    for(const id of Object.keys(gear)){
      select('piece',id)
      check(q('.project b').textContent===gear[id].name,'missing piece '+id)
      check(q('.project [data-do=pin]').dataset.v==='gear:'+id,'pin '+id)
    }
    select('slot','weapon')
    for(const [id,w] of Object.entries(weapons)){
      if(w.school==='bow')continue
      select('tryOn',id)
      check(q('.inspector h2').textContent===w.name,'melee '+id)
    }
    select('slot','bow')
    for(const [id,w] of Object.entries(weapons)){
      if(w.school!=='bow')continue
      select('tryOn',id)
      check(q('.inspector h2').textContent===w.name,'bow '+id)
    }
    select('slot','vest')
    for(const id of s.vests)select('tryOn',id)
    check(!s.owned.length&&Object.keys(s.gear).length===0,'preview changed ownership')
    return [Object.keys(items).length,Object.keys(gear).length,Object.keys(weapons).length,s.vests.length]
  })
  console.log('PASS all item, armour, weapon and vest inspections plus Fitted bonuses',totals)
  assert.deepEqual(errors,[])
  console.log('PASS reduced motion, nine viewports, no failed requests or browser errors')
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
