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
  await go()
  await expect(()=>q('#ui.moonrise')!=null,'default night palette')
  await key('o')
  await face('first')
  await p.evaluate(()=>{
    // Same event turn as opening, before the browser's async toggle event.
    q('.bell-drill summary').click()
    q('.bell-key').dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))
  })
  await p.waitForSelector('.bell-key[data-phase=hold]',{timeout:3000})
  await p.evaluate(()=>q('.bell-key').dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true})))
  await p.waitForSelector('.bell-key[data-phase=ready]',{timeout:4000})
  const bell=p.locator('.bell-key')
  await bell.focus()
  await p.keyboard.down('Space')
  await p.waitForSelector('.bell-key[data-phase=bell]',{timeout:6500})
  await p.keyboard.up('Space')
  await p.waitForSelector('.bell-key[data-phase=perfect]',{timeout:2500})
  await expect(()=>q('.bell-key span').textContent==='1 / 3','keyboard release')
  await shot('drill')
  await p.waitForSelector('.bell-key[data-phase=ready]')
  await bell.click()
  await p.waitForSelector('.bell-key[data-phase=miss]',{timeout:2500})
  await click('btab','ride')
  await shot('saddle')
  await click('rideStag')
  await expect(()=>G.save.tameTrail==='stag'&&!!q('[data-do=tameTrail]'),'first ride trail')
  await face('guide')
  await p.evaluate(()=>{
    G.ui.close();G.graceUntil=1e6;G.world.clock=.365
    G.player.reset(26,262,0);G.velocity.setScalar(0);step(4)
    window.stag=G.beastsys.spawn('stag',26,258.8,{yaw:Math.PI,tint:2})
    stag.frozen=G.t+10
    G.save.bag['bait-sweet']=3
    step(128)
    check(G.pets.handling.steady(stag),'steady approach '+JSON.stringify(G.pets.handling.focus))
    G.draw(.08)
  })
  await shot('approach')
  await p.evaluate(()=>{
    G.input.pressed.add('tame');step(43)
    check(G.tame.steady&&G.tame.trust>=.14-1e-5&&G.count('bait-sweet')===2,'earned trust')
    G.input.held.add('use');step(103);G.draw(.1)
    check(G.tame.mood===1,'release on the bell')
  })
  await shot('taming')
  await p.evaluate(()=>{
    for(let i=0;i<1500&&G.tame.m;i++){
      if(!G.tame.mood)G.input.held.add('use')
      else if(G.input.held.delete('use'))G.input.released.add('use')
      step()
    }
    G.input.held.clear();step(10)
    const a=G.save.pets[0]
    check(a&&a.tint===2&&!G.save.tameTrail,'adoption')
    G.save.bag.saddle=1;G.pets.bond(a,25);a.name='Lark'
    G.save.pets.push({...a,kind:'moth',id:'tide-moth',tint:0,name:'Vesper'})
    G.ui.open('beasts');q('[data-do=btab][data-v=mine]').click()
  })
  await face('stable')
  await click('btab','ride')
  await face('riding')
  const select=p.locator('.riding-book .den-book select')
  await select.selectOption('air')
  assert.equal(await p.locator('.mount-row:visible').count(),1)
  await click('ridePick','tide-moth')
  await click('ridePace','reserve')
  await expect(()=>q('.ride-moves').textContent.includes('You +22 HP')&&q('.ride-moves').textContent.includes('Allies +18%'),'healing move shows rider and companion recovery')
  await face('flight-book')
  await select.selectOption('all')
  await click('ridePick',await p.evaluate(()=>G.save.pets[0].id))
  await click('ridePace','trail')
  await expect(()=>G.save.pets[0].pace==='trail'&&G.save.pets[1].pace==='reserve','individual pace')
  for(const [width,height] of [[1280,720],[1024,640],[900,700],[390,844],[320,680]]){
    await p.setViewportSize({width,height})
    const sizes=await p.evaluate(()=>{
      step(4)
      return [...document.querySelectorAll('#menu main,.beast-book,.den-grid,.den-top,.ride-notes,.ride-speeds,.den-book')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
    })
    await shot('riding-'+width)
    assert.deepEqual(sizes,[],'horizontal overflow at '+width+' '+JSON.stringify(sizes))
  }
  await p.setViewportSize({width:1440,height:900})
  await click('rideTrial','150')
  await p.evaluate(()=>{
    check(G.player.mount?.q.name==='Lark'&&!G.ui.modal,'trial mount')
    step(28)
    check(G.pets.handling.race?.time===0,'wait for movement')
    G.save.hunt='gatorking';G.input.held.add('forward');step(66);G.draw(.2)
    check(G.pets.handling.race?.length>0&&G.player.speed<G.player.mount.f.ride*.77,'trail speed')
    check(q('#flight').innerText.includes('150'),'live trial distance')
    const frame=q('#flight').getBoundingClientRect(),goals=q('#track').getBoundingClientRect()
    check(frame.width>200&&frame.bottom<=goals.y&&q('#track').innerText.length,'trial leaves room for objective')
  })
  await shot('mounted')
  await p.evaluate(()=>{
    G.input.held.clear()
    const e=G.player.mount,h=G.pets.handling
    G.player.speed=12
    for(let i=0;i<800&&h.race;i++){G.p.z-=.2;h.tick(1/60)}
    check(!h.race&&e.q.rides?.[150]>10,'personal best recorded')
    G.p.z=e.pos.z;G.ui.open('beasts')
  })
  await click('btab','ride')
  await shot('record')
  await click('rideTrial','500')
  await p.evaluate(()=>{
    check(G.pets.handling.race?.metres===500,'long trial')
    G.pets.dismount();step(45)
    check(!G.pets.handling.race,'abort on dismount')
    G.ui.open('beasts')
  })
  await click('btab','ride');await click('ridePick','tide-moth')
  await click('petcall')
  await p.evaluate(()=>{G.ui.close();step(120);G.ui.open('beasts')})
  await click('btab','ride');await click('ridePick','tide-moth')
  await click('petRide')
  await p.evaluate(()=>{
    check(G.player.mount?.q.name==='Vesper','moth')
    G.input.held.add('jump');G.input.pressed.add('jump');step(90);G.draw(.1)
    check(G.player.mount.lift>1,'climb')
  })
  await shot('flight')
  await p.evaluate(()=>{G.input.held.clear();G.ui.open('settings')})
  if(dir)for(const page of ['bag','skills','craft','hunts','map','town','settings']){
    await p.evaluate(page=>G.ui.open(page),page)
    if(page==='hunts')await face(page)
    else if(page!=='town')await shot(page)
  }
  await p.locator('[data-set=moonrise]').uncheck()
  await expect(()=>!q('#ui.moonrise'),'original palette')
  await p.evaluate(()=>G.saveNow())
  await go()
  await expect(()=>!q('#ui.moonrise')&&G.save.pets[0].rides[150]>10&&G.save.pets[1].pace==='reserve','saved look, records and pace')
  await p.evaluate(()=>G.ui.open('settings'))
  await p.locator('[data-set=moonrise]').check()
  await expect(()=>!!q('#ui.moonrise'),'switch back')
  console.log('PASS Moonrise, rehearsal, field approach, taming, stable, mount filters, pace, trials, flight, layout and saved settings')
  assert.deepEqual(errors,[])
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
