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
  p.setDefaultTimeout(10000)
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
  const open=(pg,arg)=>p.evaluate(([pg,arg])=>{G.ui.close();G.ui.open(pg,arg);step(2)},[pg,arg])
  const find=p.locator('#menu .folio-find input')
  const waitForArt=()=>p.waitForFunction(()=>{
    step(3)
    const c=q('#menu canvas[data-live]')
    return c&&c.width>0&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>60)
  },null,{timeout:30000})
  await go()
  await key('j')
  await key('/')
  assert.ok(await find.evaluate(el=>el===document.activeElement))
  await find.fill('knotted')
  assert.equal(await p.locator('.bench-list .row:visible').count(),1)
  await p.evaluate(()=>check(q('.formula h2').textContent==='Knotted Club','filtered recipe preview'))
  await find.fill('Swamp Fibre')
  assert.ok(await p.locator('.bench-list .row:visible').count()>1)
  await find.fill('')
  await p.locator('[data-recipe="weapon:ironaxe"] [data-inspect]').click()
  await p.locator('.bench-preview [data-v="weapon:ironaxe"]').click()
  await p.evaluate(()=>check(G.save.recipePin==='weapon:ironaxe'&&q('.formula h2').textContent==='Iron Axe','pin from preview'))
  await click('ctab','bows')
  await click('locateRecipe')
  await p.evaluate(()=>check(q('.formula h2').textContent==='Iron Axe','back to pinned item'))
  await shot('craft')
  await click('pin','weapon:ironaxe')
  await click('page','hunts')
  await waitForArt()
  await click('quarry','sovereign')
  await p.evaluate(()=>check(q('.sealed')&&!q('.hunt-actions'),'sealed final hunt'))
  await click('quarry','gatorking')
  await click('huntPose','attack')
  await waitForArt()
  await click('hunt','gatorking')
  await waitForArt()
  await p.evaluate(()=>check(G.save.hunt==='gatorking'&&q('.specimen canvas').dataset.motion==='attack','tracking and pose'))
  await shot('hunt')
  await p.evaluate(()=>{
    const box=q('.quarry-list'),head=q('.quarry-head')
    check(head.getBoundingClientRect().top>=box.getBoundingClientRect().top-1,'trophy header clipped')
  })
  await click('huntMap','gatorking')
  await p.evaluate(()=>check(G.ui.page==='map'&&G.marker.x===G.huntSpot().x,'hunt pin'))
  await p.locator('[data-zoom=me]').click()
  await p.evaluate(async()=>{
    const {size}=await import('./src/layout.js')
    const r=q('#mapc').getBoundingClientRect(),box=q('.chart-mask').getBoundingClientRect()
    check(q('[data-zoom=reset]').textContent==='300%','expanded map zoom')
    check(Math.abs(r.left+(.5+G.p.x/size)*r.width-box.left-box.width/2)<1,'centre east-west')
    check(Math.abs(r.top+(.5+G.p.z/size)*r.height-box.top-box.height/2)<1,'centre north-south')
  })
  const box=await p.locator('.chart-mask').boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+44,y-25,{steps:7});await p.mouse.up()
  await p.evaluate(()=>check(G.marker.x===G.huntSpot().x,'panning placed a marker'))
  const expected=await p.evaluate(async([x,y])=>{
    const r=q('#mapc').getBoundingClientRect(),{size}=await import('./src/layout.js')
    check(Math.abs((x-r.left)/r.width-.5-G.p.x/size)>.015,'drag did not pan')
    return [((x-r.left)/r.width-.5)*size,((y-r.top)/r.height-.5)*size]
  },[Math.floor(x),Math.floor(y)])
  await p.mouse.click(Math.floor(x),Math.floor(y))
  await p.evaluate(([x,z])=>check(Math.hypot(G.marker.x-x,G.marker.z-z)<.25,'pin coordinates after pan'),expected)
  await p.locator('[data-zoom=reset]').click()
  await click('atlas');await click('pinWard')
  await p.evaluate(()=>check(G.marker.id&&q('.mapwrap.chart'),'city view'))
  await shot('atlas')
  console.log('PASS searchable crafting, recipe inspector, locks, animated hunt viewer, tracking, map zoom, panning, map and city pins')
  await open('board','city')
  await button('job').click()
  await button('job').click()
  await shot('board')
  await click('page','hunts')
  await button('focusJob').click()
  await p.evaluate(()=>{
    check(G.save.focusJob===G.save.jobs[0].id,'job selection')
    G.ui.close();G.buffs.guard=G.t+30;G.ail.poison=G.t+4;step(2)
    check(document.querySelectorAll('#track .work-goal').length===1&&q('#track .focused'),'focused HUD')
    check(q('#buffs .bad.expiring')&&q('#buffs').textContent.includes('Tough'),'status durations')
    G.run(3)
    G.saveNow()
  })
  await shot('objectives')
  await go()
  await p.evaluate(()=>check(G.save.focusJob===G.save.jobs[0].id&&q('#track .focused'),'saved HUD priority'))
  await open('hunts')
  await button('focusJob').click()
  await p.evaluate(()=>{G.ui.close();step(2);check(document.querySelectorAll('.work-goal').length===2,'show all jobs')})
  await open('shop',{kind:'fruit',name:'Dock merchant'})
  await click('tradeCount','5')
  await click('buy','fruit')
  await p.evaluate(()=>check(G.save.coins===0&&G.count('fruit')===7&&q('[data-do=buy][data-v=fruit]').disabled,'five fruit cost 40'))
  await click('selling')
  await find.fill('star fruit')
  await click('sell','fruit')
  await p.evaluate(()=>check(G.save.coins===10&&G.count('fruit')===2,'five fruit sell for 10'))
  await find.fill('')
  await shot('trade')
  await open('store','folio-browser')
  await click('portion','5')
  await click('put','wood')
  await click('portion','1')
  await click('take','wood')
  await find.fill('timber')
  await p.evaluate(()=>{
    check(G.count('wood')===4&&G.world.store['folio-browser'].wood===4,'split stack')
    check(document.querySelectorAll('.cell:not([hidden])').length===2,'paired storage search')
  })
  await find.fill('');await shot('chest')
  await click('portion','0');await click('take','wood')
  await p.evaluate(()=>check(G.count('wood')===8&&!G.world.store['folio-browser'].wood,'complete transfer'))
  console.log('PASS job pin and reload, HUD progress, effects, bulk buy and sell, balances, storage search and split stacks')
  await open('town')
  const number=await button('mblook').getAttribute('data-v')
  await find.fill(number)
  assert.ok(await button('mblook',number).isVisible())
  await click('mblook',number)
  await find.fill('');await waitForArt();await shot('town')
  await p.evaluate(()=>{G.save.guide.stag={k:15};G.save.pets.push({kind:'stag',id:'test',name:'Birch',trait:'swift',tint:0,lvl:6,bond:68,hp:1,sk:{},kills:0,xp:0,day:1})})
  await open('beasts')
  await find.fill('Birch');assert.equal(await p.locator('.mate:visible').count(),1)
  await find.fill('');await waitForArt();await shot('stable')
  await click('btab','guide')
  await p.selectOption('.guide-search select','done')
  assert.equal(await p.locator('.beast:visible').count(),1)
  await click('species','stag');await waitForArt()
  await p.selectOption('.guide-search select','all')
  await shot('guide')
  await click('page','settings')
  await find.fill('dodge')
  assert.ok(await p.locator('.keys [data-entry]:visible').count()>=1)
  await find.fill('')
  await p.locator('[data-set=look]').evaluate(el=>{el.value='1.7';el.dispatchEvent(new Event('input'))})
  assert.equal(await p.locator('.set-list output').textContent(),'1.7×')
  await shot('settings')
  console.log('PASS resident and companion searches, animated portraits, guide filters, key reference and camera value')
  await p.emulateMedia({reducedMotion:'reduce'})
  for(const [width,height] of [[1440,900],[1280,720],[1024,640],[960,600],[800,600],[700,600],[390,844]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>{
      for(const page of ['craft','beasts','town','hunts','board','map','settings','help','shop','store']){
        const arg={board:'city',shop:{kind:'fruit',name:'Merchant'},store:'folio-browser'}[page]
        G.ui.close();G.ui.open(page,arg)
        function layout(name){
          const checkSize=(e,label)=>{
            check(e.clientWidth>0&&e.clientHeight>0,label+' empty at '+innerWidth)
            check(e.scrollWidth<=e.clientWidth+2,label+' horizontal overflow at '+innerWidth+' · '+e.scrollWidth+' > '+e.clientWidth)
          }
          checkSize(q('#menu main'),name)
          for(const el of document.querySelectorAll('#menu main :is(.bench-list,.bench-preview,.quarry-list,.hunt-show,.assignments,.map-window,.chart-mask,.set-list,.grid,.market .list,.roster,.guide>.grow,.card.list,.bulletin>.list)'))checkSize(el,name+' / '+el.className)
          if(name==='map')check(Math.abs(q('#mapc').clientWidth-q('#mapc').clientHeight)<2,'square map')
        }
        layout(page)
        if(page==='beasts'){q('[data-do=btab][data-v=guide]').click();layout('guide')}
      }
    })
    console.log('PASS layout',width,height)
  }
  assert.deepEqual(errors,[])
  console.log('PASS folio browser tests',base)
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
