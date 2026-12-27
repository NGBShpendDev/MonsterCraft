// The ape's fighting: OpenApe's five schools and their effects, with
// stamina, part breaks, statuses and monster-sized targets.
import * as T from 'three'
import {createSpellFx} from '../ape/spellfx.js'
import {createStyleFx} from '../ape/stylefx.js'
import {createSchools,schools,styles,tint} from '../ape/styles.js'
import {spells,manaCost,cooldown,damageFor,reaction,markDuration} from '../ape/magic.js'
import {levelForXP,styleXP,earned} from '../ape/experience.js'
import {sound,techniqueSound,impactSound} from '../ape/foley.js'
import {load} from '../ape/scene.js'
import {height} from './world.js'
import {weapons,sets} from './items.js'
const {min,max,hypot,abs,round,random,floor,PI,sin,cos,atan2}=Math,{smoothstep,clamp}=T.MathUtils
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const hold={cut:.105,thrust:.105,spin:.19,smash:.17,cross:.125,wave:.103,fork:.14,hail:.115,flame:.165,fault:.17,bash:.1,guard:.12,toll:.16,return:.115,rise:.1,glide:.1,dive:.21,gale:.16,wing:.13}
function linkTime(a,assume){const {m}=a;if(m.ultimate||!a.landed&&!assume)return m.duration;const end=a.beats.at(-1)+(hold[m.form]??.16);return ['wing','gale','spin'].includes(m.form)||m.form==='cut'&&a.chain===2?max(end,m.duration*.88):min(m.duration,end)}
function progress(form,age,contact){const t=clamp(age/contact,0,1);return form==='thrust'?smoothstep(t,.09,.97):form==='glide'?smoothstep(t**.82,0,1):form==='comet'?.36*smoothstep(t,0,.64)+.64*smoothstep(t,.56,1):smoothstep(t,0,1)}
function steer(a){const {m,age}=a,end=a.beats.at(-1),ramp=(d,f)=>smoothstep(age,end+d,end+(m.duration-end)*f);return m.ultimate?ramp(.19,1):!a.landed?ramp(.035,1):ramp(.02,.8)}
export async function createCombat(G){
  const {hero,p,aim,save,camera,overlay}=G,P=G.player,S=G.stats
  const [breath,forms,finishers,shapes,combo,flow,insignia,pairs]=await Promise.all(['dragon/starters/breath','combat-forms','finishers','strike-shapes','combo-forms','strike-flow','branch-insignia','paired-arts'].map(load));insignia.add(pairs)
  const calm=()=>!!save.settings.calm
  // ---- lightning: a jagged ribbon that faces the camera
  const boltM=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexShader:'attribute vec4 color;varying vec4 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec4 c;void main(){gl_FragColor=vec4(c.rgb*c.a,c.a);}'})
  const N=22,W=18,boltG=new T.BufferGeometry(),bp=new Float32Array(W*N*6*3),bc=new Float32Array(W*N*6*4);boltG.setAttribute('position',new T.BufferAttribute(bp,3).setUsage(T.DynamicDrawUsage));boltG.setAttribute('color',new T.BufferAttribute(bc,4).setUsage(T.DynamicDrawUsage));const boltMesh=new T.Mesh(boltG,boltM);boltMesh.frustumCulled=false;overlay.add(boltMesh);const bolts=[]
  function lightning(from,to,color=0x9fd8ff,main=true){const n=N,pts=[],l=from.distanceTo(to),d=to.clone().sub(from).normalize(),s=V(d.y,-d.x,d.z*.3).normalize(),u=V().crossVectors(d,s).normalize();let a=0,b=0;for(let i=0;i<=n;i++){const t=i/n,k=min(1,4*t*(1-t));a+=(random()-.5)*l*.075;b+=(random()-.5)*l*.075;pts.push(from.clone().lerp(to,t).addScaledVector(s,a*k*.8).addScaledVector(u,b*k*.8))}
    bolts.push({pts,c:new T.Color(color),t:0,d:main?.3:.2,w:main?.11:.05});if(bolts.length>W)bolts.shift();if(main&&!calm()){for(let i=0;i<2;i++){const q=pts[4+floor(random()*12)];lightning(q,q.clone().add(V((random()-.5)*l*.4,-random()*l*.3,(random()-.5)*l*.4)),color,false)}}}
  G.lightning=(a,b,c)=>{lightning(a,b,c);G.fx.flash(b,c||0x9fd8ff,3)}
  function drawBolts(dt){bc.fill(0);const e=camera.position,s=V(),d=V();bolts.forEach((b,k)=>{b.t+=dt;const f=max(0,1-b.t/b.d)*(.6+.4*random());for(let i=0;i<N;i++){const A=b.pts[i],B=b.pts[i+1];d.subVectors(B,A);s.subVectors(e,A).cross(d).normalize().multiplyScalar(b.w*(1+(1-f)));const o=(k*N+i)*18,v=[A.x+s.x,A.y+s.y,A.z+s.z,A.x-s.x,A.y-s.y,A.z-s.z,B.x+s.x,B.y+s.y,B.z+s.z,B.x+s.x,B.y+s.y,B.z+s.z,A.x-s.x,A.y-s.y,A.z-s.z,B.x-s.x,B.y-s.y,B.z-s.z];bp.set(v,o);for(let q=0;q<6;q++)bc.set([b.c.r*6+1.5,b.c.g*6+1.5,b.c.b*6+1.5,f],(k*N+i)*24+q*4)}});for(let i=bolts.length-1;i>=0;i--)if(bolts[i].t>bolts[i].d)bolts.splice(i,1);boltMesh.visible=bolts.length>0;boltG.attributes.position.needsUpdate=boltG.attributes.color.needsUpdate=true}
  const spellFx=G.spellFx=createSpellFx(overlay,camera,hero,G.fx,breath,calm)
  const visual=createStyleFx(overlay,hero,p,G.fx,{lightning},forms,finishers,shapes,calm,spellFx.impacts,combo,flow,insignia)
  // ---- progress
  save.schools??={};save.skills??={magic:{xp:0,learned:[]}};save.style=save.school=save.school||'staff'
  const mag=save.skills.magic,skills={has:(id,i)=>mag.learned.includes(i),level:()=>levelForXP(mag.xp,styleXP),points:()=>max(0,earned(skills.level())-mag.learned.length),award(id,xp){const a=skills.level();mag.xp+=xp;return skills.level()>a},speed:()=>(mag.learned.includes(3)?1.3:1),power:()=>1+.05*(skills.level()-1)+min(6,mag.learned.length)*.04+[6,7,9].filter(i=>mag.learned.includes(i)).length*.1}
  const book=createSchools(save,skills,()=>G.persist?.())
  const trainMagic=n=>{if(mag.learned.includes(n)||skills.points()<=0||!book.open('magic',n))return false;mag.learned.push(n);if(n>=18)mag.ultimate=n;G.persist();return true}
  const charge=Object.fromEntries(schools.map(s=>[s,0])),ready=Object.fromEntries(schools.map(s=>[s,[0,0,0,0,0,0]])),missiles=[]
  let action=null,pending=null,chain=0,until=0,guardUntil=0,answer=0,storm=0,stormEnd=0,castAt=null,light=0,stop=0
  const has=i=>book.has(save.school,i),bonus=()=>G.bonus||{}
  const foes=()=>G.foes(),alive=e=>e&&!e.dead&&!e.gone
  const hero_=e=>e.pvp
  const C=G.combat={get action(){return action},get locked(){return C.lock},get target(){return C.lock||C.soft},get ranged(){return save.school==='magic'||save.school==='elements'},get combo(){return chain},get storm(){return storm},lock:null,soft:null,charge,ready,book,skills,styles,schools,spells,visual,trainMagic,
    guarding:()=>P.guarding||guardUntil>G.t,primed:()=>answer>G.t,
    cancel(){action=null;pending=null;castAt=null;P.cast=0},
    train:(id,n)=>id==='magic'?trainMagic(n):book.train(id,n)}
  C.toggleLock=()=>{if(C.lock)C.lock=null;else{C.lock=pick();if(!C.lock)G.hud.toast('No target ahead')}}
  function pick(){let b=null,s=1e9;const f=aim;for(const e of foes()){if(!alive(e)||e.state==='calm'||e.state==='bait')continue;const dx=e.pos.x-p.x,dz=e.pos.z-p.z,d=hypot(dx,dz)-(e.r||.5);if(d>30)continue;const c=(dx*f.x+dz*f.z)/max(.1,hypot(dx,dz));if(d>5&&c<.55)continue;const q=d*(1.7-c)-(e===C.soft?1.5:0);if(q<s){s=q;b=e}}return b}
  // ---- damage
  const elementOf={wave:'water',fork:'lightning',hail:'ice',flame:'fire',gale:'wind',comet:'fire',orrery:'gloom'}
  C.damage=(e,power,o={})=>{
    if(!alive(e))return 0;const B=bonus(),w=weapons[save.weapon]||weapons.mire;let n=power,crit=false
    const g=G.growth,A=G.aura||{};if(o.pet){crit=random()<(o.crit||0);if(crit)n*=1.5;if(e.s?.weak&&o.element===e.s.weak){n*=1.3;o.weak=1}if(e.down>G.t)n*=1.25;n*=e.s?.armour&&!e.broken?.includes('shell')?(1+e.s.armour)/2:1}
    else if(!o.dot){if(o.heavy&&!e.pvp)C.lastHit={e,t:G.t};n+=((w.power||0)+(B.flat||0))*(o.beats?1/o.beats:1);n*=1+(B.power||0)+(G.buff('power')?.2:0)+.02*(save.level-1)+.01*(g.mastery('hunter').level-1)+(A.dmg||0)+(G.bloodUp>G.t?.12*g.rank('blood'):0);if(e.down>G.t)n*=1+.15*g.rank('opening');if(!e.pvp&&g.tier(e.kind)>1)n*=1.08;crit=random()<.08+(B.crit||0)||e.down>G.t||P.shadow>G.t;if(P.shadow>G.t)P.shadow=0;if(A.share&&!e.pvp&&!o.burn)o.burn=3;if(crit)n*=1.5
      if(e.s?.weak&&(o.element===e.s.weak||o.school===e.s.weak)){n*=1.3;o.weak=1}n*=e.s?.armour&&o.school!=='staff'&&!e.broken?.includes('shell')?e.s.armour:1;if(o.element==='lightning'&&e.soaked>G.t)n*=1.4;if(B.burn&&e.burnUntil>G.t)n*=1.25;n*=.94+random()*.12}
    n=max(1,round(n));const at=V(e.pos.x,e.pos.y+(e.h||1.8)*(.62+random()*.2),e.pos.z)
    G.hud.number(at,n,o.pet?(crit?'pet crit':'pet'):o.dot?'dot':crit?'crit':o.weak?'weak':'',o.name)
    if(e.pvp){G.net.send('pvp',{to:e.id,n:round(n*.42),e:o.element||'',kb:o.weight||.4});return n}
    e.flash=1;if(!e.boss)e.hurtT=.3
    const status={};if(o.burn)status.burn=o.burn;if(o.soak)status.soak=o.soak;if(o.freeze)status.freeze=o.freeze;if(o.stun)status.stun=o.stun;if(o.mark)status.mark=o.mark;if(o.slow)status.slow=o.slow
    const part=o.dot?null:partFor(e,o);const kb=o.dot||o.pet||e.boss?0:(o.weight||.35)*6
    const hit={m:e.id,n,by:G.net.pid,s:status,part,kx:kb?(e.pos.x-p.x)/max(.5,gap(e.pos,p))*kb:0,kz:kb?(e.pos.z-p.z)/max(.5,gap(e.pos,p))*kb:0,w:o.weight||.3,pb:o.pet?1:1+.2*g.rank('breaker'),pet:o.pet?1:0}
    if(G.net.auth)C.applyHit(hit);else{G.net.send('hit',hit);stat(e,status)}
    if(!o.dot&&!o.pet){if(B.leech&&S.health>0)G.heal(B.leech,true);if(o.heavy)impactSound(o.weight||.5,crit)}
    return n}
  function partFor(e,o){if(!e.partHp)return null;const keys=Object.keys(e.partHp).filter(k=>e.partHp[k]>0);if(!keys.length)return null
    const a=atan2(p.x-e.pos.x,p.z-e.pos.z),f=abs(atan2(sin(a-e.yaw),cos(a-e.yaw)));const front=f<1.1;return (front?keys.find(k=>/head|beak|mask|horns|core/.test(k)):keys.find(k=>/tail|legs|wings|abdomen|shell|belly|staff|arm/.test(k)))||keys[0]}
  function stat(e,s){const t=G.t;if(s.burn){e.burnUntil=t+s.burn;e.burn=e.burnUntil;e.burnD=6}if(s.soak)e.soaked=t+s.soak;if(s.mark)e.charged=t+s.mark;if(s.slow)e.slow=t+s.slow;if(s.stun&&!e.boss)e.stunned=t+s.stun;if(s.freeze){if(e.boss)e.slow=t+min(2.4,s.freeze);else{e.frozen=t+s.freeze;spellFx.ice(e,s.freeze)}}}
  // Only the client that thinks for the monsters settles their health.
  C.applyHit=h=>{const e=G.beastsys.byId.get(h.m);if(!e||e.dead)return;stat(e,h.s||{});e.hp-=h.n;e.lastBy=h.by;const who=h.pet?'p'+h.by:h.by;e.threat.set(who,(e.threat.get(who)||0)+h.n);e.push.x+=h.kx||0;e.push.z+=h.kz||0
    if(['idle','return','bait','calm'].includes(e.state)){if(e.tamer){e.tamer=0;e.wary=G.t+4}e.state=e.s.flee?'flee':'chase';e.st=0}
    if(e.act&&!e.boss&&h.w>.5){e.act=null;e.wait=.6}
    if(h.part&&e.partHp[h.part]>0){e.partHp[h.part]-=h.n*min(1.5,h.pb||1);if(e.partHp[h.part]<=0){e.broken.push(h.part);e.down=G.t+3.2;e.act=null;G.event('break',e,h.part)}}
    if(e.boss){e.stag=(e.stag||0)+h.n*h.w;if(e.stag>e.max*.12&&!(e.down>G.t-6)){e.stag=0;e.down=G.t+2.4;e.act=null;G.event('topple',e)}}
    if(e.hp<=0)G.beastsys.die(e,h.by)}
  C.block=(e,dmg=0)=>{if(!(P.guarding||guardUntil>G.t))return false;const perfect=P.guarding&&G.t-P.guardAt<.24||guardUntil>G.t;const cost=perfect?0:8+dmg*.45;S.stamina=max(0,S.stamina-cost);S.rest=.8;visual.reflect(e);techniqueSound('warden','block')
    if(perfect){answer=G.t+3;P.parry=1;gainCharge('warden',18);G.hud.number(V(p.x,p.y+2.2,p.z),'Perfect guard','good');if(e&&!e.pvp&&!e.boss&&G.net)C.damage(e,has(2)&&save.school==='warden'?35:8,{school:'warden',stun:1.2,name:''});if(save.school==='warden'&&has(15))G.heal(10)}
    if(S.stamina<=0){P.guarding=false;P.hurt=.46;G.hud.toast('Guard broken');return false}return true}
  function gainCharge(id,n){const B=bonus(),a=charge[id];charge[id]=min(100,a+n*(B.charge||1));if(a<100&&charge[id]===100&&id===save.school){sound('relic');G.hud.toast('Finisher ready · Z')}}
  function xp(id,n){const l=book.level(id);book.earn(id,n);if(book.level(id)>l){sound('promotion');G.hud.banner(styles[id].name+' '+book.level(id),'New talent point · K')}}
  C.xp=xp;C.gain=gainCharge
  const fail=t=>{if(G.t-(fail.t||-9)>.8){fail.t=G.t;G.hud.toast(t)}}
  C.equip=id=>{if(!schools.includes(id)||action)return false;save.school=save.style=id;chain=0;P.guarding=false;visual.clear();sound('take');G.hud.school();G.net.look?.();return true}
  // ---- techniques
  function press(i){
    const id=save.school;if(id==='magic'&&i<5)return cast(i)
    const m=book.moveFor(id,i),st=styles[id];if(P.climb||P.swing||P.swim.active||P.work||P.dodge>0||P.travel.active)return
    const wait=max((ready[id][i]||0)-G.t,action?linkTime(action)-action.age:0);if(wait>0){if(max((ready[id][i]||0)-G.t,action?linkTime(action,true)-action.age:0)<=.26)pending={i,end:G.t+.32};return}
    pending=null;if(m.ultimate&&charge[id]<100)return fail('Finisher charge '+floor(charge[id])+'%')
    const res=m.resource||st.resource,cost=m.cost*(res==='mana'&&G.buff('mind')?.7:1);if(S[res]<cost)return fail('Not enough '+res)
    const e=C.lock||pick(),d=e?gap(e.pos,p)-(e.r||.5)*.75:1e9;const remote=m.remote||id==='elements'||m.form==='return';let ghost=null
    if(remote&&(!alive(e)||d>m.reach)){const r=min(m.reach,11),q=V(p.x+aim.x*r,0,p.z+aim.z*r);q.y=max(0,height(q.x,q.z));ghost={pos:q,h:1.4,dead:false,gone:true,ghost:true}}
    const T_=ghost||e,face=alive(e)&&d<m.reach+5||ghost?T_:null,dir=face?V(face.pos.x-p.x,0,face.pos.z-p.z):P.moveDir?.lengthSq()?P.moveDir.clone():aim.clone();if(dir.lengthSq()<.001)dir.copy(aim);dir.normalize()
    const step=alive(e)&&['cut','bash','smash','cross'].includes(m.form)&&d<m.reach+1.2,travel=m.travel?(alive(e)?min(m.travel,max(0,d-1.3)):m.travel*.7):step?min(1.1,max(0,d-m.reach+.9)):0
    const primed=answer>G.t&&['return','heal'].includes(m.form)
    action={id,i,m,ticket:{},branch:null,age:0,beat:0,dir,center:(remote?T_.pos:p).clone(),e:T_||e||{pos:p.clone().addScaledVector(dir,3),h:1.6,dead:false},remote,travel,offset:0,primed,airborne:P.falling,chain,landed:false,beats:m.form==='comet'&&has(5)?[m.contact,m.contact+.26]:m.beats||[m.contact],stride:0,freedom:0}
    P.idle=0;if(m.ultimate){charge[id]=0;G.player.shake=.2;sound('gate')}else ready[id][i]=G.t+m.cd*(1-(bonus().haste||0));if(cost){S[res]-=cost;if(res==='stamina')S.rest=.5}
    if(m.form==='guard')guardUntil=G.t+(has(1)?2.5:1.6);if(primed)answer=0
    if(id==='sky'){const up={rise:has(1)?12:10,glide:7,gale:8,dive:P.falling?0:3.2,comet:13}[m.form];if(up)P.launch(up)}
    visual.begin(action);techniqueSound(id,m.ultimate?'rise':'swing',i);G.net.send('act',{i,s:id,y:+atan2(dir.x,dir.z).toFixed(2),e:e?.id})}
  function contact(a){
    const {id,m,beat,dir}=a,f=m.form,last=beat===a.beats.length-1,at=a.remote?a.center.copy(a.e.pos):a.center.copy(p);let radius=m.radius||m.reach
    const e=a.e;if(f==='fork')radius=e.soaked>G.t?(has(2)?10:6):1.6;if(f==='return')radius=a.primed&&has(4)?5:1.6;if(f==='wheel')radius*=.7+.1*beat
    if(f==='guard'){visual.contact(a,at,3,[],false);return}
    if(f==='heal')G.heal(((has(3)?24:16)+(has(11)?12:0))*(a.primed?2:1));if(f==='dome'){guardUntil=G.t+5;G.heal(has(5)?35:20)}
    const third=f==='cut'&&a.chain===2,harvest=f==='spin'&&a.chain>=2,facing=['cut','thrust','cross','bash','wing','glide'].includes(f)&&!third,victims=[];let reacted=false
    if(m.power)for(const o of foes()){if(!alive(o))continue;const dx=o.pos.x-p.x,dz=o.pos.z-p.z,fwd=dir.x*dx+dir.z*dz,R=(o.r||.5)*.85
      if(f==='fault'){if(fwd<-R||fwd>m.reach+R||abs(dx*dir.z-dz*dir.x)>2+R)continue}else if(gap(o.pos,at)>radius+R)continue
      if(facing&&fwd<.16*hypot(dx,dz)-R)continue;if(abs(o.pos.y-p.y)>max(3,o.h||0)+(m.ultimate?5:1)&&!a.remote)continue
      let n=m.power,name='';const q={school:id,element:elementOf[f]||(f==='volcano'?['ice','fire','lightning'][beat]:null)||(['cut','thrust','spin','smash','cross','wheel'].includes(f)?weapons[save.weapon]?.element:null),beats:a.beats.length,weight:['smash','fault','toll','dive','comet'].includes(f)?.85:m.ultimate?1:.4,heavy:1}
      if(third||harvest){n*=2;name=third?'Flourish':'Reap';q.weight=.8}if(f==='smash')q.stun=1;if(f==='toll')q.stun=1.6;if(f==='fault')q.stun=1.2
      if(f==='wave')q.soak=has(1)?8:5;if(f==='hail'&&(o.soaked>G.t||has(3)))q.freeze=o.soaked>G.t?3:1.5
      if(f==='fork'&&o.soaked>G.t){n*=1.2;name='Conduct';reacted=true}if(f==='flame'){q.burn=3;if(o.frozen>G.t||o.soaked>G.t||o.slow>G.t&&o.boss){name=o.frozen>G.t?'Shatter':'Steam';n*=o.frozen>G.t?2:1.5;if(o.frozen>G.t)spellFx.ice(o,.6,true);o.frozen=o.soaked=0;reacted=true}}
      if(f==='volcano'){if(!beat)q.freeze=1;if(beat===1)q.burn=4}if(f==='orrery')q.mark=5;if(f==='return'&&a.primed){n*=3;name='Reversal'}if(f==='wing'&&a.airborne)n*=has(3)?1.8:1.4;if(f==='dive'&&a.chain){n*=1+(has(14)?.6:.4)*a.chain;name='Dive ×'+a.chain}if(f==='comet'&&beat)n=90
      const we=weapons[save.weapon]?.element;if(id==='staff'){if(we==='fire'&&(third||harvest||m.ultimate))q.burn=4;if(we==='ice')q.slow=2;if(we==='poison'){q.burn=3}if(we==='water')q.soak=5;if(we==='gloom')q.mark=5;if(we==='lightning'&&(third||f==='smash'||m.ultimate))lightning(V(o.pos.x,o.pos.y+14,o.pos.z),V(o.pos.x,o.pos.y+o.h*.5,o.pos.z),0xffe28a)}
      if(C.damage(o,n,{...q,name})){victims.push(o)}}
    visual.contact(a,at,radius,victims,reacted);if(f==='smash'||f==='dive'||f==='comet'||f==='fault'||m.ultimate){G.fx.dust?.(at,m.ultimate?24:10);if(at.y<.1)G.water.ripple(at.x,at.z,2.4);P.shake=max(P.shake,m.ultimate?.7:.3);if(m.ultimate&&last)G.breakNear?.(at,radius)}
    if(!victims.length){if(m.ultimate||!m.power)techniqueSound(id,m.ultimate?'crash':'hit',a.i);if(a.remote||f==='heal')techniqueSound(id,'hit',a.i);if(!P.falling&&['cut','thrust','cross','smash','spin','bash'].includes(f))G.chop?.(p,dir,m.reach,f);return}
    techniqueSound(id,m.ultimate?'crash':'hit',a.i);stop=max(stop,m.ultimate?.06:third||harvest||f==='smash'?.055:.022);P.shake=max(P.shake,.12)
    if(f==='rise'&&!victims[0].boss&&!victims[0].pvp)victims.forEach(o=>o.push.y=0)
    if(a.landed)return;a.landed=true;gainCharge(id,m.ultimate?0:a.i?14:7);xp(id,m.ultimate?20:a.i?12:6)
    if(f==='bash')S.stamina=min(S.maxStamina,S.stamina+5);if(f==='toll')ready.warden[1]=0
    if(id==='staff'){if(f==='cut'){chain=third?0:a.chain+1;until=G.t+2}if(f==='smash'&&has(4)){chain=2;until=G.t+2}if(f==='spin'){if(harvest&&has(2)){S.stamina=min(S.maxStamina,S.stamina+20);G.heal(12)}chain=0}}
    if(id==='sky'){if(f==='wing'&&a.airborne&&a.chain<3)P.launch(4.7);if(f==='dive')chain=0;else if(P.falling)chain=min(3,chain+1)}}
  // ---- arcane spells fly as missiles
  function cast(i){if(P.climb||P.swing||P.work||P.dodge>0)return;if(castAt||ready.magic[i]>G.t){if((ready.magic[i]||0)-G.t<.25)pending={i,end:G.t+.32};return}
    const cost=manaCost(skills,i)*(G.buff('mind')?.7:1);if(S.mana<cost)return fail('Not enough mana');S.mana-=cost;S.manaRest=.9;ready.magic[i]=G.t+cooldown(skills,i)*(1-(bonus().haste||0));const e=C.lock||pick(),emp=i===4&&storm>=3;if(emp){storm=0}
    P.cast=1;P.lastSpell=i;P.idle=0;castAt={i,e:alive(e)?e:null,emp,at:G.t+(i===0?.11:.19)};sound('cast',i);G.net.send('act',{i,s:'magic',e:e?.id})}
  function release({i,e,emp}){const o=hero.tip.getWorldPosition(V()),to=e?V(e.pos.x,e.pos.y+e.h*.5,e.pos.z):camera.getWorldDirection(V()).multiplyScalar(30).add(V(p.x,p.y+1.4,p.z));if(!e)to.y=max(to.y,height(to.x,to.z)+.2);const d=to.clone().sub(o).normalize();visual.castSpell(i,o,d,spells[i].color);G.fx.seal(o,spells[i].color,i===1?2.1:1.3,d);missiles.push({i,e,to,emp,shot:spellFx.launch(i,o,to)})}
  C.ghostCast=(i,from,e,to)=>missiles.push({i,e:null,to,show:true,shot:spellFx.launch(i,from,to)})
  function hitSpell(e,i,k=1){const r=reaction(e,i,G.t),q={school:'magic',element:['lightning','fire','gloom','ice','lightning'][i],weight:[.25,.7,.3,.4,.7][i],heavy:1};if(i===0)q.mark=markDuration(skills);if(i===1){q.burn=3;if(e.frozen>G.t)spellFx.ice(e,.6,true);e.frozen=e.charged=0}if(i===3)q.freeze=skills.has('magic',13)?5:3;return C.damage(e,damageFor(skills,i,k*r),{...q,name:r>1?(r===2?'Shatter':'Detonate'):''})}
  function flight(dt){for(let j=missiles.length-1;j>=0;j--){const m=missiles[j],{i,e,to,shot}=m;if(alive(e)){to.set(e.pos.x,e.pos.y+e.h*.5,e.pos.z)}if(!shot.advance(dt,to))continue;const q=shot.pos,r=spells[i].radius;let landed=0,det=false
      if(!m.show){if(r){for(const o of foes())if(alive(o)&&gap(o.pos,q)<r+(o.r||.5)*.6&&abs(o.pos.y-q.y)<r+o.h){if(reaction(o,i,G.t)>1)det=true;if(hitSpell(o,i))landed++}}
        else if(i===4&&alive(e)){let from=V(e.pos.x,e.pos.y+15,e.pos.z),t=e;const seen=new Set(),lim=(m.emp?5:3)+(skills.has('magic',14)?2:0);while(t&&seen.size<lim){const at=V(t.pos.x,t.pos.y+t.h*.5,t.pos.z);lightning(from,at,m.emp?0xffc443:0xffe28a);hitSpell(t,4,(m.emp?1.8:1)*(seen.size?.72:1));seen.add(t);landed++;from=at;t=foes().find(o=>alive(o)&&!seen.has(o)&&gap(o.pos,at)<(m.emp?17:11))}}
        else if(alive(e)&&hitSpell(e,i))landed++}
      if(landed||r||!e){sound('impact',i);spellFx.impact(q,i,det,landed&&alive(e)?e:null);if(r)G.fx.flash(q,spells[i].color,3.4);if(q.y<.6&&height(q.x,q.z)<0)G.water.ripple(q.x,q.z,2)}
      if(landed){visual.spellHit(i,q,det||m.emp);gainCharge('magic',i?12:6);xp('magic',i?12:6);if(i===2)G.heal(skills.has('magic',11)?36:24);if(i<4){storm=min(3,storm+(det&&skills.has('magic',2)?2:1));stormEnd=G.t+8;if(det&&skills.has('magic',1))ready.magic[1]-=1.5}if(!r)stop=max(stop,.012)}
      shot.finish();missiles.splice(j,1)}}
  C.slam=v=>{const r=2.4+v*.08;spellFx.impacts.burst('dust',V(p.x,p.y+.3,p.z),r,true);G.fx.seal(V(p.x,p.y+.1,p.z),0xffe0a0,r*1.4);P.shake=.4;for(const e of foes())if(alive(e)&&gap(e.pos,p)<r+(e.r||.5))C.damage(e,14+v*2,{school:'staff',weight:.8,stun:.8,name:'Plunge',heavy:1})}
  C.input=(I)=>{
    if(I.hit('school')){const list=schools;C.equip(list[(list.indexOf(save.school)+1)%list.length])}
    if(I.hit('lock'))C.toggleLock()
    const g=I.down('guard')&&!action&&!P.busy()&&!P.falling&&S.stamina>1;if(g&&!P.guarding)P.guardAt=G.t;P.guarding=g
    if(I.hit('ult'))return press(5);for(let i=1;i<=4;i++)if(I.hit('m'+i))return press(save.school==='magic'&&i===4?4:i)
    if(I.hit('light')){light=G.t;return P.falling&&save.school==='sky'&&chain>=2?press(3):press(0)}
    if(I.down('light')&&G.t-light>.34&&!action&&!castAt)press(0)}
  C.tick=dt=>{
    if(C.lock&&(!alive(C.lock)||gap(C.lock.pos,p)>46))C.lock=alive(C.lock)?null:(()=>{const n=foes().filter(e=>alive(e)&&e.state!=='idle'&&gap(e.pos,p)<14).sort((a,b)=>gap(a.pos,p)-gap(b.pos,p))[0];return n||null})()
    C.soft=C.lock||pick();if(pending){if(pending.end<G.t)pending=null;else{const q=pending;press(q.i);if(action&&pending===q)pending=null}}
    if(G.t>until&&save.school==='staff')chain=0;if(save.school==='sky'&&!P.falling&&action?.m.form!=='dive')chain=0;if(G.t>stormEnd)storm=0
    if(action){const a=action,{m}=a;a.age+=dt;const o=progress(m.form,a.age,m.contact)*a.travel;a.stride=(o-a.offset)/max(dt,1e-3);a.offset=o;a.freedom=steer(a);while(a.beat<a.beats.length&&a.age>=a.beats[a.beat]){contact(a);a.beat++;if(!action)break}visual.tick(dt,a);if(a.age>=m.duration)action=null}else visual.tick(dt,null)
    if(castAt&&G.t>=castAt.at){release(castAt);castAt=null}P.cast=max(0,P.cast-dt*2.6);P.parry=max(0,P.parry-dt*2)
    S.manaRest=max(0,(S.manaRest||0)-dt);if(!S.manaRest)S.mana=min(S.maxMana,S.mana+dt*(5.5+skills.level()*.4)*(1+(G.aura?.mana||0)))
    flight(dt);spellFx.tick(dt);drawBolts(dt)}
  C.freeze=()=>{const s=stop;stop=0;return calm()?0:s}
  return C
}
