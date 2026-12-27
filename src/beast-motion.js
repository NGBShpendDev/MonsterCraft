import * as T from 'three'
import {mountMotion,fitSeat} from './flight.js'
import {poseSky} from './sky-motion.js'
import {detailSkin,bindSky} from './sky-rig.js'
import {rigGator} from './beast-rig.js'
const {sin,cos,atan2,abs,min,max,PI}=Math,{damp,clamp,smoothstep,lerp}=T.MathUtils
const rot=new T.Euler(),q=new T.Quaternion()
export function prepareBeast(raw,kind){
  if(kind==='gator')rigGator(raw)
}
export function bindBeast(m){
  const b=m.body
  m.bones={}
  b.body.traverse(o=>{
    if(m.s.sky&&o.isMesh)detailSkin(o,m.kind)
    if(o.isBone)m.bones[o.name]={b:o,base:o.quaternion.clone(),pos:o.position.clone()}
  })
  if(m.s.sky)bindSky(m)
  m.anim={phase:0,time:(m.id%79)*.413,run:0,gaze:0,feed:0,wary:0,hit:0,fall:0,tilt:0,roll:0,previous:[]}
  if(m.t?.ride)fitSeat(m)
}

// Return the joints to the mixer's result before applying the next sample.
// Three skips writes for constant tracks, including several leg rotations.
function restore(m){
  for(const o of m.anim.previous){o.b.quaternion.copy(o.base);o.modified=false}
  m.anim.previous.length=0
  if(m.kind==='heron'){
    for(const side of ['L','R'])m.bones['wing'+side].b.scale.setScalar(1)
  }
}
function joint(m,k,x=0,y=0,z=0,weight=1,absolute=false){
  const o=m.bones[k]
  if(!o)return
  if(!o.modified){o.base.copy(o.b.quaternion);o.modified=true;m.anim.previous.push(o)}
  q.setFromEuler(rot.set(x,y,z))
  if(absolute)o.b.quaternion.slerp(q,weight)
  else o.b.quaternion.multiply(q)
}

function groundGait(m,f,a){
  const {phase:p,run:r,time:t,feed,wary,hit,fall}=m.anim
  const w=m.body.wrap,stag=m.s.proc==='stag',crab=m.s.proc==='crab'
  const stride=sin(p),beat=cos(2*p),breath=sin(t*1.92)*.008
  const swim=m.anim.swim,fast=smoothstep(f.speed,3.8,9)
  const push=a*.33-hit*.1,land=f.landingForce*sin(min(PI,f.landAge*10))
  w.rotation.set(push+.024*beat*r+.04*land-.075*wary,.035*stride*r,.032*stride*r+fall*2.48)
  w.position.set(.012*m.h*stride*r,m.h*(breath+.016*(1-beat)*r+.42*fall-.025*land),a*m.h*.3)
  if(stag){
    for(const s of [1,-1])for(const i of [0,1]){
      const side=(s>0?'L':'R')+i
      // Diagonal pairs at a trot become a trailing hind pair at a gallop.
      const u=p+(s<0?PI-fast*2.34:0)+i*(PI+.18-fast*.75)
      const lift=max(0,cos(u)),extend=sin(u)
      joint(m,'Leg'+side,r*((.46+.26*fast)*extend+.26*lift)+.09*land,0,s*.025*r)
      joint(m,'Knee'+side,-(.68+.21*fast)*lift*r-.17*land)
    }
    joint(m,'Neck',.05*sin(t*1.3)+a*.83+feed*.85-.22*wary+.082*beat*r,m.anim.gaze,.08*f.turn)
  }else if(crab){
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      for(let i=0;i<4;i++){
        const u=p+i*1.63+(s>0?PI:0)
        joint(m,'Leg'+side+i,.18*sin(u)*r,s*.27*cos(u)*r,s*.29*max(0,sin(u))*r)
      }
      const swipe=.11*sin(t*2+s*.71)+a+.23*wary-.17*feed
      joint(m,'Arm'+side,-.13*feed,s*swipe,-s*swipe*.68)
      joint(m,'Claw'+side,0,s*(.19+.15*sin(t*3.4+s)+.23*wary))
    }
  }else{
    for(const s of [1,-1])for(const i of [0,1]){
      const u=p+(s<0?PI:0)+i*PI
      joint(m,'Leg'+(s>0?'L':'R')+i,r*(.62*sin(u)+.32*max(0,cos(u)))*(1-swim)+swim*.72,0,s*.21*r*max(0,cos(u)))
    }
    joint(m,'head',.055*sin(t)+feed*.39-wary*.16+a*.42,m.anim.gaze-.1*stride*r)
  }
}

