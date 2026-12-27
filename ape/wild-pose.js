import {Euler,Quaternion,Vector3,MathUtils} from 'three'
import {grasp,treeStep} from './contacts.js'
import {breaststroke} from './swimming.js'
const {sin,cos,abs,min,max,PI}=Math
const {clamp,damp,lerp,smoothstep}=MathUtils
const wave=(time,a,b)=>sin(PI*clamp((time-a)/(b-a),0,1))**2

// Secondary animation layer. Lower-body targets are solved before the leg IK.
// Hand plants run after the clavicles, deltoids and arm twist helpers.
export function wildPose(root,pose,plant,rig){
 const catchGrip=grasp(rig,plant),line=new Vector3()
 let power=0,dive=0,phase=0,down=0,salvage=0
 const e=new Euler(),q=new Quaternion(),target=new Vector3()
 const out={run:0,sit:0,swim:0,hang:0,bank:0,sink:0,grip:0,stow:false}
 let state,w,branch,length=4,stroke=0,cycle=0,time=0,quiet=0,free=false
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
     out.run=free?damp(out.run,w.canopy||w.swim>.05||input.downed?0:w.run||0,input.airborne?22:14,dt):0
     out.hang=free?damp(out.hang,w.canopy?1:0,w.canopy?29:18,dt):0
     out.sit=free?damp(out.sit,w.sit&&!input.downed?1:0,w.sit?5:13,dt):0
     out.swim=free&&w.swim>.001?w.swim:0
     out.stow=free&&!!(w.canopy||w.run>.12||w.sit||w.swim>.12||input.downed)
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
   hips(pelvis,stride,distance){
     length=distance
     cycle=stride
     const p=pelvis.position
     p.y-=out.sink
     p.y=lerp(p.y,.414+.036*sin(2*cycle-.35),out.run)
     p.z-=.13*out.run
     p.y=lerp(p.y,.23,out.sit);p.z-=.14*out.sit
     p.y=lerp(p.y,.89+.18*power+.046*sin(phase*2*PI-.7),out.swim)
     p.y=lerp(p.y,.366+.012*sin(time*2.6),out.down)
     p.z-=.125*out.down
     p.y=lerp(p.y,branch?.kind==='tree'?.93:1,out.hang)
   },
   ankle(s,x,y,z,pitch){
     const {run,swim,sit,hang}=out
     if(run){
       const u=(cycle/(2*PI)+(s<0?.5:0)+.38)%1
       const contact=.72/length,flight=max(0,(u-contact)/(1-contact))
       y=lerp(y,.116+.29*sin(PI*flight)**2,run)
       z=lerp(z,-.39+(flight?.72*smoothstep(flight,.12,.89)-.36:.36-u*length),run)
       pitch=lerp(pitch,.65*wave(flight,0,.74),run)
     }
     x=lerp(x,s*.31,sit);y=lerp(y,.113,sit)
     z=lerp(z,.56+.05*s,sit);pitch=lerp(pitch,-.6,sit)
     const kick=s*sin(2*stroke)
     y=lerp(y,.95+.195*kick,swim)
     z=lerp(z,-.85+.08*abs(kick),swim)
     pitch=lerp(pitch,1.31+.19*kick,swim)
     if(hang>.001){
       const tree=branch.kind==='tree',step=tree&&treeStep(branch.phase||0,-s),sail=branch.kind==='glider'
       x=lerp(x,s*(tree?.22:sail?.24:.16),hang)
       y=lerp(y,tree?.43+.82*step.lift:sail?.31+.065*s*sin(time*4):.24+.22*abs(branch.theta)+s*.064,hang)
       z=lerp(z,tree?.29-.15*step.release:sail?-.38+.12*s:.58*sin(branch.theta)-.1+s*.13,hang)
       pitch=lerp(pitch,tree?-.52:.57,hang)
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
     back(run,1.58+.095*sin(2*cycle),.21*sin(cycle),.085*cos(cycle),-.1)
     back(swim,.39+power*.79+dive,.06*sin(stroke),.07*cos(phase*2*PI),-.12)
     back(out.down,1.13+.04*sin(time*2.6),.17,.24,.79)
     const tree=branch?.kind==='tree',beat=sin(branch?.phase||0)
     if(hang>.001)back(hang,tree?.19:branch.kind==='glider'?.22:-branch.theta,tree?.13*beat:0,tree?.095*beat:0,-.33)
     for(const s of [-1,1]){
       const side=s===1?'l':'r'
       arm(side,s,sit,-.47,.52,-.15)
       arm(side,s,run,-1.05+.29*s*sin(cycle),.23,-.25)
       // Scull at rest, then transition into the baked frog kick and pull.
       const kick=s*sin(stroke)
       mix('thigh_'+side,swim,-.46+.29*kick,.075*s,s*.23)
       mix('calf_'+side,swim,1.02-.25*kick)
       mix('foot_'+side,swim,.49)
       arm(side,s,swim,-.37-.41*kick,.87+.3*cos(stroke),-.65-.29*kick)
       arm(side,s,out.down,-.03,.28,s>0?-.99:-.26)
       if(hang>.001)arm(side,s,hang,tree?-1.83-.35*s*beat:-2.79,.29,-.51)
     }
     breaststroke(pose,phase,power*swim,dive)
     if(salvage>.01){
       const pull=smoothstep(w?.salvage||0,.58,.97),weight=salvage*swim
       back(weight,1.16-.29*pull,.2,.11,.33)
       arm('r',-1,weight,-.52-.21*pull,.17,-.15-.96*pull,.24)
     }
   },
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
           const step=treeStep(branch.phase,s)
           const r=branch.radius||1,x=min(.236,r*.73)
           const reach=.5+r-Math.sqrt(r*r-x*x)-.115-.14*step.release
           target.set(s*x,1.59+step.lift,reach)
           root.localToWorld(target)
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
         weight=out.run
         const u=(cycle/(2*PI)+(s<0?.5:0))%1,contact=.53/length
         const recovery=max(0,(u-contact)/(1-contact))
         target.set(s*.29,.18+.271*sin(PI*recovery)**2,recovery?.095+.53*smoothstep(recovery,.08,.91):.625-u*length)
         root.localToWorld(target)
         if(state.floor)target.y+=clamp(state.floor(target.x,target.z)-root.position.y,-.18,.19)
       }
       plant({fx,fz},{target,side,s,weight})
     }
   }
 })
}
