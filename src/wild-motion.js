import {MathUtils,Vector3,Quaternion,Matrix4} from 'three'
const {sin,cos,max,min,hypot,atan2,PI}=Math,{damp,clamp}=MathUtils

// Follow-through is a series of damped joints, not a single rotation of
// the whole mesh. Saved state belongs to this actor, including in menus.
function follow(n,key,target,rate,dt){
  return n[key]=damp(n[key]||0,target,rate,dt)
}

export function sovereign(m,dt,prep,strike,joint){
  const n=m.anim,f=m.motion,w=m.body.wrap,t=n.time
  const alive=1-n.fall
  const charge=follow(n,'charge',prep,13,dt)
  const effort=follow(n,'effort',.28+.36*n.run+.36*charge,5,dt)
  n.beat=(n.beat||0)+dt*(3.8+2.3*effort+1.25*strike)
  const p=n.beat+.21*sin(n.beat)
  const yaw=follow(n,'yawFollow',f.turn,6,dt)
  const fold=follow(n,'fold',charge+.29*(1-n.run),4.8,dt)
  const settle=follow(n,'chest',sin(p-.3)*effort,7,dt)
  const recoil=follow(n,'recoil',strike,11,dt)
  const lift=alive*(.032+.08*n.run+.047*effort*sin(p-1.37)+.036*charge)
  w.position.set(m.h*.014*sin(t*1.29)*alive,m.h*(lift+.34*n.fall),m.h*(.064*recoil-.048*charge))
  w.rotation.set(.14*n.run+.24*recoil-.16*charge+.17*n.hit+.053*settle,.026*sin(t)-.05*yaw,1.6*n.fall-.083*yaw)
  joint(m,'Head',-.11*n.run+.035*sin(t*2.39)-.18*recoil,n.gaze,.046*f.turn)
  joint(m,'jaw',.053*(1+sin(t*3))+.19*charge+.3*recoil)
  for(const s of [1,-1]){
    const side=s>0?'L':'R',u=p+.16*s*f.turn
    const sweep=.18+.22*charge-.17*strike
    joint(m,'Arm'+side,.12*effort*sin(u),s*sweep,s*alive*(.13+.56*effort*cos(u))+.08*f.turn-s*.53*n.fall)
    joint(m,'Tip'+side,.075*sin(u-.68),s*(.16+.28*strike),s*(.3*effort*cos(u-.74)-.18-.48*n.fall))
    const drag=follow(n,'drag'+side,cos(u-1.03)*effort+.25*s*yaw,8,dt)
    joint(m,'web'+side,.084*sin(u-1.3)+.096*drag,s*(.14+.19*fold),s*(.31*drag-.14-.17*fold))
    const swipe=strike*(s>0?.96:.47)-.64*charge
    joint(m,'Claw'+side,-swipe+.082*sin(t*2.3+s),-s*swipe*.29,s*(.11+.46*charge-.24*strike))
    joint(m,'wrist'+side,-.33*recoil+.14*sin(t*2.4+s),s*.24*charge,s*.16*recoil)
    joint(m,'Knee'+side,.26*n.run+.14*sin(p-.8+s)*effort+.13*charge,0,s*(.068+.05*recoil))
    joint(m,'foot'+side,.24*n.run+.087*sin(p-1.76+s)+.092*settle,s*.082+.045*yaw)
  }
}

// Aim in the rig's forward direction. Retain the twist of the original
// joints and the grip on the slanted bow when drawing it upright.
export function fitBow(m){
  const b=m.body
  b.updateMatrixWorld(true)
  const frame=b.getWorldQuaternion(new Quaternion()).invert()
  const rest=name=>m.bones[name].b.getWorldQuaternion(new Quaternion()).premultiply(frame)
  const point=name=>b.worldToLocal(m.bones[name].b.getWorldPosition(new Vector3()))
  const aim=(a,b,x,y,z)=>{
    const from=point(b).sub(point(a)).normalize(),to=new Vector3(x,y,z).normalize()
    return new Quaternion().setFromUnitVectors(from,to).multiply(rest(a))
  }
  const axis=new Vector3(.405,.333,-.74).normalize()
  const side=new Vector3().crossVectors(axis,new Vector3(-.032,-.055,-.006)).normalize()
  const front=new Vector3().crossVectors(side,axis)
  const bow=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,axis,front)).invert()
  m.drawPose={
    RightArm:aim('RightArm','RightForeArm',.01,-.05,.16),
    RightForeArm:aim('RightForeArm','RightHand',.05,.03,.128),
    RightHand:bow.multiply(rest('RightHand')),
    LeftArm:aim('LeftArm','LeftForeArm',.106,.002,-.092),
    LeftForeArm:aim('LeftForeArm','LeftHand',-.133,-.037,.086)
  }
}
const target=new Quaternion(),world=new Quaternion(),inverse=new Quaternion()
function drawBow(m,n,dt,joint){
  const u=m.act?.a.id==='shot'?m.act.t/m.act.a.wind:0
  const amount=follow(n,'aim',MathUtils.smoothstep(u,.01,.57)*(1-MathUtils.smoothstep(u,1.03,1.44)),17,dt)
  if(amount<.001)return
  m.body.updateMatrixWorld(true)
  m.body.getWorldQuaternion(world)
  for(const [key,pose] of Object.entries(m.drawPose)){
    const o=m.bones[key].b
    o.parent.getWorldQuaternion(inverse).invert()
    target.copy(pose).premultiply(world).premultiply(inverse)
    joint(m,key,target,0,0,amount,true)
    o.updateWorldMatrix(false,true)
  }
}

