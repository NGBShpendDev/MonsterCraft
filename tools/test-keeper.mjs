// Real assets and frame loop, isolated browser profile, no player/world writes.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const page=await browser.newPage({viewport:{width:1360,height:800}})
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));errors.push(m.text())}})
  const run=code=>page.evaluate(code)
  const shot=async name=>{
    if(!process.env.SHOTS)return
    if(await page.locator('canvas[data-live]').count()){
      await page.waitForFunction(()=>!document.querySelector('#menu [data-mug]:not(.ready)'))
      await page.waitForTimeout(450)
      await run(()=>frames(5))
    }
    if(name==='stormwing-preview'||name==='coasting'){
      await page.waitForFunction(()=>!document.querySelector('#reveal .reveal')&&!Number(getComputedStyle(document.querySelector('#toast')).opacity))
    }
    await page.waitForTimeout(350)
    await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:93})
  }
  await page.goto('http://127.0.0.1:'+server.address().port+'/?solo&clean&hold')
  await page.waitForFunction(()=>window.ready)
  assert.equal(await run(()=>window.ready),true)
  await run(async()=>{
    G.input.grab=()=>{}
    G.graceUntil=1e6
    G.world.clock=.365
    window.T=await import('three')
    window.defs=(await import('./src/beasts.js')).species
    window.kinds=(await import('./src/pets.js')).tames
    window.check=(ok,name)=>{if(!ok)throw Error(name)}
    window.frames=(n,dt=1/60)=>{for(let i=0;i<n;i++)G.tick(dt)}
    window.press=k=>{G.input.pressed.add(k);frames(1)}
    window.click=selector=>{
      const b=document.querySelector(selector)
      check(b&&!b.disabled,'missing button '+selector)
      b.click()
    }
    window.feed=()=>G.save.pets.at(-1)
    window.addPet=kind=>{
      const q={kind,id:'qa-'+kind,name:'Kestrel',trait:'swift',tint:0,lvl:6,bond:68,hp:1,sk:{},kills:0,xp:0,day:1}
      G.save.pets.push(q);G.pets.call(q)
      return q
    }
    window.current=()=>G.pets.out[0]
    window.cleanWild=()=>{for(const m of [...G.beasts])G.beastsys.drop(m)}
    window.settle=()=>{G.player.reset(26,262,0);G.velocity.setScalar(0);frames(4)}
    settle()
    G.run(1);press('beasts')
    check(document.querySelector('.nobeasts'),'first companion guide')
  })
  await shot('first-beast')
  await run(()=>{
    click('[data-do=keeperRecipe][data-v=bait-sweet]')
    check(G.ui.page==='craft'&&document.querySelector('[data-do=craft][data-v=bait-sweet]'),'recipe link')
    G.ui.close()
    window.stag=G.beastsys.spawn('stag',26,258.8,{yaw:Math.PI,tint:2})
    stag.frozen=G.t+.68
    frames(2)
    check(G.pets.hint().includes('Sweet Bait'),'missing bait')
    press('beasts')
    check(document.querySelector('[data-live="stag:0"]'),'focus on encountered stag')
    click('[data-do=tameTrail]')
    check(G.save.tameTrail==='stag','trail')
    frames(2)
  })
  await page.waitForFunction(()=>stag.body&&G.portraits)
  await run(()=>frames(6))
  await shot('field-guide')
  await run(()=>{
    G.ui.close();G.save.bag['bait-sweet']=3
    press('tame');press('tame')
    check(G.tame.flying.length===1&&G.count('bait-sweet')===2,'single throw')
    frames(42);check(G.tame.m===stag,'baited')
    G.input.held.add('use')
    frames(74);G.draw(.1)
    check(G.tame.on&&G.tame.hold&&G.tame.trust>.2,'trust')
  })
  await shot('calming')
  await run(()=>{
    frames(29);G.draw(.1)
    check(G.tame.mood===1,'release cue')
    check(document.querySelector('#tame').innerText.includes('Release'),'release text')
  })
  await shot('release')
  await run(()=>{
    const t=G.tame
    const before=t.trust
    G.input.held.delete('use');G.input.released.add('use');frames(1)
    check(t.trust>before+.07&&t.precise===1,'perfect release')
    G.input.held.add('use');frames(1);G.input.held.delete('use');G.input.released.add('use');frames(1)
    check(t.precise===1,'no double credit')
    for(let i=0;i<1500&&t.m;i++){
      if(!t.mood)G.input.held.add('use')
      else if(G.input.held.delete('use'))G.input.released.add('use')
      frames(1)
    }
    G.input.held.clear()
    check(!t.m&&G.save.pets.length===1&&feed().tint===2&&feed().bond>=22&&!G.save.tameTrail,'adopt with coat and bonus')
    check(!G.player.work&&document.querySelector('#tame').hidden,'exit cleanup')
    G.save.bag.fruit=3
    press('beasts')
    click('[data-do=petfeed][data-v=fruit]')
    check(feed().full&&G.count('fruit')===2,'fed')
    click('[data-do=beastView][data-v=move]')
    frames(2)
  })
  await page.waitForFunction(()=>current().body)
  await run(()=>frames(8))
  await shot('stable')
  await run(()=>{
    click('[data-do=keeperRecipe][data-v=saddle]')
    check(G.ui.page==='craft'&&document.querySelector('[data-do=craft][data-v=saddle]'),'saddle shortcut')
    G.ui.close()
    G.save.bag.saddle=1
    G.pets.bond(feed(),25)
    press('beasts');click('[data-do=petRide]');frames(4)
    check(G.player.transfer?.weight>.7,'smooth mount')
    check(G.player.mount===current()&&!G.ui.modal,'mount from stable')
    frames(31)
    check(current().tack.getWorldPosition(new T.Vector3()).distanceTo(G.hero.root.position)<.025,'stag saddle')
    press('ride')
    check(!G.player.mount&&G.player.transfer&&!G.player.transfer.onto,'U dismount')
    frames(60)
    check(!G.player.transfer,'completed dismount')
    settle()
    const m=G.beastsys.spawn('stag',26,259,{yaw:0})
    m.frozen=G.t+.67
    G.save.stance='wild'
    G.pets.track('stag')
    G.pets.missile(current(),m,{dmg:100})
    check(m.hp===m.max,'pack restraint')
    press('tame');frames(44);G.input.held.add('use');frames(170)
    check(G.tame.miss===1&&G.tame.lock,'holding through alarm costs trust')
    G.input.held.clear()
    cleanWild();frames(2)
    check(!G.tame.m&&!G.player.work,'despawn cleanup')
    G.pets.track('stag')
  })
  console.log('Taming, timing, tracking, care and recipe shortcuts passed')
  await run(()=>{
    cleanWild()
    window.actors=Object.keys(defs).map((kind,i)=>G.beastsys.spawn(kind,38+i*3,268,{yaw:.2}))
  })
  await page.waitForFunction(()=>actors.every(m=>!!m.body))
  console.log(await run(()=>{
    const B=G.beastsys
    for(const m of actors){
      const before=m.bones.tail2?.b.quaternion.clone()
      m.speed=m.s.speed
      for(let i=0;i<20;i++)B.body(m,1/60)
      if(m.kind==='gator')check(before.angleTo(m.bones.tail2.b.quaternion)>.01,'gator articulated tail')
      const yaw=m.motion.yaw
      m.yaw+=Math.PI
      B.body(m,1/60)
      check(Math.abs(m.motion.yaw-yaw)<.17,'turn snapped '+m.kind)
      B.begin(m,0,m.pos.x+1,m.pos.z+1,0,false)
      for(let i=0;i<14;i++){m.act.t+=1/30;B.body(m,1/30)}
      m.body.updateMatrixWorld(true)
      m.body.traverse(o=>check(o.matrixWorld.elements.every(Number.isFinite),'bad rig '+m.kind))
    }
    cleanWild()
    return actors.length+' species passed locomotion and attack checks'
  }))
  for(const kind of await run(()=>Object.keys(kinds).filter(k=>kinds[k].ride&&k!=='stag'))){
    await page.evaluate(k=>{settle();addPet(k)},kind)
    await page.waitForFunction(()=>current().body)
    console.log(await run(()=>{
      frames(5);press('ride');frames(45)
      const m=current()
      check(G.player.mount===m&&m.tack.visible,'mounted '+m.kind)
      G.input.held.add('forward')
      for(let i=0;i<35;i++){
        frames(1)
        check(m.tack.getWorldPosition(new T.Vector3()).distanceTo(G.hero.root.position)<.025,'seat drift '+m.kind+' at frame '+i)
      }
      G.input.held.clear()
      if(m.kind!=='heron'){
        press('ride');frames(45)
        G.pets.rest(m.q);G.save.pets=G.save.pets.filter(q=>q!==m.q)
      }
      return m.kind+' · saddle '+m.seat.toFixed(2)+' m'
    }))
  }
  await run(()=>{
    check(current().kind==='heron','winged mount')
    G.pets.latest=current().q.id
    press('beasts');click('[data-do=beastView][data-v=fly]');frames(2)
  })
  await page.waitForTimeout(250)
  await run(()=>frames(16))
  await shot('stormwing-preview')
  await run(()=>{
    G.ui.close()
    settle()
    G.input.held.add('forward');G.input.held.add('jump');press('jump')
    const m=current(),q=m.bones.tipL.b.quaternion.clone(),head=G.hero.rig.bones.head.quaternion.clone()
    let tip=0,response=0
    for(let i=0;i<290;i++){
      frames(1)
      tip=Math.max(tip,q.angleTo(m.bones.tipL.b.quaternion))
      response=Math.max(response,head.angleTo(G.hero.rig.bones.head.quaternion))
      check(m.tack.getWorldPosition(new T.Vector3()).distanceTo(G.hero.root.position)<.025,'airborne seat drift')
    }
    check(tip>.4&&response>.04&&m.motion.air>.98&&m.clearance>20,'articulated climb')
    check(m.wings.every(w=>w.trail),'trails')
    press('ride');press('whistle');press('build')
    check(G.player.mount===m&&!G.build.active,'safe in air')
    G.input.held.delete('jump');G.input.held.add('vine');frames(90);G.draw(.1)
    check(G.player.dy<0&&G.player.dy>-1.5&&m.motion.drive<.1,'coast')
  })
  await shot('coasting')
  await run(()=>{
    const m=current(),tip=m.bones.tipL.b.quaternion.clone(),chest=G.hero.root.position.y-G.p.y
    frames(16)
    check(tip.angleTo(m.bones.tipL.b.quaternion)>.001&&Math.abs(chest-G.hero.root.position.y+G.p.y)>.0001,'glide corrections')
    G.input.held.add('right');frames(23);G.draw(.1)
    check(Math.abs(current().motion.bank)>.24,'bank')
    check(!document.querySelector('#flight').hidden,'instruments')
  })
  await shot('banking')
  await run(()=>{
    G.input.held.add('low');press('low');frames(35)
    check(current().motion.dive>.55&&G.player.dy<-8,'controlled dive')
    G.draw(.1)
  })
  await shot('diving')
  await run(()=>{
    frames(120);G.input.held.clear();frames(90)
    check(!G.player.falling&&G.player.mount===current()&&current().motion.air<.01,'land')
    press('ride');frames(60)
    check(!G.player.mount&&document.querySelector('#flight').hidden,'ground dismount')
    check(!localStorage.getItem('mirewild.ape'),'isolated profile')
  })
  // A steady input should give nearly the same trajectory at low or high
  // render rates. Exercise the real steering and rider pose at each rate.
  console.log(await run(async()=>{
    const {steerFlight,mountMotion}=await import('./src/flight.js')
    const {saddleMotion}=await import('./ape/saddle-motion.js')
    const flights=[]
    for(const hz of [20,30,60,120]){
      const m={kind:'heron',anim:{time:0},yaw:Math.PI,mounted:true,airborne:true,clearance:28}
      const dt=1/hz,v=new T.Vector3(0,0,-10),dir=v.clone().normalize(),pos=new T.Vector3()
      const seat=saddleMotion()
      for(let i=0;i<4*hz;i++){
        const t=i/hz
        dir.set(t<1?0:t<2?1:t<3?-1:0,0,-1).normalize()
        m.vertical=steerFlight(dt,m,v,dir,8,m.clearance,{climb:t<1,dive:t>3,glide:true})
        m.anim.time+=dt
        m.yaw=Math.atan2(v.x,v.z);m.speed=v.length()
        const f=mountMotion(m,dt),pose=seat(dt,f)
        check(Object.values(pose).every(Number.isFinite)&&Math.abs(f.bank)<.67,'unstable rider at '+hz)
        pos.addScaledVector(v,dt)
      }
      flights.push(pos)
    }
    const delta=Math.max(...flights.map(p=>p.distanceTo(flights.at(-1))))
    check(delta<.8,'steering diverged across frame rates '+delta)
    return '20 to 120 Hz steering spread '+delta.toFixed(3)+' m after 4 s'
  }))
  assert.deepEqual(errors,[])
  console.log('Climb, rider response, coast, bank, dive and landing passed')
}finally{await browser.close();server.close()}
