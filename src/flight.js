// The mount steers the velocity vector. Losing thrust should cost altitude,
// never cut forward momentum or drop the rider into the on-foot fall model.
import * as T from 'three'
import {seatLift,stirrupFor} from '../ape/saddle-fit.js'
import {skies} from './sky.js'
const {sin,cos,atan2,abs,max,min,hypot,PI}=Math
const {clamp,damp,smoothstep,lerp}=T.MathUtils
export function steerFlight(dt,ride,v,dir,pace,alt,input){
  const speed=hypot(v.x,v.z),moving=dir.lengthSq()>0
  const face=speed>.25?atan2(v.x,v.z):ride.yaw
  const delta=moving?atan2(dir.x*cos(face)-dir.z*sin(face),dir.x*sin(face)+dir.z*cos(face)):0
  const moth=ride.kind==='moth',ray=ride.kind==='ray',wyvern=ride.kind==='wyvern'
  const special=input.glide&&!input.dive
  const cinder=ride.kind==='cinder',ice=ride.kind==='frost',dark=ride.kind==='umbra'
  if(cinder){
    // Brake by opening both wrists. Only real airspeed lost to that brake
    // can be converted to a spring, never a stationary press or a dive.
    const braking=special&&!input.climb&&!ride.spring
    if(ride.braking&&!braking){
      ride.spring=input.dive?0:ride.charge*.88
      ride.charge=0
    }
    ride.braking=braking
    ride.spring=input.dive?0:max(0,(ride.spring||0)-dt)
  }
  if(ice){
    const frost=ride.charge||0
    ride.updraft=special&&!input.climb&&alt<45.8&&frost>(ride.updraft?0:.22)
    const glide=!input.climb&&!input.dive&&alt>2&&speed>6
    ride.charge=clamp(frost+dt*(ride.updraft?-.49:glide?.33:0),0,1)
  }
  if(dark){
    ride.charge=min(1,(ride.charge??1)+dt*.33)
    ride.slip=input.dive?0:max(0,(ride.slip||0)-dt)
    if(special&&input.tap&&ride.charge>=1){
      ride.charge=0
      ride.slip=.41
      ride.slipX=moving?dir.x:sin(ride.yaw)
      ride.slipZ=moving?dir.z:cos(ride.yaw)
      ride.slipSide=input.side
    }
    if(ride.slip){
      // Travel through the collision controller, keeping the original aim.
      const burst=12+14*sin(PI*ride.slip/.41)
      v.set(ride.slipX*burst,0,ride.slipZ*burst)
      return -max(0,alt-46)
    }
  }
  // Charge is earned by actually descending, or travelling close to the
  // water surface. Spending it is independent of the camera and frame rate.
  if(wyvern){
    const heat=ride.charge||0
    ride.ignite=special&&moving&&heat>(ride.ignite?0:.18)
    const earned=input.dive&&alt>3?clamp(-(ride.vertical||0),0,16)/21:0
    ride.charge=clamp(heat+dt*(earned-(ride.ignite?.56:0)),0,1)
  }
  if(ray){
    ride.skim=special&&!input.climb&&input.water&&input.y<4
    ride.vaultTime=max(0,(ride.vaultTime||0)-dt)
    if(input.climb&&(ride.charge||0)>.25&&alt<9){
      ride.vaultTime=.28+.52*ride.charge
      ride.charge=0
    }
    if(ride.vaultTime)ride.skim=false
    ride.charge=clamp((ride.charge||0)+dt*(ride.skim&&input.y<1.95&&speed>4?.66:-.032),0,1)
  }
  if(moth){
    ride.hover=special&&!input.climb&&!input.exhausted
    if(ride.hover){
      // Decouple facing from travel. The moth can back away or strafe
      // while keeping the same enemy in front of it.
      v.lerp(dir.clone().multiplyScalar(min(4.6,pace*.68)),1-Math.exp(-dt*8))
      return -max(0,alt-46)
    }
  }
  const agility=wyvern?.75:moth?1.6:ray?1.14:cinder?(ride.braking?2.35:1.22):ice?.87:1
  const limit=agility*lerp(3.65,1.68,smoothstep(speed,3,17))
  const yaw=face+clamp(delta*(1-Math.exp(-dt*5)),-limit*dt,limit*dt)
  const dive=input.dive?smoothstep(alt,1,7):0
  const thrust=ride.ignite?23:ride.skim?17:ride.spring?22:0
  const rate=wyvern?1.39+.81*dive:ray?1.28+.47*dive:moth?1.19+.37*dive:1.26+.63*dive
  const target=ride.braking?1.2:ride.spring&&!moving?thrust:moving?max(thrust,pace*rate)*(1-.38*smoothstep(abs(delta),.9,PI)):0
  const response=ride.braking?3.9:ride.spring?9:ride.ignite?5.4:wyvern?1.88:ray?2.25:moth?4:2.55
  const next=damp(speed,target,moving||ride.braking||ride.spring?response:input.glide?.42:1.55,dt)
  if(ride.braking)ride.charge=clamp((ride.charge||0)+max(0,speed-next)/14,0,1)
  v.set(sin(yaw)*next,0,cos(yaw)*next)
  const lift=1-smoothstep(alt,42,46),approach=smoothstep(alt,.25,3)
  if(ride.braking)return -1.08
  if(ride.updraft)return 10*lift
  if(ride.spring&&!input.climb)return 1.7*lift
  if(ride.skim)return clamp((1.15-input.y)*2.7,-5,4)
  if(ride.vaultTime&&!input.dive)return 14.5*lift
  if(input.climb&&!input.dive)return (moth?6.8:ray?4.6:wyvern?5.1:5.65)*lift-min(4,max(0,alt-46))
  if(ride.ignite)return .55*lift
  if(moth)return -1.52-7*dive
  if(wyvern)return -lerp(1.98,3.36,approach)-13*dive
  if(ray)return -lerp(1.46,special?.82:1.57,approach)-9.7*dive
  const sink=lerp(3.7,input.glide?1.15:2.15,smoothstep(next,1,9))
  return -lerp(1.85,sink,approach)-11*dive
}

