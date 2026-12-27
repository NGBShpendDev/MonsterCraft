// Everything that can be carried, made, worn, eaten, built or hunted for.
const I=(name,kind,value,desc,o={})=>({name,kind,value,desc,...o})
export const items={
  wood:I('Timber','material',2,'Cut from the trees of the mire.'),fibre:I('Swamp Fibre','material',1,'Reeds twisted into cord.'),stone:I('Stone','material',2,'River rock and rubble.'),clay:I('Clay','material',2,'Dug out of wet ground.'),
  resin:I('Resin','material',5,'Sticky, slow and flammable.'),ore:I('Iron Ore','material',7,'Broken from highland rock.'),crystal:I('Glow Crystal','material',18,'Hums quietly at night.'),
  hide:I('Hide','material',6,'Tough skin from a wild beast.'),bone:I('Bone','material',5,'Good for handles and needles.'),scale:I('Mire Scale','material',9,'Flexible plates from a gator or viper.'),shell:I('Shard Shell','material',9,'Harder than fired brick.'),silk:I('Raw Silk','material',10,'Spun by Silklings.'),venom:I('Venom Sac','material',9,'Handle with care.'),ember:I('Ember Gland','material',12,'Still warm.'),gloom:I('Gloom Dust','material',13,'It moves when you look away.'),core:I('Ruin Core','material',16,'The spark inside a golem.'),
  herb:I('Bogmint','material',3,'Smells of rain. Heals small cuts.'),petal:I('Lantern Petal','material',4,'Glows faintly after dusk.'),
  meat:I('Raw Meat','food',4,'Cook it first.',{food:8,heal:-4}),fish:I('Mudfish','food',4,'Better grilled.',{food:7}),egg:I('Heron Egg','food',6,'Someone will miss it.',{food:10}),fruit:I('Star Fruit','food',4,'Sweet and wet.',{food:12,heal:4}),
  steak:I('Grilled Steak','food',14,'Restores 45 hunger and 20 health.',{food:45,heal:20}),grilled:I('Charred Mudfish','food',12,'Restores 35 hunger. Stamina recovers faster.',{food:35,heal:12,buff:['stam',150]}),
  stew:I('Hunter Stew','food',34,'Restores 70 hunger. Hits land harder.',{food:70,heal:35,buff:['power',240]}),chowder:I('Mangrove Chowder','food',36,'Restores 65 hunger. Take less damage.',{food:65,heal:35,buff:['guard',240]}),tea:I('Petal Tea','food',22,'Restores mana. Spells cost less.',{food:10,mana:60,buff:['mind',240]}),skewer:I('Market Skewer','food',18,'Restores 40 hunger. A Lanternrest favourite.',{food:40,heal:18}),
  salve:I('Bogmint Salve','potion',12,'Heals 55 health.',{heal:55}),elixir:I('Ember Elixir','potion',38,'Heals 110 health and cures ailments.',{heal:110,cure:1}),tonic:I('Reed Tonic','potion',16,'Refills stamina.',{stamina:100}),draught:I('Moon Draught','potion',22,'Restores 80 mana.',{mana:80}),antidote:I('Antidote','potion',12,'Cures poison, webs and burns.',{cure:1}),
  'bait-meat':I('Meat Bait','bait',9,'Smells terrible. For gators, crabs, crawlers, Cinder and Fire Drakes.'),'bait-sweet':I('Sweet Bait','bait',9,'Star Fruit and petals. For stags and Moonveil Moths.'),'bait-spirit':I('Spirit Bait','bait',26,'It hums. For imps, golems, gargoyles, Tide Rays, Ice Drakes and Dark Drakes.'),'bait-royal':I('Royal Bait','bait',90,'A feast fit for a great beast.'),
  arrow:I('Wooden Arrow','ammo',1,'A sharpened stick with feathers. Most can be picked up again.',{power:0,keep:.75}),'arrow-bone':I('Bone Arrow','ammo',3,'Damage +7.',{power:7,keep:.75}),'arrow-iron':I('Iron Arrow','ammo',6,'Damage +15.',{power:15,keep:.8}),'arrow-fire':I('Ember Arrow','ammo',9,'Damage +10. Sets foes alight. Burns up on landing.',{power:10,keep:0,element:'fire'}),'arrow-venom':I('Venom Arrow','ammo',8,'Damage +8. Poisons for 5s.',{power:8,keep:.5,element:'poison'}),
  saddle:I('Mire Saddle','tack',60,'Fits any beast that will carry you. Press U to ride.'),
  'trophy-toad':I('Royal Gland','trophy',120,'Taken from Bloatback.'),'trophy-gatorking':I("King's Tooth",'trophy',150,'Taken from the Gator King.'),'trophy-spider':I('Silk Heart','trophy',150,'Taken from the Silkmother.'),'trophy-serpent':I('Tide Fin','trophy',170,'Taken from Tidecoil.'),'trophy-turtle':I('Shardplate','trophy',170,'Taken from Old Shardback.'),'trophy-heron':I('Storm Quill','trophy',190,'Taken from Stormwing.'),'trophy-witch':I('Gloom Mask','trophy',200,'Taken from Mother Gloom.'),'trophy-colossus':I("Judge's Core",'trophy',240,'Taken from the Broken Judge.'),'trophy-sovereign':I('Umbral Horn','trophy',600,'Taken from the Umbral Sovereign.')
}
// ---- armour: five sets, each made from what the great hunts leave behind
export const slots=['helmet','chest','gloves','boots','ring','amulet']
const names={helmet:'Cap',chest:'Shoulders',gloves:'Bracers',boots:'Greaves',ring:'Ring',amulet:'Amulet'},share={helmet:.22,chest:.4,gloves:.16,boots:.16,ring:.03,amulet:.03}
export const sets={
  reed:{name:'Reedwalker',color:'#9cc46a',armour:16,mats:{fibre:6,hide:3},rare:null,two:'Stamina +20',four:'Move 8% faster',tier:1},
  pyre:{name:'Pyre',color:'#ff9150',armour:28,mats:{hide:4,ember:2,resin:2},rare:'trophy-gatorking',two:'Damage +8%',four:'Burning foes take 25% more damage',tier:2},
  rime:{name:'Rime',color:'#8ddcff',armour:34,mats:{shell:4,crystal:1,ore:3},rare:'trophy-turtle',two:'Take 8% less damage',four:'Dodge gives a longer safe window',tier:2},
  bloom:{name:'Bloom',color:'#f29ac8',armour:30,mats:{silk:4,petal:5,herb:3},rare:'trophy-spider',two:'Health +30',four:'Every hit heals 2',tier:2},
  eclipse:{name:'Eclipse',color:'#b98cff',armour:44,mats:{gloom:4,core:2,crystal:2},rare:'trophy-witch',two:'Mana +40',four:'Finishers charge 40% faster',tier:3}}
