import {Vector3,Quaternion,Euler,MathUtils} from 'three'

const {damp,smoothstep,clamp}=MathUtils
const {max,min,abs,PI,sqrt,sin}=Math
const v=()=>new Vector3(),q=()=>new Quaternion()

// Shoulder and eyes lead the bank. Hips absorb the vertical acceleration
// a little later. All offsets are relative to the rotating Rider socket.
export function saddleMotion(){
 let turn=0,roll=0,dive=0,rush=0,lift=0,load=0,stroke=1,heave=0,shoulder=0
 const pose={lean:0,tilt:0,twist:0,eyes:0,nod:0,sink:0,clamp:0,slide:0}
 return (dt,f)=>{
   if(!f){turn=roll=dive=rush=lift=load=heave=shoulder=0;stroke=1;return null}
   const {launchAge:launch,landAge:land,landingForce:force}=f
   stroke=f.thump?0:stroke+dt
   const pulse=(t,peak,end)=>smoothstep(t,0,peak)*(1-smoothstep(t,peak,end))
   const kick=pulse(launch,.115,.45),push=pulse(launch,.34,.76)
   const brace=force*pulse(land,.103,.36),rebound=force*pulse(land,.32,.62)
   const wing=sin(stroke*17)*Math.exp(-stroke*7)*f.air+.52*(f.stroke||0)
   const approach=smoothstep(-f.vertical,3,15)*(1-smoothstep(f.alt,.5,6))
   const pull=smoothstep(f.vertical,-12,-1)*dive
   turn=damp(turn,clamp(f.bank/.61,-1,1),14,dt)
   roll=damp(roll,turn,8,dt)
   dive=damp(dive,max(f.plunge?1:0,f.dive),9,dt)
   rush=damp(rush,f.boost,7,dt)
   lift=damp(lift,f.climb,8,dt)
   load=damp(load,max(approach,pull),13,dt)
   const stride=f.stride||0,current=f.current||0
   pose.lean=.043*stride+.105*f.air+.185*lift+.23*rush+.42*dive+.088*abs(roll)+.10*push-.12*kick+.285*brace-.09*rebound-.12*load+.034*wing
   pose.tilt=.235*roll+.13*(turn-roll)
   pose.twist=-.17*turn
   pose.eyes=-.29*turn
   pose.nod=-.016*current-.03*stride+.21*lift-.36*dive+.116*brace-.045*wing+.115*load
   pose.sink=-.01*current+.022*stride+.063*brace-.016*rebound+.017*rush-.019*push+.014*kick+.013*wing
   pose.slide=.045*dive+.027*rush-.027*kick-.04*load
   pose.clamp=min(1,.14+.35*abs(turn)+.52*dive+.42*lift+.78*brace+.19*rush)
   if(['moth','ray','wyvern','cinder','umbra','frost'].includes(f.kind)){
     // Hips yield with the saddle. Shoulders settle later and the eyes
     // counter-rotate. Fast moth beats are absorbed mostly at the pelvis.
     const moth=f.kind==='moth',ray=f.kind==='ray'
     const power=f.power||0,brake=f.brake||0,recoil=f.recoil||0
     heave=damp(heave,f.stroke,moth?6:ray?8:12,dt)
     shoulder=damp(shoulder,heave,moth?4:ray?6:8,dt)
     const lag=heave-shoulder
     pose.sink+=(moth?.019:ray?.028:.04)*heave+.023*recoil
     pose.nod+=.058*lag-.082*recoil-.05*brake
     pose.lean+=.078*lag-.15*brake-.084*recoil
     pose.clamp=clamp(pose.clamp+.26*power+.17*abs(brake),0,1)
     if(moth){
       pose.lean-=.19*power+.07*lift
       pose.tilt+=.12*f.side
       pose.eyes+=.18*f.side
       pose.slide-=.024*power
     }else if(ray){
       pose.tilt-=.054*shoulder+.08*roll
       pose.twist-=.078*turn
       pose.lean+=.085*power+.046*shoulder
     }else if(f.kind==='cinder'){
       pose.lean+=.35*f.spring-.12*power
       pose.slide+=.045*f.spring-.02*power
       pose.nod+=.1*power-.16*f.spring
     }else if(f.kind==='frost'){
       pose.sink+=.029*power
       pose.lean+=.089*power+.05*shoulder
       pose.nod+=.07*power
     }else if(f.kind==='umbra'){
       pose.lean+=.19*power
       pose.tilt+=.155*f.side
       pose.twist+=.128*f.side
       pose.slide+=.039*power
     }else{
       pose.lean+=.205*power+.05*heave
       pose.slide+=.042*power
       pose.tilt+=.06*roll
       pose.nod-=.092*power
     }
   }
   return pose
 }
}

// Match the middle knuckle / curled fingertip / thumb pocket to each
// leather grip. Solve in world space so pitch and bank do not move the grip.
export function saddleHands(rig,root){
 const a=v(),b=v(),w=v(),palm=v(),tip=v(),goal=v(),dir=v(),pole=v(),joint=v()
 const from=v(),to=v(),rot=q(),parent=q(),inv=q(),seat=q(),desired=q(),euler=new Euler()
 function point(bone,start,end,target,blend){
   rot.setFromUnitVectors(from.subVectors(end,start).normalize(),to.subVectors(target,start).normalize())
   bone.parent.getWorldQuaternion(parent)
   rot.premultiply(inv.copy(parent).invert()).multiply(parent)
   bone.quaternion.premultiply(parent.identity().slerp(rot,blend))
 }
 const arms=['l','r'].map((side,i)=>{
   const bone=k=>rig.bones[k+'_'+side]
   return {s:i?-1:1,upper:bone('upperarm'),fore:bone('lowerarm'),hand:bone('hand'),
     knuckle:bone('middle_01'),finger:bone('middle_03'),thumb:bone('thumb_03')}
 })
 return (blend,tilt)=>{
   root.getWorldQuaternion(seat)
   for(const {s,upper,fore,hand,knuckle,finger,thumb} of arms){
     upper.getWorldPosition(a);fore.getWorldPosition(b);hand.getWorldPosition(w)
     const l=a.distanceTo(b),r=b.distanceTo(w)
     desired.copy(seat).multiply(rot.setFromEuler(euler.set(.24,-s*PI/2,0,'XYZ'))).multiply(rig.restWorld.get(hand))
     knuckle.getWorldPosition(palm);finger.getWorldPosition(tip)
     palm.lerp(tip,.5);thumb.getWorldPosition(tip)
     palm.lerp(tip,.47).sub(w).applyQuaternion(hand.getWorldQuaternion(inv).invert()).applyQuaternion(desired)
     root.localToWorld(goal.set(s*.29,.265,.415)).sub(palm)
     dir.subVectors(goal,a)
     const d=clamp(dir.length(),abs(l-r)+.001,l+r-.001)
     dir.normalize()
     const u=(l*l+d*d-r*r)/(2*d)
     pole.set(s*.88,-.43+s*tilt*.42,-.94).applyQuaternion(seat)
     pole.addScaledVector(dir,-pole.dot(dir)).normalize()
     joint.copy(a).addScaledVector(dir,u).addScaledVector(pole,sqrt(max(0,l*l-u*u)))
     point(upper,a,b,joint,blend)
     fore.getWorldPosition(b);hand.getWorldPosition(w)
     point(fore,b,w,goal,blend)
     hand.quaternion.slerp(desired.premultiply(fore.getWorldQuaternion(parent).invert()),blend)
   }
 }
}