// Shared by local mounts, network companions and wild Stormwing dives.
// Angles are in the beast's +Z forward frame. Positive yaw banks toward +X.
export function mountMotion(m,dt,yaw=m.yaw){
  const sky=skies[m.kind],fly=!!sky||m.kind==='heron',alt=m.mounted?m.clearance??m.lift:m.lift||0
  const flying=fly&&!m.dead&&(m.mounted?!!m.airborne:alt>.05)
  const f=m.motion??={yaw,turn:0,bank:0,pitch:0,air:0,climb:0,dive:0,boost:0,stroke:0,
    launchAge:9,landAge:9,landingForce:0,phase:0,drive:0,speed:0,vertical:0,alt:0,wasAir:false}
  const speed=min(24,m.speed||0)
  const dy=m.mounted?m.vertical||0:clamp((alt-f.alt)/max(dt,.001),-15,15)
  const turn=atan2(sin(yaw-f.yaw),cos(yaw-f.yaw))/max(.001,dt)
  f.dt=dt
  f.kind=m.kind
  f.turn=damp(f.turn,clamp(turn,-3,3),8,dt)
  f.speed=damp(f.speed,speed,7,dt)
  f.power=damp(f.power||0,flying&&(m.ignite||m.skim||m.hover||m.vaultTime||m.updraft||m.braking||m.spring||m.slip)?1:0,7,dt)
  f.spring=damp(f.spring||0,flying&&m.spring?1:0,9,dt)
  f.side=damp(f.side||0,m.side||0,8,dt)
  f.brake=damp(f.brake||0,clamp((f.speed-speed)/4,-1,1),8,dt)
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
  f.bank=damp(f.bank,-clamp(atan2(f.turn*f.speed,19)*(sky?.bank||1)+f.side*.27,-.66,.66)*lerp(.23,1,f.air),6,dt)
  const flare=flying?smoothstep(-dy,.3,2)*(1-smoothstep(alt,.3,3.8)):0
  f.pitch=damp(f.pitch,(m.kind==='moth'?.29:.47)*f.dive-.23*f.climb-.20*flare+.065*f.brake,6,dt)
  const power=max(f.climb,1-smoothstep(f.speed,1,8),abs(f.bank)*.75,flare,1-smoothstep(f.launchAge,.22,.75))
  f.drive=damp(f.drive,flying?power*(1-.82*f.dive):0,6,dt)
  const prev=f.phase
  const beat=sky?.beat?sky.beat*(1+.34*f.drive+.19*f.boost):.83+.54*f.drive+.16*f.boost
  f.phase=(prev+dt*beat*2*PI)%(2*PI)
  f.thump=flying&&f.drive>.28&&prev<PI&&f.phase>=PI
  // Long glides still need lift corrections. Keep their timing independent
  // of the wing cycle so the shoulders and rider can settle between strokes.
  const t=m.anim.time
  f.current=f.air*(1-.74*f.drive)*(.52*sin(2.3*t)+.31*sin(3.84*t+.8)+.17*sin(6.16*t))
  f.stroke=(m.kind==='moth'||m.kind==='ray'?f.air:f.drive)*sin(f.phase-.35)+.38*f.current
  f.flare=flare
  return f
}

