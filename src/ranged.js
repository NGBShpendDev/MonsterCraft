// Shared by the drawn trajectory, real arrows and the spell collision pass.
import {Vector3,MathUtils} from 'three'
import {height,nearby} from './world.js'
import {cameraBlocked} from '../ape/parkour.js'
import {contactTime} from './guard.js'
const {min,max,ceil,hypot,sin,cos}=Math
const {clamp}=MathUtils
const V=()=>new Vector3()
export const gravity=13,releaseWindow=.24,linkWindow=1.65
export const center=(e,p=V())=>p.copy(e.pos).setY(e.pos.y+(e.h||1.8)*.54)
export const valid=e=>e&&!e.dead&&!e.gone
const wild=e=>valid(e)&&!e.pvp&&!e.pet&&!e.tamer&&e.state!=='bait'&&e.state!=='calm'
export const encoded=p=>p.toArray().map(n=>Math.round(100*n)/100)
export function remotePoint(data,origin){
  if(!Array.isArray(data)||data.length!==3||!data.every(Number.isFinite))return null
  const p=V().fromArray(data)
  return p.distanceToSquared(origin)<=110**2?p:null
}

// The host moves animals by position, and peers interpolate positions.
// Sample both the same way, discarding warps and time spent out of sight.
export function tracking(){
  const rows=new WeakMap()
  function observe(e,t){
    if(!wild(e))return
    let r=rows.get(e)
    if(!r){
      r={pos:e.pos.clone(),v:V(),t}
      rows.set(e,r)
      if(Number.isFinite(e.speed)&&Number.isFinite(e.yaw))r.v.set(sin(e.yaw),0,cos(e.yaw)).multiplyScalar(min(12,e.speed))
      return
    }
    const dt=t-r.t
    if(dt<=.001)return
    if(dt>.25||r.pos.distanceToSquared(e.pos)>(18*dt+.05)**2)r.v.setScalar(0)
    else r.v.lerp(r.pos.sub(e.pos).multiplyScalar(-1/dt),1-Math.exp(-dt*22))
    r.pos.copy(e.pos);r.t=t
  }
  function lead(from,to,e,speed){
    const r=rows.get(e),out=to.clone()
    if(!r||!wild(e)||e.frozen>r.t||e.stunned>r.t||e.down>r.t)return out
    // Solve for flight time at the speed used by loft(). Never steer a
    // projectile after launch, or extrapolate a creature more than 0.8 s.
    for(let i=0;i<4;i++){
      const flight=min(.8,from.distanceTo(out)/speed)
      out.copy(to).addScaledVector(r.v,flight)
    }
    return out
  }
  return {observe,lead}
}

const solids=[],probe=V(),delta=V()
// Return where a shot first meets a wall, ground or water. Check a short
// section at a time to keep the world grid lookup local, even at long range.
export function surface(from,to,out,spacing=.19){
  const n=max(1,ceil(from.distanceTo(to)/spacing)),stride=max(1,Math.floor(3/spacing))
  for(let j=1;j<=n;j++){
    probe.lerpVectors(from,to,j/n)
    if((j-1)%stride===0)nearby(probe.x,probe.z,3.5,solids)
    if(probe.y<max(0,height(probe.x,probe.z)+.02)||solids.some(s=>!s.person&&cameraBlocked(s,probe,height))){
      out.copy(probe)
      return (j-1)/n
    }
  }
  return Infinity
}
const obstacle=V(),mid=V()
export function clearPath(from,to){
  return surface(from,to,obstacle)===Infinity
}
export function castContact(from,to,targets,at){
  const v=delta.subVectors(to,from)
  let end=surface(from,to,at),target=null
  for(const e of targets){
    if(!valid(e)||e.pet||e.state==='bait'||e.state==='calm')continue
    const t=contactTime(from,v,e.pos,(e.r||.5)+.09,-.06,(e.h||1.8)+.09,1)
    if(t<end){end=t;target=e}
  }
  if(target)at.copy(from).addScaledVector(v,end)
  return target||end!==Infinity&&'wall'||null
}
export function chainNext(foes,seen,from,reach,now,visible=clearPath){
  let next=null,best=Infinity
  for(const o of foes){
    if(!valid(o)||o.pet||seen.has(o)||o.state==='calm'||o.state==='bait')continue
    const d=center(o,mid).distanceTo(from)
    if(d>=reach)continue
    const rank=d+(o.soaked>now?0:o.charged>now?reach:reach*2)
    if(rank<best&&visible(from,mid)){best=rank;next=o}
  }
  return next
}
// The outer two shots can each find a different target in their own lane.
// Preserve the original spread when the lane is empty or in a PvP fight.
export function fanTargets(foes,main,from,to,visible=clearPath){
  const lanes=[null,null,null],scores=[Infinity,Infinity,Infinity]
  if(main?.pvp)return lanes
  const x=to.x-from.x,z=to.z-from.z,d=hypot(x,z)
  if(d<.15)return lanes
  for(const e of foes){
    if(!wild(e)||e===main||e.s?.flee)continue
    const dx=e.pos.x-from.x,dz=e.pos.z-from.z
    const forward=(x*dx+z*dz)/d,side=(z*dx-x*dz)/d
    if(forward<1.4||forward>45||Math.abs(side)<(e.r||.5)*.72)continue
    const a=Math.abs(side/forward),slot=side>0?2:0
    if(a>.39||a<.038||Math.abs(center(e,mid).y-from.y)>forward*.6)continue
    const score=forward+Math.abs(a-.15)*20
    if(score<scores[slot]&&visible(from,mid)){lanes[slot]=e;scores[slot]=score}
  }
  return lanes
}

// Choose the duration once and compensate for the same gravity used in flight.
export function loft(a,b,speed,out=V()){
  out.subVectors(b,a)
  const t=max(.02,out.length()/speed)
  out.divideScalar(t);out.y+=.5*gravity*t
  return out
}
export function shotPoint(from,velocity,t,out){
  out.copy(from).addScaledVector(velocity,t)
  out.y-=gravity*t*t*.5
  return out
}
export function releaseBonus(a,e,at){
  if(e.pvp||a.i!==0||a.draw<.97)return null
  const high=a.high===e&&at.y>=e.pos.y+e.h*.72
  return high||a.precise?{high,charge:a.precise?6:0,power:high?1.25:1}:null
}

// Keep one spendable window per confirmed spell. Misses and ghost casts
// never arm a link. The next spell has to be different.
export function spellLinks(){
  let index=-1,until=0
  return {
    arm(i,t){index=i;until=t+linkWindow},
    take(i,t){
      if(i===index||t>=until)return false
      until=0;return true
    },
    remaining:t=>max(0,until-t),
    get previous(){return index},
    clear(){index=-1;until=0}
  }
}
