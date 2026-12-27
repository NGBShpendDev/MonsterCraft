// How an ape grows. Three things, each earned a different way:
//   Hunter rank   everything you do gives XP, and every rank gives a skill point
//   Mastery       doing one kind of thing opens the deeper tiers of that tree
//   Field guide   hunting or taming a beast teaches you about its kind
import {species} from './beasts.js'
import {sound} from '../ape/foley.js'
const {min,max,round,floor}=Math
export const RANKS=40,MASTERY=20,gates=[1,3,7,12,18]
// Node: id, name, icon, column (tier), row (0-100), ranks, needs one of, text for a rank.
const N=(id,name,icon,tier,y,max,from,text)=>({id,name,icon,tier,y,max,from,text})
const pct=(n,r)=>round(n*r)+'%'
export const trees={
  hunter:{name:'Hunter',icon:'hunt',color:'#f08a5b',how:'Kill monsters and break their parts',each:'Each mastery level adds 1% damage.',nodes:[
    N('hide','Thick Hide','shield',0,26,3,[],r=>`Health +${15*r}.`),
    N('keen','Keen Eye','slash',0,74,3,[],r=>`Critical hits ${pct(3,r)} more often.`),
    N('bark','Barkskin','peak',1,14,3,['hide'],r=>`Take ${pct(5,r)} less damage.`),
    N('well','Deep Well','water',1,42,3,['hide','keen'],r=>`Mana +${12*r}.`),
    N('breaker','Bone Breaker','hammer',1,68,2,['keen'],r=>`Monster parts break ${pct(20,r)} faster.`),
    N('knife','Clean Cuts','cross',1,92,2,['keen'],r=>`Carving often gives ${r} more of each material.`),
    N('blood','Blood Up','flame',2,28,2,['bark','well'],r=>`After a kill, deal ${pct(12,r)} more damage for 10 seconds.`),
    N('opening','Opening','dive',2,72,2,['breaker','knife'],r=>`Fallen monsters take ${pct(15,r)} more damage.`),
    N('second','Second Wind','heart',3,50,1,['blood','opening'],()=>'A blow that would end you leaves you with 30% health. Once every three minutes.'),
    N('apex','Apex Hunter','sun',4,50,1,['second'],()=>'Great beasts can be carved six times, and finishers charge 30% faster.')]},
  keeper:{name:'Beastkeeper',icon:'paw',color:'#8fd67a',how:'Tame beasts, care for them and fight beside them',each:'Each mastery level makes companions hit 1% harder.',nodes:[
    N('gentle','Gentle Hands','hand',0,28,3,[],r=>`Trust grows ${pct(15,r)} faster while you calm a beast.`),
    N('scent','Mud Scent','soul',0,74,2,[],r=>`Wild beasts notice you from ${pct(18,r)} closer.`),
    N('leader','Pack Leader','fang',1,12,3,['gentle'],r=>`Companions deal ${pct(10,r)} more damage.`),
    N('tough','Tough Love','shield',1,44,3,['gentle'],r=>`Companions have ${pct(12,r)} more health.`),
    N('friends','Fast Friends','heart',1,78,2,['gentle','scent'],r=>`Companions gain ${pct(20,r)} more XP and bond.`),
    N('medic','Field Medic','water',2,30,1,['leader','tough'],()=>'Companions heal twice as fast and are back on their feet in half the time.'),
    N('saddle','Saddle Sense','swift',2,74,2,['tough','friends'],r=>`Ridden beasts move ${pct(8,r)} faster.`),
    N('duo','Two Shadows','paw',3,50,1,['medic','saddle'],()=>'Two companions can travel with you at once.'),
    N('king','Kingmaker','crown',4,50,1,['duo'],()=>'Great beasts you have already slain can be tamed when they limp home.')]},
  survivor:{name:'Survivor',icon:'leaf',color:'#e8c65a',how:'Gather, fish, chop, cook and eat',each:'Each mastery level gathers 1% more.',nodes:[
    N('hands','Quick Hands','hand',0,28,3,[],r=>`Gather ${pct(25,r)} more.`),
    N('belly','Iron Belly','heart',0,74,2,[],r=>`Hunger falls ${pct(20,r)} slower.`),
    N('forager','Forager','leaf',1,14,2,['hands'],r=>`${pct(12,r)} chance to turn up something rare while picking.`),
    N('fisher','Patient Line','water',1,48,2,['hands','belly'],r=>`Fish bite ${pct(30,r)} sooner and rare catches come more often.`),
    N('cook','Good Cook','flame',1,82,2,['belly'],r=>`${pct(30,r)} chance that cooking makes one extra.`),
    N('swamp','Swamp Blood','soul',2,30,2,['forager','fisher'],r=>`Poison, fire, webs and cold wear off ${pct(30,r)} sooner.`),
    N('feast','Long Feast','bell',2,74,2,['fisher','cook'],r=>`Food effects last ${pct(40,r)} longer.`),
    N('roots','Deep Roots','rise',3,50,1,['swamp','feast'],()=>'Health comes back twice as fast when you are fed and out of danger.'),
    N('mireborn','Mireborn','sun',4,50,1,['roots'],()=>'Health +40, and hunger falls 40% slower.')]},
  maker:{name:'Maker',icon:'craft',color:'#79b8f0',how:'Build, craft, brew and forge',each:'Each mastery level makes salves and potions heal 1% more.',nodes:[
    N('mason','Mason','wall',0,28,2,[],r=>`Building costs ${pct(15,r)} less.`),
    N('thrift','Nothing Wasted','return',0,74,2,[],r=>`${pct(15,r)} chance to get your materials back when you craft.`),
    N('plate','Layered Plates','shield',1,14,3,['mason'],r=>`Armour is ${pct(8,r)} stronger.`),
    N('haggle','Haggler','sun',1,48,2,['mason','thrift'],r=>`Prices are ${pct(10,r)} better.`),
    N('brew','Strong Brew','water',1,82,3,['thrift'],r=>`Salves and potions heal ${pct(15,r)} more.`),
    N('temper','Keen Edge','blade',2,30,2,['plate','haggle'],r=>`Every weapon hits for ${5*r} more.`),
    N('baiter','Bait Maker','paw',2,74,1,['haggle','brew'],()=>'Every batch of bait makes two extra.'),
    N('fitted','Fitted Sets','gear',3,50,1,['temper','baiter'],()=>'Armour set bonuses need one piece fewer.'),
    N('master','Masterwork','hammer',4,50,1,['fitted'],()=>'Forging gear costs half as much, coins included.')]},
  wayfinder:{name:'Wayfinder',icon:'wing',color:'#7fe0d0',how:'Sprint, climb, swing, glide, ride and explore',each:'Each mastery level adds 0.3% speed.',nodes:[
    N('wind','Long Wind','wave',0,28,3,[],r=>`Stamina +${12*r}.`),
    N('fleet','Fleet Foot','swift',0,74,3,[],r=>`Move ${pct(3,r)} faster.`),
    N('branch','Branch Runner','rise',1,14,2,['wind'],r=>`Climbing, swinging and gliding use ${pct(25,r)} less stamina.`),
    N('slip','Slip Away','spiral',1,48,2,['wind','fleet'],r=>`Dodges keep you safe for ${(.06*r).toFixed(2)} seconds longer.`),
    N('soft','Soft Landing','dive',1,82,2,['fleet'],r=>`Falls hurt ${pct(45,r)} less.`),
    N('lungs','Marsh Lungs','water',2,30,1,['branch','slip'],()=>'Swim 30% faster and hold your breath much longer.'),
    N('sense','Treasure Sense','star',2,74,1,['slip','soft'],()=>'Unopened chests within 90 metres show on your compass, and hold 50% more coins.'),
    N('tail','Tailwind','wing',3,50,1,['lungs','sense'],()=>'Sprinting uses half the stamina.'),
    N('shadow','Shadow Step','bolt',4,50,1,['tail'],()=>'Dodge through an attack and your next hit is always critical.')]}}
