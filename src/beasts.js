// Monsters. One client thinks for them; every client plays the attacks and
// decides for itself whether its own ape was hit.
import * as T from 'three'
import {wildTarget,followWild} from './wild-stream.js'
import {skySpecies,skies} from './sky.js'
import {skyModel} from './sky-rig.js'
import {wingTips,beastEffects} from './beast-fx.js'
import {contactTime,turnBolt} from './guard.js'
import {bossTells} from './boss-tells.js'
import {bindBeast,animateBeast} from './beast-motion.js'
import {rigWild} from './beast-rig.js'
import {kitFor,wildFinish} from './wild-art.js'
import {fit,model,fetchModel} from '../ape/scene.js'
import {dens,temple,weights,settlementAt,half} from './layout.js'
import {height,normalAt,nearby} from './world.js'
import {noiseGLSL} from './gfx.js'
import {fieldSound,sound,impactSound} from '../ape/foley.js'
const {sin,cos,atan2,hypot,PI,min,max,abs,floor,random,round,sign}=Math,{clamp,damp,smoothstep}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),wrapA=a=>atan2(sin(a),cos(a))
export async function cloneClips(id,raw){const g=await fetchModel('./models/'+id+'.glb'),names=new Set();raw.traverse(o=>names.add(o.name));return g.animations.map(c=>{const k=c.clone();k.tracks=k.tracks.filter(t=>t.name.endsWith('.quaternion')&&names.has(t.name.split('.')[0]));return k})}
const A=(id,shape,dmg,wind,range,o={})=>({id,shape,dmg,wind,range,end:o.end||wind+.75,clip:'attack',...o})
// range is the distance at which the beast will choose the move.
export const species={
  gator:{model:'gatorking',name:'Mire Gator',h:.85,r:.9,hp:95,speed:4.6,walk:1.6,loot:'gator',xp:18,moves:[A('bite','cone',15,.55,[0,3],{reach:3.2,arc:1.2}),A('lunge','line',19,.8,[3,8],{reach:7,w:1.4,dash:6.5,cd:5})]},
  crab:{model:'wild/crab',name:'Shardclaw',h:1.15,r:.8,hp:110,speed:3.6,walk:1.4,proc:'crab',armour:.8,loot:'crab',xp:20,moves:[A('pinch','cone',14,.6,[0,2.8],{reach:3,arc:1.5}),A('spin','ring',18,.9,[0,3.4],{reach:3.6,cd:6})]},
  stag:{model:'wild/stag',name:'Moss Stag',h:2.3,r:.7,hp:70,speed:9.2,walk:1.5,proc:'stag',flee:true,loot:'stag',xp:10,moves:[A('butt','line',14,.6,[0,5],{reach:5,w:1.3,dash:4,cd:4})]},
  spiderling:{model:'spider',name:'Silkling',h:1.05,r:.75,hp:75,speed:5.6,walk:2,loot:'spider',xp:16,moves:[A('stab','cone',12,.45,[0,2.8],{reach:3,arc:1.3}),A('pounce','circle',17,.75,[3,8],{reach:1.9,leap:1,cd:5})]},
  hopper:{model:'bloat',name:'Bog Hopper',h:1.25,r:.85,hp:100,speed:4.2,walk:1.6,loot:'toad',xp:18,moves:[A('slap','cone',13,.55,[0,3],{reach:3.2,arc:1.2}),A('spit','bolt',13,.7,[4,14],{elem:'poison',c:0x9ccf3a,cd:4,n:1})]},
  viper:{model:'serpent',name:'Fen Viper',h:1.35,r:.6,hp:80,speed:5,walk:1.8,loot:'serpent',xp:18,moves:[A('strike','line',16,.5,[0,4.6],{reach:4.6,w:1.1,dash:2,elem:'poison'})]},
  imp:{name:'Thornimp',h:1.35,r:.5,hp:55,speed:6.4,walk:2.1,rig:'gargoyle',loot:'imp',xp:12,moves:[A('claw','cone',10,.42,[0,2.4],{reach:2.6,arc:1.4}),A('ember','bolt',10,.65,[5,13],{elem:'fire',c:0xff7a30,cd:5,n:1})]},
  ghoul:{name:'Drowned Ghoul',h:1.8,r:.5,hp:90,speed:5.4,walk:1.3,rig:'cultist',loot:'ghoul',xp:16,moves:[A('rake','cone',14,.5,[0,2.6],{reach:2.8,arc:1.4}),A('leap','circle',18,.8,[4,9],{reach:1.8,leap:1,cd:6})]},
  archer:{name:'Reed Archer',h:1.85,r:.5,hp:70,speed:4.6,walk:1.5,rig:'cultist',keep:9,loot:'archer',xp:16,moves:[A('shot','bolt',13,.85,[4,22],{c:0xffe2a0,v:26,cd:2.6,n:1}),A('kick','cone',9,.45,[0,2.4],{reach:2.5,arc:1.4})]},
  brute:{name:'Mud Brute',h:2.7,r:.9,hp:230,speed:4.4,walk:1.3,rig:'colossus',loot:'brute',xp:34,moves:[A('smash','circle',26,.95,[0,4],{reach:2.6,ahead:2.4}),A('swing','cone',20,.7,[0,3.6],{reach:4,arc:2}),A('rush','line',24,1,[5,12],{reach:11,w:2,dash:10.5,cd:7})]},
  golem:{name:'Ruin Golem',h:3,r:1,hp:290,speed:3.4,walk:1.1,rig:'colossus',armour:.7,loot:'golem',xp:40,moves:[A('smash','circle',30,1.05,[0,4.4],{reach:3,ahead:2.6}),A('quake','ring',24,1.2,[0,5.5],{reach:5.6,cd:7}),A('rock','bolt',22,1.1,[7,18],{c:0xb5a488,v:15,big:1,arc_:1,cd:6,n:1})]},
  cultist:{name:'Gloom Cultist',h:1.85,r:.5,hp:95,speed:4.4,walk:1.3,keep:7,loot:'cultist',xp:20,moves:[A('knife','cone',13,.6,[0,2.5],{reach:2.7,arc:1.4}),A('hex','bolt',15,.9,[4,18],{elem:'gloom',c:0xb06cff,cd:3,n:2})]},
  gargoyle:{name:'Temple Gargoyle',h:2.5,r:.8,hp:210,speed:6,walk:1.5,armour:.8,loot:'golem',xp:36,moves:[A('claw','cone',20,.6,[0,3.2],{reach:3.6,arc:1.7}),A('dive','circle',28,.95,[4,13],{reach:3,leap:1.6,cd:5})]},
  ...skySpecies(A),
  // ---- the eight great hunts and what waits at the temple
  toad:{boss:1,model:'bloat',name:'Bloatback',title:'Glutton of the hollow',h:3.4,r:2.1,hp:1500,speed:5.2,walk:1.8,weak:'lightning',loot:'Bloatback',xp:300,parts:{head:260,belly:380},moves:[A('tongue','line',26,.75,[2,10],{reach:10,w:1.5,cd:4}),A('slam','cone',28,.8,[0,5],{reach:5.6,arc:1.8}),A('flop','circle',38,1.15,[5,16],{reach:5,leap:3.4,cd:6}),A('spew','bolt',18,.9,[5,20],{elem:'poison',c:0x9ccf3a,n:4,spread:.5,cd:6}),A('burst','ring',30,1.4,[0,7],{reach:7.5,elem:'poison',c:0x9ccf3a,cd:11,rage:1})]},
  gatorking:{boss:1,name:'The Gator King',title:'Oldest tooth in the mire',h:3.0,r:2.5,hp:2100,speed:6.4,walk:1.9,weak:'ice',armour:.92,loot:'Gator King',xp:420,parts:{head:340,tail:320},moves:[A('crunch','cone',34,.75,[0,6.4],{reach:7,arc:1.2}),A('tail','ring',30,.95,[0,7],{reach:8,clip:'special',cd:5}),A('charge','line',40,1.1,[7,22],{reach:20,w:3,dash:19,cd:7,fell:1}),A('roll','circle',46,1.2,[0,7],{reach:5.4,ahead:3.5,clip:'special',cd:10,rage:1}),A('wave','line',26,1.1,[6,18],{reach:18,w:4.6,elem:'water',c:0x69c9d8,cd:9})]},
  spider:{boss:1,name:'Silkmother',title:'Weaver of the hollow',h:3.9,r:2.4,hp:1900,speed:7.2,walk:2.3,weak:'fire',loot:'Silkmother',xp:420,parts:{legs:300,abdomen:360},moves:[A('stab','cone',26,.55,[0,5.5],{reach:6,arc:1.3}),A('web','bolt',12,.75,[5,22],{elem:'web',c:0xe8ecdf,n:3,spread:.35,cd:5}),A('pounce','circle',38,1,[6,18],{reach:4.2,leap:3,cd:6}),A('frenzy','ring',34,1.05,[0,6],{reach:6.6,cd:8,rage:1}),A('brood','summon',0,1.2,[0,30],{call:'spiderling',n:3,cd:26})]},
  serpent:{boss:1,name:'Tidecoil',title:'Shadow under the shallows',h:4.6,r:2.2,hp:2300,speed:6.2,walk:2,weak:'lightning',loot:'Tidecoil',xp:480,parts:{head:340,tail:300},moves:[A('strike','line',34,.65,[0,10],{reach:10.5,w:2,dash:3}),A('coil','ring',32,1,[0,7],{reach:8,clip:'special',cd:6}),A('venom','rain',22,1.1,[4,26],{elem:'poison',c:0x9ccf3a,n:6,reach:2.6,cd:7}),A('jet','line',36,1.3,[6,26],{reach:26,w:2.4,elem:'water',c:0x62cde4,clip:'special',cd:9,rage:1})]},
  turtle:{boss:1,name:'Old Shardback',title:'The walking reef',h:4.2,r:2.8,hp:2800,speed:4.2,walk:1.4,weak:'brawn',armour:.75,loot:'Shardback',xp:480,parts:{head:320,shell:560},moves:[A('snap','cone',32,.7,[0,6],{reach:6.6,arc:1.2}),A('quake','ring',34,1.15,[0,9],{reach:10,clip:'special',cd:7}),A('shards','rain',26,1.2,[4,26],{elem:'ice',c:0x79e4ff,n:7,reach:2.6,clip:'special',cd:8}),A('ram','line',42,1.2,[7,20],{reach:18,w:3.6,dash:17,cd:8,fell:1})]},
  heron:{boss:1,name:'Stormwing',title:'Thunder on stilts',h:5,r:1.8,hp:2200,speed:8.4,walk:2.4,weak:'bow',loot:'Stormwing',xp:520,parts:{wings:340,beak:260},moves:[A('peck','line',28,.5,[0,8],{reach:8.5,w:1.4}),A('gust','ring',22,.85,[0,9],{reach:10,kb:16,elem:'wind',c:0xbfeaff,clip:'special',cd:6}),A('dive','circle',42,1.15,[7,26],{reach:4.6,leap:7,cd:6,elem:'lightning',c:0x9fd8ff}),A('storm','rain',30,1.15,[4,30],{elem:'lightning',c:0x9fd8ff,n:7,reach:2.5,clip:'special',cd:9,rage:1})]},
  witch:{boss:1,name:'Mother Gloom',title:'She who drowned the fen',h:2.9,r:1,hp:2000,speed:5,walk:1.6,keep:10,weak:'magic',loot:'Mother Gloom',xp:560,parts:{staff:300,mask:300},moves:[A('hex','bolt',20,.75,[4,28],{elem:'gloom',c:0xb06cff,n:5,spread:.8,cd:2.5}),A('nova','ring',34,1.05,[0,8],{reach:8.5,elem:'gloom',c:0xb06cff,clip:'special',cd:6}),A('graves','rain',28,1.15,[4,30],{elem:'gloom',c:0xb06cff,n:8,reach:2.4,clip:'special',cd:7}),A('blink','blink',0,.5,[0,8],{cd:6,end:.9}),A('call','summon',0,1.3,[0,40],{call:'cultist',n:3,clip:'special',cd:28})]},
  colossus:{boss:1,name:'The Broken Judge',title:'Last guard of the court',h:7.2,r:2.2,hp:3400,speed:5,walk:1.6,weak:'water',armour:.8,loot:'Broken Judge',xp:700,parts:{arm:460,core:560},moves:[A('gavel','circle',44,1.15,[0,9],{reach:5,ahead:5.5}),A('sweep','cone',36,.95,[0,8],{reach:9,arc:2.4,cd:4}),A('boulder','bolt',38,1.2,[10,32],{c:0xb5a488,v:19,big:2.2,arc_:1,n:1,cd:5}),A('verdict','rain',36,1.3,[4,34],{elem:'fire',c:0xffa648,n:8,reach:3,clip:'special',cd:9}),A('quake','ring',46,1.5,[0,13],{reach:14,clip:'special',cd:12,rage:1})]},
  sovereign:{boss:1,model:'wild/bat',proc:'bat',name:'The Umbral Sovereign',title:'What the temple was built to hold',h:6.4,r:1.9,hp:5200,speed:7.6,walk:2,weak:'magic',armour:.8,loot:'Sovereign',xp:1500,parts:{horns:520,wings:560},moves:[A('rend','cone',40,.6,[0,7.5],{reach:8.2,arc:1.8}),A('fall','circle',52,1.05,[6,26],{reach:6,leap:8,cd:5,elem:'gloom',c:0xc06cff}),A('eclipse','rain',38,1.15,[3,40],{elem:'gloom',c:0xc06cff,n:11,reach:3,cd:7}),A('lances','bolt',26,.8,[6,40],{elem:'gloom',c:0xc06cff,n:7,spread:1.1,cd:5}),A('nova','ring',50,1.35,[0,14],{reach:14,elem:'fire',c:0xff6a3a,cd:10,rage:1}),A('call','summon',0,1.2,[0,40],{call:'gargoyle',n:2,cd:34})]}
}
// Rare coats. A tamed beast keeps its coat.
export const tints=[null,{name:'Ashen',c:[.55,.6,.72],css:'#a9b4c8'},{name:'Golden',c:[1.75,1.25,.5],css:'#f2c04f'},{name:'Moonlit',c:[1.15,1.5,1.9],css:'#a5dcff'}]
export const bossList=[...dens.map(d=>({...d,spot:d.id})),{id:'sovereign',x:temple.x,z:temple.z+37,r:26,name:'The Sealed Temple',spot:'temple'}]
const wild=[[['cinder',.8],['moth',1.6],['gator',5],['hopper',4],['viper',3],['stag',2],['crab',1]],[['umbra',.72],['moth',2],['imp',4],['spiderling',4],['stag',3],['brute',1.4],['viper',2]],[['ray',2.5],['crab',5],['gator',3],['archer',2.5],['viper',1]],[['frost',1.1],['wyvern',1.25],['golem',2.6],['gargoyle',2],['stag',2.4],['brute',2],['imp',1.5]],[['cultist',4],['ghoul',5],['hopper',2],['imp',2]]]
// The field guide and world must agree on pose, materials and equipment.
// Convert the donor's local rotation delta through both rest frames. A
// copied absolute rotation changes the recipient's shoulder and wrist axes.
function retarget(source,raw){
  source.scene.updateMatrixWorld(true)
  raw.updateMatrixWorld(true)
  const turns=new Map(),q=new T.Quaternion()
  for(const track of source.animations.flatMap(c=>c.tracks)){
    if(!track.name.endsWith('.quaternion')||turns.has(track.name))continue
    const name=track.name.split('.')[0],a=source.scene.getObjectByName(name),b=raw.getObjectByName(name)
    if(!a?.isBone||!b?.isBone)continue
    const change=a.getWorldQuaternion(new T.Quaternion()).invert().multiply(b.getWorldQuaternion(q))
    const pre=b.quaternion.clone().multiply(change.clone().invert()).multiply(a.quaternion.clone().invert())
    turns.set(track.name,{pre,change})
  }
  // Preserve the donor's pelvis path in the recipient's units. Removing
  // this translation leaves crouched and lunging characters in midair.
  const hips=source.scene.getObjectByName('Hips'),dest=raw.getObjectByName('Hips')
  const legLength=root=>{
    const at=name=>root.getObjectByName(name).getWorldPosition(V())
    return at('LeftUpLeg').distanceTo(at('LeftLeg'))+at('LeftLeg').distanceTo(at('LeftFoot'))
  }
  const ratio=legLength(raw)/legLength(source.scene)
  const vector=new T.Matrix3().setFromMatrix4(dest.parent.matrixWorld).invert()
    .multiply(new T.Matrix3().setFromMatrix4(hips.parent.matrixWorld))
  return source.animations.map(c=>{
    const tracks=[]
    for(const track of c.tracks){
      if(track.name==='Hips.position'){
        const path=track.clone(),v=path.values,p=V()
        for(let i=0;i<v.length;i+=3){
          p.fromArray(v,i).sub(hips.position).applyMatrix3(vector).multiplyScalar(ratio).add(dest.position).toArray(v,i)
        }
        tracks.push(path)
        continue
      }
      const mapping=turns.get(track.name)
      if(!mapping)continue
      const t=track.clone(),v=t.values
      for(let i=0;i<v.length;i+=4)q.fromArray(v,i).premultiply(mapping.pre).multiply(mapping.change).normalize().toArray(v,i)
      tracks.push(t)
    }
    return new T.AnimationClip(c.name,c.duration,tracks)
  })
}

