// The mount steers the velocity vector. Losing thrust should cost altitude,
// never cut forward momentum or drop the rider into the on-foot fall model.
import * as T from 'three'
const {sin,cos,atan2,abs,max,min,hypot,PI}=Math
const {clamp,damp,smoothstep,lerp}=T.MathUtils
export function steerFlight(dt,ride,v,dir,pace,alt,input){
  const speed=hypot(v.x,v.z),moving=dir.lengthSq()>0
  const face=speed>.25?atan2(v.x,v.z):ride.yaw
  const delta=moving?atan2(dir.x*cos(face)-dir.z*sin(face),dir.x*sin(face)+dir.z*cos(face)):0
  const limit=lerp(3.65,1.68,smoothstep(speed,3,17))
  const yaw=face+clamp(delta*(1-Math.exp(-dt*5)),-limit*dt,limit*dt)
  const dive=input.dive?smoothstep(alt,1,7):0
  const target=moving?pace*(1.26+.63*dive)*(1-.38*smoothstep(abs(delta),.9,PI)):0
  const next=damp(speed,target,moving?2.55:input.glide?.42:1.55,dt)
  v.set(sin(yaw)*next,0,cos(yaw)*next)
  const lift=1-smoothstep(alt,42,46),approach=smoothstep(alt,.25,3)
  if(input.climb&&!input.dive)return 5.65*lift-min(4,max(0,alt-46))
  const sink=lerp(3.7,input.glide?1.15:2.15,smoothstep(next,1,9))
  return -lerp(1.85,sink,approach)-11*dive
}

// Shared by local mounts, network companions and wild Stormwing dives.
// Angles are in the beast's +Z forward frame. Positive yaw banks toward +X.
export function mountMotion(m,dt,yaw=m.yaw){
  const fly=m.kind==='heron',alt=m.mounted?m.clearance??m.lift:m.lift||0
  const flying=fly&&!m.dead&&(m.mounted?m.airborne:alt>.05)
  const f=m.motion??={yaw,turn:0,bank:0,pitch:0,air:0,climb:0,dive:0,boost:0,stroke:0,
    launchAge:9,landAge:9,landingForce:0,phase:0,drive:0,speed:0,vertical:0,alt:0,wasAir:false}
  const speed=min(24,m.speed||0)
  const dy=m.mounted?m.vertical||0:clamp((alt-f.alt)/max(dt,.001),-15,15)
  const turn=atan2(sin(yaw-f.yaw),cos(yaw-f.yaw))/max(.001,dt)
  f.turn=damp(f.turn,clamp(turn,-3,3),8,dt)
  f.speed=damp(f.speed,speed,7,dt)
  f.yaw=yaw
  f.launchAge+=dt
  f.landAge+=dt
  if(flying&&!f.wasAir)f.launchAge=0
  if(!flying&&f.wasAir){f.landAge=0;f.landingForce=clamp(-f.vertical*.135,.34,1)}
  f.wasAir=flying
  f.alt=alt
  f.vertical=damp(f.vertical,dy,10,dt)
  f.air=damp(f.air,flying?1:0,flying?7:10,dt)
  f.climb=damp(f.climb,flying?smoothstep(dy,.2,5):0,6,dt)
  f.dive=damp(f.dive,flying?smoothstep(-dy,3.5,12):0,6,dt)
  f.boost=damp(f.boost,smoothstep(speed,6,14),6,dt)
  f.bank=damp(f.bank,-clamp(atan2(f.turn*f.speed,19),-.66,.66)*lerp(.23,1,f.air),6,dt)
  const flare=flying?smoothstep(-dy,.3,2)*(1-smoothstep(alt,.3,3.8)):0
  f.pitch=damp(f.pitch,.47*f.dive-.23*f.climb-.20*flare,6,dt)
  const power=max(f.climb,1-smoothstep(f.speed,1,8),abs(f.bank)*.75,flare,1-smoothstep(f.launchAge,.22,.75))
  f.drive=damp(f.drive,flying?power*(1-.82*f.dive):0,6,dt)
  const prev=f.phase
  f.phase=(prev+dt*(.83+.54*f.drive+.16*f.boost)*2*PI)%(2*PI)
  f.thump=flying&&f.drive>.28&&prev<PI&&f.phase>=PI
  // Long glides still need lift corrections. Keep their timing independent
  // of the wing cycle so the shoulders and rider can settle between strokes.
  const t=m.anim.time
  f.current=f.air*(1-.74*f.drive)*(.52*sin(2.3*t)+.31*sin(3.84*t+.8)+.17*sin(6.16*t))
  f.stroke=f.drive*sin(f.phase-.35)+.38*f.current
  f.flare=flare
  return f
}

// Bind to the torso while the model is still in its rest pose. A saddle
// tracks that point even through an interrupted crossfade or a hard bank.
const point=new T.Vector3(),q=new T.Quaternion(),invQ=new T.Quaternion(),rot=new T.Euler()
export function fitSeat(e){
  const b=e.body,t=e.t,z=(t.back||0)*e.h
  b.updateMatrixWorld(true)
  const inv=b.matrixWorld.clone().invert(),tops=[]
  b.traverse(o=>{
    if(!o.isMesh)return
    const n=o.geometry.attributes.position.count,step=max(1,Math.floor(n/13000))
    for(let i=0;i<n;i+=step){
      o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld).applyMatrix4(inv)
      if(abs(point.x)<.16&&abs(point.z-z)<.17)tops.push(point.y)
    }
  })
  tops.sort((a,b)=>b-a)
  e.seat=tops.length?tops[Math.floor(tops.length*.055)]:t.seat*e.h
  const spine=e.bones.body?.b||e.bones.Core?.b||b.wrap
  const anchor=new T.Object3D()
  spine.add(anchor)
  anchor.position.copy(spine.worldToLocal(b.localToWorld(point.set(0,e.seat+.05,z))))
  e.anchor=anchor
}

export function placeSeat(e){
  const {anchor,tack,body:b}=e
  anchor.getWorldPosition(point)
  tack.position.copy(b.worldToLocal(point))
  // The neck stretches forward in flight. Keep the seat level relative
  // to the shoulders while the chest rotates underneath the rider.
  anchor.getWorldQuaternion(q).premultiply(invQ.copy(b.quaternion).invert())
  rot.setFromQuaternion(q,'YXZ')
  tack.rotation.set(clamp(rot.x*(e.t.fly?.16:.65),-.24,.24),clamp(rot.y,-.32,.32),clamp(rot.z,-.22,.22),'YXZ')
}

export function seatRider(e,root){
  if(!e.tack)return
  e.tack.getWorldPosition(root.position)
  e.tack.getWorldQuaternion(root.quaternion)
  root.position.add(point.set(0,.018,0).applyQuaternion(root.quaternion))
}
