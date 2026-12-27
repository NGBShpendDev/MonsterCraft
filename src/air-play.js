// The traversal solver owns actual contact, collision and stamina use.
// Use a second, short buffer for jumps requested during recovery only.
const {min,max,sqrt,hypot,atan2,sin,cos}=Math
export function recoveryJump(){
  let until=0,roll=false,cut=false
  function reset(){until=0;roll=cut=false}
  function poll(t,jump,release,free,dodge,move){
    if(!free||t>until)reset()
    const busy=dodge>0||move
    if(free&&busy&&jump){
      const left=move?move.m.duration-move.age:dodge*.46
      if(left<=.185&&!move?.m.ultimate){
        until=t+.225;roll=dodge>0;cut=false
      }
    }
    if(!until)return {jump,release}
    cut||=release
    if(busy)return {jump:false,release:false}
    const result={jump:true,release:cut,spring:roll&&!cut}
    reset()
    return result
  }
  return {poll,reset}
}

// Light attacks inherit a fraction of takeoff speed. The attack still uses
// its usual contact frame, stamina, reach, combo and hit rules.
export function carryStrike(a,v,dt){
  if(a.i!==0||!a.airborne||!a.plain||a.school==='bow'||a.chase||a.m.travel||a.m.ultimate)return false
  const end=a.beats[0]+.09
  if(a.age>=end||a.offset>0)return false
  const speed=hypot(v.x,v.z)
  if(speed<.25)return false
  const k=min(1,8.6/speed)*Math.exp(-dt*2.2)
  v.x*=k;v.z*=k
  return true
}
export const rollWindow=.21
export function touchDown(clearance,dy,plunge=false){
  const gravity=plunge&&dy>-14?44:20
  return (dy+sqrt(dy*dy+2*gravity*max(0,clearance)))/gravity
}
export function safeRoll(t,start,impact){
  return impact>=6&&t>=start&&t-start<=rollWindow
}
export const slamRadius=speed=>2.4+min(24,speed)*.08

// Cycle by bearing around the current lock. Wrap only when there is no
// candidate on that side. Occlusion and PvP filtering stay in combat.
export function shiftFocus(list,lock,p,side){
  const bearing=e=>atan2(e.pos.x-p.x,p.z-e.pos.z)
  const heading=bearing(lock)
  let best=null,score=Infinity
  for(const e of list){
    if(e===lock)continue
    const diff=(bearing(e)-heading)*side
    const turn=atan2(sin(diff),cos(diff))
    const cost=(turn<-.005?Math.PI*2+turn:Math.abs(turn))+.001*hypot(e.pos.x-p.x,e.pos.z-p.z)
    if(cost<score){score=cost;best=e}
  }
  return best||lock
}
