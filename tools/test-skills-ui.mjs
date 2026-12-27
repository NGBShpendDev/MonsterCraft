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
  const button=(k,v)=>p.locator('#menu '+(['node','perkpick'].includes(k)?'.talent':'')+'[data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]')).first()
  const click=(k,v)=>button(k,v).click()
  const shot=async(name,keep=false)=>{
    if(!dir)return
    if(!keep)await p.mouse.move(6,6)
    await p.waitForTimeout(650)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  }
  await go()
  await key('k')
  await p.waitForSelector('.canopy')
  await shot('hunter')
  await p.evaluate(()=>{
    Object.assign(G.save,{perkPts:5,perks:{hide:2,bark:1,blood:1,keen:1,breaker:1},track:{hunter:3600}})
    G.save.schools.bow.xp=2200;G.save.schools.bow.learned=[0,1,2,5,10,6,3]
    G.refresh();G.ui.draw()
  })
  await click('perkpick','apex')
  assert.equal(await button('perk','apex').isDisabled(),true)
  assert.equal(await p.locator('.plan .step-name').count(),2)
  await shot('path')
  await click('skillGoal')
  await click('perkpick','second')
  await click('perk','second')
  await p.evaluate(()=>{
    check(G.save.perkPts===4&&G.growth.rank('second')===1,'single mastery spend')
    check(q('.plan').textContent.includes('Apex Hunter'),'goal retained')
    check(q('.training-result')&&q('.learned-burst'),'feedback')
    G.saveNow()
  })
  await key('Escape')
  await p.waitForTimeout(450)
  await p.evaluate(()=>{step();check(q('.goal-brief').textContent.includes('Apex Hunter'),'live training goal')})
  await go()
  await key('k')
  await p.evaluate(()=>{
    check(q('.talent.chosen').dataset.v==='apex','goal selected after reload')
    check(G.growth.rank('second')===1&&G.save.perkPts===4,'purchase persisted')
    G.save.track.hunter=50000;G.ui.draw()
  })
  await click('perk','apex')
  await p.evaluate(()=>check(G.growth.rank('apex')===1&&!G.save.trainingGoal,'goal completed'))
  await click('grow','road')
  await p.waitForSelector('.road')
  await click('grow','bow');await click('node','16')
  await shot('bow')
  assert.equal(await button('train','16').isDisabled(),true)
  assert.equal(await p.locator('.plan .step-name').count(),3)
  await button('node','18').hover()
  await p.waitForSelector('#field-tip')
  await shot('talent-tip',true)
  await click('node','12');await click('train','12')
  await click('node','16')
  assert.equal(await button('train','16').isDisabled(),true)
  await click('node','14');await click('train','14')
  await click('node','16');await click('train','16')
  await click('node','18');await click('train','18')
  await p.evaluate(()=>check(G.combat.book.equipped('bow')===18,'finisher assigned'))
  await click('finisher','base')
  await p.evaluate(()=>check(G.combat.book.equipped('bow')===null,'base finisher restored'))
  await click('finisher','18')
  await button('node','18').focus()
  await key('ArrowRight')
  await p.evaluate(()=>check(document.activeElement.matches('.talent.chosen')&&document.activeElement.dataset.v==='16','keyboard navigation'))
  await p.locator('.school-moves summary').click()
  assert.equal(await p.locator('.school-moves[open] .move').count(),6)
  console.log('Passed mastery and weapon purchases, both prerequisites, saved goals, finisher changes and keyboard navigation')
  await p.setViewportSize({width:960,height:600})
  await click('grow','magic')
  await shot('small')
  await p.setViewportSize({width:1366,height:768})
  await click('page','bag')
  await p.waitForFunction(()=>{
    step(3)
    const c=q('[data-hunter]')
    return c.width!==300&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>40)
  })
  await button('item','fruit').hover()
  await p.waitForSelector('#field-tip')
  assert.match(await p.locator('#field-tip').textContent(),/Star Fruit.*Health\+4.*Hunger\+12/s)
  await shot('item-tip',true)
  await click('page','craft');await click('ctab','armour')
  await p.locator('#menu .row > [data-art]').first().hover()
  await p.waitForSelector('#field-tip')
  assert.match(await p.locator('#field-tip footer').textContent(),/Next bonus · 1\/2 · Stamina/)
  await shot('craft-tip',true)
  await p.locator('.cost [data-art]').first().hover()
  await p.waitForSelector('#field-tip .tip-stats')
  assert.match(await p.locator('#field-tip').textContent(),/For this recipe/)
  await p.mouse.move(3,3)
  await p.waitForSelector('#field-tip',{state:'hidden'})
  await p.evaluate(()=>{
    G.ui.open('bag')
    Object.assign(G.save,{gear:{boots:'reed-boots',chest:'reed-chest'},owned:['reed-chest','reed-boots','eclipse-boots']})
    G.refresh();G.ui.draw()
  })
  await click('slot','boots')
  await click('tryOn','eclipse-boots')
  await p.mouse.move(6,6)
  await button('tryOn','eclipse-boots').hover()
  await p.waitForSelector('#field-tip')
  assert.match(await p.locator('#field-tip').textContent(),/Stamina-20.*Lose Reedwalker/)
  await p.evaluate(()=>{
    const tip=q('#field-tip').getBoundingClientRect()
    const equip=q('.inspector [data-do="wear"]').getBoundingClientRect()
    check(tip.right<=equip.left||tip.left>=equip.right||tip.bottom<=equip.top||tip.top>=equip.bottom,'equipment action covered')
  })
  await shot('comparison-tip',true)
  await key('Escape')
  await p.evaluate(()=>{
    check(q('#field-tip').hidden,'tooltip closed')
    G.combat.ready[G.save.school][2]=G.t+1.1;step(10)
    check(q('.sk.cooling')&&parseFloat(q('.sk.cooling').style.getPropertyValue('--recovered'))>0,'cooldown ring')
  })
  await shot('combat')
  await p.evaluate(()=>{step(80);check(!q('.sk.cooling'),'cooldown finished')})
  await p.emulateMedia({reducedMotion:'reduce'})
  await key('k')
  await p.evaluate(()=>{
    check(q('#menu').getAnimations({subtree:true}).every(a=>a.playState!=='running'),'reduced motion')
    G.ui.close();check(!q('#menu').classList.contains('departing'),'instant close')
  })
  for(const [width,height] of [[1440,900],[1280,720],[1024,640],[960,600],[800,600],[700,600],[390,844]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>{
      G.ui.open('skills')
      const keys=[...document.querySelectorAll('.rail [data-do=grow]')].map(e=>e.dataset.v).filter(k=>k!=='road')
      let count=0
      const overlaps=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1
      for(const k of keys){
        q('.rail [data-v="'+k+'"]').click()
        const r=q('.sky').getBoundingClientRect(),label=k+' at '+innerWidth
        check(r.width>0&&r.height>0,'empty tree '+label)
        check(q('.study-panel').scrollWidth<=q('.study-panel').clientWidth+1,'side panel '+label)
        const nodes=[...document.querySelectorAll('.talent')]
        count+=nodes.length
        const boxes=nodes.map(e=>e.getBoundingClientRect())
        const labels=nodes.map(e=>e.querySelector('.talent-name').getBoundingClientRect())
        for(let i=0;i<boxes.length;i++){
          check(boxes[i].left>=r.left&&boxes[i].right<=r.right,'clipped '+label)
          check(!boxes.some((b,j)=>i!==j&&overlaps(boxes[i],b)),'nodes overlap '+label)
          check(!labels.some((b,j)=>i!==j&&overlaps(labels[i],b)),'labels overlap '+label+' '+nodes[i].dataset.v)
        }
      }
      check(keys.length===10&&count===146,'all trees')
      G.ui.close()
    })
  }
  console.log('Passed all 146 skills across ten trees and seven sizes, equipment comparison, reduced motion and HUD cooldown')
  console.log('Passed tree rendering and tooltips',base)
  assert.deepEqual(errors,[])
}finally{await browser.close();if(server.listening)server.close()}
