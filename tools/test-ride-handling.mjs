import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHandling,practiceRound,warningTime,calmTime,pace} from '../src/ride-handling.js'

function keeper(){
  const e={q:{}}
  const g={
    p:{x:0,z:0},aim:{x:0,z:-1},player:{mount:e,speed:0,busy(){return !!this.mount}},
    ui:{},combat:{},stats:{stamina:100,maxStamina:100},saved:0,
    persist(){this.saved++},hud:{toast(){},banner(){}}
  }
  return {g,e,p:g.player,h:createHandling(g)}
}
test('bell uses encounter windows, judges one release per round and resets cleanly',()=>{
  for(const [stats,boss,expected] of [[{shy:true},false,.9],[{},true,.54],[{role:'guardian'},false,.8],[{},false,.66]]){
    const warning=warningTime(stats,boss)
    assert.equal(warning,expected)
    const game=practiceRound(warning)
    game.press();game.release();game.release()
    assert.equal(game.tick(0).phase,'miss')
    game.tick(1);game.press()
    assert.equal(game.tick(2).phase,'bell')
    assert.equal(game.tick(warning+.01).phase,'miss')
    game.release();game.tick(1);game.press()
    game.tick(1.35);game.tick(warning-.01);game.release();game.release()
    assert.equal(game.tick(0).phase,'perfect')
    const final=game.tick(1)
    assert.equal(final.phase,'done')
    assert.equal(final.score,1)
    game.press()
    assert.equal(game.tick(.1).score,0)
  }
})
test('approach requires a single stationary, facing, eligible target',()=>{
  const {g,h,p}=keeper(),a={id:1,pos:{x:0,z:-12}},b={...a,id:2}
  h.observe(a,2);assert.ok(!h.steady(a))
  p.mount=null;h.observe(a,calmTime);assert.ok(h.steady(a))
  h.observe(b,.1);assert.ok(!h.steady(a)&&!h.steady(b))
  h.observe(b,calmTime);p.speed=3;h.observe(b,.1);assert.ok(!h.steady(b))
  p.speed=0;h.observe(a,1);g.aim.z=1;h.observe(a,1);assert.equal(h.focus.time,0)
  g.aim.z=-1;a.pos.z=-19;h.observe(a,2);assert.ok(!h.steady(a))
  a.pos.z=-5;h.observe(a,2);h.observe(null,.01);assert.ok(!h.steady(a))
})
test('reserve uses separate thresholds and releases control on mode change',()=>{
  const {g,h,e}=keeper()
  e.q.pace='invalid';assert.equal(pace(e.q),'normal')
  e.q.pace='reserve'
  for(const [level,stop] of [[26,false],[24,true],[45,true],[55,false],[10,true]]){
    g.stats.stamina=level;h.tick(.01);assert.equal(e.resting,stop)
  }
  e.q.pace='normal';h.tick(.01);assert.ok(!e.resting)
})
for(const fps of [20,30,60,120])test('distance and records at '+fps+' Hz',()=>{
  const {g,h,e,p}=keeper(),dt=1/fps
  for(const n of [150,500])for(const speed of [13,9,17]){
    assert.ok(h.start(n));assert.ok(!h.start(150))
    p.speed=0;h.tick(dt);assert.equal(h.race.time,0)
    p.speed=speed
    for(let i=0;i<fps*60&&h.race;i++){g.p.x+=speed*dt;h.tick(dt)}
    assert.equal(h.race,null)
    assert.ok(Math.abs(e.q.rides[n]-n/Math.max(speed,13))<1e-6)
  }
  assert.equal(g.saved,4)
})
test('dead, dismounted and teleported riders cannot file a time',()=>{
  const {g,h,e,p}=keeper()
  assert.ok(!h.start(200))
  h.start(150);p.mount=null;h.tick(.1);assert.equal(h.race,null)
  assert.ok(!h.start(150));p.mount=e
  h.start(500);g.p.z=501;h.tick(.1);assert.equal(h.race,null)
  h.start(150);p.dead=true;h.tick(.1);assert.equal(h.race,null)
  assert.equal(g.saved,0);assert.equal(e.q.rides,undefined)
})