// Bind to the torso while the model is still in its rest pose. A saddle
// tracks that point even through an interrupted crossfade or a hard bank.
const point=new T.Vector3(),q=new T.Quaternion(),invQ=new T.Quaternion(),rot=new T.Euler()
export function fitSeat(e){
  const b=e.body,t=e.t,z=(t.back||0)*e.h
  b.updateMatrixWorld(true)
  if(e.bones.Rider){
    const joint=e.bones.Rider.b,anchor=e.anchor=new T.Object3D()
    joint.add(anchor)
    // Translate along the saddle axes, before applying the neutral inverse
    // of the exported Blender frame. Preserve roll and pitch from then on.
    anchor.quaternion.copy(joint.getWorldQuaternion(q)).invert().multiply(b.quaternion)
    const dark=e.kind==='umbra'
    anchor.position.set(0,dark?.124:.074,dark?-.23:-.135).applyQuaternion(anchor.quaternion)
    e.seat=b.worldToLocal(anchor.getWorldPosition(point)).y
    return
  }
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
  e.seat+=stirrupFor(e.kind).pad
  const spine=e.bones.body?.b||e.bones.Core?.b||b.wrap
  const anchor=new T.Object3D()
  spine.add(anchor)
  anchor.position.copy(spine.worldToLocal(b.localToWorld(point.set(0,e.seat+.05,z))))
  anchor.quaternion.copy(spine.getWorldQuaternion(q)).invert().multiply(b.quaternion)
  e.anchor=anchor
}

export function placeSeat(e){
  const {anchor,tack,body:b}=e
  anchor.getWorldPosition(point)
  tack.position.copy(b.worldToLocal(point))
  // The neck stretches forward in flight. Keep the seat level relative
  // to the shoulders while the chest rotates underneath the rider.
  anchor.getWorldQuaternion(q).premultiply(invQ.copy(b.quaternion).invert())
  rot.setFromQuaternion(q.normalize(),'YXZ')
  // Measure the real chest and saddle travel, independently of forward
  // progress. Include ground slopes without feeding network teleports
  // or the entire climb velocity into the seated pose.
  const f=e.motion
  if(f?.dt>0){
    const dt=f.dt
    const y=tack.position.y
    const velocity=clamp((y-(f.lastY??y))/dt,-3,3)
    const sway=clamp((tack.position.x-(f.lastX??tack.position.x))/dt,-2,2)
    f.heave=damp(f.heave||0,velocity,14,dt)
    f.sway=damp(f.sway||0,sway,11,dt)
    f.lastY=y
    f.lastX=tack.position.x
    f.slope=damp(f.slope||0,e.anim.tilt,7,dt)
    f.crossSlope=damp(f.crossSlope||0,e.anim.roll,7,dt)
  }
  tack.rotation.set(clamp(rot.x*(e.t.fly?.16:.65),-.24,.24),clamp(rot.y,-.32,.32),clamp(rot.z,-.22,.22),'YXZ')
}

export function seatRider(e,root){
  if(!e.tack)return
  e.tack.getWorldPosition(root.position)
  e.tack.getWorldQuaternion(root.quaternion)
  root.position.add(point.set(0,seatLift,0).applyQuaternion(root.quaternion))
}
