import {Vector3,Quaternion,Euler,Matrix4,MathUtils} from 'three'
const {sin,cos,PI,min,max,abs,sqrt}=Math
const {smoothstep,lerp,clamp}=MathUtils
const pulse=(x,a,b,c,d)=>smoothstep(x,a,b)*(1-smoothstep(x,c,d))

// All targets live in the fighter's own frame (+Z toward the other corner).
// Solve a bend plane per limb. A climbing grip uses a backward elbow pole,
// which would flare both elbows up and away from the ribs in a high guard.
function joints(rig,root){
  const V=()=>new Vector3(),Q=()=>new Quaternion()
  const a=V(),b=V(),c=V(),u=V(),v=V(),w=V(),bend=V(),line=V(),end=V(),mid=V()
  const inverse=new Matrix4(),world=Q(),parent=Q(),diff=Q(),turn=Q(),rest=Q(),twist=Q()
  const point=(bone,out)=>bone.getWorldPosition(out).applyMatrix4(inverse)
  function aim(bone,from,to,goal){
    diff.setFromUnitVectors(u.subVectors(to,from).normalize(),v.subVectors(goal,from).normalize())
    parent.copy(world).invert().multiply(bone.parent.getWorldQuaternion(turn))
    bone.quaternion.premultiply(diff.multiply(parent).premultiply(parent.invert()))
  }
  function solve(top,lower,last,target,pole){
    point(top,a);point(lower,b);point(last,c)
    const L=a.distanceTo(b),R=b.distanceTo(c)
    line.subVectors(target,a)
    const dist=clamp(line.length(),abs(L-R)+.01,L+R-.003)
    line.normalize()
    const depth=(L*L+dist*dist-R*R)/(2*dist)
    bend.copy(pole).addScaledVector(line,-line.dot(pole)).normalize()
    mid.copy(a).addScaledVector(line,depth).addScaledVector(bend,sqrt(max(0,L*L-depth*depth)))
    end.copy(a).addScaledVector(line,dist)
    aim(top,a,b,mid)
    point(lower,b);point(last,c)
    aim(lower,b,c,end)
    return point(last,c)
  }
  function orient(bone,rotation){
    bone.parent.getWorldQuaternion(parent)
    bone.quaternion.copy(parent.invert()).multiply(world).multiply(rotation).multiply(rig.restWorld.get(bone))
  }
  function shoulder(side,upper,lower){
    const cap=rig.bones['deltoid_'+side]
    if(cap){
      diff.copy(upper.quaternion).multiply(rest.copy(rig.restLocal.get(upper)).invert())
      cap.quaternion.identity().slerp(diff,.57).multiply(rig.restLocal.get(cap))
    }
    // The sleeve and shoulder cap are sibling bones, not on the IK chain.
    // Distribute humeral twist instead of pinching the mesh at the collar.
    w.copy(lower.position).normalize()
    diff.copy(rig.restLocal.get(upper)).invert().multiply(upper.quaternion)
    const h=-(w.x*diff.x+w.y*diff.y+w.z*diff.z)
    twist.set(w.x*h,w.y*h,w.z*h,diff.w).normalize()
    for(let n=1;n<=2;n++){
      const bone=rig.bones['upperarm_twist_0'+n+'_'+side]
      if(bone)bone.quaternion.identity().slerp(twist,n===1?.57:.22).multiply(rig.restLocal.get(bone))
    }
  }
  return {point,solve,orient,shoulder,begin(){
    root.updateWorldMatrix(true,false)
    inverse.copy(root.matrixWorld).invert()
    root.getWorldQuaternion(world)
  }}
}
export function boxingPose(hero,mitts,shadows,d){
  const {root,rig}=hero,b=rig.bones,body=rig.root.parent
  const target=new Vector3(),pole=target.clone(),elbow=target.clone(),up=new Vector3(0,1,0)
  const rotation=new Quaternion(),euler=new Euler(),frame=new Matrix4()
  const ik=joints(rig,root),pose=new Map()
  pose.local=new Map()
  const spin=(name,x,y,z)=>{
    if(!pose.has(name))pose.set(name,new Quaternion())
    pose.get(name).setFromEuler(euler.set(x,y,z,'YXZ'))
  }
  // Fixed fist curls in the local frame follow both wrist turns.
  const sides=['l','r']
  for(const [j,side] of sides.entries())for(const digit of ['index','middle','ring','pinky','thumb']){
    for(let k=1;k<=3;k++){
      const s=j?-1:1,thumb=digit==='thumb'
      pose.local.set(digit+'_0'+k+'_'+side,new Quaternion().setFromEuler(
        euler.set(0,thumb?s*.37:0,-s*(thumb?.38:k===1?1.05:1.1),'XYZ')))
    }
  }
  body.position.set(0,0,0);body.quaternion.identity()
  root.rotation.y=d*PI/2
  const feet=[0,0],from=[0,0]
  let previous,foot=-1,phase=0
  return (t,f,gap,floor,outcome)=>{
    const m=f.move,cross=m?.kind==='cross',hit=m?.hit||0,life=m?.life||1
    const wind=m?pulse(m.t,0,hit*.48,hit*.54,hit):0
    const drive=m?pulse(m.t,hit*.26,hit*.89,hit+.037,life-.04):0
    const extend=m?pulse(m.t,max(0,hit-(cross?.182:.126)),hit,hit+.046,life):0
    const jab=cross?0:extend,rear=cross?extend:0
    const cover=f.cover,slip=sin(PI*f.slip/.304),hitBack=f.reaction
    const breath=sin(5*t+d),bounce=cos(9*t+d)
    const drop=smoothstep(-outcome,0,.65),win=smoothstep(outcome,0,.7)
    const x=f.x+d*f.recoil
    root.position.set(x,floor,0)
    // Keep the support foot at a fixed point on the mat. Step with the
    // leading foot on the way in, with the rear foot on the way out.
    const dt=previous==null?0:clamp(t-previous,0,.075)
    if(previous==null||previous>t||abs(x-feet[0])>.48){feet.fill(x);foot=-1}
    previous=t
    if(foot<0){
      const lead=f.v*d<0?1:0
      for(const j of [lead,1-lead])if(abs(feet[j]-x)>.074){
        foot=j;from[j]=feet[j];phase=0;break
      }
    }
    if(foot>=0){
      phase=min(1,phase+dt*(6.8+abs(f.v)*1.4))
      feet[foot]=lerp(from[foot],x+f.v*.038,smoothstep(phase,0,1))
      if(phase>=1)foot=-1
    }
    const dip=.126+.015*bounce+.049*wind+.135*slip+.04*cover+.23*drop-.049*win
    const pelvis=b.pelvis
    pelvis.position.copy(rig.restPos.get(pelvis))
    pelvis.position.x+=-.024-.095*slip+.023*drive
    pelvis.position.y-=dip
    pelvis.position.z+=(cross?.123:.083)*drive-.061*wind-.035*hitBack
    const hip=-.33+(cross?.54:-.15)*drive+(cross?-.17:.096)*wind
    const chest=-.16+(cross?.35:-.14)*drive+(cross?-.13:.07)*wind+.12*hitBack
    const pitch=.255+.026*breath+.065*drive+.214*slip+.064*cover-.26*hitBack+.53*drop-.2*win
    spin('pelvis',.04,hip,.036*drive)
    for(let k=1;k<=5;k++)spin('spine_0'+k,pitch*.2,chest*.2,.06*slip+.025*hitBack-.013*drive)
    spin('neck_01',-.06-.23*hitBack,-(hip+chest)*.43,-.14*slip)
    spin('neck_02',-.04,-(hip+chest)*.24,-.065*slip)
    spin('head',.023-.095*win,-(hip+chest)*.25,-.055*slip)
    for(let j=0;j<2;j++){
      const side=sides[j],s=j?-1:1,p=j?rear:jab
      spin('clavicle_'+side,0,-s*(.154+.34*p+.08*cover-.065*wind),s*(.022+.18*p+.16*win+.092*cover+.025*breath))
      spin('upperarm_'+side,0,-s*.62,-s*.99)
      spin('lowerarm_'+side,0,-s*.31,s*.75)
    }
    rig.apply(pose)
    ik.begin()
    for(let j=0;j<2;j++){
      const side=sides[j],s=j?-1:1,p=j?rear:jab
      const step=j===foot?sin(PI*phase):0,pivot=j?rear:.16*jab
      target.set(s*.152,.081+.065*step+.043*pivot,s*.215+d*(feet[j]-x)+.048*pivot)
      pole.set(.34*s,-.1,1)
      const footBone=b['foot_'+side]
      const sole=ik.solve(b['thigh_'+side],b['calf_'+side],footBone,target,pole)
      shadows[j].position.set(sole.x,.004,sole.z+.065)
      shadows[j].scale.setScalar(.86-.27*step)
      ik.orient(footBone,rotation.setFromEuler(euler.set(.22*pivot,j?-.53+.42*rear:.095,0,'YXZ')))
      // Shorten the stroke at close range. Only the attacking hand leaves
      // the cheek. The other hand tracks the chin as the trunk turns.
      const reach=clamp(gap-.34,.47,cross?1.07:.99)
      const y=1.331+.028*s+.014*breath+.087*cover-.053*wind-.116*slip-.22*drop-.06*hitBack
      target.set(s*lerp(.201-.038*cover,.039,p)-.161*slip,
        lerp(y,1.52,p)+win*(j?.58:.29),
        lerp(.342+.049*s-.042*cover-.068*wind-.058*slip-.13*hitBack,reach,p))
      pole.set(s*(.39+.13*p),-1,-.205)
      const upper=b['upperarm_'+side],lower=b['lowerarm_'+side],hand=b['hand_'+side]
      const wrist=ik.solve(upper,lower,hand,target,pole)
      ik.shoulder(side,upper,lower)
      ik.point(lower,elbow)
      const glove=mitts[j],scale=rig.mitts ? .98 : .83
      glove.scale.set(j?scale:-scale,scale,scale)
      glove.quaternion.setFromRotationMatrix(frame.lookAt(elbow,wrist,up))
      glove.position.copy(wrist).addScaledVector(target.set(0,0,-1).applyQuaternion(glove.quaternion),
        rig.mitts?.[side]*.6||.086)
      rotation.setFromAxisAngle(up,s*PI/2).premultiply(glove.quaternion)
      ik.orient(hand,rotation)
    }
  }
}