function biped(m,n,dt,j,prep,strike){
  const {time:t,run:r,phase:p,gaze,hit,wary}=n
  const kind=m.kind,f=m.motion
  const brute=kind==='brute',stone=kind==='golem',tree=kind==='colossus'
  const ghoul=kind==='ghoul',imp=kind==='imp',gargoyle=kind==='gargoyle'
  const archer=kind==='archer',witch=kind==='witch'
  const heavy=brute||stone||tree,flier=imp||gargoyle
  const draw=follow(n,'draw',max(prep,.36*strike),archer?12:8,dt)
  const release=follow(n,'release',strike,heavy?7:16,dt)
  const settle=follow(n,'settle',release,heavy?4:9,dt)
  const lead=follow(n,'lead',gaze+.036*f.turn,13,dt)
  const shift=follow(n,'shift',lead,heavy?3.4:6.7,dt)
  const breath=sin(t*(heavy?1.57:imp?3.24:2.14)+.27*sin(t*.73))
  const sway=.42*sin(t*1.21)+.58*sin(t*.79+.28)
  const lurch=ghoul?.071*sin(p+.66*sin(p))*r:0
  const load=heavy?.085*draw-.056*release:0
  // Transfer weight across the pelvis and keep the eyes on the target
  // while the shoulders turn into a swing.
  j('Hips',.018*breath-load,.08*shift,.019*sway*(1-r)+lurch)
  j('Spine02',.02*breath+load-.055*hit,.12*shift,.032*f.turn-lurch*.52)
  j('Spine01',.026*breath-.035*settle,.18*shift-.12*draw,.013*sway)
  j('Spine',.045*release-.037*draw,.18*lead+.09*draw-.17*release,-.045*f.turn)
  j('neck',-.026*breath+.048*wary,.22*lead,.022*sway)
  j('Head',-.033*breath+.021*sin(t*2.85)+.06*hit,.37*lead+.21*(lead-shift),-.033*f.turn)
  if(heavy){
    m.body.wrap.position.y=m.h*(-.026*draw-.017*settle+.006*breath)
    j('Spine',brute?.12*release-.12*draw:stone?.095*settle:.084*release,brute?-.21*strike:.074*draw,tree?.042*sway:0)
  }else if(archer){
    j('Spine',-.064*draw,-.38*draw+.16*release)
    j('Head',.093*draw,.3*draw-.1*release,.11*draw)
    j('RightHand',-.093*release)
  }else if(ghoul){
    j('Spine',.092+.044*sin(t*2.87)+.073*draw,-.15*release,.066*sin(p)*r)
    j('Head',-.082+.057*sin(t*3.1),.055*sin(t*1.7),.083+.054*sin(t*2.12))
  }else if(witch||kind==='cultist'){
    const spell=m.act?.a.shape!=='cone'
    j('Spine',-.1*draw+.13*release,(witch?.15:-.2)*draw,.037*sway)
    j('Head',.12*draw-.072*release,.16*draw)
    j('LeftArm',(spell?.43:.11)*draw+.058*breath,.18*draw,-.32*draw)
    j('LeftHand',.18*sin(t*3.9)*draw,.29*release,.13*sway)
  }
  if(flier)j('Spine',.12*release-.15*draw,-.18*release+.2*draw)
  for(const s of [1,-1]){
    const side=s>0?'Left':'Right',swing=sin(p+s*.44)
    const trail=.035*sin(t*2.21+s)+.042*swing*r
    j(side+'Shoulder',trail-.045*hit,s*.04*breath,s*(.021*breath+.046*wary))
    j(side+'Hand',.055*sin(2.14*t+s)+.085*(release-settle),s*.043*sway)
    if(heavy){
      const raise=tree?.21:brute&&s<0?.31:.135
      j(side+'Arm',raise*draw-.13*release,s*.15*draw,-s*(.09*draw+.032*breath))
      j(side+'ForeArm',.09*draw-.085*settle,.036*s*sway)
    }else if(ghoul)j(side+'Arm',s*.14*trail+.16*release,.045*sin(2*t+s),s*(.065+.032*swing))
    if(flier){
      const reach=s>0?release:.51*release
      j(side+'Arm',.69*reach-.41*draw,-s*(.36*draw-.14*reach),s*(.56*draw-.22*settle))
      j(side+'Hand',-.41*reach,.17*s*draw)
      const u=t*(imp?5.6:2.58)+s*.3
      j('membrane'+side,.047*sin(u),s*(.04+.16*draw-.09*settle),s*(.065*sin(u-.82)+.11*r+.18*draw-.15*release))
      j(side+'ForeArm',.18*strike-.066*draw,s*.16*wary)
    }
  }
}

