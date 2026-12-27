// Full world, real player and rig, disposable browser profile. No saved game.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {mkdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
// With --deployed, run the same tests against the public game in an isolated
// solo session. Verify exactly what Chrome received, including imported modules.
const deployed=process.argv.includes('--deployed')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
const errors=[],shots=process.env.SHOTS
try{
  if(!deployed){
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  const base=deployed?'https://www.theswampdock.com/mirewild/':'http://127.0.0.1:'+server.address().port+'/'
  console.log('Testing',base)
  const files=['ape/archer.js','ape/contacts.js','ape/hero.js','ape/hero-motion.js','ape/swim-clip.js',
    'ape/swimming.js','ape/wild-pose.js','src/canopy.js','src/movement-fx.js','src/player.js','src/net.js']
  const modules=new Map()
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.setDefaultTimeout(deployed?180000:90000)
  p.on('pageerror',e=>errors.push(e.stack))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.text().startsWith('Motion:'))console.log(m.text())})
  p.on('response',r=>{
    if(r.status()>=400)console.log(r.status(),r.url())
    if(r.url().startsWith(base))modules.set(r.url().slice(base.length).split('?')[0],r)
  })
  await p.goto(base+'?solo&clean&hold',{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.ready)
  if(errors.length)console.log(errors)
  assert.equal(await p.evaluate(()=>window.ready),true)
  for(const name of files){
    const r=modules.get(name)
    assert(r?.ok(),name+' did not load')
    const bytes=await r.body()
    const source=readFileSync(new URL('../'+name,import.meta.url))
    console.log(name,bytes.length,createHash('sha256').update(bytes).digest('hex'))
    assert(bytes.equals(source),'different module in browser: '+name)
  }
  console.log('Passed all',files.length,'motion module comparisons')
  await p.addStyleTag({content:'#ui,#load{display:none!important}'})
  if(shots)mkdirSync(shots,{recursive:true})
  async function photo(name,x,y,z,focus=1,forward=0){
    if(!shots)return
    await p.evaluate(({x,y,z,focus,forward})=>{
      const c=G.camera,a=G.p
      c.position.set(a.x+x,a.y+y,a.z+z)
      c.lookAt(a.x,a.y+focus,a.z+forward)
      G.hero.root.visible=true
      for(let i=0;i<4;i++)G.draw(.04)
    },{x,y,z,focus,forward})
    await p.screenshot({path:shots+'/'+name+'.jpg',quality:92})
  }
  await p.evaluate(async()=>{
    const T=await import('three'),{p,hero:h,player:P,input:I}=G
    const {palmCentre,treeStep,stanceLock}=await import('./ape/contacts.js')
    const V=()=>new T.Vector3()
    window.test=(ok,label)=>{if(!ok)throw Error(label)}
    window.pose=(name)=>h.rig.bones[name].getWorldPosition(V()).sub(p)
    window.palm=side=>palmCentre(h.rig,side,V(),V())
    window.step=(n=1,dt=1/60)=>{
      for(let i=0;i<n;i++){
        I.poll(dt);G.t+=dt;P.tick(dt,G.t);I.end()
        for(const b of h.rig.list){
          test(Math.abs(b.quaternion.lengthSq()-1)<.002,'invalid '+b.name)
          test(Number.isFinite(b.position.lengthSq()),'invalid position '+b.name)
        }
      }
    }
    window.reset=(x=26,z=262,y)=>{
      I.clear();G.combat.lock=null;G.combat.reset()
      P.dead=false;P.hurt=0;P.sit=false;P.reset(x,z,0,y)
      G.stats.stamina=100;G.graceUntil=1e8
    }
    G.world.clock=.405;G.save.settings.calm=false
    for(const rate of [20,30,60,120]){
      reset()
      I.pressed.add('dodge')
      step(Math.ceil(rate*.46),1/rate)
      console.log('Motion: roll at',rate,'Hz',p.z-262)
      test(Math.abs(p.z-262-5.52)<.005,'frame independent roll')
    }
    const a=treeStep(.1,1),b=treeStep(.1+2*Math.PI*.25/1.2,1)
    test(Math.abs(a.lift-b.lift-.25)<1e-6,'linear tree hand support')
    const lock=stanceLock(),foot={x:.27,z:.25},body=new T.Group()
    lock(body,true,.01,.4,1,foot)
    body.position.set(.04,0,.06)
    lock(body,true,.1,.4,1,foot)
    test(Math.hypot(foot.x+.04-.27,foot.z+.06-.25)<1e-6,'planted boot')
    lock(body,true,.75,.4,1,foot)
    body.position.set(1,0,1)
    lock(body,true,.04,.4,1,foot)
    test(Math.hypot(foot.x-.23,foot.z-.19)<1e-6,'new foot plant')
    console.log('Motion: planted boot and release passed')
    reset()
    G.combat.lock={pos:p.clone().add(new T.Vector3(0,0,-8))}
    I.held.add('right');I.pressed.add('dodge');step(14)
    test(P.steps.quick&&P.dodge>0,'locked sidestep')
    test(Math.abs(h.root.rotation.x)<.01&&h.root.children[0].quaternion.w>.99,'no roll in sidestep')
  })
  await photo('sidestep',1.3,1.45,-2.1)
  await p.evaluate(()=>{
    step(14);test(Math.abs(G.p.x-26-5.52*.64)<.01,'sidestep length')
    reset();G.input.held.add('forward');step(35)
    const marks=G.overlay.getObjectByName('Footprints, spray and wind')
    test(marks.visible&&marks.geometry.drawRange.count<=960,'foot contacts')
  })
  await photo('stride',2.2,1.3,-1.4)
  await p.evaluate(async()=>{
    const {addSolid,removeSolid,height}=await import('./src/world.js')
    const s=addSolid({tree:{kind:'cypress',s:1},r:.82,x:26,z:260.68})
    try{
      reset(26,262,height(26,262)+.68)
      G.player.launch(3)
      G.input.held.add('jump');G.input.held.add('forward');step(24)
      test(G.player.climb&&G.p.y>height(26,262)+1.66,'climb trunk')
      const phase=G.player.climb.phase,side=phase%(Math.PI*2)<Math.PI?'l':'r'
      const y=G.hero.rig.bones['hand_'+side].getWorldPosition(G.p.clone()).y
      step(3)
      const delta=G.hero.rig.bones['hand_'+side].getWorldPosition(G.p.clone()).y-y
      test(Math.abs(delta)<.045,'stationary climbing hand')
      G.input.pressed.add('jump');step()
      test(!G.player.climb&&G.player.dy>7,'spring from bark')
    }finally{removeSolid(s)}
    reset();step(14)
    G.input.pressed.add('jump');step(12)
    G.input.pressed.add('jump');step(7)
    test(G.player.steps.bound>0&&G.overlay.getObjectByName('Footprints, spray and wind').visible,'air step')
  })
  await photo('air-step',2.95,2.01,-1.4,.68)
  await p.evaluate(()=>{
    step(55)
    test(!G.player.falling&&G.overlay.getObjectByName('Footprints, spray and wind').visible,'landing plume')
  })
  await photo('landing',2.55,1.13,-1.48,.88)
  await p.evaluate(()=>{
    reset(26,262,34);G.player.launch(-1)
    G.input.held.add('jump');G.input.held.add('forward');step(130,1/120)
    const g=G.player.pose.wild.canopy
    test(g?.kind==='glider','glider pose')
    for(const side of ['l','r']){
      const error=palm(side).distanceTo(g[side])
      console.log('Motion: glider grip',side,error)
      test(error<.065,'glider hand')
    }
    test(G.overlay.getObjectByName('Wingtip wind').visible,'wing trails')
  })
  await photo('glide',2.15,1.57,-3.55,1.58)
  await p.evaluate(()=>{
    G.save.settings.calm=true;step(28)
    test(!G.overlay.getObjectByName('Wingtip wind').visible,'calm wind')
    G.save.settings.calm=false
    reset(26,262,22);G.player.launch(0)
    G.player.swing={kind:'vine',x:27,y:31,z:256,fx:0,fz:-1,len:9.74,age:0}
    G.input.held.add('vine');step(24)
    const m=G.player.swing
    test(m&&G.p.z<262,'pendulum moves')
    const v=G.p.clone().set(m.hx,m.hy,m.hz),axis=G.p.clone().set(m.x,m.y,m.z).sub(v).normalize()
    for(const [side,sign] of [['l',1],['r',-1]]){
      const d=palm(side).distanceTo(v.clone().addScaledVector(axis,.105*sign))
      console.log('Motion: vine grip',side,d)
      test(d<.125,'vine hand')
    }
  })
  await photo('swing',2.7,1.6,-1.3,1.32)
  await p.evaluate(()=>{
    G.input.held.delete('vine');step()
    test(!G.player.swing&&G.player.dy>0,'vine release')
    reset(-100,270)
    G.input.held.add('forward')
    step(56)
    let n=0
    while((G.player.pose.wild.stroke<.46||G.player.pose.wild.stroke>.52)&&n++<90)step()
    test(G.player.swim.active&&pose('head').y>1.33,'surface breaststroke')
    test(G.overlay.getObjectByName('Footprints, spray and wind').visible,'surface wake')
    const range=pose('hand_l').distanceTo(pose('hand_r'))
    console.log('Motion: stroke span',range)
    test(range>.94,'wide pull')
    step(4)
  })
  await photo('swim',1.55,2.65,-1.96,1.31,-.21)
  await p.evaluate(()=>{
    reset(118,720)
    G.input.held.add('low');G.input.held.add('forward');step(90)
    test(G.player.swim.active&&G.player.swim.depth>1,'diving')
    test(G.overlay.getObjectByName('Footprints, spray and wind').visible,'submerged bubbles')
  })
  await photo('dive',2,1.44,-.6,1)
  await p.evaluate(()=>{
    reset();step(30)
    G.player.hurt=.46;G.player.knock(G.p.clone().set(1,0,0),.1);step(2)
    test(Math.abs(G.player.pose.hitX)>.95&&G.player.pose.hit>0,'directional hit')
    step(32);test(G.player.pose.hitX===0,'directional hit clears')
    G.player.dead=true;step(65)
    console.log('Motion: brace',pose('pelvis').toArray(),pose('hand_r').toArray(),palm('r').sub(G.p).y)
    test(pose('pelvis').y<.48&&pose('hand_r').y<.28,'braced down')
  })
  await photo('down',-1.6,1.08,-1.7,.65)
  await p.evaluate(()=>{
    G.player.dead=false;step(60)
    test(pose('pelvis').y>.88,'revive')
    G.hero.equip({hand:'bow',weapon:'fists',school:'bow',bow:'woodbow'})
    G.player.bow={aim:true,draw:1,arrow:'arrow-fire',nocked:true,pitch:.05};step(60)
    const n=G.hero.bow.localToWorld(G.hero.string.nock.clone())
    console.log('Motion: bowstring grip',n.distanceTo(palm('r')))
    test(n.distanceTo(palm('r'))<.065,'bow hand')
    test(G.overlay.getObjectByName('Footprints, spray and wind').visible,'fire arrow embers')
  })
  await photo('archery',2.1,1.7,-.74,1.41)
  await p.evaluate(()=>{
    const {player:P,hero:h}=G
    P.bow.draw=0;P.bow.nocked=false;step()
    const recoil=h.string.nock.z
    step(30)
    test(Math.abs(h.string.nock.z-recoil)>.015,'bowstring rebound')
    reset();G.hero.equip({hand:'melee',weapon:'club',school:'brawn'})
    G.input.held.add('sprint');G.input.held.add('forward');step(75)
    test(!h.staff.visible&&h.root.getObjectByName('Harness').visible,'weapon stows')
  })
  await p.waitForFunction(()=>!!G.hero.root.getObjectByName('Harness').getObjectByName('hunt-club'))
  await photo('sprint',2.9,1,1.7,.64)
  await p.evaluate(()=>{
    const h=G.hero
    G.input.clear();step(80)
    test(h.staff.visible,'weapon returns')
    reset();step(4)
    test(!G.overlay.getObjectByName('Footprints, spray and wind').visible,'particles cleared')
    G.run(60)
    test(!localStorage.getItem('mirewild.ape')&&!localStorage.getItem('mirewild.world'),'no save writes')
  })
  assert.deepEqual(errors,[])
  console.log('Passed movement, IK, water, recovery, equipment, effects and full-world draw')
}finally{await browser.close();if(server.listening)server.close()}
