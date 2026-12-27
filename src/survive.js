// Living in the mire: gathering, carving, fishing, food, crafting, trade,
// jobs, chests, weather and the turn of the days.
import {belt,equipmentStats,potionIssue,healAmount} from './loadout.js'
import * as T from 'three'
import {advance,eligible} from './hunt-route.js'
import {items,gear,weapons,tools,recipes,loot,pieces,boards,jobsFor,price,sets,slots,isFood,ammo,schoolOf,vests} from './items.js'
import {plantsNear,pick_,trees,wood} from './flora.js'
import {height,removeSolid,normalAt} from './world.js'
import {region} from './frontier.js'
import {settlementAt,denAt,weights,settlements,dens,temple,start,biomeAt} from './layout.js'
import {wards,stamps} from './wards.js'
import {spots,chests,stations,pois} from './town.js'
import {names,cast} from './folk.js'
import {sound,fieldSound} from '../ape/foley.js'
import {species} from './beasts.js'
const {min,max,hypot,random,floor,round,abs,sin,cos,PI,ceil}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{clamp,damp,smoothstep}=T.MathUtils
export const fresh=()=>({v:3,track:{},src:{},guide:{},rested:0,mile:0,pets:[],team:[],away:false,stance:'guard',name:'Ape',level:1,xp:0,perkPts:0,perks:{},bag:{salve:3,skewer:2,fruit:2,wood:8,fibre:7,stone:4},gear:{},owned:[],hand:'melee',weapon:'fists',bow:null,arrow:'arrow',arms:['fists'],vest:'classic',vests:['classic'],showArmour:false,tool:0,coins:40,school:'brawn',schools:{},skills:{magic:{xp:0,learned:[]}},trophies:[],seals:{},jobs:[],done:[],hunt:null,quick:'salve',seen:[],stats:{},tips:{},health:100,hunger:90,pos:null,spawn:null,settings:{}})
// Saves from before the ape put its staff down. Experience moves to the nearest
// weapon and every talent point comes back.
export function upgrade(s){
  if((s.v||1)>=3)return s
  const old=s.schools||{},arms={mire:'woodsword',ember:'cinderblade',frost:'rimespear',lotus:'boneblade',moth:'vinebow',tideglass:'tidespear',stormbell:'stormhammer',orrery:'judgeblade'},coat={wanderer:'classic',silk:'moss',ash:'ember',snow:'frost',dusk:'dusk'}
  s.schools={};for(const [a,b] of [['staff','blade'],['sky','spear'],['warden','brawn'],['elements','bow']])s.schools[b]={xp:old[a]?.xp||0,learned:[]}
  const held=arms[s.weapon]||'woodsword'
  s.arms=[...new Set(['fists',...(s.arms||['mire']).map(k=>arms[k]||(weapons[k]?k:'woodsword')),held,'woodbow'])]
  const bows=s.arms.filter(k=>weapons[k].school==='bow')
  s.bow=weapons[held].school==='bow'?held:bows.sort((a,b)=>weapons[b].power-weapons[a].power)[0];s.weapon=weapons[held].school==='bow'?s.arms.filter(k=>weapons[k].school!=='bow').sort((a,b)=>weapons[b].power-weapons[a].power)[0]:held
  s.hand='melee';s.arrow='arrow';s.bag={...s.bag,arrow:(s.bag?.arrow||0)+24};s.vest=coat[s.robe]||'classic';s.vests=[...new Set(['classic',...(s.robes||[]).map(k=>coat[k]||'classic'),s.vest])];s.showArmour=false
  delete s.robe;delete s.robes;delete s.style;s.school=schoolOf(s);s.v=3;s.changed=1;return s}