export function wildMotion(m,dt,prep,strike,joint,surface){
  const n=m.anim,f=m.motion,k=m.kind
  const {phase:p,run:r,time:t,wary,feed,gaze,hit,swim}=n
  const j=(id,x=0,y=0,z=0)=>joint(m,id,x,y,z)
  if(m.bones.Hips){
    biped(m,n,dt,j,prep,strike)
    if(k==='archer')drawBow(m,n,dt,joint)
    return
  }
  const breath=sin(2.22*t+.33*sin(.84*t))
  const lean=follow(n,'lean',f.turn,5,dt)
  // Paddling has its own clock. A drifting swimmer still has to tread.
  const stroke=n.paddle=(n.paddle||0)+swim*dt*(2.2+min(5,f.speed*1.17))
  if(swim>.001){
    m.body.wrap.rotation.x+=swim*(.033*sin(stroke-.77)-.04*r)
    m.body.wrap.position.y+=swim*m.h*.012*sin(stroke-1.18)
  }
  if(k==='stag'){
    const sniff=feed*(.57+.43*sin(t*7.4))
    j('poll',-.24*feed-.1*wary+.048*sin(p-.84)*r+.081*sniff,.51*gaze-.05*lean,-.046*lean)
    j('muzzle',.115*sniff+.015*(1+breath))
    j('brush',.09*breath-.31*wary-.2*r,.25*sin(t*3.5)+.14*lean)
  }else if(k==='crab'){
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      if(swim>.001)for(let i=0;i<4;i++){
        const id=side+i,beat=stroke-.78*i+s*.31
        joint(m,'Leg'+id,.29*sin(beat),s*(.18+.26*cos(beat)),s*.24,swim,true)
        joint(m,'shin'+id,.15*cos(beat-.74),0,s*(.22*sin(beat-.8)-.14),swim,true)
      }
      j('pinch'+side,.054*sin(4.3*t+s),s*(.064*feed+.06*prep),s*(.072+.058*sin(t*3.2+s)+.18*prep-.15*strike))
    }
  }else if(k==='gator'||k==='gatorking'||k==='turtle'){
    const shell=k==='turtle',young=k==='gator'
    const focus=follow(n,'headFollow',gaze,shell?4:10,dt)
    j('head',.034*breath+.105*feed-.15*prep+.135*strike,shell?.3*focus:.36*focus-.09*lean,-.035*lean)
    j('jaw',(.018+.05*feed)*(1+sin(t*6.7))+.21*prep-.12*strike)
    if(shell)j('neck',.09*prep-.13*strike+.024*sin(t*1.6),.08*focus-.029*lean)
    const tail=n.tailLag??=[0,0,0,0,0]
    let yaw=f.turn
    for(let i=0;i<(shell?4:5);i++){
      yaw=tail[i]=damp(tail[i],yaw,young?13:8,dt)
      const step=sin(p-.79*i),wave=sin(t*(young?5.3:3.82)-.86*i)
      const swimBeat=.206*swim*wave
      j(i===4?'rudder':'tail'+i,.023*sin(t*2.19-.62*i),
        (shell?.53:1)*(.032*sin(t*1.8-.72*i)+(.044+.026*young)*r*step+swimBeat+.052*yaw))
    }
    for(const s of [-1,1])for(const pair of ['F','B']){
      const side=pair+(s>0?'L':'R'),u=p+(s>0?PI:0)+(pair==='F'?0:PI)
      j('paw'+side,.17*r*sin(u-.53)+.24*swim,.087*s*swim)
      if(swim>.001){
        joint(m,'up'+side,.54+.22*sin(u),s*.57,s*.2,swim,true)
        joint(m,'lo'+side,-.45+.14*cos(u),s*.11,0,swim,true)
      }
    }
  }else if(k==='toad'||k==='hopper'){
    const frog=k==='hopper',jump=m.act?.a.leap?prep:0
    const gulp=.5+.5*sin(t*(frog?4.6:2.86)+.48*sin(t))
    j('face',.095*feed-.14*prep+.11*strike-.056*gulp,.54*gaze,-.052*lean)
    j('croak',.066*gulp+.22*prep+.11*strike+.11*feed)
    j('belly',.062*gulp-.08*jump,.058*lean,.036*sin(t*1.52))
    for(const s of [-1,1]){
      const side=s>0?'R':'L',u=p+s*1.57
      if(swim>.001){
        const kick=.5+.5*cos(stroke+.28*sin(stroke))
        joint(m,'back'+side,.76*kick-.22,s*(.4-.29*kick),s*.19,swim,true)
        joint(m,'front'+side,.29*sin(stroke+.77),s*.27*cos(stroke+.43),-s*.14,swim,true)
        j('hock'+side,.33*swim*sin(stroke-.78))
      }
      j('palm'+side,.14*feed+.22*jump+.13*r*sin(u),0,.052*s*breath)
      j('hock'+side,-.24*jump+.23*strike+.15*r*sin(u-1))
    }
  }else if(k==='spiderling'||k==='spider'){
    const quick=k==='spiderling'
    j('abdomen',.057*breath+.095*prep+.038*r*sin(2*p-1),-.086*lean,.035*cos(t))
    j('palps',.062*sin(t*(quick?8.4:5.25))+.12*feed+.21*strike,.32*gaze)
    for(let i=0;i<8;i++){
      const s=i<3||i===7?-1:1
      const feel=(1-r)*(.046*sin(t*3.9+i*1.72)+.11*wary)
      const step=sin(p+i*1.57+(s<0?PI:0))
      j('hip'+i,0,.035*lean+s*.04*gaze+s*.046*step*r,s*feel)
      j('shin'+i,0,0,-s*(feel+.1*prep+.05*step*r))
    }
  }else if(k==='viper'||k==='serpent'){
    const swift=k==='viper',coil=follow(n,'coil',prep,swift?17:9,dt)
    // Carry a wave down the spine by distance travelled. A tightening
    // turn reaches the tail only after the head passes through it.
    const dx=m.pos.x-(n.lastX??m.pos.x),dz=m.pos.z-(n.lastZ??m.pos.z)
    n.lastX=m.pos.x;n.lastZ=m.pos.z
    const ds=min(hypot(dx,dz)/m.h,dt*6)
    const move=follow(n,'slither',min(1,ds/max(.0001,dt)*2),12,dt)
    const wave=n.wave=(n.wave||0)+(swift?4.47:3.41)*ds+.51*dt
    j('body',.033*coil,.051*move*sin(wave+.84),.022*move*cos(wave))
    j('neck0',-.11*coil+.14*strike,.039*sin(t*2.2),.036*sin(wave)*r)
    j('neck1',.039*sin(t*1.8-.64)-.16*coil,.26*gaze+.04*sin(t*2),.049*lean)
    j('neck2',.042*sin(t*1.8-1.2)+.11*coil,.13*gaze,-.04*lean)
    j('head',-.032*sin(t*1.8-1.4)+.11*strike,.12*gaze,.035*sin(t*2.93))
    j('jaw',.17*coil+.11*strike)
    let next=clamp(-f.turn*.22/(.62+f.speed/m.h),-.17,.17)
    const lag=n.tailLag??=Array(7).fill(0)
    const grade=n.grade??=Array(7).fill(0)
    const rate=2.63+3.8*ds/max(.001,dt)
    if(surface)m.body.updateMatrixWorld(true)
    let prev=0
    for(let i=0;i<7;i++){
      const phi=wave-i*(swift?.98:.79)
      next=lag[i]=damp(lag[i],next,rate,dt)
      let slope=0
      if(surface){
        const a=m.bones['tail'+i].b.matrixWorld.elements
        const b=m.bones['tail'+min(6,i+1)].b.matrixWorld.elements
        const d=hypot(b[12]-a[12],b[14]-a[14])
        if(d>.01)slope=clamp(atan2(surface(b[12],b[14])-surface(a[12],a[14]),d)+n.tilt,-.27,.27)
      }
      const pitch=grade[i]=damp(grade[i],clamp(slope-prev,-.19,.19),8,dt)
      prev=slope
      j('tail'+i,pitch+.013*sin(phi),(.072+.034*swift)*move*sin(phi)+.031*sin(1.65*t-i*.52)+next+.063*coil*cos(.65*i))
    }
  }else if(k==='heron'){
    for(const s of [-1,1]){
      const side=s>0?'L':'R',u=f.phase-1.9+.11*s
      j('primary'+side,.065*f.air*sin(u),s*.13*f.dive,
        s*(.17*f.drive*cos(u)+.035*sin(t*3.4+s)+.093*f.flare+.036*prep))
    }
    j('head',.033*breath-.065*hit,.16*gaze,-.03*lean)
  }
}
