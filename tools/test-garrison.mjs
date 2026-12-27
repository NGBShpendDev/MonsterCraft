import assert from 'node:assert/strict'
import {freshWorld,checkOp,applyOp} from '../src/rules.js'
import {allowFort} from '../src/fort-rules.js'
import {company,delivery,home} from '../src/garrison-rules.js'

const w=freshWorld()
const order=(task,fields={})=>({k:'muster',task,id:'team',...fields})
function update(o,host=true){
  return !!(checkOp(o)&&allowFort(o,w,host)&&applyOp(w,o)!==false)
}
const hire=(mb,role='wood',name='Ada')=>order('assign',{mb,role,name})
assert.equal(update(hire(1),false),false)
for(const bad of [hire(0),hire(20001),hire(2,'missing'),hire(1,'constructor'),hire(1,'wood','<abc>'),order('drill',{plan:'__proto__'}),order('post',{id:'../a'})])assert.equal(update(bad),false)
w.properties={7:{crew:[{mb:15}],manager:{mb:16},depot:{drivers:[{mb:17}]},visit:{mb:18}}}
for(let n=15;n<=18;n++)assert.equal(update(hire(n)),false)
for(let i=1;i<=6;i++)assert(update(hire(i)))
assert.equal(update(hire(7)),false)
assert(update(hire(2,'mason')))
assert.equal(company(w).length,6)
assert.equal(update(order('post',{id:'flag'})),false)
w.builds=[{id:'flag',k:'standard',x:20,z:15},{id:'bin',k:'chest',x:99,z:15}]
assert(update(order('post',{id:'flag'})))
assert(delivery(w).reason)
w.builds[1].x=23
assert(update(order('drill',{plan:'mixed'})))
const send=order('deliver',{day:1,id:'bin'})
assert.equal(update({...send,day:2}),false)
assert.equal(update({...send,id:'flag'}),false)
assert.equal(update(send,false),false)
assert(update(send));assert.equal(update(send),false)
assert.deepEqual(w.store.bin,{wood:4,stone:3,arrow:8})
assert(update(order('release',{mb:1})))
assert.equal(company(w).length,5)
assert(update(hire(7)))
assert.equal(update(send),false)
w.day=2
assert(update({...send,day:2}))
assert.equal(w.store.bin.wood,12)
assert.equal(home(JSON.parse(JSON.stringify(w))).id,'flag')
applyOp(w,{k:'unbuild',id:'flag'})
assert(!home(w));assert.equal(company(w).length,6)
assert.equal(update({...send,day:2}),false)
console.log('PASS host-only orders, six slots, shop exclusions, daily output, drill changes, release and standard removal')