export const lookOf=s=>({...(Number.isInteger(s.meebit)&&s.meebit>0&&s.meebit<=20000?{meebit:s.meebit}:{}),hand:s.hand,weapon:s.weapon,bow:s.bow||'',school:weapons[s.weapon]?.school||'brawn',gear:s.gear,armour:!!s.showArmour,vest:s.vest})
export function createSurvival(G){
  const S=G.stats,p=G.p,P=G.player
  const save=()=>G.save,K=id=>G.growth.rank(id),Mx=t=>G.growth.mastery(t).level-1,chance=n=>random()<n
  // ---- bag and purse
  G.count=id=>save().bag[id]||0
  G.can=c=>Object.entries(c).every(([i,n])=>G.count(i)>=n)
  G.pay=c=>{for(const [i,n] of Object.entries(c)){save().bag[i]-=n;if(save().bag[i]<=0)delete save().bag[i]}G.persist()}
  G.give=(id,n=1,quiet)=>{save().bag[id]=(save().bag[id]||0)+n;G.hud.got(id,n);if(!quiet)sound('take');G.persist()}
  // Only resources harvested out in the world count for notice-board work.
  G.harvest=(id,n=1,quiet)=>{G.give(id,n,quiet);progress('gather',id,n)}
  G.coins=n=>{save().coins=max(0,save().coins+n);G.hud.purse(n);G.persist()}
  G.stat=(k,n=1)=>{save().stats[k]=(save().stats[k]||0)+n}
  // ---- what the ape is wearing decides what it can take
  const buffs=G.buffs={};G.buff=k=>(buffs[k]||0)>G.t
  G.refresh=()=>{const s=save(),{counts:n,discount:f,stats}=equipmentStats(s,K)
    G.setLess=f;G.setCount=n;Object.assign(S,stats)
    const two=x=>(n[x]||0)>=2-f,four=x=>(n[x]||0)>=4-f
    S.speed=(four('reed')?1.08:1)*(1+.03*K('fleet'))*(1+.003*Mx('wayfinder'));S.dodgeBonus=(four('rime')?.16:0)+.06*K('slip');S.breathRank=K('lungs')?5:0;S.grip=1-.25*K('branch');S.tail=K('tail')?.5:1;S.swim=K('lungs')?1.3:1
    G.bonus={power:(two('pyre')?.08:0),flat:5*K('temper'),burn:four('pyre'),leech:four('bloom')?2:0,charge:(four('eclipse')?1.4:1)*(K('apex')?1.3:1),crit:.03*K('keen'),haste:0};S.cut=(two('rime')?.08:0)+.05*K('bark');S.stamina=min(S.stamina??S.maxStamina,S.maxStamina);S.health=min(S.health,S.maxHealth);S.mana=min(S.mana??S.maxMana,S.maxMana)
    s.school=s.style=schoolOf(s);G.hero?.equip(lookOf(s));G.hud?.gear?.()}
  G.heal=(n,quiet)=>{const a=S.health;S.health=min(S.maxHealth,S.health+n);const g=round(S.health-a);if(g>0&&!quiet)G.hud.number(V(p.x,p.y+2.1,p.z),'+'+g,'heal')}
  const ail=G.ail={poison:0,burn:0,web:0,chill:0}
  G.hurt=(n,why='',o={})=>{
    if(P.dead||G.t<G.graceUntil)return;if(P.iframes>0&&why!=='fall'&&!o.dot){
      if(o.beast&&!o.beast.pvp&&P.dodge>0&&!P.evaded&&G.t-P.dodgeAt<.16){
        P.evaded=true;G.combat.evade(o.beast)
      }
      if(P.dodge>0&&K('shadow')&&!(P.shadow>G.t)){P.shadow=G.t+6;G.hud.number(V(p.x,p.y+2.2,p.z),'Shadow step','good')}return}
    if(why==='fall')n*=1-.45*K('soft');if(P.mount&&!o.dot&&why!=='hunger'){
      const scale=why==='fall'?1:G.pets.brace(P.mount,o.beast)
      if(!scale)return
      n*=scale
      G.pets.hurt(P.mount,n*.7,o);n*=.45
    }
    if(o.from&&G.combat.guarding()&&G.combat.block(o.beast,n,o.from)){
      const kick=G.combat.defense.last.kick
      if(kick)G.player.knock(V(p.x-o.from.x,0,p.z-o.from.z).normalize(),kick)
      return
    }
    if(!o.dot){n*=1-S.armour/(S.armour+90);n*=1-min(.5,(S.cut||0)+(G.aura.cut||0));if(G.buff('guard'))n*=.75}n=max(1,round(n));S.health-=n;G.hud.number(V(p.x,p.y+2.1,p.z),n,'bad');G.hud.hurt(n,o.from)
    if(!o.dot){P.hurt=.46;P.iframes=max(P.iframes,.45);P.shake=max(P.shake,min(.8,n*.018));sound('impact');P.sit=false;P.work=null;if(n>14)G.combat.cancel();if(o.from){const d=V(p.x-o.from.x,0,p.z-o.from.z);if(d.lengthSq()<.01)d.set(1,0,0);G.player.knock(d.normalize(),o.kb||4,n>26?4.5:0)}
      if(P.climb||P.swing){P.climb=P.swing=null}const k=1-.3*K('swamp');if(o.elem==='poison')ail.poison=G.t+6*k;if(o.elem==='fire')ail.burn=G.t+3.5*k;if(o.elem==='web'){ail.web=G.t+3*k;P.slow=G.t+3*k}if(o.elem==='ice'){ail.chill=G.t+3*k;P.slow=G.t+3*k}}
    if(S.health<=0&&K('second')&&!(P.secondAt>G.t)){P.secondAt=G.t+180;S.health=round(S.maxHealth*.3);P.iframes=1.4;for(const k in ail)ail[k]=0;sound('relic');G.fx.seal(V(p.x,p.y+.1,p.z),0xffd98a,4);G.hud.banner('Second wind','Not yet')}
    if(S.health<=0)die(o.by||(o.beast?.s?.name)||{fall:'a long fall',hunger:'hunger',poison:'poison'}[why]||why)}
  function die(by){G.rooms?.leave();G.trails.fall();G.pets.dismount();S.health=0;P.dead=true;P.sit=false;G.combat.cancel();G.combat.lock=null;sound('gate');G.stat('deaths');G.hud.dead(by);G.net.send('down',{by})}
  G.revive=(here)=>{const s=save(),q=s.spawn||start;P.dead=false;S.health=S.maxHealth*(here?.5:1);S.hunger=max(45,S.hunger);S.stamina=S.maxStamina;for(const k in ail)ail[k]=0;P.slow=0;G.trails.revive(here);if(!here){P.reset(q.x,q.z,q.yaw||0,q.y)}G.graceUntil=G.t+4;G.hud.alive();G.net.send('up',{})}
  G.respawn=()=>{if(P.dead)G.revive(false)}
  // ---- food and drink
  G.eat=id=>{const it=items[id];if(!it||!G.count(id)||P.dead)return false;if(!(it.food||it.heal||it.mana||it.stamina||it.cure))return false
    const issue=potionIssue(G,it)
    if(issue){G.hud.toast(issue);return false}
    G.pay({[id]:1});if(it.food)S.hunger=min(100,S.hunger+it.food);if(it.heal>0)G.heal(healAmount(G,it));else if(it.heal)S.health=max(1,S.health+it.heal);if(it.mana)S.mana=min(S.maxMana,S.mana+it.mana);if(it.stamina)S.stamina=min(S.maxStamina,S.stamina+it.stamina);if(it.cure){for(const k in ail)ail[k]=0;P.slow=0}if(it.buff){const d=it.buff[1]*(1+.4*K('feast'));buffs[it.buff[0]]=G.t+d;G.hud.toast({power:'Hits land harder',guard:'Taking less damage',mind:'Spells cost less',stam:'Stamina recovers faster'}[it.buff[0]]+' for '+round(d/60)+' min')}sound('take');P.reach=1;setTimeout(()=>P.reach=0,500);return true}
  G.quick=()=>{const id=belt(save()).potion;if(!id)return G.hud.toast('No salves left. Craft some from Bogmint.');G.eat(id)}
  G.snack=()=>{const id=belt(save()).food;if(!id)return G.hud.toast('Nothing cooked. Try a campfire.');if(S.hunger>95&&!(items[id].mana&&S.mana<S.maxMana))return G.hud.toast('Not hungry');G.eat(id)}
  // ---- crafting
  G.stationNear=k=>G.rooms?.active?k==="fire"&&Math.hypot(G.rooms.p.x-3.52,G.rooms.p.z+3.3)<1.88:stations.some(s=>(k==='fire'?s.kind==='cook':k==='bench'?s.kind==='bench'||s.kind==='market':s.kind===k)&&(s.y==null||abs(p.y-s.y)<2)&&hypot(s.x-p.x,s.z-p.z)<s.r+3.5)||k==='bench'&&G.folk?.named.some(n=>n.role==='smith'&&hypot(n.x-p.x,n.z-p.z)<6)
  G.batches=r=>min(5,...Object.entries(r.cost).map(([id,n])=>floor(G.count(id)/n)),r.coins?floor(save().coins/r.coins):5)
  G.makeBatch=r=>{
    const n=G.batches(r),before=G.count(r.id)
    for(let i=0;i<n;i++)if(!G.craft(r))return
    if(n)G.hud.toast('Made '+(G.count(r.id)-before)+' × '+items[r.id].name)
  }
  G.craft=(r)=>{const at=r.at||'hand';if(at!=='hand'&&!G.stationNear(at))return G.hud.toast(at==='fire'?'Needs a campfire':'Needs a workbench or smith');if(!G.can(r.cost)||(r.coins||0)>save().coins)return G.hud.toast('Not enough materials');G.pay(r.cost);if(r.coins)G.coins(-r.coins);const food=at==='fire',n=r.n+(food&&chance(.3*K('cook'))?1:0)+(r.id.startsWith('bait-')?2*K('baiter'):0);G.give(r.id,n);if(chance(.15*K('thrift'))){for(const [i,k] of Object.entries(r.cost))G.give(i,k,true);G.hud.toast('Nothing wasted. Materials kept.')}progress('craft',r.id,r.n);G.stat('crafted',r.n);G.xp(food?5:4,food?'survivor':'maker');sound(at==='bench'?'impact':'take');return true}
  const smithy=()=>G.stationNear('bench')
  G.forgeCost=o=>K('master')?{...o,cost:Object.fromEntries(Object.entries(o.cost||{}).map(([i,n])=>[i,ceil(n/2)])),coins:ceil((o.coins||0)/2)}:o
  G.forge=(kind,id)=>{const s=save()
    if(kind==='weapon'&&s.arms.includes(id)||kind==='gear'&&s.owned.includes(id)||kind==='tool'&&+id<=s.tool)return false
    const o=G.forgeCost(kind==='gear'?gear[id]:kind==='weapon'?weapons[id]:tools[id]);if(!(kind==='tool'&&!o.at||o.at==='hand')&&!smithy()){G.hud.toast('Needs a workbench or smith');return}if(!G.can(o.cost)||(o.coins||0)>s.coins){G.hud.toast('Not enough materials');return}G.pay(o.cost);if(o.coins)G.coins(-o.coins);if(kind==='gear'){s.owned.push(id);s.gear[o.slot]=id}else if(kind==='weapon'){G.combat.reset();s.arms.push(id);if(o.school==='bow'){s.bow=id;s.hand='bow';if(!ammo.some(a=>G.count(a)))G.hud.toast('Now make arrows. Eight for 1 timber and 1 fibre.')}else{s.weapon=id;s.hand='melee'}}else s.tool=+id;G.xp((o.at==='hand'?10:25)*(o.tier||1),'maker');sound('promotion');G.hud.banner(o.name,'Made and equipped');G.refresh();G.hud.school();G.persist();G.net.look();return true}
  G.wear=(slot,id)=>{const s=save();if(s.gear[slot]===id)delete s.gear[slot];else s.gear[slot]=id;G.refresh();G.persist();G.net.look()}
  G.wield=id=>{const s=save();if(G.combat.action||id!=='magic'&&!s.arms.includes(id))return;if(weapons[id]?.school==='bow'){s.bow=id;s.hand='bow'}else if(id==='magic')s.hand='magic';else{s.weapon=id;s.hand='melee'}G.combat.reset?.();G.refresh();G.hud.school();G.persist();G.net.look();sound('take')}
  G.vest=id=>{const s=save();if(!s.vests.includes(id)){const c=vests[id][1];if(s.coins<c)return G.hud.toast('Not enough coins');G.coins(-c);s.vests.push(id)}s.vest=id;G.refresh();G.persist();G.net.look()}
  G.showArmour=v=>{save().showArmour=v;G.refresh();G.persist();G.net.look()}
  G.trade=(id,sell,n=1)=>{const h=1-.1*K('haggle'),c=max(1,round(price(id,sell)*(sell?2-h:h)))*n;if(sell){if(G.count(id)<n)return;G.pay({[id]:n});G.coins(c)}else{if(save().coins<c)return G.hud.toast('Not enough coins');G.coins(-c);G.give(id,n)}}
  G.perk=id=>G.growth.learn(id)
  // ---- jobs and hunts
  function progress(type,what,n=1){for(const j of save().jobs)if(!j.done&&j.type===type&&j.what===what){j.have=min(j.n,(j.have||0)+n);if(j.have>=j.n){j.done=1;G.hud.banner('Job finished','Return to '+settlements.find(s=>s.id===j.town).name)}}}
  G.progress=progress
  G.takeJob=j=>{const s=save();if(!j||s.done.includes(j.id))return;if(s.jobs.length>=4)return G.hud.toast('Four jobs is plenty');if(s.jobs.some(q=>q.id===j.id))return;s.jobs.push({...j,have:0});sound('take');G.persist()}
  G.abandon=id=>{
    const s=save(),i=s.jobs.findIndex(j=>j.id===id&&!j.done)
    if(i<0)return
    s.jobs.splice(i,1);G.persist()
  }
  G.turnIn=(id,town)=>{const s=save(),i=s.jobs.findIndex(j=>j.id===id&&j.done&&j.town===town);if(i<0||s.done.includes(id))return;const j=s.jobs[i];s.jobs.splice(i,1);s.done.push(j.id);if(s.done.length>60)s.done.shift();G.coins(j.coins);G.xp(j.xp);sound('promotion')}
  G.hunt=id=>{if(id&&!eligible(save(),id))return;save().huntNext=[];save().hunt=save().hunt===id?null:id;sound('take');G.persist()}
  G.huntSpot=()=>{const b=boards.find(b=>b.id===save().hunt);if(!b)return null;return b.spot==='temple'?{x:temple.x,z:temple.z+30,b}:{...dens.find(d=>d.id===b.spot),b}}
  // ---- monsters report in
  G.event=(kind,m,a)=>{
    if(kind==='death'){const s=save(),near=hypot(m.pos.x-p.x,m.pos.z-p.z)<70||a===G.net.pid;if(G.net.auth)G.net.send('ev',{k:'death',m:m.id,by:a});if(!near)return
      const xp=round(m.s.xp*(1+.2*((m.lvl||1)-1))*(m.tint?1.5:1));G.xp(xp,'hunter');G.growth.study(m.kind,'k');G.pets.onKill(m,xp);if(K('blood'))G.bloodUp=G.t+10;G.stat('kills');progress('kill',m.kind);
      if(m.boss){G.hud.slain(m.s);if(!s.trophies.includes(m.kind)){s.trophies.push(m.kind)}const b=boards.find(b=>b.id===m.kind);if(b&&(s.hunt===m.kind||!s.seals[m.kind])){G.coins(b.coins);s.seals[m.kind]=1;advance(s,m.kind)}m.carves=K('apex')?6:4;G.persist();if(s.trophies.length===8)setTimeout(()=>G.hud.banner('The eighth seal breaks','Something wakes in the Sealed Temple'),7000);if(m.kind==='sovereign')setTimeout(()=>G.hud.ending(),6500)}
      else m.carves=1}
    else{if(G.net.auth)G.net.send('ev',{k:kind,m:m.id,p:a});if(kind==='rage'){G.hud.banner(m.s.name+' is enraged','',1);fieldSound('roar',0,.8)}if(kind==='limp')G.hud.toast(m.s.name+' is limping back to its den');if(kind==='break'){G.hud.banner('Part broken',m.s.name+' · '+a);fieldSound('fracture');G.spellFx.impacts.burst('shatter',V(m.pos.x,m.pos.y+m.h*.5,m.pos.z),4,true);if(hypot(m.pos.x-p.x,m.pos.z-p.z)<60)drop(m,1)}if(kind==='topple')G.hud.toast(m.s.name+' is down. Strike now!')}}
  function drop(m,rolls=1){const s=m.s,got={},table=m.boss?loot.boss:loot[s.loot]||loot.gator,extra=K('knife')+(G.growth.tier(m.kind)>2?1:0);for(const [i,c,a,b] of table)if(random()<c){got[i]=(got[i]||0)+a+floor(random()*(b-a+1))+(random()<extra*.5?1:0)}for(const [i,n] of Object.entries(got))G.give(i,n,true)}
  // ---- gathering
  const fallen=[];let work=null
  const speedy=()=>tools[save().tool].yield,amount=(n)=>max(1,round(n*speedy()*(1+.25*K('hands')+.01*Mx('survivor'))*(.8+random()*.4)))
  function begin(o){
    if(P.busy()||G.combat.action)return
    work=o;prompt=o;P.work={x:o.x,z:o.z,phase:0,type:o.type,still:false,assist:!!o.assist}
  }
  function finishWork(){
    if(work&&P.work&&!P.work.tame)P.work=null
    work=null;prompt=null;scan=0
  }
  function advanceWork(dt,I){
    if(!P.work||P.work.tame||work.valid&&!work.valid()||work.assist&&!I.down('use')){
      finishWork();return
    }
    const pose=P.work
    // The impact lands halfway through a stroke. Recovery may be cut short.
    const duration=work.assist?work.hold:work.hold*(work.type==='chop'?.65:1)/(1+.15*save().tool)
    pose.phase+=dt/(2*duration)
    prompt=work
    if(!work.done&&pose.phase>=.5){
      work.done=true
      const q=work;q.run()
      if(q.assist||!P.work){finishWork();return}
      if(q.type!=='chop'&&q.type!=='petting'){
        const at=V(q.x,max(0,height(q.x,q.z))+.3,q.z)
        G.fx.emit(at,q.type==='construction'?0xfbd191:0xb5df87,.75,7)
      }
    }
    if(pose.phase>=1||work.done&&!I.down('use')&&pose.phase>.74){
      const repeat=work.repeat
      finishWork()
      if(repeat&&I.down('use')){
        const next=look()
        if(next?.repeat===repeat)begin(next)
      }
    }
  }
  G.fellTree=(t,yaw,force)=>{if(t.gone||settlementAt(t.x,t.z,4))return;G.world.op({k:'fell',id:t.id,a:+yaw.toFixed(2)})}
  G.topple=(t,yaw)=>{const near=hypot(t.x-p.x,t.z-p.z)<90;if(near){const r=G.flora.single(t);r.traverse(o=>{if(o.isMesh&&o.material.side===T.DoubleSide)o.castShadow=true});G.scene.add(r);fallen.push({r,t:0,yaw,tree:t});sound('impact');fieldSound('fracture')}G.flora.fell(t)}
  function falling(dt){for(let i=fallen.length-1;i>=0;i--){const f=fallen[i];f.t+=dt;const a=min(1.5,.05+f.t*f.t*.62);f.r.setRotationFromAxisAngle(V(cos(f.yaw),0,-sin(f.yaw)),a);if(a>=1.5&&!f.hit){f.hit=1;P.shake=max(P.shake,.5*(1-min(1,hypot(f.tree.x-p.x,f.tree.z-p.z)/30)));sound('impact');for(let k=1;k<6;k++)G.fx.dust?.(V(f.tree.x+sin(f.yaw)*k*2.4,f.tree.y+.2,f.tree.z+cos(f.yaw)*k*2.4),9)}
      if(f.t>3.4)f.r.position.y-=dt*.8;if(f.t>5.5){G.scene.remove(f.r);f.r.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});fallen.splice(i,1)}}}
  function chopTree(t,swing){t.hp=(t.hp??ceil(3+(wood[t.kind]||6)/4))-speedy()*(swing&&weapons[save().weapon]?.chop||1);t.hitAt=G.t;sound('step');sound('impact');G.fx.emit(V(t.x+(p.x-t.x)*.3,p.y+1.1,t.z+(p.z-t.z)*.3),0xc9a06a,1.1,10);G.stat('chops');if(t.hp<=0){const n=amount((wood[t.kind]||6)*.8);G.harvest('wood',n);if(random()<.4)G.give('resin',1,true);if(random()<.25)G.give(random()<.6?'fruit':'egg',1,true);G.xp(4,'survivor');t.hp=undefined;G.fellTree(t,Math.atan2(t.x-p.x,t.z-p.z));work=null;P.work=null}}
  G.chop=(p_,dir,reach,form)=>{const l=G.flora.near(p.x+dir.x*1.4,p.z+dir.z*1.4,1.7).filter(t=>t.r<2.4);if(l[0]&&!settlementAt(l[0].x,l[0].z,4))chopTree(l[0],true)}
  function pickPlant(o,perfect=false,claimed=false){
    if(!claimed&&G.net.code&&G.party)return G.party.claim(o,true,perfect)
    const kind=pick_[o.kind],w=weights(o.x,o.z);if(!claimed&&(Object.hasOwn(G.world.take,o.id)||!G.world.op({k:'take',id:o.id,x:round(o.x),z:round(o.z)})))return;let n=amount(o.kind==='rock'?3*o.s:o.kind==='log'?4:1.6);G.harvest(kind,n);if(o.kind==='rock'){if(random()<.18+.5*w[3])G.give('ore',amount(1),true);if(random()<.05+.10*w[3]+(speedy()>2?.08:0))G.harvest('crystal',1,true)}if(o.kind==='flower'&&random()<.3)G.harvest('herb',1,true);if((o.kind==='tuft'||o.kind==='reed')&&random()<.10)G.give('egg',1,true);if(chance(.12*K('forager'))){const r=['crystal','ember','egg','petal','resin','gloom'][floor(random()*6)];G.harvest(r,1,true)}G.xp(1,'survivor');G.stat('gathered',n)}
  let fishing=null
  // Keep a single line, float and cork for all casts. Attach to the animated grip.
  const cord=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:17},()=>V())),
    new T.LineBasicMaterial({color:0xffefca,transparent:true,opacity:.78}))
  const cork=new T.Mesh(new T.SphereGeometry(.105,12,8),new T.MeshStandardMaterial({color:0xff8c42,emissive:0x913000}))
  const band=new T.Mesh(new T.CylinderGeometry(.108,.108,.045,12),new T.MeshBasicMaterial({color:0xfff6cd}))
  const stem=new T.Mesh(new T.CylinderGeometry(.016,.027,.29,8),new T.MeshBasicMaterial({color:0xffc737}))
  stem.position.y=.18
  cork.scale.y=1.45;cork.add(band,stem)
  cord.frustumCulled=false;cork.visible=cord.visible=false;G.scene.add(cord,cork)
  const hand=V(),line=cord.geometry.attributes.position
  function land(f){
    const r=random(),q=.86-.08*K('fisher')
    G.harvest('fish',1+floor(random()*speedy()))
    if(r>=q)G.harvest(r<.95?'shell':'crystal',1)
    G.xp((f.perfect?10:6)+(f.fight?5:0),'survivor');G.stat('fish');G.water.ripple(f.x,f.z,2.4)
    G.river.caught(f,f.perfect)
    G.fx.emit(cork.position,0x9fe8ef,1.1,12)
    P.reach=1;setTimeout(()=>P.reach=0,360)
    endCast()
  }
  function reel(dt,I){
    const f=fishing
    if(!P.work||P.dead||G.build.active||G.ui.modal){endCast();return}
    const first=f.t===0&&!f.state
    f.t+=dt
    if(!f.state&&f.t>=f.bite){
      f.state=1;f.t=0
      G.water.ripple(f.x,f.z,2.2);sound('splash');fieldSound('alarm')
    }
    const biteTime=1.1+.15*K('fisher')
    if(f.state===2){
      const status=G.river.pull(f,dt,I.down('use'))
      if(status==='land'){land(f);return}
      if(status==='miss'){G.hud.toast('The line slipped. Cast again.');endCast();return}
      prompt=status
    }else if(f.state&&f.t>biteTime){
      f.state=0;f.t=0;f.bite=2+random()*3;G.river.cast(f);G.hud.toast('It got away. Another will bite.')
    }else if(!first&&I.hit('use')){
      if(!f.state){G.hud.toast('Too soon. Wait for the float to dip.');endCast();return}
      f.perfect=f.t<=.38
      if(!f.fight){land(f);return}
      f.t=f.progress=f.strain=0;f.state=2
      prompt=G.river.pull(f,0,false)
    }
    if(f.state!==2)prompt={label:f.state?'Pull now!':'Waiting for a bite',meter:f.state?1-f.t/biteTime:0,bite:!!f.state,float:cork.position}
    f.age=(f.age||0)+dt
    P.work.phase=f.state?.65+.05*sin(G.t*26):min(.52,f.age*.65)
    G.hero.staff.getWorldPosition(hand)
    const u=min(1,f.age/.48),wave=f.state?.11*sin(G.t*25)-.09:.035*sin(G.t*4)
    cork.visible=cord.visible=true
    cork.position.set(hand.x+(f.x-hand.x)*u,hand.y*(1-u)+4*u*(1-u)+.105+wave,hand.z+(f.z-hand.z)*u)
    cork.rotation.z=wave*2
    if(f.state)stem.material.color.setHex(0xadffd2)
    else stem.material.color.setHex(0xffc737)
    for(let i=0;i<line.count;i++){
      const a=i/(line.count-1),b=1-a,v=cork.position
      line.setXYZ(i,hand.x*b+v.x*a,hand.y*b+v.y*a-(f.state?.1:.65)*u*a*b,hand.z*b+v.z*a)
    }
    line.needsUpdate=true
  }
  function endCast(){
    if(P.work?.type==='fishing')P.work=null
    cork.visible=cord.visible=false;fishing=prompt=null;scan=0
  }
  function water(){for(const r of [7.5,6,5,3.6,2.2]){const x=p.x+G.aim.x*r,z=p.z+G.aim.z*r;if(height(x,z)<-.35)return {x,z}}}
  // ---- what the E key would do right now
  const variants=()=>G.flora.variants;let prompt=null,scan=0
  const label=o=>o&&o.label
  function look(){
    if(G.rooms.active)return G.rooms.prompt()
    const entry=!P.mount&&G.rooms.entry(p);if(entry)return entry
    const c=[],add=(d,w,o)=>{if(d<2.6+w)c.push({s:d-w,...o})}
    const aid=G.party?.offer();if(aid)return aid
    const bed=G.garden?.offer();if(bed)c.push({s:-.95,...bed})
    const bt=G.pets.offer();if(bt)return bt;const gr=G.pets.greet();if(gr)c.push(gr)
    const dm=G.net.peers?[...G.net.peers.values()].find(q=>q.dead&&hypot(q.pos.x-p.x,q.pos.z-p.z)<3):null;if(dm)return {label:'Help '+dm.name+' up',hold:1.6,assist:true,x:dm.pos.x,z:dm.pos.z,type:'foraging',valid:()=>G.net.peers.has(dm.id)&&dm.dead&&hypot(dm.pos.x-p.x,dm.pos.z-p.z)<3,run:()=>{G.net.send('help',{to:dm.id})}}
    for(const m of G.beasts)if(m.dead&&m.carves>0&&m.deadT>.8)add(hypot(m.pos.x-p.x,m.pos.z-p.z)-m.r,m.boss?4:1.4,{label:'Carve '+m.s.name+' · '+m.carves+' left',repeat:'carve',valid:()=>!m.gone&&m.carves>0,hold:m.boss?1.1:.7,type:'craft',x:m.pos.x,z:m.pos.z,run:()=>{m.carves--;drop(m);if(m.boss&&!m.trophy){m.trophy=1;G.give('trophy-'+m.kind,1)}else if(m.boss&&random()<.5)G.give('trophy-'+m.kind,1,true);if(!m.carves){m.carved=true;if(!m.boss)m.deadT=max(m.deadT,2)}}})
    const n=G.folk?.nearest(p,2.7);if(n&&abs((n.y??p.y)-p.y)<1.9)c.push({s:-.8,label:(n.role==='vendor'&&n.onDuty!==false?'Trade with ':'Talk to ')+n.name,run:()=>G.ui.talk(n)})
    const repair=G.build.house&&G.build.war.repair()
    if(repair)c.push(repair)
    for(const s of stations){const d=hypot(s.x-p.x,s.z-p.z);if(d>s.r+.6||s.built&&abs(p.y-s.y)>1.9)continue
      if(s.kind==='seal'){
        if(abs(p.y-1.78)<1.6){
          const w=wards[s.ward],done=save().seen.includes(w.id)
          c.push({s:d-3,label:done?'View guild map':'Collect the seal of '+w.name,run:()=>collectSeal(w)})
        }
        continue
      }
      const o=(s.built&&G.build.house.offer(s))||{cook:['Cook',()=>G.ui.open('craft','fire')],board:['Read the notice board',()=>G.ui.open('board',s.town)],bench:['Use the workbench',()=>G.ui.open('craft','bench')],store:['Open storage',()=>G.ui.open('store',s.built)],planter:['Pick herbs',()=>plant(s)],shrine:['Rest at the shrine',()=>shrine(s)]}[s.kind];if(o){
        const facing=((s.x-p.x)*G.aim.x+(s.z-p.z)*G.aim.z)/max(.3,d)
        c.push({s:d-s.r*.6-(s.built?.55*facing+.32:0),assist:s.kind==='ballista'||s.kind==='gate',label:o[0],run:o[1]})
      }}
    for(const q of chests){const d=hypot(q.x-p.x,q.z-p.z);if(d<2.2&&!G.world.chests[q.id])c.push({s:d-1.5,label:'Open the chest',valid:()=>!G.world.chests[q.id],hold:.5,type:'foraging',x:q.x,z:q.z,run:()=>openChest(q)})}
    const l=[];plantsNear(p.x+G.aim.x*.8,p.z+G.aim.z*.8,2.4,variants(),l);for(const o of l)if(abs(o.y-p.y)<2.2)add(hypot(o.x-p.x-G.aim.x*.5,o.z-p.z-G.aim.z*.5),{herb:.8,flower:.7,rock:.8,log:.8,root:.7}[o.kind]||-.3,{label:{herb:'Pick Bogmint',reed:'Cut reeds',rock:'Break the rock',log:'Split the log',flower:'Pick Lantern Petals',root:'Tap the root for resin',tuft:'Pull fibre'}[o.kind],repeat:'gather',valid:()=>!G.world.take[o.id],hold:{rock:1.3,log:1.2}[o.kind]||.45,type:{rock:'construction',log:'chop'}[o.kind]||'foraging',x:o.x,z:o.z,run:()=>pickPlant(o)})
    const t=G.flora.near(p.x,p.z,3.4).filter(t=>t.r<2.6&&!t.gone&&!settlementAt(t.x,t.z,4)).map(t=>[hypot(t.x-p.x,t.z-p.z)-t.r,t]).filter(t=>t[0]<1.25).sort((a,b)=>a[0]-b[0])[0];if(t)c.push({s:t[0]+.35,label:'Chop the '+{cypress:'cypress',kapok:'kapok',broad:'tree',mangrove:'mangrove',palm:'palm',dead:'dead tree'}[t[1].kind],hold:.62,type:'chop',repeat:'tree',valid:()=>!t[1].gone,x:t[1].x,z:t[1].z,run:()=>chopTree(t[1])})
    c.sort((a,b)=>a.s-b.s);if(c[0])return c[0];if(!P.swim.active){const w=water();if(w)return {label:'Cast a line',run:()=>{fishing={...w,t:0,bite:(2+random()*4)*(1-.3*K('fisher')),state:0};G.river.cast(fishing);P.work={x:w.x,z:w.z,phase:0,type:'fishing',still:false};G.water.ripple(w.x,w.z,1.2);sound('splash')}}}
    if(P.idle>1&&!P.falling&&!P.swim.active)return null;return null}
  G.sleep=()=>{G.hud.fade(()=>{const w=G.world;if(w.clock>.5)w.day++;w.clock=.27;S.health=S.maxHealth;S.hunger=max(20,S.hunger-15);G.growth.rest();G.hud.banner('Day '+w.day,'Well rested. The next stretch of XP comes 50% faster.')})}
  function collectSeal(w){
    const s=save()
    if(s.seen.includes(w.id)){G.ui.open('map','city');return}
    s.seen.push(w.id)
    const n=stamps(s)
    if(G.marker?.id===w.id)G.marker=null
    G.fx.seal(V(w.x,1.95,w.z),w.color,4);sound('relic')
    G.xp(15,'wayfinder')
    if(n===wards.length){G.coins(120);G.hud.banner('Guild circuit complete','All eight seals · 120 coins')}
    else G.hud.banner(w.name,n+' of 8 seals · Find the other piers on the map')
    G.persist()
  }
  function shrine(){S.health=S.maxHealth;S.mana=S.maxMana;for(const k in ail)ail[k]=0;save().spawn={x:p.x,z:p.z,yaw:P.yaw,y:p.y};G.fx.seal(V(p.x,p.y+.1,p.z),0x7dffd0,5);sound('relic');G.hud.toast('Restored. You will wake up here.');G.persist()}
  function harvestPlot(id){
    const now=G.world.day+G.world.clock,b=G.build.list.get(id)
    if(!b||b.k!=='planter'||b.piece.hidden||(G.world.plots[id]||0)>now)return false
    if(!G.world.op({k:'plot',id,d:+(now+.7).toFixed(2)}))return false
    G.harvest('herb',4);G.give('petal',2,true)
    return true
  }
  function plant(s){if(!harvestPlot(s.built))G.hud.toast('Still growing. Try again tomorrow.')}
  function openChest(q){G.world.op({k:'chest',id:q.id});sound('relic');G.fx.seal(V(q.x,height(q.x,q.z)+.4,q.z),0xffd98a,3);G.coins(round((25+random()*30)*q.tier*(K('sense')?1.5:1)));const pool=[['salve','tonic','ore','silk','resin'],['crystal','elixir','draught','ember','scale'],['crystal','core','gloom','elixir','ember']][q.tier-1];for(let i=0;i<2+q.tier;i++)G.give(pool[floor(random()*pool.length)],1+floor(random()*q.tier*1.5),true);G.xp(20*q.tier,'wayfinder');G.stat('chests')}
  // ---- each frame
  let hold=0,area=null,hungry=0,rainAim=0,rainT=60,flashT=0,G_=0
  S.health=save().health??100
  G.growth.catchUp();G.refresh()
  S.health=clamp(save().health??S.maxHealth,0,S.maxHealth)
  S.hunger=clamp(save().hunger??90,0,100)
  S.stamina=clamp(save().stamina??S.maxStamina,0,S.maxStamina)
  S.mana=clamp(save().mana??S.maxMana,0,S.maxMana)
  return {get prompt(){return prompt},look,drop,collect:pickPlant,harvestPlot,
    tick(dt,I){
      const live=!P.dead&&!G.ui.modal&&!G.talking&&!G.build.active,w=G.world
      G.build.update?.(dt)
      falling(dt)
      if(live&&!fishing){
        if(!work){
          scan-=dt
          if(scan<=0||I.hit('use')){
            scan=.1;prompt=P.busy()&&!P.work||G.combat.action||P.falling?null:look()
          }
          // Re-check the interaction after movement. A nearby NPC, bed or
          // chest may have become the closest prompt on the way to a log.
          if(I.hit('use')&&prompt&&(!G.autoplay?.saved||['gather','tree','carve'].includes(prompt.repeat))){
            if(prompt.hold)begin(prompt)
            else{const q=prompt;prompt=null;q.run()}
          }
        }
        if(work)advanceWork(dt,I)
        if(I.hit('quick'))G.quick()
        if(I.hit('eat'))G.snack()
      }else if(!live)finishWork()
      if(fishing)reel(dt,I)
      // hunger, ailments
      if(!P.dead){S.hunger=max(0,S.hunger-dt*.055*(1-.2*K('belly'))*(K('mireborn')?.6:1)*(P.speed>8?1.6:1));if(S.hunger<=0){hungry+=dt;if(hungry>4){hungry=0;G.hurt(3,'hunger',{dot:1})}}else if(S.hunger>50&&G.t-(P.lastHurt||0)>8)S.health=min(S.maxHealth,S.health+dt*(S.hunger>80?1.1:.5)*(1+K('roots')))
        if(P.hurt>0)P.lastHurt=G.t;S.stamRegen=G.buff('stam')?1.5:1;for(const k of ['poison','burn'])if(ail[k]>G.t){ail[k+'T']=(ail[k+'T']||0)-dt;if(ail[k+'T']<=0){ail[k+'T']=1;G.hurt(k==='poison'?3:5,k,{dot:1})}if(k==='burn'&&P.swim.active)ail.burn=0}}
      // clock and weather; one player's world decides for all
      if(G.net.auth){w.clock+=dt/(G.night>.6?780:1260);if(w.clock>=1){w.clock-=1;w.day++}rainT-=dt;if(rainT<=0){rainT=90+random()*190;w.rainAim=random()<.36?.35+random()*.65:0}}
      w.rain=damp(w.rain||0,w.rainAim||0,.12,dt);G.rain=w.rain;G.night=G.gfx.state.night||0
      const b=weights(p.x,p.z);G_=damp(G_,max(b[4]>.5?.8*b[4]:0,hypot(p.x-temple.x,p.z-temple.z)<90?.35:0),.5,dt);G.gloom=G_
      // Regrowth
      if(floor(w.day)!==w.grown){w.grown=floor(w.day);for(const [id,d] of Object.entries(w.fell))if(w.day-d>=3){delete w.fell[id];const t=G.treeById.get(isNaN(id)?id:+id);if(t)G.flora.regrow(t)}let ch=false;for(const [id,d] of Object.entries(w.take))if(w.day-d>=2){delete w.take[id];G.untake(+id);ch=true}if(ch)G.flora.refresh()}
      const s=settlementAt(p.x,p.z,2),d=denAt(p.x,p.z,8),t=hypot(p.x-temple.x,p.z-temple.z)<temple.r?{id:'temple',name:'The Sealed Temple'}:null,a=s||d||t||region(p.x,p.z);if(a?.id!==area){area=a?.id;if(a){G.hud.place(a.name,s?s.blurb||'':d?'A great beast lives here':t?'Eight seals hold the door':'Outer wilderness');const v=save().seen;if(!v.includes(a.id)){v.push(a.id);G.xp(30,'wayfinder')}}}
      G.area=a;G.town_=s
    }}
}
