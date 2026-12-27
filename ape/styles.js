// Four ways to fight with something you made, and a little light magic.
// Timing is in simulation seconds. Animation, root travel and impact all read
// the same move. The sixth slot is a charged finisher, bound to Z.
import {accessible,chosen,equipUltimate,ultimates,pathNodes,roots,trainingPlan,refundTalents} from './paths.js'
import {styleXP,levelForXP,earned,rewardXP,mastery,honourCount} from './experience.js'
import {spells} from './magic.js'
const move=(name,form,icon,power,cost,cd,contact,duration,reach,description,extra={})=>
  ({name,form,icon,power,cost,cd,contact,duration,reach,description,...extra})
const ultimate=(name,form,icon,power,contact,duration,reach,description,extra={})=>
  move(name,form,icon,power,0,0,contact,duration,reach,description,{ultimate:true,...extra})
// A talent is [name, icon, text, effect]. The effect is read by moveFor and by
// the combat code, so what the text promises is what happens.
export const styles={
 blade:{
  name:'Blade',title:'Reed and Edge',color:'#dbe8ec',icon:'blade',resource:'stamina',
  chain:'2 → Click → Click → 3',hint:'Two quick cuts double the next Whirl.',
  moves:[
   move('Slash','cut','slash',22,0,.31,.14,.35,3.3,'Alternate cuts. The third spins through everything near you for double damage.'),
   move('Lunge','thrust','swift',34,12,2.2,.27,.47,10,'Rush up to 7 m and drive the point home.',{travel:7}),
   move('Whirl','spin','spiral',45,15,3.6,.31,.61,4.5,'Cut in every direction. After two slashes it deals double damage.'),
   move('Cleave','smash','hammer',58,18,4.2,.40,.70,4.3,'Bring the blade straight down. Stops ordinary foes for 1s.',{stun:1}),
   move('Twin Cut','cross','cross',42,22,6,.18,.73,4.9,'Cut across, then back again.',{beats:[.18,.49]}),
   ultimate('Red Dance','wheel','sun',56,.33,1.63,6,'Four widening cuts and a last blow that shakes the ground.',{beats:[.33,.56,.79,1.18]})
  ],
  talents:[
   ['Keen Grip','blade','All blade moves deal 12% more damage.',{pow:.12}],
   ['Long Edge','slash','Slash, Whirl and Cleave reach 1 m farther.',[{i:0,reach:1},{i:2,reach:1},{i:3,reach:1}]],
   ['Red Harvest','spiral','A doubled Whirl returns 20 stamina and heals 12 health.',{i:2,reap:{stam:20,heal:12}}],
   ['Fleet Foot','swift','Lunge costs no stamina and is ready in 1.5s.',{i:1,cost:-12,cd:-.7}],
   ['Echo','hammer','A Cleave that lands readies a doubled Whirl.',{i:3,on:{prime:1}}],
   ['Last Dance','sun','The last blow of Red Dance deals double damage.',{i:5,last:2}]
  ]
 },
 spear:{
  name:'Spear',title:'The Long Reach',color:'#ecd29a',icon:'spear',resource:'stamina',
  chain:'2 → Click → Click → 3',hint:'Keep them at the point. Two jabs double the next Sweep.',
  moves:[
   move('Jab','thrust','spear',20,0,.35,.13,.37,4.9,'Quick thrusts at long reach. The third becomes a wide sweep for double damage.',{narrow:1.1,combo:[{},{},{form:'cut'}]}),
   move('Charge','thrust','swift',38,13,2.8,.33,.54,13,'Run up to 10 m behind the point. Hits everything on the way.',{travel:10,narrow:1.4}),
   move('Sweep','spin','spiral',40,14,3.5,.30,.60,5.9,'Turn the shaft around you and knock foes back. After two jabs it deals double damage.'),
   move('Hurl','hurl','throw',66,14,5,.26,.60,42,'Throw the spear hard and straight. It finds its way back to your hand.',{shot:'spear'}),
   move('Skewer','thrust','dive',64,21,6,.42,.74,6.4,'A slow, heavy thrust that ignores armour and stops ordinary foes for 1.2s.',{narrow:1.2,stun:1.2,bare:1}),
   ultimate('Thousand Thorns','flurry','sun',38,.26,1.62,7.5,'Seven thrusts, too fast to count.',{beats:[.26,.42,.58,.74,.90,1.06,1.30],narrow:2.4})
  ],
  talents:[
   ['Balanced Shaft','spear','All spear moves deal 12% more damage.',{pow:.12}],
   ['Long Arm','slash','Jab, Sweep and Skewer reach 1 m farther.',[{i:0,reach:1},{i:2,reach:1},{i:4,reach:1}]],
   ['Wide Water','spiral','A doubled Sweep returns 20 stamina and heals 12 health.',{i:2,reap:{stam:20,heal:12}}],
   ['Running Start','swift','Charge costs no stamina and is ready in 1.6s.',{i:1,cost:-13,cd:-1.2}],
   ['True Flight','throw','A Hurl that lands readies a doubled Sweep.',{i:3,on:{prime:1}}],
   ['Last Thorn','sun','The last thrust of Thousand Thorns deals double damage.',{i:5,last:2}]
  ]
 },
 brawn:{
  name:'Brawn',title:'Fists, Clubs and Axes',color:'#f0a566',icon:'axe',resource:'stamina',
  chain:'2 → Click → Click → 3',hint:'Slow and heavy. Two swings double the next Haymaker.',
  moves:[
   move('Swing','cut','fist',27,0,.42,.19,.46,3.2,'Heavy swings. The third comes straight down for double damage.',{combo:[{},{},{form:'smash',contact:.28,duration:.60}]}),
   move('Shoulder Charge','bash','shield',32,11,2.8,.24,.50,8,'Lower a shoulder and run up to 6 m. Stuns ordinary foes for 1s.',{travel:6,stun:1,pose:'warden'}),
   move('Haymaker','spin','spiral',54,16,4,.36,.68,4.2,'One full turn with everything behind it. After two swings it deals double damage.'),
   move('Ground Slam','smash','peak',72,22,5,.46,.80,5.2,'Hit the ground so hard that everything around you staggers for 1.2s.',{stun:1.2,round:1}),
   move('War Cry','cry','bell',0,10,15,.30,.80,0,'Heal 15 and hit 20% harder for 10s.',{pose:'cry',cry:10}),
   ultimate('Landbreaker','leap','sun',220,1.02,1.62,8.5,'Leap over the fight and come down like a felled tree.',{pose:'leap',round:1,stun:1.5})
  ],
  talents:[
   ['Heavy Hands','fist','All brawn moves deal 12% more damage.',{pow:.12}],
   ['Long Swing','slash','Swing, Haymaker and Ground Slam reach 1 m farther.',[{i:0,reach:1},{i:2,reach:1},{i:3,reach:1}]],
   ['Momentum','spiral','A doubled Haymaker returns 20 stamina and heals 12 health.',{i:2,reap:{stam:20,heal:12}}],
   ['Bull Rush','swift','Shoulder Charge costs no stamina and is ready in 1.6s.',{i:1,cost:-11,cd:-1.2}],
   ['Aftershock','peak','A Ground Slam that lands readies a doubled Haymaker.',{i:3,on:{prime:1}}],
   ['Landslide','sun','Landbreaker stuns ordinary foes for 3s.',{i:5,stun:1.5}]
  ]
 },
 bow:{
  name:'Bow',title:'The Fletcher’s Eye',color:'#bfe07c',icon:'bow',resource:'stamina',ranged:true,
  chain:'Hold click → 3 → 4',hint:'Hold to draw. A full draw hits more than twice as hard as a snap shot.',
  moves:[
   move('Draw Shot','shot','bow',46,0,.22,.02,.34,60,'Hold to draw, let go to shoot. Uses one arrow.',{ammo:1,combo:null}),
   move('Fan','fan','cross',30,10,4,.20,.50,45,'Three arrows at once, spread wide.',{ammo:3,n:3}),
   move('Spring Back','hop','swift',36,12,3.6,.20,.56,45,'Leap away from danger and shoot as you go.',{ammo:1,n:1,travel:-6}),
   move('Piercer','lance','dive',74,17,6,.42,.74,70,'A full-strength shot that ignores armour and flies through everything in line.',{ammo:1,n:1,bare:1,pierce:1}),
   move('Arrow Rain','rain','rain',15,19,9,.40,.84,34,'Loose five arrows at the sky. They fall over a 4.5 m circle for 2s.',{ammo:5,radius:4.5,remote:true}),
   ultimate('Hundred Arrows','volley','sun',21,.30,1.86,60,'Empty the quiver of a hunter who never misses. Uses no arrows.',{beats:[.30,.40,.50,.60,.70,.80,.90,1.0,1.1,1.2,1.3,1.4],n:2})
  ],
  talents:[
   ['Steady Hand','bow','All bow moves deal 12% more damage.',{pow:.12}],
   ['Far Sight','star','Arrows fly 25% faster and straighter.',{speed:.25}],
   ['Fletcher','study','Get back many more of the arrows you shoot.',{keep:.3}],
   ['Light Feet','swift','Spring Back costs no stamina and is ready 1.6s sooner.',{i:2,cost:-12,cd:-1.6}],
   ['Quick Nock','hand','Draw the bow 25% faster.',{draw:.25}],
   ['Black Sky','sun','Hundred Arrows deals 40% more damage.',{i:5,pow:.4}]
  ]
 },
 magic:{
  name:'Light Magic',title:'Sparks from an open hand',color:'#95eaff',icon:'star',resource:'mana',ranged:true,
  chain:'Click → 1 → 2 → 4',hint:'A small help beside a good weapon. Mark a foe, then burst the mark.',
  moves:[...spells,ultimate('Astral Crown','orrery','star',182,.96,1.5,30,'Collapse a ring of stars into a 7 m blast. Mark every survivor.',{radius:7,remote:true})]
 }
}
export const schools=Object.keys(styles)
export const melee=id=>id==='blade'||id==='spear'||id==='brawn'
const looks={staff:0xe8dcc0,warden:0xe8dcc0,sky:0xc9e8ff,elements:0xff9876}
export const tint=id=>looks[id]??parseInt(styles[id].color.slice(1),16)
// which body language and which effects a move borrows
export const poseOf=(id,m)=>m.pose||(id==='bow'?'bow':id==='magic'?'magic':'staff')
export const lookFor=id=>id==='magic'?'magic':'staff'
export const milestones=styleXP
export const paths=roots
const list=fx=>!fx?[]:Array.isArray(fx)?fx:[fx]
export const talentsOf=id=>id==='magic'?[]:[...styles[id].talents,...pathNodes[id]]
// Remote players need the same timing and projectile counts as the local move.
export function baseMove(id,i,variant){
 const m={...styles[id].moves[i]}
 if(m.ultimate&&(variant===18||variant===19)){
   const [name,icon,description,power,radius,fx]=ultimates[id][variant-18]
   Object.assign(m,{variant,name,icon,description,power,radius},fx)
   if(!m.remote)m.reach=radius
 }
 return m
}
export function createSchools(save,skills,persist){
 const data=save.schools??={}
 for(const id of schools)if(id!=='magic')data[id]??={xp:0,learned:[]}
 if(!schools.includes(save.style))save.style='brawn'
 const learned=id=>id==='magic'?save.skills.magic.learned:data[id].learned
 const has=(id,index)=>learned(id).includes(index)
 const level=id=>id==='magic'?skills.level(id):levelForXP(data[id].xp,styleXP)
 const rank=id=>level(id)-1
 const points=id=>id==='magic'?skills.points('magic'):Math.max(0,earned(level(id))-learned(id).length)
 const open=(id,n)=>accessible(id,n,i=>has(id,i))
 const plan=(id,n)=>trainingPlan(id,n,i=>has(id,i))
 const effects=id=>{const t=talentsOf(id);return learned(id).flatMap(n=>list(t[n]?.[3]))}
 // the total of an effect that belongs to the whole school, such as draw speed
 const sum=(id,k)=>effects(id).reduce((a,f)=>a+(f.i==null&&f[k]||0),0)
 function train(id,n){
   if(id==='magic'||!Number.isInteger(n)||n<0||n>=paths.length||has(id,n)||points(id)<=0||!open(id,n))return false
   data[id].learned.push(n)
   if(n>=18)data[id].ultimate=n
   persist();return true
 }
 function earn(id,xp){
   if(!schools.includes(id)||!Number.isFinite(xp)||xp<=0)return false
   if(id==='magic')return !!skills.award?.('magic',xp)
   const gain=rewardXP(data[id].xp,xp,styleXP)
   if(!gain)return false
   const old=rank(id);data[id].xp+=gain;persist();return rank(id)>old
 }
 // Every point spent makes the whole school a little stronger, so a hunter who
 // keeps to one weapon stays level with the beasts.
 const trainingBonus=id=>Math.max(0,Math.min(6,learned(id).length)-1)*10
 const record=id=>id==='magic'?save.skills.magic:data[id]
 const equipped=id=>chosen(record(id))
 const equip=(id,n)=>schools.includes(id)&&equipUltimate(record(id),n,persist)
 function moveFor(id,i){
   const m=baseMove(id,i,equipped(id))
   if(id==='magic')return m
   if(has(id,0))m.power*=1+trainingBonus(id)*(m.ultimate?.4:1)/100
   m.on={...m.on}
   for(const f of effects(id)){
     if(f.i!=null&&f.i!==i)continue
     if(f.pow)m.power*=1+f.pow
     if(f.cost)m.cost=Math.max(0,m.cost+f.cost)
     if(f.cd)m.cd=Math.max(.2,m.cd+f.cd)
     if(f.reach)m.reach+=f.reach
     if(f.travel){m.travel+=f.travel;m.reach+=f.travel}
     if(f.radius)m.radius=(m.radius||0)+f.radius
     if(f.stun)m.stun=(m.stun||0)+f.stun
     if(f.cry)m.cry+=f.cry
     if(f.ammo)m.ammo=f.ammo
     if(f.extra)m.n+=f.extra
     if(f.last)m.last=(m.last||1)*f.last
     if(f.reapPow)m.reapPow=(m.reapPow||0)+f.reapPow
     for(const k of ['on','third','reap','full'])if(f[k])m[k]={...m[k],...f[k]}
   }
   const lv=level(id)
   m.power=Math.round(m.power*(1+mastery(lv)))
   m.cd/=1+.05*honourCount(lv)
   return m
 }
 return {equip,equipped,data,has,rank,level,points,open,train,plan,sum,refund:id=>refundTalents(record(id),persist),earn,moveFor,learned,trainingBonus}
}
