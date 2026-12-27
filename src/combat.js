// The ape's fighting: blades, spears, heavy weapons, the bow and a little
// magic, with stamina, part breaks, statuses and monster-sized targets.
import * as T from 'three'
import {createSpellFx} from '../ape/spellfx.js'
import {createStyleFx} from '../ape/stylefx.js'
import {createSchools,schools,styles,tint,melee,poseOf} from '../ape/styles.js'
import {linkMove,extraBeat,accent,rewardAccent,followBeats} from './combat-links.js'
import {shiftFocus,slamRadius} from './air-play.js'
import {createGuard,riposte,counterName,quickTime} from './guard.js'
import {guardEffects} from './guard-fx.js'
import {combatCues} from './combat-cues.js'
import {battleEffects} from './battle-fx.js'
import {contactEffects} from './contact-fx.js'
import {tracking,center,castContact,chainNext,clearPath,encoded,fanTargets,releaseBonus,releaseWindow,spellLinks} from './ranged.js'
import {rangeEffects} from './range-fx.js'
import {createArrows,loft} from './arrows.js'
import {spells,manaCost,cooldown,damageFor,reaction,markDuration,hasStarfall,starfall,onSpellHit} from '../ape/magic.js'
import {levelForXP,styleXP,earned,rewardXP} from '../ape/experience.js'
import {sound,techniqueSound,impactSound,bowSound} from '../ape/foley.js'
import {load} from '../ape/scene.js'
import {height} from './world.js'
import {items,weapons,ammo,schoolOf} from './items.js'
const {min,max,hypot,abs,round,random,floor,PI,sin,cos,atan2}=Math,{smoothstep,clamp}=T.MathUtils
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const hold={cut:.105,thrust:.105,spin:.19,smash:.17,cross:.125,wave:.103,fork:.14,hail:.115,flame:.165,fault:.17,bash:.1,guard:.12,toll:.16,return:.115,rise:.1,glide:.1,dive:.21,gale:.16,wing:.13,flurry:.2,hurl:.16,leap:.3,cry:.3,shot:.12,fan:.18,hop:.2,lance:.22,rain:.25,volley:.3}
function linkTime(a,assume){const {m}=a;if(m.ultimate||!a.landed&&!assume)return m.duration;const end=a.beats.at(-1)+(hold[m.form]??.16);return ['wing','gale','spin'].includes(m.form)||m.form==='cut'&&a.chain===2?max(end,m.duration*.88):min(m.duration,end)}
function progress(form,age,contact){const t=clamp(age/contact,0,1);return form==='thrust'?smoothstep(t,.09,.97):form==='glide'?smoothstep(t**.82,0,1):form==='comet'?.36*smoothstep(t,0,.64)+.64*smoothstep(t,.56,1):smoothstep(t,0,1)}
function steer(a){const {m,age}=a,end=a.beats.at(-1),ramp=(d,f)=>smoothstep(age,end+d,end+(m.duration-end)*f);return m.ultimate?ramp(.19,1):!a.landed?ramp(.035,1):ramp(.02,.8)}
import {elementalCombat,setStatus} from './element-combat.js'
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
  const contacts=G.contactFx=contactEffects(G)
  const effects=G.battleFx=battleEffects(G)
  const cues=combatCues(G)
  const defense=createGuard(G),guardFx=G.guardFx=guardEffects(G)
  let answerTarget=null,linkAt=-Infinity,parried=false,quickUntil=0
  const covered=e=>G.build?.war?.blocked(p.clone().setY(p.y+.95),e.pos.clone().setY(e.pos.y+min(e.h*.6,1.5)))
  const visual=createStyleFx(overlay,hero,p,G.fx,{lightning},forms,finishers,shapes,calm,spellFx.impacts,combo,flow,insignia)
  // ---- progress
  save.schools??={};save.skills??={magic:{xp:0,learned:[]}};save.style=save.school=schoolOf(save)
  const mag=save.skills.magic,skills={has:(id,i)=>mag.learned.includes(i),level:()=>levelForXP(mag.xp,styleXP),points:()=>max(0,earned(skills.level())-mag.learned.length),award(id,xp){const a=skills.level();mag.xp+=rewardXP(mag.xp,xp,styleXP,mag.learned.includes(3)?1.25:1);G.persist();return skills.level()>a},speed:()=>(mag.learned.includes(3)?1.3:1),power:()=>1+.05*(skills.level()-1)+min(6,mag.learned.length)*.04+[6,7,9].filter(i=>mag.learned.includes(i)).length*.1}
  const book=createSchools(save,skills,()=>G.persist?.())
  const trainMagic=n=>{if(mag.learned.includes(n)||skills.points()<=0||!book.open('magic',n))return false;mag.learned.push(n);if(n>=18)mag.ultimate=n;G.persist();return true}
  const charge=Object.fromEntries(schools.map(s=>[s,0])),ready=Object.fromEntries(schools.map(s=>[s,[0,0,0,0,0,0]])),missiles=[]
  let action=null,pending=null,chain=0,until=0,answer=0,storm=0,stormEnd=0,castAt=null,light=0,stop=0,draw=0,drawing=false,aimEnd=0,nockAt=0
  const rains=[],stars=[],arrows=G.arrows=createArrows(G),sparkOf={fire:0xff8a3a,ice:0x9fe6ff,poison:0xb6f03a,water:0x54e0d0,lightning:0xffe28a,gloom:0xb98cff}
  const motion=tracking(),links=spellLinks(),range=rangeEffects(G),chains=[],echoes=[]
  let releaseUntil=-Infinity
  const bonus=()=>G.bonus||{}
  const foes=()=>G.foes(),alive=e=>e&&!e.dead&&!e.gone
  const elements=elementalCombat(G,stat)
  const C=G.combat={range,links,elements,get releaseLeft(){return drawing?max(0,releaseUntil-G.t):0},weaponTint:id=>sparkOf[weapons[id]?.element],get action(){return action},get locked(){return C.lock},get target(){return C.lock||C.soft},get ranged(){return save.school==='magic'||save.school==='bow'},get drawing(){return drawing},get draw(){return draw},get combo(){return chain},get storm(){return storm},lock:null,soft:null,charge,ready,book,skills,styles,schools,spells,visual,trainMagic,
    defense,guarding:()=>P.guarding,get parried(){return parried&&answer>G.t},get parryTarget(){return C.parried?answerTarget:null},get quickLeft(){return parried?max(0,quickUntil-G.t):0},primed:()=>answer>G.t,
    cancel(){action=null;pending=null;castAt=null;P.cast=0;drawing=false;draw=0},reset({endEncounter=false}={}){
      C.cancel()
      // Loadouts call reset too. Released arrows, rain and active casts
      // finish on their original timelines across equipment changes.
      if(endEncounter){clearRanged();elements.clear()}
      links.clear();releaseUntil=-Infinity;range.clear();defense.clear();guardFx.clear();P.parry=0;parried=false;chain=answer=0;linkAt=-Infinity;answerTarget=null;cues.hide();effects.clear();P.guarding=false;P.bow=null;hero.held.clash=null;contacts.clear();visual.clear()},
    train:(id,n)=>id==='magic'?trainMagic(n):book.train(id,n)}
  // Manual touch selection uses the same opponents, reach, facing and
  // visibility rules. It never attacks, spends stamina or changes PvP.
  C.touchCandidates=()=>foes().filter(e=>{
    if(!alive(e)||e.state==='calm'||e.state==='bait'||e.inside||e.hero?.root.visible===false)return false
    const dx=e.pos.x-p.x,dz=e.pos.z-p.z,d=hypot(dx,dz),edge=d-(e.r||.5)
    return edge<=30&&(edge<=5||(dx*aim.x+dz*aim.z)>=.55*d)&&!covered(e)
  })
  C.toggleLock=()=>{if(C.lock)C.lock=null;else{C.lock=pick();if(!C.lock)G.hud.toast('No target ahead')}}
  function pick(){let b=null,s=1e9;const f=aim;for(const e of foes()){if(!alive(e)||e.state==='calm'||e.state==='bait')continue;const dx=e.pos.x-p.x,dz=e.pos.z-p.z,d=hypot(dx,dz)-(e.r||.5);if(d>30)continue;const c=(dx*f.x+dz*f.z)/max(.1,hypot(dx,dz));if(d>5&&c<.55)continue;const q=d*(1.7-c)-(e===C.soft?1.5:0);if(q<s){s=q;b=e}}return b}
  // ---- damage
  C.damage=(e,power,o={})=>{
    if(!alive(e))return 0;const B=bonus(),w=o.school==='bow'?{power:(weapons[o.bow||save.bow]?.power||0)+(o.shaft||0)}:melee(o.school)?weapons[o.weapon||save.weapon]||weapons.fists:{power:0,off:1};let n=power,crit=false
    const g=G.growth,A=G.aura||{};if(o.pet){crit=random()<(o.crit||0);if(crit)n*=1.5;if(e.s?.weak&&o.element===e.s.weak){n*=1.3;o.weak=1}if(e.down>G.t)n*=1.25;n*=e.s?.armour&&!e.broken?.includes('shell')?(1+e.s.armour)/2:1}
    else if(!o.dot){if(o.heavy&&!e.pvp)C.lastHit={e,t:G.t};if(w===weapons.fists)n*=.75;if(w.off)n*=.8;else n+=((w.power||0)+(B.flat||0))*(o.beats?1/o.beats:1);n*=(o.multiplier??1);n*=1+(B.power||0)+(G.buff('power')?.2:0)+(G.buff('cry')?.2:0)+.02*(save.level-1)+.01*(g.mastery('hunter').level-1)+(A.dmg||0)+(G.bloodUp>G.t?.12*g.rank('blood'):0);if(e.down>G.t)n*=1+.15*g.rank('opening');if(!e.pvp&&g.tier(e.kind)>1)n*=1.08;crit=random()<.08+(B.crit||0)+(o.crit||0)||e.down>G.t||P.shadow>G.t;if(P.shadow>G.t)P.shadow=0;if(A.share&&!e.pvp&&!o.burn)o.burn=3;if(crit)n*=1.5
      if(e.s?.weak&&(o.element===e.s.weak||o.school===e.s.weak)){n*=1.3;o.weak=1}n*=e.s?.armour&&o.school!=='brawn'&&!o.bare&&!e.broken?.includes('shell')?e.s.armour:1;if(o.element==='lightning'&&e.soaked>G.t)n*=1.4;if(B.burn&&e.burnUntil>G.t)n*=1.25;n*=.94+random()*.12}
    n=max(1,round(n));const at=V(e.pos.x,e.pos.y+(e.h||1.8)*(.62+random()*.2),e.pos.z)
    G.hud.number(at,n,o.pet?(crit?'pet crit':'pet'):o.dot?'dot':crit?'crit':o.weak?'weak':'',o.name)
    if(e.pvp){G.net.send('pvp',{to:e.id,n:round(n*.42),e:o.element||'',kb:o.weight||.4});return n}
    e.flash=1;if(!e.boss)e.hurtT=.3
    const status={};if(o.burn)status.burn=o.burn;if(o.soak)status.soak=o.soak;if(o.freeze)status.freeze=o.freeze;if(o.stun)status.stun=o.stun;if(o.mark)status.mark=o.mark;if(o.consume)status.consume=1;if(o.slow)status.slow=o.slow
    if(o.poison)status.poison=o.poison
    elements.attack(o,status)
    const part=o.dot?null:partFor(e,o);const kb=o.dot||e.boss?0:o.pet?o.petPush||0:(o.weight||.35)*6
    const source=o.petPush?o.source:p
    const hit={m:e.id,n,by:o.dot&&o.by||G.net.pid,s:status,part,kx:kb?(e.pos.x-source.x)/max(.5,gap(e.pos,source))*kb:0,kz:kb?(e.pos.z-source.z)/max(.5,gap(e.pos,source))*kb:0,w:o.weight||.3,pb:o.pet?1:1+.2*g.rank('breaker'),pet:o.pet?1:0}
    const intact=part&&e.partHp[part]>0
    if(G.net.auth)C.applyHit(hit);else{G.net.send('hit',hit);stat(e,status,G.net.pid)}
    contacts.strike(e,o,crit,intact&&e.partHp[part]<=0)
    if(!o.dot&&!o.pet){if(B.leech&&S.health>0)G.heal(B.leech,true);if(o.heavy)impactSound(o.weight||.5,crit)}
    return n}
  function partFor(e,o){if(!e.partHp)return null;const keys=Object.keys(e.partHp).filter(k=>e.partHp[k]>0);if(!keys.length)return null
    const a=atan2(p.x-e.pos.x,p.z-e.pos.z),f=abs(atan2(sin(a-e.yaw),cos(a-e.yaw)));const front=f<1.1;return (front?keys.find(k=>/head|beak|mask|horns|core/.test(k)):keys.find(k=>/tail|legs|wings|abdomen|shell|belly|staff|arm/.test(k)))||keys[0]}
  function stat(e,s,by){setStatus(e,s,G.t,by,(m,d)=>spellFx.ice(m,d))}
  // Only the client that thinks for the monsters settles their health.
  C.applyHit=h=>{const e=G.beastsys.byId.get(h.m);if(!e||e.dead)return;elements.settle(e,h);e.hp-=h.n;e.lastBy=h.by;const who=h.pet?'p'+h.by:h.by;e.threat.set(who,(e.threat.get(who)||0)+h.n);e.push.x+=h.kx||0;e.push.z+=h.kz||0
    if(['idle','return','bait','calm'].includes(e.state)){if(e.tamer){e.tamer=0;e.wary=G.t+4}e.state=e.s.flee?'flee':'chase';e.st=0}
    if(e.act&&!e.boss&&h.w>.5){e.act=null;e.wait=.6}
    if(h.part&&e.partHp[h.part]>0){e.partHp[h.part]-=h.n*min(1.5,h.pb||1);if(e.partHp[h.part]<=0){e.broken.push(h.part);e.down=G.t+3.2;e.act=null;G.event('break',e,h.part)}}
    if(e.boss){e.stag=(e.stag||0)+h.n*h.w;if(e.stag>e.max*.12&&!(e.down>G.t-6)){e.stag=0;e.down=G.t+2.4;e.act=null;G.event('topple',e)}}
    if(e.hp<=0)G.beastsys.die(e,h.by)}
  C.block=(e,dmg=0,from=e?.pos,bolt=false)=>{
    const hit=defense.take(e,dmg,from)
    if(!hit)return false
    contacts.defend(e,hit.perfect,hit.broke,from)
    if(!hit.swept)techniqueSound('warden','block')
    if(hit.broke){
      answer=0;parried=false;answerTarget=null;pending=null
      G.hud.toast('Guard broken');return false
    }
    if(hit.perfect){
      P.parry=1;gainCharge(save.school,18)
      if(!calm())stop=max(stop,.055)
      G.hud.number(V(p.x,p.y+2.2,p.z),bolt?'Reflected':'Perfect guard','good')
      if(e&&!e.pvp){
        if(!bolt&&!e.boss&&G.net)C.damage(e,18,{school:save.school,stun:1.2,name:'Deflect'})
        if(alive(e)){answerTarget=e;parried=true;answer=G.t+3;quickUntil=G.t+quickTime}
      }
    }
    return true
  }
  C.evade=attacker=>{
    parried=false;answerTarget=attacker||C.lock||pick()
    effects.evade(hero)
    if(G.net.online)G.net.send('act',{s:'cadence',i:0})
    answer=G.t+2
    gainCharge(save.school,10)
    G.hud.number(V(p.x,p.y+2.15,p.z),'Perfect dodge','good')
    if(!calm())stop=max(stop,.045)
  }
  C.guardHint=threat=>{
    const text=defense.hint(threat)
    return text?' · '+text:''
  }
  C.counterHint=()=>{
    const e=C.parryTarget
    if(!e)return 'Counter · Click'
    const range=book.moveFor(save.school,0).reach+3.25
    if(C.lock&&C.lock!==e)return 'Tab · Release lock'
    if(gap(p,e.pos)>=range||abs(p.y-e.pos.y)>=2.5)return 'Close in'
    if(covered(e))return 'Find a clear path'
    return (C.quickLeft?'Quick ':'')+counterName(save.school)+' · Click'
  }
  C.counterLeft=()=>max(0,answer-G.t)
  function gainCharge(id,n){const B=bonus(),a=charge[id];charge[id]=min(100,a+n*(B.charge||1));if(a<100&&charge[id]===100&&id===save.school){sound('relic');G.hud.toast('Finisher ready · Z')}}
  function xp(id,n){
    const before=book.level(id)
    book.earn(id,n)
    const after=book.level(id)
    if(after>before)G.hud.talent(styles[id],after,earned(after)-earned(before))
  }
  C.xp=xp;C.gain=gainCharge
  const fail=t=>{if(G.t-(fail.t||-9)>.8){fail.t=G.t;G.hud.toast(t)}}
  const best=id=>save.arms.filter(k=>weapons[k]?.school===id).sort((a,b)=>weapons[b].power-weapons[a].power)[0]
  C.equip=id=>{if(!schools.includes(id)||action)return false;if(id==='magic'){G.wield('magic');return true}
    if(id==='bow'){const b=save.bow||best('bow');if(!b){fail('You have no bow yet. Craft one with J.');return false}G.wield(b);return true}
    const k=weapons[save.weapon]?.school===id?save.weapon:best(id);if(!k){fail('Craft a '+({blade:'sword',spear:'spear'}[id]||'weapon')+' first. Press J.');return false}G.wield(k);return true}
  C.next=()=>{const l=['melee',...(save.bow||best('bow')?['bow']:[]),'magic'],h=l[(l.indexOf(save.hand)+1)%l.length];return h==='melee'?G.wield(save.weapon):C.equip(h)}
  C.nextArrow=()=>{const l=ammo.filter(k=>G.count(k)>0);if(!l.length)return fail('No arrows. Craft some with J.');save.arrow=l[(l.indexOf(save.arrow)+1)%l.length];sound('take');G.hud.toast(items[save.arrow].name+' · '+G.count(save.arrow));G.hud.school();G.persist()}
  const quiver=()=>{if(G.count(save.arrow)>0)return true;const k=ammo.find(k=>G.count(k)>0);if(!k)return false;save.arrow=k;G.hud.school();return true}
  // ---- where a shot is going: the first thing under the crosshair
  const ray=V(),eye=V(),to_=V()
  function aimAt(){
    const l=C.lock;if(alive(l)){to_.set(l.pos.x,l.pos.y+l.h*.55,l.pos.z);return {to:to_,e:l}}
    camera.getWorldPosition(eye);camera.getWorldDirection(ray);let far=95,hit=null;for(let d=3;d<95;d+=d<30?.7:2){if(eye.y+ray.y*d<max(height(eye.x+ray.x*d,eye.z+ray.z*d),-.1)){far=d;break}}
    for(const e of foes()){if(!alive(e))continue;const ox=e.pos.x-eye.x,oy=e.pos.y+e.h*.5-eye.y,oz=e.pos.z-eye.z,d=ox*ray.x+oy*ray.y+oz*ray.z;if(d<1.5||d>far+2||hit&&d>=far||(e.pos.x-p.x)*aim.x+(e.pos.z-p.z)*aim.z<0)continue;const px=ray.x*d-ox,py=ray.y*d-oy,pz=ray.z*d-oz,give=P.sight>.5?.25:.25+min(1.6,d*.05);if(hypot(px,pz)<(e.r||.5)+give&&abs(py)<e.h*.5+give){far=d;hit=e}}
    let high=false
    if(hit){
      to_.copy(eye).addScaledVector(ray,far)
      high=P.sight>.4&&to_.y>=hit.pos.y+hit.h*.76&&to_.y<=hit.pos.y+hit.h+.04
      if(high)to_.set(hit.pos.x,hit.pos.y+hit.h*.9,hit.pos.z)
      else to_.lerp(center(hit),.65)
    }else to_.copy(eye).addScaledVector(ray,far)
    return {to:to_,e:hit,high}
  }
  function bowSpeed(m,pull){
    return (m?.great?74:40+26*(pull??1))*(1+book.sum('bow','speed'))
  }
  function bowOrigin(){
    const o=hero.bow.getWorldPosition(V())
    if(o.distanceTo(p)>4)o.set(p.x,p.y+1.4,p.z)
    return o
  }
  function fan(from,to,e,speed){
    const spread=fanTargets(foes(),e,from,to)
    return spread.map(t=>t?motion.lead(from,center(t),t,speed):null)
  }
  // ---- letting arrows go
  function loose(a){
    const {m}=a,power=m.power,kind=a.shaft,bow=weapons[a.bow],n=m.n||1
    const from=bowOrigin(),{to,e,high}=aimAt(),speed=bowSpeed(m,a.draw)
    const aimed=motion.lead(from,to,e,speed),v0=loft(from,aimed,speed)
    const fire=kind==='arrow-fire'||m.burn,el=items[kind]?.element||bow?.element
    const lanes=m.form==='fan'&&!G.assault?.active?fan(from,aimed,e,speed):null
    if(high)a.high=e
    if(a.precise)range.burst(from,0xffdb75,'loose')
    for(let i=0;i<n;i++){
      const lane=lanes?.[i===0?0:i===n-1?2:1]
      const v=lane?loft(from,lane,speed):v0.clone()
      const s=n>1&&m.form==='fan'&&!lane?(i-(n-1)/2)*.075:m.ultimate&&!m.great?(random()-.5)*.09:0
      const up=m.ultimate&&!m.great?(random()-.4)*.05:0,x=v.x,z=v.z
      v.x=x*cos(s)+z*sin(s);v.z=z*cos(s)-x*sin(s);v.y+=up*speed
      arrows.shoot({from,vel:v,kind,great:m.great,pierce:m.pierce,precise:a.precise,tint:fire?0xff8a3a:m.great||a.precise?0xffe9a0:sparkOf[el],keep:i<a.paidArrows&&items[kind]?.keep?items[kind].keep+book.sum('bow','keep')*.6:0,hit:(t,s,at)=>struck(a,t,at,power,el,items[kind]?.power||0,m.ultimate&&!m.great?m.beats.length:m.n||1)})}
    bowSound('loose',a.draw??1);nockAt=G.t+.22}
  function struck(a,t,at,power,el,shaft,share){
    const {m}=a,full=(a.draw??1)>.97,spark=sparkOf[el]??0xffe6b0,q={school:'bow',bow:a.bow,multiplier:a.i===0?.42+.58*(a.draw??1):1,element:el,shaft,weight:m.great?1:m.form==='lance'?.7:a.draw!=null?.2+.3*a.draw:.35,heavy:1,beats:share,bare:m.bare,name:m.great?'Heron’s Eye':full&&a.i===0?'Full draw':''}
    if(full&&a.i===0){if(m.full?.slow)q.slow=m.full.slow;q.crit=.08+(m.full?.crit||0)}if(m.burn)q.burn=m.burn;if(el==='fire')q.burn=max(q.burn||0,4);const enchant=weapons[a.bow]?.element;if(el==='poison'||enchant==='poison')q.poison=5;if(enchant==='gloom')q.mark=5
    const bonus=releaseBonus(a,t,at)
    if(bonus){
      q.multiplier*=bonus.power
      q.name=bonus.high?'High shot':'Perfect draw'
    }
    // Only direct Ember shafts can spend a spell setup. Rain and free
    // volleys cannot repeatedly detonate an entire group.
    if(a.i===0&&full&&a.shaft==='arrow-fire'&&!t.pvp){
      const combo=reaction(t,1,G.t)
      if(combo>1){
        q.multiplier*=combo;q.name=combo===2?'Shatter':'Detonate'
        q.consume=1
        if(combo===2)spellFx.ice(t,.6,true)
        range.burst(at,combo===2?0x96edff:0xff984d,'burst')
      }
    }
    if(a.i===0&&full&&a.shaft==='arrow-venom'&&!t.pvp)q.slow=max(q.slow||0,2.5)
    q.point=at
    if(m.ultimate)q.ultimate=a
    if(!C.damage(t,power,q))return
    if(bonus&&!a.landed&&bonus.charge)gainCharge('bow',bonus.charge)
    range.hit(at,bonus?0xffdd77:spark,!!bonus)
    bowSound('hit');if(full||m.great)G.fx.flash(at,spark,1.2);P.shake=max(P.shake,m.great?.4:.05)
    credit(a,full&&a.i===0?m.full:null)}
  // The timed second press gives back part of the meter, once, only
  // after the last beat and a confirmed hit (even on a delayed arrow).
  function refund(a){
    if(!a.finalSent||!rewardAccent(a))return
    gainCharge(a.school,12)
    G.hud.number(V(p.x,p.y+2.1,p.z),'Encore +12','good')
  }
  // the first blow of an action that lands pays for all of it
  function credit(a,extra){const {m,school:id}=a;if(m.each&&a.paid!==a.beat){a.paid=a.beat;boon(m.on,id)}if(a.landed)return;a.landed=true
    if(a.timed){
      S.stamina=min(S.maxStamina,S.stamina+4)
      gainCharge(id,3);effects.link(hero,a)
      G.hud.number(V(p.x,p.y+1.95,p.z),'In rhythm','good')
    }
    refund(a);gainCharge(id,m.ultimate?0:a.i?14:7);xp(id,m.ultimate?20:a.i?12:6);if(!m.each)boon(m.on,id);boon(extra,id)}
  function boon(o,id){if(!o)return;if(o.heal)G.heal(o.heal);if(o.stam)S.stamina=min(S.maxStamina,S.stamina+o.stam);if(o.refresh!=null)ready[id][o.refresh]=0;if(o.prime&&id===save.school){chain=2;until=G.t+2.4}}
  // ---- techniques
  const stuck_=()=>P.climb||P.swing||P.swim.active||P.work||P.dodge>0||P.travel.active
  function press(i,pull=null,tapped=-Infinity){
    // Store the input timestamp, not the eventual animation start time.
    // Recovery retries must not prolong the buffer or generate free hits.
    if(P.dodge>0&&melee(save.school)){
      if(P.dodge<=.5||P.evaded)pending={i,pull,tapped,end:G.t+P.dodge*.46+.16,roll:true}
      return
    }
    const id=save.school;if(id==='magic'&&i<5)return cast(i)
    let m=book.moveFor(id,i);const st=styles[id];if(stuck_())return
    const wait=max((ready[id][i]||0)-G.t,action?linkTime(action)-action.age:0);if(wait>0){if(max((ready[id][i]||0)-G.t,action?linkTime(action,true)-action.age:0)<=.26)pending={i,end:G.t+.32,pull,tapped};return}
    pending=null;if(m.ultimate&&charge[id]<100)return fail('Finisher charge '+floor(charge[id])+'%')
    if(id==='bow'&&!m.ultimate){
      if(!quiver())return fail('No arrows. Craft some with J.')
      if(G.count(save.arrow)<m.ammo)return fail(m.name+' needs '+m.ammo+' arrows. Craft more with J.')
    }
    const res=st.resource,cost=m.cost*(res==='mana'&&G.buff('mind')?.7:1);if(S[res]<cost)return fail('Not enough '+res)
    if(G.t>until)chain=0
    const timed=chain>0&&melee(id)&&!m.ultimate&&tapped>=linkAt&&tapped-linkAt<=.21
    m=linkMove(m,id,i,chain===2)
    const step3=i===0&&melee(id)?chain:0;if(m.combo?.[step3])m={...m,...m.combo[step3]};m.color=tint(id)
    const chase=i===0&&melee(id)&&answer>G.t&&alive(answerTarget)&&answerTarget.pos&&!answerTarget.pvp&&
      (!C.lock||C.lock===answerTarget)&&gap(p,answerTarget.pos)<m.reach+3.25&&Math.abs(p.y-answerTarget.pos.y)<2.5&&!covered(answerTarget)
    const shot=id==='bow'||m.shot,e=chase?answerTarget:C.lock||(shot?null:pick()),d=e?gap(e.pos,p)-(e.r||.5)*.75:1e9;let ghost=null
    if(m.form==='rain'){const t=aimAt(),l=hypot(t.to.x-p.x,t.to.z-p.z),k=min(1,m.reach/max(1,l)),x=p.x+(t.to.x-p.x)*k,z=p.z+(t.to.z-p.z)*k;ghost={pos:V(x,max(0,height(x,z)),z),h:1.4,dead:false,gone:true,ghost:true}}
    else if(m.remote&&(!alive(e)||d>m.reach)){const r=min(m.reach,11),q=V(p.x+aim.x*r,0,p.z+aim.z*r);q.y=max(0,height(q.x,q.z));ghost={pos:q,h:1.4,dead:false,gone:true,ghost:true}}
    const T_=ghost||e,face=alive(e)&&d<m.reach+5||ghost?T_:null,dir=face?V(face.pos.x-p.x,0,face.pos.z-p.z):!shot&&P.moveDir?.lengthSq()?P.moveDir.clone():aim.clone();if(dir.lengthSq()<.001)dir.copy(aim);dir.normalize()
    const step=alive(e)&&!m.travel&&['cut','bash','smash','cross','thrust','flurry'].includes(m.form)&&d<m.reach+1.2,travel=m.travel<0?m.travel:m.travel?(alive(e)&&d<m.reach+4?min(m.travel,max(0,d-1.3)):m.travel*.75):step?min(1.1,max(0,d-m.reach+.9)):0
    const we=id==='bow'?null:weapons[save.weapon]?.element
    action={id:poseOf(id,m),school:id,plain:id!=='magic',spark:melee(id)?sparkOf[we]:undefined,i,m,ticket:{},branch:null,age:0,beat:0,dir,center:(m.remote?T_.pos:p).clone(),e:T_||{pos:p.clone().addScaledVector(dir,3),h:1.6,dead:false},remote:!!m.remote,travel,offset:0,airborne:P.falling||m.form==='leap',chain:step3||(i===2&&melee(id)?chain:0),landed:false,beats:m.beats||[m.contact],stride:0,freedom:0,draw:pull??undefined,weapon:save.weapon,bow:save.bow}
    defense.lower()
    action.timed=timed;action.chase=!!chase
    action.riposte=!!(chase&&parried);action.quick=action.riposte&&G.t<quickUntil
    if(chase||m.route==='spear'&&alive(e)&&d<m.reach+2)
      action.travel=max(action.travel,clamp(d-1.45,0,chase?3.25:2.1))
    if(m.route){chain=0;linkAt=-Infinity}
    if(id==='spear')arrows.ready(hero)
    P.idle=0;if(m.ultimate){action.colors=elements.flow.keys.slice();action.primed=elements.flow.spend(G.t);charge[id]=0;G.player.shake=.2;if(id==='magic')sound('gate')}else ready[id][i]=G.t+m.cd*(1-(bonus().haste||0));if(cost){S[res]-=cost;if(res==='stamina')S.rest=.5}
    if(id==='bow'){action.precise=i===0&&pull===1&&tapped<=releaseUntil&&Number.isFinite(tapped)
      action.shaft=m.ultimate?'arrow':save.arrow;action.paidArrows=m.ammo||0;if(action.paidArrows){G.pay({[action.shaft]:action.paidArrows});G.hud.quiver?.()}if(m.contact>.1)bowSound('draw');aimEnd=G.t+m.duration+.9}
    if(m.form==='leap')P.launch(10.5);if(m.form==='hop'&&!P.falling)P.launch(4.6)
    if(!action.plain)visual.begin(action);if(id!=='bow')techniqueSound(id,m.ultimate&&id==='magic'?'rise':'swing',i);if(m.ultimate&&melee(id))techniqueSound(id,'rise',1)
    const packet={i,s:id,route:m.route,pace:timed||undefined,chase:chase||undefined,riposte:action.riposte||undefined,y:+atan2(dir.x,dir.z).toFixed(2),e:e?.id,c:action.chain,v:m.variant};
    if(shot){
      const {to,e:target}=aimAt(),speed=m.shot?46:bowSpeed(m,pull)
      const from=m.shot?hero.staff.getWorldPosition(V()):bowOrigin()
      const t=motion.lead(from,to,target,speed)
      packet.speed=speed;packet.precise=action.precise||undefined
      if(m.form==='fan'&&G.net.online&&!G.assault?.active)packet.lanes=fan(from,t,target,speed).map(v=>v&&encoded(v))
      packet.n=m.n;packet.target=[+t.x.toFixed(1),+t.y.toFixed(1),+t.z.toFixed(1)];packet.k=action.shaft||'arrow'}if(ghost)packet.target=[+ghost.pos.x.toFixed(1),+ghost.pos.y.toFixed(1),+ghost.pos.z.toFixed(1)];G.net.send('act',packet)}
  function hurl(a){
    const from=hero.staff.getWorldPosition(V()),{to,e}=aimAt(),aimed=motion.lead(from,to,e,46);const w=weapons[a.weapon]?.element;bowSound('loose',1)
    arrows.shoot({from,vel:loft(from,aimed,46),kind:'spear',owner:hero,weapon:a.weapon,tint:a.spark,hit:(t,s,at)=>{const q={school:'spear',weapon:a.weapon,element:w,weight:.7,heavy:1,name:'Hurl',point:at,burn:a.m.on?.burn};touch(q,w,true);if(C.damage(t,a.m.power,q)){visual.contact({...a,m:{...a.m,form:'thrust'}},at,1,[t],false);techniqueSound('spear','hit',3);credit(a)}}})}
  // what an enchanted weapon leaves behind
  function touch(q,we,big){if(we==='fire'&&big)q.burn=max(q.burn||0,4);if(we==='ice')q.slow=max(q.slow||0,2);if(we==='poison')q.poison=3;if(we==='water')q.soak=5;if(we==='gloom')q.mark=5}
  function contact(a){
    const {school:id,m,beat,dir}=a,f=m.form,last=beat===a.beats.length-1;if(id==='bow'){if(f==='rain'){rains.push({at:a.e.pos.clone(),r:m.radius,t:0,n:0,a,shaft:items[a.shaft]});bowSound('loose',1);return}loose(a);return}
    if(m.shot)return hurl(a)
    const bonusHit=extraBeat(a)
    const at=a.remote?a.center.copy(a.e.pos):a.center.copy(p);let radius=m.radius||m.reach;if(f==='wheel'&&!m.variant)radius*=.7+.1*beat
    if(m.route==='brawn'&&bonusHit)radius+=1.85
    if(f==='cry'){G.heal(15);G.buffs.cry=G.t+m.cry;gainCharge(id,10);xp(id,6);visual.contact(a,at,3,[],false);fieldRoar();P.shake=max(P.shake,.25);for(const o of foes())if(alive(o)&&!o.boss&&!o.pvp&&gap(o.pos,p)<8)o.wait=max(o.wait||0,.8);return}
    const third=a.i===0&&a.chain===2&&melee(id),harvest=f==='spin'&&a.chain>=2,round=m.round||m.around||['spin','wheel','leap','orrery'].includes(f)||third&&f==='cut',path=m.travel>0&&f!=='leap',victims=[]
    if(m.power)for(const o of foes()){if(!alive(o)||bonusHit&&o.pvp)continue;const dx=o.pos.x-p.x,dz=o.pos.z-p.z,fwd=dir.x*dx+dir.z*dz,off=abs(dx*dir.z-dz*dir.x),R=(o.r||.5)*.85
      if(path){if(fwd<-a.offset-R||fwd>m.reach-m.travel+R||off>(m.narrow||1.4)+R)continue}
      else{if(gap(o.pos,at)>radius+R)continue;if(!round&&!a.remote&&(fwd<.16*hypot(dx,dz)-R||m.narrow&&off>m.narrow+R))continue}
      if(abs(o.pos.y-p.y)>max(3,o.h||0)+(m.ultimate?5:1)&&!a.remote)continue
      let n=m.power,name='';const we=weapons[a.weapon]?.element,q={school:id,weapon:a.weapon,element:id==='magic'?'gloom':we,beats:m.shares||a.beats.length,weight:f==='smash'||f==='leap'?.9:id==='brawn'?.6:m.ultimate?.6:.4,heavy:1,bare:m.bare}
      if(bonusHit){q.multiplier=bonusHit;q.weight=m.route==='brawn'?.76:.22;name=m.name}
      if(third||harvest){q.multiplier=2;name=third?'Flourish':'Reap';q.weight=.8;if(harvest)q.multiplier*=1+(m.reapPow||0)}if(m.last&&(m.route?beat===m.lastBase:last)){q.multiplier=m.last;q.weight=1;name=m.name}
      if(m.stun&&(m.route?beat===m.lastBase:last))q.stun=m.stun;if(m.slow)q.slow=m.slow;if(m.burn||m.on?.burn)q.burn=m.burn||m.on.burn;if(f==='orrery'){
        if(m.variant===18){if(o.charged>G.t)n*=1.5}
        else{q.mark=5;if(m.variant===19)q.freeze=3}
      }
      if(id!=='magic'){touch(q,we,third||harvest||m.ultimate);if(we==='lightning'&&(third||f==='smash'||m.ultimate&&last))lightning(V(o.pos.x,o.pos.y+14,o.pos.z),V(o.pos.x,o.pos.y+o.h*.5,o.pos.z),0xffe28a)}
      // A counter started on the last frame of the prompt can still land.
      // Do not transfer the reserved hit to another target after expiry.
      const riposteHit=a.riposte&&o===a.e&&!a.counterHit
      if(riposteHit&&covered(o))continue
      if(!o.pvp&&melee(id)&&a.i===0&&(riposteHit||!a.riposte&&!parried&&answer>G.t&&(!a.chase||o===a.e))){
        if(riposteHit){
          a.counterHit=true
          n*=riposte(id,a.quick,o.boss,q);name=counterName(id)
          if(a.quick){S.stamina=min(S.maxStamina,S.stamina+8);G.hud.number(V(p.x,p.y+2.1,p.z),'+8 stamina','good')}
        }else{n*=1.35;name='Counter'}
        answer=0;answerTarget=null;parried=false
        G.fx.seal(V(o.pos.x,o.pos.y+.15,o.pos.z),0xffe29a,2)
      }
      if(m.ultimate)q.ultimate=a
      if(C.damage(o,n,{...q,name}))victims.push(o)}
    visual.contact(a,at,round?radius:min(radius,4.4),victims,false);if(f==='smash'||f==='leap'||m.ultimate&&last){contacts.ground(a);G.fx.dust?.(at,m.ultimate?18:7);if(at.y<.1)G.water.ripple(at.x,at.z,2.4);P.shake=max(P.shake,m.ultimate?.7:.3);if(m.ultimate)G.breakNear?.(at,radius)}
    if(!victims.length){if(m.ultimate)techniqueSound(id,last?'crash':'hit',a.i);if(!bonusHit&&!P.falling&&melee(id)&&!m.ultimate)G.chop?.(p,dir,m.reach,f);return}
    techniqueSound(id,m.ultimate&&last?'crash':'hit',a.i);stop=max(stop,m.ultimate?.05:third||harvest||f==='smash'?.06:id==='brawn'?.035:.022);P.shake=max(P.shake,id==='brawn'?.18:.12)
    if(f==='orrery'&&m.variant===19)S.mana=min(S.maxMana,S.mana+40)
    const first=!a.landed;credit(a,third?m.third:null);if(!first)return
    if(a.i===0){if(!m.on?.prime){chain=third?0:a.chain+1;until=G.t+2;linkAt=third?-Infinity:G.t}}else if(f==='spin'){if(harvest)boon(m.reap,id);chain=0}}
  const fieldRoar=()=>sound('promotion')
  function weather(dt){for(let i=rains.length-1;i>=0;i--){const r=rains[i],x=r.a;r.t+=dt;r.fx=(r.fx||0)+dt*34;while(r.fx>1&&r.t<2.1){r.fx--;const a=random()*PI*2,d=Math.sqrt(random())*r.r,q=V(r.at.x+cos(a)*d,0,r.at.z+sin(a)*d);q.y=height(q.x,q.z)+15;arrows.shoot({from:q,vel:V((random()-.5)*2,-34,(random()-.5)*2),kind:x.shaft,show:true})}
      while(r.n<8&&r.t>.42+r.n*.24){r.n++;for(const o of foes())if(alive(o)&&!r.ghost&&gap(o.pos,r.at)<r.r+(o.r||.5)*.7){const el=r.shaft?.element||weapons[x.bow]?.element;struck(x,o,V(o.pos.x,o.pos.y+o.h*.7,o.pos.z),x.m.power,el,r.shaft?.power||0,6)}}
      if(r.t>2.6)rains.splice(i,1)}}
  // another player's arrows, for show
  C.ghostShot=(q,m,k,t,i,options={})=>{const from=(m.shot?q.hero?.staff:q.hero?.bow)?.getWorldPosition(V())||V(q.pos.x,q.pos.y+1.4,q.pos.z),to=V(...t);if(m.form==='rain'){rains.push({at:to,r:m.radius,t:0,n:0,ghost:1,a:{shaft:k,m}});return}
    if(m.shot){arrows.shoot({from,vel:loft(from,to,46),kind:'spear',owner:q.hero,arrival:from.distanceTo(to)/46,weapon:weapons[q.look?.weapon]?.school==='spear'?q.look.weapon:'woodspear',show:true});return}const speed=options.speed||60,n=m.n||1,v0=loft(from,to,speed)
    if(options.precise)range.burst(from,0xffdb75,'loose')
    for(let j=0;j<n;j++){
      const lane=options.lanes?.[j===0?0:j===n-1?2:1]
      const v=lane?loft(from,lane,speed):v0.clone(),s=m.form==='fan'&&!lane?(j-(n-1)/2)*.075:m.ultimate&&!m.great?(random()-.5)*.09:0
      const x=v.x,z=v.z;v.x=x*cos(s)+z*sin(s);v.z=z*cos(s)-x*sin(s)
      arrows.shoot({from,vel:v,kind:k,great:m.great,precise:options.precise,tint:m.burn?0xff8a3a:options.precise?0xffdb75:undefined,show:true})
    }
    if(gap(from,p)<40)bowSound('loose',.6)}
  // ---- Arcane combat
  function clearRanged(){
    for(const m of missiles)m.shot.cancel()
    missiles.length=chains.length=rains.length=stars.length=echoes.length=0
    storm=stormEnd=0;arrows.cancelFlight()
  }
  function spellAim(){
    const manual=P.sight>.33||G.input.down('aim')
    const ray=aimAt(),e=C.lock||(manual?ray.e:pick())
    if(alive(e))return {e,to:center(e)}
    // Free aim follows the camera. Keep the endpoint within the shortest
    // projectile's lifetime and just above the ground for area spells.
    const to=ray.to.clone().sub(p)
    if(to.length()>48)to.setLength(48)
    to.add(p);to.y=max(to.y,.18,height(to.x,to.z)+.18)
    return {e:null,to}
  }
  function cast(i){
    if(stuck_()||action)return
    if(castAt||ready.magic[i]>G.t){
      if((ready.magic[i]||0)-G.t<.25)pending={i,end:G.t+.32}
      return
    }
    pending=null
    const cost=manaCost(skills,i)*(G.buff('mind')?.7:1)
    if(S.mana<cost)return fail('Not enough mana')
    S.mana-=cost;S.manaRest=.9;ready.magic[i]=G.t+cooldown(skills,i)*(1-(bonus().haste||0))
    const {e,to}=spellAim(),emp=i===4&&storm>=3
    if(emp)storm=0
    const linked=links.take(i,G.t),duration=(i===0?.11:.19)*(linked?.64:1)
    P.cast=1;P.lastSpell=i;P.idle=0;defense.lower()
    castAt={i,e,to,emp,linked,cost,duration,at:G.t+duration}
    sound('cast',i)
    G.net.send('act',{i,s:'magic',e:e?.id,target:encoded(to),linked:linked||undefined,emp:emp||undefined})
  }
  function release(m){
    const {i,e,to}=m,o=hero.tip.getWorldPosition(V())
    if(alive(e))center(e,to)
    const d=to.clone().sub(o).normalize()
    visual.castSpell(i,o,d,spells[i].color);G.fx.seal(o,spells[i].color,i===1?2.1:1.3,d)
    if(m.linked)range.burst(o,spells[i].color,'loose')
    missiles.push({...m,shot:spellFx.launch(i,o,to)})
  }
  C.ghostCast=(i,peer,e,to,linked,emp)=>{
    if(echoes.length>=16||peer.pos.distanceToSquared(p)>90*90)return
    echoes.push({i,peer,e,to,linked,emp,wait:(i===0?.11:.19)*(linked?.64:1)})
  }
  function hitSpell(e,i,k=1){
    const r=reaction(e,i,G.t),q={school:'magic',element:['lightning','fire','gloom','ice','lightning'][i],weight:[.25,.7,.3,.4,.7][i],heavy:1}
    if(i===0)q.mark=markDuration(skills)
    if(i===1){
      q.burn=3
      if(e.frozen>G.t)spellFx.ice(e,.6,true)
      if(r>1){q.consume=1;range.burst(center(e),r===2?0x99eaff:0xff9152,'burst')}
    }
    if(i===3)q.freeze=skills.has('magic',13)?5:3
    return C.damage(e,damageFor(skills,i,k*r),{...q,name:r>1?(r===2?'Shatter':'Detonate'):''})
  }
  // Each fork travels from the last confirmed contact. Keep one set of
  // visited victims and one reward for the entire cast.
  function stormFork(c,t){
    const at=center(t),color=c.emp?0xffc443:0xffe28a
    lightning(c.from,at,color)
    if(!c.show)hitSpell(t,4,(c.emp?1.8:1)*(c.seen.size?.72:1))
    c.seen.add(t);c.from=at;range.burst(at,color,'fork')
    if(c.seen.size<c.limit){c.wait=.095;chains.push(c)}
  }
  function flight(dt){
    for(let j=echoes.length-1;j>=0;j--){
      const m=echoes[j];m.wait-=dt
      if(m.wait>0)continue
      echoes.splice(j,1)
      if(!m.peer.hero||m.peer.dead||m.peer.pos.distanceToSquared(p)>90*90||missiles.length>32)continue
      const o=m.peer.hero.tip.getWorldPosition(V())
      if(alive(m.e))center(m.e,m.to)
      if(m.linked)range.burst(o,spells[m.i].color,'loose')
      missiles.push({...m,show:true,shot:spellFx.launch(m.i,o,m.to)})
    }
    for(let j=chains.length-1;j>=0;j--){
      const c=chains[j];c.wait-=dt
      if(c.wait>0)continue
      chains.splice(j,1)
      const t=chainNext(foes(),c.seen,c.from,c.emp?17:11,G.t)
      if(t)stormFork(c,t)
    }
    for(let j=stars.length-1;j>=0;j--){
      const s=stars[j];s.wait-=dt;if(s.wait>0)continue
      stars.splice(j,1);spellFx.land(s.pos)
      for(const o of foes())if(alive(o)&&gap(o.pos,s.pos)<starfall.radius+(o.r||.5)*.6&&clearPath(s.pos,center(o)))
        C.damage(o,s.damage,{school:'magic',element:'fire',heavy:1,weight:.7,name:'Starfall'})
    }
    for(let j=missiles.length-1;j>=0;j--){
      const m=missiles[j],{i,to,shot}=m
      let e=m.e
      if(alive(e))center(e,to)
      const old=shot.pos.clone(),done=shot.advance(dt,to),q=shot.pos
      const contact=i===4?null:castContact(old,q,m.show?[]:foes(),q)
      if(!done&&!contact)continue
      const obstructed=contact==='wall'||!contact&&q.distanceToSquared(to)>.001
      const radius=spells[i].radius
      if(contact&&contact!=='wall')e=contact
      if(obstructed||m.show){
        range.burst(q,spells[i].color,'burst')
        if(!obstructed&&i===4&&alive(e))stormFork({from:q.clone().setY(q.y+15),seen:new Set(),emp:m.emp,limit:m.emp?5:3,show:true},e)
        shot.finish();missiles.splice(j,1);continue
      }
      let landed=0,det=false
      if(radius){
        for(const o of foes()){
          if(!alive(o)||gap(o.pos,q)>=radius+(o.r||.5)*.6||abs(o.pos.y-q.y)>=radius+o.h)continue
          if(o!==e&&!clearPath(q,center(o)))continue
          if(reaction(o,i,G.t)>1)det=true
          if(hitSpell(o,i))landed++
        }
      }else if(i===4&&alive(e)){
        const limit=(m.emp?5:3)+(skills.has('magic',14)?2:0)
        stormFork({from:q.clone().setY(q.y+15),seen:new Set(),emp:m.emp,limit},e)
        landed++
      }else if(alive(e)&&hitSpell(e,i))landed++
      if(landed||radius||!e){
        sound('impact',i)
        if(i!==2||landed)spellFx.impact(q,i,det,landed&&alive(e)?e:null)
        else range.burst(q,spells[i].color,'burst')
        if(radius)G.fx.flash(q,spells[i].color,3.4)
        if(q.y<.6&&height(q.x,q.z)<0)G.water.ripple(q.x,q.z,2)
      }
      if(landed){
        visual.spellHit(i,q,det||m.emp);gainCharge('magic',i?12:6);xp('magic',i?12:6)
        range.hit(q,spells[i].color,det||m.linked)
        links.arm(i,G.t)
        if(i===2)G.heal(skills.has('magic',11)?36:24)
        const reward=onSpellHit(skills,i,det,storm)
        const refund=m.linked?min(5,m.cost):0
        if(refund)G.hud.number(V(p.x,p.y+2.1,p.z),'Linked  +'+Math.floor(refund)+' mana','good')
        S.mana=min(S.maxMana,S.mana+reward.mana+refund);ready.magic[1]-=reward.refund
        if(i<4){storm=reward.combo;stormEnd=G.t+8}
        if(m.emp&&hasStarfall(skills)){const pos=q.clone();stars.push({pos,wait:starfall.delay,damage:damageFor(skills,6)});spellFx.meteor(pos)}
        if(!radius)stop=max(stop,.012)
      }
      shot.finish();missiles.splice(j,1)
    }
  }
  C.slam=v=>{v=min(v,24);const r=slamRadius(v);spellFx.impacts.burst('dust',V(p.x,p.y+.3,p.z),r,true);G.fx.seal(V(p.x,p.y+.1,p.z),0xffe0a0,r*1.4);P.shake=.4;for(const e of foes())if(alive(e)&&gap(e.pos,p)<r+(e.r||.5)&&abs(e.pos.y-p.y)<max(2.6,e.h||0)&&!covered(e))C.damage(e,14+v*2,{school:'brawn',weight:.8,stun:.8,name:'Plunge',heavy:1})}
  C.input=(I)=>{
    const id=save.school,bow=id==='bow'
    if(I.hit('dodge'))return
    if(I.hit('school'))return C.next()
    if(I.hit('lock'))C.toggleLock()
    else if(C.lock&&(I.hit('lockLeft')||I.hit('lockRight'))){
      C.lock=shiftFocus(C.touchCandidates(),C.lock,p,I.hit('lockLeft')?-1:1)
    }
    if(bow&&I.hit('guard'))C.nextArrow()
    if(bow)defense.lower()
    else{
      const held=I.down('guard')||melee(id)&&I.down('aim'),tap=I.hit('guard')||melee(id)&&I.hit('aim')
      const free=!action&&!P.busy()&&!P.falling
      defense.input(held,tap,free,!!(action||P.dodge>0))
    }
    const go=i=>{drawing=false;draw=0;return press(i,null,G.t)}
    if(I.hit('ult')&&action?.m.ultimate){
      if(accent(action)){
        effects.link(hero,action)
        if(G.net.online)G.net.send('act',{s:'cadence',i:1})
      }
      return
    }
    if(I.hit('ult'))return go(5);for(let i=1;i<=4;i++)if(I.hit('m'+i))return go(i)
    if(bow){
      if(drawing){if(!I.down('light')){const k=draw;drawing=false;draw=0;press(0,k,G.t)}else if(stuck_()){drawing=false;draw=0}}
      else if((I.hit('light')||I.down('light'))&&!stuck_()&&!action&&(ready.bow[0]||0)<=G.t){if(!quiver()){if(I.hit('light'))fail('No arrows. Craft some with J.')}else{drawing=true;draw=0;releaseUntil=-Infinity;bowSound('draw')}}
      return}
    if(I.hit('light')){light=G.t;return press(0,null,G.t)}
    if(I.down('light')&&G.t-light>.34&&!action&&!castAt)press(0)}
  // what the arms should be doing with the bow
  const hold_={aim:false,draw:0,nocked:false,arrow:'arrow',pitch:0}
  function bowState(dt,I){
    if(save.school!=='bow'){P.bow=null;drawing=false;draw=0;return}
    if(drawing&&(G.ui.modal||P.dead||G.talking||P.mount||G.build?.active))drawing=false
    if(drawing){const was=draw;draw=min(1,draw+dt/.95*(1+book.sum('bow','draw')));if(was<1&&draw===1){releaseUntil=G.t+releaseWindow;sound('take');P.shake=max(P.shake,.03)}aimEnd=G.t+.7}else draw=0
    const a=action?.school==='bow'?action:null,b=hold_;b.aim=drawing||!!a||G.t<aimEnd||P.sight>.3;b.arrow=save.arrow
    if(a){const {m,age}=a,c=m.contact,end=a.beats.at(-1);if(a.i===0){b.draw=0;b.nocked=false}else if(a.beats.length>1){const k=age<c?age/c:age>end?0:((age-c)%.1)/.1;b.draw=.75*smoothstep(k,0,.9);b.nocked=age<end}else{b.draw=age<c?smoothstep(age,0,c*.85):0;b.nocked=age<c}}
    else{b.draw=smoothstep(draw,0,1);b.nocked=b.aim&&G.t>nockAt&&G.count(save.arrow)>0}
    if(b.aim){const {to,e,high}=aimAt(),from=bowOrigin(),speed=bowSpeed(a?.m,draw),t=motion.lead(from,to,e,speed)
      if(!a&&(drawing||P.sight>.3))range.aim(from,t,loft(from,t,speed),speed,C.releaseLeft,high,e,save.arrow)
      const want=a?.m.form==='rain'?1.0:atan2(t.y-p.y-1.45,max(1,hypot(t.x-p.x,t.z-p.z)));b.pitch+=(want-b.pitch)*(1-Math.exp(-dt*18))}
    P.bow=b}
  C.tick=dt=>{
    range.begin()
    if(C.ranged)for(const e of foes())if(e.pos.distanceToSquared(p)<110**2)motion.observe(e,G.t)
    if(C.lock&&(!alive(C.lock)||gap(C.lock.pos,p)>46))C.lock=alive(C.lock)?null:(()=>{const n=foes().filter(e=>alive(e)&&e.state!=='idle'&&gap(e.pos,p)<14).sort((a,b)=>gap(a.pos,p)-gap(b.pos,p))[0];return n||null})()
    if(G.ui.modal||G.talking||P.dead||P.mount||G.build?.active){defense.lower();pending=null}
    if(P.dead){chain=answer=0;defense.clear();elements.clear()}
    elements.flow.expire(G.t)
    if(answer<=G.t||parried&&!alive(answerTarget)){parried=false;answerTarget=null;answer=0}
    C.soft=C.lock||pick();if(pending){
      if(pending.end<G.t)pending=null
      else if(!pending.roll||P.dodge<=0){
        const q=pending;pending=null;press(q.i,q.pull,q.tapped)
        if(pending)pending.end=q.end
      }
    }
    if(G.t>until)chain=0;if(G.t>stormEnd)storm=0
    if(action){const a=action,{m}=a;a.age+=dt;followBeats(a,p,dt);const o=progress(m.form,a.age,m.contact)*a.travel;a.stride=(o-a.offset)/max(dt,1e-3);a.offset=o;a.freedom=steer(a);while(a.beat<a.beats.length&&a.age>=a.beats[a.beat]){
      a.finalSent=a.beat===a.beats.length-1
      effects.contact(a,hero)
      contact(a);refund(a);a.beat++;if(!action)break
    }visual.tick(dt,a.school==='bow'?null:a);if(a.age>=m.duration)action=null}else visual.tick(dt,null)
    if(castAt&&G.t>=castAt.at){release(castAt);castAt=null}P.cast=max(0,P.cast-dt*2.6);P.parry=max(0,P.parry-dt*2)
    S.manaRest=max(0,(S.manaRest||0)-dt);if(!S.manaRest)S.mana=min(S.maxMana,S.mana+dt*(5.5+skills.level()*.4)*(1+(G.aura?.mana||0)))
    cues.update(action,chain,until,linkAt,pending)
    effects.pose(hero,action,P.dodge,P.steps.quick,dt)
    effects.tick(dt);guardFx.tick(dt)
    contacts.tick(dt);bowState(dt);weather(dt);arrows.tick(dt);flight(dt);spellFx.tick(dt);drawBolts(dt);if(save.school==='magic'&&!action&&(P.sight>.33||castAt||C.lock)){
      const plan=castAt||spellAim()
      range.spell(hero.tip.getWorldPosition(V()),plan.to,plan.e,castAt)
    }
    range.tick(dt,rains,links)}
  C.freeze=()=>{const s=stop;stop=0;return calm()?0:s}
  return C
}
