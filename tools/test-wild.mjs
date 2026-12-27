// Exercise the game modules in an isolated throwaway world.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));errors.push(m.text())}})
  await page.goto('http://127.0.0.1:'+server.address().port+'/?solo&clean&bestiary&hold')
  await page.waitForFunction(()=>window.ready)
  assert.equal(await page.evaluate(()=>window.ready),true)
  assert.equal(await page.locator('[data-live]').getAttribute('data-live'),'sovereign:0')
  await page.waitForFunction(()=>!document.querySelector('#menu [data-mug]:not(.ready)'))
  const result=await page.evaluate(async()=>{
    const T=await import('three')
    const {species,beastBody}=await import('./src/beasts.js')
    const {bindBeast,animateBeast}=await import('./src/beast-motion.js')
    const results=[]
    const floor=(x,z)=>.08*x+.09*Math.sin(z*1.6)
    for(const [kind,s] of Object.entries(species)){
      if(s.sky)continue
      const check=(yes,label)=>{if(!yes)throw Error(kind+' '+label)}
      const b=await beastBody(kind,s.h),copy=await beastBody(kind,s.h*.64,1)
      const m={id:7,body:b,kind,s,h:s.h,pos:new T.Vector3(),home:{},yaw:0,speed:0,state:'idle',lift:0,boss:s.boss}
      bindBeast(m)
      const skin=b.body.getObjectByProperty('isSkinnedMesh',true)
      const other=copy.body.getObjectByProperty('isSkinnedMesh',true)
      const bones=skin.skeleton.bones,weights=bones.map(()=>0)
      const {position,skinWeight:w,skinIndex:idx}=skin.geometry.attributes
      check(skin.geometry===other.geometry&&skin.material!==other.material&&bones[0]!==other.skeleton.bones[0],'cloning')
      if(s.model?.startsWith('wild/'))check(skin.material.map.image.width===2048&&skin.geometry.index.count>60000,'detail')
      for(let i=0;i<position.count;i++){
        let sum=0
        for(let j=0;j<4;j++){
          const n=idx.getComponent(i,j),a=w.getComponent(i,j)
          if(!(a>=0&&a<=1.0001&&bones[n]))throw Error(kind+' weight '+i+' '+j+' '+n+'/'+bones.length+' '+a)
          sum+=a;weights[n]+=a
        }
        if(Math.abs(1-sum)>.012)throw Error(kind+' sum '+sum)
      }
      const unused=bones.filter((_,i)=>!weights[i]).map(b=>b.name)
      check(unused.every(name=>['root','head_end','headfront'].includes(name)),'unused '+unused)
      const normal=new T.Vector3(),focus=new T.Vector3(3,1,5),point=new T.Vector3()
      const held=new Set(),moving=new Set(),start=bones.map(b=>b.quaternion.clone())
      const a=s.moves[0],dt=1/60
      for(let i=0;i<245;i++){
        m.speed=i>=35&&i<105?s.speed*.66:0
        m.pos.z+=m.speed*dt
        m.yaw=i<65?0:.74
        m.pos.y=floor(m.pos.x,m.pos.z)
        if(i>=190&&i<220&&['gator','gatorking','turtle','crab','hopper','toad'].includes(kind))m.pos.y=-.36
        if(i===218)check(!m.feet?.some(f=>f.planted)||m.anim.swim<.5,'swimming contact')
        m.dead=i>221
        m.act=i>=105&&i<190?{a,t:(i-105)*a.end/85,end:a.end}:null
        b.position.copy(m.pos)
        normal.set(-.08,1,-.144*Math.cos(1.6*m.pos.z)).normalize()
        animateBeast(m,dt,normal,focus,-1,floor)
        b.updateMatrixWorld(true)
        for(const l of m.feet||[])if(l.hold>.1)held.add(l)
        bones.forEach((bone,j)=>{
          check(bone.matrixWorld.elements.every(Number.isFinite),'invalid '+bone.name)
          if(start[j].angleTo(bone.quaternion)>.015)moving.add(j)
        })
        if(i%11===0)for(let j=0;j<position.count;j+=181){
          skin.getVertexPosition(j,point).applyMatrix4(skin.matrixWorld)
          check(point.distanceTo(m.pos)<s.h*4,'skin bounds')
        }
      }
      check(moving.size>=3,'inactive skeleton')
      check(held.size===(m.feet?.length||0),'missing foot contacts')
      results.push([kind,moving.size+'/'+bones.length,held.size+'/'+(m.feet?.length||0),unused.join(',')])
    }
    G.run(3)
    return results
  })
  for(const row of result)console.log(...row)
  assert.equal(result.length,22)
  await page.evaluate(()=>G.run(3))
  await page.waitForFunction(()=>{
    const c=document.querySelector('canvas[data-live]')
    return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(a=>a>0)
  })
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/guide.jpg',quality:95})
  await page.locator('.study-zoom input').fill('1.25')
  for(const mode of ['walk','move','attack','idle']){
    await page.locator('[data-do=beastView][data-v='+mode+']').click()
    await page.evaluate(()=>G.run(6))
    assert.equal(await page.locator('[data-live]').getAttribute('data-motion'),mode)
    assert.equal(await page.locator('.study-zoom input').inputValue(),'1.25')
  }
  await page.locator('[data-do=species][data-v=stag]').click()
  assert.equal(await page.locator('.study-zoom input').inputValue(),'1')
  assert.equal(await page.locator('[data-live]').getAttribute('data-live'),'stag:0')
  assert.equal(await page.locator('.test-ride').getAttribute('href'),'?solo&clean&ride=stag')
  await page.locator('.test-ride').click()
  await page.waitForFunction(()=>window.ready===true&&G.player.mount?.kind==='stag')
  assert.equal(await page.evaluate(()=>localStorage.getItem('mirewild.ape')),null)
  assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
