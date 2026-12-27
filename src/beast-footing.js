import {Vector3,Quaternion,MathUtils} from 'three'
import {legPhase} from './stride.js'
const {abs,max,min,sqrt,exp}=Math,{clamp,smoothstep,damp}=MathUtils
const v=()=>new Vector3(),q=()=>new Quaternion()
const pads=new WeakMap()
const X=v().set(1,0,0),Y=v().set(0,1,0)

// Use the lowest skinned surface, including the toe beyond the ankle.
// Drakes split the skin across several materials and share one armature.
function soles(mesh){
  const g=mesh.geometry
  if(pads.has(g))return pads.get(g)
  const result={},bones=mesh.skeleton.bones
  const {skinIndex:index,skinWeight:weight,position}=g.attributes
  const p=v()
  for(let i=0;i<position.count;i++){
    let k=0
    for(let j=1;j<4;j++)if(weight.getComponent(i,j)>weight.getComponent(i,k))k=j
    const name=bones[index.getComponent(i,k)].name
    if(!/Paw$|^(hoof|paw|palm|hock|shin|foot|LeftFoot|RightFoot|LeftToe|RightToe)/.test(name))continue
    mesh.getVertexPosition(i,p)
    const y=p.x*mesh.matrixWorld.elements[1]+p.y*mesh.matrixWorld.elements[5]+p.z*mesh.matrixWorld.elements[9]
    if(!result[name]||y<result[name].y)result[name]={y,i}
  }
  pads.set(g,result)
  return result
}

export function fitFeet(m){
  if(!m.gait)return
  const root=m.body,h=m.h
  root.updateMatrixWorld(true)
  const at={},local=p=>root.worldToLocal(p),orientation=root.getWorldQuaternion(q()).invert()
  root.body.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    for(const [name,{i}] of Object.entries(soles(mesh))){
      const pad=local(mesh.getVertexPosition(i,v()).applyMatrix4(mesh.matrixWorld))
      if(!at[name]||pad.y<at[name].pad.y)at[name]={mesh,i,pad}
    }
  })
  const legs=m.feet=[]
  const pos=o=>local(o.b.getWorldPosition(v()))
  function leg(pair,upper,lower,end=lower,toe=end){
    const top=m.bones[upper],knee=m.bones[lower],foot=m.bones[end],sole=at[toe]||at[end]
    if(!top||!knee||!foot||!sole)return
    const {pad}=sole,heel=foot!==knee,hip=pos(top),mid=pos(knee),tip=heel?pos(foot):pad
    const side=Math.sign(hip.x)||1,base=pad.clone(),arm=tip.clone().sub(hip).normalize()
    const pole=mid.clone().sub(hip)
    pole.addScaledVector(arm,-pole.dot(arm)).normalize()
    if(m.bones.Hips)pole.set(side*.19,0,1)
    if(m.kind==='stag')pole.set(.12*side,0,pair?1:-1)
    if(m.kind==='heron')pole.set(side*.08,0,-1)
    if(m.sampleDrake)pole.set(side*.27,0,pair?1:-1)
    if(m.bones.frontL)pole.set(side*.95,.08,pair?-.32:.16)
    if(m.bones.upFL)pole.set(side*.67,0,pair?.83:-.74)
    // Bring the ankle underneath the hip before extending a stride.
    // Preserve a crab's splayed stance and the spider's radial leg fan.
    const walking=base.clone()
    if(heel){
      const amount=m.sampleDrake?.53:m.bones.Hips?.85:.66
      walking.z+=(hip.z-tip.z)*amount
      walking.x+=(hip.x-tip.x)*(m.bones.Hips?.38:.075)
    }else if(m.bones.frontL){
      walking.z=hip.z+(pair?.211:.165)*h
      walking.x=hip.x+side*(pair?.08:-.029)*h
    }
    // A few contact vertices share their weight with the chest. Only
    // the influences below this hip participate in the correction.
    const {skinIndex,skinWeight}=sole.mesh.geometry.attributes
    let gain=0
    for(let j=0;j<4;j++){
      const index=skinIndex.getComponent(sole.i,j)
      let bone=sole.mesh.skeleton.bones[index]
      while(bone&&bone!==top.b)bone=bone.parent
      if(bone)gain+=skinWeight.getComponent(sole.i,j)
    }
    const rest=o=>o.b.getWorldQuaternion(q()).premultiply(orientation).normalize()
    legs.push({top,knee,foot,pair,side,heel,sole,base,walking,pole,gain:max(.3,gain),
      upper:mid.clone().sub(hip),lower:tip.clone().sub(mid),soleVector:pad.clone().sub(tip),
      hipQ:rest(top),midQ:rest(knee),footQ:rest(foot),
      pin:v(),start:v(),goal:v(),desired:v(),onGround:q(),rot:q(),planted:false,hold:0,active:false,
      toe:toe!==end?m.bones[toe]:null})
  }
  for(const side of ['L','R']){
    if(m.sampleDrake){
      for(const [i,name] of ['Fore','Hind'].entries()){
        const id=name+side
        leg(i,id,id+'Shin',id+'Paw')
      }
    }else if(m.bones.Hips){
      const s=side==='L'?'Left':'Right'
      leg(0,s+'UpLeg',s+'Leg',s+'Foot',s+'ToeBase')
    }else if(m.kind==='stag'){
      for(let i=0;i<2;i++)leg(i,'Leg'+side+i,'Knee'+side+i,'hoof'+side+i)
    }else if(m.kind==='crab'){
      for(let i=0;i<4;i++)leg(i,'Leg'+side+i,'shin'+side+i)
    }else if(m.kind==='heron')leg(0,'thigh'+side,'shin'+side,'foot'+side)
    else if(m.bones.frontL){
      leg(0,'front'+side,'palm'+side)
      leg(1,'back'+side,'hock'+side)
    }else if(m.bones.upFL){
      for(const [i,pair] of ['F','B'].entries())leg(i,'up'+pair+side,'lo'+pair+side,'paw'+pair+side)
    }
  }
  if(m.bones.hip0)for(let i=0;i<8;i++)leg([0,2,1,0,1,2,3,3][i],'hip'+i,'shin'+i)
}

