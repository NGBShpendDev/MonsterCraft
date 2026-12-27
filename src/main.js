import {frameClock} from './palm-rules.js'
import {phone,defaultQuality} from './phone-profile.js'
import {emptyStart,saveSlots} from './expedition.js'
import {liveRun} from './live-run.js'
import {createHelpers} from './helpers.js'
import {watchRun} from './autoplay.js'
import * as T from 'three'
import {skies} from './sky.js'
import {createParty} from './party.js'
import {createGarden} from './garden.js'
import {createRiver} from './river-log.js'
import {createTrails} from './trails.js'
import {createGraphics} from './gfx.js'
import {regionalWeather} from './region-weather.js'
import {createWildlife} from './wildlife.js'
import {passes} from './frontier.js'
import {loadWorld,height} from './world.js'
import {createTerrain} from './terrain.js'
import {createWater} from './water.js'
import {createFlora,loadFlora,treesNear} from './flora.js'
import {loadSurfaces} from './surfaces.js'
import {createHero} from '../ape/hero.js'
import {load,effects,fetchModel} from '../ape/scene.js'
import {createInput} from './input.js'
import {createPlayer} from './player.js'
import {createTown} from './town.js'
import {createFolk,cast} from './folk.js'
import {createBeasts,species} from './beasts.js'
import {createCombat} from './combat.js'
import {createGrowth} from './growth.js'
import {createPets,tames} from './pets.js'
import {createSurvival,fresh,upgrade,lookOf} from './survive.js'
import {createSiege} from './siege-table.js'
import {homeGames} from './home-games.js'
import {visitHome} from './home-life.js'
import {homeModels} from './home-art.js'
import {createBuild} from './build.js'
import {createWorldState,freshWorld} from './world-state.js'
import {createNet} from './net.js'
import {createUI} from './ui.js'
import {createAmbience} from './ambience.js'
import {start,settlementAt} from './layout.js'
const G=window.G={t:0,night:0,rain:0,gloom:0,danger:0,graceUntil:0,talking:null,playing:false,bonus:{},buffs:{},ail:{}},q=new URLSearchParams(location.search),{hypot,min,max}=Math
if(q.has('autoplay'))q.set('solo','')
const slots=G.slots=saveSlots({getItem:k=>{try{return localStorage.getItem(k)}catch{return null}},setItem:(k,v)=>localStorage.setItem(k,v)})
// ---- saves. Characters live in this browser. Solo worlds do too.
const store={get(k){try{return JSON.parse(localStorage.getItem('mirewild.'+slots.key(k)))}catch{return null}},set(k,v){try{localStorage.setItem('mirewild.'+slots.key(k),JSON.stringify(v));return true}catch(e){G.hud?.toast('Could not save. The browser storage is full.')}}}
G.save={...fresh(),...(q.has('clean')?{}:upgrade(store.get('ape')||{v:3}))}
// Regional weather, wildlife and the renderer use the same starting budget.
if(phone)G.save.settings.quality??=defaultQuality
const practice=q.has('clean')
if(q.has('autoplay')&&!practice&&!slots.occupied())emptyStart(G.save)
G.startAutoplay=()=>{
  if(practice||G.net.code||G.net.online||!G.playing||!G.helpers?.available()||G.autoplay?.active)return false
  if(G.build.active)G.build.toggle(false)
  if(G.ui.modal)G.ui.close()
  G.autoplay=liveRun(G);G.saveNow()
  return true
}
const validCode=c=>typeof c==='string'&&/^[A-Z0-9]{4,8}$/.test(c)
const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
G.saves={
  has:()=>!!store.get('world'),
  recent(){const code=store.get('lastRoom');return validCode(code)?code:''},
  code(){
    let c=store.get('code')
    if(!validCode(c)){
      c=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%alphabet.length]).join('')
      store.set('code',c)
    }
    return c
  }
}
let dirty=false,saveAt=0
G.persist=()=>{dirty=true}
// The pack travels with the ape. Locations and beds belong to each world.
function remember(s,world){
  s.camps??={}
  s.camps[world]={pos:s.pos,spawn:s.spawn,marker:G.marker||null}
}
G.saveNow=()=>{
  if(!G.playing||q.has('clean'))return
  const s=G.save,world=G.net.code||'solo'
  s.health=G.stats.health;s.hunger=G.stats.hunger
  s.mana=G.stats.mana;s.stamina=G.stats.stamina
  s.effects={}
  for(const [key,end] of Object.entries({...G.buffs,...G.ail}))
    if(!key.endsWith('T')&&end>G.t)s.effects[key]=end-G.t
  if(!G.player.dead)s.pos={x:G.p.x,y:G.p.y,z:G.p.z,yaw:G.player.yaw,world}
  remember(s,world)
  const saved=store.set('ape',s)
  // A dropped multiplayer socket never turns its snapshot into a solo save.
  const written=saved&&(G.net.code||store.set('world',G.world))
  dirty=!written
  if(G.autoplay?.saved)G.autoplay.saved(!!written)
}
addEventListener('pagehide',()=>G.saveNow());document.addEventListener('visibilitychange',()=>document.hidden&&G.saveNow())
G.leave=()=>{
  G.home?.dismiss();G.rooms?.leave();G.saveNow();G.playing=false;G.net.leave()
  const url=new URL(location.href)
  if(G.autoplay||q.has('autoplay')){location.assign('./');return}
  url.searchParams.delete('join');url.searchParams.delete('solo')
  if(url.href===location.href)location.reload();else location.replace(url)
}
G.stats={health:100,stamina:100,maxStamina:100,hunger:90,maxHealth:100,mana:100,maxMana:100}
G.gfx=createGraphics(document.querySelector('#view'));G.scene=G.gfx.scene;G.camera=G.gfx.camera;G.overlay=G.gfx.overlay
const bar=document.querySelector('#load i'),note=document.querySelector('#load p')
let progress
if(note&&globalThis.PerformanceObserver?.supportedEntryTypes?.includes('resource')){
  // Report completed assets while a stage is waiting for several large downloads.
  let bytes=0
  const root=new URL('.',location.href).href
  progress=new PerformanceObserver(list=>{
    for(const entry of list.getEntries()){
      if(entry.name.startsWith(root)&&/\.(glb|bin|webp|gz|js)(\?|$)/.test(entry.name))bytes+=entry.encodedBodySize||0
    }
    if(bytes)note.dataset.assets=(bytes/1e6).toFixed(1)+' MB loaded'
  })
  progress.observe({type:'resource',buffered:true})
}
function step(n,t){
  if(n===100)progress?.disconnect()
  if(bar){bar.style.width=n+'%';note.textContent=t}
}
G.settings=()=>{const s=G.save.settings;G.gfx.quality(s.quality??defaultQuality);G.flora.quality.value=s.quality??defaultQuality;G.input.sensitivity=s.look||1;G.input.invert=!!s.invert}
async function boot(){
  step(6,'Raising the land');const [s,,models,foliage]=await Promise.all([loadSurfaces(),loadWorld(),homeModels(),loadFlora()])
  step(24,'Growing the swamp')
  // Share the loader's in-flight promises. Start these before terrain and
  // town assembly, without attaching actors until their normal scene step.
  // Failed reads leave the cache so the normal loader can retry them.
  const next=new Set([...cast.map(c=>c.model),'wildlife'])
  for(const name of next)fetchModel('./models/'+name+'.glb').catch(()=>{})
  await new Promise(resolve=>setTimeout(resolve,0))
  const [terrain,water,flora,hero]=await Promise.all([
    createTerrain(G.gfx,s),createWater(G.gfx),createFlora(G.gfx,s,foliage),createHero(load,lookOf(G.save))
  ])
  Object.assign(G,{terrain,water,flora});G.flora.near=treesNear
  step(48,'Opening the market');G.town=await createTown(G,s);G.overlay.userData.lit=G.scene;G.fx=effects(G.overlay)
  step(60,'Waking the ape');G.input=createInput(document.querySelector('#view'));G.siege=createSiege(G);createUI(G);createNet(G);G.input.connect(G)
  G.hero=hero;G.scene.add(G.hero.root);createPlayer(G);G.player.reset(start.x,start.z,start.yaw)
  // a soft halo sprite for sparks and spells
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.25,'#fff8');r.addColorStop(1,'#0000');g.fillStyle=r;g.fillRect(0,0,64,64);const halo=new T.CanvasTexture(c)
  G.glow=(color,size=1)=>{const o=new T.Sprite(new T.SpriteMaterial({map:halo,color:new T.Color(color).multiplyScalar(1.6),blending:T.AdditiveBlending,depthWrite:false,transparent:true}));o.scale.setScalar(size);return o}
  G.fx.dust??=(at,n=8)=>G.fx.emit(at,0x9a8a68,1.2,n)
  step(72,'Waking the beasts');createBuild(G,s,models);G.home=homeGames(G,models);G.beastsys=createBeasts(G);G.foes=()=>{const l=G.beasts.filter(m=>!m.dead);if(G.world?.pvp&&!settlementAt(G.p.x,G.p.z,0))for(const p of G.net.peers.values())if(!p.dead&&!settlementAt(p.pos.x,p.pos.z,0))l.push(p);return l}
  G.actors=()=>{const l=[];for(const m of G.beasts)if(!m.dead)l.push({pos:m.pos,solid:m.solid??m.r*.8,h:m.h});for(const p of G.net.peers.values())if(!p.dead)l.push(p);for(const e of G.pets.out)if(!e.fallen&&!e.mounted&&e.order==='stay')l.push({pos:e.pos,solid:e.r*.45,h:e.h});for(const n of G.folk.named)l.push({pos:n.pos,solid:.45,h:n.h});for(const n of G.folk.people)if(!n.asleep&&(n.d??0)<12&&Math.abs(n.x-G.p.x)<4&&Math.abs(n.z-G.p.z)<4)l.push({pos:n,solid:.32,h:1.75});return l}
  createGrowth(G);createPets(G);G.survival=createSurvival(G);await createCombat(G);G.trails=createTrails(G);G.river=createRiver(G);G.garden=createGarden(G)
  step(86,'Calling the crowd');G.folk=await createFolk(G);G.party=createParty(G);G.ambience=createAmbience(G)
  G.regionalWeather=regionalWeather(G)
  step(92,'Settling the wildlife')
  G.wildlife=await createWildlife(G).catch(err=>{console.warn('Wildlife unavailable',err)})
  G.settings();step(96,'Lighting the world')
}
G.play=async({fresh:again,code,create,pvp}={})=>{
  if(G.playing||G.net.connecting)throw Error('An adventure is already starting')
  let w
  if(code!=null||create){
    code=String(code||'').trim().toUpperCase()
    if(!validCode(code))throw Error('Enter 4 to 8 letters or numbers')
    w=await G.net.join({code,create,world:{name:'Mirewild',pvp}})
    if(!q.has('clean'))store.set('lastRoom',G.net.code)
  }else w=!again&&store.get('world')||freshWorld()
  createWorldState(G,{...freshWorld(),...w});G.net.start()
  const s=G.save,here=G.net.code||'solo'
  if(!s.camps)remember(s,validCode(s.pos?.world)?s.pos.world:'solo')
  const camp=again?null:s.camps[here]
  s.spawn=camp?.spawn||null;s.pos=camp?.pos||null
  G.marker=camp?.marker||null
  G.build.house.syncBed()
  const p=s.pos||s.spawn
  // Peer IDs increase as people leave and rejoin. Keep first spawns together.
  const post=q.has('clean')&&!G.net.code&&passes.find(p=>p.id===q.get('frontier'))
  if(post){
    G.player.reset(post.x,post.z+10,0)
    G.world.clock=.39
  }else if(q.has('lanternrest')&&q.has('clean')&&!G.net.code){
    if(q.has('interior'))G.rooms.visit()
    else if(q.has('wharf'))G.player.reset(-26,121,Math.PI,1.8)
    else G.player.reset(0,30.5,.32)
    G.world.clock=.395
  }else if(!p)G.player.reset(start.x+G.net.peers.size*1.6,start.z,start.yaw)
  else G.player.reset(p.x,p.z,p.yaw||0,p.y)
  G.graceUntil=G.t+5;G.refresh();G.playing=true;G.trails.start(again)
  if(s.health<=0)G.revive(false)
  else for(const [key,time] of Object.entries(s.effects||{})){
    if(!Number.isFinite(time)||time<=0)continue
    if(Object.hasOwn(G.ail,key))G.ail[key]=G.t+time
    else if(['power','guard','mind','stam','cry'].includes(key))G.buffs[key]=G.t+time
    if(key==='web'||key==='chill')G.player.slow=G.t+time
  }
  G.helpers=createHelpers(G)
  G.folk.recast();G.pets.sync();G.party.sync();G.persist();G.hud.gear();return true}
