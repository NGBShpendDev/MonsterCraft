// The ape: OpenApe's traversal, stride and chase camera, plus trunk climbing,
// liana swings and a leaf glider.
import * as T from 'three'
import {createTraversal,cameraBlocked} from '../ape/parkour.js'
import {stride,steer} from '../ape/stride.js'
import {chase,rollRate} from '../ape/follow.js'
import {river} from '../ape/wild-travel.js'
import {sound} from '../ape/foley.js'
import {height,nearby} from './world.js'
import {half} from './layout.js'
const {sin,cos,atan2,hypot,min,max,abs,exp,PI,sign}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {clamp,damp,smoothstep,lerp}=T.MathUtils
export function createPlayer(G){
  const {camera,hero,input:I}=G,p=G.p=V(),vel=G.velocity=V(),aim=G.aim=V(0,0,-1),dash=V(0,0,-1)
  const swim=river(),steps=stride(),follow=chase(),solids=[]
  const floor=(x,z)=>P.mount?max(height(x,z),-P.mount.h*.45):swim.active?swim.floor(height(x,z),height(x,z)):height(x,z)
  const travel=createTraversal(floor)
  const P=G.player={yaw:0,pitch:.16,zoom:4.6,falling:false,dy:0,dodge:0,hurt:0,cast:0,parry:0,lastSpell:0,spellBranch:null,work:null,climb:null,swing:null,glide:false,swim,steps,travel,arm:5,speed:0,face:0,sight:0,shake:0,iframes:0,idle:0,dead:false,sit:false,mount:null}
  const wild={run:0,canopy:null,sit:false,swim:0,idle:0,reach:0,look:0,depth:0,dive:0,rain:0,cameraDip:0}
  let cool=0,air=0,run=0,shoulder=1,lockW=0,tall=0
  const look=V(),goal=V(),q=V(),kick=V()
  // ---- the liana and the glider leaf
  const vineGeo=new T.CylinderGeometry(.028,.034,1,7,12);vineGeo.translate(0,-.5,0)
  const vine=new T.Mesh(vineGeo,new T.MeshStandardMaterial({color:0x4a5a2a,roughness:.9}));vine.castShadow=true;vine.visible=false;G.scene.add(vine)
  const leafShape=new T.PlaneGeometry(2.3,1.15,16,8),lp=leafShape.attributes.position
  for(let i=0;i<lp.count;i++){const x=lp.getX(i)/1.15,y=lp.getY(i)/.575;const w=Math.sqrt(max(0,1-x*x*.96));lp.setXYZ(i,x*1.15,-.34*x*x-.10*y*y*w+.05*cos(x*28)*abs(y),y*.575*w)}
  leafShape.computeVertexNormals();const leaf=new T.Mesh(leafShape,new T.MeshStandardMaterial({color:0x4d7f2c,side:T.DoubleSide,roughness:.6}));leaf.castShadow=true;leaf.visible=false;G.scene.add(leaf)
  P.reset=(x,z,yaw=0,y)=>{p.set(x,y??max(height(x,z),0),z);vel.set(0,0,0);P.yaw=yaw;P.climb=P.swing=null;P.work=null;travel.reset();steps.reset();swim.reset();follow.reset();P.falling=false;P.dy=0;look.copy(p);camera.position.copy(p).add(q.set(-sin(yaw)*4,2,cos(yaw)*4))}
  P.launch=up=>{travel.launch(up);P.falling=true;P.dy=up}
  P.knock=(dir,power,up=0)=>{kick.addScaledVector(dir,power);if(up)P.launch(up)}
  P.busy=()=>!!(P.mount||P.work||P.climb||P.swing||travel.active||P.dodge>0||swim.active)
  const stam=n=>{G.stats.stamina=max(0,G.stats.stamina-n);G.stats.rest=.6}
  // Travelling is practice for the wayfinder.
  const went={},far=(k,d,per)=>{went[k]=(went[k]||0)+d;if(went[k]>=per){went[k]=0;G.growth.practise('wayfinder',1)}}
  function tryClimb(dir){
    if(cool>0||!P.falling||!I.down('jump')||G.stats.stamina<5||I.down('vine'))return
    for(const a of solids){if(!a.tree||a.r>2.4)continue;const dx=a.x-p.x,dz=a.z-p.z,d=hypot(dx,dz)
      if(d-a.r<.95&&d>.2&&dx*dir.x+dz*dir.z>.5*d){const base=height(a.x,a.z);P.climb={kind:'tree',a,angle:atan2(-dx,-dz),phase:0,y:p.y,top:base+a.tree.s*({cypress:11,kapok:17,broad:5.4,mangrove:3.4,palm:7.2,dead:6}[a.tree.kind]),base,fx:-dx/d,fz:-dz/d};travel.reset();vel.set(0,0,0);sound('step');return}}
  }
  function climb(dt,dir){
    const m=P.climb,a=m.a;let drive=-(dir.x*m.fx+dir.z*m.fz),around=dir.x*m.fz-dir.z*m.fx
    if(I.x||I.z){drive=I.z;around=I.x*(cos(P.yaw)*m.fz-sin(P.yaw)*m.fx>0?1:-1)}
    const rate=I.down('sprint')?1.55:1;m.angle+=around*dt*1.7/max(.6,a.r);m.fx=sin(m.angle);m.fz=cos(m.angle)
    const old=p.y;p.y=clamp(p.y+drive*dt*3.1*rate,m.base+.1,m.top);const r=a.r*(1-.25*smoothstep(p.y-m.base,0,m.top-m.base))+.5,k=1-exp(-dt*18)
    p.x+=(a.x+m.fx*r-p.x)*k;p.z+=(a.z+m.fz*r-p.z)*k;m.phase+=(p.y-old)*4.6+abs(around)*dt*3;stam(dt*(drive||around?6*rate:1.5)*(G.stats.grip||1));far('climb',abs(p.y-old),3)
    P.dy=0;P.falling=true;P.face=atan2(-m.fx,-m.fz)
    if(I.hit('jump')){const d=dir.lengthSq()>.1&&(dir.x*m.fx+dir.z*m.fz>-.2)?dir:q.set(m.fx,0,m.fz);vel.set(d.x*7.4,0,d.z*7.4);P.launch(7.6);P.climb=null;cool=.4;sound('roll');G.fx.emit(p,0xa8c070,.7,8)}
    else if(I.down('low')||G.stats.stamina<=0||p.y<=m.base+.11&&drive<0){P.climb=null;cool=.4;P.launch(-1);vel.set(m.fx*1.5,0,m.fz*1.5)}
  }
  // The liana: a pendulum hung from the nearest strong bough ahead.
  P.anchor=null
  function findAnchor(){
    let best=null,score=1e9
    for(const t of G.flora.near(p.x,p.z,19)){if(!['cypress','kapok','broad'].includes(t.kind))continue
      const h=t.s*({cypress:12.5,kapok:19,broad:7.4}[t.kind]),dx=t.x-p.x,dz=t.z-p.z,d=hypot(dx,dz);if(d<2.5)continue
      const off=t.r+1.9,sx=cos(P.yaw),sz=sin(P.yaw),side=sign(-(dx*sx+dz*sz))||1,ax=t.x+sx*side*off,az=t.z+sz*side*off,ay=height(t.x,t.z)+h,f=(ax-p.x)*aim.x+(az-p.z)*aim.z,l=hypot(ax-p.x,az-p.z)
      if(f<l*.45||ay-p.y<4||ay-p.y>19)continue;const s=l+abs((ax-p.x)*sx+(az-p.z)*sz)*1.4;if(s<score){score=s;best={x:ax,y:ay,z:az}}}
    return best
  }
  function swing(dt,dir){
    const m=P.swing;m.age+=dt;q.set(p.x-m.x,p.y+1.7-m.y,p.z-m.z)
    const want=max(3.4,m.len-dt*1.2);m.len=want
    vel.y=P.dy;P.dy-=20*dt;vel.y=P.dy;if(dir.lengthSq())vel.addScaledVector(dir,dt*7.5)
    let nx=p.x+vel.x*dt,ny=p.y+P.dy*dt,nz=p.z+vel.z*dt;q.set(nx-m.x,ny+1.7-m.y,nz-m.z);const l=q.length()
    if(l>m.len){q.multiplyScalar(1/l);const out=vel.x*q.x+P.dy*q.y+vel.z*q.z;if(out>0){vel.x-=q.x*out;P.dy-=q.y*out;vel.z-=q.z*out}nx=m.x+q.x*m.len;ny=m.y+q.y*m.len-1.7;nz=m.z+q.z*m.len}
    vel.y=0;p.set(nx,ny,nz);const g=floor(p.x,p.z),s=hypot(vel.x,vel.z);if(s>.5){m.fx=vel.x/s;m.fz=vel.z/s}
    m.theta=clamp((p.x-m.x)*m.fx/m.len+(p.z-m.z)*m.fz/m.len,-1,1);P.face=atan2(m.fx,m.fz);stam(dt*3*(G.stats.grip||1));far('swing',s*dt,14)
    const u=.93/hypot(m.x-p.x,m.y-p.y-1,m.z-p.z);m.hx=p.x+(m.x-p.x)*u;m.hy=p.y+1+(m.y-p.y-1)*u;m.hz=p.z+(m.z-p.z)*u
    let bump=p.y<g+.05;for(const a of solids)if(a.top==null?hypot(p.x-a.x,p.z-a.z)<a.r+.35:0)bump=true
    if(I.hit('jump')||!I.down('vine')&&m.age>.15||bump||G.stats.stamina<=0){const boost=I.hit('jump')||!bump;P.swing=null;cool=.3;const k=boost?1.12:.4;vel.x*=k;vel.z*=k;const s2=hypot(vel.x,vel.z);if(s2>15){vel.x*=15/s2;vel.z*=15/s2}P.launch(boost?clamp(P.dy*.7+5.2,3.5,9.5):0);sound('roll')}
  }
  P.tick=(dt,t)=>{
    const st=G.stats,tech=G.combat?.action,dead=P.dead
    cool=max(0,cool-dt);P.hurt=max(0,P.hurt-dt);P.iframes=max(0,P.iframes-dt)
    const live=!dead&&!G.ui?.modal&&!G.talking
    if(live||dead){const k=.0022*I.sensitivity;P.yaw+=I.dx*k;P.pitch=clamp(P.pitch+I.dy*k*(I.invert?-1:1),-.62,1.25)}
    if(I.wheel&&live&&!G.build?.active)P.zoom=clamp(P.zoom+I.wheel*.45,2.4,9)
    const ride=P.mount,f_=ride?.f;nearby(p.x,p.z,4,solids);if(ride)for(let i=0;i<solids.length;i++){const a=solids[i];if(!a.w&&a.r&&!a.deck)solids[i]={...a,r:a.r+ride.r*.35}}
    for(const o of G.actors?.()||[])if(o.solid&&hypot(o.pos.x-p.x,o.pos.z-p.z)<o.solid+3)solids.push({x:o.pos.x,z:o.pos.z,r:o.solid,person:true,h:o.h||1.8,bottom:o.pos.y>p.y+2.5?o.pos.y:null})
    const locked=G.combat?.locked;lockW=damp(lockW,locked?1:0,8,dt)
    if(locked){const a=atan2(locked.pos.x-p.x,p.z-locked.pos.z)-P.yaw;P.yaw+=clamp(atan2(sin(a),cos(a))*(1-exp(-dt*11)),-dt*5.7,dt*5.7)}
    aim.set(sin(P.yaw),0,-cos(P.yaw))
    const fx=live?I.z:0,sx=live?I.x:0,throttle=min(1,hypot(fx,sx)),dir=q.clone().set(aim.x*fx+cos(P.yaw)*sx,0,aim.z*fx+sin(P.yaw)*sx)
    if(dir.lengthSq()>0)dir.normalize()
    if(dir.lengthSq()&&P.work&&!P.work.still)P.work=null
    if(P.sit&&(dir.lengthSq()||I.hit('jump')))P.sit=false
    const bed=height(p.x,p.z),was=swim.active
    swim.update(dt,bed,!ride&&!travel.supported&&!travel.active&&!P.climb&&!P.swing&&(!P.falling||p.y<-.4&&P.dy<=0),live&&I.down('low'),live&&I.down('jump')||dead,st.breathRank||0)
    if(was!==swim.active){steps.reset();travel.cancelInput();sound('splash');G.fx.emit(q.set(p.x,.05,p.z),0x9fd6c0,1.1,9);G.water.ripple(p.x,p.z,1.6)}
    const wet=bed<-.05&&p.y<.05&&!travel.supported,deep=wet&&!swim.active&&!(ride&&ride.t.swim)
    // ---- what the ape wants to do
    let jump=live&&I.hit('jump'),fromX=p.x,fromZ=p.z,parkour=null,airstep=false
    const sprintKey=live&&I.down('sprint'),sprint=!tech&&!G.combat?.drawing&&dir.lengthSq()>0&&!P.guarding&&steps.sprint(sprintKey,st.stamina)&&!P.work
    if(live&&!ride&&I.hit('dodge')&&!P.busy()&&st.stamina>=14&&!(tech&&tech.m.ultimate)){
      P.dodge=1;P.dodgeFree=.3;P.iframes=.32+(st.dodgeBonus||0);dash.copy(dir.lengthSq()?dir:q.set(-aim.x,0,-aim.z));stam(16);G.combat?.cancel();sound('roll');P.guarding=false}
    if(P.dodge>0)P.dodge=max(0,P.dodge-dt/.46)
    if(live&&!P.busy()&&!tech&&jump&&P.sight)P.sight=0
    air=P.falling?air+dt:0
    if(ride){}else if(live&&I.hit('vine')&&(P.falling||p.y>floor(p.x,p.z)+1)&&!P.climb&&!P.swing&&st.stamina>8&&!swim.active){const a=findAnchor();if(a){P.swing={...a,age:0,len:hypot(a.x-p.x,a.y-p.y-1.7,a.z-p.z)*.97,fx:aim.x,fz:aim.z,theta:0,kind:'vine'};travel.reset();G.combat?.cancel();P.glide=false;sound('take')}else G.hud?.toast('No bough close enough for a liana')}
    else if(live&&I.hit('vine')&&!P.falling)G.hud?.toast('Jump first, then hold F to swing on a liana')
    if(!P.climb&&!P.swing&&live&&!ride)tryClimb(dir)
    // A storm heron climbs while jump is held.
    if(ride?.t.fly&&live&&I.down('jump')&&P.falling&&air>.16&&st.stamina>1&&p.y-floor(p.x,p.z)<46){P.rise=damp(G.t-P.flew<.1?P.rise:max(P.dy,0),5.6,4,dt);P.flew=G.t;P.dy=P.rise;travel.launch(P.dy);stam(dt*7);far('fly',dt*6,30)}
    const canGlide=(!ride||ride.t.fly)&&st.glide!==false&&P.falling&&(I.down('jump')||I.down('vine'))&&P.dy<-.5&&air>.5&&!P.climb&&!P.swing&&!tech&&st.stamina>1&&live&&p.y-floor(p.x,p.z)>1.4
    if(canGlide&&!P.glide)sound('take');P.glide=canGlide;if(P.glide&&!ride){stam(dt*4.5*(st.grip||1));far('glide',dt*7,16)}
    run=damp(run,sprint&&hypot(vel.x,vel.z)>6.6&&!P.falling&&!wet&&!locked&&!P.guarding&&P.dodge<=0?1:0,sprint?1.5:9,dt)
    const rate=(ride?f_.ride*(deep?.5:1):(swim.active?4.2*(st.swim||1):deep?3.1:5.4+1.5*run)*(st.speed||1)*(1+(G.aura?.speed||0)))*(P.guarding?.42:G.combat?.drawing?.55:1)*(P.slow>t?.62:1)
    const free=!ride&&!swim.active&&!P.climb&&!P.swing&&!tech&&P.dodge<=0&&!P.work&&!travel.active
    const plunge=free&&P.falling&&P.dy<=0&&live&&I.down('low')&&!travel.coast
    P.sight=damp(P.sight,live&&!ride&&(I.down('aim')||G.combat?.drawing)&&G.combat?.ranged&&!P.busy()?I.down('aim')?1:.55:0,12,dt);const sight=P.sight>.3
    if(live&&I.hit('low')&&free&&!P.falling&&steps.glide(hypot(vel.x,vel.z))){sound('roll');stam(6)}
    const terrain=steps.approach(dt,p,vel,dir,travel.surface,{active:free,wet,air:P.falling,plunge,care:sight&&!sprint&&!steps.sliding})
    if(free&&!P.falling&&steps.sliding)steps.carve(vel,dir,dt,jump)
    const sliding=steps.update(vel,dt,swim.active||P.falling||P.dodge>0||tech||jump||P.work)
    if(!P.climb&&!P.swing&&!travel.coast&&!sliding&&steps.spring!==1){const pace=rate*(sprint?1.55:1)*terrain*throttle;steer(vel,dir.x,dir.z,P.glide?max(pace,7.5*throttle):P.work?0:pace,P.falling,dt)}
    if(tech){vel.copy(tech.dir).multiplyScalar(tech.stride||0);if(tech.freedom)vel.addScaledVector(dir,rate*tech.freedom)
      const rem=tech.m.contact-tech.age;if(P.falling&&tech.m.form==='leap'&&rem<.23)travel.launch(min(-1,(travel.surface(p.x,p.z)-p.y)/max(dt,rem+dt)))}
    kick.multiplyScalar(exp(-dt*7));
    if(sprint&&!P.falling)far(ride?'ride':'sprint',hypot(vel.x,vel.z)*dt,ride?90:60);if(sprint)stam(ride?(f_.tireless?0:dt*4):dt*(9+3*run)*(st.tail||1));else{st.rest=max(0,(st.rest||0)-dt);if(!st.rest)st.stamina=min(st.maxStamina,st.stamina+dt*(P.guarding?9:23)*(st.stamRegen||1)*(st.hunger>8?1:.55))}
    let ground
    if(P.climb){climb(dt,dir);ground=p.y}
    else if(P.swing){swing(dt,dir);ground=floor(p.x,p.z)}
    else{
      const roll=P.dodge>0?rollRate(P.dodge-dt/.46,dt):0
      const inp={x:dir.x,z:dir.z,plunge,glide:P.glide,rank:3,leap:(run>.65||ride&&sprint)&&st.stamina>=8,windstep:!ride&&!P.glide&&st.stamina>=12,jump:jump&&!tech&&!swim.active&&!P.work,cut:I.up('jump'),drop:live&&I.down('low'),sprint,
        enabled:!ride&&!swim.active&&!tech&&P.dodge<=0&&!P.work&&!P.guarding&&live,dash:roll?q.set(dash.x*roll,0,dash.z*roll).clone():null}
      if(kick.lengthSq()>.05){p.x+=kick.x*dt;p.z+=kick.z*dt}
      const r=travel.advance(dt,p,vel,solids,inp)
      if(r.leapt)stam(8)
      if(r.stepped){stam(12);steps.bound=1;airstep=true;sound('roll');G.fx.emit(p,0x9fe6b0,1.3,12)}
      if(r.impact>8){sound('step');P.shake=max(P.shake,min(.5,(r.impact-8)*.04));G.fx.dust?.(p,r.impact>13?16:8)
        if(plunge&&r.impact>11){sound('impact');G.combat?.slam?.(r.impact)}
        else if(r.impact>17&&!wet){if(sprintKey){P.dodge=.7;dash.copy(dir.lengthSq()?dir:aim)}else G.hurt?.((r.impact-17)*5,'fall')}}
      const old=parkourKind;parkour=r.pose;ground=r.ground;P.falling=r.airborne;P.dy=r.dy;parkourKind=parkour?.kind;if(parkour&&old!==parkour.kind&&parkour.kind!=='climb'){sound('step');stam(4)}
    }
    const R=half*.985;p.x=clamp(p.x,-R,R);p.z=clamp(p.z,-R,R)
    // ---- facing, pose and footsteps
    const dx=p.x-fromX,dz=p.z-fromZ,moved=hypot(dx,dz),f=hero.root,speed=hypot(vel.x,vel.z);P.speed=moved/max(dt,1e-3)
    let face=f.rotation.y;const e=locked||G.combat?.target
    if(tech)face=atan2(tech.dir.x,tech.dir.z);else if(P.climb||P.swing)face=P.face;else if(parkour)face=parkour.face
    else if((locked||P.guarding||P.cast>.2)&&e&&!sprint&&P.dodge<=0)face=atan2(e.pos.x-p.x,e.pos.z-p.z);else if(sight||P.guarding||P.cast>0||P.bow?.aim)face=atan2(aim.x,aim.z)
    else if(P.work)face=atan2(P.work.x-p.x,P.work.z-p.z);else if(G.talking)face=atan2(G.talking.pos.x-p.x,G.talking.pos.z-p.z);else if(speed>.3)face=atan2(vel.x,vel.z)
    const delta=atan2(sin(face-f.rotation.y),cos(face-f.rotation.y)),turn=clamp(delta*(1-exp(-dt*17)),-dt*(tech||parkour?40:14),dt*(tech||parkour?40:14));f.rotation.y+=ride?clamp(turn,-dt*4.2,dt*4.2):turn;f.position.copy(p);if(ride){f.position.y+=G.pets.saddleY(ride);const zb=G.pets.back(ride);f.position.x+=sin(ride.yaw)*zb;f.position.z+=cos(ride.yaw)*zb;if(ride.body){f.rotation.x=ride.body.rotation.x*.7;f.rotation.order='YXZ'}}else f.rotation.x=0
    const a=f.rotation.y,canopy=P.climb||P.swing
    P.idle=speed<.2&&!tech&&!P.work&&!P.falling&&!locked?P.idle+dt:0
    wild.canopy=canopy;wild.run=run;wild.swim=swim.blend;wild.depth=swim.depth;wild.dive=max(0,-swim.vertical)*.2;wild.idle=P.idle;wild.sit=P.sit;wild.rain=G.rain||0;wild.look=sin(t*.6)*.4;wild.reach=damp(wild.reach,P.reach?1:0,9,dt)
    const s=P.pose={wild,footwork:steps,slide:steps.weight,aimWeight:P.sight,technique:tech,guarded:P.guarding,style:G.save.school,bow:P.bow,speed:tech&&!tech.freedom?0:min(speed,moved/max(dt,1e-3)+.01),airborne:P.falling&&!swim.active,vertical:P.dy,clearance:p.y-ground,turnRate:turn/max(dt,1e-3),
      cast:P.cast,dodge:P.dodge,work:P.work?P.work.phase:0,workType:P.work?.type,floor:travel.surface,parkour,moveX:(dx*cos(a)-dz*sin(a))/max(.001,moved),moveZ:(dx*sin(a)+dz*cos(a))/max(.001,moved),dodgeYaw:atan2(dash.x,dash.z)-a,hit:P.hurt/.46,parry:P.parry,spell:P.lastSpell,spellBranch:P.spellBranch,locked:!!locked||sight||P.guarding,greeting:P.wave||0,combo:G.combat?.combo||0}
    if(ride)Object.assign(s,{ride:true,speed:0,airborne:false,vertical:0,clearance:0,parkour:null,dodge:0,turnRate:0})
    const contact=hero.update(dt,t,s)
    if(contact&&!ride){G.step?.(wet);if(!swim.active)sound(wet?'splash':'step');if(wet){G.water.ripple(p.x,p.z,.7);G.fx.emit(q.set(p.x,.03,p.z),0x8fae98,.5,4)}else if(sprint)G.fx.dust?.(p,3)}
    if(swim.active&&(P.stroke=(P.stroke||0)+dt)>(P.speed>1?.42:1.3)){P.stroke=0;G.water.ripple(p.x,p.z,P.speed>1?.9:.4)}
    // ---- props
    vine.visible=!!P.swing;if(P.swing){const m=P.swing;vine.position.set(m.x,m.y,m.z);q.set(m.hx-m.x,m.hy-m.y-.5,m.hz-m.z);vine.scale.set(1,q.length()*1.12,1);vine.quaternion.setFromUnitVectors(V(0,-1,0),q.normalize())}
    leaf.visible=P.glide&&!ride;if(P.glide){leaf.position.set(p.x,p.y+2.28,p.z);leaf.rotation.set(.14+.05*sin(t*5),a+PI/2*0,.06*sin(t*3.3)-turn*3,'YXZ')}
    camera_(dt,t,{dx,dz,sprint,sight,locked,ground,tech,e})
  }
  let parkourKind,mountW=0,mountH=2
  function camera_(dt,t,{dx,dz,sprint,sight,locked,ground,tech,e}){
    const m=follow.tick(dt,{dx,dz,y:p.y,vertical:P.dy,air:P.falling,active:!P.climb,aim:sight&&!P.work,range:e?hypot(e.pos.x-p.x,e.pos.z-p.z):30,sprint,roll:P.dodge,reduced:G.save.settings?.calm})
    if(P.mount)mountH=P.mount.h;mountW=damp(mountW,P.mount?1:0,5,dt);const tight=P.sight,size=locked?smoothstep(locked.h||2,2.6,7)*(1-.6*smoothstep(hypot(locked.pos.x-p.x,locked.pos.z-p.z),7,29)):0;tall=damp(tall,size,5,dt)
    const cine=tech?.m.ultimate&&!G.save.settings?.calm?sin(PI*tech.age/tech.m.duration):0
    const dist=lerp(P.zoom+mountW*(1.2+.75*(P.mount?.h||mountH))+m.run*.5+m.roll*.7+lockW*.7+tall*3.2+cine*2.6+(P.swing||P.glide?1.6:0)+(G.build?.active?1.6:0),2.2,tight)
    const incline=lerp(P.pitch,clamp(.2-.10*tall+(P.pitch-.16)*.35,-.1,.7),lockW)
    look.copy(p);look.y+=mountW*mountH*.45+1.58+.25*lockW+tall*.9+m.y+(swim.active?.2:0);look.x+=m.x;look.z+=m.z
    goal.copy(look);goal.x-=aim.x*dist*cos(incline);goal.z-=aim.z*dist*cos(incline);goal.y+=dist*sin(incline)
    const off=lerp(.52*smoothstep(dist,1,4)*(1-lockW*.4),.78,tight),rx=cos(P.yaw)*off,rz=sin(P.yaw)*off;goal.x+=rx;goal.z+=rz
    let clear=dist;const n=Math.ceil(dist/.2)
    for(let i=1;i<=n;i++){q.lerpVectors(look,goal,i/n);if(q.y<max(swim.depth>.4?-99:.16,height(q.x,q.z)+.24)||solids.some(a=>!a.person&&!(a.plant)&&cameraBlocked(a,q,height))){clear=max(.4,(i-1)*.2);break}}
    P.arm=min(clear,damp(P.arm,clear,7,dt));goal.lerpVectors(look,goal,P.arm/dist);const lift=1-smoothstep(P.arm,.3,2);goal.y+=lift*.6
    P.shake=max(0,P.shake-dt*1.7);if(!G.save.settings?.calm&&P.shake>0){goal.x+=sin(t*71)*P.shake*.10;goal.y+=sin(t*83)*P.shake*.13}
    look.x+=rx*P.arm/dist*.96;look.z+=rz*P.arm/dist*.96
    camera.position.copy(goal);camera.lookAt(look);hero.root.visible=P.arm>.7
    const fov=(G.save.settings?.fov||56)+(m.fov-54)*(1-tight*.5)+(P.swing?5:0);if(abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix()}
  }
  return P
}