// World-space footholds. During stance neither the root nor the animation
// clock can move a foot. During recovery predict the centre of the next
// stance, including travel along the outside of a turn.
const base=v(),landing=v(),dir=v(),surfaceQ=q(),yawQ=q(),pitch=q(),tmpQ=q()
function placeHeight(point,m,height,floor){
  return m.pos.y+clamp(height(point.x,point.z)-floor,-.16*m.h,.16*m.h)
}
function plan(m,l,dt,height,floor){
  const g=m.gait,f=m.motion,h=m.h,u=legPhase(m,l)
  const swing=u>g.stance,wait=1-g.stance
  const moving=g.rate>0
  const toCentre=moving?((swing?1-u:-u)+.5*g.stance)/g.rate:0
  const lead=clamp(g.spin*toCentre,-.61,.61)
  base.lerpVectors(l.base,l.walking,g.pace)
  base.y=0
  const yaw=f.yaw+lead
  landing.copy(base).applyAxisAngle(Y,yaw).add(m.pos)
  dir.set(g.vx,0,g.vz).multiplyScalar(toCentre).clampLength(0,h*g.length*1.97)
  landing.add(dir)
  if(!l.active||!l.planted||swing)landing.y=placeHeight(landing,m,height,floor)
  if(!l.active){
    l.active=true;l.planted=true;l.progress=0
    l.pin.copy(landing)
    l.onGround.copy(surfaceQ)
  }
  const reset=!moving&&!m.act&&g.rest>(l.side>0?.13:.42)&&(l.pin.x-landing.x)**2+(l.pin.z-landing.z)**2>.0036*h*h
  if(l.planted&&((moving&&swing)||reset)){
    if(reset)landing.y=placeHeight(landing,m,height,floor)
    l.planted=false
    l.start.copy(l.pin)
    l.progress=0
    l.duration=moving?clamp(wait/max(g.rate,1),.097,.46):.32
    l.goal.copy(landing)
  }
  if(!l.planted){
    // Finish a step on stopping. During travel the swing is tied to
    // exactly one cycle, even through a walk-to-run transition.
    const t0=l.progress
    const nominal=moving&&swing?(u-g.stance)/wait:1
    l.progress=max(t0,min(nominal,t0+dt/max(.08,l.duration)*1.7))
    const t=l.progress,w=smoothstep(t,0,1),arc=16*t*t*(1-t)*(1-t)
    l.goal.lerp(landing,1-exp(-dt*37))
    // A slightly later horizontal transfer gives the toes time to clear.
    l.desired.lerpVectors(l.start,l.goal,smoothstep(t,.022,.978))
    const stepSize=clamp(l.start.distanceTo(l.goal)/(h*g.length),.25,1)
    const heightScale=m.bones.hip0?.81:m.bones.frontL?.61:1
    l.desired.y+=h*g.lift*arc*heightScale*stepSize*(.81+.44*g.fast)
    l.rot.copy(l.onGround).slerp(surfaceQ,w)
    if(l.heel){
      const flex=(m.kind==='heron'?.55:m.bones.Hips?.39:.27)*stepSize
      l.rot.multiply(pitch.setFromAxisAngle(X,flex*arc*(1-1.6*w)))
    }
    if(t>=1){
      l.pin.copy(l.desired)
      l.onGround.copy(l.rot)
      l.planted=true
      if(moving&&!f.contact)f.contact=l.pin
    }
  }else{
    l.rot.copy(l.onGround)
    // Keep the horizontal pin when the support height changes.
    l.pin.y=placeHeight(l.pin,m,height,floor)
    l.desired.copy(l.pin)
  }
}