export const gear={}
for(const [k,s] of Object.entries(sets))for(const slot of slots){const big=slot==='chest'?1.6:slot==='ring'||slot==='amulet'?.6:1,cost=Object.fromEntries(Object.entries(s.mats).map(([m,n])=>[m,Math.max(1,Math.round(n*big))]));if(s.rare&&slot==='chest')cost[s.rare]=1
  gear[k+'-'+slot]={id:k+'-'+slot,set:k,slot,name:s.name+' '+names[slot],armour:Math.round(s.armour*share[slot]*10)/10,health:slot==='amulet'?8*s.tier:0,mana:slot==='ring'?10*s.tier:0,cost,coins:20*s.tier*s.tier,icon:`icons/icon-${k}-${slot}.webp`,color:s.color,tier:s.tier}}
// Weapons. school decides the moves, at says where it can be made.
const W=(name,school,power,desc,cost,o={})=>({name,school,power,desc,cost,at:cost?'bench':null,coins:0,tier:1,...o})
export const weapons={
  fists:W('Bare hands','brawn',0,'Better than nothing.',null),
  club:W('Knotted Club','brawn',4,'A heavy branch with bone set into it.',{wood:4,fibre:1},{at:'hand'}),
  woodsword:W('Wooden Sword','blade',5,'Carved from one plank. Quick in the hand.',{wood:5,fibre:2},{at:'hand'}),
  woodspear:W('Wooden Spear','spear',4,'A long pole with a point hardened in the fire.',{wood:4,fibre:2},{at:'hand'}),
  woodbow:W('Wooden Bow','bow',2,'Green wood and twisted fibre. Needs arrows.',{wood:5,fibre:4},{at:'hand'}),
  stoneaxe:W('Stone Axe','brawn',10,'Fells trees faster too.',{wood:4,stone:5,fibre:3},{at:'hand',chop:1.6}),
  stonespear:W('Flint Spear','spear',10,'Chipped flint, tied tight.',{wood:5,stone:4,fibre:3},{at:'hand'}),
  boneblade:W('Bone Blade','blade',13,'Rows of teeth along the edge.',{bone:6,hide:2,fibre:3},{coins:20}),
  longbow:W('Hunter Longbow','bow',14,'Draws heavy and shoots flat.',{wood:8,silk:3,hide:2},{coins:40,tier:2}),
  ironsword:W('Iron Sword','blade',20,'Plain, straight and sharp.',{ore:6,wood:2,hide:1},{coins:50,tier:2}),
  ironaxe:W('Iron Axe','brawn',20,'Fells trees twice as fast.',{ore:6,wood:4,hide:1},{coins:50,tier:2,chop:2}),
  ironspear:W('Iron Spear','spear',20,'A leaf blade on a long shaft.',{ore:5,wood:5,hide:1},{coins:50,tier:2}),
  cleaver:W('Jungle Cleaver','blade',24,'Hits poison for 3s.',{ore:6,venom:4,fibre:8,'trophy-toad':1},{coins:90,tier:3,element:'poison'}),
  vinebow:W('Vine Bow','bow',25,'Every arrow carries a little poison.',{fibre:12,silk:5,venom:3,'trophy-spider':1},{coins:160,tier:3,element:'poison'}),
  rimespear:W('Rime Spear','spear',27,'Hits slow what they touch.',{shell:6,crystal:3,wood:5,'trophy-turtle':1},{coins:160,tier:3,element:'ice'}),
  broadsword:W('Broadsword','blade',29,'Wide, heavy and well balanced.',{ore:12,hide:3,crystal:1},{coins:150,tier:3}),
  cinderblade:W('Cinderblade','blade',30,'Doubled hits and finishers set foes alight.',{ore:8,ember:5,'trophy-gatorking':1},{coins:160,tier:3,element:'fire'}),
  tidespear:W('Tide Glaive','spear',33,'Hits soak, which readies lightning.',{scale:8,crystal:3,wood:5,'trophy-serpent':1},{coins:200,tier:4,element:'water'}),
  stormhammer:W('Stormhammer','brawn',34,'Heavy hits call lightning.',{core:4,ore:10,'trophy-heron':1},{coins:240,tier:4,element:'lightning'}),
  gloombow:W('Gloom Bow','bow',36,'Marks every foe it strikes.',{gloom:8,silk:6,crystal:2,'trophy-witch':1},{coins:280,tier:4,element:'gloom'}),
  judgeblade:W('Judgement Blade','blade',44,'Marks every foe it strikes.',{core:8,gloom:8,'trophy-colossus':1},{coins:400,tier:5,element:'gloom'})}
