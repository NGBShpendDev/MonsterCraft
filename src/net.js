// Playing together. The host's client thinks for the monsters, the server
// keeps the world, and each player decides what hits their own ape.
import * as T from 'three'
import {crewPacket,receiveCrew,showCrew,crewContacts} from './crew-motion.js'
import {worldLink,wireStep} from './world-link.js'
import {wildDecoder} from './wild-stream.js'
import {peerMotion} from './peer-motion.js'
import {remotePoint} from './ranged.js'
import {linkMove,followBeats} from './combat-links.js'
import {weaponTrail} from '../ape/weapon-trail.js'
import {traversalGear} from './canopy.js'
import {createHero} from '../ape/hero.js'
import {load} from '../ape/scene.js'
import {baseMove,schools,poseOf,tint} from '../ape/styles.js'
import {weapons,vests,ammo} from './items.js'
import {lookOf} from './survive.js'
import {spells} from '../ape/magic.js'
import {sound} from '../ape/foley.js'
import {resumeWorld} from './world-state.js'
const {min,max,hypot,round,sin,cos,atan2}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{lerp}=T.MathUtils
export function createNet(G){
  const link=worldLink(),stream=wildDecoder()
  let wall=0,lost
  const peers=new Map();let ws=null,petT=0,petN=0,sendT=0,monT=0,clockT=0
  const url=new URL(/^\/mirewild(?:\/|$)/.test(location.pathname)?'/api/mirewild/':'/world',location.href)
  url.protocol=location.protocol==='https:'?'wss:':'ws:'
  // One opaque ID per page. Reconnecting replaces this tab's stale seat only.
  const resume=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  let retryTimer,attempt=0
  const N=G.net={link,pid:1,host:1,owner:1,get roomOwner(){return N.owner===N.pid},auth:true,peers,code:null,online:false,connecting:false,reconnecting:false,others:()=>peers.size>0,
    look(){N.send('look',{look:mine()})},
    send(t,m={}){
      if(!N.online||ws?.readyState!==WebSocket.OPEN)return
      // Preserve bandwidth for player positions and immediate combat events.
      if(ws.bufferedAmount>(t==='me'?65536:32768)&&['me','mon','pets','travelers'].includes(t))return
      ws.send(JSON.stringify(t==='op'?{t,o:m}:{...m,t}))
    },
    leave(){
      clearTimeout(retryTimer)
      N.online=N.live=N.reconnecting=false
      ws?.close()
    }}
  const peerBow=(q,d,dt)=>{const a=q.act?.school==='bow'?q.act:null,b=q.bow??={aim:false,draw:0,nocked:false,arrow:'arrow',pitch:0};b.aim=!!a||!!d[25];b.draw=a?(a.i&&a.age<a.m.contact?a.age/a.m.contact:0):+d[25]||0;b.nocked=b.draw>.02;b.arrow=a?.kind||'arrow';b.pitch=1.2*axis(d[35]);return b}
  const mine=()=>({...lookOf(G.save),gear:{...G.save.gear},level:G.save.level,hush:G.growth?.rank('scent')||0})
  G.players=()=>[{id:N.pid,pos:G.p,dead:G.player.dead,vel:G.velocity,hush:.22*G.growth.rank('scent'),me:true},...[...peers.values()].filter(q=>q.d).map(q=>({id:q.id,pos:q.pos,dead:q.dead,vel:q.vel,hush:.22*min(2,max(0,+q.look?.hush||0))}))]
  const asleep=new Set();N.sleepy=id=>{asleep.add(id);const n=peers.size+1;G.hud.toast(`${asleep.size} of ${n} players are in bed`);if(asleep.size>=n){asleep.clear();G.sleep()}}
  async function add({pid,name,look},quiet=false){
    if(peers.has(pid))return;const q={id:pid,name,look,pvp:true,h:1.85,r:.5,solid:.35,pos:V(0,-99,0),to:V(),vel:V(),yaw:0,d:null,dead:false,act:null,cast:0,s:{}};peers.set(pid,q)
    if(!quiet)G.hud.toast(name+' joined')
    G.hud.party()
    const h=await createHero(load);if(peers.get(pid)!==q)return;q.hero=h;h.root.visible=false;G.scene.add(h.root);dress(q)}
  function dress(q){const l=q.look||{},g={};for(const k of ['helmet','chest','gloves','boots','ring','amulet'])if(/^(reed|pyre|rime|bloom|eclipse)-[a-z]+$/.test(l.gear?.[k]||''))g[k]=l.gear[k];const w=weapons[l.weapon]&&weapons[l.weapon].school!=='bow'?l.weapon:'fists',b=weapons[l.bow]?.school==='bow'?l.bow:'';try{q.hero?.equip({meebit:l.meebit,hand:l.hand==='bow'&&b?'bow':l.hand==='magic'?'magic':'melee',weapon:w,school:weapons[w].school,bow:b,gear:g,armour:!!l.armour,vest:vests[l.vest]?l.vest:'classic'})}catch(e){console.warn('look',e.message)}}
  function drop(pid,quiet=false){const q=peers.get(pid);if(!q)return;q.trace?.dispose();q.gear?.dispose();q.hero?.select(0);q.hero&&G.scene.remove(q.hero.root);G.pets.leave(q);G.party?.leave(q);peers.delete(pid);asleep.delete(pid);if(!quiet)G.hud.toast(q.name+' left');G.hud.party()}
  function setHost(pid,owner=pid){
    N.owner=owner
    if(pid!==N.host)stream.reset()
    const was=N.auth
    N.host=pid;N.auth=pid===N.pid
    if(N.auth&&!was){
      monT=clockT=0
      G.hud.toast('You are hosting this world now')
    }
  }
  const on={
    peer(m){add(m)},left(m){setHost(m.host,m.owner);drop(m.pid)},
    look(m,q){q.look=m.look;dress(q);G.hud.party()},
    me(m,q){const d=m.d
      if(!Array.isArray(d)||d.length<26||!d.slice(0,4).every(Number.isFinite))return
      q.to.set(d[0],d[1],d[2]);q.d=Array.isArray(m.motion)&&m.motion.length===10&&m.motion.every(Number.isFinite)?d.slice(0,26).concat(m.motion):d.slice(0,26)
      q.aid=Number.isSafeInteger(m.aid)&&m.aid>0?m.aid:0
      q.d.crew=receiveCrew(m.crew)
      q.d.plunging=m.plunge===true&&!!d[7]&&!d[24]&&!d[14]
      q.track??=peerMotion()
      if(q.track.receive(q.d,m.frame,G.t,q.inside)){
        q.pos.copy(q.to);q.vel.setScalar(0);q.yaw=d[3];q.act=null;q.trace?.(Infinity,null)
      }
      q.hp=d[4];q.dead=!!d[5];if(!q.dead)q.callUntil=0;q.seen=G.t},
    mon(m){
      if(m.from!==N.host)return
      const rows=stream.decode(m)
      if(rows)G.beastsys.unpack(rows,Number.isSafeInteger(m.frame)?m.frame:undefined)
      G.combat.elements.unpack(m.effects)
    },atk(m){const b=G.beastsys.byId.get(m.m);if(b){b.pos.x=lerp(b.pos.x,m.x,.7);b.pos.z=lerp(b.pos.z,m.z,.7);G.beastsys.begin(b,m.i,m.tx,m.tz,m.y)}},
    ev(m){const b=G.beastsys.byId.get(m.m);if(!b)return;if(m.k==='tamed')return G.pets.tamed(b,m.by);if(m.k==='death')G.beastsys.die(b,m.by);else{if(m.k==='rage'){b.enraged=true}if(m.k==='break'){b.broken.push(m.p);b.partHp[m.p]=0;b.down=G.t+3.2}if(m.k==='topple')b.down=G.t+2.4;G.event(m.k,b,m.p)}},
    travelers(m,q){G.party?.receive(q,m.l)},
    pets(m,q){G.pets.unpack(q,m.l)},
    hit(m){if(!N.auth)return;if(m.tame)return G.pets.host({...m,by:m.from});G.combat.applyHit({...m,by:m.from})},clock(m){Object.assign(G.world,{clock:m.clock,day:m.day,rainAim:m.rainAim})},
    op(m){G.world.receive(m.o)},pvp(m,q){G.hurt(m.n,'pvp',{from:q.pos,kb:4+6*(m.kb||0),elem:{fire:'fire',ice:'ice'}[m.e],by:q.name})},
    act(m,q){if(m.s==='ballista')return G.build.house.ghostBolt(m.station,m.velocity)
      if(m.s==='cadence'){
        if(!q.hero||G.t<(q.nextCue||0))return
        q.nextCue=G.t+.2
        if(m.i===0)G.battleFx.evade(q.hero)
        else if(m.i===1&&q.act?.m.ultimate&&!q.act.accent){
          q.act.accent=true;G.battleFx.link(q.hero,q.act)
        }
        return
      }
      if(m.s==='clash')return G.contactFx?.remote(q,m.fx)
      if(m.s==='pet')return G.pets.ghostAct(q,m);q.actT=G.t;if(!schools.includes(m.s)||!Number.isInteger(m.i)||m.i<0||m.i>5)return;if(m.s==='magic'&&m.i<5){
        q.cast=1;q.spell=m.i
        const e=G.foes(true).find(e=>e.id===m.e)
        const to=remotePoint(m.target,q.pos)||(e?V(e.pos.x,e.pos.y+(e.h||2)*.5,e.pos.z):V(q.pos.x+sin(q.yaw)*20,q.pos.y+1.4,q.pos.z+cos(q.yaw)*20))
        G.combat.ghostCast(m.i,q,e,to,m.linked===true,m.emp===true&&m.i===4)
        sound('cast',m.i);return}
      const base=baseMove(m.s,m.i,m.v),c=[0,1,2].includes(m.c)?m.c:0
      const mv=linkMove({...base,...(base.combo?.[c]||{}),color:tint(m.s)},m.s,m.i,m.route===m.s)
      if(mv.form==='fan'&&m.n===5)mv.n=5
      const shot=remotePoint(m.target,q.pos)?.toArray()
      const speed=Number.isFinite(m.speed)&&m.speed>=40&&m.speed<=94?m.speed:60
      const precise=m.s==='bow'&&m.i===0&&m.precise===true
      const lanes=mv.form==='fan'&&Array.isArray(m.lanes)&&m.lanes.length===3?m.lanes.map(v=>remotePoint(v,q.pos)):null
      const target=G.beastsys.byId.get(m.e)
      if(q.hero&&m.s==='spear')G.arrows.ready(q.hero)
      const y=Number.isFinite(m.y)?m.y:0,dir=V(sin(y),0,cos(y));q.act={speed,precise,lanes,riposte:m.riposte===true&&m.chase===true&&m.i===0&&['blade','spear','brawn'].includes(m.s),timed:m.pace===true,chase:m.chase===true&&m.i===0,id:poseOf(m.s,mv),school:m.s,spark:m.s==='magic'?undefined:G.combat.weaponTint(q.look?.weapon),plain:m.s!=='magic',shot,kind:ammo.includes(m.k)?m.k:'arrow',i:m.i,m:mv,ticket:{},branch:null,age:0,beat:0,dir,center:q.pos.clone(),e:target||{pos:q.pos.clone().addScaledVector(dir,3),h:2},travel:0,offset:0,chain:c,beats:mv.beats||[mv.contact]}},
    chat(m,q){G.hud.chat(m.from===N.pid?G.save.name:q?.name||'?',m.text)},ping(m,q){G.hud.ping(m.x,m.z,q?.name)},down(m,q){q.dead=true;G.hud.toast(q.name+' is down. Hold '+(G.input.touch?'Use':'E')+' beside them to help.')},
    flare(m,q){if(!G.world.pvp&&q.dead){q.callUntil=G.t+10;G.hud.ping(q.pos.x,q.pos.z,q.name);G.hud.toast(q.name+' needs help!')}},
    up(m,q){q.dead=false;q.callUntil=0},help(m,q){if(G.player.dead){G.revive(true);G.hud.toast(q.name+' helped you up')}},sleep(m){N.sleepy(m.from)}}
  function dispatch(m){
    if(m.t==='siegeTable')return G.siege.receive(m)
    if(m.t==='authority'&&m.from==null){setHost(m.host,m.owner);G.hud.party();return}
    if(m.t==='garden')return G.garden.receive(m)
    if(m.t==='forage')return G.party?.forage(m)
    const q=peers.get(m.from)
    if(q||['peer','left','mon','atk','ev','clock','op','hit','chat','sleep'].includes(m.t)){
      if(Object.hasOwn(on,m.t))on[m.t](m,q)
    }
  }

  // First join and reconnect both require a complete welcome. Ignore late
  // events from failed attempts, including a close racing a successful retry.
  N.join=({code,create=false,world})=>new Promise((resolve,reject)=>{
    if(ws)return reject(Error('Already connecting to a world'))
    const socket=ws=new WebSocket(url)
    N.connecting=true
    let accepted=false
    function refuse(message){
      if(ws!==socket)return
      clearTimeout(deadline)
      N.connecting=false
      ws=null
      socket.close()
      reject(Error(message))
    }
    const deadline=setTimeout(()=>refuse('The server did not answer. Please try again.'),15000)
    socket.onopen=()=>{
      if(ws===socket)socket.send(JSON.stringify({t:'join',smooth:1,code,create,world,name:G.save.name,look:mine(),resume}))
    }
    socket.onmessage=e=>{
      if(ws!==socket)return
      let m
      try{m=JSON.parse(e.data)}catch{return}
      if(!accepted){
        if(m.t==='no')return refuse(m.why||'Could not join this world')
        if(m.t!=='welcome')return
        clearTimeout(deadline)
        accepted=true
        N.connecting=false
        N.pid=m.pid;N.host=m.host;N.owner=m.owner??m.host;N.auth=m.pid===m.host;N.code=m.code
        stream.reset();link.reset(m.smooth===1)
        N.online=true;N.waiting=m.peers;N.queue=[]
        return resolve(m.world)
      }
      if(m.t==='echo')return link.echo(m.seq)
      if(!N.live)N.queue.push(m)
      else dispatch(m)
    }
    socket.onclose=lost=()=>{
      if(ws!==socket)return
      if(!accepted)return refuse('Could not reach the server. Please try again.')
      ws=null
      if(!N.live)return
      N.online=N.live=N.auth=false
      G.siege.reset()
      N.reconnecting=true
      G.input.clear()
      G.input.free()
      G.saveNow?.()
      scheduleRetry()
    }
  })
  // Keep the same room and seat through a phone lock or app switch.
  function visible(){
    if(!N.online)return
    sendT=monT=0;wall=0
    link.reset()
    N.send('presence',{awake:!document.hidden})
  }
  if(typeof document!=='undefined'){
    document.addEventListener('visibilitychange',visible)
    addEventListener('pageshow',visible)
    addEventListener('online',()=>{if(N.reconnecting&&!document.hidden)N.retry();else if(N.online)visible()})
  }
  N.start=()=>{
    N.live=true
    G.garden.resume()
    G.party?.reset()
    sendT=monT=clockT=petT=petN=0
    for(const q of N.waiting||[])add(q,true)
    for(const m of N.queue||[])dispatch(m)
    N.waiting=N.queue=null
    visible()
  }
  const delays=[1000,2000,4000,8000]
  function scheduleRetry(message){
    if(attempt===delays.length){
      G.ui.connection?.('failed',message||'The world is still unreachable.')
      return
    }
    const delay=delays[attempt++]
    G.ui.connection?.('reconnecting','Rejoining '+N.code+' · Attempt '+attempt+' of '+delays.length)
    retryTimer=setTimeout(reconnect,delay)
  }
  async function reconnect(){
    if(!N.reconnecting||N.connecting)return
    let snapshot
    try{snapshot=await N.join({code:N.code})}
    catch(e){if(N.reconnecting)scheduleRetry(e.message);return}
    if(!N.reconnecting){N.leave();return}
    // A server rotation can change both the host and every peer ID.
    for(const id of [...peers.keys()])drop(id,true)
    asleep.clear()
    resumeWorld(G,snapshot)
    N.start()
    attempt=0
    N.reconnecting=false
    G.input.clear()
    G.ui.connection?.('online','Connected to '+N.code)
    G.hud.party()
  }
  N.retry=()=>{
    if(!N.reconnecting||N.connecting)return
    clearTimeout(retryTimer)
    attempt=0
    G.ui.connection?.('reconnecting','Rejoining '+N.code)
    reconnect()
  }
  N.tick=dt=>{
    if(N.online){
      const now=performance.now(),elapsed=wireStep(dt,wall?(now-wall)*.001:dt)
      wall=now
      if(!document.hidden&&!link.tick(now,N.send)){
        // A dead Wi-Fi connection can remain OPEN after an app switch.
        // Detach it immediately. A late close cannot touch a replacement.
        const socket=ws
        lost();socket?.close();return
      }
      sendT-=elapsed
      if(sendT<=.00001){sendT=Math.max(0,sendT+1/15);const P=G.player,s=P.pose||{},p=G.p,w=s.wild||{},r=v=>round((v||0)*100)/100
        N.send('me',{frame:round(G.t*1000),plunge:P.plunging||undefined,crew:crewPacket(s),aid:P.work?.rescue,d:[r(p.x),r(p.y),r(p.z),r(P.mount?.yaw??G.hero.root.rotation.y),round(G.stats.health/G.stats.maxHealth*100),P.dead?1:0,r(s.speed),(P.mount?P.falling:s.airborne)?1:0,r(P.mount?P.dy:s.vertical),r(P.mount?.clearance??s.clearance),r(s.dodge),s.guarded?1:0,r(w.swim),r(w.depth),P.climb?1:P.swing?2:P.glide?3:0,r(P.climb?.phase),r(s.work),s.workType||'',G.save.school,P.sit?1:0,r(s.moveX),r(s.moveZ),r(w.run),r(s.hit),P.mount?r(G.pets.saddleY(P.mount)):0,P.bow?.aim?max(.01,r(G.combat.draw)):0],motion:motionPacket(P,s)});petT-=1;if(petT<=0){petT=2;const l=G.pets.pack();if(l.length||petN){petN=l.length;N.send('pets',{l})}}}
      if(N.auth&&peers.size){
        monT-=elapsed
        if(monT<=.00001&&ws?.bufferedAmount<=32768){
          monT=max(0,monT+.1)
          N.send('mon',{frame:round(G.t*1000),l:G.beastsys.pack(),effects:G.combat.elements.pack()})
        }
      }
      if(N.auth){clockT-=dt;if(clockT<=0){clockT=3;N.send('clock',{clock:G.world.clock,day:G.world.day,rainAim:G.world.rainAim||0})}}}
    for(const q of peers.values()){if(!q.d)continue;if(!q.hero){q.track.play(q,G.t,dt);continue}const d=q.track.play(q,G.t,dt);const R=q.hero.root;R.position.copy(q.pos);R.position.x+=d.coastX;R.position.z+=d.coastZ;const seat=min(8,max(0,+d[24]||0));R.position.y+=seat;R.rotation.set(0,q.act?atan2(q.act.dir.x,q.act.dir.z):q.yaw,0,'YXZ');R.visible=q.pos.distanceTo(G.camera.position)<220;if(!R.visible){q.gear?.reset();q.trace?.(Infinity,null);q.act=null;continue}
      if(q.act){
        const A=q.act;A.age+=dt;followBeats(A,q.pos,dt)
        while(A.beat<A.beats.length&&A.age>=A.beats[A.beat]){
          G.battleFx.contact(A,q.hero)
          if(!A.beat&&A.timed)G.battleFx.link(q.hero,A)
          A.beat++;if(A.school==='bow'||A.m.shot){if(A.shot)G.combat.ghostShot(q,A.m,A.kind,A.shot,A.i,A)}else if(A.school==='magic'&&(A.beat===1||A.m.ultimate))G.spellFx.impacts.burst('storm',q.pos.clone().addScaledVector(A.dir,1.6).setY(q.pos.y+1),A.m.ultimate?4:1.4,!!A.m.ultimate)}if(q.act.age>q.act.m.duration)q.act=null}
      crewContacts(G,q,d,seat)
      q.cast=max(0,q.cast-dt*2.6);const canopy=peerGear(G,q,d,dt,R,seat)
      q.hero.update(dt,G.t,{...(seat?{ride:true,dragonFlight:G.pets.seatPeer?.(q,R)}:{}),downed:q.dead,plunging:d.plunging,...showCrew(q,d,dt),hitX:axis(d[33]),hitZ:axis(d[34]),
        wild:{run:d[22],canopy,sit:!!d[19],swim:d[12],vertical:4*axis(d[32]),idle:0,reach:0,look:0,depth:d[13],dive:0,rain:0,cameraDip:0},technique:q.act,style:q.act?.school||d[18],bow:q.look?.hand==='bow'?peerBow(q,d,dt):null,guarded:!!d[11],speed:q.act||seat?0:d[6],airborne:!!d[7]&&!seat,vertical:seat?0:d[8],clearance:seat?0:d[9],turnRate:q.turn||0,cast:q.cast,dodge:d[10],work:d[16],workType:d[17]||undefined,petting:d[17]==='petting',moveX:d[20],moveZ:d[21]??1,dodgeYaw:axis(d[26])*Math.PI,hit:d[23],parry:0,spell:q.spell||0,locked:false,combo:0})
      if(!q.trace&&q.act?.plain&&q.act.school!=='bow')q.trace=weaponTrail(G.overlay,q.hero,true,()=>G.save.settings?.calm)
      q.trace?.(dt,q.act)
      G.battleFx.pose(q.hero,q.act,d[10],!!d[27],dt)
      q.gear?.sail.tie(q.hero.rig)
    }
  }
  return N
}