// ---- one step of the game
let freeze=0,dangerT=0
const paused=()=>G.playing&&!G.net.code&&!G.net.online&&G.ui.modal
function autoPause(){
  if(G.autoplay?.active){if(G.autoplay.live())G.autoplay.toggle();return}
  if(!G.playing||G.net.code||G.net.online||G.ui.modal||G.player.dead)return
  G.ui.open('settings')
}
addEventListener('blur',autoPause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause()})
G.tick=dt=>{
  G.input.poll(dt);const I=G.input
  if(G.net.reconnecting){if(G.home?.active)G.ui.close();I.end();return}
  if(!G.playing){G.ui.preview?.(dt);G.t+=dt;I.end();return}
  if(G.autoplay?.active){
    if(!G.autoplay.live()){I.clear();return}
    G.autoplay.tick(dt)
  }
  G.home.tick(dt,I)
  G.ui.tick(dt,I)
  if(paused()){
    G.player.guarding=false
    if(G.combat.drawing)G.combat.cancel()
    if(dirty)G.saveNow()
    I.end();return
  }
  G.t+=dt
  const live=!G.rooms.active&&!G.ui.modal&&!G.talking&&!G.player.dead
  if(live&&!G.player.mount)G.build.tick(dt,I);if(live&&!G.build.active){if(G.player.mount)G.pets.rideInput(I);else G.combat.input(I)}
  let d=dt;if(freeze>0){freeze-=dt;d=dt*.06}
  if(G.rooms.active)G.rooms.tick(dt,I);else G.player.tick(d,G.t)
  G.combat.tick(d);G.beastsys.tick(d);G.pets.tick(d,I);G.party.tick(d);G.fx.tick(d);freeze=max(freeze,G.combat.freeze());G.survival.tick(dt,I);G.helpers?.tick(dt);G.trails.tick(dt);G.river.tick(dt,I);G.garden.tick(dt);G.net.tick(dt)
  dangerT-=dt;if(dangerT<=0){dangerT=.4;let k=0;for(const m of G.beasts)if(!m.dead&&(m.state==='chase'||m.act)&&hypot(m.pos.x-G.p.x,m.pos.z-G.p.z)<34)k=max(k,m.boss?2:1);G.danger=k}
  if(G.build.active!==G._ba){G._ba=G.build.active;G.hud.build()}
  if(dirty&&G.t>saveAt){saveAt=G.t+4;G.saveNow()}else if(G.t>saveAt+25){saveAt=G.t;G.saveNow()}
  I.end()}
