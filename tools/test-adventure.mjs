// Use an ephemeral browser profile so reloads can exercise real save migration.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH})
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.setDefaultTimeout(90000)
  p.on('pageerror',err=>{console.error(err.message);errors.push(err.message)})
  p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,450));if(m.text().includes('Shader Error'))errors.push(m.text())}})
  const shot=async name=>{
    if(!process.env.SHOTS)return
    await p.evaluate(async()=>{
      await Promise.all([...document.querySelectorAll('#load, #toast, .frame')].flatMap(e=>e.getAnimations()).map(a=>a.finished.catch(()=>{})))
    })
    await p.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:90})
  }
  async function boot(){
    await p.goto('http://127.0.0.1:'+server.address().port+'/?solo&hold')
    await p.waitForFunction(()=>window.ready)
    assert.equal(await p.evaluate(()=>window.ready),true)
    await p.evaluate(()=>{
      G.input.grab=()=>{}
      window.press=a=>{G.input.pressed.add(a);G.tick(1/60)}
      window.check=(x,label)=>{if(!x)throw Error(label)}
      window.click=selector=>{
        const b=document.querySelector(selector);check(b&&!b.disabled,selector)
        b.click()
      }
    })
  }
  await boot()
  await p.evaluate(()=>{
    G.run(4)
    press('craft')
    check(G.ui.page==='craft','craft hotkey')
    const t=G.t,h=G.stats.hunger,w=G.world.clock
    G.run(50)
    check(t===G.t&&h===G.stats.hunger&&w===G.world.clock,'pause')
    click('[data-do=pin][data-v="weapon:ironaxe"]')
    click('[data-do=readyOnly]')
    check(!document.querySelector('[data-do=forge][data-v=ironaxe]'),'filter')
    click('[data-do=readyOnly]')
    click('[data-do=ctab][data-v=food]')
    click('[data-do=locateRecipe]')
    check(document.querySelector('[data-do=forge][data-v=ironaxe]'),'find pinned recipe')
    click('[data-do=ctab][data-v=arms]')
  })
  await p.keyboard.press('Tab')
  assert(await p.evaluate(()=>document.activeElement.matches('#menu button')))
  await shot('workshop')
  await p.evaluate(()=>{
    for(const tab of ['food','basics','armour','bows'])click('[data-do=ctab][data-v='+tab+']')
    click('[data-do=forge][data-v=woodbow]')
    const before=G.count('wood')
    click('[data-do=batch][data-v=arrow]')
    check(G.count('arrow')===24&&G.count('wood')===before-3,'batch materials')
    G.ui.close();G.run(1)
    check(document.querySelector('#track').textContent.includes('Iron Axe'),'pinned recipe')
    const j={id:'city-1-0',town:'city',type:'gather',what:'wood',n:3,coins:20,xp:10}
    const coins=G.save.coins
    G.takeJob(j);G.give('wood',3);G.turnIn(j.id,'city')
    check(!G.save.jobs[0].have&&G.save.coins===coins,'no storage credit or early payout')
    G.harvest('wood',3);G.turnIn(j.id,'canopy')
    check(G.save.jobs[0].done&&G.save.coins===coins,'wrong board')
    press('hunts');click('[data-do=routeJob]')
    check(G.marker.name==='Lanternrest board','return to board')
    G.turnIn(j.id,'city');G.turnIn(j.id,'city');G.takeJob(j)
    check(G.save.coins===coins+20&&!G.save.jobs.length,'single payout')
    click('[data-do=atlas]');click('[data-do=pinWard]');check(G.marker.id,'guild atlas')
    click('[data-do=atlas]');click('[data-do=mark]')
    G.ui.draw()
  })
  await shot('world-map')
  await p.setViewportSize({width:960,height:600})
  await p.evaluate(()=>{
    const c=document.getElementById('mapc').getBoundingClientRect()
    check(Math.abs(c.width-c.height)<1&&c.bottom<innerHeight,'square map')
    G.ui.close();G.run(2)
    G.player.yaw=Math.PI/2;G.run(1)
    check(Math.abs(parseFloat(document.querySelector('#compass .dir').style.left)-50)<.01&&document.querySelector('#compass .dir').textContent==='E','east compass')
    G.stats.health=42;G.stats.hunger=27;G.stats.mana=38;G.stats.stamina=51;G.ail.poison=G.t+4;G.buffs.power=G.t+90
    G.saveNow()
  })
  console.log('Passed pause, crafting, tracking, jobs, compass and atlas')
  await p.setViewportSize({width:1280,height:720})
  await boot()
  await p.evaluate(()=>{
    check(G.stats.health===42&&G.stats.hunger===27&&G.stats.mana===38&&G.stats.stamina===51,'resume vitals')
    check(G.ail.poison===4&&G.buffs.power===90&&G.marker.name==='Lanternrest'&&G.save.recipePin==='weapon:ironaxe','resume buffs and pins')
    G.ail.poison=0;G.buffs.power=0;G.stats.health=100;G.graceUntil=0
    G.wield('fists');G.player.reset(26,262);G.run(3)
    const m=window.gator=G.beastsys.spawn('gator',26,260)
    G.beastsys.begin(m,0,26,262,0,false)
    G.run(18)
    check(!document.querySelector('#dangerCue').hidden,'read bite')
    const elapsed=m.act.t
    G.ui.open('bag');G.run(15);G.ui.close()
    check(m.act.t===elapsed,'paused bite')
  })
  await p.waitForFunction(()=>!!gator.body)
  await p.evaluate(()=>G.run(3))
  await shot('bite')
  await p.evaluate(()=>{
    press('dodge');G.hurt(15,'bite',{from:gator.pos,beast:gator})
    check(G.combat.primed()&&G.stats.health===100,'perfect dodge')
    G.run(32)
    gator.pos.copy(G.p);gator.pos.z-=1.5;G.combat.lock=gator
    press('light');G.run(20)
    check(!G.combat.primed()&&gator.hp<gator.max,'counter')
    G.beastsys.drop(gator);G.combat.reset();G.combat.lock=null
    G.player.pitch=.34;G.input.held.add('jump');G.player.reset(26,262,0,34);G.player.launch(-1);G.run(50)
    check(G.player.glide,'glider')
  })
  await shot('glider')
  console.log('Passed save restoration, warning, dodge, counter and glide')
  await p.evaluate(async()=>{
    G.input.clear();G.player.pitch=.24;G.player.reset(26,262);G.run(15)
    const {height}=await import('./src/world.js')
    let water
    for(let z=250;z<420&&!water;z+=3)for(let x=-135;x<0;x++){
      if(height(x,z)<.1||height(x+5,z)>-.4)continue
      G.player.reset(x,z,Math.PI/2);G.aim.set(1,0,0)
      if(G.survival.look()?.label==='Cast a line'){water=true;break}
    }
    check(water,'shore')
    press('use')
    check(G.player.work?.type==='fishing','cast')
    for(let i=0;i<400&&!G.survival.prompt?.bite;i++)G.tick(1/60)
    check(G.survival.prompt?.bite,'bite window')
    G.run(2)
  })
  await shot('fishing')
  await p.evaluate(()=>{
    press('use');check(G.save.stats.fish===1&&!G.player.work,'immediate reel')
    const m=G.beastsys.spawn('gator',G.p.x+1,G.p.z)
    m.dead=true;m.deadT=2;m.carves=2
    G.input.held.add('use');press('use');G.run(140)
    check(m.carves===0&&m.carved,'continuous carving')
    G.input.clear()
    dispatchEvent(new Event('blur'))
    check(G.ui.page==='settings','solo focus loss')
    G.ui.close()
    G.net.code='TEST';G.ui.open('settings')
    const t=G.t;G.tick(1/60)
    check(G.t>t,'live room must keep running')
    G.net.code=null
    G.ui.close()
    G.save.spawn={x:26,z:262,yaw:0}
    G.save.coins=90;G.stats.health=0;G.player.dead=true;G.saveNow()
  })
  console.log('Passed fishing, held carving, blur and multiplayer clock')
  await boot()
  await p.evaluate(()=>{
    check(G.p.x===26&&G.p.z===262&&G.stats.health===G.stats.maxHealth&&G.save.coins===81,'return home on reload')
    G.saveNow()
    check(JSON.parse(localStorage.getItem('mirewild.ape')).health>0,'respawn saved')
  })
  console.log('Passed return home on reload')
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