export const ammo=['arrow','arrow-bone','arrow-iron','arrow-fire','arrow-venom']
export const schoolOf=s=>s.hand==='magic'?'magic':s.hand==='bow'&&weapons[s.bow]?'bow':weapons[s.weapon]?.school||'brawn'
export const vests={classic:['Leather vest',0,'#8a5a3a'],moss:['Moss vest',80,'#8fbf66'],ember:['Ember vest',110,'#e8794a'],frost:['Frost vest',140,'#9fd0ee'],dusk:['Dusk vest',200,'#9a7ae0']}
export const tools=[{name:'Bare hands',yield:1},{name:'Flint Tools',yield:1.6,cost:{wood:4,stone:4,fibre:3}},{name:'Iron Tools',yield:2.3,cost:{wood:8,ore:6,hide:2},at:'bench'},{name:'Crystal Tools',yield:3.2,cost:{ore:10,crystal:4,resin:6},at:'bench'}]
// at: hand, fire (campfire or kitchen), bench
export const recipes=[
  {id:'arrow',n:8,at:'hand',cost:{wood:1,fibre:1}},{id:'arrow-bone',n:8,at:'hand',cost:{wood:1,bone:1,fibre:1}},{id:'arrow-iron',n:8,at:'bench',cost:{wood:1,ore:1,fibre:1}},{id:'arrow-fire',n:6,at:'bench',cost:{wood:1,ember:1,resin:1}},{id:'arrow-venom',n:6,at:'bench',cost:{wood:1,venom:1,fibre:1}},
  {id:'salve',n:2,at:'hand',cost:{herb:3,fibre:1}},{id:'antidote',n:2,at:'hand',cost:{herb:2,petal:1}},{id:'tonic',n:1,at:'hand',cost:{fruit:1,herb:2}},
  {id:'steak',n:1,at:'fire',cost:{meat:1}},{id:'grilled',n:1,at:'fire',cost:{fish:1}},{id:'stew',n:2,at:'fire',cost:{meat:2,herb:2,fruit:1}},{id:'chowder',n:2,at:'fire',cost:{fish:2,herb:1,egg:1}},{id:'tea',n:2,at:'fire',cost:{petal:3,herb:1}},{id:'skewer',n:2,at:'fire',cost:{meat:1,fruit:1}},
  {id:'bait-meat',n:3,at:'hand',cost:{meat:1,herb:1}},{id:'bait-sweet',n:3,at:'hand',cost:{fruit:1,petal:1}},{id:'bait-spirit',n:2,at:'hand',cost:{gloom:1,ember:1,resin:1}},
  {id:'bait-royal',n:1,at:'bench',cost:{stew:1,crystal:3,'bait-meat':2,core:1}},{id:'saddle',n:1,at:'bench',cost:{hide:5,fibre:6,ore:2}},{id:'draught',n:1,at:'bench',cost:{petal:3,crystal:1}},{id:'elixir',n:1,at:'bench',cost:{herb:4,ember:1,resin:1}}]
