import {MathUtils,Vector3} from 'three'
const {sin,cos,min,max,PI}=Math,{damp}=MathUtils
const offset=new Vector3()

// The original Mudtopia sampler is stateful. Sample once per actor, including
// previews, and transmit the real stroke to the rider and downwash emitters.
function dragon(m,f,dt,wind,strike){
  const n=m.anim,w=m.body.wrap,b=m.bones
  const flight=n.flight??={}
  // Settle the harness after a bank without damping the leading edge.
  const lateral=n.drift=damp(n.drift||0,f.turn,5.4,dt)
  flight.stride=n.phase
  flight.launchAge=f.launchAge
  flight.landAge=f.landAge
  flight.launch=f.launchAge===0
  flight.contact=f.landAge===0
  flight.landingForce=f.landingForce
  flight.alt=f.alt
  flight.climb=f.climb
  flight.dive=f.dive
  flight.flare=f.flare
  flight.turnRate=-f.turn
  flight.wingBrake=max(0,f.brake,m.kind==='cinder'?f.power*(1-f.spring):0)
  flight.boost=max(m.kind==='cinder'?f.spring:f.power,.32*f.boost)
  flight.volley=m.act?.a.shape==='rain'?wind:0
  flight.evasion=m.kind==='umbra'?f.power:0
  const frame=m.sampleDrake(dt,n.time,f.speed,+f.wasAir,f.bank,n.feed,
    max(wind*.53,strike,f.power*(m.kind==='wyvern'?.57:.12)),0,flight,false,n.hit)
  f.stroke=frame.stroke
  f.thump=frame.thump
  const hip=b.Root||b.Barrel
  for(const k in frame.angles)b[k]?.b.rotation.fromArray(frame.angles[k])
  hip.b.quaternion.premultiply(hip.base)
  for(const k in frame.offsets)if(b[k])b[k].b.position.copy(b[k].pos).add(offset.fromArray(frame.offsets[k]))
  for(const k in frame.scale)b[k]?.b.scale.fromArray(frame.scale[k])
  const cinder=m.kind==='cinder',dark=m.kind==='umbra',ice=m.kind==='frost'
  const action=cinder?f.spring:dark?f.side*f.power:ice?f.power:-f.power
  const impulse=n.impulse=damp(n.impulse||0,action,cinder?10:dark?13:5,dt)
  const travel=f.air*impulse
  b.Withers.b.rotation.z+=dark?.11*travel:.028*lateral
  b.Nape.b.rotation.x+=travel*(ice?-.09:cinder?.085:.042)
  b.Skull.b.rotation.y-=.061*lateral
  const lag=n.tipLag??=Array(7).fill(0)
  let trail=.036*lateral+.063*(action-impulse)*f.air
  for(let i=0;i<7;i++){
    trail=lag[i]=damp(lag[i],trail,ice?7:dark?13:9,dt)
    if(b['Tail'+i])b['Tail'+i].b.rotation.z+=trail
  }
  b.Nape.b.rotation.z-=.43*n.gaze
  b.Skull.b.rotation.z-=.55*n.gaze
  b.Neck.b.rotation.x+=.11*n.wary-.21*n.feed
  w.position.y=frame.bob*w.scale.y*(1-n.fall)
  // The outer actor already accounts for the flight vector and bank.
  w.rotation.set(-.32*(frame.pitch+f.pitch)+.055*n.hit,0,n.fall*1.56)
}

