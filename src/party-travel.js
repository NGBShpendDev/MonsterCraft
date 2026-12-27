// Keep a short trail in world metres. Turning the camera while standing still
// never rotates the whole party. On a tight bend, retrace the leader's steps.
import {Vector3,MathUtils} from 'three'
import {nearby,height} from './world.js'
import {half} from './layout.js'
import {createTraversal,distanceTo} from '../ape/parkour.js'
const {min,max,abs,hypot,sin,cos,atan2}=Math,{damp,clamp}=MathUtils
export const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const bearing=(a,b)=>atan2(b.x-a.x,b.z-a.z)
const floor=(x,z)=>max(-1.22,height(x,z))
export function walker(){
  return {pos:new Vector3(),vel:new Vector3(),travel:createTraversal(floor),near:[],yaw:0,speed:0,swim:0,stuck:0,turn:0,hit:0}
}
export function path(G){
  const trail=[],front=G.aim.clone(),last=G.p.clone(),p=G.p
  let still=0
  function record(dt){
    const d=gap(last,p)
    if(d>16){trail.length=0;last.copy(p);front.copy(G.aim);still=0}
    if(!trail.length||gap(trail[0],p)>.48){
      trail.unshift(p.clone())
      if(trail.length>56)trail.pop()
    }
    still+=dt
    if(d>.16){
      const t=1-Math.exp(-d*1.35)
      front.x+=( (p.x-last.x)/d-front.x)*t
      front.z+=( (p.z-last.z)/d-front.z)*t
      front.normalize();last.copy(p);still=0
    }
  }
  function slot(a,formation,scout=false){
    const i=a.index,line=formation==='trail',wide=formation==='wide'
    const idle=still>.9,phase=G.t*.71+a.seed
    const side=(i===0?-1:i===1?1:0)*(line?.22:wide?3.45:1.78)
    const back=scout&&!idle?-3.9:line?2.2+i*1.95:i===2?3.15:1.58+i*.4
    const sway=(idle?.33:.17)*sin(phase*.87),reach=back+.26*cos(phase*.65)
    const q=a.goal.copy(p)
    q.x+=front.z*(side+sway)-front.x*reach
    q.z-=front.x*(side+sway)+front.z*reach
    if(!scout&&(line||a.detour>G.t||gap(a.pos,p)>8)){
      const n=line?Math.round(back*1.85):3+i
      // Walk towards a point just ahead on the curve instead of cutting corners.
      let at=n,d=Infinity
      for(let j=n;j<trail.length;j++){
        const l=gap(a.pos,trail[j])
        if(l<d){d=l;at=j}
      }
      if(trail[n])q.copy(trail[max(n,at-4)])
    }
    return q
  }
  function place(a){
    const q=slot(a,'close'),r=gap(q,p)||1
    const start=bearing(p,q)
    a.pos.copy(p)
    for(let j=0;j<16;j++){
      const t=start+j*2.4,d=j<8?r:1.25
      const x=p.x+sin(t)*d,z=p.z+cos(t)*d,y=floor(x,z)
      if(abs(y-p.y)>1.8||nearby(x,z,1,a.near).some(o=>distanceTo(o,x,z)<.48&&(o.top==null||o.top>y+.28)))continue
      a.pos.set(x,y,z);break
    }
    a.travel.reset();a.parkour=null;a.vel.set(0,0,0);a.stuck=0;a.speed=0;a.yaw=atan2(front.x,front.z)
    a.placed=true
  }
  return {record,slot,place,trail}
}
export function walk(G,a,dt,goal,stop,face,group,freeze=false){
  const p=a.pos,v=a.vel,s=a.near,dx=goal.x-p.x,dz=goal.z-p.z,d=hypot(dx,dz)
  const follow=gap(p,G.p),rush=follow>7
  const vault=!freeze&&!a.enemy&&!a.task&&a.swim<.2&&d>2.55
  nearby(p.x,p.z,3,s)
  const radius=stop+(a.moving?0:.34)
  a.moving=d>radius
  let x=a.moving?dx/d:0,z=a.moving?dz/d:0
  const pace=min(a.swim>.4?4.1:rush?14:follow>4.5?9.6:6.4+a.seed*.12,
    max(0,(d-stop)*3.45))
  // Look ahead for a trunk or wall and commit to a passing side briefly.
  if(a.moving&&!freeze){
    const look=min(d,1.35)
    for(const o of s){
      if(o.top!=null&&o.top<p.y+.35||o.bottom>p.y+1.75||o.stairs||o.ramp)continue
      if(vault&&!o.home&&!o.person&&o.top!=null&&o.top-p.y<=1.36&&
         (o.w?o.d:o.r)<=1.175)continue
      const clearance=distanceTo(o,p.x+x*look,p.z+z*look)
      if(clearance>.62||clearance>distanceTo(o,p.x,p.z))continue
      if(!(a.avoid>G.t)){
        a.side=x*(o.z-p.z)-z*(o.x-p.x)>0?1:-1
        a.avoid=G.t+.56
      }
      const k=a.side*clamp((.68-clearance)*2,.45,1.65)
      ;[x,z]=[x+k*z,z-k*x]
      a.detour=G.t+1.2
      break
    }
  }
  if(!freeze){
    const separate=(q,r)=>{
      const l=gap(q,p)
      if(l>.001&&l<r){const k=(r-l)*2.1/l;x+=(p.x-q.x)*k;z+=(p.z-q.z)*k}
    }
    separate(G.p,1.38)
    for(const b of group)if(a!==b)separate(b.pos,1.17)
    for(const b of G.pets.out)if(!b.mounted)separate(b.pos,1.45)
  }
  const size=hypot(x,z),rate=freeze?0:(a.moving?pace/max(1,size):min(2.6,size*2.8)/max(1,size))
  v.x=damp(v.x,x*rate,freeze?24:9.5,dt);v.z=damp(v.z,z*rate,freeze?24:9.5,dt)
  const ox=p.x,oz=p.z
  const run=vault&&a.moving&&size>.05
  const r=a.travel.advance(dt,p,v,s,{enabled:run,vaultOnly:true,sprint:run,
    x:run?x/size:0,z:run?z/size:0,jump:a.stuck>.42&&a.stuck<.55&&a.swim<.3})
  a.parkour=r.pose
  p.x=clamp(p.x,-half*.985,half*.985);p.z=clamp(p.z,-half*.985,half*.985)
  const speed=hypot(p.x-ox,p.z-oz)/max(.001,dt)
  a.speed=damp(a.speed,min(15,speed),12,dt)
  a.air=r.airborne;a.dy=r.dy;a.swim=damp(a.swim,p.y<-.85?1:0,7,dt)
  a.stuck=!freeze&&d>stop+.65&&speed<.38?a.stuck+dt:0
  const angle=a.parkour?.face??(face?bearing(p,face):a.speed>.43?atan2(v.x,v.z):a.yaw)
  const diff=angle-a.yaw
  a.turn=clamp(atan2(sin(diff),cos(diff))*10,-8,8)
  a.yaw+=a.turn*dt
  a.yaw=atan2(sin(a.yaw),cos(a.yaw))
}
