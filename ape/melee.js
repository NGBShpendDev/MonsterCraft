// Targets are in the rotating body's frame, in metres. Only the pose changes.
// Movement and damage are still driven by the timings in styles.js.
import {Vector3, Quaternion, Euler, MathUtils} from 'three'
const {sin,cos,PI,min,max,abs}=Math,{smoothstep:s,clamp,damp,lerp}=MathUtils
const V=()=>new Vector3()
export function meleeRig(rig,root,body,staff,grasp){
  const goal=V(),pole=V(),joint=V(),arm=V(),facing={fx:0,fz:1}
  const aim=new Quaternion(),angle=new Euler(),up=new Vector3(0,1,0)
  let key,draw=1,brace=0,ready=0
  let punch=false,heavy=false,pike=false,fist=false,guard=0,catching=0
  let mix=0,slide=0,raise=0,tip=0,turn=0,bank=0,x=0,y=0,z=0,side=1,drive=0,lift=0,open=0
  let h,wave=0,shield=0,support=0
  function prepare(dt,state,held,act,free){
    h=held
    if(key!==h.key){draw=key&&free?0:1;key=h.key;brace=0}
    const a=state.technique,f=a?.m.form
    pike=h.school==='spear';fist=h.empty
    heavy=h.school==='brawn'&&!fist
    const usable=free&&h.hand==='melee'&&!state.work&&!state.cast&&!state.hit&&!state.petting
    if(!usable||a||state.guarded)draw=1
    draw=min(1,draw+dt/.32)
    raise=draw<1?sin(PI*draw)**2:0
    const clash=h.clash
    if(clash)clash.age+=dt
    if(clash?.age>.48)h.clash=null
    wave=clash&&free?sin(clash.age*25)*Math.exp(-clash.age*7)*clash.strength:0
    shield=clash?.guard?wave:0
    catching=h.catchTime>0?sin(PI*clamp(h.catchTime/.2,0,1)):0
    h.catchTime=max(0,(h.catchTime||0)-dt)
    guard=damp(guard,usable&&state.guarded?1:0,20,dt)
    ready=damp(ready,usable&&!a&&(state.locked||state.guarded)?1:0,14,dt)
    if(!usable||a)guard=ready=0
    punch=false;mix=drive=slide=lift=support=open=0
    if(usable){
      support=h.two&&!h.away&&f!=='hurl'&&(a||state.locked||state.guarded)?1:0
      if(a&&['cut','cross','thrust','flurry','smash','leap','hurl','spin','wheel'].includes(f)){
        const beats=a.beats,t=a.age,end=beats.at(-1),duration=a.m.duration
        let i=0
        while(i+1<beats.length&&t>(beats[i]+beats[i+1])*.5)i++
        const b=beats[i],u=t-b
        const lead=i?(b-beats[i-1])*.5:min(.31,b)
        const post=i+1<beats.length?(beats[i+1]-b)*.5:min(.32,duration-b)
        const thrust=f==='thrust'||f==='flurry'
        const chop=(a.m.route==='blade'||f==='wheel'&&a.m.variant===19)&&i===beats.length-1
        const high=f==='smash'||f==='leap'||chop
        side=(i+(a.chain||0))%2?-1:1
        const weight=s(t,0,min(.12,beats[0]*.65))*(1-s(t,end+(duration-end)*.28,duration))
        const load=1-s(u,-lead*.64,0)
        const reach=s(u,-lead*.72,0)*(1-s(u,.006,post))
        const through=s(u,0,post*.86)
        const altitude=clamp((a.e?.pos.y??root.position.y)-root.position.y+(a.e?.h||1.8)*.6,.62,1.75)
        mix=weight;drive=reach;lift=high?1:0
        if(fist){
          // The free fist guards the cheek. The second punch crosses from
          // the other shoulder. The overhead finisher engages both arms.
          punch=true
          act.twist=side*(.64*reach-.29*load)*weight
          act.bank=-.13*reach*side*weight
          act.lean+=weight*(.16*reach-.08*load)
          act.hipZ+=.07*reach*weight
          x=-.22*side;y=altitude+.16;z=.91
        }else if(f==='hurl'){
          x=-.23;y=1.63+.4*load;z=.60-.9*load
          turn=.08;bank=-.1;tip=1.52-.17*load+.5*through
          open=s(t,b-.04,b+.014)*(1-s(t,b+.14,duration))
        }else if(thrust){
          // The rear hand drives the butt past the hip. Slide the forward
          // hand towards the wrap at extension, then catch the returning haft.
          x=-.22+.12*reach;y=1.15+.35*(altitude-1.12)+.06*side
          z=.19+.46*reach-.17*load
          turn=.21-.17*reach+.065*side;bank=0
          tip=PI/2-clamp((altitude-y)*.78,-.43,.45)+.09*load
          slide=.47-.30*reach
          act.lean+=weight*(.1*reach-.07*load)
          act.hipZ+=weight*.065*reach
        }else if(high){
          // Long load, fast drop, then a short bounce off the ground.
          x=-.17;y=.68+1.24*load+.41*through
          z=.56-.62*load-.12*through
          turn=.19;bank=0;tip=2.27-3.11*load-.78*through-.24*sin(PI*through)
          act.sink+=.089*weight*reach;act.bank-=.105*load*weight
        }else{
          // A diagonal edge crosses the centre line at the contact beat.
          // Heavy heads lag behind the wrist, then pull past on recovery.
          const sweep=(through-load)*side,spin=f==='spin'||f==='wheel'||a.chain===2
          x=-.16+.35*sweep;y=1.21+.3*(altitude-1.1)-.24*sweep
          z=.58-.28*abs(sweep)
          tip=1.45+clamp((y-altitude)*.8,-.4,.4)+.37*sweep
          turn=.16+(heavy?1.57:1.32)*sweep;bank=side*(heavy?-.28:-.47)
          if(spin){turn=.54;x=-.34;z=.45;tip=1.52+.22*sin(PI*2*t/duration)}
          if(heavy){act.sink+=.064*weight*reach;act.lean+=weight*(.14*reach-.1*load)}
          slide=.31
        }
        // A returning counter starts below guard and drives upward. The
        // drill alternates elbows before the fully extended final thrust.
        if(a.chase){
          act.sink+=.115*load*weight;act.lean+=.17*drive*weight
          y-=.36*load;z+=.12*drive;tip-=.27*through
        }
        if(a.riposte){
          // Catch the blow on the outside, then drive back across the body.
          const cross=weight*(drive-load)
          act.twist+=(pike?.16:heavy||fist?.3:.42)*cross
          if(pike){slide=.43-.18*drive;z+=.12*drive;tip-=.32*load}
          else if(heavy||fist){act.sink+=.1*load*weight;act.lean+=.11*cross;y+=.3*drive}
          else{x+=.28*load-.17*drive;bank-=.52*load;turn+=.48*drive}
        }
        if(a.m.route==='spear'||f==='flurry'){
          const final=i===beats.length-1
          act.twist+=weight*side*.22*(drive-load)
          z+=final?.135*drive:-.13;turn+=.115*side*(1-drive)
          if(final)act.lean+=.17*weight*drive
        }
        if(chop){
          x+=.14*load;y+=.27*drive;tip-=.53*drive
          act.twist+=.32*weight*through
        }
        if(a.m.route==='brawn'&&i===1){
          act.bank+=.21*weight*load;act.sink+=.102*drive*weight
          x+=.3*load
        }
        if(a.accent&&i===beats.length-1){
          act.lean+=.1*drive*weight;act.sink+=.052*drive*weight
        }
      }else if(guard>.001||ready>.001||raise||catching){
        mix=max(guard,ready*.68,raise,catching)
        x=-.29;y=1.05+.22*guard+.72*raise+.24*catching;z=.42+.13*guard-.67*raise
        tip=.44+.52*guard-1.09*raise+.57*catching;turn=.49+.71*guard;bank=-.18
        if(pike){tip+=.54;turn+=.16;slide=.36}
        act.sink+=.072*guard;act.lean+=.087*guard
        act.twist+=(pike?.21:heavy?.25:.12)*guard
        if(heavy){y-=.1*guard;tip+=.21*guard;bank+=.29*guard}
        punch=fist
      }
    }
    if(free&&clash?.guard&&clash.age<.45&&!a){
      const settle=sin(PI*clash.age/.45),sweep=sin(PI*min(1,clash.age/.31))
      const sign=clash.side||0
      act.bank+=.19*sign*settle
      if(clash.perfect){
        act.twist+=.33*sweep;turn+=.78*sweep;x+=.28*sweep
        y+=.16*sweep;bank-=.4*sweep;shield-=.68*sweep
      }else if(clash.guard<0){
        act.lean-=.3*settle;act.open+=.48*settle;act.sink+=.12*settle
      }else{act.sink+=.072*settle;turn+=.38*sign*settle}
    }
    if(wave){
      act.lean-=wave*.2;act.bank+=wave*.105
      act.twist-=.21*wave;act.sink+=.04*abs(wave)
      z-=wave*.13;tip-=wave*.29
      if(clash.guard<0){act.left+=.75*wave;act.right+=.48*wave;act.open+=.53*wave}
    }
    brace=damp(brace,support,18,dt)
    if(!usable||h.away||f==='hurl')brace=0
  }
  function orient(){
    if(!mix||punch)return
    aim.setFromEuler(angle.set(tip,turn,bank,'YXZ'))
    staff.quaternion.slerp(aim,mix)
  }
  function hand(which,px,py,pz,w,axis){
    body.localToWorld(goal.set(px,py,pz))
    grasp(facing,which,which==='l'?1:-1,goal,w,axis)
  }
  function primary(){
    if(mix<.003)return
    body.updateWorldMatrix(true,false)
    facing.fx=sin(root.rotation.y);facing.fz=cos(root.rotation.y)
    if(punch){
      for(const sign of [1,-1]){
        const shot=sign===side||lift?drive:0
        hand(sign===1?'r':'l',-sign*(.225-.13*shot),
          lerp(1.46+.44*lift,lift?.74:y,shot)-shield*.14,.32+.55*shot-shield*.11,mix)
      }
    }else{
      pole.copy(up).applyQuaternion(staff.quaternion).applyQuaternion(body.quaternion).applyQuaternion(root.quaternion)
      hand('r',x,y,z,mix,pole)
    }
  }
  function secondary(){
    if(brace<.01||!h.two)return
    staff.updateWorldMatrix(true,false)
    pole.set(0,1,0).transformDirection(staff.matrixWorld)
    staff.localToWorld(joint.set(-.026,.026,0))
    rig.bones.upperarm_l.getWorldPosition(arm)
    // Slide along the actual shaft to stay within elbow reach. Never
    // attempt a second hand on the cutting edge of a greatsword.
    // Meshy axe butts finish 139 mm below the origin, hammers at 185 mm.
    // Keep the supporting palm above the pommel even as the arms extend.
    const rear=h.weapon==='ironaxe'?-.103:h.weapon==='stormhammer'?-.143:-.12
    const front=h.weapon==='stonespear'?.36:.53
    const desired=pike?min(slide||.37,front):rear
    const near=clamp(arm.sub(joint).dot(pole),pike?.14:rear,pike?front:-.095)
    const dist=arm.distanceTo(goal.copy(pole).multiplyScalar(desired))
    const along=lerp(desired,near,s(dist,.56,.75))
    const w=brace*(1-s(arm.distanceTo(goal.copy(pole).multiplyScalar(along)),.72,.91))
    if(w>.01)grasp(facing,'l',1,goal.add(joint),w,pole)
  }
  function fingers(right,value){
    if(punch)return lerp(value,1.09,mix)
    if(right&&(open||h.away))return lerp(value,.18,h.away?1:open)
    return right?lerp(value,.98,mix):lerp(value,.96,brace)
  }
  return {prepare,orient,primary,secondary,fingers}
}
