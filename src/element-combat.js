import {elements,schools,reactions,poison,resonance,resolve,snapshot,readStatus,spreadTargets} from './elements.js'
import {elementArt} from './element-fx.js'
const {max,min,round}=Math
const impact=m=>m.pos.clone().setY(m.pos.y+min(2.4,(m.h||1.6)*.55))

export function elementalCombat(G,stat){
  const flow=resonance(),art=elementArt(G,flow)
  function attack(o,s){
    if(o.dot||o.pet)return
    const a=o.ultimate
    if(a?.primed&&!a.spent){s.prime=schools.indexOf(a.school);a.spent=true}
    if(o.heavy&&['brawn','spear','blade'].includes(o.school))s.kinetic=1
    const key=elements.indexOf(o.element)
    if(key<=0)return
    s.el=key
    if(!a&&flow.add(key,G.t)){
      const count=flow.keys.length
      G.hud.number(G.p.clone().setY(G.p.y+2.25),count===3?'Primal ready · Z':'Elements '+count+'/3','good')
      if(count===3)art.bloom(G.p,0,1)
    }
  }
  function show(m,id,n,from){
    art.observe(m)
    if(!id)return
    const p=impact(m)
    art.bloom(p,id,m.r||.5,from&&impact(from))
    if(!from&&p.distanceToSquared(G.p)<60*60)
      G.hud.number(p.setY(p.y+.87),reactions[id]+(n?' +'+n:''),'good')
  }
  // Piggyback on the host's 10 Hz monster snapshots. Coalesce multiple
  // contacts, keeping the reaction even if a normal hit follows it.
  const dirty=new Map(),active=new Set()
  let refresh=0
  function publish(m,id,n,from){
    show(m,id,n,from)
    if(!G.net.online||!G.net.peers?.size)return
    if(!dirty.has(m)||id)dirty.set(m,{id,n,origin:from?.id})
    active.add(m)
  }
  function pack(){
    if(G.t>=refresh){
      refresh=G.t+1
      for(const m of active){
        if(m.dead||m.gone||!snapshot(m,G.t).some(Boolean))active.delete(m)
        else if(!dirty.has(m))dirty.set(m,{id:0,n:0})
      }
    }
    if(!dirty.size)return
    const batch=[]
    for(const [m,{id,n,origin}] of dirty){
      dirty.delete(m)
      batch.push([m.id,id,n,origin,snapshot(m,G.t)])
      if(batch.length===32)break
    }
    return batch
  }
  function unpack(batch){
    if(G.net.auth||!Array.isArray(batch)||batch.length>32)return
    const list=G.beastsys.byId
    for(const row of batch){
      if(!Array.isArray(row))continue
      const [victim,id,n,origin,timers]=row,e=list.get(victim)
      if(!e||e.dead||!Number.isInteger(id)||id<0||id>=reactions.length||
         !Number.isInteger(n)||n<0||n>4000||!readStatus(e,G.t,timers))continue
      show(e,id,n,list.get(origin))
    }
  }
  function settle(e,h){
    const s=h.s||{}
    if(h.secondary||!Object.keys(s).length)return
    const r=resolve(e,s,G.t)
    if(r.id){
      for(const k of ['burn','mark','soak','freeze','slow','stun','poison'])if(r[k])s[k]=max(r[k],s[k]||0)
    }
    stat(e,s,h.by)
    const extra=round(h.n*r.bonus)
    if(r.id||extra||s.burn||s.poison||s.mark||s.freeze||s.slow||s.soak||s.stun||s.consume){
      publish(e,r.id,extra)
      if(!r.id&&extra)G.hud.number(impact(e),extra,'dot','Blight')
    }
    if(r.count){
      const targets=spreadTargets(e,G.beastsys.list||G.foes(),r,G.t,
        (a,b)=>G.build?.war?.blocked(impact(a),impact(b)))
      for(const m of targets){
        const n=min(95,max(1,round(h.n*r.scale)))
        if(r.id===5)m.conducted=G.t+1.8
        stat(m,r,h.by);publish(m,r.id,n,e)
        m.flash=1
        G.hud.number(impact(m),n,'dot',reactions[r.id])
        G.combat.applyHit({m:m.id,by:h.by,n,w:.18,secondary:true})
      }
    }
    h.n+=extra
  }
  function clear(){flow.clear();art.clear();dirty.clear();active.clear();refresh=0}
  return {flow,attack,settle,pack,unpack,clear,art}
}

export function setStatus(e,s,t,by,ice){
  if(s.consume===1)e.frozen=e.charged=e.brittle=0
  function extend(k,d){if(d>0)e[k]=max(e[k]||0,t+min(15,d))}
  if(s.burn>0){extend('burnUntil',s.burn);e.burn=e.burnUntil;e.burnD=6;e.burner=by}
  if(s.poison>0)poison(e,t,s.poison,by)
  extend('soaked',s.soak);extend('charged',s.mark);extend('slow',s.slow)
  if(!e.boss)extend('stunned',s.stun)
  if(s.freeze>0){
    if(e.boss)extend('slow',min(2.4,s.freeze))
    else{extend('frozen',s.freeze);ice(e,min(15,s.freeze))}
  }
}
