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
  const root=(process.env.GAME_URL||'http://127.0.0.1:'+server.address().port+'/')+'?solo&clean&hold'
  const snap=async name=>{
    if(!process.env.SHOTS)return
    await page.waitForTimeout(350)
    await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:92})
  }
  async function boot(flag=''){
    await page.goto(root+flag)
    await page.waitForFunction(()=>window.ready)
    assert.equal(await page.evaluate(()=>window.ready),true)
    await page.evaluate(async()=>{
      G.input.grab=()=>{};G.graceUntil=1e6;G.world.clock=.365
      window.sky=(await import('./src/sky.js')).skies
      window.T=await import('three')
      window.fps=n=>{for(let i=0;i<n;i++)G.tick(1/60)}
      window.hold=k=>G.input.held.add(k)
      window.lift=k=>{G.input.held.delete(k);G.input.released.add(k)}
      window.press=k=>{G.input.pressed.add(k);fps(1)}
      window.test=(ok,what)=>{if(!ok)throw Error(what)}
      window.draw=()=>G.draw(.1)
    })
  }
  await boot()
  const kinds=await page.evaluate(()=>Object.keys(sky))
  for(const kind of kinds){
    console.log(await page.evaluate(kind=>{
      const r=sky[kind]
      G.save.track.keeper=5000
      const approach=(x,z,d)=>kind==='moth'?G.player.reset(x+d,z,-Math.PI/2):kind==='ray'?G.player.reset(x,z+d):G.player.reset(x,z-d,Math.PI)
      approach(r.x,r.z,12)
      G.pets.track(kind)
      const bait=G.pets.trail().bait
      G.save.bag[bait]=2
      for(let i=0;i<155&&!G.beasts.some(q=>q.spot==='roost-'+kind);i++)fps(1)
      const m=G.pets.trail().near
      test(m&&m.spot==='roost-'+kind,'missing roost '+kind)
      if(kind!=='moth'){
        test(G.pets.why(m).includes('strong'),'must weaken '+kind)
        m.hp=.39*m.max
      }
      test(G.pets.ready(m),kind+' '+G.pets.why(m))
      press('tame')
      const info=[m.state,G.tame.flying[0]?.m.kind,G.player.busy(),G.p.toArray(),m.pos.toArray(),G.aim.toArray(),G.pets.hint()]
      fps(42)
      test(G.tame.m===m,'bait '+kind+JSON.stringify([info,m.state,G.tame.m?.kind,G.pets.why(m),document.querySelector('#toast').innerText]))
      approach(m.pos.x,m.pos.z,m.r+1.68)
      for(let i=0;i<2400&&G.tame.m;i++){
        if(!G.tame.mood)hold('use')
        else if(G.input.held.has('use'))lift('use')
        fps(1)
      }
      G.input.held.clear()
      const q=G.save.pets.at(-1)
      test(q?.kind===kind&&!G.save.tameTrail,'adoption '+kind)
      G.pets.rest(q)
      return kind+' encountered, baited and adopted with '+q.bond+' bond'
    },kind))
  }
  for(const kind of kinds){
    await boot('&'+kind)
    await page.evaluate(kind=>{
      window.m=G.player.mount
      test(m?.kind===kind,'practice '+kind)
      fps(65);draw()
      window.sock=()=>m.tack.getWorldPosition(new T.Vector3()).distanceTo(G.hero.root.position)
      const mesh=m.body.body.getObjectByProperty('isSkinnedMesh',true)
      const expected=['ray','moth'].includes(kind)?9:35
      test(mesh.skeleton.bones.length===expected&&m.anchor.parent.isBone,'riding skeleton')
      if(expected===35)test(m.anchor.parent.name==='Rider','native rider joint')
      m.body.body.traverse(o=>{
        if(!o.isSkinnedMesh)return
        const w=o.geometry.attributes.skinWeight
        for(let i=0;i<w.count;i++)test(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.01,'weights '+kind)
      })
      test(sock()<.025,'ground offset')
    },kind)
    await snap(kind+'-rest')
    console.log(await page.evaluate(()=>{
      hold('forward');hold('jump');press('jump')
      const ray=m.kind==='ray',moth=m.kind==='moth'
      const wing=m.wings[1].bone.quaternion.clone(),hips=G.hero.rig.bones.pelvis.position.clone()
      let flex=0,travel=0
      for(let i=0;i<(ray?15:248);i++){
        fps(1)
        test(sock()<.025,'offset while climbing')
        flex=Math.max(flex,wing.angleTo(m.wings[1].bone.quaternion))
        travel=Math.max(travel,hips.distanceTo(G.hero.rig.bones.pelvis.position))
      }
      test(flex>.02&&travel>.003&&m.airborne,'motion '+[flex,travel,m.airborne])
      lift('jump')
      if(moth){
        lift('forward');hold('vine');fps(65)
        const y=G.p.y,z=G.p.z
        hold('right');fps(60)
        test(m.hover&&Math.abs(G.p.y-y)<.08&&Math.abs(G.p.z-z)<.1&&G.velocity.x>3,'hover and strafe')
        G.stats.health=46;m.hp=m.max*.5
        press('m2');fps(40)
        test(G.stats.health>=68&&m.hp>m.max*.6,'dew')
        const end=m.cds.dew
        fps(51);press('m2')
        test(!m.act&&m.cds.dew===end&&end>G.t,'dew cooldown')
      }else if(ray){
        hold('vine');fps(96)
        test(m.skim&&m.charge>.75&&Math.abs(G.p.y-1.15)<.32,'skim '+JSON.stringify([m.charge,G.p.toArray(),m.skim]))
      }else if(m.kind==='frost'){
        fps(85)
        const before=G.p.y,stored=m.charge
        hold('vine');fps(42)
        test(m.updraft&&G.p.y>before+4&&stored>m.charge,'updraft '+[m.charge,stored,G.p.y,before])
      }else if(m.kind==='cinder'){
        hold('vine');fps(31)
        test(m.braking&&m.charge>.5&&m.speed<5,'air brake '+m.charge)
        lift('vine');fps(17)
        test(m.spring&&m.speed>18,'launch '+m.speed)
      }else if(m.kind==='umbra'){
        const before=G.p.x
        lift('forward');hold('right');hold('vine');press('vine');fps(14)
        test(m.slip&&m.charge<.2&&G.p.x>before+4,'slip '+[m.slip,m.charge,G.p.x,before])
      }else{
        hold('low');fps(57);lift('low')
        test(m.charge>.4,'charge '+m.charge)
        hold('vine');fps(26)
        test(m.ignite&&m.speed>19,'ignition '+m.speed)
      }
      test(sock()<.025&&m.wake,'special saddle or effects')
      draw()
      return m.kind+' special · '+document.querySelector('#flight').innerText.replaceAll('\n',' ')
    }))
    await snap(kind+'-power')
    await page.evaluate(()=>{
      G.input.held.clear()
      if(m.kind==='ray'){
        const y=G.p.y;hold('jump');press('jump');fps(22)
        test(G.p.y-y>3&&m.vaultTime>0&&m.charge<.01,'water vault')
        lift('jump')
      }
      hold('forward');hold('jump');fps(m.kind==='ray'?198:96)
      lift('jump');hold('right');fps(22)
      test(Math.abs(m.motion.bank)>.12,'bank '+m.motion.bank)
      draw()
    })
    await snap(kind+'-bank')
    await page.evaluate(()=>{
      G.input.held.clear()
      fps(55)
      for(const key of m.kind==='moth'?['light','m1']:['light','m1','m2']){
        press(key)
        test(!!m.act,'ability '+key)
        if(m.kind==='umbra'&&key==='m1'){
          const {tx,tz}=m.act
          test(Number.isFinite(tx+tz)&&m.clearance>5,'aerial target')
          const target=G.beastsys.spawn('golem',tx,tz)
          target.frozen=G.t+4
          fps(65)
          test(target.hp<target.max&&target.slow>G.t,'nightfall hit from altitude')
          G.beastsys.drop(target)
          fps(94)
        }else fps(159)
      }
      G.save.settings.calm=true;fps(2)
      test(!m.wake.points.visible,'reduced motion')
      hold('low');fps(350);lift('low');fps(45)
      test(!m.airborne&&m.motion.air<.01&&sock()<.025,'landing')
      if(m.kind==='cinder'||m.kind==='ray'){
        const target=G.beastsys.spawn('golem',m.pos.x+3,m.pos.z)
        target.frozen=G.t+2
        press('m2');fps(40)
        test(target.hp<target.max&&target.push.length()>.2,'ring knockback')
        G.beastsys.drop(target)
        fps(68)
      }
      press('ride');fps(55)
      test(!G.player.mount,'dismount')
      G.pets.rest(m.q)
      test(!m.wake.points.parent,'leak')
      G.saveNow()
      test(!localStorage.getItem('mirewild.ape'),'practice wrote save')
    })
  }
  assert.deepEqual(errors,[])
  console.log('All flight profiles, rigs, powers, landing and cleanup passed')
}finally{await browser.close();server.close()}
