import test from 'node:test'
import assert from 'node:assert/strict'
import {partySave,recruit,validParty} from '../src/party-rules.js'
import {catalogue,packKit,unpackKit,baseArm,free,places} from '../src/party-equipment.js'
import {level,points,student,stats,readBook,training,milestones} from '../src/party-training.js'

function setup(source){
  const rows=[314,776,2233].map(recruit),pos=(x=0)=>({x,clone(){return pos(x)},copy(b){this.x=b.x},distanceTo(b){return Math.abs(this.x-b.x)}})
  const group=rows.map(row=>({row,pos:pos(),speed:2}))
  const bag={wood:8,fibre:7,ore:6,hide:3}
  const G={
    t:2,p:pos(),player:{speed:3},ui:{},stats:{health:100,maxHealth:100},
    save:{level:1,coins:120,bag,companions:source},bench:false,
    persist(){},hud:{toast(){}},fx:{seal(){}},
    give(id,n){bag[id]=(bag[id]||0)+n},xp(n){G.maker=(G.maker||0)+n},
    forgeCost:item=>item,stationNear:()=>G.bench,
    can:cost=>Object.entries(cost).every(([id,n])=>bag[id]>=n),
    pay(cost){for(const [id,n] of Object.entries(cost))bag[id]-=n},
    coins(n){G.save.coins+=n},heal(n){G.stats.health+=n}
  }
  const s=training(G,rows,group)
  return {G,rows,group,s,book:s.book,bag}
}