function wings(m,f,a){
  if(f.air<.001)return
  // The wrist trails the shoulder on a downstroke, then folds back as
  // the wing recovers. A glide retains small asymmetric feather corrections.
  const {phase:p,drive:d,air:w,bank,climb,dive,flare}=f
  const t=m.anim.time,stroke=cos(p+.23*sin(p)),brake=flare*.18
  joint(m,'body',.48-.08*climb+.09*dive+.068*f.stroke+.10*a,0,.025*sin(p)*d,w,true)
  joint(m,'neck0',.54+.11*dive+.04*sin(p-.8)*d+.3*a,-.18*bank,0,w,true)
  joint(m,'neck1',-.54-.14*dive-.052*sin(p-1.35)*d+.20*a,-.14*bank,0,w,true)
  joint(m,'head',-.50-f.pitch*.7-.09*a,-.95-.12*bank,-.1-.56*bank,w,true)
  for(const s of [1,-1]){
    const side=s===1?'L':'R',flutter=.026*sin(t*3.3+s)+.014*sin(t*7.4+s)
    const sweep=.12+.19*dive+.12*d*sin(p-.42)-brake
    const flap=-.19+.58*stroke*d+.10*climb+brake+flutter+.072*f.current
    joint(m,'wing'+side,-.19+.15*d*sin(p),s*sweep,s*flap-.16*bank,w,true)
    joint(m,'tip'+side,.08*sin(p-.4)*d,s*(.11+.35*dive+.24*d*max(0,-sin(p))),s*(-.03+.42*cos(p-1.17)*d+1.6*flutter-.055*f.current),w,true)
    m.bones['wing'+side].b.scale.x=1+w*(.59-.18*dive)
    const tuck=w*(1-.78*flare)
    joint(m,'thigh'+side,.83+.07*sin(p-.5+s*.3)*d+.12*dive,0,-s*.08-.06*bank,tuck,true)
    joint(m,'shin'+side,.33+.10*sin(p-1.12)*d,0,0,tuck,true)
    joint(m,'foot'+side,-.31+.09*cos(p-.6)*d+.15*dive+.05*f.current,0,s*.05,tuck,true)
  }
}