export function poseSky(m,f,dt,hit,wind,strike,joint){
  f.recoil=damp(f.recoil||0,strike-.6*wind,14,dt)
  if(m.sampleDrake)return dragon(m,f,dt,wind,strike)
  const n=m.anim,w=m.body.wrap,t=n.time,a=f.air,p=f.phase,ray=m.kind==='ray'
  const rest=1-a,alive=1-n.fall,breath=sin(2.1*t),pulse=wind*.72-strike
  const heave=n.heave=damp(n.heave||0,f.stroke,ray?5.5:9,dt)
  const wake=n.wake=damp(n.wake||0,f.turn+.77*f.side,ray?4:8,dt)
  const drift=f.turn+.77*f.side-wake
  const impact=f.landingForce*sin(min(PI,f.landAge*9))
  const stroke=heave*(ray?.126:.052)-.036*f.brake
  const float=rest*(ray?.48+.075*sin(t*2.5):.27+.048*breath)
  const sway=sin(1.85*t+.35*sin(t))*(.027+.04*rest)
  const idle=.022*breath+.06*pulse+.135*n.feed-.1*n.wary
  w.position.set(sway*alive,alive*(float+stroke-.105*impact+.03*pulse),-.08*pulse)
  w.rotation.set(idle+.07*n.hit+.16*hit+.036*f.stroke,.38*n.gaze,.032*f.turn+n.fall*1.73+.35*sway)
  for(const s of [-1,1]){
    const id=s>0?'L':'R',u=p+s*(.08+.16*f.bank)
    const ripple=.026*sin(3.1*t+s*.62)+.021*sin(5*t+s)
    const load=n['load'+id]=damp(n['load'+id]||0,a*(.21*s*wake+.11*drift),ray?4.1:7.6,dt)
    if(ray){
      // The fin bends down from the shoulder first. The tip holds its
      // previous camber until the wave has moved out along the membrane.
      const effort=.13+(.17+.12*f.climb-.12*f.power)*a
      const wave=sin(u+.14*sin(u))
      joint(m,'Fin'+id,.045*cos(u)*a,s*.08*f.dive,alive*s*(.115+effort*wave+.14*wind+.12*f.power)+.14*f.bank)
      joint(m,'Tip'+id,.035*cos(u-1.1),s*.052*f.dive,alive*s*(.28*sin(u-1.19-.28*load)+ripple+.1*f.power-.12*strike+.23*load)+.06*f.bank)
    }else{
      // The warden's local Y becomes the long axis in a riding posture.
      // Accelerate through the power stroke, feather on the way back.
      const cycle=cos(u+.31*sin(u))
      const arc=rest*(.48+.13*sin(2.7*t)+.19*n.wary)+a*(.11+(.62+.07*f.power)*cycle)
      joint(m,'Fin'+id,.056*sin(u)*a,alive*s*(arc+.15*wind-.22*strike)+.14*f.bank,s*(.105*breath+.18*f.dive))
      joint(m,'Tip'+id,.063*sin(u-.78)*a,alive*s*(.32*cos(u-.93+.24*load)*a+.15*rest+ripple-.14*load)+.08*f.bank,s*.05*f.dive)
    }
  }
  if(ray){
    joint(m,'Crown',-.48*f.pitch+.085*n.feed-.11*wind+.032*sin(t*1.86),.51*n.gaze,-.28*f.bank)
    n.sway=damp(n.sway||0,f.turn,4,dt)
    n.barb=damp(n.barb||0,n.sway,5,dt)
    joint(m,'Tail',.11*cos(p-.9)*a-.16*f.pitch,.23*sin(t*2.1)-.13*n.sway,.075*f.bank)
    joint(m,'Barb',.16*cos(p-1.8)*a+.32*wind,.4*sin(t*2.1-1.1)-.165*n.barb)
    n.fluke=damp(n.fluke||0,n.barb,6,dt)
    joint(m,'Fluke',.18*cos(p-2.45)*a+.084*sin(t*2.45),.24*sin(t*2.1-1.95)-.18*n.fluke,.13*f.bank)
  }else{
    joint(m,'Silk',.14*sin(p-.9)*a+.23*wind+.08*breath,.08*sin(t*2.2),.086*f.turn)
    // Lift the face toward the horizon in the new horizontal posture.
    joint(m,'Crown',-.59-.42*f.pitch+.22*n.feed-.091*n.wary+.045*sin(t*2.47),-.19*f.bank,-.56*n.gaze)
    for(const s of [-1,1]){
      const lag=sin(3.3*t+.45*s)
      joint(m,s>0?'FeelerL':'FeelerR',-.17*f.boost+.09*lag+.16*n.wary,
        s*.08*sin(2.8*t-.3*s),s*(.12*wind+.06*lag)-.072*drift+.04*wake)
    }
  }
}
