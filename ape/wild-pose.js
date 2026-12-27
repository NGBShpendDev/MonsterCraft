import {Euler,Quaternion,Vector3,MathUtils} from 'three'
import {knuckleGait} from './knuckle.js'
import {leapPose} from './flight-pose.js'
import {arbor} from './arboreal.js'
import {grasp} from './contacts.js'
import {breaststroke} from './swimming.js'
const {sin,cos,abs,min,max,PI}=Math
const {clamp,damp,lerp,smoothstep}=MathUtils
const wave=(time,a,b)=>sin(PI*clamp((time-a)/(b-a),0,1))**2

// Secondary animation layer. Lower-body targets are solved before the leg IK.
// Hand plants run after the clavicles, deltoids and arm twist helpers.
export function wildPose(root,pose,plant,rig){
 const leap=leapPose()
 const canopy=arbor(root,rig,plant)
 const crawl=knuckleGait(root,rig,plant)
 const catchGrip=grasp(rig,plant),line=new Vector3()
 let power=0,dive=0,phase=0,down=0,salvage=0
 const e=new Euler(),q=new Quaternion(),target=new Vector3()
 const out={run:0,sit:0,swim:0,hang:0,bank:0,sink:0,grip:0,stow:false}
 let state,w,branch,stroke=0,time=0,quiet=0,free=false
 const mix=(name,amount,x,y=0,z=0,order='YXZ')=>{
   if(amount>.001)pose.get(name).slerp(q.setFromEuler(e.set(x,y,z,order)),amount)
 }
 function back(amount,pitch,turn,bank,nod){
   mix('spine_01',amount,.43*pitch,.36*turn,.32*bank)
   mix('spine_03',amount,.36*pitch,.41*turn,.4*bank)
   mix('spine_05',amount,.21*pitch,.23*turn,.28*bank)
   mix('neck_01',amount,-.36*pitch,0,-.4*bank)
   mix('head',amount,-.48*pitch+nod,-.65*turn,-.32*bank)
 }
 function arm(side,s,amount,pitch,spread,bend,yaw=0){
   mix('upperarm_'+side,amount,pitch,-s*yaw,s*(spread-PI/2),'XYZ')
   mix('lowerarm_'+side,amount,bend,-s*.09)
   mix('hand_'+side,amount,.03)
 }
 return Object.assign(out,{
   begin(dt,t,input){
     state=input;w=input.wild;time=t
     down=damp(down,input.downed&&!input.airborne&&!(w?.swim>.2)?1:0,input.downed?6:10,dt)
     if(down<.001)down=0
     free=!!w&&!input.cinema&&!input.technique&&!input.concord&&!input.cast&&!input.dodge&&!input.hit&&
       !input.work&&!input.ride&&!input.parkour&&!input.guarded&&!input.parry&&!input.petting&&!input.greeting
     if(w?.canopy)branch=w.canopy
     if(input.downed&&w)free=true
     // Clear residual hand contacts on an avatar switch, before jump classification.
     if(rig.human)out.run=0
     leap.begin(dt,input,free,out.run)
     out.leaping=leap.active
     out.run=free&&!rig.human?damp(out.run,w.canopy||w.swim>.05||input.downed||input.airborne||input.locked||input.slide>.01?0:w.run||0,input.airborne?30:15,dt):0
     crawl.begin(dt,input,out.run)
     out.contact=crawl.contact
     out.hang=free?damp(out.hang,w.canopy?1:0,w.canopy?29:18,dt):0
     canopy.begin(dt,t,branch,out.hang,input)
     out.sit=free?damp(out.sit,w.sit&&!input.downed?1:0,w.sit?5:13,dt):0
     out.swim=free&&w.swim>.001?w.swim:0
     out.stow=leap.stow||free&&!!(w.canopy||out.run>.12||rig.human&&w.run>.12||w.sit||w.swim>.12||input.downed)
     out.down=free?down:0
     out.grip=max(out.run,(branch?.kind==='tree'?.34:.9)*out.hang)
     if(out.swim>.1)out.grip=.17
     quiet=free?damp(quiet,w.idle>1.4&&!w.sit?1:0,7,dt):0
     const pace=min(7,input.speed||0)
     stroke+=dt*3.2
     power=damp(power,out.swim>.05&&!input.downed?max(smoothstep(pace,.1,2),.36*smoothstep(w?.depth||0,.14,.85)):0,10,dt)
     salvage=damp(salvage,w?.salvage?smoothstep(w.salvage,0,.35):0,16,dt)
     phase=(phase+dt*(.39+.122*pace))%1
     dive=damp(dive,.32*smoothstep(w?.depth||0,.08,1)+clamp((w?.vertical||0)*.11,-.34,.28),8,dt)
     if(w)w.stroke=phase
     let bank=0,sink=0
     if(w&&input.floor&&!input.airborne&&!input.ride&&!input.parkour&&!input.dodge&&!input.technique&&!input.cast&&!out.swim){
       const c=cos(root.rotation.y),s=sin(root.rotation.y),{x,y,z}=root.position
       const left=input.floor(x+.19*c,z-.19*s)-y,right=input.floor(x-.19*c,z+.19*s)-y
       if(abs(left)<.34&&abs(right)<.34){
         bank=clamp((left-right)*1.15,-.205,.205)
         sink=clamp(-min(left,right),0,.15)*.75
       }
     }
     out.bank=damp(out.bank,bank,17,dt)
     out.sink=damp(out.sink,sink,19,dt)
   },
   hips(pelvis){
     const p=pelvis.position
     p.y-=out.sink
     leap.hips(p,mix)
     crawl.hips(p,mix)
     p.y=lerp(p.y,.23,out.sit);p.z-=.14*out.sit
     p.y=lerp(p.y,.89+.18*power+.046*sin(phase*2*PI-.7),out.swim)
     p.y=lerp(p.y,.366+.012*sin(time*2.6),out.down)
     p.z-=.125*out.down
     if(branch?.kind==='glider')p.y=lerp(p.y,1,out.hang)
     else canopy.hips(p,mix)
   },
   ankle(s,x,y,z,pitch){
     const {run,swim,sit,hang}=out
     if(leap.active)({x,y,z,pitch}=leap.ankle(s,x,y,z,pitch))
     if(run)({x,y,z,pitch}=crawl.ankle(s,x,y,z,pitch))
     x=lerp(x,s*.31,sit);y=lerp(y,.113,sit)
     z=lerp(z,.56+.05*s,sit);pitch=lerp(pitch,-.6,sit)
     const kick=s*sin(2*stroke)
     y=lerp(y,.95+.195*kick,swim)
     z=lerp(z,-.85+.08*abs(kick),swim)
     pitch=lerp(pitch,1.31+.19*kick,swim)
     if(hang>.001){
       if(branch.kind!=='glider')return canopy.ankle(s,x,y,z,pitch)
       x=lerp(x,s*.24,hang)
       y=lerp(y,.31+.065*s*sin(time*4),hang)
       z=lerp(z,-.38+.12*s,hang)
       pitch=lerp(pitch,.57,hang)
     }
     if(out.down){
       x=lerp(x,s*.24,out.down)
       y=lerp(y,s>0?.125:.16,out.down)
       z=lerp(z,s>0?.26:-.57,out.down)
       pitch=lerp(pitch,s>0?0:1.19,out.down)
     }
     return {x,y,z,pitch}
   },
   upper(){
     if(!free)return
     const {run,swim,hang,sit}=out
     const idle=w.idle%18,stretch=quiet*wave(idle,5,8.9),gear=quiet*wave(idle,11,13.65)
     const rain=quiet*min(1,2*(w.rain||0))*wave(idle,1.75,5)
     const glance=quiet*wave(idle,2,7)
     const reach=w.reach||0,loot=w.action==='treasure',door=w.action==='archive'
     mix('head',glance,.07,clamp(w.look||sin(time)*.45,-.82,.82),.07)
     mix('head',gear,.49,-.24,.12)
     mix('head',rain,-.17,.24,-.15)
     mix('spine_03',stretch,-.18,.23,-.14)
     arm('l',1,stretch,-2.68,.51,-.44)
     arm('l',1,gear,-.67,.02,-1.35,-.46)
     arm('l',1,rain,-1.3,.24,-1.43,-.19)
     arm('l',1,reach,door?-1.5:loot?-.95:-1.18,.13,door?-.12:-.56)
     back(reach,loot?.85:door?.29:.38,-.25,.11,loot?.44:.03)
     back(sit,.16,sin(time*.8)*.13,.03,.03)
     leap.upper(back,arm,mix)
     crawl.upper(back,arm)
     back(swim,.39+power*.79+dive,.06*sin(stroke),.07*cos(phase*2*PI),-.12)
     back(out.down,1.13+.04*sin(time*2.6),.17,.24,.79)
     if(hang>.001&&branch.kind==='glider')back(hang,.22,0,0,-.33)
     else canopy.upper(back,arm,mix)
     for(const s of [-1,1]){
       const side=s===1?'l':'r'
       arm(side,s,sit,-.47,.52,-.15)
       // Scull at rest, then transition into the baked frog kick and pull.
       const kick=s*sin(stroke)
       mix('thigh_'+side,swim,-.46+.29*kick,.075*s,s*.23)
       mix('calf_'+side,swim,1.02-.25*kick)
       mix('foot_'+side,swim,.49)
       arm(side,s,swim,-.37-.41*kick,.87+.3*cos(stroke),-.65-.29*kick)
       arm(side,s,out.down,-.03,.28,s>0?-.99:-.26)
       if(hang>.001&&branch.kind==='glider')arm(side,s,hang,-2.79,.29,-.51)
     }
     breaststroke(pose,phase,power*swim,dive)
     if(salvage>.01){
       const pull=smoothstep(w?.salvage||0,.58,.97),weight=salvage*swim
       back(weight,1.16-.29*pull,.2,.11,.33)
       arm('r',-1,weight,-.52-.21*pull,.17,-.15-.96*pull,.24)
     }
   },
   shoulders(){crawl.shoulders(mix);canopy.shoulders(mix)},
   contacts(){
     if(!free||max(out.hang,out.run,out.down)<.015)return
     const a=root.rotation.y,fx=sin(a),fz=cos(a)
     for(const s of [-1,1]){
       const side=s===1?'l':'r'
       let weight
       if(out.down>.01){
         target.set(s*.3,s>0?.54:.139,s>0?.26:.43)
         root.localToWorld(target)
         if(state.floor)target.y+=clamp(state.floor(target.x,target.z)-root.position.y,-.15,.18)
         weight=out.down
       }else if(out.hang>out.run){
         weight=out.hang
         if(branch.kind==='tree'){
           canopy.palm(side,s,fx,fz)
           continue
         }else{
           // The bottom ends of the glider cords move with the bank and fold.
           if(branch.kind==='glider'){
             if(branch[side])target.copy(branch[side])
             else root.localToWorld(target.set(s*.42,2,.16))
             if(branch.axis)line.copy(branch.axis)
             else line.set(fz,0,-fx)
           }else{
             if(branch.x==null)line.set(0,1,0)
             else line.set(branch.x-branch.hx,branch.y-branch.hy,branch.z-branch.hz).normalize()
             target.set(branch.hx,branch.hy,branch.hz).addScaledVector(line,.105*s)
           }
           catchGrip({fx,fz},side,s,target,weight,line)
           continue
         }
       }else{
         crawl.hand(side,s,fx,fz)
         continue
       }
       plant({fx,fz},{target,side,s,weight})
     }
   }
 })
}
