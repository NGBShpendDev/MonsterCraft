// Taming and companions. Wear a beast down, throw it the right bait, calm it
// by hand, and it is yours: it follows, fights, levels, learns and can be ridden.
// Each player's client thinks for its own companions. Everyone else sees them.
import * as T from 'three'
import {skies,skyTames} from './sky.js'
import {approaches,approach,newSaddle,earn,brace,riderInput,calls,callFor,resolveCall} from './outrider.js'
import {createHandling,warningTime} from './ride-handling.js'
import {saddle} from './saddle.js'
import {placeSeat,seatRider} from './flight.js'
import {species,tints} from './beasts.js'
import {height} from './world.js'
import {settlementAt} from './layout.js'
import {items} from './items.js'
import {sound,fieldSound} from '../ape/foley.js'
const {min,max,hypot,random,floor,round,abs,sin,cos,atan2,PI}=Math,{clamp,smoothstep}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),wrapA=a=>atan2(sin(a),cos(a)),gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const diets={
  meat:{bait:'bait-meat',food:['meat','fish','steak','grilled','egg'],name:'meat and fish'},
  sweet:{bait:'bait-sweet',food:['fruit','petal','herb'],name:'fruit, petals and herbs'},
  spirit:{bait:'bait-spirit',food:['gloom','ember','crystal'],name:'gloom dust, embers and crystal'},
  royal:{bait:'bait-royal',food:['steak','stew','chowder','meat'],name:'cooked meals and meat'}}
// scale resizes the wild model. seat is the height of its back as a share of its own height.
export const tames={
  stag:{diet:'sweet',role:'runner',mastery:1,scale:1,shy:1,ride:8.4,seat:.56,hp:150,dmg:1,home:'Forest clearings and high meadows',note:'It bolts from hunters but never from fruit. Throw bait before it hears you.'},
  hopper:{diet:'meat',role:'skirmisher',mastery:1,scale:.95,home:'Marsh pools',note:'Spits before it thinks. Forgives quickly.'},
  gator:{diet:'meat',role:'striker',mastery:2,scale:1.4,ride:6.6,seat:.74,swim:1,home:'Any water deep enough to hide in',note:'Patient, loyal, and always hungry.'},
  crab:{diet:'meat',role:'guardian',mastery:3,scale:1.6,ride:6.2,seat:.66,back:-.06,swim:1,home:'Tidal flats and mangrove roots',note:'Will stand between you and anything at all.'},
  spiderling:{diet:'meat',role:'skirmisher',mastery:4,scale:.95,home:'Under the great canopy',note:'Eight legs, one favourite person.'},
  viper:{diet:'meat',role:'skirmisher',mastery:5,scale:.95,home:'Reed beds',note:'It chooses you, not the other way round.'},
  imp:{diet:'spirit',role:'caster',mastery:5,scale:1,home:'Forest edges after dark',note:'Steals small shiny things. Mostly gives them back.'},
  golem:{diet:'spirit',role:'guardian',mastery:8,scale:.8,home:'Highland ruins',note:'It has been waiting a long time for new orders.'},
  gargoyle:{diet:'spirit',role:'caster',mastery:11,scale:.85,home:'Highland cliffs',note:'Wakes slowly. Never forgets.'},
  ...skyTames,
  toad:{diet:'royal',role:'skirmisher',mastery:18,scale:.68,ride:7,seat:.80,swim:1,hp:420,dmg:.52,home:'Bloatback Hollow',note:'The Glutton eats from your hand now.'},
  gatorking:{diet:'royal',role:'striker',mastery:18,scale:.72,ride:7.8,seat:.60,swim:1,hp:480,dmg:.52,home:"The Gator King's Wallow",note:'A king may kneel once.'},
  spider:{diet:'royal',role:'skirmisher',mastery:18,scale:.66,ride:8.3,seat:.72,hp:400,dmg:.52,home:'Silkfall Hollow',note:'She weaves you into everything she makes.'},
  serpent:{diet:'royal',role:'skirmisher',mastery:18,scale:.62,swim:1,hp:440,dmg:.52,home:'Serpent Shallows',note:'The shadow under the shallows follows yours.'},
  turtle:{diet:'royal',role:'guardian',mastery:18,scale:.66,ride:5.9,seat:.66,swim:1,hp:640,dmg:.5,home:'Snapper Flats',note:'A walking reef with room for one more.'},
  heron:{diet:'royal',role:'caster',mastery:18,scale:.7,ride:7.8,seat:.64,back:-.065,fly:1,hp:400,dmg:.52,home:'Stormwing Mere',note:'Hold Space to climb. Release to glide, hold F to coast or C to dive.'}}
export const traits={
  bold:{name:'Bold',text:'Hits 10% harder',dmg:.10},hardy:{name:'Hardy',text:'12% more health',hp:.12},swift:{name:'Swift',text:'10% faster',speed:.10},gentle:{name:'Gentle',text:'Bond grows 30% faster',bond:.3},
  clever:{name:'Clever',text:'Gains 25% more XP',xp:.25},stubborn:{name:'Stubborn',text:'Takes 10% less damage',cut:.10},hungry:{name:'Hungry',text:'Heals a little with each kill',feast:.08},lucky:{name:'Lucky',text:'Critical hits 8% more often',crit:.08},
  wild:{name:'Wild',text:'Hits 15% harder, 8% less health',dmg:.15,hp:-.08},steady:{name:'Steady',text:'Attacks 8% more often',haste:.08}}
// A companion chooses one of two skills at each of these levels.
export const skillLevels=[3,8,14]
export const roles={
  striker:{name:'Striker',icon:'fang',color:'#f08a5b',text:'Hits hard up close.',skills:[
    [{name:'Savage Bite',icon:'fang',text:'Deals 20% more damage.',dmg:.2},{name:'Rending Teeth',icon:'slash',text:'Bites keep hurting for 4 seconds.',burn:4}],
    [{name:'Death Grip',icon:'hammer',text:'Bites stun lesser monsters and slow great ones.',stun:.8,slow:2},{name:'Blood Scent',icon:'water',text:'Deals 35% more damage to foes below 40% health.',scent:.35}],
    [{name:'Pack Fury',icon:'paw',text:'You both deal 10% more damage while it is out.',fury:.1},{name:'Relentless',icon:'swift',text:'Attacks 25% more often.',haste:.25}]]},
  guardian:{name:'Guardian',icon:'shield',color:'#79b8f0',text:'Takes the blows meant for you.',skills:[
    [{name:'Stone Hide',icon:'shield',text:'Takes 20% less damage.',cut:.2},{name:'Big Heart',icon:'heart',text:'Has 25% more health.',hp:.25}],
    [{name:'Challenge',icon:'bell',text:'Foes turn on it before they turn on you.',pull:12},{name:'Shield Mate',icon:'wall',text:'You take 10% less damage while it is out.',mate:.1}],
    [{name:'Stand Again',icon:'rise',text:'Gets back up by itself once every three minutes.',stand:1},{name:'Tremor',icon:'peak',text:'Its blows strike everything around the target.',splash:.6}]]},
  skirmisher:{name:'Skirmisher',icon:'drain',color:'#b6d85a',text:'Quick, slippery and poisonous.',skills:[
    [{name:'Venom',icon:'drain',text:'Hits poison foes for 5 seconds.',burn:5},{name:'Quick Feet',icon:'swift',text:'Moves 20% faster and attacks 10% more often.',speed:.2,haste:.1}],
    [{name:'Hobble',icon:'dive',text:'Hits slow foes for 2 seconds.',slow:2},{name:'Ambush',icon:'soul',text:'Its first hit on a foe deals 2.5 times the damage.',ambush:2.5}],
    [{name:'Shared Venom',icon:'fang',text:'Your own hits poison foes too.',share:1},{name:'Flurry',icon:'cross',text:'One hit in four lands twice.',flurry:.25}]]},
  caster:{name:'Caster',icon:'bolt',color:'#c99bff',text:'Strikes from range and feeds your magic.',skills:[
    [{name:'Hot Blood',icon:'flame',text:'Hits burn foes for 4 seconds.',burn:4},{name:'Far Sight',icon:'star',text:'Critical hits 15% more often.',crit:.15}],
    [{name:'Kindle',icon:'sun',text:'Your mana returns 40% faster while it is out.',mana:.4},{name:'Spell Mark',icon:'bolt',text:'Marks foes, which readies your detonations.',mark:5}],
    [{name:'Stormcall',icon:'spiral',text:'Its hits burst on everything near the target.',splash:.7},{name:'Lifedrinker',icon:'heart',text:'A quarter of the damage it deals heals you.',drain:.25}]]},
  runner:{name:'Runner',icon:'swift',color:'#7fe0d0',text:'Born to be ridden. Finds and mends.',skills:[
    [{name:'Long Stride',icon:'swift',text:'Carries you 12% faster.',stride:.12},{name:'Forager',icon:'leaf',text:'Brings you herbs, fruit or resin every few minutes.',forage:1}],
    [{name:'Tireless',icon:'wing',text:'Sprinting while riding costs no stamina.',tireless:1},{name:'Healing Moss',icon:'heart',text:'You slowly heal while it is out.',moss:.9}],
    [{name:'Ramming Horns',icon:'peak',text:'Riding at a sprint tramples what is ahead.',ram:1},{name:'Windborne',icon:'wave',text:'You move 6% faster on foot while it is out.',wind:.06}]]}}
