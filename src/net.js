// Playing together. The host's client thinks for the monsters, the server
// keeps the world, and each player decides what hits their own ape.
import * as T from 'three'
import {createHero} from '../ape/hero.js'
import {load} from '../ape/scene.js'
import {baseMove,schools,poseOf,tint} from '../ape/styles.js'
import {weapons,vests,ammo} from './items.js'
import {lookOf} from './survive.js'
import {spells} from '../ape/magic.js'
import {sound} from '../ape/foley.js'
import {height} from './world.js'
const {min,max,hypot,round,sin,cos,atan2}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{lerp}=T.MathUtils
export function createNet(G){
  const peers=new Map();let ws=null,petT=0,petN=0,sendT=0,monT=0,clockT=0
  const N=G.net={pid:1,auth:true,peers,code:null,online:false,others:()=>peers.size>0,
    look(){N.send('look',{look:mine()})},
    send(t,m={}){if(ws?.readyState===1)ws.send(JSON.stringify(t==='op'?{t,o:m}:{...m,t}))},
    leave(){ws?.close();ws=null}}
  const peerBow=(q,d,dt)=>{const a=q.act?.school==='bow'?q.act:null,b=q.bow??={aim:false,draw:0,nocked:false,arrow:'arrow',pitch:0};b.aim=!!a||!!d[25];b.draw=a?(a.i&&a.age<a.m.contact?a.age/a.m.contact:0):+d[25]||0;b.nocked=b.draw>.02;b.arrow=a?.kind||'arrow';return b}
  const mine=()=>({...lookOf(G.save),gear:{...G.save.gear},level:G.save.level,hush:G.growth?.rank('scent')||0})
  G.players=()=>[{id:N.pid,pos:G.p,dead:G.player.dead,vel:G.velocity,hush:.22*G.growth.rank('scent'),me:true},...[...peers.values()].map(q=>({id:q.id,pos:q.pos,dead:q.dead,vel:q.vel,hush:.22*min(2,max(0,+q.look?.hush||0))}))]
  const asleep=new Set();N.sleepy=id=>{asleep.add(id);const n=peers.size+1;G.hud.toast(`${asleep.size} of ${n} players are in bed`);if(asleep.size>=n){asleep.clear();G.sleep()}}
  async function add({pid,name,look}){
    if(peers.has(pid))return;const q={id:pid,name,look,pvp:true,h:1.85,r:.5,solid:.35,pos:V(0,-99,0),to:V(),vel:V(),yaw:0,d:null,dead:false,act:null,cast:0,s:{}};peers.set(pid,q);G.hud.toast(name+' joined');G.hud.party()
    const h=await createHero(load);if(!peers.has(pid))return;q.hero=h;G.scene.add(h.root);dress(q)}
  function dress(q){const l=q.look||{},g={};for(const k of ['helmet','chest','gloves','boots','ring','amulet'])if(/^(reed|pyre|rime|bloom|eclipse)-[a-z]+$/.test(l.gear?.[k]||''))g[k]=l.gear[k];const w=weapons[l.weapon]&&weapons[l.weapon].school!=='bow'?l.weapon:'fists',b=weapons[l.bow]?.school==='bow'?l.bow:'';try{q.hero?.equip({hand:l.hand==='bow'&&b?'bow':l.hand==='magic'?'magic':'melee',weapon:w,school:weapons[w].school,bow:b,gear:g,armour:!!l.armour,vest:vests[l.vest]?l.vest:'classic'})}catch(e){console.warn('look',e.message)}}
  function drop(pid){const q=peers.get(pid);if(!q)return;q.hero&&G.scene.remove(q.hero.root);G.pets.leave(q);peers.delete(pid);G.hud.toast(q.name+' left');G.hud.party()}
  const on={
    peer:add,left(m){drop(m.pid);const was=N.auth;N.auth=m.host===N.pid;if(N.auth&&!was)G.hud.toast('You are hosting this world now')},
    look(m,q){q.look=m.look;dress(q);G.hud.party()},
    me(m,q){const d=m.d;q.to.set(d[0],d[1],d[2]);if(q.pos.y<-90||q.pos.distanceTo(q.to)>14)q.pos.copy(q.to);q.d=d;q.hp=d[4];q.dead=!!d[5];q.seen=G.t},
    mon(m){G.beastsys.unpack(m.l)},atk(m){const b=G.beastsys.byId.get(m.m);if(b){b.pos.x=lerp(b.pos.x,m.x,.7);b.pos.z=lerp(b.pos.z,m.z,.7);G.beastsys.begin(b,m.i,m.tx,m.tz,m.y)}},
    ev(m){const b=G.beastsys.byId.get(m.m);if(!b)return;if(m.k==='tamed')return G.pets.tamed(b,m.by);if(m.k==='death')G.beastsys.die(b,m.by);else{if(m.k==='rage'){b.enraged=true}if(m.k==='break'){b.broken.push(m.p);b.partHp[m.p]=0;b.down=G.t+3.2}if(m.k==='topple')b.down=G.t+2.4;G.event(m.k,b,m.p)}},
    pets(m,q){G.pets.unpack(q,m.l)},
    hit(m){if(!N.auth)return;if(m.tame)return G.pets.host({...m,by:m.from});G.combat.applyHit({...m,by:m.from})},clock(m){Object.assign(G.world,{clock:m.clock,day:m.day,rainAim:m.rainAim})},
    op(m){G.world.receive(m.o)},pvp(m,q){G.hurt(m.n,'pvp',{from:q.pos,kb:4+6*(m.kb||0),elem:{fire:'fire',ice:'ice'}[m.e],by:q.name})},
    act(m,q){if(m.s==='pet')return G.pets.ghostAct(q,m);q.actT=G.t;if(!schools.includes(m.s)||!Number.isInteger(m.i)||m.i<0||m.i>5)return;if(m.s==='magic'&&m.i<5){q.cast=1;q.spell=m.i;const o=q.hero?.tip.getWorldPosition(V())||q.pos.clone(),e=G.foes(true).find(e=>e.id===m.e),to=e?V(e.pos.x,e.pos.y+(e.h||2)*.5,e.pos.z):V(q.pos.x+sin(q.yaw)*20,q.pos.y+1.4,q.pos.z+cos(q.yaw)*20);G.combat.ghostCast(m.i,o,e,to);sound('cast',m.i);return}
      const base=baseMove(m.s,m.i,m.v),c=[0,1,2].includes(m.c)?m.c:0
      const mv={...base,...(base.combo?.[c]||{}),color:tint(m.s)}
      if(mv.form==='fan'&&m.n===5)mv.n=5
      const shot=Array.isArray(m.target)&&m.target.length===3&&m.target.every(Number.isFinite)?m.target:null
      const y=Number.isFinite(m.y)?m.y:0,dir=V(sin(y),0,cos(y));q.act={id:poseOf(m.s,mv),school:m.s,plain:m.s!=='magic',shot,kind:ammo.includes(m.k)?m.k:'arrow',i:m.i,m:mv,ticket:{},branch:null,age:0,beat:0,dir,center:q.pos.clone(),e:{pos:q.pos.clone().addScaledVector(dir,3),h:2},travel:0,offset:0,chain:c,beats:mv.beats||[mv.contact]}},
    chat(m,q){G.hud.chat(m.from===N.pid?G.save.name:q?.name||'?',m.text)},ping(m,q){G.hud.ping(m.x,m.z,q?.name)},down(m,q){q.dead=true;G.hud.toast(q.name+' is down. Hold E beside them to help.')},up(m,q){q.dead=false},help(m,q){if(G.player.dead){G.revive(true);G.hud.toast(q.name+' helped you up')}},sleep(m){N.sleepy(m.from)}}
  N.join=({code,create,world})=>new Promise((done,fail)=>{
    ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/world');let ok=false;const t=setTimeout(()=>{if(!ok){ws.close();fail(Error('The server did not answer'))}},9000)
    ws.onopen=()=>N.send('join',{code,create,world,name:G.save.name,look:mine()})
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='no'){clearTimeout(t);return fail(Error(m.why))}
      if(m.t==='welcome'){ok=true;clearTimeout(t);N.pid=m.pid;N.auth=m.host===m.pid;N.code=m.code;N.online=true;N.waiting=m.peers;return done(m.world)}
      if(!N.live&&!['peer','left'].includes(m.t))return void(m.t==='op'&&N.queue.push(m));const q=peers.get(m.from);if(q||['peer','left','mon','atk','ev','clock','op','hit','chat','sleep'].includes(m.t))on[m.t]?.(m,q)}
    ws.onclose=()=>{clearTimeout(t);if(!ok)return fail(Error('Could not reach the server'));if(N.online&&N.live){N.online=false;for(const id of [...peers.keys()])drop(id);N.auth=true;G.hud.banner('Connection lost','You are playing alone. Your ape is saved.',1)}}
    ws.onerror=()=>{}})
  N.queue=[];N.start=()=>{N.live=true;for(const q of N.waiting||[])add(q);for(const m of N.queue)on.op(m)}
  N.tick=dt=>{
    if(N.online){sendT-=dt;if(sendT<=0){sendT=1/15;const P=G.player,s=P.pose||{},p=G.p,w=s.wild||{},r=v=>round((v||0)*100)/100
        N.send('me',{d:[r(p.x),r(p.y),r(p.z),r(G.hero.root.rotation.y),round(G.stats.health/G.stats.maxHealth*100),P.dead?1:0,r(s.speed),s.airborne?1:0,r(s.vertical),r(s.clearance),r(s.dodge),s.guarded?1:0,r(w.swim),r(w.depth),P.climb?1:P.swing?2:P.glide?3:0,r(P.climb?.phase),r(s.work),s.workType||'',G.save.school,P.sit?1:0,r(s.moveX),r(s.moveZ),r(w.run),r(s.hit),P.mount?r(G.pets.saddleY(P.mount)):0,P.bow?.aim?max(.01,r(G.combat.draw)):0]});petT-=1;if(petT<=0){petT=2;const l=G.pets.pack();if(l.length||petN){petN=l.length;N.send('pets',{l})}}}
      if(N.auth&&peers.size){monT-=dt;if(monT<=0){monT=.1;N.send('mon',{l:G.beastsys.pack()})}}if(N.auth){clockT-=dt;if(clockT<=0){clockT=3;N.send('clock',{clock:G.world.clock,day:G.world.day,rainAim:G.world.rainAim||0})}}}
    for(const q of peers.values()){if(!q.hero||!q.d)continue;const d=q.d,old=q.pos.clone(),k=1-Math.exp(-dt*13);q.pos.lerp(q.to,k);q.vel.subVectors(q.pos,old).divideScalar(max(dt,1e-3));q.yaw+=atan2(sin(d[3]-q.yaw),cos(d[3]-q.yaw))*min(1,dt*14);const R=q.hero.root;R.position.copy(q.pos);const seat=min(8,max(0,+d[24]||0));R.position.y+=seat;R.rotation.y=q.act?atan2(q.act.dir.x,q.act.dir.z):q.yaw;R.visible=q.pos.distanceTo(G.camera.position)<220;if(!R.visible)continue
      if(q.act){q.act.age+=dt;const c=q.act.m.contact;if((q.act.beat||0)<q.act.beats.length&&q.act.age>q.act.beats[q.act.beat||0]){const A=q.act;A.beat++;if(A.school==='bow'||A.m.shot){if(A.shot)G.combat.ghostShot(q,A.m,A.kind,A.shot,A.i)}else if(A.beat===1||A.m.ultimate)G.spellFx.impacts.burst(A.school==='magic'?'storm':'dust',q.pos.clone().addScaledVector(A.dir,1.6).setY(q.pos.y+1),A.m.ultimate?4:1.4,!!A.m.ultimate)}if(q.act.age>q.act.m.duration)q.act=null}
      q.cast=max(0,q.cast-dt*2.6);const canopy=d[14]===1?{kind:'tree',phase:d[15],fx:-sin(q.yaw),fz:-cos(q.yaw)}:d[14]===2?{kind:'vine',theta:0,age:1,hx:q.pos.x,hy:q.pos.y+2,hz:q.pos.z}:null
      q.hero.update(dt,G.t,{...(seat?{ride:true}:{}),wild:{run:d[22],canopy,sit:!!d[19]||q.dead,swim:d[12],idle:0,reach:0,look:0,depth:d[13],dive:0,rain:0,cameraDip:0},technique:q.act,style:q.act?.school||d[18],bow:q.look?.hand==='bow'?peerBow(q,d,dt):null,guarded:!!d[11],speed:q.act||seat?0:d[6],airborne:!!d[7]&&!seat,vertical:d[8],clearance:d[9],turnRate:0,cast:q.cast,dodge:d[10],work:d[16],workType:d[17]||undefined,moveX:d[20],moveZ:d[21]||1,dodgeYaw:0,hit:d[23],parry:0,spell:q.spell||0,locked:false,combo:0,greeting:0})}}
  return N
}
