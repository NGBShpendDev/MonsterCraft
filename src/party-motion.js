import {Vector3,MathUtils,Group,Mesh,MeshStandardMaterial,CylinderGeometry,TorusGeometry,SphereGeometry,InstancedMesh,Matrix4} from 'three'
import {palmCentre} from '../ape/contacts.js'
import {weaponTrail} from '../ape/weapon-trail.js'
import {loft,center} from './ranged.js'
const {sin,cos,min,max,hypot,atan2,PI}=Math
const {damp,clamp,smoothstep}=MathUtils
const V=()=>new Vector3()

// No game logic in the replica. Additional values describe visual state
// only, including the aim angle and the direction of an incoming impact.
export const cues=['','sow','water','pick','point','cover','rise','vault','quarry']
export function cue(a){
  if(a.remote)return a.remote
  if(!a.row.hp)return ''
  if(a.parkour)return 'vault'
  if(a.swing)return ''
  if(a.guarding)return 'cover'
  if(a.task?.scout&&a.state==='Chest')return 'point'
  if(a.work)return a.task?.op||(a.task?.q?.kind==='rock'?'quarry':'')
  return a.rising>0?'rise':''
}
export function aimPitch(a){
  const e=a.swing?.e
  if(!e||a.swing.school!=='bow')return 0
  const from=a.pos.clone();from.y+=1.45
  const v=loft(from,center(e),38)
  return clamp(atan2(v.y,hypot(v.x,v.z)),-1.05,1.12)
}
export function arrowStart(a){
  const h=a.hero
  if(h?.root.visible&&h.bow.visible&&h.string.arrow.visible){
    const point=h.bow.getWorldPosition(V())
    if(point.distanceToSquared(a.pos)<5)return point
  }
  return a.pos.clone().add(new Vector3(0,1.28,0))
}
export function react(a,source){
  const angle=source?atan2(source.x-a.pos.x,source.z-a.pos.z)-a.yaw:0
  a.hurtSide=sin(angle);a.hurtFront=cos(angle)
}

export function intent(a,dt){
  if(a.fallen&&a.row.hp>0)a.rising=.72
  a.fallen=!a.row.hp
  a.rising=max(0,(a.rising||0)-dt)
  const job=cue(a)
  a.intentTime=job===a.previousCue?(a.intentTime||0)+dt:0
  a.previousCue=job
  let u=a.work?.phase||0
  if(job==='point')u=min(.8,a.intentTime/1.75)
  if(job==='rise')u=min(1,a.intentTime/.68)
  if(job==='cover')u=min(.32,a.intentTime*1.8)+.065*sin(a.intentTime*5)
  if(a.remotePhase!=null)u=a.remotePhase
  if(a.work)u=clamp(u/.83,0,1)
  // Keep the work impact at the completion of the approach, then recover.
  const heavy=a.work?.motion==='chop'||job==='quarry'
  if(heavy)u=.5*smoothstep(u,0,.78)+.5*smoothstep(u,.78,1)
  const aim=a.remotePitch??aimPitch(a)
  a.pitch=damp(a.pitch||0,aim,19,dt)
  return {activity:job||undefined,gesture:u,work:a.work?u:0,
    workType:job==='quarry'?'quarry':a.work?.motion,
    hitX:a.hurtSide||0,hitZ:a.hurtFront??1,
    parkour:a.parkour,vertical:a.dy||0,airborne:a.air||!!a.parkour,
    guarded:a.guarding||job==='cover'}
}

// The spout, handle and droplets follow the solved hand in model space.
// Shared geometry stays in the asset cache when an actor leaves the group.
let can,drop,water
function waterKit(body){
  if(!can){
    can=new Group();can.name='Copper watering can'
    const metal=new MeshStandardMaterial({color:0xad5c28,roughness:.43,metalness:.49})
    const rim=new MeshStandardMaterial({color:0xf5bd61,metalness:.43,roughness:.3})
    const jade=new MeshStandardMaterial({color:0x267778,metalness:.26,roughness:.38})
    function add(g,m,x,y,z,r=0){
      const p=new Mesh(g,m);p.position.set(x,y,z);p.rotation.x=r;p.castShadow=true;can.add(p)
    }
    add(new CylinderGeometry(.15,.16,.26,12),jade,0,-.224,0)
    for(const y of [-.35,-.106])add(new CylinderGeometry(.166,.166,.024,12),rim,0,y,0)
    add(new TorusGeometry(.119,.018,6,16),metal,0,-.092,0)
    add(new CylinderGeometry(.032,.06,.34,9),metal,0,-.17,.247,1.08)
    add(new CylinderGeometry(.079,.046,.067,10),rim,0,-.079,.415,1.08)
    drop=new SphereGeometry(.014,5,4)
    water=new MeshStandardMaterial({color:0x88ede6,emissive:0x287883})
  }
  const mesh=can.clone(),drops=new InstancedMesh(drop,water,12),matrix=new Matrix4(),tip=V(),scratch=V()
  drops.frustumCulled=false;drops.name='Pour'
  body.add(mesh,drops)
  return {show(h,u,time,calm){
    mesh.visible=u>0&&u<1
    drops.visible=mesh.visible&&u>.24&&u<.85
    if(!mesh.visible)return
    const tilt=smoothstep(u,.12,.33)*(1-smoothstep(u,.69,.93))
    body.worldToLocal(palmCentre(h.rig,'r',mesh.position,scratch))
    mesh.rotation.x=.09+1.02*tilt
    mesh.scale.setScalar(smoothstep(u,0,.095)*(1-smoothstep(u,.9,1)))
    if(!drops.visible)return
    mesh.updateMatrix();tip.set(0,-.079,.446).applyMatrix4(mesh.matrix)
    drops.count=calm?5:12
    for(let i=0;i<drops.count;i++){
      const t=(time*2.1+i/drops.count)%1
      drops.setMatrixAt(i,matrix.makeTranslation(tip.x+.038*t*sin(i*2.3),tip.y-(tip.y-.06)*t*t,tip.z+.37*t))
    }
    drops.instanceMatrix.needsUpdate=true
  },dispose(){drops.dispose();mesh.removeFromParent();drops.removeFromParent()}}
}

export function partyEffects(G,a){
  const h=a.hero
  let kit,trace,last
  const calm=()=>!!G.save.settings.calm
  return {tick(dt,job){
    const s=a.swing
    if(job?.activity==='water'&&!kit)kit=waterKit(h.staff.parent)
    kit?.show(h,job?.activity==='water'?job.gesture:0,G.t,calm())
    if(s&&s.school!=='bow'&&!trace)trace=weaponTrail(G.overlay,h,true,calm)
    trace?.(dt,s)
    // One flash per swing, even when a late remote packet crosses contact.
    if(s&&s.age>=s.m.contact&&last!==s){
      last=s
      if(!calm()&&a.pos.distanceToSquared(G.p)<22**2){
        const source=s.school==='bow'?h.bow:h.tip
        G.fx.emit(source.getWorldPosition(V()),s.special?0xffcc58:0xffedbd,s.special?.52:.22,s.special?7:3)
      }
    }
  },clear(){trace?.(Infinity,null)},dispose(){trace?.dispose();kit?.dispose()}}
}
