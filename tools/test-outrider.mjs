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
  p.setDefaultTimeout(40000)
  const go=async()=>{
    await p.goto(base+'?solo&hold',{waitUntil:'domcontentloaded',timeout:90000})
    await p.waitForFunction(()=>window.ready,null,{timeout:150000})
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
  const button=(k,v)=>p.locator('#menu [data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]')).first()
  const click=(k,v)=>button(k,v).click()
  const shot=async(name,keep=false)=>{
    if(!dir)return
    if(!keep)await p.mouse.move(6,6)
    await p.evaluate(()=>step(3))
    await p.waitForTimeout(650)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  }
  const expect=async(fn,name)=>assert.ok(await p.evaluate(fn),name)
  const face=async name=>{
    await p.waitForFunction(()=>{
      step(2)
      const canvas=q('#menu canvas[data-live]')
      return canvas&&canvas.clientWidth>160&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(i=>i>70)
    },null,{timeout:85000})
    await shot(name)
  }
  await p.addInitScript(()=>{
    const p=HTMLCanvasElement.prototype
    window.sizes=[]
    for(const key of ['width','height']){
      const descriptor=Object.getOwnPropertyDescriptor(p,key)
      Object.defineProperty(p,key,{...descriptor,set(v){
        if(this.id==='view'||this.dataset.probe)sizes.push([this.id||'study',key,this[key],v])
        return descriptor.set.call(this,v)
      }})
    }
    window.loads=[]
    new PerformanceObserver(list=>loads.push(...list.getEntries().map(x=>Math.round(x.duration)))).observe({type:'longtask',buffered:true})
  })
  await go()
  const profile=await p.evaluate(()=>{
    const gl=G.gfx.renderer.getContext()
    const r={boot:Math.round(performance.now()),tasks:loads.length,peak:Math.max(...loads,0)}
    const pixel=()=>{const b=new Uint8Array(4);gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);return [...b]}
    G.draw(.016)
    r.before=pixel();sizes.length=0
    for(let i=0;i<165;i++)G.gfx.pace(65)
    r.after=pixel();r.scale=G.gfx.size;r.writes=sizes.slice()
    G.draw(.016);r.restored=pixel();r.next=G.gfx.size
    G.ui.open('beasts')
    return r
  })
  console.log('Adaptive render',JSON.stringify(profile))
  assert.deepEqual(profile.after,profile.before,'dynamic resolution must preserve the last completed frame')
  assert.equal(profile.writes.length,0)
  assert.ok(profile.next[0]<profile.scale[0])
  await face('first')
  const changes=await p.evaluate(()=>{
    const cv=q('#menu canvas[data-live]')
    window.sizes.length=0
    const wr=WebGL2RenderingContext.prototype.drawElements
    WebGL2RenderingContext.prototype.drawElements=function(...args){if(!this.canvas.id&&this.canvas.width===cv.width)this.canvas.dataset.probe='true';return wr.apply(this,args)}
    step(10)
    WebGL2RenderingContext.prototype.drawElements=wr
    return sizes.filter(s=>s[0]==='study').length
  })
  assert.equal(changes,0,'portrait framebuffer churn')
  await click('tameMethod','patient')
  await expect(()=>Number(q('.bell-drill').dataset.span)>1.2,'training window')
  await click('btab','ride');await click('rideStag')
  await face('guide')
  await click('tameMethod','bold')
  await expect(()=>Math.abs(Number(q('.bell-drill').dataset.span)-.675)<1e-4,'short bell')
  await click('tameMethod','patient')
  await p.evaluate(()=>{
    G.ui.close();G.graceUntil=1e6;G.world.clock=.365
    G.player.reset(26,262,0);G.velocity.setScalar(0);step(4)
    window.stag=G.beastsys.spawn('stag',26,258.8,{yaw:Math.PI,tint:2})
    stag.frozen=G.t+20
    // Give the practice encounter enough time to exercise a saved miss.
    stag.lvl=12
    G.save.bag['bait-sweet']=3
    window.hit=k=>{G.input.pressed.add(k);step()}
    window.hold=k=>{G.input.pressed.add(k);G.input.held.add(k);step()}
    window.lift=k=>{G.input.held.delete(k);G.input.released.add(k);step()}
    step(4);hit('tame');step(42)
    check(G.tame.method==='patient','tame setting')
    hold('use')
    const t=G.tame
    for(let i=0;t.m&&t.precise<2&&i<750;i++){
      if(t.mood===1&&t.hold){
        check(t.span>1.2,'real warning time');lift('use')
      }else if(t.mood===0&&!t.hold)hold('use')
      else step()
    }
    check(t.shield&&t.precise===2,'earned a shield')
    G.draw(.05)
  })
  await shot('shield')
  await p.evaluate(()=>{
    const t=G.tame
    for(let i=0;t.m&&t.shield&&i<420;i++){
      if(t.mood===0&&!t.hold)hold('use')
      else step()
    }
    check(!t.shield&&!t.miss&&t.lock,'one mistake shielded')
    lift('use')
    for(let i=0;t.m&&i<1800;i++){
      if(t.mood===0&&!t.hold)hold('use')
      else if(t.mood&&t.hold)lift('use')
      else step()
    }
    G.input.held.clear()
    check(G.save.pets.length===1,'tamed')
    step(10)
    const a=G.save.pets[0]
    a.name='Lark';G.save.bag.saddle=1;G.pets.bond(a,30)
    G.save.pets.push({...a,kind:'moth',id:'test-moth',tint:0,name:'Vesper'})
    G.ui.open('beasts')
  })
  await click('btab','ride')
  await face('travel')
  await click('ridePick','test-moth')
  await click('rideTab','battle')
  await click('rideMove','2')
  await click('rideCall','bloom')
  await expect(()=>q('[data-live]').dataset.move!=='0'&&G.save.pets[1].call==='bloom','Dew preview and equipped healing')
  await face('battle')
  for(const [width,height] of [[1280,720],[844,390],[390,844],[320,690]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>{
      step(3)
      for(const e of document.querySelectorAll('.ride-notes,.rider-tabs,.ride-move,.call-banner,.ride-keys,.den-top,.beast-book')){
        check(e.scrollWidth<=e.clientWidth+2,e.className+' overflow at '+innerWidth+' '+e.scrollWidth+' / '+e.clientWidth)
      }
    })
    if(width===390){await button('rideCall','bloom').scrollIntoViewIfNeeded();await shot('phone')}
  }
  await p.setViewportSize({width:1440,height:900})
  await click('ridePick',await p.evaluate(()=>G.save.pets[0].id))
  await click('rideCall','surge');await click('petRide')
  await p.evaluate(()=>{
    step(45)
    const e=G.player.mount
    check(e?.q.name==='Lark','mount')
    window.mount=e
    window.spawn=(kind,x,z)=>{
      const m=G.beastsys.spawn(kind,G.p.x+x,G.p.z+z,{yaw:Math.PI})
      m.hp=m.max=1200;m.frozen=G.t+90
      return m
    }
    window.foe=spawn('gator',0,-3)
    window.safe=spawn('stag',1,-3)
    G.pets.track('stag')
    G.graceUntil=0;step(5)
    hit('lock');check(G.combat.lock===foe,'lock skips trail')
    hold('guard')
    const hp=G.stats.health,h=e.hp
    G.hurt(25,'bite',{beast:foe,from:foe.pos})
    check(e.saddle.charge===40&&hp===G.stats.health&&h===e.hp,'perfect brace')
    step(30);G.hurt(25,'bite',{beast:foe,from:foe.pos})
    check(h-e.hp>0&&h-e.hp<10&&G.stats.health<hp,'late guard mitigates both')
    lift('guard')
    G.player.iframes=0
    hold('right');hit('dodge')
    const t=e.saddle.dashAt
    check(G.player.iframes>0&&G.t-t<.05,'dash')
    hit('dodge');check(t===e.saddle.dashAt,'dash cooldown')
    lift('right');step(24)
    foe.pos.copy(G.p);foe.pos.z-=3
    const before=foe.hp
    hit('light');step(65)
    check(foe.hp<before&&e.saddle.charge>=65,'mounted attack earns resolve '+foe.hp+' '+e.saddle.charge)
    const attack=e.s.moves[0]
    for(let i=0;i<2;i++){step(41);G.pets.missile(e,foe,attack)}
    check(e.saddle.charge===100,'resolve cap')
    G.draw(.06)
  })
  await shot('resolve')
  await p.evaluate(()=>{
    const before=foe.hp,hp=safe.hp
    hit('ult');check(mount.act?.call==='surge'&&mount.saddle.charge===0,'call')
    step(50);check(foe.hp<before&&safe.hp===hp,'shockwave and tame protection')
    G.draw(.06)
  })
  await shot('shockwave')
  await p.evaluate(()=>{
    G.ui.open('beasts')
    q('[data-do=btab][data-v=ride]').click()
  })
  await click('rideTab','battle');await click('rideCall','bloom')
  await p.evaluate(()=>{
    G.ui.close();step(66)
    mount.hp=mount.max*.5;G.stats.health=G.stats.maxHealth*.5
    mount.saddle.charge=100
    const before=foe.hp
    hit('ult');step(60)
    check(foe.hp===before&&mount.hp>=mount.max*.74&&G.stats.health>=G.stats.maxHealth*.74,'healing call')
    G.pets.dismount();step(35)
    check(!mount.saddle,'ride state cleared')
    G.saveNow()
  })
  await go()
  await expect(()=>G.save.pets.every(e=>e.call==='bloom')&&G.save.tameMethod==='patient','preferences restored')
  console.log('PASS frame preservation, preview reuse, approach, trust shield, guard, dash, lock, attacks, resolve, both calls, mobile layout and reload')
  assert.deepEqual(errors,[])
}catch(error){
  console.log(error.message)
  if(process.env.SHOTS)await browser.contexts()[0]?.pages()[0]?.screenshot({path:process.env.SHOTS+'/error.jpg'})
  throw error
}finally{await browser.close();if(server.listening)server.close()}
