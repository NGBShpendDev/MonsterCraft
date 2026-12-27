// Grasp a world point at the centre of the curled fingers. handContacts solves
// for the wrist, which sits several centimetres behind that point on this rig.
import {Vector3,Quaternion,MathUtils} from 'three'
const {min,max,sin,cos,hypot}=Math
const {smoothstep,clamp}=MathUtils

const mittFrame=new Quaternion()
export function palmCentre(rig,side,out,tmp){
  const b=rig.bones
  if(rig.mitts){
    const hand=b['hand_'+side]
    out.set((side==='l'?1:-1)*rig.mitts[side]*.6,-.005,0)
    out.applyQuaternion(mittFrame.copy(rig.restWorld.get(hand)).invert())
    return hand.localToWorld(out)
  }
  b['middle_01_'+side].getWorldPosition(out)
  out.lerp(b['middle_03_'+side].getWorldPosition(tmp),.5)
  return out.lerp(b['thumb_03_'+side].getWorldPosition(tmp),.43)
}

export function grasp(rig,plant){
  const wrist=new Vector3(),offset=new Vector3(),tmp=new Vector3(),goal=new Vector3()
  const frame=new Quaternion(),orient=new Quaternion(),rest=new Quaternion(),local=new Quaternion()
  const line=new Vector3(),axis=new Vector3()
  return (facing,side,s,target,weight,along)=>{
    const hand=rig.bones['hand_'+side]
    // Orient the fist along the grip. Solve the wrist once more after the
    // turn, keeping the fingers on the cord as the elbow changes direction.
    const ik={side,s,weight,target:goal.copy(target)}
    plant(facing,ik)
    if(weight<.05)return
    hand.getWorldQuaternion(frame)
    if(along){
      axis.set(0,0,1).applyQuaternion(rest.copy(rig.restWorld.get(hand)).invert()).applyQuaternion(frame)
      line.copy(along)
      if(line.dot(axis)<0)line.negate()
      orient.setFromUnitVectors(axis.normalize(),line.normalize())
      frame.premultiply(local.identity().slerp(orient,weight))
      hand.quaternion.copy(hand.parent.getWorldQuaternion(local).invert().multiply(frame))
    }
    hand.getWorldPosition(wrist)
    palmCentre(rig,side,offset,tmp).sub(wrist)
    goal.copy(target).sub(offset)
    ik.weight=weight*weight
    plant(facing,ik)
    hand.quaternion.slerp(hand.parent.getWorldQuaternion(local).invert().multiply(frame),ik.weight)
  }
}

// Vertical motion is linear through support. During recovery the hand
// clears the bark and returns higher. Reversing direction retraces the path.
export function treeStep(phase,s){
  const u=((phase/(2*Math.PI)+(s<0?.5:0))%1+1)%1
  const fly=max(0,(u-.5)*2)
  return {lift:1.2*(.25-u+smoothstep(fly,0,1)),release:sin(Math.PI*fly)**2}
}

// Keep a planted boot fixed in world XZ during acceleration and strafing.
// Release before toe-off and on teleports, pivots or unreachable steps.
export function stanceLock(){
  let active=false,x=0,z=0
  return (root,enabled,cycle,support,side,foot)=>{
    if(!enabled||cycle>support+.1){active=false;return}
    const yaw=root.rotation.y,c=cos(yaw),s=sin(yaw),p=root.position
    if(!active){
      if(cycle>=support)return
      x=p.x+c*foot.x+s*foot.z
      z=p.z-s*foot.x+c*foot.z
      active=true
    }
    const dx=x-p.x,dz=z-p.z
    const lx=side*max(.066,side*(dx*c-dz*s)),lz=dx*s+dz*c
    const slip=hypot(lx-foot.x,lz-foot.z)
    if(slip>.33){active=false;return}
    const w=(1-smoothstep(cycle,support,support+.1))*(1-smoothstep(slip,.12,.33))
    foot.x+=clamp(lx-foot.x,-.18,.18)*w
    foot.z+=clamp(lz-foot.z,-.2,.2)*w
  }
}
