import {Vector3,Quaternion,Euler,MathUtils} from 'three'
const {clamp,lerp,damp,smoothstep}=MathUtils
const {PI,sin,cos,hypot,min,max}=Math,T=2*PI

// Distance, in metres, drives the cycle. Keep a straight ground pass,
// then match its velocity at both ends of a lifted, looping recovery.
export function track(u,stride,hand,bound){
  const span=min(stride*.55,hand?.71:.82),stance=span/stride
  const flight=max(0,(u-stance)/(1-stance)),lift=sin(PI*flight)**2
  const arc=(hand?.19:.135)*bound*sin(T*flight)*lift
  const centre=hand?.247+.039*bound:-.365
  const z=centre+span*.5-u*stride+stride*flight*flight*(3-2*flight)-arc
  return {z,flight,lift,stance,planted:u<stance}
}

export function knuckleGait(root,rig,plant){
  const limbs=[1,-1,1,-1].map((s,i)=>({s,side:s>0?'l':'r',hand:i<2,held:false}))
  const offset=new Vector3(),offset2=new Vector3(),goal=new Vector3(),wristQ=new Quaternion(),inv=new Quaternion(),euler=new Euler()
  let stop=1,pressure=0,phase=0,moving=0,bound=0,bank=0,slope=0,lastX=0,lastZ=0,active=false,weight=0,state,contact,breath=0
  function begin(dt,input,w){
    weight=w;state=input;contact=null;breath+=dt*2.9
    if(w<.01){
      active=false
      for(const d of limbs)d.held=false
      return
    }
    const {x,z}=root.position,a=root.rotation.y,c=cos(a),sn=sin(a),speed=input.speed||0
    const move=hypot(x-lastX,z-lastZ)
    const step=active&&move<.8?move:speed*dt
    lastX=x;lastZ=z
    const target=smoothstep(speed,3.1,7.7)
    moving=active?damp(moving,smoothstep(speed,.08,.82),18,dt):smoothstep(speed,.08,.82)
    bound=active?damp(bound,target,9,dt):target
    const stride=lerp(1.36,clamp(2.55+.164*speed,3.6,5.65),bound)
    // Brace on the planted diagonal. Finish the lifted pair's arc when
    // the player stops mid-step, instead of retracting all four together.
    if(speed>.24)stop=0
    else if(!active)stop=1
    else stop=min(1,stop+dt/.235)
    phase=active?(phase+step/stride)%1:.89
    bank=damp(bank,clamp((input.turnRate||0)*.055,-.26,.26),9,dt)
    const grade=input.floor?input.floor(x+.54*sn,z+.54*c)-input.floor(x-.43*sn,z-.43*c):0
    slope=damp(slope,clamp(grade,-.27,.27),19,dt)
    for(const d of limbs){
      // Walk on diagonal pairs. Run in two staggered pairs, with a
      // gathered flight after the hands and an extended one after the feet.
      const delay=d.hand?(d.s>0?0:lerp(.5,.165,bound)):(d.s>0?.48:lerp(.98,.645,bound))
      const u=(phase+1-delay)%1
      const arc=track(u,stride,d.hand,bound)
      const wide=d.hand?.292:.166
      const forward=sin(PI*arc.flight),outside=max(0,-bank*d.s)
      const toeOff=smoothstep(arc.flight,.02,.38)*(1-smoothstep(arc.flight,.51,.96))
      const settle=smoothstep(stop,0,1)
      if(!stop){
        d.restZ=clamp(arc.z,d.hand?.145:-.612,d.hand?.469:-.158)
      }
      d.x=d.s*(wide+arc.lift*(d.hand?.14:.085))+bank*(d.hand?.32:-.18)
      d.x+=d.s*outside*toeOff*.28
      d.z=lerp(arc.z,d.restZ??(d.hand?.35:-.4),settle)
      d.lift=arc.lift*(1-settle)
      d.flight=arc.flight
      d.returning=1-settle
      if(d.hand&&rig.mitts)d.z-=.025
      d.reach=forward*d.returning
      const locked=moving>.92&&arc.planted&&w>.7&&!input.airborne
      if(locked){
        if(!d.held||move>.8){
          d.wx=x+c*d.x+sn*d.z;d.wz=z+c*d.z-sn*d.x
          if(active&&speed>.55&&d.s===1)contact=(d.hand?'hand_':'foot_')+d.side
        }
        const dx=d.wx-x,dz=d.wz-z
        // A tight pivot or a collision must not drag the arm across the chest.
        d.x+=clamp(c*dx-sn*dz-d.x,-.125,.125)
        d.z+=clamp(c*dz+sn*dx-d.z,-.095,.095)
      }
      d.held=locked
    }
    pressure=damp(pressure,(limbs[1].lift-limbs[0].lift)*(1-bound),21,dt)
    active=true
  }
  function hips(p,mix){
    if(!active)return
    const t=T*phase
    p.x=lerp(p.x,.049*cos(t-.46)+.17*bank+.052*pressure,weight)
    p.y=lerp(p.y,.54+.012*cos(2*t)+bound*(.071-.083*cos(t-.55))-.053*slope+.014*(1-moving)*sin(breath)-(rig.mitts?.021:0),weight)
    p.z=lerp(p.z,-.116+.055*bound*sin(t-.55),weight)
    mix('pelvis',weight,0,-.19*sin(t+.84),.115*cos(t-.24)-.38*bank-.067*pressure)
  }
  function upper(back,arm){
    if(!active)return
    const t=T*phase,load=cos(t-PI*.37)
    const pitch=2.22+bound*(-.024+.29*cos(t-.42))-1.28*slope+(rig.mitts?.14:0)
    back(weight,pitch,.32*sin(t+.78)+bank,.13*sin(t-.71)-bank,-.39-.14*load*bound+.04*(1-moving)*sin(breath-.7))
    for(const d of limbs)if(d.hand)arm(d.side,d.s,weight,-1.74-.51*d.z,.28+.27*d.lift,-.37-.87*d.lift)
  }
  function shoulders(mix){
    if(!active)return
    for(const d of limbs)if(d.hand&&rig.bones['clavicle_'+d.side]){
      // Protract for the catch, then roll over the loaded knuckle.
      mix('clavicle_'+d.side,weight,0,-d.s*(.14+.24*d.z),
        d.s*(.056+.155*d.lift-.07*d.s*pressure))
    }
  }
  function ankle(s,x,y,z,pitch){
    if(!active)return {x,y,z,pitch}
    const d=limbs[s>0?2:3],toe=d.returning*sin(PI*min(1,d.flight*1.77))**2
    return {x:lerp(x,d.x,weight),z:lerp(z,d.z,weight),
      y:lerp(y,.114+.17*toe+(.118+.062*bound)*d.lift,weight),
      pitch:lerp(pitch,1.12*toe-.17*d.lift,weight)}
  }
  function hand(side,s,fx,fz){
    if(!active)return
    const d=limbs[s>0?0:1],a=root.rotation.y,b=rig.bones['hand_'+side]
    root.localToWorld(goal.set(d.x,(rig.mitts?.009:.055)+.315*d.lift,d.z))
    const p=root.position
    if(state.floor)goal.y+=clamp(state.floor(goal.x,goal.z)-p.y,-.22,.28)
    // Orient the curled fist first. Convert its actual knuckle offset
    // to a wrist target, then solve the elbow, deltoid and wrist twist.
    wristQ.setFromEuler(euler.set(-.09+.5*d.returning*sin(T*d.flight),a-s*(.48+.32*d.lift)+bank*d.reach,-s*(1.49-.31*d.lift),'YXZ')).multiply(rig.restWorld.get(b))
    if(rig.mitts){
      offset2.set(s*rig.mitts[side],0,0).applyQuaternion(inv.copy(rig.restWorld.get(b)).invert()).applyQuaternion(wristQ)
    }else{
      b.getWorldPosition(offset)
      rig.bones['middle_02_'+side].getWorldPosition(offset2)
      offset2.sub(offset).applyQuaternion(b.getWorldQuaternion(inv).invert()).applyQuaternion(wristQ)
    }
    goal.sub(offset2)
    plant({fx,fz},{target:goal,s,side,weight})
    b.quaternion.slerp(wristQ.premultiply(b.parent.getWorldQuaternion(inv).invert()),weight)
  }
  return {begin,hips,upper,ankle,hand,shoulders,get contact(){return contact}}
}