let orbit=.6
G.draw=dt=>{
  G.gfx.beginFrame()
  if(G.siege?.active)return
  G.home?.view(dt)
  if(paused()||G.autoplay?.active&&!G.autoplay.live())dt=0
  if(G.autoplay?.active)G.autoplay.view(dt)
  const c=G.camera
  if(!G.playing&&!G.hold){orbit+=dt*.012;const r=74;c.position.set(Math.sin(orbit)*r,21,Math.cos(orbit)*r);c.lookAt(Math.sin(orbit+2.6)*30,7,Math.cos(orbit+2.6)*30);G.hero.root.visible=false}
  const shot=G.field?.shot
  if(shot)G.field.frame()
  const clock=shot?.clock>=0?shot.clock:G.world?.clock??.665;G.gfx.weather(clock,min(1,(G.rain||0)*1.15+.06),G.gloom||0,G.t,G.ambience?.flash()||0,G.world?.day||1)
  G.helpers?.showWork(c)
  if(G.rooms?.active){G.folk.update(dt,c);G.rooms.draw(dt);return}
  G.regionalWeather?.()
  G.wildlife?.update(dt)
  G.rooms?.outside();G.garden.frame();G.terrain.update(c.position);G.water.update(c.position,G.rain||0);G.flora.update(c.position,[G.p,...[...G.net.peers.values()].map(p=>p.pos)],.5,G.player.mount?.t.fly?G.hero.root.position:null);c.updateMatrixWorld();const at=G.playing?G.p:c.position;G.town.update(dt,c,at,G.gfx.state.night||0)
  if(G.folk){const keep=G.p;if(!G.playing)G.p=c.position;G.folk.update(dt,c);G.p=keep}G.ambience?.tick(dt,G.t);G.gfx.render(dt,at,{underwater:c.position.y<-.05,exposure:shot?2**shot.exposure:1});G.garden.restore();G.home?.restore()}
