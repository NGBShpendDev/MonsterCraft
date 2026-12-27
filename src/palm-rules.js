// Touch-only movement and rendering policy. No physics, velocity or world edits.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function framing(aspect,mirrored,centred){
  const portrait=clamp((1.05-aspect)/.62,0,1)
  return {side:(mirrored?-1:1)*(centred?0:1-.63*portrait),wide:portrait*9}
}
export function glideAngle(angle,dt){
  return clamp(Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-7*dt)),-dt*2.6,dt*2.6)
}
export function runReady(x,y,r){
  return -y>r*2.05&&Math.abs(x)<r*.96
}
export function canCruise(G){
  const p=G.player
  return !G.danger&&!G.combat.locked&&!G.combat.drawing&&!G.combat.action&&!G.build.active&&
    !p.dead&&!p.work&&!p.mount&&!p.climb&&!p.swing&&!p.swim.active&&!p.guarding&&!p.hurt&&
    !p.dodge&&!G.rooms?.active&&!G.skiff?.active&&!G.assault?.active
}
export function cruiseProgress(previous,x,z,dt){
  const elapsed=previous.t+dt
  if(elapsed<.7)return {...previous,t:elapsed}
  if(Math.hypot(x-previous.x,z-previous.z)<.46)return null
  return {x,z,t:0}
}

// Rank touches in CSS pixels, using the projected torso instead of a fixed
// radius. A distant beast cannot swallow an entire neighboring tap target.
export function aimScore(x,y,r,depth){
  const sx=clamp(r,21,65),sy=clamp(r*1.24,26,85)
  const miss=Math.hypot(x/sx,y/sy)
  return miss>1?Infinity:miss+depth*.004
}
export function frameClock(){
  let due=0,lastRate=0
  return (now,rate)=>{
    if(!rate){lastRate=0;return true}
    const interval=1000/rate
    if(rate!==lastRate||now-due>interval){lastRate=rate;due=now}
    if(now+.55<due)return false
    due+=interval
    return true
  }
}
