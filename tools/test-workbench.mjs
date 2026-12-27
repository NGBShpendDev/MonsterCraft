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
    await p.waitForTimeout(650)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  }
  const pick=async key=>p.locator('[data-recipe="'+key+'"] [data-inspect]').click()
  const art=()=>p.waitForFunction(()=>{
    step(3)
    const c=q('canvas[data-fit]')
    return c&&c.width!==300&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>50)
  },null,{timeout:60000})
  await go();await key('j')
  await art();await shot('weapons')
  const find=p.locator('.bench-search input')
  const order=p.locator('.bench-preview')
  const expect=async(fn,name)=>assert.ok(await p.evaluate(fn),name)
  const heading=async name=>assert.equal(await order.locator('h2').textContent(),name)
  await click('ctab','all')
  await expect(()=>document.querySelectorAll('.bench-list .row').length===74,'74 starting recipes')
  await key('/')
  await find.fill('iron axe');await key('Enter')
  await heading('Iron Axe')
  await expect(()=>G.save.weapon==='fists'&&!G.save.arms.includes('ironaxe'),'preview without ownership')
  await click('starRecipe','ironaxe')
  await click('ctab','stars');await heading('Iron Axe')
  await click('tryRecipe','ironaxe')
  await expect(()=>q('.specimen')&&!q('[data-fit]'),'item art mode')
  await click('benchRoute','bench')
  await expect(()=>G.marker?.name==='Nearest workbench','station route')
  await click('benchRoute','bench')
  await expect(()=>!G.marker,'clear route')
  await click('ctab','arms')
  await p.selectOption('#bench-order','close')
  await expect(()=>!q('.bench-list .row [data-do=forge]').disabled,'craftable sorted first')
  await key('/')
  await find.fill('wooden');await key('Enter');await key('ArrowDown')
  await heading('Wooden Spear')
  await p.selectOption('#bench-order','type')
  await click('ctab','armour')
  await pick('gear:rime-chest')
  await click('tryRecipe','rime-chest')
  await art();await shot('armour')
  await expect(()=>q('.bench-comparison').innerText.includes('Reduction')&&q('.bonus-track')&&Object.keys(G.save.gear).length===0,'gear comparison')
  const ingredient=p.locator('.ingredient[data-material=shell]')
  // Scrolling intentionally dismisses open tooltips. Finish the scroll and
  // entrance animation before the pointer enters, including without SHOTS.
  await p.mouse.move(3,3)
  await ingredient.scrollIntoViewIfNeeded()
  await p.evaluate(()=>Promise.all(q('.formula').getAnimations().map(a=>a.finished)))
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await ingredient.hover()
  await p.waitForSelector('#field-tip:not([hidden])')
  assert.match(await p.locator('#field-tip').innerText(),/For this recipe/)
  await shot('material',true)
  console.log('PASS global catalogue, favourites, keyboard selection, sort, station route, gear preview and ingredient hover')
  await click('ctab','basics');await pick('recipe:bait-royal')
  await click('quantity','more')
  await click('component','stew')
  await heading('Hunter Stew')
  await click('backRecipe');await heading('Royal Bait')
  await expect(()=>q('.order-size output').textContent==='2','component return preserves quantity')
  await shot('ingredients')
  await click('ctab','bows');await pick('recipe:arrow')
  await click('quantity','max')
  await expect(()=>q('.order-size output').textContent==='5'&&q('.ingredient b').innerText.includes('8 / 5'),'maximum five batches')
  await click('quantity','less')
  await order.locator('[data-do=pin]').click()
  await expect(()=>G.save.recipeBatches===4&&G.save.recipePin==='recipe:arrow','pin four batches')
  await shot('order')
  await click('close')
  await p.evaluate(()=>{
    G.pay({wood:6});G.give('wood',1);step(24)
    check(q('.bench-goal')?.innerText.includes('32')&&q('.bench-goal').innerText.includes('1 Timber'),'order HUD')
    check(q('[data-id=wood][data-progress=short] small')?.innerText.includes('3/4'),'scaled pickup')
    G.saveNow()
  })
  await shot('goal')
  await go();await key('j');await click('locateRecipe')
  await expect(()=>G.save.recipeStars.includes('weapon:ironaxe')&&q('.order-size output').textContent==='4'&&q('[data-do=makeOrder]').disabled,'saved plan')
  await p.evaluate(()=>{G.give('wood',4);G.ui.draw()})
  await click('craft','arrow')
  await expect(()=>G.count('arrow')===8&&G.save.recipeBatches===3&&q('.order-size output').textContent==='3','partial order')
  await click('makeOrder','arrow')
  await expect(()=>G.count('arrow')===32&&!G.save.recipePin&&G.count('wood')===3&&G.count('fibre')===3&&q('.bench-receipt'),'exact remaining cost and order cleared')
  await click('ctab','recent');await heading('Wooden Arrow')
  console.log('PASS sub-recipes, batch limits, pinned quantities, pickup and HUD progress, reload and partial completion')
  await p.evaluate(()=>{
    Object.assign(G.save.bag,{wood:20,herb:15,hide:10,ore:10,fibre:25,meat:3})
    Object.assign(G.save.perks,{baiter:1,master:1,cook:1})
    G.save.coins=120;G.refresh();G.ui.draw()
  })
  await click('ctab','basics');await pick('recipe:bait-meat')
  await click('quantity','more')
  await expect(()=>q('[data-do=makeOrder]').textContent==='Make 10','bait perk yield')
  await click('makeOrder','bait-meat')
  await expect(()=>G.count('bait-meat')===10&&G.count('meat')===1,'bait actual yield')
  await click('ctab','food');await pick('recipe:steak')
  await expect(()=>q('.order-size').textContent.includes('30%'),'cooking bonus is not guaranteed')
  await click('ctab','armour');await pick('gear:reed-chest')
  await expect(()=>q('.bill-title').innerText.includes('Master discount')&&q('.ingredient[data-material=fibre] b').textContent.includes('/ 5'),'discounted armour')
  await p.evaluate(()=>{
    const near=G.stationNear
    G.stationNear=k=>k==='bench'||near(k)
    G.ui.draw()
  })
  await click('makeOrder','reed-chest')
  await expect(()=>G.save.gear.chest==='reed-chest'&&G.save.coins===110&&G.count('fibre')===20,'discounted craft and equip')
  await click('ctab','bows')
  await pick('recipe:arrow');await click('quantity','more')
  await p.evaluate(()=>{
    const held=G.count('arrow'),fibre=G.count('fibre')
    G.save.bag.wood=1
    q('[data-do=makeOrder]').click()
    check(G.count('arrow')===held&&G.count('wood')===1&&G.count('fibre')===fibre,'stale order charged')
    G.save.bag.wood=20;G.ui.draw()
  })
  await click('ctab','all')
  await p.evaluate(()=>{
    const rows=[...document.querySelectorAll('[data-recipe]')]
    for(const row of rows){
      row.querySelector('[data-inspect]').click()
      check(q('.formula h2').textContent===row.querySelector('[data-inspect]').textContent,row.dataset.recipe)
    }
    check(rows.length===74,'catalogue incomplete')
  })
  console.log('PASS all 74 recipes, perk yields, discounts, equip, stale order rejected without payment')
  await click('ctab','basics');await pick('tool:1')
  await click('makeOrder','1')
  await click('ctab','recent');await heading('Flint Tools')
  await expect(()=>G.save.tool===1&&!q('.bench-preview [data-do=makeOrder]'),'tool stays in history without rebuy')
  await p.emulateMedia({reducedMotion:'reduce'})
  await click('ctab','bows');await pick('recipe:arrow')
  for(const [width,height] of [[1440,900],[1280,720],[1100,680],[1024,640],[960,540],[800,600],[700,600],[640,360],[390,844],[360,740]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>{
      for(const el of document.querySelectorAll('#menu main,.bench-grid,.bench-library,.bench-list,.bench-preview,.order-size,.bench-heading,.worktop,.bench-list .row,.bench-search')){
        check(el.clientWidth>0&&el.clientHeight>0&&el.scrollWidth<=el.clientWidth+2,[innerWidth,el.className,el.clientWidth,el.clientHeight,el.scrollWidth].join(' '))
      }
      check(q('.bench-list').clientHeight>=66,'list room '+innerWidth)
    })
    if([1280,640,390].includes(width))await shot('compact-'+width)
  }
  assert.deepEqual(errors,[])
  console.log('PASS 10 layouts, reduced motion, no failed game requests or browser errors')
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
