// Local or hosted client. Playwright only modifies this fresh, solo browser profile.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
  if(!process.env.GAME_URL){server.listen(0,'127.0.0.1');await once(server,'listening')}
  const base=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/'
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text().slice(-300))})
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push([r.status(),r.url()])})
  await page.goto(base+'?solo&clean&hold',{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForFunction(()=>window.ready,null,{timeout:120000})
  assert.equal(await page.evaluate(()=>window.ready),true)
  await page.evaluate(()=>{
    G.input.grab=()=>{};G.graceUntil=1e7
    window.q=s=>document.querySelector(s)
    window.check=(ok,msg)=>{if(!ok)throw Error(msg)}
    window.run=n=>G.run(n)
    window.s=G.save
    s.settings.calm=false;G.ui.ready()
    window.stage=q('.rank-event');window.rail=q('.xp-meter')
    window.notes=q('.xp-notes')
    window.active=()=>G.overlay.getObjectByName('Rank bloom')?.visible
    run(5)
    s.rested=10;G.xp(20,'maker');G.xp(5,'maker');run(8)
    check(s.xp===35&&!s.rested&&notes.textContent.includes('+35 XP')&&notes.textContent.includes('10 rested'),'rested gain total')
    check(stage.hidden&&active(),'ordinary pickup')
    run(65)
    check(rail.getAttribute('aria-valuetext')==='35 of 80 XP'&&rail.firstChild.style.transform==='scaleX(0.4375)','settled meter')
    check(!active(),'motes retired')
    G.xp(35,'hunter');run(3)
    check(q('.xp-close').textContent==='10 to rank 2','near-rank forecast')
    G.xp(10,'hunter');run(2)
    check(s.level===2&&!s.xp&&s.perkPts===1&&stage.innerText.includes('+1 skill point'),'rank two')
    check(active()&&!stage.hidden,'rank bloom')
    G.xp(G.need(2)+G.need(3)+G.need(4)+7,'hunter');run(10)
    check(s.level===5&&s.xp===7&&s.perkPts===5,'multi-rank carry')
    check(stage.innerText.includes('Tracker')&&stage.innerText.includes('+5 skill points')&&stage.innerText.includes('+80 coins')&&stage.innerText.includes('+3 Sweet Bait'),'merged milestone awards')
    check(G.overlay.children.filter(o=>o.name==='Rank bloom').length===1,'reused effect')
    const a=G.hud.journey()
    check(a.xp===538&&a.rested===10&&a.ranks===4&&a.points===5,'session accounting')
    check(stage.dataset.tier==='1'&&G.overlay.getObjectByName('Lantern lotus').visible,'title lotus')
    G.ui.open('bag');run(4)
    check(G.ui.modal&&q('#hud').classList.contains('dim')&&!active(),'pause during a reveal')
    G.ui.close();run(5)
    check(active()&&!stage.hidden,'resume reveal')
    check(notes.textContent.includes('Hunter mastery')&&notes.textContent.includes('A new tier is open'),'crossed mastery tier')
    window.box=el=>el.getBoundingClientRect()
    window.bossTest=()=>{
      const boss=q('#boss');boss.classList.add('on')
      boss.querySelector('b').textContent='The Hollow King'
      boss.querySelector('small').textContent='Swamp Beast'
      boss.querySelector('.parts').innerHTML='<span>Antlers</span><span>Leg</span>'
      stage.classList.add('compact-rank')
      check(box(stage).bottom<=box(boss).top||box(stage).top>=box(boss).bottom,'boss bar clear')
      boss.classList.remove('on')
    }
  })
  await page.setViewportSize({width:360,height:720})
  await page.evaluate(()=>{
    run(2)
    const prompt=q('#prompt')
    prompt.innerHTML='<kbd>E</kbd> Pull fibre'
    check(box(stage).top>=box(q('#when')).bottom,'portrait reveal clears the clock')
    check(box(q('.xp-note')).right<box(prompt).left,'portrait notices clear the action prompt')
    bossTest()
  })
  await page.setViewportSize({width:844,height:390})
  await page.evaluate(()=>{
    run(2)
    check(box(stage).top>=box(q('#when')).bottom,'compact reveal clears the clock')
    check(box(stage).bottom<innerHeight/2,'aim clear')
    bossTest()
    run(300)
    check(stage.hidden&&!active()&&q('.xp-gain').hidden,'cleanup')
    check(Math.abs(parseFloat(rail.firstChild.style.transform.slice(7))-s.xp/G.need(5))<.0001,'carry meter')
  })
  await page.setViewportSize({width:1280,height:720})
  await page.evaluate(async()=>{
    G.ui.open('skills');q('[data-do=grow][data-v=road]').click()
    const record=()=>JSON.stringify([s.level,s.xp,s.perkPts,s.mile,s.coins,s.bag,G.hud.journey()])
    const before=record()
    check(q('.rj-summary').textContent.includes('+538 XP'),'session display')
    check(q('.rj-distance').textContent===(G.need(5)+G.need(6)+G.need(7)-7)+' XP to go','exact next title cost')
    check(document.querySelectorAll('.rj-mile').length===12,'all hunter titles')
    for(const [rank,tier] of [[3,0],[5,1],[10,2],[20,3],[40,4]]){
      q('[data-do=rankView][data-v="'+rank+'"]').click()
      check(+q('.rj .rank-event').dataset.tier===tier&&+q('.rj .rank-wings strong').textContent===rank,'tier '+tier)
      check(before===record(),'preview leaves rewards and progression untouched')
    }
    q('.rj-back').click()
    check(q('.rj h2').textContent==='Tracker','return to current title')
    G.ui.close()
    G.combat.xp('blade',45);run(2)
    check(notes.textContent.includes('Blade 2')&&notes.textContent.includes('+1 talent point'),'weapon talent')
    const {styleXP}=await import(new URL('ape/experience.js',location.href))
    s.schools.blade.xp=styleXP[21]-1;G.combat.xp('blade',2);run(2)
    check(notes.textContent.includes('Blade 22')&&!notes.textContent.includes('talent point'),'talent cap')
    const pet={id:'test',name:'Fern <b>',lvl:2,xp:69}
    G.pets.gain(pet,130);run(2)
    check(pet.lvl===4&&notes.textContent.includes('Fern <b>')&&notes.textContent.includes('New skill available'),'companion crosses skill level')
    G.hud.guide('Moth',1);run(2)
    check(notes.querySelectorAll('.xp-note').length===2&&notes.textContent.includes('Field guide updated'),'bounded notices')
    run(220)
    s.settings.calm=true;G.ui.ready();G.xp(G.need(5),'hunter');run(2)
    check(!active()&&!stage.hidden&&!stage.getAnimations({subtree:true}).length,'calm presentation')
    run(260)
    s.settings.calm=false;G.ui.ready()
    s.xp=G.need(s.level);G.growth.catchUp();G.hud.gear();run(5)
    check(stage.hidden&&!active(),'loading never replays a promotion')
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>{
    G.xp(100000,'survivor');run(3)
    check(!active()&&!stage.hidden&&!stage.getAnimations({subtree:true}).length,'system motion preference')
    check(s.level===40&&s.xp===0&&rail.getAttribute('aria-valuetext')==='Max rank'&&rail.firstChild.style.transform==='scaleX(1)','level cap')
    check(stage.querySelectorAll('.rank-gifts span').length<=4,'long reward list')
    G.ui.open('skills');q('[data-do=grow][data-v=road]').click()
    check(q('.rj-xp').textContent.includes('Highest rank')&&q('.rj .rank-event').dataset.tier==='4','cap journal')
  })
  for(const [width,height] of [[920,590],[390,844],[320,640]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{
      run(2)
      check(q('.growth .rail').clientHeight>=44,'accessible skill rail')
      for(const el of document.querySelectorAll('.growth,.rj,.rj-summary,.rj-milestones')){
        check(el.scrollWidth<=el.clientWidth+2,'journal overflow '+innerWidth+' '+el.className)
      }
    })
  }
  assert.deepEqual(errors,[])
  console.log('Passed XP, rested bonus, meter rollover, ranks, stacked awards, mastery, pets, talents, pause, compact layout, reduced motion, catch-up and cap')
}finally{
  await browser.close()
  if(server.listening)server.close()
}
