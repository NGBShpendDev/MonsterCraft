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
  const peek=async down=>{
    if(down)await p.keyboard.down('Backquote')
    else await p.keyboard.up('Backquote')
    await p.evaluate(()=>step(2))
  }
  const option=k=>p.locator('[data-set="'+k+'"]')
  await p.evaluate(()=>{
    G.run(12)
    check(q('#prompt').dataset.mode==='repeat'&&q('#prompt kbd').textContent==='E','repeat prompt')
    check(q('.rank-xp').textContent.includes('80 XP'),'fresh XP')
    check(!q('#trail-radar').hidden&&q('#trail-radar').ariaLabel.includes('90 m'),'default radar')
  })
  await shot('field')
  await p.keyboard.down('e')
  await p.evaluate(()=>{
    step(7)
    check(parseInt(q('#prompt').style.getPropertyValue('--held'))>0,'work indicator')
    G.run(1)
  })
  await p.keyboard.up('e')
  await p.evaluate(()=>{
    step(85)
    check(G.count('fibre')>7,'gather')
    G.player.yaw=-Math.PI/2;step()
    check(q('.azimuth').ariaLabel==='W 270°','negative heading wraps')
    G.player.yaw=2*Math.PI;step()
    check(q('.azimuth').ariaLabel==='N 000°','north wraps')
    G.world.clock=.9;G.rain=0;G.ui.tick(.3,G.input)
    check(q('#when').dataset.sky==='night'&&q('#when').textContent.includes('9:36 pm'),'night clock')
    G.rain=1;G.ui.tick(.3,G.input);check(q('#when').dataset.sky==='rain','rain')
    G.world.clock=.34;G.rain=0;G.ui.tick(.3,G.input)
    check(q('#when').dataset.sky==='day','day')
    G.save.hunt='gatorking'
    G.marker={x:0,z:0,name:'Orchard Quay'}
    G.hud.ping(0,0,'Test')
    G.ui.tick(.3,G.input)
    const marked=[...document.querySelectorAll('.landmarks span:not([hidden])')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.x-b.x)
    check(marked.length&&marked.every((e,i)=>!i||marked[i-1].right<=e.x),'stacked landmarks')
    G.save.arms.push('club','woodbow')
    G.wield('woodbow')
    G.save.bag.arrow=2
    G.save.xp=51;G.hud.gear()
    Object.assign(G.stats,{health:30,stamina:63,mana:68,hunger:18})
    G.combat.charge.bow=78;G.combat.ready.bow[2]=G.t+2
    G.buffs.guard=G.t+26;G.ail.burn=G.t+5
    G.give('wood',1);G.give('herb',1);G.give('wood',2)
    G.run(3);G.ui.tick(.31,G.input)
    check(q('#quick [data-stock=urgent]')&&q('#quick [data-stock=low]'),'belt warning')
    check(q('.pickup[data-id=wood]').dataset.n==='3'&&q('.pickup[data-id=wood] small').textContent==='11 in pack','grouped pickups')
    check(q('.sk[data-short=Arrows]')&&q('.sk[data-timer]')&&q('#quick b').textContent==='3','shot cost and belt')
    check(q('.rank-xp').textContent.startsWith('51'),'rank XP after gain')
  })
  await shot('action')
  await peek(true)
  await p.evaluate(()=>{
    const el=q('.watch-sheet')
    check(!el.hidden&&!G.ui.modal&&el.textContent.includes('Timber +3')&&el.textContent.includes('5 arrows')&&el.textContent.includes('+55 HP'),'field summary')
    check(q('.meter.health').style.getPropertyValue('--gain')==='55%','projected heal')
    check(G.count('salve')===3&&G.stats.health<35,'preview consumed item')
  })
  await shot('overview')
  await peek(false)
  await key('r');await key('v')
  await p.evaluate(()=>{
    step(22)
    check(G.stats.health>70&&G.stats.hunger>50&&G.count('salve')===2&&q('.watch-sheet').hidden,'use belt and release')
    G.wield('magic');step()
    check(q('.sk[data-expense*="mana"]'),'spell costs')
    G.wield('club');step()
    check(q('.sk[data-expense*="stamina"]'),'club costs')
    G.input.pad=true;G.ui.tick(.01,G.input)
    check(q('.sk kbd').textContent==='RT','controller keys')
    G.input.pad=false;G.ui.tick(.01,G.input)
    check(q('.sk kbd').textContent==='Click','keyboard reset')
  })
  console.log('PASS clock, weather, compass, interactions, XP, grouped loot, overview, belt, costs and input prompts')
  await key('Escape')
  await p.locator('.jump-links button').last().click()
  await option('watchMode').selectOption('2')
  await option('watchNorth').selectOption('1')
  await option('watchZoom').selectOption('1')
  await option('guidance').uncheck()
  await shot('settings')
  await key('Escape')
  await p.evaluate(()=>{
    step(24)
    check(!G.ui.modal&&q('#trail-radar').ariaLabel.includes('heading up · 55 m'),'rotate and zoom')
    check(getComputedStyle(q('.sk small')).display!=='none','ability labels')
    G.saveNow()
  })
  await go()
  await p.evaluate(()=>{
    step(25)
    check(G.save.settings.watchMode===2&&q('#trail-radar').ariaLabel.includes('heading up · 55 m'),'settings after reload')
    check(q('.watch-sheet').hidden&&!q('.watch-sheet .entry'),'session history isolated')
    G.player.yaw=1.32;G.run(15)
  })
  await shot('labels')
  await key('Escape');await option('watchMode').selectOption('1')
  await option('radar').uncheck();await key('Escape')
  await p.evaluate(()=>{
    Object.assign(G.stats,{health:G.stats.maxHealth,stamina:G.stats.maxStamina,mana:G.stats.maxMana,hunger:70})
    step(260)
    check(q('#hud.scouting'),'fade when safe')
    check(q('#trail-radar').hidden,'hide minimap')
    G.stats.health=25;G.ui.tick(.02,G.input)
    check(!q('#hud.scouting'),'damage restores HUD')
  })
  await key('Escape');await option('radar').check();await option('watchZoom').selectOption('2')
  await option('watchMode').selectOption('0');await key('Escape')
  await p.evaluate(()=>{
    step(22)
    check(q('#trail-radar').ariaLabel.includes('150 m'),'long range')
    G.save.jobs=Array.from({length:4},(_,i)=>({id:'demo'+i,type:'gather',what:'wood',n:8,have:i,town:'city'}))
    G.save.focusJob='demo3'
    G.ui.tick(.31,G.input)
    check(q('#track .focused:not(.watch-fold)'),'focus remains visible')
    G.save.focusJob=null;G.ui.tick(.31,G.input)
    check(q('#track .watch-fold')&&!q('.more-goals').hidden,'collapse extra goals')
  })
  await peek(true)
  await p.evaluate(()=>check(getComputedStyle(q('.watch-fold')).display!=='none','show all goals'))
  await peek(false)
  console.log('PASS minimap, modes, saved preferences, safety reveal and objective folding')
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.evaluate(()=>{G.wield('woodbow');G.run(5)})
  for(const [width,height] of [[1440,900],[1280,720],[1024,640],[960,600],[860,600],[800,600],[700,600],[390,844],[360,780]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{G.run(3);r()}))))
    await p.evaluate(()=>{
      const rect=key=>q(key).getBoundingClientRect()
      const split=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top
      function checkPanels(keys){
        const panels=keys.map(rect)
        panels.forEach((a,i)=>{
          check(a.width>0&&a.height>0&&a.left>=-1&&a.top>=-1&&a.right<=innerWidth+1&&a.bottom<=innerHeight+1,keys[i]+' clipped')
          for(let j=i+1;j<panels.length;j++)check(split(a,panels[j]),keys[i]+' overlaps '+keys[j]+' at '+innerWidth)
        })
      }
      checkPanels(['#skills','#vitals','#quick','#trail-radar','#compass','#when','#bearings','#track'])
    })
    if(width===800||width===390)await shot('field-'+width)
    await peek(true)
    await p.evaluate(()=>{
      const b=q('.watch-sheet').getBoundingClientRect()
      check(b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1,'clipped sheet at '+innerWidth)
      check(!q('.watch-sheet section').getAnimations().length,'reduced motion')
    })
    await peek(false)
    console.log('PASS layout',width,height)
  }
  assert.deepEqual(errors,[])
  console.log('PASS Watch HUD',base)
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