export const trackIds=Object.keys(trees)
export const nodeOf={};for(const [t,x] of Object.entries(trees))for(const n of x.nodes)nodeOf[n.id]={...n,track:t}
// Rewards waiting on the road from rank 1 to 40.
export const milestones=[
  {rank:3,title:'Reed Runner',items:{'bait-sweet':3,'bait-meat':3}},{rank:5,title:'Tracker',points:1,coins:80},{rank:8,title:'Pathfinder',items:{saddle:1}},{rank:10,title:'Hunter',points:1,stable:2},
  {rank:13,title:'Fen Stalker',items:{'bait-spirit':3,elixir:2}},{rank:16,title:'Warden',points:1,coins:300},{rank:20,title:'Beastfriend',points:1,stable:2},{rank:24,title:'Slayer',points:1,items:{crystal:6,core:3}},
  {rank:28,title:'Beastlord',points:1,stable:2},{rank:32,title:'Mire Lord',points:1,coins:900},{rank:36,title:'Sealbreaker',points:1,items:{'bait-royal':1}},{rank:40,title:'Keeper of the Mire',points:2,coins:2000}]
export const titleAt=r=>milestones.filter(m=>m.rank<=r).at(-1)?.title||'Drifter'
export const need=l=>round(80+30*(l-1)+2.2*(l-1)**2)
const mneed=l=>30+22*(l-1)+3*(l-1)**2
export function masteryAt(xp){let l=1;while(l<MASTERY&&xp>=mneed(l)){xp-=mneed(l);l++}return {level:l,have:l<MASTERY?xp:0,need:l<MASTERY?mneed(l):0}}
export const guideSteps=k=>species[k]?.boss?[1,2,4]:[1,6,15]
export const guidePoints=g=>(g?.k||0)+3*(g?.t||0)
export const guideTier=(k,g)=>guideSteps(k).filter(n=>guidePoints(g)>=n).length
export function createGrowth(G){
  const S=()=>G.save
  const R=G.growth={
    rank:id=>S().perks[id]||0,
    mastery:t=>masteryAt(S().track[t]||0),
    // Why a node can or cannot be bought. Empty means it can.
    why(id){const n=nodeOf[id],r=R.rank(id);if(r>=n.max)return 'Fully learned';const g=gates[n.tier];if(R.mastery(n.track).level<g)return `Needs ${trees[n.track].name} mastery ${g}`;if(n.from.length&&!n.from.some(f=>R.rank(f)))return 'Learn '+n.from.map(f=>nodeOf[f].name).join(' or ')+' first';if(!S().perkPts)return 'Needs a skill point';return ''},
    learn(id){if(!nodeOf[id]||R.why(id))return false;const s=S();s.perkPts--;s.perks[id]=R.rank(id)+1;sound('relic');G.refresh();G.persist();G.net?.look();return true},
    spent:()=>Object.entries(S().perks).reduce((a,[k,n])=>a+(nodeOf[k]?n:0),0),
    resetCost:()=>40+15*S().level,
    reset(){const s=S(),c=R.resetCost(),n=R.spent();if(!n)return false;if(s.coins<c){G.hud.toast('Not enough coins');return false}G.coins(-c);s.perks={};s.perkPts+=n;const t=s.team.length;if(t>1){const [q]=s.team.splice(1);G.pets?.sync(q)}sound('gate');G.refresh();G.persist();G.net?.look();return true},
    stable:()=>6+milestones.filter(m=>m.stable&&m.rank<=S().level).reduce((a,m)=>a+m.stable,0),
    tier:k=>guideTier(k,S().guide[k]),
    // k: 'k' for a kill, 't' for a taming. Learning about a kind pays XP.
    study(kind,k){const g=S().guide[kind]??={k:0,t:0},a=guideTier(kind,g);g[k]=(g[k]||0)+1;const b=guideTier(kind,g);if(b>a){const n=[0,40,90,180][b]*(species[kind].boss?2:1);G.hud.guide(species[kind].name,b);G.xp(n,k==='t'?'keeper':'hunter')}},
    see(kind){const g=S().guide;if(!g[kind]&&species[kind]){g[kind]={k:0,t:0}}},
    rest(){S().rested=max(S().rested||0,round(need(S().level)*.4))}}
  // XP for the hunter, and practice for one mastery. m is the practice given when it differs.
  G.xp=(n,track,m=n)=>{
    const s=S()
    n=round(n)
    const extra=n>0?min(s.rested||0,round(n*.5)):0
    // Mastery can refresh the HUD. Keep the old meter until the award settles.
    if(track)R.practise(track,m)
    if(n>0){
      if(extra){s.rested-=extra;n+=extra}
      s.xp+=n
      s.src[track||'other']=(s.src[track||'other']||0)+n
    }
    climb()
    // Report the settled rank and carry, never an overfilled intermediate bar.
    if(n>0)G.hud.xp(n,track,extra)
  }
  R.practise=(t,m)=>{const s=S(),a=R.mastery(t).level;s.track[t]=(s.track[t]||0)+m;const b=R.mastery(t).level;if(b>a){const tier=gates.some(v=>a<v&&v<=b);G.hud.mastery(trees[t],b,tier?'A new tier is open':'');G.refresh()}}
  function climb(quiet){const s=S();let up=0;while(s.level<RANKS&&s.xp>=need(s.level)){s.xp-=need(s.level);s.level++;s.perkPts++;up++}if(s.level>=RANKS)s.xp=0
    const got=[];for(const m of milestones)if(m.rank<=s.level&&m.rank>(s.mile||0)){s.mile=m.rank;if(m.points)s.perkPts+=m.points;if(m.coins)s.coins+=m.coins;for(const [i,n] of Object.entries(m.items||{}))s.bag[i]=(s.bag[i]||0)+n;got.push(m)}
    if((up||got.length)&&!quiet){
      G.hud.rank(s.level,up,got)
      G.refresh()
      G.stats.health=G.stats.maxHealth
      if(up)G.net?.look()
      G.persist()
    }
  }
  G.need=need;R.catchUp=()=>climb(true)
  return R
}
