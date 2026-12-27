import {Euler,Quaternion,MathUtils} from 'three'
const {smoothstep:s}=MathUtils
const {min,max,sin,PI}=Math
const angle=new Euler(),turn=new Quaternion()

// Join the base animator's restoration list. All deltas are local-space
// rotations laid over this frame's clip, never changes to the hit volume.
function bone(m,name,x,y=0,z=0){
  const o=m.bones[name]
  if(!o)return
  if(!o.modified){
    o.base.copy(o.b.quaternion)
    o.modified=true
    m.anim.previous.push(o)
  }
  o.b.quaternion.multiply(turn.setFromEuler(angle.set(x,y,z)))
}
const focal={toad:'croak',gatorking:'jaw',spider:'palps',serpent:'jaw',turtle:'head',
  heron:'head',witch:'RightHand',colossus:'RightHand',sovereign:'Head'}
export function bossTells(m,now){
  const k=m.act
  m.tell=null
  if(!m.anim||!m.bones||m.dead||m.downNow||m.mounted||m.pet)return
  const repel=now-m.repelled
  if(repel>=0&&repel<.5){
    const recoil=sin(PI*repel/.5)*(1-repel/.5)
    bone(m,m.bones.Hips?'Spine01':m.bones.Core?'Core':'body',-.21*recoil,.15*recoil)
    bone(m,m.bones.Head?'Head':m.bones.head?'head':focal[m.kind],-.29*recoil,-.23*recoil)
  }
  if(!k)return
  const a=k.a,id=a.id,spin=a.shape==='ring'||id==='sweep'||id==='roll'
  const cast=a.shape==='rain'||a.shape==='summon'||a.shape==='bolt'||a.shape==='blink'
  // tickAct already scales t for enrage. Launches leave the ground at .42,
  // while long charges begin accelerating at .82 of their listed windup.
  const run=a.dash>8,wind=a.wind,start=wind*(a.leap?.42:run?.82:1)
  const finish=k.end||a.end,t=k.t,u=t/start
  const load=s(u,.01,.71)*(1-s(u,.71,1.02))
  const strike=s(u,.7,1)*(1-s(t,max(wind,start+.04),min(finish,wind+(run?.59:.39))))
  const settle=s(t,wind,wind+.22)*(1-s(t,wind+.22,finish))
  const slam=a.leap?s(t,wind*.74,wind)*(1-s(t,wind,wind+.38)):0
  const bend=strike-.83*load-.23*settle
  const twist=spin?.64*load-.83*strike+.26*settle:0
  let socket=focal[m.kind]
  switch(m.kind){
    case 'toad':{
      const spit=id==='tongue'||id==='spew'
      bone(m,'belly',-.23*load+.13*bend,.08*twist)
      bone(m,'face',.19*bend+.14*slam)
      bone(m,'croak',spit?.43*strike+.21*load:.26*load)
      for(const side of ['L','R'])bone(m,'front'+side,(spit?.13:.29)*bend-.27*slam)
      break
    }
    case 'gatorking':
      bone(m,'head',.17*bend,twist*.42,twist*.23)
      bone(m,'jaw',load*(spin?.19:.46)+.12*settle)
      for(let i=0;i<4;i++){
        const whip=sin((t-wind)*9-i*.58)*settle
        bone(m,'tail'+i,.045*load,-twist*.35+whip*(spin?.21:.055)-.07*bend)
      }
      if(id==='tail')socket='tail3'
      break
    case 'spider':
      bone(m,'abdomen',-.28*bend+.13*slam,-.27*twist)
      bone(m,'palps',.41*bend,.18*twist)
      for(let i=0;i<8;i++){
        const side=i<4?-1:1,front=i%4<2
        if(front||spin)bone(m,'hip'+i,.13*bend,side*.26*load+.18*twist,side*(front?.28:.1)*(load-strike-slam))
      }
      if(id==='brood')socket='abdomen'
      break
    case 'serpent':
      for(let i=0;i<3;i++){
        const curve=i===1?-1:1
        bone(m,'neck'+i,curve*(load*.24-strike*.16)+.046*settle,twist*.31+curve*.09*load)
      }
      bone(m,'head',.33*bend,-.28*twist)
      bone(m,'jaw',.36*load+(cast||id==='jet'?.25:.04)*strike)
      for(let i=0;i<6;i++)bone(m,'tail'+i,.02*load,-twist*.19+sin(t*9-i*.66)*.09*settle)
      break
    case 'turtle':
      bone(m,'neck',(cast?-.28:.22)*bend,.11*twist)
      bone(m,'head',.26*bend,-.13*twist)
      bone(m,'jaw',load*(id==='snap'?.5:.19))
      for(const side of ['L','R'])bone(m,'upF'+side,(spin?.35:.1)*bend)
      break
    case 'heron':
      bone(m,'neck0',.3*load-.22*strike)
      bone(m,'neck1',-.41*load+.32*strike)
      bone(m,'head',(cast?-.2:.29)*bend+.26*slam)
      for(const side of [-1,1]){
        const key=side>0?'L':'R',beat=spin||cast?.54:.24
        bone(m,'wing'+key,.08*load,side*(.14*bend-.4*slam),-side*beat*bend)
        bone(m,'primary'+key,.1*strike,side*.2*load,side*.24*(strike-settle))
      }
      if(id==='gust')socket='tipR'
      break
    case 'witch':
    case 'colossus':{
      const spell=m.kind==='witch',both=id==='quake'||a.shape==='rain'||id==='call'
      bone(m,'Spine01',.18*bend,twist*.56-.17*bend)
      bone(m,'Head',-.14*bend,-twist*.38)
      for(const side of [-1,1]){
        const key=side>0?'Right':'Left',force=side>0||both?1:-.46
        bone(m,key+'Arm',force*(spell?.32:.43)*bend,.22*twist,side*force*(load*.35-.17*strike))
        bone(m,key+'ForeArm',.21*force*bend,side*.14*settle)
        bone(m,key+'Hand',.21*load,side*(spell?.38:.2)*bend)
      }
      break
    }
    case 'sovereign':
      bone(m,'Head',.23*bend+.2*slam,-.24*twist)
      bone(m,'jaw',.19*load+.19*strike)
      for(const side of [-1,1]){
        const key=side>0?'L':'R'
        bone(m,'Arm'+key,.18*bend,side*(.33*load-.21*strike),-side*.18*bend)
        bone(m,'web'+key,0,.18*twist,side*.3*(strike-settle))
        bone(m,'Claw'+key,(cast?.24:.48)*bend-.2*slam,side*.19*load)
        bone(m,'wrist'+key,.27*bend)
      }
      if(id==='rend')socket='ClawR'
      break
  }
  const at=m.bones[socket]?.b||m.muzzle
  const phase=t/(run?start:wind),power=s(phase,.04,.72)*(1-s(phase,1,1.26))
  if(at&&power>0){
    const tell=m.anim.signal??={}
    Object.assign(tell,{at,phase,power,color:a.c||(m.enraged?0xff5024:0xffae52),spin,cast,attack:k})
    m.tell=tell
  }
}