// ---- hooks for checking the game by hand
G.run=(n,dt=1/60)=>{for(let i=0;i<n;i++)G.tick(dt);G.draw(dt)}
G.view=(x,z,h,yaw,pitch)=>{G.hold=true;const c=G.camera;c.position.set(x,max(height(x,z),0)+h,z);c.rotation.set(pitch,yaw,0,'YXZ');for(let i=0;i<4;i++)G.draw(.4)}
boot().then(async()=>{
  if(q.has('solo')){await G.play({fresh:q.has('clean')});if(q.has('clean')){
    if(q.has('house'))visitHome(G,q.get('house'))
    else if(q.has('castle'))G.build.practice()
    else if(q.has('bestiary')){
      G.practice='bestiary'
      for(const kind of Object.keys(species))G.growth.see(kind)
    }else{
      const flight=['stormwing',...Object.keys(skies)].find(k=>q.has(k))
      const mount=q.get('ride')
      if(tames[mount]?.ride)await G.pets.practice(mount)
      else if(flight||q.has('taming'))await G.pets.practice(flight)
    }
  }
  G.ui.ready();if(q.has('autoplay')){if(practice)G.autoplay=watchRun(G);else if(!G.startAutoplay())G.hud.toast('Go on foot and start autoplay from Helpers')}
  else if(G.practice==='bestiary')G.ui.open('beasts','sovereign');else if(q.has('siege'))G.siege.open();else if(q.has('garden')&&q.has('clean'))G.garden.practice()}else G.ui.title()
  G.draw(.1)
  step(100,'Ready')
  document.querySelector('#load')?.classList.add('done')
  window.ready=true;if(q.has('hold'))return
  // Reuse the last world frame beneath paused solo menus. Keep the UI,
  // character turntable, map and input live, and redraw on a resize.
  const phoneFrame=frameClock(),sceneryFrame=frameClock()
  let l=performance.now(),frozen=false,lastQuality
  addEventListener('resize',()=>{frozen=false})
  G.gfx.renderer.domElement.addEventListener('framesize',()=>{frozen=false})
  document.addEventListener('visibilitychange',()=>{frozen=false})
  ;(function frame(n){
    requestAnimationFrame(frame)
    // Keep the character preview responsive over a slower title panorama.
    // The optional battery cap uses a stable deadline even on 120 Hz screens.
    const battery=phone&&G.save.settings.touchBattery===true
    if(phone&&!phoneFrame(n,!G.playing?30:battery?30:60))return
    const ms=n-l,dt=min(.05,max(.001,ms/1000))
    l=n;const rate=G.autoplay?.speed||1;for(let i=0;i<rate;i++)G.tick(dt)
    const still=paused()&&!G.home?.active&&G.ui.page!=='garden'&&!G.field?.shot&&!G.vault?.active&&!G.siege?.active
    if((!still||!frozen||lastQuality!==G.save.settings.quality)&&
       (!phone||sceneryFrame(n,!G.playing?10:0)))G.draw(dt*rate)
    frozen=still;lastQuality=G.save.settings.quality
    if(!still&&G.playing&&G.save.settings.pace!==false&&!document.hidden)G.gfx.pace(ms,battery)
  })(l)
}).catch(e=>{console.error(e.stack);step(100,'Something went wrong: '+e.message);window.ready='error'})
