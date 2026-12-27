// Exercise real seats, including host handoff, in an isolated temporary room.
import {createRequire} from 'node:module'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {existsSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const code=randomBytes(4).toString('hex').toUpperCase()
const file=new URL('../saves/'+code+'.json',import.meta.url)
assert(!existsSync(file))
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/'
  const errors=[]
  async function seat(create){
    const p=await browser.newPage({viewport:{width:1024,height:720}})
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await p.goto(base+'?clean&hold')
    await p.waitForFunction(()=>window.ready===true,null,{timeout:90000})
    await p.evaluate(async({code,create})=>{
      G.input.grab=()=>{}
      await G.play({code,create})
      G.ui.ready()
      window.one=k=>[...G.build.list.values()].find(p=>p.k===k)
      window.use=b=>G.build.house.offer(b.station)[1]()
      window.runSeconds=n=>{for(let i=0;i<n*30;i++)G.tick(1/30)}
      G.player.reset(25.5,265);G.graceUntil=1000
      runSeconds(.3)
    },{code,create})
    return p
  }
  const host=await seat(true),guest=await seat(false)
  await host.evaluate(()=>{
    G.world.op({k:'plan',id:'keep',plan:'court',x:25.5,y:1.96,z:264,r:0})
    G.world.op({k:'plan',id:'shed',plan:'workshop',x:13,y:1.8,z:265,r:1})
    G.world.op({k:'store',id:one('chest').id,i:'stone',n:23})
    G.world.op({k:'relocate',id:one('chest').id,x:14,y:1.8,z:263,a:0,r:1})
  })
  await guest.waitForFunction(()=>one('chest')?.x===14&&one('gate'))
  assert.equal(await guest.evaluate(()=>G.world.store[one('chest').id].stone),23)
  const hire={k:'muster',id:'team',task:'assign',mb:118,name:'Pine',role:'wood'}
  assert.equal(await guest.evaluate(o=>G.world.op(o),hire),false)
  await host.evaluate(o=>{
    G.world.op(o)
    G.world.op({k:'muster',task:'post',id:one('standard').id})
    G.world.op({k:'muster',task:'deliver',day:G.world.day,id:one('chest').id})
  },hire)
  await guest.waitForFunction(()=>G.world.garrison?.crew[0]?.name==='Pine'&&G.world.store[one('chest').id].wood===4)
  assert.equal(await guest.evaluate(()=>G.world.garrison.post===one('standard').id),true)
  console.log('Passed host-only castle hiring, post synchronization and daily shared chest transfer')
  await guest.evaluate(()=>{use(one('gate'));use(one('standard'))})
  await host.waitForFunction(()=>one('gate').open)
  assert.equal(await host.evaluate(()=>G.build.war.active),false)
  console.log('Passed guest gate use, rotated plans, moved chest contents and host-only start')
  await host.evaluate(()=>{
    use(one('gate'));use(one('standard'))
    for(let i=0;i<300;i++){G.t+=1/30;G.beastsys.tick(1/30);G.build.war.tick(1/30)}
    G.net.tick(.25)
  })
  await guest.waitForFunction(()=>G.build.war.active&&G.beasts.filter(m=>m.spot==='siege').length===4)
  await host.evaluate(()=>{
    // Advance AI without sending a minute of player movement in one burst.
    for(let i=0;i<1800&&![...G.build.list.values()].some(q=>q.piece.hidden);i++){
      G.t+=1/30;G.beastsys.tick(1/30);G.build.war.tick(1/30)
    }
    if(![...G.build.list.values()].some(q=>q.piece.hidden))throw Error('Host breach missing')
  })
  await guest.waitForFunction(()=>[...G.build.list.values()].some(q=>q.piece.hidden))
  const breached=p=>p.evaluate(()=>[...G.build.list.values()].filter(q=>q.piece.hidden).map(q=>q.id))
  assert.deepEqual(await breached(host),await breached(guest))
  console.log('Passed synchronized waves, collisions and breaches')
  await host.close()
  await guest.waitForFunction(()=>G.net.auth)
  await guest.evaluate(()=>runSeconds(1))
  assert.deepEqual(await guest.evaluate(()=>[G.build.war.active,G.beasts.some(m=>m.spot==='siege'),G.save.stats.sieges||0]),[false,false,0])
  assert.deepEqual(await breached(guest),[])
  assert.equal(await guest.evaluate(()=>G.world.op({k:'muster',task:'deliver',day:G.world.day,id:one('chest').id})),false)
  assert.equal(await guest.evaluate(()=>G.world.op({k:'muster',id:'team',task:'drill',plan:'watch'})),true)
  await guest.close()
  await new Promise(r=>setTimeout(r,300))
  const back=await seat(false)
  assert.deepEqual(await back.evaluate(()=>[!!one('standard'),one('gate').open,G.world.store[one('chest').id].stone,G.build.war.active]),[true,false,23,false])
  assert.deepEqual(await back.evaluate(()=>[G.world.garrison.crew[0].role,G.world.store[one('chest').id].wood]),['archer',4])
  assert.equal(await back.evaluate(()=>G.world.op({k:'muster',id:'team',task:'release',mb:118})),true)
  assert.deepEqual(errors,[])
  console.log('Passed host departure, restored fort, cold reload and no phantom rewards')
}finally{
  await browser.close()
  await new Promise(r=>server.close(r))
  rmSync(file,{force:true})
}
