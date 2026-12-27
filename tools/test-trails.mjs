// All persistence uses a fresh Chrome context. No multiplayer writes.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const url=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/'
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.setDefaultTimeout(90000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error'))errors.push(m.text())})
  const shot=async name=>{
    if(!process.env.SHOTS)return
    await p.evaluate(()=>{for(const a of document.getAnimations())if(a.effect?.getTiming().iterations===1)a.finish()})
    await p.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:91})
  }
  async function boot(){
    await p.goto(url+'?solo&hold')
    await p.waitForFunction(()=>window.ready)
    assert.equal(await p.evaluate(()=>window.ready),true)
    await p.evaluate(()=>{
      G.input.grab=()=>{}
      window.check=(x,msg)=>{if(!x)throw Error(msg)}
      window.act=(k,v)=>{const b=document.querySelector('[data-k="'+k+'"][data-v="'+v+'"]');check(b&&!b.disabled,k+' '+v);b.click()}
      window.go=(x,z,n=10)=>{G.player.reset(x,z);G.run(n)}
      G.run(4)
    })
  }
  await boot()
  await p.keyboard.press('Shift+M')
  await shot('journal')
  await p.evaluate(()=>{
    check(G.ui.page==='journal','shortcut')
    act('radar',0);check(!G.save.settings.radar,'hide radar');act('radar',0)
    G.save.arms.push('woodsword');G.ui.draw()
    const n=G.save.coins
    act('claim',0);G.trails.act('claim',0)
    check(G.save.coins===n+25&&G.save.journey.chapter===1,'claim once')
    act('section','runs');act('run',0)
    G.run(6)
    check(!!G.trails.active()&&!G.ui.modal,'run selected')
  })
  await shot('arch')
  await p.evaluate(()=>{
    for(let route=0;route<3;route++){
      for(let round=0;round<2;round++){
        if(route||round){G.ui.open('journal');act('run',route)}
        const before=G.save.coins
        let gates=0
        while(G.trails.active()&&gates++<12){
          const a=G.trails.active()
          G.t+=3;G.player.reset(a.x,a.z);G.tick(1/60)
        }
        check(!G.trails.active()&&G.save.journey.best[route].splits.length===gates-1,'finish '+route)
        check(G.save.coins===before+(round?0:60),'medals paid once')
      }
    }
    G.ui.open('journal');act('run',1);G.ui.open('journal');act('stop',1)
    check(!G.trails.active(),'cancel')
    act('section','roads')
    check(document.querySelector('[data-k=travel][data-v="1"]').disabled,'undiscovered')
    G.ui.close()
    go(-392,210);go(0,31)
    G.danger=1;const n=G.save.coins
    G.trails.act('travel',1);check(G.save.coins===n&&Math.abs(G.p.x)<5,'danger lock')
    G.danger=0;G.ui.open('journal');act('travel',1)
    check(Math.abs(G.p.x+392)<12&&G.save.coins===n-8,'paid travel')
    G.run(15);G.ui.open('journal');act('section','lights')
    for(let i=0;i<8;i++){
      if(G.save.journey.lights.includes(i))continue
      act('light',i);const m=G.marker;go(m.x,m.z);check(!G.marker,'auto clear')
      G.ui.open('journal')
    }
    check(G.save.journey.lights.length===8,'lights')
    G.ui.close();go(-392,210)
    G.danger=0;G.ui.open('journal');act('section','roads')
    const before=G.save.coins;act('travel',0)
    check(G.save.coins===before&&Math.abs(G.p.x)<12,'free travel')
    G.run(4)
  })
  console.log('Passed journal, minimap, claims, three courses, medals, all lights and travel')
  await p.evaluate(()=>{
    const q={pos:{x:0,z:40,y:2},dead:true}
    G.net.peers.set(500,q);check(G.trails.target().cls==='rescue','rescue priority');G.net.peers.delete(500)
    G.save.coins=200
    go(70,330);G.graceUntil=0;G.hurt(10000,'fall')
    check(G.player.dead,'death');G.revive(true)
    check(G.save.coins===200&&!G.trails.purse(),'free revive')
    G.graceUntil=0;G.hurt(10000,'fall');G.saveNow()
  })
  await boot()
  await p.evaluate(()=>{
    check(G.save.coins===180&&G.trails.purse()?.coins===20,'death on reload')
    G.respawn();check(G.save.coins===180,'no double penalty')
    G.run(70);G.saveNow()
  })
  await shot('recovery')
  await boot()
  await p.evaluate(()=>{
    check(G.trails.purse()?.coins===20,'purse persistence')
    go(70,330,90);check(G.save.coins===200&&!G.trails.purse(),'recovered once')
    check(G.save.journey.chapter===1&&G.save.journey.lights.length===8&&G.save.journey.best[2].time>0,'progress persists')
    G.ui.open('journal')
  })
  await p.setViewportSize({width:820,height:610})
  await p.evaluate(()=>{
    act('section','roads')
    const e=document.querySelector('.journal')
    check(e.scrollWidth<=e.clientWidth+2,'narrow journal overflow')
  })
  await shot('travel')
  // Accelerate travel and damage, but use the game's own spawn, loot,
  // progression, save and end-screen paths.
  await p.setViewportSize({width:1280,height:720})
  await p.evaluate(async()=>{
    G.ui.close()
    const {settlements,dens}=await import('./src/layout.js')
    G.graceUntil=1e6
    const visit=({x,z})=>{G.player.reset(x,z);G.tick(1/60)}
    const boss=id=>G.beasts.find(m=>m.kind===id&&!m.dead)
    const defeat=id=>{
      const m=boss(id)
      check(m,'missing '+id)
      G.hunt(id);G.combat.damage(m,2*m.max,{dot:true})
      check(m.dead&&G.save.seals[id]&&!G.save.hunt&&m.carves>=4,'trophy '+id)
    }
    visit({x:-40,z:-581});check(!boss('sovereign'),'premature temple')
    settlements.forEach(visit)
    for(const d of dens){visit(d);defeat(d.id)}
    check(G.save.trophies.length===8,'eight seals')
    visit({x:-40,z:-581});defeat('sovereign')
    G.saveNow()
  })
  await p.waitForFunction(()=>G.ui.page==='ending',{},{timeout:10000})
  await shot('ending')
  await p.evaluate(()=>{
    check(document.querySelector('.end').textContent.includes('9 trophies'),'epilogue')
    document.querySelector('.end button').click()
    G.ui.open('journal');act('section','journey')
    for(let i=1;i<8;i++)act('claim',i)
    check(!G.trails.chapter(),'all chapters')
    G.ui.close();G.saveNow()
  })
  await boot()
  await p.evaluate(()=>check(G.save.trophies.length===9&&!G.trails.chapter(),'post-game reload'))
  console.log('Passed temple lock, all guardian and sovereign kills, all eight chapter payouts, epilogue and continue')
  assert.deepEqual(errors,[])
  console.log('Passed ally direction, free revive, lost purse through two reloads, recovery and narrow view')
}finally{await browser.close();server.close()}