const bindBounds=new WeakMap(),motions=new WeakMap()
export async function beastBody(kind,h,tint=0,actor){
  const s=species[kind],kit=kitFor(kind)
  const [raw,art,source]=await Promise.all([
    s.sky?skyModel(kind):model(s.model||kind),
    kit?model(kit):null,
    s.rig?fetchModel('./models/'+s.rig+'.glb'):null
  ])
  if(actor?.gone)return
  if(s.model?.startsWith('wild/'))raw.getObjectByName('Simple'+s.model.slice(5))?.removeFromParent()
  if(source){
    const key=raw.getObjectByProperty('isSkinnedMesh',true).geometry
    if(!motions.has(key))motions.set(key,retarget(source,raw))
    raw.animations=motions.get(key)
  }
  const b=fit(raw,h,0,bindBounds),tone=tints[tint]?.c
  raw.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material=o.material.clone()
    m.envMapIntensity=.9
    if(tone)m.color.multiply(new T.Color(...tone))
    if(actor)(actor.mats??=[]).push(m)
  })
  if(!s.sky){
    rigWild(b,kind,h)
    wildFinish(b,kind,h,art)
    // Differentiate the young animals without changing their standing
    // height, attack origin or the imported joint rest transforms.
    if(kind==='gator')b.wrap.scale.multiply(V(1.09,1,.88))
    if(kind==='viper')b.wrap.scale.multiply(V(.85,1,.87))
    if(kind==='spiderling')b.wrap.scale.multiply(V(1.08,1,.88))
    if(kind==='hopper')b.wrap.scale.multiply(V(.88,1,.91))
  }
  return b
}

