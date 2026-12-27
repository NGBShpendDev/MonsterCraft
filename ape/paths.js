// Three branches fan out from a common starting technique. Index 20 is
// a derived mastery, never a purchase. The 20 persisted IDs stay stable.
export const roots=[
 [],[0],[1],[0],[3],[0],[5],[5],[6],[7],
 [1],[3],[10,2],[11,4],[2,10],[4,11],[12,14],[13,15],[10,12],[11,13]
]
export const masteryNode=20
export const mastered=owns=>owns(8)&&owns(9)
export const conjunctive=(id,i)=>i===16||i===17||i===masteryNode
// Extra diagonal links allow hybrid builds to change branches partway down.
const crossings={
 magic:{14:6,15:7},
 fire:{4:5,14:6},
 ice:{2:5,4:5,14:6,15:7},dark:{2:5,14:6,15:7}
}
function prerequisites(id,i){
 if(i===masteryNode)return [8,9]
 const cross=crossings[id]?.[i]
 return cross==null?roots[i]:[...roots[i],cross]
}
export const linksFor=id=>roots.map((_,i)=>prerequisites(id,i)).concat([[8,9]])
export function accessible(id,i,owns){
 if(!Number.isInteger(i)||!roots[i])return false
 const from=prerequisites(id,i)
 return !from.length||(conjunctive(id,i)?from.every(owns):from.some(owns))
}
// Enumerate prerequisite bundles before choosing the cheapest. Shared
// dependencies on branches that require both parents are only paid once.
export function trainingPlan(id,target,owns){
 if(!Number.isInteger(target)||(!roots[target]&&target!==masteryNode))return []
 function paths(i){
   if(i!==masteryNode&&owns(i))return [[]]
   const parents=prerequisites(id,i)
   if(!parents.length)return [[i]]
   let candidates
   if(conjunctive(id,i)){
     candidates=parents.reduce((plans,parent)=>{
       const choices=paths(parent)
       return plans.flatMap(a=>choices.map(b=>[...new Set([...a,...b])]))
     },[[]])
   }else candidates=parents.flatMap(paths)
   return i===masteryNode?candidates:candidates.map(plan=>[...plan,i])
 }
 return paths(target).sort((a,b)=>a.length-b.length)[0]
}
export function refundTalents(record,persist){
 if(!record?.learned.length)return false
 record.learned.length=0
 delete record.ultimate
 persist()
 return true
}
export const dragonId=id=>id==='cinder'?'fire':id
export const routesByTree={
 magic:['Nova','Moonwell'],blade:['Whirlwind','Headsman'],spear:['Tidal reach','Lancer'],brawn:['Wrecker','Mountain'],bow:['Skirmisher','Marksman']
}
// [name, icon, text, power, reach, effect] for the two finishers of each school.
export const ultimates={
 magic:[
  ['Sun Burial','sun','Collapse a 5 m star for 295 power. Deal 50% more to marked targets.',295,5],
  ['Moon Prison','ice','Freeze a 10 m circle, mark survivors and restore 40 mana.',145,10]],
 blade:[
  ['Reed Cyclone','spiral','Four 9 m sweeps. Each one that lands returns 8 stamina.',47,9,{on:{stam:8},each:1}],
  ['Headsman','hammer','Three soft cuts, then one that hits six times as hard and stuns lesser foes.',36,6,{last:6,stun:1.6}]],
 spear:[
  ['Forest of Points','spiral','Thrust in every direction. Each hit slows for 3s.',34,8,{narrow:0,around:1,slow:3}],
  ['King’s Lance','dive','Six light thrusts, then one that hits seven times as hard and ignores armour.',22,8,{last:7,bare:1}]],
 brawn:[
  ['Avalanche','peak','Come down over a 12 m circle for 170 power and slow all it touches.',170,12,{slow:4}],
  ['Skullsplitter','hammer','Come down on a 4.5 m circle for 340 power.',340,4.5]],
 bow:[
  ['Burning Sky','flame','The same storm of arrows, each one alight.',18,60,{burn:4}],
  ['Heron’s Eye','dive','One arrow, 420 power. It ignores armour and stops for nothing.',420,90,{beats:null,contact:1.0,duration:1.5,n:1,bare:1,pierce:1,great:1}]]
}
export const ultNodes=[18,19]
export function chosen(data){
 return ultNodes.includes(data.ultimate)&&data.learned.includes(data.ultimate)?data.ultimate:null
}
export function equipUltimate(data,index,persist){
 if(index!==null&&(!ultNodes.includes(index)||!data.learned.includes(index)))return false
 if(index===null)delete data.ultimate
 else data.ultimate=index
 persist()
 return true
}
export const pathNodes={
 magic:[
  ['Conjunction','star','Marks last 3s longer.'],['Wellspring','soul','Soul Siphon restores 12 extra health.'],
  ['Blast Lens','flame','Fireburst deals 20% more damage.'],['Cold Orbit','ice','Glacial Lock freezes ordinary enemies for 2s longer.'],
  ['Blue Giant','bolt','Stormcall chains to two additional targets.'],['Silver Thread','swift','Soul Siphon recharges 2s sooner.'],
  ['Falling Skies','sun','Empowered Stormcall drops a star, even without Starfall trained. Its impact deals 60% more damage.'],['Clarity','study','Arc Bolt costs no mana.']],
 blade:[
  ['First Blood','slash','Slash deals 20% more damage.',{i:0,pow:.2}],['Crossroads','cross','Twin Cut costs 10 less stamina.',{i:4,cost:-10}],
  ['Long Step','swift','Lunge travels and reaches 3 m farther.',{i:1,travel:3}],['Deep Cut','hammer','Cleave reaches 2 m farther.',{i:3,reach:2}],
  ['Flourish','slash','The third slash returns 12 stamina.',{i:0,third:{stam:12}}],['Iron Root','shield','Cleave heals 8 health on hit.',{i:3,on:{heal:8}}],
  ['Full Circle','spiral','Whirl reaches 2 m farther.',{i:2,reach:2}],['Reverse','return','Twin Cut is ready 2s sooner.',{i:4,cd:-2}],
  ['Harvest Moon','sun','A doubled Whirl deals another 35% damage.',{i:2,reapPow:.35}],['Fracture','peak','Cleave deals 40% more damage.',{i:3,pow:.4}],
  ['River Bend','water','A Lunge that lands readies Whirl again.',{i:1,on:{refresh:2}}],['Twin Scars','cross','Twin Cut deals 25% more damage.',{i:4,pow:.25}]],
 spear:[
  ['Quick Point','spear','Jab deals 20% more damage.',{i:0,pow:.2}],['Easy Throw','throw','Hurl costs 10 less stamina.',{i:3,cost:-10}],
  ['Long Charge','swift','Charge travels and reaches 3 m farther.',{i:1,travel:3}],['Deep Thrust','dive','Skewer reaches 2 m farther.',{i:4,reach:2}],
  ['Rhythm','slash','The third jab returns 12 stamina.',{i:0,third:{stam:12}}],['Heart Seeker','heart','Skewer heals 8 health on hit.',{i:4,on:{heal:8}}],
  ['Roundhouse','spiral','Sweep reaches 2 m farther.',{i:2,reach:2}],['Quick Return','return','Hurl is ready 2s sooner.',{i:3,cd:-2}],
  ['Undertow','wave','A doubled Sweep deals another 35% damage.',{i:2,reapPow:.35}],['Through and Through','peak','Skewer deals 40% more damage.',{i:4,pow:.4}],
  ['Flow','water','A Charge that lands readies Sweep again.',{i:1,on:{refresh:2}}],['Barbed Head','fang','Hurl leaves a wound that bleeds for 4s.',{i:3,on:{burn:4}}]],
 brawn:[
  ['Hard Swing','fist','Swing deals 20% more damage.',{i:0,pow:.2}],['Deep Lungs','bell','War Cry costs no stamina.',{i:4,cost:-10}],
  ['Battering Ram','swift','Shoulder Charge travels and reaches 3 m farther.',{i:1,travel:3}],['Wide Slam','peak','Ground Slam reaches 2 m farther.',{i:3,reach:2}],
  ['Drumbeat','slash','The third swing returns 12 stamina.',{i:0,third:{stam:12}}],['Stone Skin','shield','Ground Slam heals 8 health on hit.',{i:3,on:{heal:8}}],
  ['Full Turn','spiral','Haymaker reaches 2 m farther.',{i:2,reach:2}],['Loud Voice','return','War Cry is ready 4s sooner.',{i:4,cd:-4}],
  ['Wrecking Ball','sun','A doubled Haymaker deals another 35% damage.',{i:2,reapPow:.35}],['Fault Finder','hammer','Ground Slam deals 40% more damage.',{i:3,pow:.4}],
  ['Rebound','water','A Shoulder Charge that lands readies Haymaker again.',{i:1,on:{refresh:2}}],['Warpath','flame','War Cry lasts 6s longer.',{i:4,cry:6}]],
 bow:[
  ['Heavy Draw','bow','Draw Shot deals 20% more damage.',{i:0,pow:.2}],['Wide Fan','cross','Fan looses two more arrows.',{i:1,extra:2}],
  ['Pinning Shot','fang','Fully drawn arrows slow their target for 2s.',{i:0,full:{slow:2}}],['Long Rain','rain','Arrow Rain covers 2 m more.',{i:4,radius:2}],
  ['Calm Breath','heart','Fully drawn hits return 8 stamina.',{i:0,full:{stam:8}}],['Lifeline','drain','Piercer heals 8 health on hit.',{i:3,on:{heal:8}}],
  ['Thrift','study','Fan uses only one arrow.',{i:1,ammo:1}],['Quick Clouds','return','Arrow Rain is ready 3s sooner.',{i:4,cd:-3}],
  ['Tailwind','swift','A Spring Back that lands readies Fan again.',{i:2,on:{refresh:1}}],['Broadhead','dive','Piercer deals 40% more damage.',{i:3,pow:.4}],
  ['Eagle Eye','star','Fully drawn arrows are 15% more likely to strike true.',{i:0,full:{crit:.15}}],['Downpour','wave','Arrow Rain deals 35% more damage.',{i:4,pow:.35}]]
}
export const dragonNodes={
 fire:[
  ['Slow Ember','flame','Burn lasts 1.5s longer.'],['Coal Scales','shield','Take 20% less dragon damage.'],
  ['Searing Fang','flame','Burn ticks deal 15% of damage instead of 10%.'],['Hearth','heart','Petting also heals 25 dragon HP.'],
  ['Fuel','bolt','Direct hits gain 30% damage against burning foes.'],['Cauterize','heart','Direct hits heal 6 dragon HP.'],
  ['Firestorm','sun','Double ultimate charge from hitting burning foes.'],['Rekindle','return','Feeding also restores 20 hero HP.']],
 ice:[
  ['Cold Snap','ice','Freeze ordinary foes for an extra second.'],['Ice Armor','wall','Take 25% less dragon damage.'],
  ['Splinter','peak','Direct hits gain 40% damage against frozen foes.'],['Snow Rest','heart','Petting also heals 30 dragon HP.'],
  ['Frostbite','ice','Elites slow for 1.8s instead of 1.2s.'],['Ice Mirror','shield','Direct hits grant 1s of 30% hero damage reduction.'],
  ['Hailstorm','star','Double ultimate charge from hitting frozen foes.'],['Snowmelt','water','Feeding restores 35 hero HP.']],
 dark:[
  ['Blood Moon','soul','Drain 45% of damage instead of 35%.'],['Shadowhide','shield','Take 15% less dragon damage.'],
  ['Cull','slash','Direct hits gain 35% damage against wounded foes below half health.'],['Night Bloom','heart','Petting also heals 20 dragon HP.'],
  ['Shared Vein','heart','Your dragon heals for 20% of direct damage dealt.'],['Dream Eater','soul','Direct hits restore 8 mana.'],
  ['Night Hunt','star','Double ultimate charge against foes below half health.'],['Black Feast','flame','Feeding restores 45 hero HP.']]
}
