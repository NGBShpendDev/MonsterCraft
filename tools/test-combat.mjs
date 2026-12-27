// Run with Node 24 and Playwright + Chromium installed. Use an isolated flat
// field, real rig, effects, controls and server. Never load a player's save.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {existsSync,rmSync} from 'node:fs'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const code=randomBytes(4).toString('hex').toUpperCase()
const file=new URL('../saves/'+code+'.json',import.meta.url)
assert(!existsSync(file))
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH})
const errors=[]
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port

  async function client(catalog=false){
    const page=await browser.newPage()
    page.on('pageerror',e=>errors.push(e.stack))
    // Keep the real import map, replacing only the full-world boot sequence.
    await page.route(base+'/src/main.js',r=>r.fulfill({contentType:'text/javascript',body:''}))
    await page.goto(base+'/?clean&hold')
    await page.evaluate(async catalog=>{
      document.getElementById('load').remove()
      // The landing guide mounts before the arena creates a player.
      document.querySelector('#ui').innerHTML='<div id="hud"></div>'
      const T=await import('three'),{createHero}=await import('./ape/hero.js'),{load,effects}=await import('./ape/scene.js')
      const {createInput}=await import('./src/input.js'),{createPlayer}=await import('./src/player.js')
      // Reproducible damage and spread without changing Three's generated IDs.
      const {N,setWorld}=await import('./src/world.js')
      setWorld(new Uint16Array(N*N).fill(12800),new Uint8Array((N-1)**2))
      const random=Math.random
      Math.random=()=>.5
      const {createCombat}=await import('./src/combat.js')
      Math.random=random
      const {createNet}=await import('./src/net.js'),{createGrowth}=await import('./src/growth.js'),{createSurvival,fresh}=await import('./src/survive.js')
      const noop=()=>{},overlay=new T.Scene(),hud=new Proxy({},{get:()=>noop})
      const enemy={kind:'gator',id:1,pos:new T.Vector3(0,0,-2),vel:new T.Vector3(),r:.6,h:2,s:{},push:new T.Vector3(),hp:1e8,threat:new Map()}
      const G=window.G={t:1,scene:new T.Scene(),overlay,camera:new T.PerspectiveCamera(),stats:{},save:fresh(),persist:noop,
        hud,ui:{},build:{active:false},garden:{resume:noop},siege:{reset:noop},world:{},fx:effects(overlay),aura:{},water:{ripple:noop},flora:{ids:new Map(),near:()=>[]},pets:{pack:()=>[],leave:noop},
        input:createInput(document.querySelector('canvas')),beastsys:{byId:new Map([[1,enemy]]),pack:()=>[],unpack:noop},foes:()=>[enemy],enemy}
      if(catalog)await (await import('./ape/arms.js')).loadArms({catalog:true})
      G.hero=await createHero(load);G.scene.add(G.hero.root)
      createNet(G);createPlayer(G);createGrowth(G);createSurvival(G);await createCombat(G)
      G.combat.lock=enemy
      G.stepFrames=(n=1)=>{for(let i=0;i<n;i++){
        const dt=1/60;G.t+=dt;G.input.poll(dt);G.combat.input(G.input);G.player.tick(dt,G.t);G.combat.tick(dt);G.fx.tick(dt);G.net.tick(dt);G.input.end()
      }}
      G.stepFrames(5)
    },catalog)
    return page
  }
  const a=await client(true)
  console.log('Isolated field ready')
  await a.mouse.click(60,60,{button:'right',delay:0})
  await a.keyboard.down('x')
  await a.evaluate(()=>G.stepFrames())
  assert(await a.evaluate(()=>G.player.guarding))
  await a.keyboard.up('x')
  await a.evaluate(()=>G.stepFrames())
  await a.evaluate(async()=>{
    const {weapons,recipes,ammo,sets,slots,gear}=await import('./src/items.js')
    const {upgrade}=await import('./src/survive.js')
    const check=(condition,what)=>{if(!condition)throw Error(what)}
    const s=G.save,C=G.combat,B=C.book
    const old={v:2,weapon:'moth',arms:['mire','ember','frost','lotus','moth','tideglass','stormbell','orrery'],bag:{fruit:4},
      schools:{staff:{xp:80,learned:[0]},sky:{xp:15},warden:{xp:20},elements:{xp:45}},robe:'silk',robes:['wanderer','silk']}
    const migrated=upgrade(old)
    check(migrated.arms.join()==='fists,woodsword,cinderblade,rimespear,boneblade,vinebow,tidespear,stormhammer,judgeblade,woodbow','old weapons')
    check(migrated.bow==='vinebow'&&migrated.vest==='moss'&&migrated.bag.fruit===4&&upgrade(migrated).bag.arrow===24,'old pack')
    check(Object.values(migrated.schools).map(x=>x.xp).join()==='80,15,20,45'&&!migrated.schools.blade.learned.length,'old XP')
    const partial=upgrade({v:2,arms:[],weapon:'orrery',robe:'ash'})
    check(partial.arms.includes(partial.weapon)&&partial.vests.includes(partial.vest),'selected gear retained')
    check(G.hero.held.empty&&s.weapon==='fists'&&!s.showArmour&&s.school==='brawn','bare start')
    const hit=options=>C.damage(G.enemy,100,options)
    check(hit({school:'brawn'})===75,'fist power')
    G.enemy.s.armour=.5
    check(hit({school:'brawn'})===75&&hit({school:'blade',weapon:'woodsword'})===53&&hit({school:'spear',weapon:'woodspear',bare:1})===104,'shell armour')
    delete G.enemy.s.armour
    check(hit({school:'magic',weapon:'judgeblade'})===80,'magic independent of weapon')
    check(G.craft(recipes.find(r=>r.id==='arrow'))&&G.count('arrow')===8&&s.bag.wood===7&&s.bag.fibre===6,'wood arrows')
    check(G.forge('weapon','woodbow')&&s.school==='bow','hand crafting')
    check(!G.forge('weapon','woodbow')&&s.arms.length===2,'duplicate weapon')
    Object.assign(s.bag,weapons.ironsword.cost);s.coins=1000
    check(!G.forge('weapon','ironsword'),'missing bench')
    G.stationNear=()=>true
    for(const id of ammo){
      const recipe=recipes.find(r=>r.id===id),before=G.count(id)
      Object.assign(s.bag,recipe.cost)
      check(G.craft(recipe)&&G.count(id)===before+recipe.n,'craft '+id)
      s.bag[id]=100
    }
    for(const id of Object.keys(weapons)){
      const w=weapons[id]
      if(s.arms.includes(id))G.wield(id)
      else{Object.assign(s.bag,w.cost);s.coins=1000;check(G.forge('weapon',id),'forge '+id)}
      check(G.hero.held[s.hand==='bow'?'bow':'weapon']===id&&s.school===w.school,'equip '+id)
      G.stepFrames(3)
      const before=G.enemy.hp
      G.input.pressed.add('light');G.stepFrames(60)
      check(G.enemy.hp<before,id+' attack')
    }
    for(const set of Object.keys(sets)){
      for(const slot of slots){
        const id=set+'-'+slot
        Object.assign(s.bag,gear[id].cost);s.coins=1000
        check(G.forge('gear',id)&&s.gear[slot]===id,'gear '+id)
      }
      const defence=G.stats.armour
      G.showArmour(true);G.stepFrames(2);G.showArmour(false)
      check(defence>0&&G.stats.armour===defence,set+' visibility')
    }
    s.gear={};G.refresh()
    for(const id of C.schools){
      const record=id==='magic'?s.skills.magic:s.schools[id]
      record.xp=50000
      for(let i=0;i<20;i++)check(C.train(id,i)&&B.has(id,i),id+' train '+i)
      check(!C.train(id,0)&&B.points(id)===0,id+' talents')
      check(C.equip(id),id+' switch')
      for(const i of [0,1,2,3,4,5,18,19]){
        if(i>=5){B.equip(id,i===5?null:i);C.charge[id]=100}
        G.player.reset(0,0);G.stepFrames(3)
        G.stats.stamina=100;G.stats.mana=100;G.stats.health=50
        const key=i>=5?'ult':i?'m'+i:'light',before=G.enemy.hp
        G.input.pressed.add(key)
        if(id==='bow'&&!i){G.input.held.add(key);G.stepFrames(48);check(C.draw===1&&G.player.sight>.4,'quick nock');G.input.held.delete(key)}
        G.stepFrames(200)
        if(id==='brawn'&&i===4)check(G.stats.health===65&&G.buff('cry'),'war cry')
        else check(G.enemy.hp<before,id+' move '+i+' missed')
        check(G.p.toArray().every(Number.isFinite),id+' movement')
      }
      check(B.refund(id)&&B.points(id)===20,id+' refund')
    }
  })
  console.log('Passed save migration, crafting, weapon attacks, shell armour, gear sets, all 100 talents, 30 moves and 10 finisher variants')
  await a.evaluate(()=>{
    G.player.reset(0,0)
    G.wield('woodbow')
    G.save.arrow='arrow'
    G.buffs.cry=0
    G.stepFrames(5)
    G.enemy.pos.z=-12
    G.enemy.hp=10000
  })
  await a.mouse.move(80,60)
  await a.mouse.down()
  await a.mouse.up()
  await a.evaluate(()=>G.stepFrames(60))
  const snap=await a.evaluate(()=>10000-G.enemy.hp)
  await a.mouse.down()
  await a.evaluate(()=>G.stepFrames(60))
  assert.equal(await a.evaluate(()=>G.combat.draw),1)
  await a.mouse.up()
  await a.evaluate(()=>G.stepFrames(60))
  const full=await a.evaluate(()=>10000-G.enemy.hp)-snap
  assert(snap>0&&Math.abs(snap/full-.42)<.03,JSON.stringify({snap,full}))
  await a.keyboard.press('x')
  await a.evaluate(()=>G.stepFrames())
  assert.equal(await a.evaluate(()=>G.save.arrow),'arrow-bone')
  await a.keyboard.press('g')
  await a.evaluate(()=>G.stepFrames())
  assert.equal(await a.evaluate(()=>G.save.school),'magic')
  await a.keyboard.press('g')
  await a.evaluate(()=>G.stepFrames())
  assert.equal(await a.evaluate(()=>G.save.hand),'melee')
  await a.mouse.down({button:'right'})
  await a.evaluate(()=>G.stepFrames())
  assert(await a.evaluate(()=>G.player.guarding&&G.combat.block(undefined,15)))
  await a.mouse.up({button:'right'})
  await a.evaluate(()=>{
    const C=G.combat
    G.stepFrames();G.wield('woodsword');G.save.schools.blade.xp=0;G.enemy.pos.z=-2
    const hit=(key='light')=>{const before=G.enemy.hp;G.input.pressed.add(key);G.stepFrames(45);return before-G.enemy.hp}
    const single=hit('m2')
    G.stepFrames(200)
    hit();hit()
    const combo=C.combo,doubled=hit('m2')
    if(combo!==2||Math.abs(doubled-single*2)>1||C.combo!==0)throw Error('doubled Whirl '+[combo,single,doubled,C.combo])
    G.wield('woodbow');G.save.bag['arrow-bone']=1
    if(hit('m1')||G.count('arrow-bone')!==1)throw Error('Fan needs three arrows')
  })
  console.log('Passed mouse, keyboard, draw scaling, guard, combos and ammunition', {snap,full})
  const others=await Promise.all([client(),client(),client()])
  for(const [index,p] of [a,...others].entries()){
    await p.evaluate(async({code,index})=>{
      // Keep the real socket and client, with a handle to force one dropout.
      window.WebSocket=class extends WebSocket{
        constructor(...args){super(...args);window.testSocket=this}
      }
      const {createWorldState}=await import('./src/world-state.js')
      const {dig,height}=await import('./src/world.js')
      G.folk={recast(){}}
      G.flora.refresh=()=>{}
      G.build={list:new Map(),place(o){this.list.set(o.id,o)},remove(id){this.list.delete(id)},digAt:dig}
      G.height=height
      createWorldState(G,await G.net.join({code,create:index===0}))
      G.net.start()
    },{code,index})
  }
  for(const p of [a,...others]){
    await p.waitForFunction(()=>G.net.peers.size===3&&[...G.net.peers.values()].every(q=>q.hero))
    await p.evaluate(()=>G.stepFrames(6))
  }
  await a.evaluate(()=>{
    G.save.arrow='arrow-iron'
    G.stepFrames(10)
    G.input.pressed.add('light')
    G.stepFrames(5)
  })
  for(const p of others){
    await p.waitForFunction(()=>G.net.peers.get(1)?.act?.shot,null,{timeout:3000})
    const shot=await p.evaluate(()=>{
      G.stepFrames(6)
      const q=G.net.peers.get(1)
      return [q.hero.held.bow,q.act.kind,G.arrows.flying[0]?.kind,!!G.arrows.flying[0]?.show]
    })
    assert.deepEqual(shot,['woodbow','arrow-iron','arrow-iron',true])
  }

  // Exercise both the original 26-slot frame and the optional pose payload.
  await a.evaluate(()=>{
    G.combat.reset()
    G.combat.lock=null
    G.player.reset(0,0,0,33)
    G.player.launch(-1)
    G.input.held.add('jump')
    G.input.held.add('forward')
    G.stepFrames(57)
    if(!G.player.glide)throw Error('host glide')
  })
  for(const p of others){
    await p.waitForFunction(()=>G.net.peers.get(1)?.d?.[14]===3)
    assert(await p.evaluate(()=>{
      G.stepFrames(33)
      const q=G.net.peers.get(1)
      return q.d.length===36&&q.gear?.sail.root.visible&&q.hero.rig.list.every(b=>Number.isFinite(b.quaternion.w))
    }))
  }
  await a.evaluate(()=>{
    G.input.clear()
    G.input.held.add('vine')
    G.player.swing={kind:'vine',x:1,y:39,z:-9,fx:0,fz:-1,len:12,age:0}
    G.stepFrames(10)
  })
  for(const p of others){
    await p.waitForFunction(()=>G.net.peers.get(1)?.d?.[14]===2)
    assert(await p.evaluate(()=>{
      G.stepFrames(30)
      const q=G.net.peers.get(1)
      return q.gear?.group.visible&&!q.gear.sail.root.visible&&q.hero.rig.list.every(b=>Number.isFinite(b.quaternion.w))&&q.d[29]===39
    }))
  }
  await a.evaluate(()=>{
    G.input.clear();G.player.reset(0,0);G.player.dead=true;G.stepFrames(7)
  })
  for(const p of others){
    await p.waitForFunction(()=>G.net.peers.get(1)?.dead)
    assert(await p.evaluate(()=>{
      G.stepFrames(62)
      const q=G.net.peers.get(1)
      return !q.gear.group.visible&&q.hero.rig.bones.pelvis.position.y<.5
    }))
  }
  await a.evaluate(()=>{
    G.net.send('me',{d:[0,0,0,0,100,0,0,1,1,2,0,0,0,0,2,0,0,'','blade',0,0,1,0,0,0,0]})
  })
  for(const p of others){
    await p.waitForFunction(()=>G.net.peers.get(1)?.d?.length===26)
    assert(await p.evaluate(()=>{
      G.stepFrames(30)
      const q=G.net.peers.get(1)
      return !q.dead&&q.hero.rig.list.every(b=>Number.isFinite(b.quaternion.w))
    }))
  }
  console.log('Passed peer rigs, gliders, vines, downed players and older movement packets')
  await a.close()
  await others[0].waitForFunction(()=>G.net.auth&&G.net.peers.size===2)
  console.log('Passed four clients, remote arrows and host migration')
  const [host,guest]=others
  await host.evaluate(()=>{
    G.world.op({k:'dig',x:1,z:1,r:2,a:-.4})
    G.world.op({k:'build',o:{id:'first',k:'wall',x:1,y:0,z:1,r:0}})
  })
  await guest.waitForFunction(()=>G.build.list.has('first'))
  await guest.evaluate(()=>window.testSocket.close())
  await guest.waitForFunction(()=>G.net.reconnecting&&!G.net.online)
  await host.waitForFunction(()=>G.net.peers.size===1)
  await host.evaluate(()=>{
    G.world.op({k:'unbuild',id:'first'})
    G.world.op({k:'build',o:{id:'second',k:'floor',x:2,y:0,z:1,r:0}})
    G.world.op({k:'dig',x:1,z:1,r:2,a:-.4})
    G.world.op({k:'pvp',on:true})
  })
  await guest.waitForFunction(()=>G.net.online&&!G.net.reconnecting&&G.net.peers.size===2,null,{timeout:5000})
  assert.deepEqual(await guest.evaluate(()=>[G.net.auth,G.net.host,[...G.build.list.keys()],G.world.pvp,Math.round(G.height(1,1)*10)]),
    [false,2,['second'],true,-8])
  await host.evaluate(()=>G.world.op({k:'pvp',on:false}))
  await guest.waitForFunction(()=>!G.world.pvp)
  console.log('Passed reconnection with missed building, terrain and friendly fire changes')
  const inherited=await host.evaluate(async()=>{
    const {createBeasts}=await import('./src/beasts.js')
    const B=createBeasts(G),den=B.boss.get('toad')
    G.p.set(den.x+5,0,den.z)
    B.unpack([[1000011,'toad',den.x+2,den.z,0,500,1500,'idle',0,0,1,'toad',['head'],0]])
    B.tick(1/60)
    return [B.list.filter(m=>m.spot==='toad').length,den.m.id,den.m.hp,den.m.partHp.head]
  })
  assert.deepEqual(inherited,[1,1000011,500,0])
  console.log('Passed inherited boss health and broken armour without duplicate spawns')
}finally{
  await browser.close()
  if(server.listening)await new Promise(done=>server.close(done))
  if(existsSync(file))rmSync(file)
}
assert.deepEqual(errors,[])