import {toxinTick} from './elements.js'
export function createBeasts(G){
  const list=G.beasts=[],byId=new Map(),{scene,overlay,fx}=G,missiles=[],falls=[];let uid=1,spawnT=2
  const boss=new Map(bossList.map(b=>[b.id,{ready:0,m:null,...b}]))
  // ---- telegraphs: a warning painted on the ground
  const planeG=new T.PlaneGeometry(2,2,26,26);planeG.rotateX(-PI/2)
  const marks=Array.from({length:26},()=>{const g=planeG.clone(),m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{age:{value:0},c:{value:new T.Color()},kind:{value:0},arc:{value:1},asp:{value:1}},vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 q;uniform float age,kind,arc,asp;uniform vec3 c;${noiseGLSL}void main(){float r=length(q),a=0.,f;if(kind<1.5){if(r>1.)discard;float an=abs(atan(q.x,-q.y));float side=kind>.5?arc*.5-an:9.;if(side<0.)discard;f=1.-smoothstep(0.,.02,abs(r-.985)-.012)+ (kind>.5?1.-smoothstep(.0,.05,side*r):0.);a=.07+.2*step(r,age)*(.5+.5*r)+f*.9;}
      else{vec2 e=vec2(abs(q.x),-q.y*.5+.5);f=smoothstep(.96,1.,e.x)+smoothstep(.985,1.,abs(q.y));a=.06+.2*step(e.y,age)+f*.8;}
      float progress=kind>1.5?.5-.5*q.y:r;
      float front=1.-smoothstep(.006,.04,abs(progress-age));
      float finish=smoothstep(.76,1.,age);
      vec3 glow=mix(c,vec3(1.,.82,.48),.65*finish);
      a+=.46*front+.14*finish;
      a*=.75+.35*vnoise(q*vec2(9.,9.*asp)+age*3.);gl_FragColor=vec4(glow*(1.+f*2.+front),min(.94,a)*smoothstep(0.,.1,age));}`}));m.frustumCulled=false;m.visible=false;m.renderOrder=4;overlay.add(m);m.userData={t:9,d:0};return m})
  function mark(kind,x,z,yaw,w,l,d,c,arc=1){ // 0 circle, 1 cone, 2 lane
    const m=marks.find(m=>!m.visible)||marks[0],p=m.geometry.attributes.position,s=sin(yaw),k=cos(yaw);for(let i=0;i<p.count;i++){const u=planeG.attributes.position.getX(i)*w,v=planeG.attributes.position.getZ(i)*l+(kind===2?l:0),X=x+u*k+v*s,Z=z-u*s+v*k;p.setXYZ(i,X,max(height(X,Z),0)+.10,Z)}p.needsUpdate=true
    // uv.y runs from far to near, so -q.y points forward.
    m.material.uniforms.kind.value=kind;m.material.uniforms.arc.value=arc;m.material.uniforms.asp.value=l/w;m.material.uniforms.c.value.set(c);m.userData={t:0,d};m.visible=true;return m}
  // ---- bodies
  const heldFog=new T.Color()
  async function dress(m){
    const b=await beastBody(m.kind,m.h,m.tint,m)
    if(!b||m.gone)return
    m.body=b
    b.position.copy(m.pos);b.rotation.y=m.yaw;scene.add(b)
    bindBeast(m);wingTips(m)
  }
  function spawn(kind,x,z,o={}){const s=species[kind],n=max(1,G.players().length),m={id:o.id??(G.net?.pid||1)*1e6+uid++,kind,s,boss:!!s.boss,pos:V(x,height(x,z),z),yaw:o.yaw??random()*6.28,home:{x,z},h:s.h,r:s.r,solid:s.boss?s.r*.62:s.r*.55,hp:0,state:'idle',st:0,cds:{},wait:1+random()*2,lvl:o.lvl??1,threat:new Map(),flash:0,push:V(),vis:1,broken:[],partHp:{...s.parts},spot:o.spot,dy:0,tint:o.tint||0,den:o.den,summoned:o.summoned}
    m.max=round(s.hp*(s.boss?1+.65*(n-1):1+.25*(n-1))*(1+.16*(m.lvl-1)));m.hp=o.hp??m.max;list.push(m);byId.set(m.id,m);dress(m).catch(e=>console.error(m.kind,e));return m}
  function undress(m){m.gone=true;if(m.body){scene.remove(m.body);m.wake?.dispose();m.wings?.forEach(w=>w.trail?.dispose());m.body.traverse(o=>{o.skeleton?.dispose();if(o.isMesh&&o!==m.tack&&o.parent!==m.tack)o.material.dispose()})}}
  function drop(m){undress(m);const i=list.indexOf(m);if(i>=0)list.splice(i,1);byId.delete(m.id)}
  // ---- attacks. begin() runs on every client from the same numbers.
  function begin(m,i,tx,tz,yaw,net){
    const a=m.s.moves[i];if(!a)return;m.act={a,t:0,tx,tz,yaw,x0:m.pos.x,z0:m.pos.z,done:false,seed:round((tx*13.7+tz*7.3)*10)};m.state='attack';m.st=0;m.yaw=yaw;if(m.enraged)m.act.rate=1.22
    const c=a.c||(m.boss?0xff5a30:0xff7a48),d=a.wind/(m.act.rate||1),fx_=sin(yaw),fz=cos(yaw)
    const warn=(...args)=>{const tile=mark(...args);tile.userData.source=m;tile.userData.attack=m.act}
    if(a.shape==='cone'){
      const reach=a.reach+m.r*.3+.3
      warn(1,m.pos.x,m.pos.z,yaw,reach,reach,d,c,a.arc+.24)
      warn(0,m.pos.x,m.pos.z,0,m.r,m.r,d,c)
    }else if(a.shape==='ring')warn(0,m.pos.x,m.pos.z,0,a.reach,a.reach,d,c)
    else if(a.shape==='line'){
      const charge=a.dash>8,back=charge?m.r+.7:m.r
      const width=charge?back:a.w/2+.4,end=charge?a.dash+back:a.reach+.4
      warn(2,m.pos.x-fx_*back,m.pos.z-fz*back,yaw,width,(end+back)/2,d,c)
    }
    else if(a.shape==='circle'){if(!a.leap&&!a.targeted){m.act.tx=m.pos.x+fx_*a.ahead;m.act.tz=m.pos.z+fz*a.ahead}warn(0,m.act.tx,m.act.tz,0,a.reach+.2,a.reach+.2,d,c)}
    else if(a.shape==='rain'){m.act.drops=[];for(let k=0;k<a.n;k++){const q=(k*2.399+m.act.seed),r=k?3+((k*37+abs(m.act.seed))%50)/50*7:0;const x=tx+sin(q)*r,z=tz+cos(q)*r,at=a.wind+k*.10;m.act.drops.push({x,z,at});warn(0,x,z,0,a.reach,a.reach,(at+.05)/(m.act.rate||1),c)}m.act.end=a.wind+a.n*.10+.7}
    if(m.boss&&(a.clip==='special'||a.rage)){const p=G.p;fieldSound('roar',clamp((m.pos.x-p.x)/30,-1,1),clamp(1.5-m.h*.12,.6,1.3))}
    if(net)G.net?.send('atk',{m:m.id,i,tx:+tx.toFixed(1),tz:+tz.toFixed(1),y:+yaw.toFixed(2),x:+m.pos.x.toFixed(1),z:+m.pos.z.toFixed(1)})}
  function strike(m,a,test,at){ // my own ape only
    G.pets?.strike(m,a,test,at)
    G.party?.strike(m,a,test,at)
    const p=G.p
    if(G.player.dead||!test(p))return
    if(!at&&G.build?.war?.blocked(m.pos.clone().setY(m.pos.y+m.h*.6),p.clone().setY(p.y+.95)))return
    G.hurt(a.dmg*(1+.14*(m.lvl-1))*(m.enraged?1.15:1)*(m.broken.includes('head')||m.broken.includes('arm')?.88:1),a.id,{from:at||m.pos,kb:a.kb||(m.boss?9:5),elem:a.elem,beast:m})}
  const inside={cone:(m,a)=>p=>{const dx=p.x-m.pos.x,dz=p.z-m.pos.z,d=hypot(dx,dz);return d<a.reach+m.r*.3+.3&&p.y<m.pos.y+m.h+.6&&(d<m.r||abs(wrapA(atan2(dx,dz)-m.act.yaw))<a.arc/2+.12)},ring:(m,a)=>p=>hypot(p.x-m.pos.x,p.z-m.pos.z)<a.reach&&p.y<m.pos.y+(m.boss?2.2:1.5),
    line:(m,a)=>p=>{const dx=p.x-m.act.x0,dz=p.z-m.act.z0,s=sin(m.act.yaw),c=cos(m.act.yaw),f=dx*s+dz*c,q=dx*c-dz*s;return f>-m.r&&f<a.reach+.4&&abs(q)<a.w/2+.4&&p.y<m.pos.y+m.h},circle:(m,a)=>p=>hypot(p.x-m.act.tx,p.z-m.act.tz)<a.reach+.2&&p.y<height(m.act.tx,m.act.tz)+2.6}
  function boom(a,x,z,r,big){const y=max(0,height(x,z)),q=V(x,y,z),kind={poison:'ward',fire:'fire',ice:'ice',water:'water',lightning:'storm',gloom:'soul',wind:'wind'}[a.elem]||'dust';G.spellFx.impacts.burst(kind,q.setY(y+.5),min(r,big?6:3.4),!!big);if(a.elem==='lightning')G.lightning(V(x,y+16,z),V(x,y,z),a.c);if(y<=.05)G.water.ripple(x,z,2);const d=hypot(x-G.p.x,z-G.p.z);if(d<34){impactSound(big?1:.6,big);G.player.shake=max(G.player.shake,(big?.55:.28)*(1-d/34))}G.fx.dust?.(q.setY(y),big?18:9)}
  function shoot(m,a){const n=a.n||1,o=m.pos.clone();o.y+=m.h*.62;if(m.muzzle)m.muzzle.getWorldPosition(o);for(let k=0;k<n;k++){const yaw=m.act.yaw+(n>1?(k/(n-1)-.5)*(a.spread||.3):0),d=V(m.act.tx-m.pos.x,0,m.act.tz-m.pos.z).length(),v=a.v||17,to=V(m.pos.x+sin(yaw)*d,0,m.pos.z+cos(yaw)*d);to.y=max(0,height(to.x,to.z))+.9;const T_=max(.25,hypot(d,to.y-o.y)/v),vel=to.sub(o).multiplyScalar(1/T_);if(a.arc_)vel.y+=4.9*T_*1.4
      const g=new T.Group(),core=new T.Mesh(a.big?rockG:orbG,a.big?rockM:new T.MeshBasicMaterial({color:new T.Color(a.c).multiplyScalar(2.2)}));core.scale.setScalar(a.big?a.big*.55:.24);g.add(core);if(!a.big){const h=G.glow(a.c,2);g.add(h)}g.position.copy(o);(a.big?scene:overlay).add(g);missiles.push({g,vel,a,m,t:0,grav:a.arc_?-13.7:0,home:a.elem==='gloom'&&m.boss?.9:0})}}
  const orbG=new T.IcosahedronGeometry(1,1),rockG=new T.DodecahedronGeometry(1,1),rockM=new T.MeshStandardMaterial({color:0x8d8371,roughness:.95});{const p=rockG.attributes.position;for(let i=0;i<p.count;i++){const k=.82+.3*abs(sin(p.getX(i)*7+p.getY(i)*5+p.getZ(i)*9));p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k)}rockG.computeVertexNormals()}
  function flight(dt){for(let i=missiles.length-1;i>=0;i--){const q=missiles[i],a=q.a;q.t+=dt;q.vel.y+=q.grav*dt;if(q.home){const d=V(G.p.x,G.p.y+1,G.p.z).sub(q.g.position).normalize().multiplyScalar(q.vel.length());q.vel.lerp(d,min(1,dt*q.home))}const old=q.g.position.clone()
      q.g.position.addScaledVector(q.vel,dt)
      if(G.build?.war?.blocked(old,q.g.position)){
        G.fx.dust(old,5);q.g.removeFromParent();missiles.splice(i,1);continue
      }
      q.g.rotation.x+=dt*4
      const p=q.g.position,hitR=(a.big||.4)+.55,mine=q.m.pet
      const entry=!mine&&!q.back&&!G.player.dead?contactTime(old,q.vel,G.p,hitR,.3-hitR,1.5+hitR,dt):Infinity
      const near=entry!==Infinity
      if(near){
        p.copy(old).addScaledVector(q.vel,entry)
        if(!a.big&&G.combat.guarding()&&!(G.player.iframes>0||G.t<G.graceUntil||G.rooms?.active)&&G.combat.block(q.m,a.dmg,p,true)){
          const hit=G.combat.defense.last
          turnBolt(q,hit.perfect||hit.swept)
          continue
        }
      }
      if(q.back){
        // Resolve the nearest intersection once, even across a slow frame.
        let first=Infinity,target
        for(const e of list){
          if(e.dead||e.gone||e.pet||e.state==='bait'||e.state==='calm')continue
          const t=contactTime(old,q.vel,e.pos,e.r+.6,-.45,e.h+.5,dt)
          if(t<first){first=t;target=e}
        }
        if(target){
          p.copy(old).addScaledVector(q.vel,first)
          G.combat.damage(target,a.dmg*3,{school:'brawn',name:'Reflected',point:p})
          q.g.removeFromParent();missiles.splice(i,1);continue
        }
      }
      const prey=mine&&list.find(e=>!e.dead&&e.state!=='bait'&&e.state!=='calm'&&hypot(e.pos.x-p.x,e.pos.z-p.z)<hitR+e.r*.8&&p.y<e.pos.y+e.h+.5),pal=!mine&&!q.back&&!near&&G.pets?.near(p,hitR),ally=!mine&&!q.back&&!near&&!pal&&G.party?.near(p,hitR);if(ally)G.party.hurt(ally,a.dmg*(1+.14*(q.m.lvl-1)));if(prey&&!q.m.ghost)G.pets.missile(q.m,prey,a);if(pal)G.pets.hurt(pal,a.dmg*(1+.14*(q.m.lvl-1)),{beast:q.m})
      if(prey||pal||ally||near||q.t>4||p.y<max(0,height(p.x,p.z))+.08){if(near&&!q.back)G.hurt(a.dmg*(1+.14*(q.m.lvl-1)),a.id,{from:p,kb:a.big?11:4,elem:a.elem,beast:q.m});if(q.t<=4||near||prey)boom(a,p.x,p.z,a.big?3.4:1.4,a.big>1);q.g.removeFromParent();missiles.splice(i,1)}}}
  function tickAct(m,dt){
    const k=m.act,a=k.a,rate=k.rate||1;k.t+=dt*rate;const u=k.t/a.wind,end=k.end||a.end
    if(a.leap&&k.t>a.wind*.42&&k.t<a.wind){const q=(k.t/a.wind-.42)/.58;m.pos.x=k.x0+(k.tx-k.x0)*q;m.pos.z=k.z0+(k.tz-k.z0)*q;m.lift=a.leap*4*q*(1-q)}else m.lift=0
    if(a.dash){const d0=smoothstep(k.t,a.wind*.82,a.wind+.55),step=(d0-(k.d0||0))*a.dash;k.d0=d0;m.pos.x+=sin(k.yaw)*step;m.pos.z+=cos(k.yaw)*step;if(a.dash>8&&step>0){G.fx.dust?.(m.pos,2);if(a.fell)for(const t of G.flora.near(m.pos.x+sin(k.yaw)*2,m.pos.z+cos(k.yaw)*2,m.r+.4))G.fellTree?.(t,k.yaw,true)
        if(!k.hitOnce&&hypot(G.p.x-m.pos.x,G.p.z-m.pos.z)<m.r+.7&&G.p.y<m.pos.y+m.h*.8){k.hitOnce=true;strike(m,a,()=>true)}}}
    if(k.drops)for(const d of k.drops)if(!d.hit&&k.t>=d.at+.05){d.hit=1;boom(a,d.x,d.z,a.reach);strike(m,a,p=>hypot(p.x-d.x,p.z-d.z)<a.reach&&p.y<height(d.x,d.z)+3,V(d.x,0,d.z))}
    if(!k.done&&k.t>=a.wind){k.done=true
      if(k.structure)G.build.war.strike(m,k.structure)
      if(inside[a.shape]&&!(a.dash>8)){strike(m,a,inside[a.shape](m,a),a.shape==='circle'?V(k.tx,m.pos.y,k.tz):null);const f=a.shape==='circle'?[k.tx,k.tz]:a.shape==='ring'?[m.pos.x,m.pos.z]:[m.pos.x+sin(k.yaw)*min(a.reach*.6,6),m.pos.z+cos(k.yaw)*min(a.reach*.6,6)];if(m.boss||a.shape!=='cone')boom(a,f[0],f[1],a.reach*.7,m.boss&&a.shape!=='cone');else impactSound(.4)
        if(a.shape==='line'&&a.elem)for(let i=1;i<6;i++){const f=a.reach*i/6;boom(a,k.x0+sin(k.yaw)*f,k.z0+cos(k.yaw)*f,2)}}
      else if(a.shape==='bolt')shoot(m,a);else if(a.shape==='summon'&&G.net.auth){for(let i=0;i<a.n;i++){const q=i*2.1+k.yaw;if(list.filter(e=>e.summoned===m.id&&!e.dead).length<5)spawn(a.call,m.pos.x+sin(q)*4,m.pos.z+cos(q)*4,{summoned:m.id})}boom({elem:'gloom'},m.pos.x,m.pos.z,3)}
      else if(a.shape==='blink'){boom({elem:'gloom'},m.pos.x,m.pos.z,2);if(G.net.auth){const q=k.seed;m.pos.x=clamp(k.tx+sin(q)*12,-half*.95,half*.95);m.pos.z=clamp(k.tz+cos(q)*12,-half*.95,half*.95)}}}
    if(k.t>=end){m.act=null;m.lift=0;m.state='chase';m.st=0;m.wait=(m.boss?.35:.6)+random()*(m.enraged?.3:.8)}}
  function choose(m,d){const o=[];m.s.moves.forEach((a,i)=>{if(a.heal||(m.cds[a.id]||0)>G.t||a.rage&&!m.enraged)return;if(d-m.r*.4>=a.range[0]&&d-m.r*.4<=a.range[1])o.push([i,a.cd?2.2:1])});if(!o.length)return -1;let r=random()*o.reduce((s,x)=>s+x[1],0);for(const [i,w] of o)if((r-=w)<=0)return i;return o[0][0]}
  function think(m,dt,targets){ // authority only
    const s=m.s;m.st+=dt;if(m.frozen>G.t||m.stunned>G.t||m.down>G.t)return
    if(m.spot==='siege'&&G.build?.war?.advance(m,dt,begin))return
    let best=null,bd=1e9;const calm=m.state==='idle',prey=calm?targets.players:(targets.all??=[...targets.players,...(G.pets?.targets()||[]),...(G.party?.targets()||[])]);for(const p of prey){if(p.dead)continue;const d=calm?hypot(p.pos.x-m.pos.x,p.pos.z-m.pos.z)*(1+(p.hush||0)):hypot(p.pos.x-m.pos.x,p.pos.z-m.pos.z)-min(26,(m.threat.get(p.id)||0)*.02)-(p.pull||0);if(d<bd){bd=d;best=p}}
    const hd=hypot(m.pos.x-m.home.x,m.pos.z-m.home.z),town=best&&settlementAt(best.pos.x,best.pos.z,4)&&!m.boss,sight=m.boss?30:G.night>.5?24:18
    const go=(x,z,v,k=4)=>{const yaw=atan2(x-m.pos.x,z-m.pos.z);m.yaw+=clamp(wrapA(yaw-m.yaw),-dt*k,dt*k);const f=max(0,cos(wrapA(yaw-m.yaw)));m.speed=v*f*(m.slow>G.t?.5:1);m.pos.x+=sin(m.yaw)*m.speed*dt;m.pos.z+=cos(m.yaw)*m.speed*dt}
    m.speed=0
    if(m.state==='bait'){const l=m.lure||m.pos,q=hypot(l.x-m.pos.x,l.z-m.pos.z);if(q>m.r+.5&&m.st<9)go(l.x,l.z,max(s.walk*1.3,2.2),5)
      else if(q>.1)m.yaw+=clamp(wrapA(atan2(l.x-m.pos.x,l.z-m.pos.z)-m.yaw),-dt*2,dt*2)
      if(m.st>24){m.tamer=0;m.state='idle';m.st=0}return}
    if(m.state==='calm'){
      const keeper=targets.players.find(p=>p.id===m.tamer)
      if(keeper)m.yaw+=clamp(wrapA(atan2(keeper.pos.x-m.pos.x,keeper.pos.z-m.pos.z)-m.yaw),-dt*1.55,dt*1.55)
      if(G.t-(m.calmAt||0)>5){m.tamer=0;m.wary=G.t+3;m.state=s.flee?'flee':'chase';m.st=0}return}
    if(m.state==='idle'){if(best&&bd<sight&&!town&&!(s.flee&&m.hp===m.max&&bd>9)){m.state=s.flee?'flee':'chase';m.st=0;m.wait=.5;if(m.boss){begin.roar=0;m.state='roar'}return}
      m.wander??={x:m.home.x,z:m.home.z,t:0};if(m.wander.t<G.t){const a=random()*6.28,r=random()*(m.boss?12:16);m.wander={x:m.home.x+sin(a)*r,z:m.home.z+cos(a)*r,t:G.t+4+random()*7}}if(hypot(m.wander.x-m.pos.x,m.wander.z-m.pos.z)>1.5)go(m.wander.x,m.wander.z,s.walk,2);if(m.hp<m.max&&m.st>8)m.hp=min(m.max,m.hp+m.max*.03*dt);return}
    if(m.state==='roar'){if(m.st>1.7){m.state='chase';m.st=0}return}
    if(m.wary>G.t&&!m.boss&&!s.flee&&m.hp<m.max*.2&&m.st<3)m.wait=max(m.wait,.4)
    if(!best||town||hd>(m.boss?72:48)||bd>(m.boss?60:38)){m.state='return'}
    if(m.state==='return'){go(m.home.x,m.home.z,s.speed*.8);if(hd<4){m.state='idle';m.st=0;m.threat.clear()}else if(best&&bd<sight*.6&&hd<30&&!town)m.state='chase';return}
    const dx=best.pos.x-m.pos.x,dz=best.pos.z-m.pos.z,d=hypot(dx,dz),yaw=atan2(dx,dz)
    if(m.state==='flee'){if(m.hp<m.max*.8&&d<5&&(m.cds.butt||0)<G.t){m.cds.butt=G.t+4;begin(m,0,best.pos.x,best.pos.z,yaw,true);return}go(m.pos.x-dx,m.pos.z-dz,s.speed);if(d>34){m.state='idle';m.home={x:m.pos.x,z:m.pos.z}}return}
    if(m.boss&&!m.enraged&&m.hp<m.max*.5){m.enraged=true;m.state='roar';m.st=0;G.event('rage',m);return}
    if(m.boss&&!m.fled&&m.hp<m.max*.18){m.fled=true;m.state='limp';m.st=0;G.event('limp',m)}
    if(m.state==='limp'){const den=m.den||m.home;go(den.x,den.z,s.speed*.42);if(hypot(den.x-m.pos.x,den.z-m.pos.z)<4||m.st>9){m.state='chase';m.st=0}return}
    m.wait-=dt;if(m.wait<=0&&abs(wrapA(yaw-m.yaw))<.5){const i=choose(m,d);if(i>=0){const a=s.moves[i];m.cds[a.id]=G.t+(a.cd||1.2)*(m.enraged?.75:1);const lead=a.leap||a.shape==='rain'?.35:0,v=best.vel||{x:0,z:0};begin(m,i,best.pos.x+v.x*lead,best.pos.z+v.z*lead,yaw,true);return}}
    const stop=s.keep||m.r+1.3;if(d>stop+.4)go(best.pos.x,best.pos.z,s.speed*(m.enraged?1.15:1)*(d>8?1:.75));else if(s.keep&&d<s.keep*.6)go(m.pos.x-dx,m.pos.z-dz,s.speed*.7);else{const side=(m.id%2?1:-1);m.yaw+=clamp(wrapA(yaw-m.yaw),-dt*3.4,dt*3.4);if(!m.boss&&d<stop+2){m.pos.x+=cos(yaw)*side*dt*.9;m.pos.z-=sin(yaw)*side*dt*.9;m.speed=.9}}}
  const solids=[],n0={}
  function body(m,dt){
    m.pos.addScaledVector(m.push,dt);m.push.multiplyScalar(Math.exp(-dt*6))
    if(!m.act?.a.leap&&!m.dead&&!m.mounted){nearby(m.pos.x,m.pos.z,m.r+2,solids);for(const a of solids){if(m.spot==='siege'&&a.built&&['foundation','stairs','ramp'].includes(G.build.list.get(a.built)?.k))continue;if(a.top!=null&&a.top-m.pos.y<.5||a.bottom!=null&&a.bottom>m.pos.y+m.h||a.deck||m.boss&&a.plant)continue;const R=m.r*.6;if(!a.w){const dx=m.pos.x-a.x,dz=m.pos.z-a.z,d=hypot(dx,dz)||1,q=a.r+R-d;if(q>0){m.pos.x+=dx/d*q;m.pos.z+=dz/d*q}}else{const dx=m.pos.x-a.x,dz=m.pos.z-a.z,u=dx*a.c-dz*a.s,v=dx*a.s+dz*a.c,ou=a.w+R-abs(u),ov=a.d+R-abs(v);if(ou>0&&ov>0){if(ou<ov){m.pos.x+=a.c*ou*sign(u);m.pos.z-=a.s*ou*sign(u)}else{m.pos.x+=a.s*ov*sign(v);m.pos.z+=a.c*ov*sign(v)}}}}
      if(m.pet)for(const o of list){if(o.dead)continue;const dx=m.pos.x-o.pos.x,dz=m.pos.z-o.pos.z,d=hypot(dx,dz)||1,q=(o.r+m.r)*.62-d;if(q>0){m.pos.x+=dx/d*q*.5;m.pos.z+=dz/d*q*.5}}else for(const o of list)if(o!==m&&!o.dead&&o.id>m.id){const dx=o.pos.x-m.pos.x,dz=o.pos.z-m.pos.z,d=hypot(dx,dz)||1,q=(o.r+m.r)*.7-d;if(q>0){const w=m.boss?1:.5;o.pos.x+=dx/d*q*w;o.pos.z+=dz/d*q*w}}}
    if(m.s.sky&&!m.mounted){
      // Cruising animals settle to eat. Grounded companions rest within
      // reach so a keeper can pet them or climb into the saddle.
      const moving=m.speed>.4||m.state==='flee'
      const cruising=moving&&!m.dead&&!m.downNow&&m.state!=='bait'&&m.state!=='calm'&&!(m.frozen>G.t)
      const target=cruising?(m.kind==='ray'?.74:m.kind==='moth'?1.35:1.85)+.23*sin(G.t*2+m.id%31):0
      m.hoverHeight=damp(m.hoverHeight||0,target,cruising?2.9:5.6,dt)
      m.lift=m.hoverHeight<.018?0:m.hoverHeight
    }else if(m.mounted)m.hoverHeight=0
    let g=height(m.pos.x,m.pos.z);if(m.spot==='siege')for(const a of solids)if(a.built&&G.build.list.get(a.built)?.k==='foundation'&&abs(m.pos.x-a.x)<=1.5&&abs(m.pos.z-a.z)<=1.5)g=max(g,a.top);if(m.pet){const R=hypot(m.pos.x,m.pos.z);if(R>62&&R<77){const a=atan2(m.pos.z,m.pos.x)/(PI/4);if(abs(a-round(a))*PI/4*R<2.6)g=max(g,G.town.deck(R))}}const float=m.boss?-m.h*.28:-m.h*.45;if(!m.mounted)m.pos.y=max(g,float)+(m.lift||0)
    const b=m.body;if(!b)return;const far=m.pos.distanceTo(G.p);b.visible=far<230;if(!b.visible){m.wake?.tick(0,false);m.wings?.forEach(w=>w.trail?.tick(0,w,0));return}
    b.position.copy(m.pos)
    normalAt(m.pos.x,m.pos.z,n0)
    const frozen=m.frozen>G.t
    m.downNow=m.down>G.t
    const mood=G.tame?.m===m&&G.tame.on?G.tame.mood:-1
    m.contactDetail=1-smoothstep(far,48,60)
    if(!frozen||!m.motion)animateBeast(m,frozen?0:dt,n0,m.mounted?null:m.target?.pos||G.p,mood,far<60?height:null)
    if(m.boss&&!frozen&&far<80)bossTells(m,G.t)
    if(!frozen)beastEffects(G,m,dt,far)
    m.hurtT=max(0,(m.hurtT||0)-dt)
    m.flash=max(0,m.flash-dt*5);const st=frozen?0x3aa0ff:m.burn>G.t?0xff5010:m.soaked>G.t?0x1f5f88:m.charged>G.t?0x8a40ff:0xffffff;const e=m.flash*.55+(frozen?.5:m.burn>G.t&&!m.dead?.12:m.soaked>G.t||m.charged>G.t?.10:0)+(m.enraged&&!m.dead?.06+.05*sin(G.t*6):0);if(m.mats)for(const q of m.mats){if(m.flash>.02||e||m.lit){q.emissive.set(m.flash>.1?0xffffff:m.enraged&&st===0xffffff?0xff3010:st);q.emissiveIntensity=e+(m.kind==='sovereign'?.03:0)}}m.lit=e>0
    if(m.dead){if(m.deadT>(m.boss?110:34))b.position.y-=(m.deadT-(m.boss?110:34))*.5}}
  function die(m,by){if(m.dead)return;m.dead=true;m.hp=0;m.deadT=0;m.act=null;m.lift=0;m.state='dead';m.solid=0;if(m.boss){const b=boss.get(m.spot);if(b){b.ready=G.t+480;b.m=null}fieldSound('roar',0,.7)}else sound('impact',1);G.event('death',m,by)}
  const roosts=Object.entries(skies).map(([kind,{x,z}])=>({kind,x,z,ready:0}))
  function spawns(dt,players){
    for(const b of boss.values()){if(b.m&&!b.m.gone)continue;if(b.ready>G.t)continue;const near=players.some(p=>hypot(p.pos.x-b.x,p.pos.z-b.z)<150);if(near&&(b.id!=='sovereign'||G.save.trophies?.length>=8))b.m=spawn(b.id,b.x,b.z,{spot:b.id,den:{x:b.x,z:b.z},lvl:1+(G.world?.day>12?1:0)})}
    spawnT-=dt;if(spawnT>0)return;spawnT=1.3
    for(const r of roosts){
      const {kind,x,z}=r
      if(!players.some(p=>hypot(p.pos.x-x,p.pos.z-z)<115))continue
      const spot='roost-'+kind,animal=list.find(m=>m.spot===spot)
      if(animal){r.ready=G.t+135;continue}
      if(G.t>=r.ready){
        const m=spawn(kind,x,z,{spot})
        m.wander={x,z,t:G.t+16}
        r.ready=G.t+135
      }
    }
    for(const p of players){const near=list.filter(m=>!m.boss&&!m.dead&&hypot(m.pos.x-p.pos.x,m.pos.z-p.pos.z)<110).length,cap=(G.night>.5?11:8);if(near>=cap)continue
      const a=random()*6.28,r=46+random()*46,x=p.pos.x+sin(a)*r,z=p.pos.z+cos(a)*r,y=height(x,z);if(abs(x)>half*.92||abs(z)>half*.92||y<-1.2||settlementAt(x,z,26)||bossList.some(b=>hypot(b.x-x,b.z-z)<b.r+12)||hypot(x-26,z-262)<38||normalAt(x,z,n0).y<.8)continue
      const w=weights(x,z);let bi=0,t=random();for(let i=0;i<5;i++)if((t-=w[i])<=0){bi=i;break}let tab=wild[bi];if(G.night>.5&&random()<.35)tab=[['ghoul',3],['cultist',1],['imp',2]];if(y<-.2)tab=[['ray',1.35],['gator',3],['viper',2],['crab',1]];let q=random()*tab.reduce((s,k)=>s+k[1],0),kind=tab[0][0];for(const [k,c] of tab)if((q-=c)<=0){kind=k;break}
      const lvl=1+floor(hypot(x-26,z-262)/330)+(G.save.trophies?.length>4?1:0);const n=['imp','spiderling','ghoul'].includes(kind)?2:1;for(let i=0;i<n;i++)spawn(kind,x+i*2.2,z+i*1.4,{lvl,tint:random()<.045?1+floor(random()*3):0})}}
  // The same hit tests drive both the dodge prompt and the actual attack.
  function incoming(){
    const p=G.p
    let next=null
    for(const m of list){
      const k=m.act
      if(!k||m.dead||m.frozen>G.t||m.down>G.t||m.stunned>G.t)continue
      const a=k.a
      let at=a.wind
      if(k.drops){
        const drop=k.drops.find(d=>!d.hit&&hypot(p.x-d.x,p.z-d.z)<a.reach&&p.y<height(d.x,d.z)+3)
        if(!drop)continue
        at=drop.at+.05
      }else if(a.dash>8){
        const x=p.x-k.x0,z=p.z-k.z0,s=sin(k.yaw),c=cos(k.yaw)
        const side=x*c-z*s,r=m.r+.7
        if(k.hitOnce||abs(side)>=r||p.y>=m.pos.y+m.h*.8)continue
        const f=x*s+z*c,edge=Math.sqrt(r*r-side*side)
        if(f+edge<(k.d0||0)*a.dash||f-edge>a.dash)continue
        // Inverse smoothstep gives the instant the leading edge reaches us.
        const u=clamp((f-edge)/a.dash,0,1)
        at=a.wind*.82+(.18*a.wind+.55)*(.5-sin(Math.asin(1-2*u)/3))
      }else if(k.done||!inside[a.shape]?.(m,a)(p))continue
      const left=max(0,(at-k.t)/(k.rate||1))
      if(!next||left<next.left)next={name:a.id,left,from:m.pos}
    }
    for(const q of missiles){
      if(q.back||q.m.pet||q.t>4)continue
      const o=q.g.position,r=(q.a.big||.4)+.55
      const left=contactTime(o,q.vel,p,r,.3-r,1.5+r,min(.85,4-q.t))
      if(left===Infinity||next&&left>=next.left)continue
      if(G.build?.war?.blocked(o,o.clone().addScaledVector(q.vel,left)))continue
      next={name:q.a.id,left,from:o,reflect:!q.a.big}
    }
    return next
  }
  let clock=0
  const B={incoming,list,byId,spawn,drop,begin,mark,die,boss,missiles,boom,dress,undress,body,shoot,
    tick(dt){
      // Build one list per authority step, including all visiting players.
      // Only expand it to pets and companions when something gives chase.
      const targets=G.net.auth?{players:G.players()}:null
      if(targets&&(!G.autoplay?.active||G.autoplay.saved))spawns(dt,targets.players)
      for(let i=list.length-1;i>=0;i--){const m=list[i]
        if(m.dead){m.deadT+=dt;body(m,dt);if(m.deadT>(m.boss?116:40)||m.carved&&m.deadT>6&&!m.boss)drop(m);continue}
        if(m.burnUntil>G.t&&G.net.auth){m.burnT=(m.burnT||0)-dt;if(m.burnT<=0){m.burnT=.7;G.combat.damage(m,m.burnD||6,{dot:1,name:'',by:m.burner})}}
        if(!m.dead&&G.net.auth&&m.venom>G.t){
          const n=toxinTick(m,G.t)
          if(n)G.combat.damage(m,n,{dot:1,name:'Venom',by:m.poisoner})
        }
        if(m.dead)continue
        if(m.act&&!(m.frozen>G.t||m.stunned>G.t||m.down>G.t))tickAct(m,dt);else if(m.act&&(m.stunned>G.t||m.down>G.t)){m.act=null;m.lift=0;m.state='chase'}else if(G.net.auth)think(m,dt,targets)
        if(!G.net.auth&&m.net)followWild(m,dt)
        body(m,dt);if(G.net.auth&&!m.boss&&!targets.players.some(p=>hypot(p.pos.x-m.pos.x,p.pos.z-m.pos.z)<165))drop(m);else if(G.net.auth&&m.boss&&!targets.players.some(p=>hypot(p.pos.x-m.pos.x,p.pos.z-m.pos.z)<230)){const b=boss.get(m.spot);if(b)b.m=null;drop(m)}}
      flight(dt)
      for(const m of marks)if(m.visible){
        const u=m.userData
        if(u.source&&(u.source.gone||u.source.act!==u.attack)){m.visible=false;m.userData={};continue}
        u.t=u.attack?u.attack.t/(u.attack.rate||1):u.t+dt
        m.material.uniforms.age.value=min(1,u.t/u.d)
        if(u.t>u.d+.08){m.visible=false;m.userData={}}
      }
    },
    pack(){return list.filter(m=>!m.dead).map(m=>[m.id,m.kind,+m.pos.x.toFixed(2),+m.pos.z.toFixed(2),+m.yaw.toFixed(2),round(m.hp),m.max,m.state,+(m.speed||0).toFixed(1),m.enraged?1:0,m.lvl,m.spot||0,m.broken,m.tint])},
    unpack(rows,stamp=G.t*1000){
      const seen=new Set()
      for(const [id,kind,x,z,yaw,hp,mx,state,v,rage,lvl,spot,broken,tint] of rows){
        if(!Object.hasOwn(species,kind))continue
        seen.add(id)
        let m=byId.get(id)
        if(m&&m.kind!==kind){drop(m);m=null}
        if(!m)m=spawn(kind,x,z,{id,yaw,lvl,spot:spot||undefined,tint:tints[tint]?tint:0})
        if(m.dead)continue
        if(spot==='siege')m.summoned='siege'
        wildTarget(m,x,z,yaw,v,stamp);m.hp=hp;m.max=mx
        if(!m.act)m.state=state
        m.enraged=!!rage;m.broken=broken?.slice()||[]
        // After a host leaves, the next authority inherits the den's existing
        // boss and its broken armour instead of spawning another at full HP.
        const den=boss.get(spot)
        if(den&&m.boss){
          den.m=m;m.den=m.home
          m.home.x=den.x;m.home.z=den.z
          for(const part of m.broken)m.partHp[part]=0
        }
      }
      for(const m of [...list])if(!seen.has(m.id)&&!m.dead)drop(m)
    }}
  return B
}
