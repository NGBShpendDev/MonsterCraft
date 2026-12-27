// Run with the same Playwright setup as test-adventure.mjs. Chromium creates
// a disposable profile, so we can also test the real local save and reload.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  p.setDefaultTimeout(8000)
  const boot=async()=>{
    await p.goto('http://127.0.0.1:'+server.address().port+'/?solo&hold')
    await p.waitForFunction(()=>window.ready,null,{timeout:90000})
    assert.equal(await p.evaluate(()=>window.ready),true)
    await p.evaluate(()=>{
      G.input.grab=()=>{}
      window.step=(n=1)=>{while(n--)G.tick(1/60)}
      window.q=s=>document.querySelector(s)
      window.check=(test,label)=>{if(!test)throw Error(label)}
      G.run(6)
    })
  }
  const press=async key=>{await p.keyboard.press(key);await p.evaluate(()=>step())}
  const click=(k,v)=>p.locator('#menu [data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]')).first().click()
  const shot=async name=>{
    if(!process.env.SHOTS)return
    await p.evaluate(()=>Promise.all([...document.getAnimations()].filter(a=>a.effect.target.matches('.frame,#load')).map(a=>a.finished.catch(()=>{}))))
    await p.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:94})
  }
  await boot()
  await press('i')
  await p.waitForFunction(()=>{
    step(3)
    const c=q('[data-hunter]')
    return c&&c.width!==300&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>20)
  })
  await shot('inventory')
  await p.evaluate(()=>{
    const use=q('[data-do="eat"]')
    check(use.disabled&&use.textContent.includes('full health'),'heal unavailable at full health')
    G.stats.health=48;step(15)
    check(!use.disabled&&q('.hunter-stats b').textContent.startsWith('48 /'),'damage while browsing')
    G.stats.health=G.stats.maxHealth;step(15)
  })
  await press('/')
  await p.keyboard.type('"<&')
  assert.equal(await p.locator('#pack-search').inputValue(),'"<&')
  assert.equal(await p.locator('.stack').count(),0)
  await click('clearPack')
  await press('/')
  await p.keyboard.type('Fibre')
  assert.equal(await p.locator('#pack-search').inputValue(),'Fibre')
  assert.equal(await p.locator('.stack.on').getAttribute('data-v'),'fibre')
  await press('Enter')
  await click('favourite','fibre')
  await click('kind','fav')
  assert.equal(await p.locator('.stack').count(),1)
  await click('kind','all')
  await p.selectOption('#pack-sort','count')
  assert.equal(await p.locator('.stack').first().getAttribute('data-v'),'wood')
  await click('item','wood');await press('ArrowRight')
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.v),'fibre')
  await click('recipeLink','bows:arrow')
  await p.waitForSelector('.from-pack [data-v="arrow"]')
  await click('craft','arrow');await click('forge','woodbow')
  await click('page','bag')
  await click('item','fruit');await click('quick','fruit')
  await p.evaluate(()=>{
    check(G.count('arrow')===8&&G.save.bow==='woodbow','craft route')
    Object.assign(G.save.bag,{tonic:2,'arrow-bone':3})
    Object.assign(G.stats,{health:40,stamina:5,hunger:18})
    G.ui.draw()
  })
  await click('item','tonic');await click('quick','tonic')
  await click('item','salve');await click('eat','salve')
  await click('item','arrow-bone');await click('nock','arrow-bone')
  await press('Escape')
  await p.evaluate(()=>{
    step(2)
    check(G.stats.health>=95&&G.count('salve')===2,'pack healing')
    check(G.save.arrow==='arrow-bone'&&G.save.snack==='fruit'&&G.save.quick==='tonic','bindings')
    check([...document.querySelectorAll('#quick b')].map(e=>e.textContent).join(',')==='2,2,3','HUD matches bindings')
  })
  await press('v');await press('r')
  await p.evaluate(()=>{
    check(G.count('fruit')===1&&G.count('tonic')===1&&G.stats.stamina>94,'belt consumption')
    G.stats.stamina=1;G.stats.hunger=20
  })
  await press('v');await press('r')
  await p.evaluate(()=>{
    delete G.save.bag['arrow-bone'];step(18)
    check([...document.querySelectorAll('#quick b')].map(e=>e.textContent).join(',')==='2,2,8','depleted stacks fall back')
    G.save.bag.tonic=4;step(18)
    check(q('#quick b').textContent==='4','preferred stack returns')
  })
  console.log('Passed search, item keys, favourites, sorting, recipe links, food, potions, arrows and HUD fallback')
  await p.evaluate(()=>{
    Object.assign(G.save,{owned:['reed-chest','reed-boots','eclipse-boots'],gear:{chest:'reed-chest',boots:'reed-boots'},arms:['fists','woodbow','club'],showArmour:true})
    G.refresh();G.stats.stamina=120
  })
  await press('i');await click('slot','boots');await click('tryOn','eclipse-boots')
  await p.evaluate(()=>{
    check(G.save.gear.boots==='reed-boots'&&G.stats.stamina===120,'non-mutating preview')
    check(q('.facts-pack').textContent.includes('-20')&&q('.facts-pack').textContent.includes('lost'),'set loss')
    step(6)
  })
  await shot('comparison')
  await click('wear','eclipse-boots')
  await p.evaluate(()=>check(G.stats.maxStamina===100&&G.stats.stamina===100&&G.save.gear.boots==='eclipse-boots','set bonus removed'))
  await click('wear','eclipse-boots')
  await p.evaluate(()=>check(!G.save.gear.boots&&!q('.turn-label').textContent.includes('Preview'),'take off'))
  await click('slot','weapon');await click('tryOn','club');await click('wield','club')
  await p.locator('[data-armour]').click()
  await p.evaluate(()=>check(G.save.weapon==='club'&&G.save.hand==='melee'&&!G.save.showArmour,'wield and hide'))
  await click('page','settings')
  for(const k of ['contrast','compact','guidance','meterValues'])await p.locator('[data-set="'+k+'"]').click()
  await click('close')
  await p.evaluate(()=>{
    G.wield('magic');G.stats.mana=0;step(2)
    check(q('.sk[data-short="Mana"]'),'insufficient mana')
    G.wield('club');G.stats.stamina=0;step()
    check(q('.sk[data-short="Stamina"]'),'insufficient stamina')
    G.wield('woodbow');delete G.save.bag.arrow;step()
    check(q('.sk[data-short="Arrows"]'),'insufficient arrows')
    G.combat.charge.bow=100;step()
    check(q('.ult.ready')?.style.getPropertyValue('--charge')==='100%','finisher ready')
    G.saveNow()
  })
  await boot()
  await p.evaluate(()=>{
    check(q('#ui.crisp.compact.hide-values.hide-tips'),'settings after reload')
    check(G.save.favourites.includes('fibre')&&G.save.snack==='fruit'&&G.save.quick==='tonic','pack preferences saved')
    check(G.save.bow==='woodbow'&&G.save.gear.chest==='reed-chest'&&!G.save.gear.boots,'gear saved')
    G.save.settings={};G.ui.ready();G.ui.open('bag')
  })
  console.log('Passed equipment previews, set changes, armour, resource warnings, finisher and save reload')
  for(const [width,height] of [[1440,900],[1280,720],[1024,640],[960,600],[800,600],[700,600],[390,844]]){
    await p.setViewportSize({width,height})
    await p.evaluate(async()=>{
      const {items}=await import('./src/items.js')
      for(const [i,id] of Object.keys(items).entries())G.save.bag[id]=i+1
      for(const page of ['craft','skills','beasts','hunts','map','journal','town','settings','help','bag']){
        G.ui.open(page)
        const m=q('#menu main')
        if(innerWidth>=800)check(m.scrollWidth<=m.clientWidth+1,page+' horizontal overflow at '+innerWidth+' · '+m.scrollWidth+' > '+m.clientWidth)
        if(page==='bag'){
          for(const s of ['.pack-layout','.inspector','.stash','.outfit','.supplies','.pack-tools']){
            const section=q(s)
            check(section.scrollWidth<=section.clientWidth+1,s+' overflow at '+innerWidth)
          }
        }
      }
      G.ui.close();step(3)
      const hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
      const [v,s,qk]=['#vitals','#skills','#quick'].map(k=>q(k).getBoundingClientRect())
      check(!hit(v,s)&&!hit(v,qk)&&!hit(s,qk),'overlapping lower HUD at '+innerWidth)
      G.ui.open('bag');step(3)
    })
    if(width===960)await shot('compact-pack')
  }
  await p.setViewportSize({width:1280,height:720})
  await p.evaluate(()=>{
    G.ui.close()
    G.build.toggle(true);step(2)
    check(q('#skills').hidden&&q('#quick').hidden&&!q('#buildbar').hidden,'builder HUD')
    G.ui.open('construction','Plans')
    check(q('.bc-card'),'construction page')
    G.ui.close();G.build.toggle(false);step(2)
    check(!q('#skills').hidden&&!q('#quick').hidden,'combat HUD restored')
    G.hud.tame({m:{s:{name:'Test'}},trust:.4,hold:true,on:true,next:1,span:2})
    check(!q('#tame').hidden&&getComputedStyle(q('#skills'),'::before').display==='none','taming overlay')
    G.hud.tame(null)
    G.ui.open('shop',{kind:'fruit',name:'Test vendor'})
  })
  const stock=await p.evaluate(()=>G.count('fruit'))
  await click('buy','fruit')
  assert.equal(await p.evaluate(()=>G.count('fruit')),stock+1)
  await click('selling');await click('sell','fruit')
  assert.equal(await p.evaluate(()=>G.count('fruit')),stock)
  await p.evaluate(()=>{
    G.ui.close();G.ui.open('store','test')
  })
  await click('put','wood');await click('take','wood')
  await p.evaluate(()=>check(G.count('wood')===1,'storage round trip'))
  console.log('Passed menu tabs and HUD geometry at seven sizes, construction, taming, trading and storage')
  await p.evaluate(()=>{
    G.stats.health=G.stats.maxHealth
    const n=G.count('salve')
    check(n>0&&!G.eat('salve')&&G.count('salve')===n,'unnecessary potion preserved')
    G.ail.poison=G.t+2
    check(G.eat('elixir')&&G.ail.poison===0,'cure at full health')
    G.player.dead=true;G.hud.dead('Test')
    check(!G.ui.modal&&q('#menu').hidden&&!q('#dead').hidden,'death interrupts menus')
    G.player.dead=false;G.hud.alive()
  })
  console.log('Passed potion protection, cure and menu interruption on death')
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
