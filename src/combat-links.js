// Existing moves keep their contact times and talent effects. A two-hit
// opening adds a follow-through against creatures, never extra PvP hits.
const routes={
  blade:{key:4,name:'Razorfall',beats:[.18,.49,.75],duration:1.04,extra:[0,0,.68]},
  spear:{key:4,name:'Reed Drill',beats:[.12,.265,.42],duration:.77,extra:[.21,.25,0]},
  brawn:{key:3,name:'Aftershock Slam',beats:[.46,.86],duration:1.16,extra:[0,.47]}
}
export const linkRoute=id=>Object.hasOwn(routes,id)?routes[id]:null
export function linkMove(m,school,i,opened){
  const route=opened&&linkRoute(school)
  if(!route||i!==route.key)return m
  return {...m,name:route.name,route:school,beats:route.beats,duration:route.duration,
    shares:m.beats?.length||1,firstBase:route.extra.findIndex(x=>!x),lastBase:route.extra.lastIndexOf(0)}
}
export const extraBeat=a=>a.m.route?routes[a.m.route].extra[a.beat]:0
export function accentWindow(a){
  if(!a?.m.ultimate)return null
  const end=a.beats.at(-1)
  return {start:end-.32,end:end-.015}
}
// A distinct second press is required. A held key or a buffered attack
// must not automatically reward timing.
export function accent(a){
  const w=accentWindow(a)
  if(!w||a.accent||a.age<w.start||a.age>w.end)return false
  a.accent=true
  return true
}
export function rewardAccent(a){
  if(!a.accent||a.rewarded||!a.landed||a.beat<a.beats.length-1)return false
  a.rewarded=true
  return true
}
// Let a multi-hit move follow a target between swings without snapping
// through a half turn, changing a charge path or selecting another enemy.
export function followBeats(a,from,dt){
  const e=a.e
  if(!a.plain||a.school==='bow'||!a.beat||a.beat>=a.beats.length||!e||e.dead||e.gone||e.pvp||a.m.round)return
  const x=e.pos.x-from.x,z=e.pos.z-from.z,d=Math.hypot(x,z)
  if(d<.45||d>a.m.reach+(e.r||.5)+.7)return
  const turn=Math.atan2(x*a.dir.z-z*a.dir.x,x*a.dir.x+z*a.dir.z)
  if(Math.abs(turn)>1.24)return
  const limit=Math.min(3.9*dt,Math.max(0,.84-Math.abs(a.tracked||0)))
  const v=Math.max(-limit,Math.min(limit,turn))
  a.tracked=(a.tracked||0)+v
  const yaw=Math.atan2(a.dir.x,a.dir.z)+v
  a.dir.set(Math.sin(yaw),0,Math.cos(yaw))
}

// Return a velocity, so traversal's usual collision substeps still resolve
// walls, slopes, platforms, enemies and the fractional final frame.
export function dodgePath(){
  let side=0,focus=null,steered=0
  return {
    begin(lock,quick,x,z){
      side=quick&&Math.abs(x)>.48&&Math.abs(z)<.34?Math.sign(x):0
      focus=side?lock:null;steered=0
    },
    velocity(out,dash,dir,p,lock,quick,left,speed,dt){
      if(focus&&focus===lock&&!lock.dead&&!lock.gone&&quick){
        const x=p.x-lock.pos.x,z=p.z-lock.pos.z,r=Math.hypot(x,z)
        // At projectile distances keep the full lateral displacement.
        // Up close, arc only while there's clearance for the camera.
        if(r>1.55&&r<6.5){
          const arc=side*speed*dt/r
          const s=Math.sin(arc),c=Math.cos(arc)-1
          out.set((x*c+z*s)/dt,0,(z*c-x*s)/dt)
          dash.copy(out).normalize()
          return out
        }
      }
      // Only the middle of a free roll is steerable. No extra distance
      // or protection, and a late input cannot reverse the roll.
      if(!quick&&dir.lengthSq()&&left<.78&&left>.12){
        const limit=Math.min(dt*3.8,Math.max(0,.91-Math.abs(steered)))
        const turn=Math.atan2(dir.x*dash.z-dir.z*dash.x,dir.dot(dash))
        const v=Math.max(-limit,Math.min(limit,turn))
        const yaw=Math.atan2(dash.x,dash.z)+v
        steered+=v;dash.set(Math.sin(yaw),0,Math.cos(yaw))
      }
      return out.copy(dash).multiplyScalar(speed)
    }
  }
}
