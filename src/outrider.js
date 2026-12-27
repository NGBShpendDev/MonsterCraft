import {shiftFocus} from './air-play.js'

export const approaches={
  patient:{name:'Patient',span:1.35,gain:.85,note:'35% longer bell. Build trust 15% slower.'},
  steady:{name:'Steady',span:1,gain:1,note:'Standard timing and trust gain.'},
  bold:{name:'Bold',span:.75,gain:1.25,note:'25% shorter bell. Build trust 25% faster.'}
}
export const approach=s=>Object.hasOwn(approaches,s.tameMethod)?s.tameMethod:'steady'
export const calls={
  surge:{name:'Shockwave',icon:'spiral',ink:0xffc177,tip:'Strike nearby enemies within 7 m and push lesser beasts back.'},
  bloom:{name:'Lifebloom',icon:'heart',ink:0x86ffcf,tip:'Heal yourself and your mount for 25% of maximum health.'}
}
export const callFor=q=>q.call==='bloom'?'bloom':'surge'
export const controlNames=I=>I.touch?['Lock','Brace','Dash','Call']:I.pad?['R3','L1','○','R1 + L1']:['Tab','X','Q','Z']
export const newSaddle=()=>({charge:0,hitAt:-Infinity,brace:false,guardAt:-Infinity,dashAt:-Infinity,buffer:null})
export function earn(s,n,time){
  if(s.charge>=100||time-s.hitAt<.6)return
  s.hitAt=time
  s.charge=Math.min(100,s.charge+n)
}
function spend(G,n){
  G.stats.stamina=Math.max(0,G.stats.stamina-n)
  G.stats.rest=.65
}
export function brace(G,e,m){
  const s=e.saddle
  if(!s?.brace||!m||m.pvp||G.ui.modal||G.stats.stamina<8||e.act)return 1
  const dx=m.pos.x-G.p.x,dz=m.pos.z-G.p.z
  if(dx*G.aim.x+dz*G.aim.z<.1*Math.hypot(dx,dz))return 1
  const perfect=G.t-s.guardAt<=.24
  spend(G,8)
  if(perfect){
    s.charge=Math.min(100,s.charge+40)
    G.player.iframes=Math.max(.35,G.player.iframes)
    G.fx.seal(G.p,0x9aeaff,2.4)
    G.hud.toast('Perfect brace · +40 resolve')
    return 0
  }
  return .4
}
export function riderInput(G,e,I,usable){
  const s=e.saddle,c=G.combat,t=G.t
  if(c.lock&&!usable(c.lock))c.lock=null
  if(I.hit('lock')||I.hit('lockLeft')||I.hit('lockRight')){
    const list=c.touchCandidates().filter(usable)
    if(I.hit('lock'))c.lock=c.lock?null:list.includes(c.soft)?c.soft:
      list.sort((a,b)=>a.pos.distanceToSquared(G.p)-b.pos.distanceToSquared(G.p))[0]||null
    else if(c.lock)c.lock=shiftFocus(list,c.lock,G.p,I.hit('lockLeft')?-1:1)
    if(!c.lock&&!list.length)G.hud.toast('No wild opponent in sight')
  }
  if(I.hit('dodge')&&!e.act&&t-s.dashAt>=2.4){
    if(G.stats.stamina<18)G.hud.toast('Dash needs 18 stamina')
    else{
      s.dashAt=t;s.buffer=null
      spend(G,18)
      const side=(Number(I.down('right'))-Number(I.down('left')))+(I.x||0)
      const dir=G.aim.clone().setY(0).normalize()
      if(Math.abs(side)>.18)dir.set(-dir.z,0,dir.x).multiplyScalar(Math.sign(side))
      else if(I.down('back')||I.z<-.18)dir.negate()
      G.player.knock(dir,20)
      G.player.iframes=Math.max(.22,G.player.iframes)
      G.fx.emit(e.pos,0x9eeaff,.7,8)
    }
  }
  s.brace=!e.act&&I.down('guard')&&G.stats.stamina>=8&&t-s.dashAt>.24
  if(s.brace&&I.hit('guard')&&t-s.guardAt>.85)s.guardAt=t
  if(s.brace||t-s.dashAt<.18){s.buffer=null;return -1}
  let i=I.hit('light')?0:-1
  for(let k=1;k<=3;k++)if(I.hit('m'+k))i=k
  if(I.hit('ult')){
    if(s.charge<100)G.hud.toast('Build resolve with hits and timed braces')
    else i=4
  }
  if(i>=0)s.buffer={i,until:t+.26}
  if(s.buffer?.until<t)s.buffer=null
  if(e.act)return -1
  return s.buffer?.i??(I.down('light')?0:-1)
}

// On a remote rider the same wind-up plays, but only the owner settles the
// call through normal beast hit events or restores their own health.
export function resolveCall(G,e,kind,usable){
  const a=calls[kind],at=e.pos.clone()
  at.y+=e.h*.38
  G.fx.seal(at,a.ink,kind==='bloom'?3:7)
  G.fx.emit(at,a.ink,2,G.save.settings.calm?5:24)
  if(e.ghost)return
  if(kind==='bloom'){
    G.heal(G.stats.maxHealth*.25,true)
    e.hp=Math.min(e.max,e.hp+e.max*.25)
    e.q.hp=e.hp/e.max
    return
  }
  const dmg=Math.max(25,e.f.hit*1.7)
  for(const o of G.foes()){
    if(!usable(o)||Math.abs(o.pos.y-e.pos.y)>5+(o.h||0))continue
    if(Math.hypot(o.pos.x-e.pos.x,o.pos.z-e.pos.z)>7+(o.r||0))continue
    G.combat.damage(o,dmg,{pet:true,school:'beast',name:a.name,weight:.75,petPush:8,source:e.pos})
  }
}
