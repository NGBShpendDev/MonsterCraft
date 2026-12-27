// A real, disposable browser and the actual client. No player save files.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const page=await browser.newPage({viewport:{width:1360,height:800}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='log'||m.type()==='error')console.log(m.text().slice(0,450))})
  const shot=async name=>{
    if(!process.env.SHOTS)return
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('#load,.frame')].flatMap(el=>el.getAnimations()).map(a=>a.finished.catch(()=>{}))))
    await page.evaluate(()=>{for(const a of document.getAnimations())if(a.effect?.getTiming().iterations===1)a.finish()})
    await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:94})
  }
  const url=process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/'
  async function boot(){
    await page.goto(url+'?solo&hold')
    await page.waitForFunction(()=>window.ready,null,{timeout:90000})
    assert.equal(await page.evaluate(()=>window.ready),true)
    await page.evaluate(async()=>{
      const {height}=await import('./src/world.js')
      const {placement,parts}=await import('./src/construction.js')
      G.input.grab=()=>{}
      window.check=(val,key)=>{if(!val)throw Error(key)}
      window.press=a=>{G.input.pressed.add(a);G.tick(1/60)}
      window.step=n=>{for(let i=0;i<n;i++)G.tick(1/30)}
      window.B=G.build
      window.one=k=>[...B.list.values()].find(p=>p.k===k)
      window.at=(x,z,y=height(x,z))=>{G.player.reset(x,z,0,y);G.aim.set(0,0,-1)}
      window.aim=(x,y,z,range=7)=>{
        G.camera.position.set(x,y+range*.7,z+range);G.camera.lookAt(x,y,z);G.camera.updateMatrixWorld()
        G.player.arm=3
      }
      window.use=k=>{const p=G.survival.look();check(p?.label.includes(k),'Wanted '+k+', got '+p?.label);p.run()}
      window.add=(k,x,y,z,id=k)=>G.world.op({k:'build',o:{id,k,x,y,z,r:0}})
      window.findSite=()=>{
        const plan=parts.get('court'),{planSpot}=placement(G,B)
        for(let i=0;i<40;i++)for(let j=-i;j<=i;j++)for(const side of [-1,1]){
          const x=27+j*1.5,z=262.5+i*side*1.5
          at(x,z+7)
          const s=planSpot(plan,{x,z},0)
          if(s.ok)return s
        }
        throw Error('No site found')
      }
      G.run(3)
    })
  }
  await boot()
  await page.keyboard.press('b');await page.evaluate(()=>step(1))
  await page.keyboard.press('Tab');await page.evaluate(()=>step(1))
  await page.locator('[data-do=bcat][data-v=Plans]').click({timeout:3000})
  await shot('plans')
  await page.evaluate(()=>{
    check(G.ui.page==='construction','missing book')
    const choose=k=>document.querySelector('[data-do=bpick][data-v="'+B.pieces.findIndex(p=>p.id===k)+'"]').click()
    choose('court')
    const site=window.site=findSite(),{x,y,z}=site
    console.log('Keep site',x,y,z)
    aim(x,y-.22,z);press('light')
    check(!B.list.size&&B.hint.includes('Need'),'unaffordable plan '+B.hint)
    Object.assign(G.save.bag,{wood:500,stone:500,ore:100,fibre:120,clay:120,resin:50,arrow:30})
    const bill=B.cost(B.pieces[B.index])
    aim(x,y-.22,z);press('light')
    check(one('standard'),'plan failed '+B.hint)
    check(B.list.size===B.pieces[B.index].tiles.length&&G.count('wood')===500-bill.wood,'complete plan and payment')
    const n=B.list.size
    aim(x,y-.22,z);press('light')
    check(B.list.size===n&&G.count('wood')===500-bill.wood,'overlap charged')
    B.toggle(false)
    const gate=one('gate')
    const p=G.p.clone().set(gate.x,gate.y+1,gate.z+1),q=p.clone();q.z-=2
    check(B.war.blocked(p,q),'closed gate')
    at(gate.x,gate.z+1,gate.y);use('Raise gate')
    check(!B.war.blocked(p,q),'open gate')
    B.update(.18)
    const rising=one('gate')
    check(rising.lift>0&&rising.lift<2.18&&rising.leaf.m.elements[13]>gate.y,'moving grille')
    B.update(.5)
    check(rising.lift===2.18,'raised grille')
    at(gate.x,gate.z,gate.y);use('Lower gate');check(one('gate').open,'closed on player')
    at(gate.x,gate.z+1,gate.y);use('Lower gate')
    B.update(.5)
    check(one('gate').lift===0,'lowered grille')
    check(!one('gate').open&&B.war.blocked(p,q),'close again')
    console.log('Passed builder’s book, atomic placement, materials, stacking, gate collisions')
    const b=one('standard')
    G.camera.position.set(b.x+9,b.y+10,b.z+14);G.camera.lookAt(b.x,b.y+1,b.z)
    for(let i=0;i<5;i++)G.draw(.1)
  })
  await shot('keep')
  await page.evaluate(()=>{
    const b=one('standard')
    const x=b.x+15,y=b.y,z=b.z
    G.world.op({k:'plan',id:'cabin',plan:'cottage',x,y,z,r:1})
    const bed=one('bed');at(x,z,y)
    check(B.house.comfort(bed.station)===3,'comfort')
    use('Set home');check(G.save.spawn.bed===bed.id&&G.buff('stam'),'rest')
    add('table',x+4,y,z);at(x+4,z+1,y);use('Serve')
    check(G.buff('guard')&&G.count('skewer')===1,'meal')
    add('chest',x+7,y,z);G.world.op({k:'store',id:'chest',i:'ore',n:12})
    at(x+7,z+4,y);B.toggle(true);press('m2');aim(x+7,y+.35,z);press('use')
    check(B.moving?.id==='chest','select chest '+B.hint)
    aim(x+9,y-.22,z);press('light')
    check(!B.moving&&one('chest').x!==x+7&&G.world.store.chest.ore===12,'move chest '+B.hint)
    B.toggle(false)
    add('floor',x+5,y+2.8,z+6)
    G.world.op({k:'relocate',id:bed.id,x:x+5,y:y+2.8,z:z+6,r:0,a:0})
    check(Math.abs(G.save.spawn.y-y-3.39)<.01,'upstairs home did not follow bed')
    at(x+5,z+6,y);check(!G.survival.look()?.label.includes('Set home'),'through floor')
    G.revive(false);check(G.p.y>y+3,'upstairs respawn')
    at(b.x,b.z+1,b.y)
    use('Start Castle Wars')
    G.graceUntil=G.t+1000;step(360)
    check(B.war.active&&G.beasts.filter(m=>m.spot==='siege').length===3,'first wave')
    console.log('Passed rest, meal, chest move, upstairs home, first wave')
    G.camera.position.set(b.x+9,b.y+11,b.z+14);G.camera.lookAt(b.x,b.y,b.z)
    for(let i=0;i<5;i++)G.draw(.1)
  })
  await shot('siege')
  await page.evaluate(()=>{
    const mobs=()=>G.beasts.filter(m=>m.spot==='siege'&&!m.dead)
    const b=one('standard'),broken=()=>[...B.list.values()].find(q=>q.piece.hidden)
    for(let t=0;t<60&&!broken();t++)step(30)
    check(broken(),'raiders failed to breach')
    const q=broken(),n=G.count('stone')
    check(document.querySelector('#siege').textContent.includes('breached'),'missing breach warning')
    at(q.x,q.z+.85,q.y);const fix=B.war.repair()
    check(fix,'no repair offered');fix.run()
    check(!q.piece.hidden&&q.solids.length&&G.count('stone')===n-1,'repair')
    at(b.x,b.z+1,b.y)
    const coins=G.save.coins,level=G.save.level,awards=[]
    const pay=G.coins;G.coins=n=>{awards.push(n);pay(n)}
    for(let wave=1;wave<=3;wave++){
      check(mobs().length===wave+2,'wrong wave '+wave)
      for(const m of mobs())G.combat.damage(m,2000,{dot:true})
      step(300)
    }
    G.coins=pay
    const milestone=level<5&&G.save.level>=5?80:0
    check(awards.filter(n=>n===90).length===1&&G.save.coins===coins+90+milestone,'coin reward')
    check(!B.war.active&&G.save.stats.sieges===1&&!broken(),'win')
    step(360);B.war.offer(b)[1]();check(B.war.active,'second start')
    step(360);at(b.x+65,b.z,b.y);step(1)
    check(!B.war.active&&!mobs().length&&!broken()&&G.save.stats.sieges===1,'loss cleanup')
    const gate=one('gate')
    at(gate.x,gate.z+1,gate.y);B.house.offer(gate.station)[1]()
    G.saveNow()
    console.log('Passed breaches, repairs, victory, loss, restoration')
  })
  await boot()
  await page.evaluate(()=>{
    check(one('gate').open&&G.world.store.chest.ore===12&&G.save.spawn.bed===one('bed').id,'save round trip')
    check(!B.war.active&&G.save.stats.sieges===1,'siege persistence')
    console.log('Passed real world and character reload')
    for(const m of [...G.beasts])G.beastsys.drop(m)
    const b=one('ballista'),x=b.x,z=b.z
    at(x-1,z,b.y)
    const e=G.beastsys.spawn('ghoul',x,z-11)
    e.pos.y=b.y-2.8;e.stunned=G.t+5
    const before=G.count('arrow')
    use('Fire ballista')
    if(!G.arrows.flying.length)console.log('no shot',b.x,b.y,b.z,e.pos.toArray(),before,document.querySelector('#toast').textContent)
    check(G.count('arrow')===before-2&&G.arrows.flying.length,'ballista ammo')
    B.house.offer(b.station)[1]()
    check(G.count('arrow')===before-2,'reload lock')
    for(let i=0;i<35;i++)G.arrows.tick(1/60)
    check(e.hp<e.max,'ballista hit')
    const f=one('standard')
    add('spikes',f.x,f.y,f.z+7)
    const m=G.beastsys.spawn('ghoul',f.x,f.z+7.61)
    m.stunned=G.t+1;step(10)
    check(m.hp<m.max&&m.slow>G.t,'spike contact')
    console.log('Passed ballista shot, ammunition, reload and spike trap')
  })
  const saves=()=>page.evaluate(()=>['mirewild.ape','mirewild.world'].map(k=>localStorage.getItem(k)))
  // The previous world normally flushes its last edits on pagehide.
  await page.evaluate(()=>G.saveNow())
  const beforePractice=await saves()
  await page.goto(url+'?solo&clean&castle&hold')
  await page.waitForFunction(()=>window.ready===true,null,{timeout:90000})
  await page.evaluate(()=>{
    G.input.grab=()=>{}
    const use=label=>{
      if(!G.survival.look()?.label.includes(label))throw Error('Expected '+label+' at '+G.p.toArray())
      G.input.pressed.add('use');G.tick(1/60)
    }
    const walk=(key,until)=>{
      G.input.held.add(key)
      for(let i=0;i<150&&!until();i++)G.tick(1/60)
      G.input.held.delete(key);G.run(22)
    }
    // Walk the whole route. Teleporting onto the deck would miss a blocked top step.
    G.run(90);use('Raise gate');G.run(40)
    walk('forward',()=>G.p.z<=266.28)
    use('Start Castle Wars');G.run(10)
    walk('left',()=>G.p.x<=22.8)
    walk('forward',()=>G.p.z<=261.34)
    if(G.p.y<4.7||G.survival.look()?.label.startsWith('Trade'))throw Error('Bad landing on the firing deck')
    walk('right',()=>G.p.x>=26.25)
    const raid=()=>G.beasts.filter(m=>m.spot==='siege')
    for(let i=0;i<300&&!raid().length;i++)G.tick(1/30)
    const arrows=G.count('arrow')
    use('Fire ballista');G.run(40)
    if(G.count('arrow')!==arrows-2||!raid().some(m=>m.hp<m.max))throw Error('First salvo missed')
    G.saveNow()
  })
  assert.deepEqual(await saves(),beforePractice)
  console.log('Passed practice gate, stairs, ballista hit on a raider and preservation of existing saves')
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
