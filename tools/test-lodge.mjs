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
  await go();await key('l')
  await face('hunts')
  const query=p.locator('.quarry-head input')
  await key('/');await query.fill('ice')
  await p.keyboard.press('Enter')
  await expect(()=>q('.specimen canvas').dataset.live==='gatorking:0','keyboard selection')
  await query.fill('zzz');await click('huntClear')
  await click('huntStar');await click('huntFilter','star')
  assert.equal(await p.locator('.quarry:not([hidden])').count(),1)
  await click('huntFilter','all')
  await p.selectOption('.quarry-head select','coins')
  await expect(()=>q('.quarry').dataset.v==='sovereign','order')
  await click('quarry','sovereign')
  await expect(()=>q('.sealed')&&!q('[data-do=hunt]')&&!q('.hunt-actions'),'locked temple')
  await click('sealPick','toad')
  await click('hunt','toad');await click('huntPose','attack');await click('huntPause')
  await p.locator('.study-zoom input').press('ArrowRight')
  await expect(()=>q('.specimen canvas').dataset.still==='true'&&q('.study-zoom input').valueAsNumber>1,'pause & zoom')
  await click('huntPause')
  await click('quarry','gatorking');await click('huntQueue')
  await click('quarry','spider');await click('huntQueue')
  await expect(()=>G.save.huntNext.join()==='gatorking,spider','ordered hunts')
  await click('quarry','witch');await expect(()=>q('[data-do=huntQueue]').disabled,'route capacity')
  await click('sealPick','gatorking');await click('huntTab','spoils')
  await face('spoils')
  await click('lodgeCraft','cinderblade')
  await expect(()=>G.ui.page==='craft'&&!!q('[data-recipe="weapon:cinderblade"]'),'trophy recipe')
  await click('page','hunts');await click('huntTab','packing');await click('lodgeCraft','salve')
  await expect(()=>G.ui.page==='craft'&&!!q('[data-recipe="recipe:salve"]'),'craft prep')
  await p.evaluate(()=>{G.ui.close();step(22);G.saveNow();check(q('.hunt-watch')?.textContent.includes('Gator King'),'next HUD')})
  await shot('route')
  await go()
  await expect(()=>G.save.huntStars.includes('gatorking')&&G.save.huntNext.length===2,'saved route')
  console.log('PASS search, filters, stars, route, temple, viewer, loot, crafting links and HUD')
  await key('l');await click('keepOpen')
  const loaded=async()=>p.waitForFunction(()=>{step(2);return q('[data-do=keepHire]')?.disabled===false},null,{timeout:60000})
  await loaded();await face('recruit')
  await p.fill('#crew-name','Rowan');await click('keepRole','wood');await click('keepHire')
  await expect(()=>G.world.garrison.crew[0].name==='Rowan','hire')
  await click('keepTown')
  await expect(()=>q('.keep-entry')&&q('#mbnum'),'town')
  await click('keepOpen')
  for(let i=1;i<6;i++){
    await p.locator('.keep-faces button').first().click()
    await loaded();await click('keepHire')
  }
  await click('keepDrill','mixed')
  await face('team')
  await expect(()=>G.world.garrison.crew.map(m=>m.role).join()==='archer,wood,mason,stone,warden,arrow','six assignments')
  await p.evaluate(()=>{G.ui.close();G.saveNow()})
  await go();await key('p');await click('keepOpen')
  await expect(()=>G.world.garrison.crew.length===6&&G.world.garrison.crew[0].name==='Rowan','saved roster')
  console.log('PASS team of six, drills, names, persistence and Town')
  await p.evaluate(()=>{
    G.ui.close()
    const before=G.save.coins
    const m=G.beastsys.spawn('toad',G.p.x+5,G.p.z)
    step(24);check(q('.hunt-watch')?.textContent.includes('HP'),'close range hunt HUD')
    m.dead=true;G.event('death',m,G.net.pid)
    check(G.save.hunt==='gatorking'&&G.save.huntNext.join()==='spider'&&G.save.coins>=before+180,'bounty and next objective')
    G.hunt('gatorking')
    check(!G.save.hunt&&!G.save.huntNext.length,'stop tracking')
    G.world.op({k:'plan',id:'keep',plan:'court',x:25.5,y:1.96,z:264,r:0})
    G.world.op({k:'build',o:{id:'supplybin',k:'chest',x:17,y:1.96,z:264,r:0}})
    window.one=k=>[...G.build.list.values()].find(b=>b.k===k)
    const f=one('standard')
    G.player.reset(f.x+.6,f.z,0);G.graceUntil=500
    step(14);G.ui.open('town')
  })
  if(!await button('keepPost').count())await click('keepOpen')
  await click('keepPost');await click('keepSupply')
  await expect(()=>{const s=G.world.store.supplybin;return s.wood===4&&s.stone===3&&s.arrow===8&&q('[data-do=keepSupply]').disabled},'chest and day limit')
  await p.locator('.keep-team button').first().click()
  await face('castle')
  await p.evaluate(()=>G.ui.close())
  await p.waitForFunction(()=>{step(2);return G.scene.children.filter(a=>a.name.startsWith('Castle crew ')&&a.children.length>1).length===6},null,{timeout:45000})
  await p.evaluate(()=>{step(24);check(q('.crew-watch')?.textContent.includes('3 defending'),'crew HUD');G.run(2)})
  await shot('watch')
  await p.evaluate(()=>{
    const war=G.build.war,f=one('standard'),hits=[]
    const damage=G.combat.damage
    G.combat.damage=(m,n,o)=>{if(o?.dot)hits.push(o.name);return damage(m,n,o)}
    war.offer(f)[1]()
    check(war.active,'start siege')
    for(let i=0;i<250;i++){G.t+=1/30;war.tick(1/30)}
    const foe=G.beasts.find(m=>m.spot==='siege'&&!m.gone)
    check(!!foe,'live raiders')
    const wall=one('stonewall')
    foe.pos.set(wall.x,wall.y,wall.z)
    war.strike(foe,wall.id)
    const status=()=>q('#siege').textContent
    const before=status()
    for(let i=0;i<120;i++){G.t+=1/30;war.tick(1/30)}
    check(hits.includes('Archer')&&hits.includes('Warden'),'defender hits '+hits.join())
    const pct=t=>parseInt(t.match(/(\d+)%/)?.[1])
    check(pct(before)<pct(status()),'wall repair '+before+' -> '+status())
    G.combat.damage=damage
    G.ui.open('town')
  })
  if(!await button('keepPost').count())await click('keepOpen')
  await expect(()=>q('[data-do=keepHire]').disabled&&q('[data-do=keepPost]').disabled,'order lock')
  await p.evaluate(()=>{G.ui.close();const w=G.build.war,f=one('standard');w.offer(f)[1]();w.offer(f)[1]();step(3);G.ui.open('town')})
  if(!await button('keepPost').count())await click('keepOpen')
  await p.locator('.keep-team button').first().click()
  await click('keepDismiss');await click('keepCancel')
  await expect(()=>G.world.garrison.crew.length===6,'cancel release')
  await click('keepDismiss');await click('keepDismiss')
  await expect(()=>{G.ui.close();step(2);G.ui.open("town");return G.world.garrison.crew.length===5&&G.scene.children.filter(a=>a.name.startsWith('Castle crew ')).length===5},'confirmed release')
  console.log('PASS automatic route, bounty, daily delivery, six actors, archer, warden, repairs, battle lock, release')
  await click('page','hunts')
  await p.evaluate(()=>{G.save.trophies=[...document.querySelectorAll('.quarry')].map(b=>b.dataset.v).filter(k=>k!=='sovereign');G.ui.draw()})
  for(const id of ['toad','gatorking','spider','turtle','serpent','heron','witch','colossus','sovereign']){
    await click('quarry',id);await face('boss-'+id)
    await expect(()=>q('.lodge-weak')&&q('.lodge-copy details')&&q('.lodge-bar'),'intel '+id)
    await click('huntTab','spoils')
    await expect(()=>document.querySelectorAll('.lodge-drop').length===6,'drops')
    await click('huntTab','plan')
  }
  await p.emulateMedia({reducedMotion:'reduce'})
  await click('page','hunts')
  await expect(()=>q('.specimen canvas').dataset.still==='true','reduced motion')
  for(const [width,height] of [[1920,1080],[1366,768],[1152,648],[1024,720],[900,600],[835,600],[768,1024],[620,510],[390,844],[320,620]]){
    await p.setViewportSize({width,height})
    for(const team of [false,true]){
      if(team)await click('keepOpen')
      else await click('page','hunts')
      await p.evaluate(({width,height})=>{
        for(const e of document.querySelectorAll('#menu main,.lodge,.lodge>*,.lodge .lodge-filters,.lodge .hunt-actions,.lodge .keep-roles')){
          check(e.clientWidth>0&&e.clientHeight>0&&e.scrollWidth<=e.clientWidth+2,[width,height,e.className,e.clientWidth,e.scrollWidth].join(' '))
        }
      },{width,height})
      if(width===390||width===1024)await face((team?'crew':'hunts')+'-'+width)
    }
  }
  console.log('PASS all nine models, intel and drops, reduced motion, 10 viewport sizes for both menus')
  assert.deepEqual(errors,[])
  assert.deepEqual(errors,[])
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