test('Old characters start at one, earn seven points and retain separate training on reload',()=>{
  const {rows,s,book}=setup()
  const [r]=rows,p=s.profile(314)
  assert.equal(level(p),1);assert.equal(points(p),0)
  assert(!s.learn(r,'edge'))
  for(let i=0;i<6;i++)s.award(314,'hit')
  assert.equal(level(p),2);assert.equal(points(p),1)
  assert(!s.learn(r,'twin'));assert(!s.learn(r,'constructor'));assert(s.learn(r,'edge'))
  assert(!s.learn(r,'edge'));assert(!s.learn(rows[1],'edge'))
  for(let i=0;i<100;i++)s.award(314,'pick')
  assert.equal(p.xp,milestones.at(-1))
  for(const k of ['twin','burst','shell','aid','rescue','hands'])assert(s.learn(r,k))
  assert(!s.learn(r,'sense'));assert.equal(points(p),0)
  const clone=setup(JSON.parse(JSON.stringify(book)))
  assert.deepEqual(clone.book,book)
  clone.s.reset(clone.rows[0])
  assert.equal(points(clone.s.profile(314)),7);assert.equal(level(clone.s.profile(776)),1)
})
test('Bad saves cannot grant locked skills, extra copies, unsupported armor or invalid profiles',()=>{
  const r=partySave({members:[recruit(314),recruit(776)]}).members
  const book=readBook({profiles:{314:{xp:40,skills:['burst','shell','aid','hands']},20001:{xp:302},776:{xp:NaN}},
    stock:{woodspear:1,club:50,'rime-ring':1,stoneaxe:-1},worn:{
      314:{weapon:'woodspear',chest:'club'},776:{weapon:'woodspear'},2233:{weapon:'club'}}},r)
  assert.deepEqual(book.profiles[314].skills,['shell'])
  assert.deepEqual(book.profiles[776],student());assert(!book.profiles[20001])
  assert.deepEqual(book.stock,{woodspear:1,club:3})
  assert.deepEqual(book.worn,{314:{weapon:'woodspear'}});assert.equal(r[0].weapon,'ironspear')
})
test('Crafting rechecks supplies, coins, discounts and station, then reserves one independent copy',()=>{
  const {G,s,book,rows,bag}=setup(),[a,b]=rows
  const buy=()=>s.dress(a,'ironsword',true)
  assert(!buy());G.bench=true;G.save.coins=49;assert(!buy())
  G.save.coins=120;bag.ore=0;assert(!buy())
  assert.equal(G.save.coins,120);assert.equal(bag.wood,8)
  bag.ore=3;G.forgeCost=o=>({...o,cost:{ore:3},coins:25})
  assert(buy());assert(!buy());assert.equal(G.save.coins,95);assert.equal(G.maker,50)
  assert.equal(bag.ore,0);assert.equal(free(book,'ironsword'),0)
  assert(!s.dress(b,'ironsword'));assert(!s.dress(a,'__proto__',true))
  assert(s.dress(a,'weapon','stow'));assert(s.dress(b,'ironsword'))
  assert.equal(b.weapon,'ironsword');assert.equal(free(book,'ironsword'),0)
  s.release(b.id);assert.equal(free(book,'ironsword'),1)
  assert(!s.dress({...a},'ironsword'));assert(!s.dress(a,'ironsword',true))
  assert(s.dress(a,'ironsword'))
})
test('All forty recipes round trip. Invalid class and out-of-bounds gear rows are rejected',()=>{
  const row=[314,'ironsword',1,2,3,0,3,100,0,0,0,0,8,0,0,0,1]
  assert.equal(Object.keys(catalogue).length,40)
  for(const o of Object.values(catalogue)){
    const kit={[o.slot]:o.id},code=packKit(kit)
    assert.deepEqual(unpackKit(code),kit)
    assert(validParty([[...row.with(1,baseArm[o.school]||row[1]),code]]))
  }
  const all={weapon:'judgeblade',helmet:'pyre-helmet',chest:'eclipse-chest',boots:'rime-boots',gloves:'bloom-gloves'}
  assert.deepEqual(unpackKit(packKit(all)),all)
  assert(validParty([row]));assert(validParty([row.slice(0,13)]))
  for(const code of [-1,0.5,1<<17,31,7<<8,4,NaN])assert(!validParty([[...row,code]]))
})
test('Training, equipment and matching sets affect the same values shown in the menu',()=>{
  const r=recruit(314),p=student(),before=stats(r,p)
  const master=student({xp:820,skills:['edge','shell','hands']})
  const suit=set=>Object.fromEntries(places.slice(1).map(k=>[k,set+'-'+k]))
  const power=stats(r,master,{weapon:'judgeblade',...suit('pyre')})
  assert(power.damage>before.damage*2);assert.equal(power.same,'pyre')
  assert.equal(power.element,'gloom');assert(power.taken<before.taken)
  assert(stats(r,master,suit('reed')).speed>1.5)
  assert(stats(r,p,suit('eclipse')).delay<before.delay)
  assert(stats(r,p,suit('rime')).taken<stats(r,p,suit('reed')).taken)
  assert.equal(stats(r,p,{...suit('bloom'),boots:'pyre-boots'}).same,null)
})
test('Bounty, discovery and travel credit the worker only, once per chest and without teleport XP',()=>{
  const {s,bag,rows,G,group}=setup(),p=s.profile(314)
  p.xp=165
  for(const k of ['hands','sense','bounty'])assert(s.learn(rows[0],k))
  s.award(314,'gather','ore');s.award(314,'pick','berry');s.award(314,'gather','fibre')
  assert.equal(bag.fibre,8)
  s.award(314,'scout','one');s.award(314,'scout','one')
  assert.equal(bag.herb,1);assert.equal(p.xp,165+12+15+12+18)
  const a=group[1];a.row.job='escort';s.tick(a,1,()=>{})
  for(const x of [100,110,120,130,140]){a.pos.x=G.p.x=x;s.tick(a,1,()=>{})}
  assert.equal(s.profile(776).xp,8);assert.equal(s.profile(2233).xp,0)
})
test('First aid and rescue respect range and cooldown, including resets and reloads',()=>{
  const {s,rows,group,G}=setup(),p=s.profile(314),a=group[0]
  p.xp=165
  for(const k of ['shell','aid','rescue'])assert(s.learn(rows[0],k))
  const act=()=>{G.t++;s.tick(a,.1,b=>{b.row.hp=46})}
  rows[1].hp=0;group[1].pos.x=30;act();assert.equal(rows[1].hp,0)
  group[1].pos.x=4;act();assert.equal(rows[1].hp,46)
  G.stats.health=12;act();assert.equal(G.stats.health,30)
  rows[1].hp=0;act();assert.equal(rows[1].hp,0);assert.equal(G.stats.health,30)
  s.reset(rows[0]);const saved=setup(s.book).s.profile(314)
  assert.equal(saved.aid,25);assert.equal(saved.rescue,45)
})

test('Direct gear transfers move a single reservation, stow the previous piece and spend nothing',()=>{
  const {G,book,s,rows}=setup(),[a,b]=rows
  book.stock={cinderblade:1,woodbow:1}
  assert(s.dress(a,'cinderblade'));assert(s.dress(b,'woodbow'))
  assert(!s.transfer(776,b,'woodbow'))
  assert(!s.transfer(2233,b,'cinderblade'))
  assert(s.transfer(314,b,'cinderblade'))
  assert(!s.transfer(314,a,'cinderblade'))
  assert.deepEqual(book.worn,{776:{weapon:'cinderblade'}})
  assert.equal(b.weapon,'ironsword')
  assert.equal(free(book,'woodbow'),1);assert.equal(free(book,'cinderblade'),0)
  assert.equal(G.save.coins,120);assert(!G.maker)
})
