import {MathUtils} from 'three'
const {clamp,damp,smoothstep,lerp}=MathUtils
const {abs,atan2,cos,hypot,max,min,PI,sin}=Math

// Walk length (standing heights per cycle), top cadence in Hz, stance
// fraction at speed, clearance, body rise and phase bias. These reflect
// the fitted legs, including the shorter shins on the starter dragons.
const profiles={
  stag:       [.73,3.65,.235,.082,.039,.04],
  crab:       [.48,4.35,.34,.063,.012,.14],
  gator:      [.86,4.34,.25,.069,.03,.08],
  gatorking:  [.85,3.04,.32,.078,.039,.14],
  turtle:     [.69,2.12,.51,.07,.029,.22],
  hopper:     [.65,3.6,.225,.112,.117,.32],
  toad:       [.58,2.8,.29,.093,.085,.28],
  spiderling: [.82,4.62,.32,.105,.023,.07],
  spider:     [.87,3.24,.43,.102,.034,.11],
  heron:      [.71,3.32,.30,.101,.043,.0],
  imp:        [.87,3.85,.23,.095,.052,.0],
  ghoul:      [.91,3.12,.33,.088,.043,.055],
  archer:     [.96,3.14,.35,.113,.035,.0],
  brute:      [.87,2.56,.43,.096,.054,.014],
  golem:      [.86,2.21,.5,.088,.047,.023],
  cultist:    [1.01,3.18,.35,.114,.045,.0],
  gargoyle:   [1.04,3.07,.31,.12,.053,.0],
  witch:      [.87,2.93,.42,.091,.03,.025],
  colossus:   [.77,1.88,.5,.079,.061,.03],
  cinder:     [.92,3.25,.32,.115,.048,.11],
  frost:      [.76,2.92,.35,.103,.041,.13],
  umbra:      [.79,3.4,.29,.095,.046,.067],
  wyvern:     [.8,2.98,.31,.109,.052,.095]
}
export function startGait(m){
  const p=profiles[m.kind]
  if(!p)return
  const [length,hz,duty,lift,bob,delay]=p
  m.gait={length,hz,duty,lift,bob,delay,cycle:.31,pace:0,rate:0,rest:1,
    speed:0,vx:0,vz:0,spin:0,lastYaw:0,x:0,z:0,ready:false,weight:0}
}

// Travel advances the stride. Turning in place also consumes a step.
// A blocked creature settles even if its AI is still asking it to run.
export function stride(m,dt,ground){
  const g=m.gait,f=m.motion,n=m.anim
  if(!g||!dt)return
  const x=m.pos.x,z=m.pos.z,h=m.h
  const dx=x-g.x,dz=z-g.z
  const angle=atan2(sin(f.yaw-g.lastYaw),cos(f.yaw-g.lastYaw))
  const jump=!g.ready||hypot(dx,dz)>max(1.1*h,dt*25)||abs(angle)>1.25
  g.x=x;g.z=z;g.lastYaw=f.yaw;g.ready=true
  if(jump)for(const l of m.feet||[])l.active=false
  const vx=ground&&!jump?dx/dt:sin(f.yaw)*f.speed
  const vz=ground&&!jump?dz/dt:cos(f.yaw)*f.speed
  const spin=jump?0:clamp(angle/dt,-6,6)
  const travel=hypot(vx,vz)/h
  const speed=hypot(travel,spin*(m.bones.Hips?.18:.39))
  g.vx=damp(g.vx,vx,24,dt)
  g.vz=damp(g.vz,vz,24,dt)
  g.spin=damp(g.spin,spin,19,dt)
  g.speed=damp(g.speed,speed,15,dt)
  g.fast=damp(g.fast||0,smoothstep(g.speed,g.length*.91,g.length*2.85),9,dt)
  // Lengthen the reach before shortening contact time. A slow shuffle
  // uses short steps rather than a slowed-down, fully extended sprint.
  const moving=speed>.018&&!m.dead
  const rate=min(g.hz,.63+speed/g.length*.86)
  // A standing foot is already underneath the hip, halfway through a
  // support interval. Starting at touchdown overextends the first step.
  if(moving&&g.rest>.72)g.cycle=.31
  g.rest=moving?0:g.rest+dt
  g.rate=moving?rate:0
  g.pace=damp(g.pace,moving?smoothstep(g.speed,.015,g.length*.72):0,12,dt)
  g.cycle+=g.rate*dt
  g.stance=lerp(.625,g.duty,g.fast)
  const phase=g.cycle*2*PI
  if(!m.dead)n.phase=phase
  f.groundPace=g.pace*(1-f.air)*(1-n.swim)
  f.stride=-cos(2*phase-2*PI*g.stance)*f.groundPace
  f.stepRoll=sin(phase+.33)*f.groundPace
  f.contact=null
}

export function legPhase(m,l){
  const g=m.gait,k=m.kind
  const right=l.side<0?1:0
  let lag=right*.5
  if(m.bones.Hips)lag+=right*g.delay
  else if(k==='crab'||m.bones.hip0)lag+=l.pair*(.5+g.delay)
  else if(k==='hopper'||k==='toad'){
    // Fold both hocks together at a bound. Palms touch down before heels.
    lag=lag*(1-g.fast)+(l.pair?g.delay:0)
  }else if(k!=='heron'){
    const bound=k==='stag'?g.fast:0
    lag*=1-.76*bound
    if(l.pair)lag+=.5+g.delay*(1-g.fast)-.09*bound
  }
  const cycle=g.cycle-lag
  return cycle-Math.floor(cycle)
}


// Keep the chest and pelvis travelling with the supporting feet. A heavy
// step drops into the ground. In a bound the hind feet launch both hips.
export function balance(m,mark){
  const {gait:g,anim:n,motion:f,body:b,bones}=m
  const walk=f.groundPace*(1-n.fall)
  const hop=!!bones.frontL,heavy=m.kind==='golem'||m.kind==='colossus'
  const weight=walk*(1-smoothstep(abs(f.reaction),.01,.32))
  const cycle=g.cycle*PI*2,shift=sin(cycle-.4)
  const beat=hop?-cos(cycle-PI*g.stance):f.stride
  const vertical=g.bob*(.43*beat*(1+g.fast)-.38)
  const pelvis=bones.Hips||bones.body
  if(pelvis&&weight>.001){
    mark(m,pelvis)
    // Retain authored lunges and takeoffs. Replace the in-place translation
    // in the walk clip, whose travel differs from the gameplay stride.
    const mix=weight*(m.act?.a?.leap?.14:.96)
    pelvis.b.position.lerp(pelvis.pos,mix)
    b.wrap.position.y+=m.h*weight*(hop?.62*vertical+.016:vertical)
    b.wrap.position.x+=m.h*weight*shift*(heavy?.023:bones.Hips?.016:.011)
    b.wrap.rotation.z+=weight*shift*(heavy?.046:hop?.019:.026)
    if(hop)b.wrap.rotation.x+=weight*(.088*sin(cycle-.53)+.043*beat)
  }
}