const petNames='Bramble Moss Puddle Fern Thistle Burr Willow Soot Clover Ember Mallow Reedy Pebble Sedge Tansy Bog Nettle Dusk Pip Marrow Hazel Rusty Fennel Gnat Biscuit Brook Tarn Sprig Otter Peat'.split(' ')
export const petNeed=l=>40+26*(l-1)+5*(l-1)**2,PETCAP=20
export const hearts=q=>min(5,floor(q.bond/20))
export const skillsOf=q=>roles[tames[q.kind].role].skills.map((s,i)=>q.sk[i]!=null&&q.lvl>=skillLevels[i]?s[q.sk[i]]:null)
export const weakAt=m=>m.boss?.2:.45
export function createPets(G){
  G.save.pets=(G.save.pets||[]).filter(q=>tames[q?.kind]);const B=G.beastsys,S=()=>G.save,g=G.growth,P=G.player,out=[];let uid=0
  const E=G.pets={out,moon:0,handling:createHandling(G)}
  // ---- numbers
  E.stats=q=>{
    const t=tames[q.kind],s=species[q.kind],tr=traits[q.trait]||{},f={dmg:0,hp:0,cut:.12,speed:0,haste:0,crit:.05,}
    for(const x of [tr,...skillsOf(q)])if(x)for(const [k,v] of Object.entries(x))if(typeof v==='number')f[k]=(f[k]||0)+v
    const h=hearts(q),L=q.lvl-1;f.max=round((t.hp||s.hp*1.6)*(1+.1*L)*(1+.12*g.rank('tough'))*(1+f.hp)*(1+.03*h));f.pw=(t.dmg||1)*(1.2+.12*L)*(1+.1*g.rank('leader'))*(1+.01*(g.mastery('keeper').level-1))*(1+f.dmg)*(1+.03*h)
    f.run=s.speed*(1+f.speed);f.ride=(t.ride||0)*(1+.08*g.rank('saddle'))*(1+(f.stride||0))*(1+(tr.speed||0));f.hit=round((s.moves[0].dmg||10)*f.pw);return f}
  E.slots=()=>1+g.rank('duo')
  E.find=id=>S().pets.find(q=>q.id===id)
  E.isOut=q=>out.some(e=>e.q===q)
  // ---- bodies
  function make(kind,x,z,o){const t=tames[kind],s={...species[kind],boss:0};s.h*=t.scale;s.r*=t.scale;return {id:1e15+ ++uid,kind,t,s,pos:V(x,height(x,z),z),vel:V(),yaw:o.yaw||0,h:s.h,r:s.r,state:'idle',speed:0,cds:{},wait:.6,flash:0,push:V(),broken:[],tint:o.tint||0,lvl:1,pet:true,order:'follow',...o}}
  function join(q){
    const a=G.player.yaw+PI+(out.length?.7:-.7),e=make(q.kind,G.p.x-sin(a)*2.6,G.p.z+cos(a)*2.6,{q,tint:q.tint,yaw:PI-G.player.yaw,f:E.stats(q)});e.max=e.f.max;e.hp=max(1,q.hp*e.max);out.push(e);e.loaded=B.dress(e).catch(x=>console.error(q.kind,x));puff(e);return e}
  // The boot path calls this only for an explicitly requested clean solo world.
  E.practice=async flight=>{
    const s=S()
    if(flight==='ray')P.reset(-69,409,0)
    else P.reset(26,262,0)
    G.world.clock=.365
    G.graceUntil=G.t+90
    G.practice=flight||'taming'
    if(!flight){
      s.bag['bait-sweet']=4
      const stag=B.spawn('stag',26,250.5,{yaw:PI-.55,tint:2})
      stag.wander={x:stag.pos.x,z:stag.pos.z,t:Infinity}
      g.see('stag');E.track('stag')
      return
    }
    s.bag.saddle=1
    const kind=flight==='stormwing'?'heron':flight
    const q={id:'practice-'+kind,kind,name:skies[kind]?.pet||(kind==='heron'?'Kestrel':species[kind].name),lvl:6,xp:0,bond:80,hp:1,trait:'swift',tint:0,sk:{},kills:0,day:1,down:0}
    s.pets.push(q);g.see(q.kind);E.call(q)
    const e=out.find(e=>e.q===q)
    await e.loaded
    e.pos.copy(G.p)
    G.hero.root.position.copy(G.p)
    P.pitch=.26
    E.ride(q)
  }
  const puff=e=>{G.fx.dust?.(e.pos,14);G.fx.emit(V(e.pos.x,e.pos.y+e.h*.5,e.pos.z),0xa9e79a,1.3,16)}
  function part(e){if(P.mount===e)E.dismount();puff(e);keep(e);const i=out.indexOf(e);if(i>=0)out.splice(i,1);B.undress(e)}
  const keep=e=>{e.q.hp=clamp(e.hp/e.max,0,1)}
  // Bring the bodies in the world into line with the team.
  E.sync=()=>{const s=S(),n=E.slots();s.team=s.team.filter(id=>E.find(id)).slice(0,n);for(const e of [...out])if(s.away||!s.team.includes(e.q.id))part(e);if(!s.away&&!G.player.dead)for(const id of s.team){const q=E.find(id);if(!out.some(e=>e.q===q)&&!(q.down>0))join(q)}for(const e of out){const k=e.hp/e.max;e.f=E.stats(e.q);e.max=e.f.max;e.hp=k*e.max}aura();G.hud.pets()}
  E.call=q=>{const s=S();if(airborne()&&!s.team.includes(q.id)&&s.team.length>=E.slots())return landFirst();if(q.down>0)return G.hud.toast(q.name+' is still recovering');if(!s.team.includes(q.id)){if(s.team.length>=E.slots())s.team.pop();s.team.unshift(q.id)}s.away=false;E.sync();G.persist()}
  E.rest=q=>{if(P.mount?.q===q&&airborne())return landFirst();S().team=S().team.filter(i=>i!==q.id);E.sync();G.persist()}
  E.whistle=()=>{if(airborne())return landFirst();const s=S();if(!s.pets.length)return G.hud.toast('No companions yet. Weaken a beast and throw bait with T.');if(!s.team.length){const q=s.pets.find(q=>!(q.down>0));if(!q)return G.hud.toast('Everyone is still recovering');s.team=[q.id];s.away=true}
    sound('take');if(!s.away&&out.length){s.away=true;E.sync();return G.hud.toast('Sent home to rest')}
    s.away=false;E.sync();G.hud.toast(out.length?out.map(e=>e.q.name).join(' and ')+' came running':E.find(s.team[0]).name+' is still recovering')}
  E.rename=(q,n)=>{n=String(n).replace(/[^\p{L}\p{N} '-]/gu,'').trim().slice(0,14);if(n){q.name=n;G.persist();G.hud.pets()}}
  E.release=q=>{if(P.mount?.q===q&&airborne())return landFirst();const s=S();E.rest(q);s.pets=s.pets.filter(x=>x!==q);G.xp(20+8*q.lvl,'keeper');G.hud.toast(q.name+' went back to the wild');G.persist()}
  E.choose=(q,i,k)=>{if(q.lvl<skillLevels[i]||q.sk[i]===k)return;const c=q.sk[i]!=null?25*q.lvl:0;if(c&&S().coins<c)return G.hud.toast('Not enough coins');if(c)G.coins(-c);q.sk[i]=k;sound('relic');E.sync();G.persist()}
  E.bond=(q,n)=>{const a=hearts(q);q.bond=min(100,q.bond+n*(1+.2*g.rank('friends'))*(1+(traits[q.trait]?.bond||0)));const b=hearts(q);if(b>a){sound('relic');G.hud.toast(b===2&&tames[q.kind].ride?q.name+' trusts you enough to be ridden':b===5?q.name+' is kindred now. It recovers twice as fast.':q.name+' trusts you more');E.sync()}}
  E.feed=(q,id)=>{const d=diets[tames[q.kind].diet];if(!d.food.includes(id)||!G.count(id))return;const e=out.find(e=>e.q===q)
    if(q.down>0||q.full>0&&(e?e.hp>=e.max:q.hp>=1))return
    G.pay({[id]:1});const h=.35;if(e){e.care=1.45;e.hp=min(e.max,e.hp+e.max*h);keep(e);G.fx.emit(V(e.pos.x,e.pos.y+e.h,e.pos.z),0x9df08c,1,12)}else q.hp=min(1,q.hp+h);if(!(q.full>0)){E.bond(q,5);q.full=75;g.practise('keeper',5)}sound('take');G.persist()}
  E.gain=(q,n)=>{
    if(q.lvl>=PETCAP)return
    const before=q.lvl
    q.xp+=round(n*(1+.2*g.rank('friends'))*(1+(traits[q.trait]?.xp||0)))
    while(q.lvl<PETCAP&&q.xp>=petNeed(q.lvl)){q.xp-=petNeed(q.lvl);q.lvl++}
    if(q.lvl>=PETCAP)q.xp=0
    if(q.lvl>before){
      E.sync()
      const e=out.find(e=>e.q===q)
      if(e){e.hp=e.max;if(!S().settings.calm&&!matchMedia('(prefers-reduced-motion: reduce)').matches)G.fx.seal(V(e.pos.x,e.pos.y+.1,e.pos.z),0x9df08c,3)}
      G.hud.companion(q,skillLevels.some(l=>before<l&&l<=q.lvl))
    }
  }
  // What the companions out in the world lend their keeper.
  const aura=()=>{const a=G.aura={dmg:0,cut:0,mana:0,regen:0,speed:0,share:0,feast:0};for(const e of out){if(e.fallen)continue;const f=e.f;a.dmg+=f.fury||0;a.cut+=f.mate||0;a.mana+=f.mana||0;a.regen+=f.moss||0;a.speed+=f.wind||0;a.share+=f.share||0}}
  G.aura={dmg:0,cut:0,mana:0,regen:0,speed:0,share:0}
  // ---- fighting
  function hit(e,o,a,k=1){
    if(!usable(o))return 0
    const f=e.f;let n=a.dmg*f.pw*k*(.92+random()*.16);if(f.ambush&&!e.met?.has(o.id)){n*=f.ambush;(e.met??=new Set()).add(o.id)}if(f.scent&&o.hp<o.max*.4)n*=1+f.scent;if(f.fury)n*=1+f.fury
    const st={pet:true,school:'beast',name:'',element:a.elem==='poison'?null:a.elem,weight:.35,crit:f.crit+(e.t.dmg?.04:0)};if(f.burn||a.burn)st.burn=max(f.burn||0,a.burn||0);if(f.slow||a.slow)st.slow=max(f.slow||0,a.slow||0);if(f.stun&&!o.boss)st.stun=f.stun;if(f.mark)st.mark=f.mark
    if(e.s.sky&&a.kb){st.petPush=a.kb;st.source=e.pos}
    const d=G.combat.damage(o,n,st)
    if(d>0&&P.mount===e&&e.saddle)earn(e.saddle,25,G.t)
    if(f.flurry&&random()<f.flurry)setTimeout(()=>usable(o)&&G.combat.damage(o,n*.8,st),140);if(f.drain&&!G.player.dead)G.heal(d*f.drain,true)
    if(f.splash)for(const q of G.foes())if(q!==o&&usable(q)&&gap(q.pos,o.pos)<3.4+(q.r||0))G.combat.damage(q,n*f.splash,{...st,burn:0});return d}
  E.missile=(e,o,a)=>hit(e,o,a)
  const usable=o=>o&&!o.dead&&!o.gone&&!o.pvp&&!o.ghost&&o.state!=='bait'&&o.state!=='calm'&&
    o!==T_.m&&!T_.flying.some(b=>b.m===o)&&o.kind!==S().tameTrail
  function attack(e,i,x,z,yaw,send=true,call=null){
    const a=e.s.moves[i];if(!a)return;e.act={a,call,t:0,tx:x,tz:z,yaw,x0:e.pos.x,z0:e.pos.z,rate:1.2*(1+(e.f?.haste||0)*.4)};if(!e.mounted)e.yaw=yaw;e.state='attack';if(a.shape==='circle'&&!a.leap&&!a.targeted){e.act.tx=e.pos.x+sin(yaw)*(a.ahead||2);e.act.tz=e.pos.z+cos(yaw)*(a.ahead||2)}
    if(a.shape==='rain'){e.act.drops=[];for(let k=0;k<a.n;k++){const q=k*2.4,r=k?2+k%3:0;e.act.drops.push({x:x+sin(q)*r,z:z+cos(q)*r,at:a.wind+k*.09})}e.act.end=a.wind+a.n*.09+.5}
    if(send&&!e.ghost)G.net.send('act',{s:'pet',p:e.q.id,i,...(call?{call}:{}),x:+x.toFixed(1),z:+z.toFixed(1),y:+yaw.toFixed(2)})}
  function acting(e,dt){
    const k=e.act,a=k.a;k.t+=dt*k.rate
    if(k.call){
      if(!k.done&&k.t>=a.wind){
        k.done=true
        resolveCall(G,e,k.call,usable)
        if(!e.ghost)fieldSound('roar',0,1.2)
      }
      if(k.t>=a.end){e.act=null;e.wait=.25}
      return
    }
    if(e.mounted&&!e.ghost&&!k.pushed&&k.t>=a.wind*.6){
      k.pushed=true
      const v=V(sin(k.yaw),0,cos(k.yaw))
      if(a.dash)P.knock(v,min(15,a.dash*1.5))
      else if(a.leap&&!e.airborne)P.knock(v,8,5.5)
    }
    if(!e.mounted){if(a.leap){const q=clamp((k.t/a.wind-.42)/.58,0,1);if(k.t<a.wind&&q>0){e.pos.x=k.x0+(k.tx-k.x0)*q*.85;e.pos.z=k.z0+(k.tz-k.z0)*q*.85;e.lift=min(a.leap,2.4)*4*q*(1-q)}else e.lift=0}
      if(a.dash){const d=smoothstep(k.t,a.wind*.8,a.wind+.5),n=(d-(k.d||0))*min(a.dash,gap({x:k.x0,z:k.z0},{x:k.tx,z:k.tz}));k.d=d;e.pos.x+=sin(k.yaw)*n;e.pos.z+=cos(k.yaw)*n}}
    if(k.drops)for(const d of k.drops)if(!d.hit&&k.t>=d.at){d.hit=1;B.boom(a,d.x,d.z,a.reach*.7);if(!e.ghost)for(const o of G.foes())if(usable(o)&&hypot(o.pos.x-d.x,o.pos.z-d.z)<a.reach+o.r)hit(e,o,a,.6)}
    if(!k.done&&k.t>=a.wind){k.done=true
      if(a.heal){
        if(!e.ghost){
          G.heal(22,true)
          for(const friend of out)if(!friend.fallen&&friend.pos.distanceTo(e.pos)<12){
            friend.hp=min(friend.max,friend.hp+friend.max*.18);keep(friend)
          }
        }
        const at=e.pos.clone().setY(e.pos.y+e.h*.55)
        G.fx.seal(at,0x6ffbaf,3);G.fx.emit(at,0x8bffc1,1.6,18)
      }else if(a.shape==='bolt')B.shoot(e,a);else if(!k.drops){const reach=a.reach*(e.s.boss===0&&e.t.dmg?.8:1)+e.r*.4;let n=0
      const near=o=>{const R=(o.r||.5)*.9;if(a.shape==='circle')return hypot(o.pos.x-k.tx,o.pos.z-k.tz)<reach+R;const dx=o.pos.x-e.pos.x,dz=o.pos.z-e.pos.z,d=hypot(dx,dz);if(a.shape==='ring')return d<reach+R;if(d>reach+R)return false;return d<e.r+R||abs(wrapA(atan2(dx,dz)-k.yaw))<(a.shape==='line'?.5:(a.arc||1.3)/2+.25)}
      if(!e.ghost)for(const o of G.foes())if(usable(o)&&near(o)&&(a.targeted||abs(o.pos.y-e.pos.y)<5)){hit(e,o,a);n++}
      if(a.shape!=='cone'&&(e.t.dmg||a.elem))B.boom(a,a.shape==='circle'?k.tx:e.pos.x+sin(k.yaw)*min(3,reach*.6),a.shape==='circle'?k.tz:e.pos.z+cos(k.yaw)*min(3,reach*.6),2.2)}}
    if(k.t>=(k.end||a.end)){e.act=null;e.lift=0;e.state='chase';e.wait=(.28+random()*.36)/(1+(e.f?.haste||0))}}
  E.hurt=(e,n,o={})=>{
    if(e.fallen||e.ghost||G.t<G.graceUntil)return;n=max(1,round(n*(1-min(.6,e.f.cut))));e.hp-=n;e.flash=1;e.hurtT=.25;e.lastHurt=G.t;G.hud.number(V(e.pos.x,e.pos.y+e.h+.2,e.pos.z),n,'petbad')
    if(o.beast&&usable(o.beast)&&S().stance!=='calm'&&!e.target)e.target=o.beast
    if(e.hp>0)return;if(e.f.stand&&!(e.stood>G.t)){e.stood=G.t+180;e.hp=e.max*.4;G.fx.seal(V(e.pos.x,e.pos.y+.1,e.pos.z),0x79b8f0,3.4);sound('relic');return G.hud.toast(e.q.name+' stands again')}
    e.hp=0;e.fallen=G.t;e.dead=true;e.deadT=0;e.act=null;e.lift=0;if(P.mount===e)E.dismount();e.q.hp=.3;e.q.down=round(150*(g.rank('medic')?.5:1)*(hearts(e.q)>4?.5:1));G.hud.banner(e.q.name+' has fallen','It limped home and will be back in '+(e.q.down>90?'a few minutes':'a minute'),1);aura();G.persist()}
  // ---- a companion's mind
  function think(e,dt){
    const p=G.p,f=e.f,s=e.s,d=gap(e.pos,p),stance=S().stance||'guard';e.speed=0;e.st=(e.st||0)+dt
    const go=(x,z,v,k=7)=>{const yaw=atan2(x-e.pos.x,z-e.pos.z);e.yaw+=clamp(wrapA(yaw-e.yaw),-dt*k,dt*k);const c=max(0,cos(wrapA(yaw-e.yaw)));e.speed=v*c;e.pos.x+=sin(e.yaw)*e.speed*dt;e.pos.z+=cos(e.yaw)*e.speed*dt}
    if(d>44)e.order='follow'
    if(d>44||e.stuck>5&&d>14){const a=G.player.yaw+PI;e.pos.set(p.x-sin(a)*3,0,p.z+cos(a)*3);e.stuck=0;e.target=null;puff(e);return}
    e.scan=(e.scan||0)-dt
    if(e.scan<=0){e.scan=.3;if(!usable(e.target)||gap(e.target.pos,p)>34)e.target=null
      const town=settlementAt(p.x,p.z,0);if(!e.target&&!town&&e.order!=='stay'&&stance!=='calm'){let b=null,bd=1e9;const mine=G.combat.lastHit&&G.t-G.combat.lastHit.t<6?G.combat.lastHit.e:null
        for(const o of G.foes()){if(!usable(o))continue;const q=gap(o.pos,e.pos),near=gap(o.pos,p);if(near>26)continue;const angry=(o.state==='chase'||o.act||o.state==='roar')&&near<22;if(!(o===mine||angry||stance==='wild'&&near<18&&!o.s.flee))continue;const w=q-(o===mine?7:0)-(o===G.combat.lock?7:0);if(w<bd){bd=w;b=o}}e.target=b}}
    if(!usable(e.target))e.target=null
    const o=e.target
    if(o){const dx=o.pos.x-e.pos.x,dz=o.pos.z-e.pos.z,q=hypot(dx,dz)-o.r*.6,yaw=atan2(dx,dz);e.wait-=dt
      if(e.wait<=0){const c=[];s.moves.forEach((a,i)=>{if(a.heal||a.rage||a.shape==='summon'||a.shape==='blink'||(e.cds[a.id]||0)>G.t)return;const far=a.shape==='bolt'||a.shape==='rain'?a.range[1]:min(a.range[1],a.leap?a.range[1]:(a.reach||3)+e.r*.4);if(q>=a.range[0]-1.2&&q<=far)c.push(i)});if(c.length&&abs(wrapA(yaw-e.yaw))<.6){const i=c[floor(random()*c.length)],a=s.moves[i];e.cds[a.id]=G.t+(a.cd||1.1)*.8/(1+f.haste);attack(e,i,o.pos.x,o.pos.z,yaw);return}}
      const stop=s.keep&&!e.cramped?s.keep*.8:e.r*.8+.9;if(q>stop)go(o.pos.x,o.pos.z,f.run*1.1,8);else e.yaw+=clamp(wrapA(yaw-e.yaw),-dt*6,dt*6);e.stuck=0;return}
    if(e.order==='stay'){if(d>40)e.order='follow';else return}
    // walk at the keeper's shoulder
    const i=out.indexOf(e),side=i?1:-1,r=2.1+e.r,a=G.hero.root.rotation.y,tx=p.x-sin(a)*r*.7+cos(a)*side*r*.8,tz=p.z-cos(a)*r*.7-sin(a)*side*r*.8,q=hypot(tx-e.pos.x,tz-e.pos.z)
    if(d>r+2.4||e.going&&q>.9){e.going=true;const v=clamp(q*1.7,s.walk,max(f.run,G.player.speed*1.12,q>12?13:0));const x0=e.pos.x,z0=e.pos.z;go(tx,tz,v);e.stuck=hypot(e.pos.x-x0,e.pos.z-z0)<.2*v*dt?(e.stuck||0)+dt:max(0,(e.stuck||0)-dt)}else{e.going=false;if(d<r+3){const y=atan2(p.x-e.pos.x,p.z-e.pos.z);if(abs(wrapA(y-e.yaw))>.9||e.turn){e.turn=abs(wrapA(y-e.yaw))>.2;e.yaw+=clamp(wrapA(y-e.yaw),-dt*2.4,dt*2.4)}}}}
  // ---- riding
  // The seated pose drops the ape by a metre, so the root goes above the back.
  E.saddleY=e=>(e.seat??e.t.seat*e.h)+.06
  function tackUp(e){
    e.seated=true
    if(!e.t.ride)return
    e.tack=saddle(e.kind,G.kit)
    e.body.add(e.tack)
  }
  E.mountable=e=>e&&!e.fallen&&e.t.ride&&hearts(e.q)>=2&&G.count('saddle')>0
  const airborne=()=>P.mount?.t.fly&&P.falling
  const landFirst=()=>G.hud.toast("Land before leaving the saddle. Hold C to descend.")
  E.resetFlight=e=>Object.assign(e,{side:0,hover:false,skim:false,ignite:false,vaultTime:0,charge:e.kind==='umbra'?1:0,updraft:false,slip:0,spring:0,braking:false})
  E.ride=preferred=>{
    if(P.mount)return airborne()?landFirst():E.dismount()
    const e=out.filter(e=>(!preferred||preferred===e.q)&&e.t.ride&&!e.fallen).sort((a,b)=>Number(E.mountable(b))-Number(E.mountable(a))||gap(a.pos,G.p)-gap(b.pos,G.p))[0]
    if(!e)return G.hud.toast(out.length?out[0].q.name+' cannot carry a rider':'No companion to ride');if(!G.count('saddle'))return G.hud.toast('You need a saddle. Make one at a workbench.');if(hearts(e.q)<2)return G.hud.toast(e.q.name+' does not trust you enough yet. Two hearts are needed.')
    if(gap(e.pos,G.p)>14)return G.hud.toast(e.q.name+' is too far away');if(P.busy()||G.combat.action||P.falling&&!P.swim.active||G.tame.m||G.tame.flying.length||G.build.active)return G.hud.toast("Finish what you are doing first")
    G.combat.cancel();G.combat.lock=null;P.sit=false;P.guarding=false;P.swim.reset();P.vault(true);G.p.set(e.pos.x,max(e.pos.y,height(e.pos.x,e.pos.z)),e.pos.z);G.velocity.set(0,0,0);P.travel.reset();P.dy=0;P.falling=false;e.act=null;e.lift=0;e.mounted=true;e.saddle=newSaddle();e.target=null;e.order='follow';P.mount=e;P.mountAt=G.t;sound('take');G.hud.school();G.hud.pets()}
  E.dismount=()=>{const e=P.mount;if(!e)return;if(!P.dead)P.vault(false);E.handling.cancel();e.saddle=null;G.combat.lock=null;P.mount=null;P.dismountAt=G.t;E.resetFlight(e);e.mounted=false;e.airborne=false;e.act=null;e.lift=0;const a=e.yaw+PI/2;G.p.x+=sin(a)*(e.r+.7);G.p.z+=cos(a)*(e.r+.7);if(!P.dead)P.launch(3);G.hud.school();G.hud.pets()}
  E.rideTarget=usable
  E.brace=(e,beast)=>brace(G,e,beast)
  E.rideInput=I=>{
    const e=P.mount
    if(I.hit('ride')||I.hit('build')||I.hit('low')&&!e.t.fly)return airborne()?landFirst():E.dismount()
    const i=riderInput(G,e,I,usable)
    if(i<0)return
    const m=E.rideMoves(e)[i===4?0:i]
    if(!m)return
    if(i!==4&&(e.wait>0&&!i||(e.cds[m.id]||0)>G.t))return
    e.saddle.buffer=null
    const o=G.combat.lock||G.combat.soft
    const far=usable(o)&&gap(o.pos,e.pos)<(m.range[1]||6)+6
    const yaw=far?atan2(o.pos.x-e.pos.x,o.pos.z-e.pos.z):atan2(G.aim.x,G.aim.z)
    const d=far?gap(o.pos,e.pos):min(8,m.range[1])
    if(i===4){
      e.saddle.charge=0
      return attack(e,e.s.moves.indexOf(m),e.pos.x,e.pos.z,yaw,true,callFor(e.q))
    }
    e.cds[m.id]=G.t+(m.cd||.9)/(1+e.f.haste)
    attack(e,e.s.moves.indexOf(m),e.pos.x+sin(yaw)*d,e.pos.z+cos(yaw)*d,yaw)
  }
  E.rideMoves=e=>e.s.moves.filter(a=>!a.rage&&a.shape!=='summon'&&a.shape!=='blink').slice(0,4)
  function carry(e,dt){
    const g0=max(height(G.p.x,G.p.z),-e.h*.45);e.pos.copy(G.p);e.lift=max(0,G.p.y-g0);e.speed=P.speed;e.wait=max(0,(e.wait||0)-dt)
    e.foot=P.falling?0:(e.foot||0)+P.speed*dt;if(e.foot>e.h*1.5&&!P.falling){e.foot=0;sound('step')}
    if(e.f.ram&&P.speed>10){e.ramT=(e.ramT||0)-dt;if(e.ramT<=0)for(const o of G.foes())if(usable(o)&&gap(o.pos,G.p)<e.r+o.r+1){e.ramT=.5;hit(e,o,{dmg:26},1);P.shake=.25}}
  }
  // ---- bait and calm
  const T_=G.tame={m:null,on:false,trust:0,mood:0,next:0,miss:0,idle:0,flying:[]}
  const me=()=>G.net.pid,order=(m,k,o={})=>{const h={m:m.id,n:0,by:me(),tame:k,...o};if(G.net.auth)E.host(h);else G.net.send('hit',h)}
  const baitG=new T.IcosahedronGeometry(.16,1),baitM=Object.fromEntries([['meat',0xb8543c],['sweet',0xffb03a],['spirit',0xa77bff],['royal',0xffe27a]].map(([k,c])=>[k,new T.MeshStandardMaterial({color:c,roughness:.6,emissive:c,emissiveIntensity:.35})]))
  // Why this beast cannot be baited right now. Empty means it can.
  E.why=m=>{const t=tames[m.kind],n=m.s.name;if(!t)return n+' cannot be tamed';const k=g.mastery('keeper').level
    if(m.boss&&!g.rank('king'))return 'Only a Kingmaker can tame great beasts';if(m.boss&&!S().trophies.includes(m.kind))return 'Slay '+n+' once before you try to tame it';if(!m.boss&&k<t.mastery)return `${n} needs Beastkeeper mastery ${t.mastery}. You have ${k}.`
    if(m.state==='bait'||m.state==='calm')return 'It is already eating';if(m.wary>G.t)return n+' is too wary. Wait a moment.';if(m.summoned)return 'Summoned beasts cannot be tamed';if(m.hp/m.max>weakAt(m)&&!t.shy)return `${n} is too strong. Bring it below ${round(weakAt(m)*100)}% health.`
    if(S().pets.length>=g.stable())return 'Your stable is full';return ''}
  E.ready=m=>!m.dead&&!E.why(m)
  // A marked species is off limits to this keeper's pack, including
  // missiles and follow-up hits that are already in flight.
  E.track=kind=>{
    if(!Object.hasOwn(tames,kind))return
    S().tameTrail=S().tameTrail===kind?null:kind
    for(const e of out)if(!usable(e.target))e.target=null
    G.persist()
  }
  E.trail=()=>{
    const kind=S().tameTrail
    if(!Object.hasOwn(tames,kind))return null
    let near=null,distance=120
    for(const m of G.beasts){
      if(m.kind!==kind||m.dead||m.summoned)continue
      const d=gap(m.pos,G.p)
      if(d<distance){near=m;distance=d}
    }
    const roost=skies[kind]
    if(!near&&roost)distance=gap(roost,G.p)
    return {kind,near,roost,distance,bait:diets[tames[kind].diet].bait}
  }
  E.focusGuide=()=>{
    if(P.mount)return null
    const m=target()
    if(m&&tames[m.kind]&&gap(m.pos,G.p)<19&&!G.count(diets[tames[m.kind].diet].bait)){
      g.see(m.kind)
      return m.kind
    }
    return Object.hasOwn(tames,S().tameTrail)?S().tameTrail:null
  }
  E.hint=()=>{
    if(P.mount||T_.m||T_.flying.length)return ''
    const m=target()
    if(!m||m.dead||gap(m.pos,G.p)>19)return ''
    if(!S().guide[m.kind]){g.see(m.kind);G.persist()}
    const t=tames[m.kind]
    if(!t)return ''
    const why=E.why(m),id=diets[t.diet].bait,rare=tints[m.tint],marked=m.kind===S().tameTrail
    const label=rare?`<em style="color:${rare.css}">${rare.name}</em> `:''
    if(!why)return G.count(id)?`<kbd>${G.input.pad?'R1 + ←':G.input.touch?'Tame':'T'}</kbd>Throw ${items[id].name} to ${label}${m.s.name} <small>×${G.count(id)}${E.handling.steady(m)?' · +8% trust':''}</small>`:
      `${label}${m.s.name} wants ${items[id].name} · <kbd>O</kbd>Field guide`
    if(marked||G.combat.lock===m||m.hp/m.max<=weakAt(m))return why
    return rare?`${label}${m.s.name} · Rare coat`:''
  }
  function target(){const l=G.combat.lock;if(l&&!l.pvp&&!l.gone&&!l.dead)return l;let b=null,s=1e9;for(const m of G.beasts){if(m.dead)continue;const dx=m.pos.x-G.p.x,dz=m.pos.z-G.p.z,d=hypot(dx,dz);if(d>19)continue;const c=(dx*G.aim.x+dz*G.aim.z)/max(.1,d);if(c<.5&&d>4)continue;const q=d*(1.9-c)-(E.ready(m)?9:0)-(m.kind===S().tameTrail?5:0);if(q<s){s=q;b=m}}return b}
  E.key=()=>{ // T: bait if it can be tamed, otherwise a word to the companion
    if(P.busy()||P.dead||T_.m||T_.flying.length)return;const m=target(),why=m?E.why(m):'';if(m&&!why){const id=diets[tames[m.kind].diet].bait;if(G.count(id)&&gap(m.pos,G.p)<19)return toss(m,id);return G.hud.toast(G.count(id)?'Get closer':`${m.s.name} wants ${items[id].name}. Make some with J.`)}
    if(m&&why&&m.kind===S().tameTrail)return G.hud.toast(why)
    if(out.length){const alive=out.filter(e=>!e.fallen);if(m&&usable(m)){alive.forEach(e=>{e.target=m;e.order='follow';e.scan=1});sound('take');return G.hud.toast(alive.map(e=>e.q.name).join(' and ')+' goes for '+m.s.name)}
      const stay=alive.some(e=>e.target||e.order==='stay')?'follow':'stay';alive.forEach(e=>{e.target=null;e.order=stay});sound('take');G.hud.pets();return G.hud.toast(stay==='stay'?'Stay here':'Come back')}
    G.hud.toast(why||'Look at a beast to throw bait. Weaken it first.')}
  function toss(m,id){
    for(const e of out)if(e.target===m){e.target=null;e.act=null;e.lift=0}
    G.pay({[id]:1});const diet=tames[m.kind].diet,b=new T.Mesh(baitG,baitM[diet]);b.castShadow=true;G.scene.add(b);const from=V(G.p.x,G.p.y+1.4,G.p.z),d=V(G.p.x-m.pos.x,0,G.p.z-m.pos.z).normalize(),to=V(m.pos.x+d.x*(m.r+1),0,m.pos.z+d.z*(m.r+1));to.y=max(0,height(to.x,to.z))+.12;P.reach=1;sound('roll');T_.flying.push({b,from,to,t:0,m,id,steady:E.handling.steady(m)});G.hero.root.rotation.y=atan2(-d.x,-d.z)}
  function land(q){const m=q.m;if(P.dead||P.mount||m.dead||m.gone||E.why(m)){G.give(q.id,1,true);G.hud.toast('It lost interest');q.b.removeFromParent();return}
    Object.assign(T_,{m,method:approach(S()),shield:false,chain:0,on:false,hold:false,precise:0,perfect:0,keep:0,fx:0,span:1.6,steady:!!q.steady,trust:.06+.05*(g.tier(m.kind)>2?1:0)+(q.steady ? .08 : 0),mood:0,next:1.6,miss:0,idle:0,bait:q.b,age:0,open:false,lock:false});m.state='bait';order(m,'bait',{x:+q.to.x.toFixed(2),z:+q.to.z.toFixed(2)});G.fx.emit(q.to,0xffd98a,.8,8);g.see(m.kind)}
  function clearBait(){T_.bait?.removeFromParent();T_.bait=null;T_.m=null;T_.on=false;if(P.work?.tame)P.work=null;G.hud.tame(null)}
  E.offer=()=>{
    const m=T_.m
    if(m&&!m.dead&&!m.gone&&gap(m.pos,G.p)-m.r<2.8)return {s:-9,label:'Calm '+m.s.name,run(){}}
  }
  function calming(dt,I){
    const t=T_,m=t.m
    if(!m)return
    if(m.dead||m.gone)return clearBait()
    if(P.dead||P.mount){order(m,'spook',{soft:1});return clearBait()}
    const profile=tames[m.kind],d=gap(m.pos,G.p)-m.r
    t.age+=dt
    if(t.age>1.2&&m.state!=='bait'&&m.state!=='calm'){G.hud.toast(m.s.name+' was startled');return clearBait()}
    t.distance=max(0,d-2.8)
    const near=d<2.8&&!P.falling&&!G.ui.modal&&!G.build.active&&!G.combat.action
    const held=I.down('use')
    if(!held)t.lock=false
    const hold=near&&held&&!t.lock
    if(hold&&!t.on){
      t.on=true;order(m,'calm')
      if(P.work&&!P.work.tame)P.work=null
    }
    const released=t.hold&&near&&I.up('use')&&!held
    t.hold=hold
    t.idle=hold?0:t.idle+dt
    if(t.idle>(t.on?8:17)||d>22){order(m,'spook',{soft:1});G.hud.toast(m.s.name+' lost interest');return clearBait()}
    if(!t.on)return G.hud.tame(t)
    t.keep-=dt
    if(t.keep<=0&&d<7){t.keep=.8;order(m,'calm')}
    if(hold){
      if(!P.work)P.work={phase:0,type:'petting',still:true,tame:true}
      if(P.work.tame)Object.assign(P.work,{x:m.pos.x,z:m.pos.z,phase:.46+.18*sin(G.t*4.4)})
    }else if(P.work?.tame)P.work=null
    t.perfect=max(0,t.perfect-dt)
    // A single well-timed release per warning. Pausing, stepping back
    // or tapping after the warning started cannot earn extra trust.
    if(released&&t.mood===1&&t.eligible){
      t.eligible=false
      t.precise++
      if(++t.chain===2){
        t.shield=true
        G.hud.toast('Trust shield · The next mistake is forgiven')
      }
      t.perfect=.85
      t.trust+=m.boss?.047:.079
      sound('take')
      G.fx.emit(V(m.pos.x,m.pos.y+m.h*.72,m.pos.z),0xffd88e,1,10)
    }
    if(!hold)t.eligible=false
    t.next-=dt
    if(t.next<=0){
      t.mood=(t.mood+1)%3
      const wild=.84+.07*(m.lvl||1)+(m.boss?.28:0)
      // Skittish stags hesitate, predators give a shorter warning.
      const warning=warningTime(profile,m.boss)*approaches[t.method].span
      t.span=[(1.7+random()*.87)/wild,warning,.84*wild][t.mood]
      t.next+=t.span
      if(t.mood===1){t.eligible=hold;fieldSound('alarm',0,.7)}
      if(t.mood===2)G.fx.emit(V(m.pos.x,m.pos.y+m.h,m.pos.z),0xff8050,1.1,7)
    }
    if(hold&&t.mood===0){
      const base=4.4+.9*(m.lvl||1)+(m.boss?6:0)+species[m.kind].xp/(m.boss?200:28)
      t.trust+=dt/base*approaches[t.method].gain*(1+.15*g.rank('gentle'))*(g.tier(m.kind)>2?1.1:1)*(profile.shy?1.1:1.35-m.hp/m.max*.6)
      t.fx-=dt
      if(t.fx<=0){
        t.fx=.22
        G.fx.emit(V(m.pos.x+(random()-.5)*m.r,m.pos.y+m.h*.83,m.pos.z+(random()-.5)*m.r),0x9df08c,.7,2)
      }
    }else if(hold&&t.mood===2&&t.span-t.next>.13){
      t.chain=0;t.lock=true;t.mood=0;t.span=t.next=1.6;P.work=null
      if(t.shield){
        t.shield=false
        G.hud.toast('Shield spent · Release and try again')
        return G.hud.tame(t)
      }
      t.miss++;t.trust=max(0,t.trust-.2)
      G.hurt(m.s.moves[0].dmg*.55*(1+.1*(m.lvl-1)),'bite',{from:m.pos,kb:2.2,beast:m});sound('impact')
      if(P.dead||t.miss>=3||t.trust<=0){order(m,'spook');G.hud.toast(m.s.name+' broke free');return clearBait()}
      G.hud.toast('Release when the bell rings.')
    }else if(!hold&&t.mood===0)t.trust=max(0,t.trust-dt*.025)
    if(t.trust>=1){
      m.precise=t.precise
      order(m,'done')
      return clearBait()
    }
    G.hud.tame(t)
  }
  // The client that thinks for the monsters settles every taming.
  E.host=h=>{const m=B.byId.get(h.m);if(!m||m.dead)return
    if(h.tame==='bait'){if(m.tamer&&m.tamer!==h.by&&(m.state==='bait'||m.state==='calm'))return;Object.assign(m,{state:'bait',st:0,act:null,lift:0,lure:{x:h.x,z:h.z},tamer:h.by,burnUntil:0,burn:0});m.threat.clear()}
    else if(m.tamer!==h.by)return;else if(h.tame==='calm'){m.state='calm';m.act=null;m.calmAt=G.t}
    else if(h.tame==='spook'){m.tamer=0;m.wary=G.t+(h.soft?2:12);m.st=0;m.state=m.s.flee?'flee':'chase';m.wait=.3;if(!h.soft)m.hp=min(m.max,m.hp+m.max*.12)}
    else if(h.tame==='done'){G.net.send('ev',{k:'tamed',m:m.id,by:h.by});E.tamed(m,h.by)}}
  E.tamed=(m,by)=>{if(m.gone)return;if(m.boss){const b=B.boss.get(m.spot);if(b){b.ready=G.t+480;b.m=null}}B.drop(m);if(G.combat.lock===m)G.combat.lock=null
    if(by!==me()){const q=G.net.peers.get(by);G.hud.toast((q?.name||'A friend')+' tamed '+m.s.name);return}adopt(m)}
  function adopt(m){
    const s=S(),l=Object.keys(traits),used=new Set(s.pets.map(q=>q.name)),free=petNames.filter(n=>!used.has(n)),q={id:'b'+Date.now().toString(36)+floor(random()*1296).toString(36),kind:m.kind,name:free[floor(random()*free.length)]||'Friend',lvl:clamp((m.lvl||1)*2-1,1,9)+(m.boss?4:0),xp:0,bond:20+min(6,(m.precise||0)*2),hp:.7,trait:l[floor(random()*l.length)],tint:m.tint||0,sk:{},kills:0,day:G.world.day,down:0}
    if(s.tameTrail===q.kind)s.tameTrail=null
    E.latest=q.id
    s.pets.push(q);G.stat('tamed');sound('promotion');fieldSound('roar',0,1.3);G.fx.seal(V(m.pos.x,m.pos.y+.1,m.pos.z),0x9df08c,5);G.fx.emit(V(m.pos.x,m.pos.y+m.h*.6,m.pos.z),0x9df08c,2,30);G.hud.tamed(q,m)
    const n=round((40+m.s.xp*(m.boss?.8:1.6))*(1+.2*((m.lvl||1)-1))*(q.tint?1.5:1));g.study(m.kind,'t');G.progress?.('tame',m.kind);G.progress?.('tame','any')
    if(s.team.length<E.slots()){s.team.push(q.id);s.away=false;E.sync();const e=out.find(e=>e.q===q);if(e){e.pos.copy(m.pos);e.yaw=m.yaw}}G.xp(n,'keeper');G.persist()}
  // ---- what happens around them
  E.onKill=(m,xp)=>{for(const e of out)if(!e.fallen){e.q.kills++;E.gain(e.q,xp);E.bond(e.q,m.boss?6:.7);if(e.f.feast)e.hp=min(e.max,e.hp+e.max*e.f.feast);g.practise('keeper',max(2,round(xp*.3)))}}
  E.targets=()=>{const l=[];for(const e of out)if(!e.fallen&&!e.mounted)l.push({id:'p'+me(),pos:e.pos,dead:false,vel:e.vel,pet:true,pull:e.f.pull||0});for(const p of G.net.peers.values())for(const e of p.pets?.values()||[])if(!e.dead&&!e.mounted)l.push({id:'p'+p.id,pos:e.pos,dead:false,vel:e.vel,pet:true,pull:e.pull||0});return l}
  E.strike=(m,a,test,at)=>{for(const e of out)if(!e.fallen&&!e.mounted&&test(e.pos))E.hurt(e,a.dmg*(1+.14*(m.lvl-1))*(m.enraged?1.15:1),{beast:m})}
  E.near=(p,r)=>out.find(e=>!e.fallen&&!e.mounted&&hypot(e.pos.x-p.x,e.pos.z-p.z)<r+e.r*.7&&p.y<e.pos.y+e.h+.4)
  E.greet=()=>{ // E beside a companion
    for(const e of out){if(e.fallen||e.mounted)continue;const d=gap(e.pos,G.p)-e.r;if(d>1.9)continue;return {s:d+.55,label:'Pet '+e.q.name,hold:1.1,type:'petting',x:e.pos.x,z:e.pos.z,run(){e.care=1.35;G.fx.emit(V(e.pos.x,e.pos.y+e.h,e.pos.z),0xff9ab0,.9,8);if(e.q.pet>0)return G.hud.toast(e.q.name+' leans into your hand');e.q.pet=100;E.bond(e.q,3);g.practise('keeper',3);G.hud.toast(e.q.name+' likes that')}}}return null}
  // ---- friends' companions
  const wear=e=>{if(!e.body)return;if(!e.seated)tackUp(e);if(e.tack){e.tack.visible=!!e.mounted||!e.ghost&&!!E.mountable(e);if(e.tack.visible)placeSeat(e)}}
  E.back=e=>(e.t.back||0)*e.h
  E.seatPeer=(p,root)=>{
    for(const e of p.pets?.values()||[])if(e.mounted&&e.tack){
      // Use the same interpolated position for both ends of the saddle.
      e.body.position.add(rootDelta.subVectors(p.pos,e.pos))
      seatRider(e,root)
      return e.motion
    }
  }
  const rootDelta=V()
  E.pack=()=>out.map(e=>[e.q.id,e.kind,+e.pos.x.toFixed(2),+e.pos.z.toFixed(2),+e.yaw.toFixed(2),round(e.hp/e.max*100),+(e.speed||0).toFixed(1),e.fallen?1:0,+(e.lift||0).toFixed(2),e.q.name,e.tint,e.mounted?1:0,e.q.lvl,e.f.pull||0,e.ignite?1:e.hover?2:e.skim?3:e.vaultTime?4:e.braking?5:e.spring?6:e.updraft?7:e.slip?8:0,round((e.side||0)*100)])
  E.unpack=(p,rows)=>{p.pets??=new Map();const seen=new Set();for(const r of Array.isArray(rows)?rows.slice(0,2):[]){const [id,kind,x,z,yaw,hp,v,down,lift,name,tint,mounted,lvl,pull,mode,side]=r;if(!tames[kind]||![x,z,yaw,hp,v,lift].every(Number.isFinite))continue;seen.add(id);let e=p.pets.get(id);if(!e){e=make(kind,x,z,{yaw,tint:tints[tint]?tint:0,ghost:true,name:String(name).slice(0,14)});p.pets.set(id,e);B.dress(e).catch(()=>{});puff(e)}e.net={x,z,yaw,v,lift};e.hp=hp;e.max=100;e.name=String(name).slice(0,14);e.lvl=+lvl||1;e.pull=+pull||0;e.mounted=!!mounted
      e.ignite=mode===1;e.hover=mode===2;e.skim=mode===3;e.vaultTime=mode===4?1:0
      e.braking=mode===5;e.spring=mode===6?1:0;e.updraft=mode===7;e.slip=mode===8?1:0
      e.side=Number.isFinite(side)?clamp(side*.01,-1,1):0
      if(down&&!e.dead){e.dead=true;e.deadT=0}}
    for(const [id,e] of p.pets)if(!seen.has(id)){B.undress(e);p.pets.delete(id)}}
  E.leave=p=>{for(const e of p.pets?.values()||[])B.undress(e);p.pets?.clear()}
  E.ghostAct=(p,m)=>{const e=p.pets?.get(m.p);if(e&&Number.isInteger(m.i)&&[m.x,m.z,m.y].every(Number.isFinite))attack(e,m.i,m.x,m.z,m.y,false,Object.hasOwn(calls,m.call)?m.call:null)}
  // ---- each frame
  let slow=0,forage=150,rideFar=0
  E.tick=(dt,I)=>{
    const live=!P.dead&&!G.ui.modal&&!G.talking&&!G.build.active
    for(let i=T_.flying.length-1;i>=0;i--){const q=T_.flying[i];q.t+=dt/.62;if(q.t>.68)P.reach=0;const k=min(1,q.t);q.b.position.lerpVectors(q.from,q.to,k);q.b.position.y+=2.2*4*k*(1-k)*.5;q.b.rotation.x+=dt*9;if(k>=1){T_.flying.splice(i,1);land(q)}}
    if(!live&&P.mount?.saddle){P.mount.saddle.brace=false;P.mount.saddle.buffer=null}
    E.handling.tick(dt)
    const watch=live&&!P.mount&&!T_.m&&!T_.flying.length&&S().tameTrail?target():null
    E.handling.observe(watch&&watch.kind===S().tameTrail&&E.ready(watch)?watch:null,dt)
    if(live&&!P.mount){if(I.hit('tame'))E.key();if(I.hit('ride')&&P.dismountAt!==G.t&&!T_.flying.length)E.ride()}if(live&&I.hit('whistle'))E.whistle()
    calming(dt,I)
    for(const e of [...out]){
      const x=e.pos.x,z=e.pos.z
      if(e.fallen){B.body(e,dt);wear(e);if(G.t-e.fallen>4.5)part(e);continue}
      if(P.dead&&e.target==null)e.scan=1
      if(e.mounted){carry(e,dt);if(e.act)acting(e,dt)}else if(e.act)acting(e,dt);else think(e,dt)
      if(G.t-(e.lastHurt||-9)>7&&!e.target)e.hp=min(e.max,e.hp+e.max*.018*(g.rank('medic')?2:1)*dt)
      B.body(e,dt);wear(e)
      if(e.mounted&&P.pose?.ride){
        seatRider(e,G.hero.root)
        P.placeVault()
        P.pose.dragonFlight=e.motion
        G.hero.update(dt,G.t,P.pose)
      }
      e.vel.set((e.pos.x-x)/max(dt,1e-3),0,(e.pos.z-z)/max(dt,1e-3))}
    for(const p of G.net.peers.values())for(const e of p.pets?.values()||[]){const n=e.net,k=1-Math.exp(-dt*10);if(e.mounted&&p.hero){e.pos.copy(p.pos);e.lift=max(0,p.pos.y-max(height(p.pos.x,p.pos.z),-e.h*.45));e.yaw=p.yaw;e.vertical=p.d?.[8]||0;e.airborne=!!p.d?.[7];e.clearance=p.d?.[9]||0}else{if(!e.act){if(hypot(n.x-e.pos.x,n.z-e.pos.z)>12){e.pos.x=n.x;e.pos.z=n.z}e.pos.x+=(n.x-e.pos.x)*k;e.pos.z+=(n.z-e.pos.z)*k;e.yaw+=wrapA(n.yaw-e.yaw)*k}e.lift=n.lift}e.speed=n.v;if(e.act)acting(e,dt);B.body(e,dt);wear(e)}
    slow-=dt;if(slow<=0){slow=1;const s=S();for(const q of s.pets){if(q.full>0)q.full--;if(q.pet>0)q.pet--;const o=out.find(e=>e.q===q);if(q.down>0){q.down--;if(!q.down){q.hp=max(q.hp,.7);G.hud.toast(q.name+' is ready to go again');if(s.team.includes(q.id)&&!s.away)E.sync()}}else if(!o)q.hp=min(1,q.hp+.012);else if(!o.fallen){keep(o);q.bond=min(100,q.bond+.012)}}
      if(out.some(e=>e.f.forage&&!e.fallen)&&--forage<=0){forage=150;const id=['herb','fruit','resin','petal','egg'][floor(random()*5)];G.give(id,1+floor(random()*3));G.hud.toast(out.find(e=>e.f.forage).q.name+' found something')}}
    if(G.aura.regen&&!P.dead)G.stats.health=min(G.stats.maxHealth,G.stats.health+G.aura.regen*dt)
    if(P.mount&&P.speed>1){rideFar+=P.speed*dt;if(rideFar>30){rideFar=0;g.practise('wayfinder',1);E.bond(P.mount.q,.12)}}}
  return E
}
