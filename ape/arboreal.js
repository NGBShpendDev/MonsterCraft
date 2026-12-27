import {Vector3,Quaternion,Euler,MathUtils} from 'three'
import {palmCentre,treeStep} from './contacts.js'
import {barkSurface} from './bark-surface.js'
const {sin,cos,min,max,abs,hypot,PI}=Math
const {damp,clamp,smoothstep,lerp}=MathUtils
const V=()=>new Vector3()

// Local +Z points into the bark. Support travels linearly in the root's
// frame. The rising limb clears the trunk before opening into a new catch.
export function barkPoint(radius,s,phase,boot){
  const a=treeStep(phase,boot?-s:s)
  const reach=min(radius*.7,boot?.212:.255)
  const x=s*(reach+(boot?.086:.096)*a.release)
  const curve=radius-Math.sqrt(max(0,radius*radius-reach*reach))
  const pitch=-.68+.39*a.release
  const toe=.196*cos(pitch)-.075*sin(pitch)
  return {x,z:.5+curve-(boot?toe+.035:.051)-(boot?.19:.157)*a.release,
    y:(boot?.44:1.64)+a.lift,pitch,release:a.release,angle:-s*Math.asin(reach/radius)}
}

// Keep a plant in world space while traversing sideways or changing
// direction. Shorten the lock if the trunk bends out of arm's reach.
function pin(){
  let active=false
  const anchor=V()
  const world=V(),rel=V()
  return (root,p,lock)=>{
    if(!lock||p.release>.001){active=false;return}
    const c=cos(root.rotation.y),sn=sin(root.rotation.y),r=root.position
    world.set(r.x+c*p.x+sn*p.z,r.y+p.y,r.z+c*p.z-sn*p.x)
    if(!active||anchor.distanceToSquared(world)>.145)anchor.copy(world)
    active=true
    rel.subVectors(anchor,world)
    const f=1-smoothstep(rel.length(),.15,.38)
    p.x+=f*(c*rel.x-sn*rel.z)
    p.z+=f*(sn*rel.x+c*rel.z)
    p.y+=f*rel.y
  }
}

