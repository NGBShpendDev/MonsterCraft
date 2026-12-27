// Four real WebSocket clients, four temporary browser profiles. No player saves.
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {createRequire} from 'node:module'
import {existsSync,mkdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {server} from '../serve.js'

const {chromium}=createRequire(import.meta.url)('playwright')
const shots=process.env.SHOTS
if(shots)mkdirSync(shots,{recursive:true})
const code=randomBytes(4).toString('hex').toUpperCase()
const save=new URL('../saves/'+code+'.json',import.meta.url)
assert(!existsSync(save))
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader','--mute-audio']})
const errors=[],pages=[]
const all=fn=>Promise.all(pages.map(fn))
const profiles=[
  {width:1280,height:720},{width:1060,height:680},
  {width:844,height:390},{width:390,height:844}
]
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/'
  for(const [i,viewport] of profiles.entries()){
    const page=await browser.newPage({viewport,hasTouch:i>=2,isMobile:i>=2,reducedMotion:i===3?'reduce':'no-preference'})
    pages.push(page)
    page.on('pageerror',e=>errors.push([i,e.message]))
    page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push([i,m.text().slice(-220)])})
    await page.route(/^https?:\/\//,route=>route.request().url().startsWith(base)?route.continue():route.abort())
  }
  await all(async p=>{
    await p.goto(base+'?clean&hold',{waitUntil:'domcontentloaded',timeout:120000})
    await p.waitForFunction(()=>window.ready,null,{timeout:150000})
    assert.equal(await p.evaluate(()=>window.ready),true)
  })
  for(const [i,page] of pages.entries()){
    await page.evaluate(async({i,code})=>{
      G.input.grab=()=>{}
      G.save.name='Player '+(i+1)
      G.save.settings.guidance=false
      G.save.settings.calm=false
      await G.play({code,create:i===0})
      G.ui.ready()
      G.graceUntil=1e7
    },{i,code})
  }
  await all(p=>p.waitForFunction(()=>G.net.peers.size===3&&[...G.net.peers.values()].every(q=>q.hero)))
  await all(p=>p.evaluate(()=>G.run(12)))
  await all(p=>p.waitForFunction(()=>[...G.net.peers.values()].every(q=>q.d)))
  const initial=await all(p=>p.evaluate(()=>[G.net.pid,G.save.coins]))
  const costs=await pages[0].evaluate(()=>[1,2,3,4,5].map(n=>G.need(n)))
  const need=level=>costs[level-1]
  const host=initial[0][0]
  assert.equal(new Set(initial.map(([id])=>id)).size,4)
  console.log('Connected four independent players')

  async function award(amounts,levels){
    await all((p,i)=>p.evaluate(n=>{
      if(n)G.xp(n,'hunter')
      G.run(22)
    },amounts[i]))
    // Wait for real appearance packets to reach the other browsers first.
    await all(p=>p.waitForFunction(ranks=>[...G.net.peers.values()].every(q=>q.look.level===ranks[q.id]),
      Object.fromEntries(initial.map(([id],i)=>[id,levels[i]]))))
    await all(p=>p.evaluate(()=>G.run(10)))
  }
  async function verify(expected){
    const actual=await all(p=>p.evaluate(()=>{
      const q=s=>document.querySelector(s)
      const {pid,auth,online,host,peers}=G.net
      const {xp,level,perkPts,coins}=G.save
      const rail=q('.xp-meter')
      const active=G.overlay.children.filter(o=>o.name==='Rank bloom'&&o.visible)
      return {
        party:[pid,auth,online,host,peers.size],
        rewards:[level,xp,perkPts,coins],
        feedback:[!q('.xp-gain').hidden,!q('#hud .rank-event').hidden,active.length],
        meter:[Number(rail.getAttribute('aria-valuenow')),Number(rail.getAttribute('aria-valuemax'))],
        saved:[localStorage.getItem('mirewild.ape'),localStorage.getItem('mirewild.world')]
      }
    }))
    for(const [i,[level,xp,points,coins,gain,rank,fx]] of expected.entries()){
      const [id,money]=initial[i]
      assert.deepEqual(actual[i],{party:[id,i===0,true,host,3],rewards:[level,xp,points,money+coins],
        feedback:[gain,rank,fx],meter:[xp,need(level)],saved:[null,null]},'player '+(i+1))
    }
  }
  const idle=[1,0,0,0,false,false,0]
  await award([need(1),0,0,0],[2,1,1,1])
  await verify([[2,0,1,0,true,true,1],idle,idle,idle])
  console.log('One promotion stayed on the host')
  await all(p=>p.evaluate(()=>G.run(245)))
  const third=need(1)+need(2)
  await award([6,17,third+7,third+need(3)+need(4)+12],[2,1,3,5])
  const rewards=[[2,6,1,0,true,false,1],[1,17,0,0,true,false,1],[3,7,2,0,true,true,1],[5,12,5,80,true,true,0]]
  await verify(rewards)
  console.log('Independent concurrent awards, milestones and reduced motion passed')
  const problems=[]
  for(const [i,p] of pages.entries()){
    await p.evaluate(()=>Promise.all(document.querySelector('#hud .xp-notes').getAnimations({subtree:true})
      .filter(a=>a.effect.getComputedTiming().endTime<500).map(a=>a.finished.catch(()=>{}))))
    if(shots)await p.screenshot({path:join(shots,'party-'+(i+1)+'.jpg'),quality:90})
    if(i<2)continue
    const small=i===2?{width:667,height:375}:{width:375,height:667}
    for(const [viewport,mirror] of [[profiles[i],false],[small,false],[small,true]]){
      if(viewport!==profiles[i]){
        await p.setViewportSize(viewport)
        await p.evaluate(async mirror=>{
          await new Promise(requestAnimationFrame)
          G.save.settings.touchLeft=mirror
          G.run(10)
          await new Promise(requestAnimationFrame)
          G.draw(1/60)
        },mirror)
        await p.evaluate(()=>Promise.all(document.querySelector('#hud .xp-notes').getAnimations({subtree:true})
          .filter(a=>a.effect.getComputedTiming().endTime<500).map(a=>a.finished.catch(()=>{}))))
        if(shots)await p.screenshot({path:join(shots,'compact-'+(i+1)+(mirror?'-left':'')+'.jpg'),quality:90})
      }
      const issues=await p.evaluate(mirror=>{
        const issues=[]
        const box=e=>e.getBoundingClientRect()
        const layer=document.querySelector('#touch-play')
        const controls=[...layer.querySelectorAll('button,.tc-stick')].filter(c=>box(c).width>0)
        if(!G.input.touch||!controls.length)issues.push('inactive controls')
        if(layer.classList.contains('mirror')!==mirror)issues.push('incorrect handedness')
        for(const s of ['.xp-meter','.xp-gain','.xp-note','#hud .rank-event']){
          const r=box(document.querySelector(s))
          if(!r.width||!r.height||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)
            issues.push([s,'bounds',r.toJSON()])
          for(const c of controls){
            const b=box(c)
            if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>2&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>2)
              issues.push([s,'overlaps',c.className])
          }
        }
        return issues
      },mirror)
      if(issues.length)problems.push([viewport,mirror,issues])
    }
    await p.locator('#touch-play .tc-jump').tap({timeout:6000})
    assert.equal(await p.evaluate(()=>G.input.hit('jump')),true,'Jump during the rank reveal')
  }
  await all(p=>p.evaluate(()=>G.run(360)))
  await verify(rewards.map(row=>[...row.slice(0,4),false,false,0]))
  assert.deepEqual(errors,[])
  assert.deepEqual(problems,[])
  console.log('Touch controls clear in portrait and landscape. Temporary effects retired with the same host.')
}finally{
  await browser.close()
  if(server.listening)await new Promise(resolve=>server.close(resolve))
  if(existsSync(save))rmSync(save)
}
