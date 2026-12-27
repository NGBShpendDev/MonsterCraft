// Companion handling stays local to the keeper, like the stable and its equipment.
// The wild creature still uses the existing host-authoritative bait and tame events.
export const warningTime=(profile,boss)=>profile.shy ? .9 : boss ? .54 : profile.role==='guardian' ? .8 : .66
export const calmTime=1.8
export const events=[150,500]
export const paces={
  normal:['Free','Full speed. Hold sprint to push harder.'],
  trail:['Trail','Move at 62% pace for tight turns. Sprint to override.'],
  reserve:['Reserve','Ease off sprint below 25% stamina. Resume at 55%.']
}
export const pace=q=>Object.hasOwn(paces,q?.pace)?q.pace:'normal'
export const seconds=t=>Number.isFinite(t)&&t>0?t.toFixed(2)+' s':'—'

// A steady approach is optional. Losing the target or moving starts it over.
export function createHandling(G){
  const focus={id:null,time:0}
  const p=G.player
  const state={focus,race:null}
  state.observe=(m,dt)=>{
    if(!m||p.speed>.6||p.falling||p.busy()||G.combat.action){
      focus.id=null;focus.time=0;return
    }
    const dx=m.pos.x-G.p.x,dz=m.pos.z-G.p.z,d=Math.hypot(dx,dz)
    const facing=(dx*G.aim.x+dz*G.aim.z)/Math.max(.01,d)
    if(d>=19||facing<.8){focus.id=null;focus.time=0;return}
    if(m.id!==focus.id){focus.id=m.id;focus.time=0}
    focus.time=Math.min(calmTime,focus.time+dt)
  }
  state.steady=m=>m.id===focus.id&&focus.time>=calmTime
  state.start=metres=>{
    const e=p.mount
    if(!e||p.dead||state.race||!events.includes(metres))return false
    state.race={e,metres,x:G.p.x,z:G.p.z,length:0,time:0,peak:0,started:false}
    return true
  }
  state.cancel=()=>{state.race=null}
  state.tick=dt=>{
    const e=p.mount,r=state.race
    if(e){
      const reserve=pace(e.q)==='reserve',st=G.stats
      e.resting=reserve&&100*st.stamina<st.maxStamina*(e.resting ? 55 : 25)
    }
    if(!r)return
    if(p.dead||r.e!==e||G.rooms?.active||G.skiff?.active){state.cancel();return}
    const d=Math.hypot(r.x-G.p.x,r.z-G.p.z)
    r.x=G.p.x;r.z=G.p.z
    // Ignore jumps between worlds, teleports and forced repositioning.
    if(d>Math.max(2,dt*42)){state.cancel();G.hud.toast('Ride interrupted');return}
    if(!r.started){
      if(p.speed<1||G.ui.modal||d<.001)return
      r.started=true
    }
    const step=Math.min(d,Math.max(0,p.speed)*dt*1.08)
    r.peak=Math.max(r.peak,p.speed)
    if(r.length+step<r.metres){r.length+=step;r.time+=dt;return}
    const time=r.time+dt*(r.metres-r.length)/step
    const records=e.q.rides??={},best=records[r.metres]
    const faster=!Number.isFinite(best)||time<best
    if(faster){records[r.metres]=time;G.persist()}
    state.cancel()
    G.hud.banner(r.metres+' m · '+seconds(time),(faster?'Personal best':'Best '+seconds(best))+' · Peak '+r.peak.toFixed(1)+' m/s')
  }
  return state
}

// Local timing drill. No bait, currency, rewards or world state are touched.
export function practiceRound(warning){
  let round=0,score=0,phase='ready',left=0,span=1,held=false
  function begin(state,seconds){phase=state;left=span=seconds}
  function verdict(hit){
    if(hit)score++
    round++
    begin(hit?'perfect':'miss',.88)
  }
  return {
    press(){
      if(held)return
      if(phase==='done'){score=round=0;phase='ready'}
      if(phase!=='ready')return
      held=true;begin('hold',[1.6,2,1.34][round])
    },
    release(){
      if(!held)return
      held=false
      if(phase==='hold'||phase==='bell')verdict(phase==='bell')
    },
    tick(dt){
      if(phase!=='ready'&&phase!=='done'&&(left-=dt)<=0){
        if(phase==='hold')begin('bell',warning)
        else if(phase==='bell')verdict(false)
        else begin(round===3?'done':'ready',1)
      }
      return {phase,round,score,held,remaining:Math.max(0,left/span)}
    }
  }
}