import {extras,plans} from './blueprints.js'
export const pieces=[
  {id:'foundation',name:'Foundation',cat:'Base',cost:{stone:4,wood:2}},{id:'floor',name:'Floor',cat:'Base',cost:{wood:3}},{id:'stairs',name:'Stairs',cat:'Base',cost:{wood:4}},{id:'ramp',name:'Ramp',cat:'Base',cost:{wood:3}},{id:'pillar',name:'Pillar',cat:'Base',cost:{wood:2}},
  {id:'wall',name:'Wall',cat:'Walls',cost:{wood:4}},{id:'window',name:'Window wall',cat:'Walls',cost:{wood:4,fibre:1}},{id:'door',name:'Doorway',cat:'Walls',cost:{wood:4}},{id:'half',name:'Half wall',cat:'Walls',cost:{wood:2}},{id:'stonewall',name:'Stone wall',cat:'Walls',cost:{stone:6,clay:2}},{id:'fence',name:'Fence',cat:'Walls',cost:{wood:2}},{id:'spikes',name:'Spike wall',cat:'Walls',cost:{wood:5,bone:1}},
  {id:'roof',name:'Roof',cat:'Roofs',cost:{wood:3,fibre:3}},{id:'ridge',name:'Roof ridge',cat:'Roofs',cost:{wood:3,fibre:3}},{id:'gable',name:'Gable',cat:'Roofs',cost:{wood:2}},
  {id:'campfire',name:'Campfire',cat:'Living',cost:{wood:4,stone:3},free:1},{id:'bench',name:'Workbench',cat:'Living',cost:{wood:8,stone:4},free:1},{id:'bed',name:'Hammock bed',cat:'Living',cost:{wood:4,fibre:8},free:1},{id:'chest',name:'Storage chest',cat:'Living',cost:{wood:6,resin:1},free:1},{id:'torch',name:'Torch',cat:'Living',cost:{wood:1,resin:1},free:1},{id:'planter',name:'Herb planter',cat:'Living',cost:{wood:3,clay:2,herb:1},free:1},{id:'table',name:'Table',cat:'Living',cost:{wood:3},free:1},{id:'banner',name:'Banner',cat:'Living',cost:{wood:1,fibre:3},free:1},...extras,...plans]