const up=v(),mid=v(),end=v(),aim=v(),bend=v(),reach=v(),from=v(),to=v(),delta=v()
const inv=q(),targetQ=q(),turn=q()
function orient(m,o,rest,a,b,dir,weight,mark){
  // The rest orientation fixes twist, even when a straight knee passes
  // through extension. The pole defines which way it folds on recovery.
  from.copy(dir).applyQuaternion(yawQ).normalize()
  to.subVectors(b,a).normalize()
  turn.setFromUnitVectors(from,to)
  targetQ.copy(rest).premultiply(yawQ).premultiply(turn)
  localQ(m,o,targetQ,weight,mark)
}
function localQ(m,o,world,weight,mark){
  o.b.parent.getWorldQuaternion(inv).normalize().invert()
  mark(m,o)
  o.b.quaternion.slerp(tmpQ.copy(world).premultiply(inv).normalize(),weight)
  o.b.updateWorldMatrix(false,false)
}
function solve(m,l,weight,mark){
  const {top,knee,foot}=l,h=m.h
  const a=l.upper.length(),b=l.lower.length()
  if(min(a,b)<.006*h)return
  up.setFromMatrixPosition(top.b.matrixWorld)
  end.copy(l.desired).sub(delta.copy(l.soleVector).applyQuaternion(l.rot))
  aim.subVectors(end,up)
  let d=aim.length()
  if(d<.001*h)return
  aim.divideScalar(d)
  // Allow the shoulder blade or pelvis to follow through at full reach.
  // Never stretch the bones. The extension is limited on ledges.
  const limit=a+b-.001*h
  const soft=.082*limit
  const past=d-limit+soft
  const extra=past>0?min(.078*h,past-soft*(1-exp(-past/soft))):0
  if(extra>0){
    delta.copy(up).addScaledVector(aim,extra)
    mark(m,top)
    top.b.position.lerp(top.b.parent.worldToLocal(delta),weight)
    top.b.updateWorldMatrix(false,false)
    up.setFromMatrixPosition(top.b.matrixWorld)
    d-=extra*weight
  }
  d=clamp(d,abs(a-b)+.001*h,limit)
  const along=(a*a+d*d-b*b)/(2*d)
  bend.copy(l.pole).applyQuaternion(yawQ)
  bend.addScaledVector(aim,-bend.dot(aim))
  if(bend.lengthSq()<.0001)return
  reach.copy(up).addScaledVector(aim,along).addScaledVector(bend.normalize(),sqrt(max(0,a*a-along*along)))
  orient(m,top,l.hipQ,up,reach,l.upper,weight,mark)
  knee.b.updateWorldMatrix(false,false)
  mid.setFromMatrixPosition(knee.b.matrixWorld)
  orient(m,knee,l.midQ,mid,end,l.lower,weight,mark)
  if(l.heel)localQ(m,foot,targetQ.copy(l.footQ).premultiply(l.rot),weight,mark)
  if(l.toe){
    mark(m,l.toe)
    l.toe.b.quaternion.slerp(l.toe.bind,weight)
  }
  top.b.updateWorldMatrix(false,true)
  // Several paws straddle a weight seam. Solve the small residual on the
  // actual blended vertex, including any nonuniform scale in the GLB.
  const {mesh,i}=l.sole
  mesh.getVertexPosition(i,delta).applyMatrix4(mesh.matrixWorld)
  delta.subVectors(l.desired,delta)
  if(delta.lengthSq()>1e-8){
    delta.multiplyScalar(weight/l.gain).clampLength(0,(m.bones.frontL?.086:.064)*h)
    delta.add(up)
    mark(m,top)
    top.b.position.copy(top.b.parent.worldToLocal(delta))
    top.b.updateWorldMatrix(false,true)
  }
}

export function plantFeet(m,dt,height,mark){
  const g=m.gait,n=m.anim,f=m.motion,h=m.h
  if(!m.feet?.length||!dt)return
  const canStep=height&&!m.dead&&!f.wasAir&&f.air<.24&&n.swim<.48&&!(m.lift>.05)
  const attack=m.act?.a
  // Let lunges and leaps displace the hips. Ranged attacks and
  // stationary casts can keep both supporting feet where they landed.
  const brace=attack?.leap?.1:attack?.dash?.44:attack?.shape==='bolt'&&!m.bones.frontL?1:.64
  const support=canStep?(attack?brace:m.hurtT>0?.58:1)*(m.contactDetail??1):0
  g.weight=damp(g.weight,support,canStep?22:31,dt)
  const weight=g.weight*(1-n.swim)*(1-f.air)
  if(!canStep)for(const l of m.feet){l.planted=l.active=false;l.hold=0}
  if(!height||weight<.005)return
  m.body.updateMatrixWorld(true)
  yawQ.setFromAxisAngle(Y,f.yaw)
  surfaceQ.copy(m.body.quaternion)
  const floor=height(m.pos.x,m.pos.z)
  for(const l of m.feet){
    if(canStep)plan(m,l,dt,height,floor)
    // Mudtopia bakes an entire hop into each frog limb's translation.
    // The contact solver supplies the same travel from the moving body.
    if(m.bones.frontL){
      mark(m,l.top)
      l.top.b.position.lerp(l.top.pos,weight)
      l.top.b.updateWorldMatrix(false,false)
    }
    l.hold=l.planted?weight:0
    solve(m,l,weight,mark)
  }
}