export function animateBeast(m,dt,normal,focus,mood=-1){
  const b=m.body,n=m.anim,s=m.s
  restore(m)
  // AI may switch targets in one tick. Turn the model along the short
  // arc, keeping hit shapes and the mounted steering simulation unchanged.
  let yaw=m.yaw
  if(m.motion&&!m.mounted){
    const change=atan2(sin(yaw-m.motion.yaw),cos(yaw-m.motion.yaw))
    const rate=m.act?15:m.boss?5.5:9
    yaw=m.motion.yaw+clamp(change*(1-Math.exp(-dt*16)),-dt*rate,dt*rate)
  }
  const f=mountMotion(m,dt,yaw),k=m.act,rate=k?.rate||1
  n.time+=dt
  const t=n.time,run=smoothstep(f.speed,.08,s.walk*1.14)*(m.dead?0:1)
  n.run=damp(n.run,run,10,dt)
  n.swim=damp(n.swim||0,m.pos.y<-.14&&m.kind==='gator'?1:0,6,dt)
  n.phase+=dt*clamp(1.2+f.speed*(s.proc==='stag'?2.42:3.6)/Math.sqrt(m.h),1,17)
  f.stride=n.run*(1-f.air)*cos(2*n.phase-.68)
  n.hit=damp(n.hit,m.hurtT>0?1:0,14,dt)
  n.fall=damp(n.fall,m.dead?1:0,4,dt)
  m.care=max(0,(m.care||0)-dt)
  const feeding=m.state==='bait'||m.state==='calm'||m.care>0&&!m.mounted&&!m.act&&!run
  n.feed=damp(n.feed,feeding&&mood<1?.8+.13*sin(t*4.8):s.proc==='stag'&&m.state==='idle'&&!run?.52*smoothstep(sin(t*.75),.25,.8):0,5,dt)
  n.wary=damp(n.wary,mood===1?.6:mood===2?1:0,12,dt)
  let gaze=.23*sin(t*.74)+.08*sin(t*2.13)
  if(focus){
    const dx=focus.x-m.pos.x,dz=focus.z-m.pos.z
    if(dx*dx+dz*dz<144){
      const angle=atan2(dx,dz)-yaw
      gaze=clamp(atan2(sin(angle),cos(angle)),-.48,.48)
    }
  }
  n.gaze=damp(n.gaze,m.dead?0:gaze*(1-n.run*.84)+f.turn*.06,5,dt)
  // Filter ground normals and rotate a flying body around the chest.
  const c=cos(yaw),sine=sin(yaw)
  const slope=(s.rig||m.kind==='witch'||m.kind==='cultist'?.25:.85)*(1-f.air)*(1-n.swim)
  n.tilt=damp(n.tilt,clamp(atan2(normal.x*sine+normal.z*c,normal.y)*slope,-.4,.4),11,dt)
  n.roll=damp(n.roll,clamp(-atan2(normal.x*c-normal.z*sine,normal.y)*slope,-.35,.35),11,dt)
  b.rotation.set(n.tilt+f.pitch,yaw,n.roll+f.bank,'YXZ')
  if(f.air>.001){
    const pivot=.56*m.h*f.air
    b.position.sub(pivotOffset.set(0,pivot,0).applyQuaternion(b.quaternion))
    b.position.y+=pivot+.017*m.h*f.current
  }

  const u=k?k.t/k.a.wind:0
  const attack=k?.a,anticipate=smoothstep(u,.03,.64)*(1-smoothstep(u,.64,.95))
  const strike=smoothstep(u,.63,1.03)*(1-smoothstep(u,1.03,1.55))
  const a=.8*strike-.38*anticipate
  if(s.sky)poseSky(m,f,dt,a,anticipate,strike,joint)
  else if(s.proc)groundGait(m,f,a)
  else{
    const has=x=>b.clips.includes(x)
    let clip='idle',pace=1
    if(m.dead)clip='death'
    else if(f.wasAir) {clip='fly';pace=.9*(.83+.54*f.drive+.16*f.boost)}
    else if(k){
      clip=has(attack.clip)?attack.clip:'attack'
      pace=(b.durations[clip]||1)*.5*rate/(u<1?attack.wind:max(.4,(k.end||attack.end)-attack.wind))
    }else if(m.hurtT>0&&!m.boss||m.downNow)clip='hit'
    else if(m.state==='roar')clip=has('special')?'special':'attack'
    else if(f.speed>.25){
      clip=f.speed>s.walk*2&&has('run')?'run':'walk'
      pace=clamp(f.speed/(clip==='run'?m.h*2.2:m.h*.85),.6,2.2)*(m.state==='limp'?.7:1)
    }
    b.animate?.(clip,dt,pace)
    if(m.dead&&m.kind==='heron')b.wrap.position.y=0
    if(!m.dead){
      const neck=m.bones.neck0?'neck0':m.bones.neck?'neck':m.bones.Head?'Head':'head'
      joint(m,neck,n.feed*.30-n.wary*.18+.021*sin(t*1.9),n.gaze*.65,0)
      const breath=.012*sin(t*(m.boss?1.53:2.2))
      joint(m,m.bones.body?'body':'Spine',breath+n.feed*.11-n.wary*.09-.067*anticipate,.022*sin(t*.88),-.028*f.turn)
      // Spread a reaction through the joints available on each animal.
      // Eyes lead on a long neck. A spider feels ahead with its front feet.
      if(m.bones.jaw)joint(m,'jaw',.018*(1+sin(t*2.4))+.18*n.feed*(.5+.5*sin(t*9))+.14*n.wary,0,0)
      if(m.bones.neck2){
        joint(m,'neck1',.042*sin(t*1.8-.64),.26*n.gaze+.04*sin(t*2),.064*f.turn)
        joint(m,'neck2',.042*sin(t*1.8-1.2),.13*n.gaze,-.04*f.turn)
        joint(m,'head',-.032*sin(t*1.8-1.4),.12*n.gaze,0)
      }
      if(m.bones.belly){
        joint(m,'belly',breath*2+.085*n.wary,.036*n.gaze,.025*sin(t*2.2))
        for(const s of [-1,1]){
          const side=s>0?'L':'R'
          joint(m,'front'+side,.14*n.feed+.10*n.wary,s*.083*n.wary,-s*.055*f.turn)
          joint(m,'back'+side,.085*anticipate+.04*n.wary,s*.12*n.wary,0)
        }
      }
      if(m.bones.hip0){
        for(let i=0;i<8;i++){
          const s=i<4?1:-1
          const feel=(1-n.run)*(.04*sin(t*3.9+i*1.72)+.16*n.wary)
          joint(m,'hip'+i,0,.035*f.turn+s*.04*n.gaze,s*feel)
          joint(m,'shin'+i,0,0,-s*(feel+.09*anticipate))
        }
      }
      if(m.kind==='heron'){
        // Suppress the baked flapping bob when the wings are gliding.
        const spine=m.bones.body
        b.wrap.position.y=(spine.pos.y+.35-spine.b.position.y)*b.wrap.scale.y*f.air*(1-f.drive)
        if(m.mounted)joint(m,'neck0',.24*(1-f.air),0,0)
        wings(m,f,a)
      }
    }
  }
  // Add a short damped impulse on top of this frame's mixer and gait.
  // Rotate in the victim's frame. AI, hit boxes and saddle anchors are untouched.
  const kick=m.recoil
  if(kick){
    kick.age+=dt
    if(kick.age>.5||m.mounted||m.dead)m.recoil=null
    else{
      const u=kick.age,hit=kick.power*sin(22*u)*Math.exp(-8*u)
      const fore=(kick.dx*sine+kick.dz*c)*hit,side=(kick.dx*c-kick.dz*sine)*hit
      b.rotation.x+=fore*.31;b.rotation.z-=side*.35
      b.position.y-=abs(hit)*min(.17,.13*m.h)
      const neck=m.bones.neck0?'neck0':m.bones.Neck?'Neck':m.bones.Head?'Head':'head'
      joint(m,neck,.4*fore,.46*side,-.25*side)
      joint(m,m.bones.body?'body':'Spine',.21*fore,-.17*side,-.16*side)
      if(kick.broken)joint(m,'jaw',.46*abs(hit))
    }
  }
  if(m.bones.tail0&&!m.dead){
    const wave=m.kind==='gator'?.19:.085
    for(let i=0;i<7&&m.bones['tail'+i];i++){
      joint(m,'tail'+i,.014*sin(t*1.7-i*.4),wave*n.run*sin(n.phase-i*.7)+.044*sin(t*1.6-i*.52)+f.turn*.058,0)
    }
  }
}
const pivotOffset=new T.Vector3()
