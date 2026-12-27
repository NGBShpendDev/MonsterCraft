// Holding a bow. The left hand carries it, the right hooks the string, and
// both arms are solved to the bow after the body has been posed.
import {Vector3,Quaternion,Group,Mesh,CylinderGeometry,MeshStandardMaterial,MathUtils} from 'three'
import {arrowGeometry,armMaterial} from './arms.js'
const {smoothstep,damp,lerp}=MathUtils,V=(x=0,y=0,z=0)=>new Vector3(x,y,z),UP=V(0,1,0)
export function bowString(){
  const group=new Group(),m=new MeshStandardMaterial({color:0xd8cba8,roughness:.9}),g=new CylinderGeometry(.0032,.0032,1,5),halves=[new Mesh(g,m),new Mesh(g,m)],arrow=new Mesh(arrowGeometry('arrow'),armMaterial())
  group.add(...halves,arrow);let half=.7,back=.15;const a=V(),b=V(),d=V()
  const nock=V()
  return {group,arrow,nock,tie(n){group.visible=!!n;if(n)[half,back]=n},
    // local space of the bow: +z is where the arrow flies, the string sits at -back
    set(pull,kind,show){nock.set(0,0,-back-pull);halves.forEach((h,i)=>{a.set(0,i?-half:half,-back);d.subVectors(nock,a);h.position.copy(a).addScaledVector(d,.5);h.scale.y=d.length();h.quaternion.setFromUnitVectors(UP,d.normalize())})
      arrow.visible=show;if(show){arrow.geometry=arrowGeometry(kind);arrow.position.copy(nock);arrow.rotation.set(Math.PI/2,0,0)}}}
}
export function archer(rig,root,body,bow,string,plant){
  const chest=V(),dir=V(),hand=V(),pull=V(),f=V(),g=V(),q=new Quaternion(),q2=new Quaternion(),want=new Quaternion(),across=V(),side=V(),upv=V(),yawQ=new Quaternion()
  let up=0,lastDraw=0
  // Turn a hand so that its closed fist lies along a line in the world.
  function grip(name,line,weight){const h=rig.bones[name];h.getWorldQuaternion(q);q2.copy(rig.restWorld.get(h)).invert();across.set(0,0,1).applyQuaternion(q2).applyQuaternion(q);if(across.dot(line)<0)line.negate();q2.setFromUnitVectors(across.normalize(),line);h.parent.getWorldQuaternion(want);q.premultiply(q2);q.premultiply(want.invert());h.quaternion.slerp(q,weight)}
  function fist(s,out){rig.bones['middle_01_'+s].getWorldPosition(out);rig.bones['middle_03_'+s].getWorldPosition(f);out.lerp(f,.5);rig.bones['thumb_03_'+s].getWorldPosition(f);return out.lerp(f,.4)}
  return (dt,b,held)=>{
    const on=held.hand==='bow'&&held.bow;bow.visible=!!on;if(!on)return 0
    // The first frame after switching back to the bow has no pose yet.
    up=b?damp(up,b.aim?1:0,b.aim?20:9,dt):0;const draw=b?.draw||0,yaw=root.rotation.y
    root.updateMatrixWorld(true)
    if(up>.01){
      const p=MathUtils.clamp(b.pitch||0,-1.1,1.2);dir.set(Math.sin(yaw)*Math.cos(p),Math.sin(p),Math.cos(yaw)*Math.cos(p))
      rig.bones.upperarm_l.getWorldPosition(chest);rig.bones.head.getWorldPosition(g);side.set(Math.cos(yaw),0,-Math.sin(yaw))
      // the bow hand reaches out along the shot, the other meets the jaw
      hand.copy(chest).addScaledVector(dir,.56).addScaledVector(side,-.02);hand.y=lerp(hand.y,g.y-.02+dir.y*.5,.55)
      plant('l',hand,up,yaw);root.updateMatrixWorld(true)
      upv.copy(UP).addScaledVector(dir,-dir.y).normalize().addScaledVector(side,-.16).normalize();grip('hand_l',upv.clone(),up*.9);root.updateMatrixWorld(true)
      fist('l',hand);string.set(draw*.44,b.arrow,!!b.nocked)
      pull.copy(hand).addScaledVector(dir,string.nock.z)
      if(b.nocked||draw>.02){const w=up*smoothstep(b.nocked?Math.max(draw,.25):draw,0,.2);pull.addScaledVector(dir,-.075);plant('r',pull,w,yaw);root.updateMatrixWorld(true)}
    }else{string.set(0,'arrow',false)}
    // seat the bow in the fist
    fist('l',hand);body.worldToLocal(hand)
    rig.bones.hand_l.getWorldQuaternion(q);q2.copy(rig.restWorld.get(rig.bones.hand_l)).invert();across.set(0,0,1).applyQuaternion(q2).applyQuaternion(q)
    root.getWorldQuaternion(yawQ).invert()
    // carried: along the fist, belly to the front. aimed: upright on the shot.
    f.copy(across).applyQuaternion(yawQ).normalize();if(f.y<0)f.negate();side.set(1,0,0);g.crossVectors(side,f).normalize();side.crossVectors(f,g).normalize()
    want.setFromRotationMatrix(M.makeBasis(side,f,g))
    if(up>.01){dir.applyQuaternion(yawQ);upv.applyQuaternion(yawQ);side.crossVectors(upv,dir).normalize();upv.crossVectors(dir,side);q.setFromRotationMatrix(M.makeBasis(side,upv,dir));want.slerp(q,up)}
    body.getWorldQuaternion(q2).premultiply(yawQ).invert();bow.quaternion.copy(want).premultiply(q2);bow.position.copy(hand)
    lastDraw=draw;return up}
}
import {Matrix4} from 'three'
const M=new Matrix4()
