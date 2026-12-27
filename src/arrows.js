// Arrows and thrown spears: they drop as they fly, stick where they land, and
// whole ones can be picked up again.
import * as T from 'three'
import {arrowGeometry,armMaterial,weaponMesh} from '../ape/arms.js'
import {cameraBlocked} from '../ape/parkour.js'
import {height,nearby} from './world.js'
import {bowSound} from '../ape/foley.js'
const {min,max,hypot,random,floor,PI}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),FWD=V(0,1,0),drop=13
const trailTint={arrow:0xe9e2cc,'arrow-bone':0xf4efe0,'arrow-iron':0xcfe2ee,'arrow-fire':0xff8a3a,'arrow-venom':0xb6f03a}
// The launch that carries a shaft from a to b at a given speed, along the low arc.
export function loft(a,b,speed,out=V()){out.subVectors(b,a);const t=max(.02,out.length()/speed);out.divideScalar(t);out.y+=.5*drop*t;return out}
export function createArrows(G){
  const kinds=['arrow','arrow-bone','arrow-iron','arrow-fire','arrow-venom'],M=72,sets={},flying=[],stuck=[],q=new T.Quaternion(),m4=new T.Matrix4(),one=V(1,1,1),big=V(2.4,1.7,2.4),dir=V(),at=V(),near=[]
  for(const k of kinds){const i=new T.InstancedMesh(arrowGeometry(k),armMaterial(),M);i.count=0;i.frustumCulled=false;i.castShadow=true;G.scene.add(i);sets[k]=i}
  // one additive streak behind every shaft in flight
  const S=40,sp=new Float32Array(S*18),sc=new Float32Array(S*24),sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(sp,3).setUsage(T.DynamicDrawUsage));sg.setAttribute('color',new T.BufferAttribute(sc,4).setUsage(T.DynamicDrawUsage));const streak=new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));streak.frustumCulled=false;(G.overlay||G.scene).add(streak)
  const col=new T.Color(),eye=V(),side=V(),tail=V()
  const A={flying,stuck,
    // o: {from,vel,kind,hit(e,arrow,point),keep,pierce,great,mesh}
    shoot(o){const a={p:o.from.clone(),v:o.vel.clone(),kind:o.kind,t:0,seen:new Set(),...o};if(o.kind==='spear'){a.mesh=weaponMesh(o.weapon);G.scene.add(a.mesh)}flying.push(a);if(flying.length>60)end(flying[0],0);return a},
    clear(){while(flying.length)end(flying[0],0);stuck.length=0}}
  function end(a,i=flying.indexOf(a)){flying.splice(i,1);if(a.mesh)G.scene.remove(a.mesh)}
  function lodge(a,p,v,foe){if(a.show||a.mesh)return;const keep=(a.keep||0)*(foe?.6:1.1);if(!keep||random()>keep)return;stuck.push({p:p.clone(),d:v.clone().normalize(),kind:a.kind,t:0});if(stuck.length>90)stuck.shift()}
  function place(i,p,d,s=one){q.setFromUnitVectors(FWD,d);m4.compose(p,q,s);i.setMatrixAt(i.count++,m4)}
  A.tick=dt=>{
    for(const k of kinds)sets[k].count=0
    sc.fill(0);let n=0;G.camera.getWorldPosition(eye)
    const targets=flying.length?G.foes():[]
    for(let i=flying.length-1;i>=0;i--){const a=flying[i];a.t+=dt;const steps=max(1,Math.ceil(a.v.length()*dt/.35)),h=dt/steps;nearby(a.p.x,a.p.z,3,near);let done=a.t>4
      for(let j=0;j<steps&&!done;j++){a.v.y-=(a.flat?.35:1)*drop*h;a.p.addScaledVector(a.v,h);const g=height(a.p.x,a.p.z)
        if(!a.show)for(const e of targets){if(e.dead||e.gone||a.seen.has(e))continue;const r=(e.r||.5)*.95+(a.great?.7:.16);if(hypot(e.pos.x-a.p.x,e.pos.z-a.p.z)<r&&a.p.y>e.pos.y-.25&&a.p.y<e.pos.y+(e.h||1.8)+.25){a.seen.add(e);a.hit?.(e,a,a.p.clone());if(!a.pierce){at.set(e.pos.x+(random()-.5)*e.r,0,e.pos.z+(random()-.5)*e.r);at.y=height(at.x,at.z)+.25;if(at.y>.1)lodge(a,at,V((random()-.5)*.6,-1,(random()-.5)*.6),true);done=true;break}}}
        if(done)break
        if(a.p.y<0&&g<0){G.water.ripple(a.p.x,a.p.z,.8);done=true}
        else if(a.p.y<g+.02){a.p.y=g+.04;land(a);done=true}
        else for(const s of near)if(!s.person&&cameraBlocked(s,a.p,height)){land(a);done=true;break}}
      if(done){end(a,i);continue}
      dir.copy(a.v).normalize();tail.copy(a.p).addScaledVector(dir,-(a.mesh?1.0:.74))
      if(a.mesh){a.mesh.position.copy(a.p).addScaledVector(dir,-1);a.mesh.quaternion.setFromUnitVectors(FWD,dir)}else if(sets[a.kind].count<M)place(sets[a.kind],a.great?tail.addScaledVector(dir,-.5):tail,dir,a.great?big:one)
      if(n<S){const w=a.great?.09:a.mesh?.05:.022,l=min(a.t*a.v.length(),a.great?9:4.2);side.subVectors(eye,a.p).cross(dir).normalize().multiplyScalar(w);const b=a.p,e=at.copy(a.p).addScaledVector(dir,-l);col.setHex(a.tint||trailTint[a.kind]||0xffffff);const v=[b.x+side.x,b.y+side.y,b.z+side.z,b.x-side.x,b.y-side.y,b.z-side.z,e.x,e.y,e.z,e.x,e.y,e.z,b.x-side.x,b.y-side.y,b.z-side.z,e.x,e.y,e.z];sp.set(v,n*18);const k=a.great?2.2:.75;for(let z=0;z<6;z++)sc.set([col.r*k,col.g*k,col.b*k,z<2||z===4?.8:0],n*24+z*4);n++}}
    streak.visible=n>0;sg.setDrawRange(0,n*6);sg.attributes.position.needsUpdate=sg.attributes.color.needsUpdate=true
    const me=G.p;for(let i=stuck.length-1;i>=0;i--){const s=stuck[i];s.t+=dt;if(s.t>120){stuck.splice(i,1);continue}if(s.t>.5&&!G.player.dead&&hypot(s.p.x-me.x,s.p.z-me.z)<1.5&&Math.abs(s.p.y-me.y-.7)<2.2){stuck.splice(i,1);G.give(s.kind,1);continue}if(sets[s.kind].count<M)place(sets[s.kind],at.copy(s.p).addScaledVector(s.d,-.66),s.d)}
    for(const k of kinds){sets[k].visible=sets[k].count>0;sets[k].instanceMatrix.needsUpdate=true}}
  function land(a){const l=hypot(a.p.x-G.p.x,a.p.z-G.p.z);if(l<50){bowSound('stick');G.fx.emit(a.p,0xb99a6c,.7,a.great?16:4)}if(a.great)G.fx.dust?.(a.p,14);lodge(a,a.p,a.v);a.land?.(a)}
  return A
}