export function arbor(root,rig,plant){
  const bark=barkSurface()
  const hands=[pin(),pin()],boots=[pin(),pin()]
  const point=V(),temp=V(),offset=V(),q=new Quaternion(),inv=new Quaternion(),e=new Euler()
  let tree=false,phase=0,b=0,radius=1,weight=0,angle=0,pump=0,speed=0,bank=0,side=0,load=0
  let prevX=0,prevZ=0,prevY=0,previous='',idle=0
  function begin(dt,t,branch,w,input){
    weight=branch?.kind==='glider'?0:w
    bark.begin(root,branch,weight,dt)
    const {x,y,z}=root.position
    if(!branch||weight<.01){
      if(previous)for(let i=0;i<2;i++){hands[i](root,null,false);boots[i](root,null,false)}
      previous='';return
    }
    tree=branch.kind==='tree'
    const same=previous===branch.kind
    const dx=x-prevX,dz=z-prevZ
    const v=same&&dt>0?min(19,hypot(dx,dz)/dt):0
    const vy=same&&dt>0?clamp((y-prevY)/dt,-10,10):0
    prevX=x;prevY=y;prevZ=z;previous=branch.kind
    speed=damp(same?speed:0,v,13,dt)
    bank=damp(same?bank:0,clamp((input.turnRate||0)*.04,-.35,.35),8,dt)
    phase=branch.phase||0;radius=clamp(branch.radius||1,.16,2.5)
    b=sin(phase);idle=sin(t*3.1)*(1-smoothstep(speed+abs(vy),.1,1))
    // Measure the actual line in the ape's frame. A heading flip at the
    // top of the arc must not snap the legs across the hips.
    const a=root.rotation.y,c=cos(a),sn=sin(a)
    const X=(branch.x??x)-x,Z=(branch.z??z)-z
    const scale=1/max(1,hypot(X,Z,(branch.y??y)-y-1.39))
    angle=damp(same?angle:0,clamp(-(X*sn+Z*c)*scale,-.9,.9),11,dt)
    side=damp(same?side:0,clamp((X*c-Z*sn)*scale,-.7,.7),12,dt)
    load=smoothstep(speed,1,10)*(1-.52*abs(angle))
    pump=damp(same?pump:0,clamp(1.6*angle+.078*speed+.066*vy,-1,1),9,dt)
  }
  function hips(p,mix){
    if(weight<.01)return
    const twist=tree?-.16*cos(phase-.6):-.19*pump+.14
    const lean=tree?.088*b:-.36*side-.3*bank
    mix('pelvis',weight,0,twist,lean)
    p.y=lerp(p.y,tree?.918+.036*sin(phase*2-.65)+.009*idle:
      .998+.082*load-.042*abs(angle),weight)
    p.z=lerp(p.z,tree?-.045+.054*cos(phase*2-.2):.146*angle-.084*pump,weight)
    p.x=lerp(p.x,tree?.077*sin(phase+.42)+.11*bank:.21*side+.075*bank,weight)
  }
  function ankle(s,x,y,z,pitch){
    const i=s===1?0:1
    const p=tree?barkPoint(radius,s,phase,true):{
      x:s*(.164+.05*load)-.18*side,
      y:.212+.095*(s+1)+.246*abs(pump)+.12*load+.085*s*pump,
      z:.45*pump+.185*s+.055*angle,
      pitch:.85-.53*pump-.22*s+.24*load}
    if(tree)bark.refine(p,true)
    boots[i](root,p,tree&&weight>.9)
    return {x:lerp(x,p.x,weight),y:lerp(y,p.y,weight),z:lerp(z,p.z,weight),pitch:lerp(pitch,p.pitch,weight)}
  }
  function upper(back,arm,mix){
    if(weight<.01)return
    if(tree){
      back(weight,.3+.1*cos(2*phase)+.02*idle,.32*cos(phase-.3),-.13*b,-.36+.09*cos(phase))
      mix('neck_01',weight,-.19,.22*bank,-.08*b)
    }else{
      back(weight,-.46*angle+.16*load,.22*pump-.18,.53*side+.34*bank,-.06-.12*pump)
      mix('head',weight,-.16+.21*angle,.24*bank+.16*pump,-.18*side)
    }
    for(const s of [-1,1]){
      const name=s>0?'l':'r'
      arm(name,s,weight,tree?-1.92-.37*b*s:-2.85-.17*s,.25,tree?-.68+.23*s*b:-.35-.34*load)
    }
  }
  function shoulders(mix){
    if(weight<.01)return
    for(const s of [-1,1]){
      const name=s>0?'l':'r'
      // The clavicle lifts ahead of the hand. Pull down through the load.
      if(rig.bones['clavicle_'+name])mix('clavicle_'+name,weight,0,
        -s*(tree?.22+.14*cos(phase)*s:.09),s*(tree?.12+.16*s*cos(phase-.16):.3-.18*load+.06*s))
    }
  }
  function palm(side,s,fx,fz){
    const p=barkPoint(radius,s,phase,false)
    bark.refine(p,false)
    hands[s===1?0:1](root,p,weight>.9)
    root.localToWorld(point.set(p.x,p.y,p.z))
    const hand=rig.bones['hand_'+side]
    // Present the open palm to the cylinder, not the end of the wrist.
    q.setFromEuler(e.set(.08+.19*p.release,root.rotation.y-s*PI/2+p.angle,
      s*(1.49-.39*p.release),'YXZ')).multiply(rig.restWorld.get(hand))
    palmCentre(rig,side,offset,temp).sub(hand.getWorldPosition(temp))
    offset.applyQuaternion(hand.getWorldQuaternion(inv).invert()).applyQuaternion(q)
    point.sub(offset)
    plant({fx,fz},{target:point,side,s,weight})
    hand.quaternion.slerp(q.premultiply(hand.parent.getWorldQuaternion(inv).invert()),weight)
  }
  return {begin,hips,ankle,upper,palm,shoulders}
}