export const loot={ // [item, chance, min, max]
  gator:[['meat',1,1,2],['scale',.7,1,2],['hide',.5,1,1]],crab:[['shell',1,1,2],['fish',.6,1,1]],stag:[['meat',1,2,3],['hide',.9,1,2],['bone',.5,1,1]],spider:[['silk',1,1,2],['venom',.35,1,1]],toad:[['meat',.7,1,1],['venom',.7,1,1],['resin',.4,1,2]],serpent:[['scale',1,1,2],['venom',.6,1,1],['meat',.5,1,1]],imp:[['ember',.55,1,1],['bone',.5,1,1]],ghoul:[['bone',1,1,2],['gloom',.4,1,1]],archer:[['fibre',1,1,3],['hide',.5,1,1],['bone',.4,1,1]],brute:[['hide',1,2,3],['bone',.8,1,2],['ember',.4,1,1]],golem:[['stone',1,3,5],['core',.75,1,1],['ore',.8,1,3],['crystal',.35,1,1]],cultist:[['gloom',.9,1,2],['petal',.5,1,2]],
  cinder:[['hide',1,1,2],['crystal',.5,1,2]],frost:[['crystal',1,2,3],['bone',.6,1,2]],umbra:[['gloom',1,2,4],['hide',.8,1,2]],
  moth:[['silk',1,1,2],['petal',.7,1,2]],ray:[['fish',1,1,3],['crystal',.34,1,1]],wyvern:[['hide',1,1,3],['ember',.8,1,2],['bone',.7,1,2]],
  boss:[['hide',1,4,6],['bone',1,3,5],['crystal',.8,1,3],['core',.4,1,2],['ember',.6,1,2],['gloom',.4,1,2]]}
export const shops={
  fruit:{name:'Fruit & greens',sells:['fruit','herb','petal','tea','bait-sweet']},fish:{name:'Fishmonger',sells:['fish','grilled','chowder','egg']},meat:{name:'Grill',sells:['meat','steak','skewer','stew','bait-meat','saddle']},pots:{name:'Potions',sells:['salve','tonic','draught','antidote','elixir']},
  cloth:{name:'Tailor',sells:['fibre','silk','hide'],vests:1},lamps:{name:'Lamp maker',sells:['resin','petal','ember','crystal']},tools:{name:'Smith',sells:['arrow','arrow-bone','arrow-iron','stone','ore','bone','core'],smith:1},books:{name:'Curios',sells:['gloom','crystal','venom','shell','bait-spirit']},wood:{name:'Timber yard',sells:['wood','arrow','fibre','resin','clay']}}
export const wares=k=>shops[{fruit:'fruit',fish:'fish',herbs:'lamps',cloth:'cloth',ore:'books',pots:'pots',arms:'tools',egg:'meat',wood:'wood'}[k]]||shops.fruit
export const price=(id,sell)=>Math.max(1,Math.round((items[id]?.value||1)*(sell?.6:1.9)))
export const isFood=id=>items[id]?.kind==='food'
export const boards=[
  {id:'toad',spot:'toad',tier:1,coins:180,text:'Something fat and slow has eaten two punts and a dog.'},{id:'gatorking',spot:'gatorking',tier:1,coins:240,text:'The ferries will not run while the King sleeps on the bank.'},{id:'spider',spot:'spider',tier:2,coins:300,text:'Woodcutters found the canopy path sewn shut.'},{id:'turtle',spot:'turtle',tier:2,coins:320,text:'The reef moved. Then it bit the harbour wall.'},{id:'serpent',spot:'serpent',tier:3,coins:380,text:'Nets come up cut clean. Something long is under the piers.'},{id:'heron',spot:'heron',tier:3,coins:420,text:'Lightning on a clear night, always over the same marsh.'},{id:'witch',spot:'witch',tier:4,coins:500,text:'The drowned are walking. Someone is calling them.'},{id:'colossus',spot:'colossus',tier:4,coins:640,text:'The old court has a guard again, and it is awake.'},{id:'sovereign',spot:'temple',tier:5,coins:2000,text:'Eight seals, eight trophies. The temple door is open.'}]
const jobGoals=[['gather','wood',14],['gather','herb',8],['gather','stone',12],['kill','gator',4],['kill','imp',5],['kill','ghoul',5],['kill','crab',3],['gather','fish',4],['kill','spiderling',4],['gather','fibre',12],['kill','golem',2],['gather','crystal',2],['tame','any',1],['tame','stag',1],['tame','gator',1]]
export const jobsFor=(town,day)=>[0,1,2].map(i=>{let h=day*31+i*17;for(const c of town)h=(h*33+c.charCodeAt(0))%9973;const [type,what,n]=jobGoals[h%jobGoals.length];return {id:`${town}-${day}-${i}`,town,type,what,n,coins:type==='tame'?120:30+n*(type==='kill'?16:5),xp:type==='tame'?80:40}})
