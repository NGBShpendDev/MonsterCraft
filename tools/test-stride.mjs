// Per-species contact measurements in an isolated browser. Sample the posed
// surface, not the IK targets. Set REPORT to save the numerical results.
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {server} from '../serve.js'
const {chromium}=createRequire(import.meta.url)('playwright')
const errors=[]
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js',r=>r.fulfill({contentType:'text/javascript',body:''}))
  await page.goto('http://127.0.0.1:'+server.address().port+'/?solo&clean&hold')
  const hz=Number(process.env.HZ||60)
  assert(hz>=20&&hz<=120)
  const report=await page.evaluate(async hz=>{
    const T=await import('three')
    const {species,beastBody}=await import('./src/beasts.js')
    const {tames}=await import('./src/pets.js')
    const {bindBeast,animateBeast}=await import('./src/beast-motion.js')
    const {seatRider,placeSeat}=await import('./src/flight.js')
    const {grip,stirrupFor}=await import('./ape/saddle-fit.js')
    const {createHero}=await import('./ape/hero.js')
    const {load}=await import('./ape/scene.js')
    const hero=await createHero(load,{})
    const v=()=>new T.Vector3(),normal=v().set(0,1,0)
    const level=()=>0,slope=(x,z)=>.06*x+.09*Math.sin(z*1.13)
    const results=[]
    const quant=(a,f)=>a.length?a.sort((a,b)=>a-b)[Math.floor((a.length-1)*f)]:0
    for(const [kind,s] of Object.entries(species)){
      const iron=stirrupFor(kind)
      const t=tames[kind],riding=!!t?.ride,h=s.h*(riding?t.scale:1),b=await beastBody(kind,h)
      const m={id:22,kind,h,t,s,body:b,pos:v(),home:{},mounted:riding,yaw:0,speed:0,state:'idle',lift:0,clearance:0,vertical:0}
      bindBeast(m)
      if(riding){
        m.tack=new T.Group();b.add(m.tack)
        hero.update(.1,0,{})
      }
      const legs=m.feet||[],points=legs.map(()=>v()),live=new Set()
      const joint=key=>m.tack.worldToLocal(hero.rig.bones[key].getWorldPosition(v()))
      const row={kind,feet:legs.length,riding}
      let maxDrift=0,where=""
      const slips=[],turns=[],gaps=[],locked=[],head=[],palms=[],boots=[],angles=[]
      const bones=Object.values(m.bones).map(({b})=>({bone:b,last:b.quaternion.clone()}))
      let steps=0,duration=0,travel=0,age=0,peak=0,worst=""
      function run(ticks,mode){
        const frames=Math.round(ticks*hz/60),dt=1/hz
        for(let i=0;i<frames;i++){
          const aerial=mode==='flight',turn=mode==='turn',floor=turn?slope:level
          const ramp=i/frames
          const moving=['walk','run','turn','flight'].includes(mode)
          m.speed=!moving?0:mode==='walk'?s.walk:mode==='turn'?s.speed*.48:aerial?13:t?.ride||s.speed
          if(turn||aerial)m.yaw+=dt*(turn?1.12:-1.32)
          m.pos.x+=dt*m.speed*Math.sin(m.yaw);m.pos.z+=dt*m.speed*Math.cos(m.yaw)
          normal.set(turn?-.06:0,1,turn?-.1017*Math.cos(m.pos.z*1.13):0).normalize()
          m.airborne=aerial;m.vertical=aerial?(ramp<.46?5.4:-11):0
          m.clearance=m.lift=aerial?3+Math.sin(Math.PI*ramp)*6:0
          m.pos.y=floor(m.pos.x,m.pos.z)+m.lift
          b.position.copy(m.pos)
          const a=s.moves[0]
          m.act=mode==='attack'?{a,t:ramp*a.end,end:a.end}:null
          animateBeast(m,dt,normal,null,-1,floor)
          b.updateMatrixWorld(true)
          age+=dt
          for(const {bone,last} of bones){
            if(!bone.matrixWorld.elements.every(Number.isFinite))throw Error(kind+' invalid bone '+bone.name)
            if(i*dt>.28&&moving){
              const w=last.angleTo(bone.quaternion)/dt
              if(w>peak){peak=w;worst=bone.name+'/'+mode+'/'+i}
              angles.push(w)
            }
            last.copy(bone.quaternion)
          }
          if(riding){
            placeSeat(m)
            seatRider(m,hero.root)
            hero.update(dt,age,{dragonFlight:m.motion,ride:true,speed:m.speed})
            if(age>.62){
              const err=m.tack.getWorldPosition(v()).distanceTo(hero.root.position)
              if(Math.abs(err-.018)>.0001)throw Error(kind+' seat')
              head.push(joint('head').z)
              for(const [side,sign] of [['l',1],['r',-1]]){
                const hand=joint('middle_01_'+side).lerp(joint('middle_03_'+side),.5).lerp(joint('thumb_03_'+side),.47)
                palms.push(hand.distanceTo(v().set(sign*grip.x,grip.y,grip.z))*1000)
                boots.push(joint('ball_'+side).distanceTo(v().set(sign*iron.x,iron.y+iron.sole,iron.z))*1000)
              }
            }
          }
          if(moving&&!aerial)duration+=dt
          for(let j=0;j<legs.length;j++){
            const leg=legs[j],p=points[j],{mesh,i:index}=leg.sole
            const pt=mesh.getVertexPosition(index,v()).applyMatrix4(mesh.matrixWorld)
            if(moving&&!aerial){
              if(leg.hold>.985&&live.has(j)){
                const slip=Math.hypot(p.x-pt.x,p.z-pt.z)
                const history=turn?turns:slips
                history.push(slip*1000)
                gaps.push(Math.abs(pt.y-floor(pt.x,pt.z))*1000)
                const drift=1000*pt.distanceTo(leg.pin)
                locked.push(drift)
                if(drift>maxDrift){maxDrift=drift;where=leg.top.b.name+'/'+mode+'/'+i}
                travel+=dt
              }
              if(leg.hold>.985&&!live.has(j))steps++
            }
            if(leg.hold>.985)live.add(j)
            else live.delete(j)
            p.copy(pt)
          }
          if(i>40&&aerial&&live.size)throw Error(kind+' air contact')
        }
      }
      run(46,'still')
      run(136,'walk')
      run(156,'run')
      run(115,'turn')
      run(34,'still')
      run(70,'attack')
      if(t?.fly)run(105,'flight')
      run(57,'still')
      const values={steps,stance:legs.length?travel/duration/legs.length:0,slip95:quant(slips,.95),turn95:quant(turns,.95),
        gap95:quant(gaps,.95),lock95:quant(locked,.95),lock99:quant(locked,.99),maxGap:quant(locked,1),
        angular99:quant(angles,.99),peak:quant(angles,1),handMax:quant(palms,1),bootMax:quant(boots,1),
        head:quant(head,.95)-quant(head,.05)}
      for(const [key,n] of Object.entries(values))row[key]=+n.toFixed(3)
      row.worst=worst;row.where=where
      results.push(row)
    }
    return results
  },hz)
  assert.deepEqual(errors,[])
  assert.equal(report.length,28)
  assert.equal(report.filter(r=>r.riding).length,14)
  if(process.env.REPORT)writeFileSync(process.env.REPORT,JSON.stringify(report,null,2))
  console.log(hz+' Hz. Contact errors in mm, rotation rates in rad/s, head travel in m.')
  console.log('kind steps stance slip95 turn95 gap95 lock95 lock99 maxGap angular99 peak handMax bootMax head worst where')
  for(const {kind,feet,riding,...values} of report){
    console.log(kind,...Object.values(values))
    for(const [key,val] of Object.entries(values)){
      if(typeof val==='number')assert(Number.isFinite(val),kind+' '+key)
    }
    if(feet){
      assert(values.stance>.085&&values.stance<.83&&values.steps>feet*3,kind+' step coverage')
      assert(values.slip95<1&&values.turn95<1&&values.gap95<2,kind+' contact drift')
      assert(values.maxGap<5,kind+' planted point drift '+values.where)
    }
    if(!feet)assert(values.angular99>.1,kind+' no flight or body motion')
    if(riding){
      assert(values.handMax<2&&values.bootMax<2,kind+' saddle contact')
      assert(values.head>.023,kind+' locked spine')
    }
  }
  assert.equal(report.reduce((total,r)=>total+r.feet,0),84)
  assert.equal(report.filter(r=>r.feet).length,23)
}finally{await browser.close();server.close()}
