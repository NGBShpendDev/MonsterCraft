import test from 'node:test'
import assert from 'node:assert/strict'
import {partySave,recruit,duty,validParty,forageClaim} from '../src/party-rules.js'
import {freshWorld,applyOp} from '../src/rules.js'

test('Old characters start solo and damaged party saves retain only three distinct valid recruits',()=>{
  assert.deepEqual(partySave(),{formation:'close',members:[]})
  const members=[null,{},recruit(0),recruit(20001),recruit(314),recruit(314),{id:1,hp:-35,rest:Infinity,weapon:'constructor',job:'bad',stance:'__proto__'},recruit(20000),recruit(5)]
  const save=partySave({members,formation:'trail'})
  assert.deepEqual(save.members.map(r=>r.id),[314,1,20000])
  assert.deepEqual(save.members[1],{...recruit(1),hp:0,rest:35})
  assert.deepEqual(partySave(JSON.parse(JSON.stringify(save))),save)
})
test('A character, shop worker or castle defender cannot double as a traveling recruit',()=>{
  const w={garrison:{crew:[{mb:41}]},folk:[{id:42,job:'walk'}],properties:{2:{crew:[{mb:43}],manager:{mb:44},depot:{drivers:[{mb:45}]},visit:{mb:46},homebound:[{mb:47}]}}}
  for(let i=40;i<=47;i++)assert(duty(w,i,40))
  w.helpers={members:[{id:48,job:'build'}]}
  assert.equal(duty(w,48,40),'Helper on shift')
  w.helpers.members[0].job='idle'
  assert.equal(duty(w,48,40),'')
})
const row=n=>[n,'longbow',4,3,5,2.3,6,100,1,.37,0,0,136]
test('Party updates allow three bounded actors, clearing, but no duplicates or arbitrary assets',()=>{
  assert(validParty([]));assert(validParty([row(17),row(33),row(20000)]))
  for(const bad of [null,{},[null],[row(5),row(5)],[row(0)],[row(20001)],[1,2,3,4].map(row),
    [row(1).with(1,'../asset')],[row(1).with(5,Infinity)],[row(1).with(9,2)],[row(1).with(8,8)]])assert.equal(validParty(bad),false)
})
test('Nearby gathering claims expire on regrowth and can only be paid once per node',()=>{
  const w=freshWorld(),me={pos:[10,2,4]},claim={id:812345,x:9,z:6,ticket:2}
  const take=()=>forageClaim(w,me,claim)
  assert(take().ok)
  assert(!forageClaim(w,me,claim,true).ok)
  assert(!forageClaim(w,{...me,inside:'home'},claim).ok)
  assert(!forageClaim(w,me,{...claim,x:99}).ok)
  assert.equal(forageClaim(w,me,{...claim,id:-1}),undefined)
  applyOp(w,take().o)
  assert(!take().ok);w.day++;assert(!take().ok);w.day++;assert(take().ok)
})