// Keep the original 26-field movement row unchanged for existing servers.
// The optional motion array is validated before appending it locally.
const axis=n=>Number.isFinite(n)?min(1,max(-1,n)):0
function motionPacket(P,s){
  const vine=P.swing,r=n=>round((n||0)*100)/100
  const angle=s.dodgeYaw||0
  return [r(atan2(sin(angle),cos(angle))/Math.PI),+!!s.footwork?.quick,
    r(vine?.x),r(vine?.y),r(vine?.z),r(vine?.theta),
    r(P.swim.vertical/4),r(s.hitX),r(s.hitZ),r(P.bow?.pitch/1.2)]
}
function peerGear(G,q,d,dt,root,seat){
  const kind=q.dead||seat?0:d[14],p=q.pos
  const tree=kind===1?{kind:'tree',phase:Number.isFinite(d[15])?d[15]:0}:null
  const yaw=root.rotation.y,turn=yaw-(q.gearYaw??yaw)
  q.gearYaw=yaw
  if(!q.gear&&kind!==2&&kind!==3)return tree
  q.gear??=traversalGear(G.scene)
  let vine=null
  if(kind===2){
    const valid=[d[28],d[29],d[30]].every(Number.isFinite)&&hypot(d[28]-p.x,d[29]-p.y,d[30]-p.z)<36
    vine=valid?{kind:'vine',x:d[28],y:d[29],z:d[30],theta:axis(d[31])}
      :{kind:'vine',x:p.x,y:p.y+5,z:p.z,theta:0}
  }
  return q.gear.update(dt,G.t,p,yaw,atan2(sin(turn),cos(turn)),tree,vine,kind===3,G.save.settings?.calm)
}
