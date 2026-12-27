// Building: snapped timber pieces, free-standing camp furniture and a spade.
import * as T from 'three'
import {Builder,kitMaterial,L,cloths} from './kit.js'
import {mat4,placeSolids} from './town.js'
import {height,removeSolid,dig} from './world.js'
import {cover} from './flora.js'
import {parts,edgeKind,tall,placement,zone} from './construction.js'
import {createCastleWars} from './castle-wars.js'
import {createHouse} from './house.js'
import {pieces,items} from './items.js'
import {plans,materials} from './blueprints.js'
import {buildIndex} from './build-index.js'
import {carpentry,motes} from './carpentry.js'
import {guildArt,finish} from './guild-art.js'
import {fortArt} from './fort-art.js'
import {sound} from '../ape/foley.js'
const {sin,cos,PI,round,abs,max,min,hypot}=Math,C=3,H=2.8,wood=0xb99a76,dark=0x7d6248,light=0xd9b98d
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const planks=(b,w,h,y,d,o={})=>{const n=round(w/.375);for(let i=0;i<n;i++)b.box(-w/2+(i+.5)*w/n,y,0,w/n-.012,h-b.r(0,.02),d,{l:L.plank,c:b.pick([0xb99a76,0xa88a68,0xc4a67e]),g:'y',...o})}
const frame=(b,h=H)=>{for(const s of [-1,1])b.box(s*(C/2-.08),0,0,.17,h,.2,{l:L.beam,c:dark});b.box(0,h-.17,0,C,.17,.2,{l:L.beam,c:wood});b.box(0,0,0,C,.14,.2,{l:L.beam,c:wood})}
const W=(top=H,o={})=>({x:0,z:0,w:C/2,d:.11,top,...o})
export const pieceArt={
  ...fortArt,...guildArt,
  foundation(b){b.box(0,-3.2,0,C,3.1,C,{l:L.stone,c:0xb9b3a4,b:.03});for(let i=0;i<8;i++)b.box(-C/2+(i+.5)*C/8,-.1,0,C/8-.01,.1,C,{l:L.plank,c:b.pick([wood,0xa88a68,0xc4a67e]),g:'z'});for(const s of [-1,1]){b.box(0,-.24,s*(C/2-.06),C+.04,.22,.16,{l:L.beam,c:dark});b.box(s*(C/2-.06),-.24,0,.16,.22,C+.04,{l:L.beam,c:dark})}return [{x:0,z:0,w:C/2,d:C/2,top:0,ramp:0}]},
  floor(b){for(let i=0;i<8;i++)b.box(-C/2+(i+.5)*C/8,-.1,0,C/8-.01,.1,C,{l:L.plank,c:b.pick([wood,0xa88a68,0xc4a67e]),g:'z'});for(const k of [-1,0,1])b.box(0,-.26,k*(C/2-.1),C,.17,.15,{l:L.beam,c:dark});return [{x:0,z:0,w:C/2,d:C/2,top:0,bottom:-.26}]},
  wall(b){frame(b);planks(b,C-.3,H-.3,.14,.11);b.beam([-C/2+.2,.2,.09],[C/2-.2,H-.3,.09],.12,{c:dark});return [W()]},
  window(b){frame(b);planks(b,C-.3,.85,.14,.11);planks(b,C-.3,.55,H-.72,.11);for(const s of [-1,1]){planks_(b,s*1.05,.62,1.2,.99);b.box(s*.72,.99,0,.1,1.1,.16,{l:L.beam,c:dark})}b.box(0,.95,.05,1.6,.09,.3,{l:L.beam,c:wood});b.box(0,1.5,0,1.4,.05,.05,{l:L.beam,c:dark});b.box(0,.99,0,.05,1.1,.05,{l:L.beam,c:dark});return [W(.98),{x:-1.1,z:0,w:.4,d:.11,top:H},{x:1.1,z:0,w:.4,d:.11,top:H},{x:0,z:0,w:C/2,d:.11,top:H,bottom:2.1}]},
  door(b){frame(b);for(const s of [-1,1]){planks_(b,s*1.05,.62,H-.3,.14);b.box(s*.72,0,0,.12,2.25,.2,{l:L.beam,c:dark})}planks(b,1.4,.42,H-.58,.11);b.box(0,2.2,0,1.55,.13,.22,{l:L.beam,c:dark});return [{x:-1.1,z:0,w:.4,d:.11,top:H},{x:1.1,z:0,w:.4,d:.11,top:H},{x:0,z:0,w:C/2,d:.11,top:H,bottom:2.2}]},
  half(b){for(const s of [-1,1])b.box(s*(C/2-.08),0,0,.17,1.1,.2,{l:L.beam,c:dark});planks(b,C-.3,.85,.08,.1);b.box(0,1,0,C,.12,.24,{l:L.beam,c:wood});return [W(1.12)]},
  stonewall(b){for(let j=0;j<6;j++){let x=-C/2;while(x<C/2-.05){const w=min(C/2-x,b.r(.45,.85));b.box(x+w/2,j*H/6,0,w-.02,H/6-.015,.34+b.r(-.03,.03),{l:L.stone,c:b.pick([0xb9b3a4,0xa39c8e,0xc6c0b0]),b:.035});x+=w}}return [W(H,{d:.18})]},
  fence(b){for(const s of [-1,0,1])b.cyl(s*(C/2-.1),-.8,0,.08,.06,2.05,{l:L.bark,c:wood,n:7});for(const y of [.42,.92])b.beam([-C/2,y,.07],[C/2,y+b.r(-.05,.05),.07],.09,{c:light});return [W(1.15,{d:.09})]},
  spikes(b){for(let i=0;i<9;i++)b.beam([-C/2+.17+i*C/9,-.5,-.35],[-C/2+.17+i*C/9+b.r(-.1,.1),1.55+b.r(0,.3),.5],.13,{c:light,t2:.03});b.beam([-C/2,.5,.05],[C/2,.5,.05],.14,{c:dark});return [W(1.4,{d:.3})]},
  roof(b){const a=Math.atan2(1.5,C),l=hypot(1.5,C)+.35;b.at(0,.75,0,0,a,0,1,()=>{for(let i=0;i<6;i++)b.box(0,.05+i*.012,-l/2+(i+.5)*l/6,C+.14,.17,l/6+.12,{l:L.thatch,c:b.pick([0xd2b67c,0xc4a566,0xb99a5c]),g:'z'});for(const s of [-1,0,1])b.box(s*(C/2-.2),-.1,0,.13,.15,l,{l:L.beam,c:dark,g:'z'})});return [{x:0,z:0,w:C/2,d:C/2,ramp:0,rz:1.5,bottom0:.12,top:1.62,bottom:-.1}]},
  ridge(b){for(const s of [-1,1])b.at(0,.38,s*.75,0,s*Math.atan2(.75,1.5),0,1,()=>{for(let i=0;i<3;i++)b.box(0,.05,-.84+(i+.5)*.6,C+.14,.17,.7,{l:L.thatch,c:b.pick([0xd2b67c,0xc4a566]),g:'z'})});b.at(C/2+.08,.86,0,0,0,PI/2,1,()=>b.cyl(0,0,0,.13,.13,C+.16,{l:L.thatch,c:0xb08c4c,n:8}));return [{x:0,z:0,w:C/2,d:C/2,gable:.86,eave:.1,top:.96,bottom:-.1}]},
  gable(b){for(let i=0;i<8;i++){const x=-C/2+(i+.5)*C/8,h=1.5*(1-abs(x)/(C/2));if(h>.1)b.box(x,0,0,C/8-.012,h,.11,{l:L.plank,c:b.pick([wood,0xa88a68]),g:'y'})}for(const s of [-1,1])b.beam([s*C/2,0,0],[0,1.5,0],.16,{c:dark});return [{x:0,z:0,w:.8,d:.1,top:1}]},
  stairs(b){for(let i=0;i<10;i++){b.box(0,i*H/10,C/2-(i+.5)*C/10,C*.62,.09,C/10+.06,{l:L.plank,c:light,g:'x'})}for(const s of [-1,1])b.beam([s*C*.31,-.05,C/2],[s*C*.31,H-.12,-C/2],.17,{c:dark});return [{x:0,z:0,w:C*.31,d:C/2,rz:H,ramp:0,bottom0:0,top:H}]},
  ramp(b){b.at(0,-.75,0,0,Math.atan2(1.5,C),0,1,()=>{const l=hypot(1.5,C);for(let i=0;i<9;i++)b.box(0,-.05,-l/2+(i+.5)*l/9,C*.8,.09,l/9-.02,{l:L.plank,c:b.pick([wood,light]),g:'x'});for(const s of [-1,1])b.box(s*C*.36,-.2,0,.13,.15,l,{l:L.beam,c:dark,g:'z'})});for(const s of [-1,1])b.cyl(s*C*.33,-3,-C/2+.3,.1,.1,2.85,{l:L.bark,c:wood,n:7});return [{x:0,z:0,w:C*.4,d:C/2,rz:1.5,ramp:0,bottom0:-1.5,top:0}]},
  pillar(b){b.cyl(0,-3,0,.17,.15,H+3,{l:L.bark,c:wood,n:9});b.box(0,H-.2,0,.45,.2,.45,{l:L.beam,c:dark});return [{x:0,z:0,r:.2,h:H}]},
  campfire(b){for(let i=0;i<9;i++){const a=i*PI*2/9;b.ball(cos(a)*.62,.08,sin(a)*.62,.19,{l:L.stone,c:0x9a9284,n:7,m:5,sy:.8})}for(let i=0;i<5;i++){const a=i*1.26;b.beam([cos(a)*.42,.05,sin(a)*.42],[cos(a+2.8)*.10,.42,sin(a+2.8)*.10],.13,{c:0x5a4433})}b.ball(0,.18,0,.2,{l:L.stone,c:0xffb070,glow:3,n:7,m:5});for(const s of [-1,1])b.beam([s*.85,-.2,0],[s*.75,1.35,0],.07,{c:dark});b.beam([-.8,1.3,0],[.8,1.3,0],.06,{c:dark});b.cyl(0,.62,0,.2,.26,.3,{l:L.metal,c:0x4a4a48,n:11});b.beam([0,.9,0],[0,1.3,0],.02,{c:0x333333});return [{x:0,z:0,r:.6,h:.5}]},
  bench(b){b.box(0,.82,0,1.9,.12,.8,{l:L.plank,c:light,g:'x'});for(const x of [-.8,.8])for(const z of [-.28,.28])b.box(x,0,z,.13,.82,.13,{l:L.beam,c:dark});b.box(0,.25,0,1.6,.08,.6,{l:L.plank,c:wood});b.box(.55,.94,0,.34,.16,.22,{l:L.metal,c:0x8b9396,b:.02});b.at(-.4,.97,.05,.6,0,0,1,()=>{b.box(0,0,0,.05,.05,.45,{l:L.beam,c:wood});b.box(0,-.02,.2,.2,.1,.09,{l:L.metal,c:0xa9b2b4})});b.cyl(-.75,.94,-.2,.1,.09,.2,{l:L.brick,c:0x8e5b44,n:9});b.box(0,.94,-.38,1.9,.7,.06,{l:L.plank,c:wood});return [{x:0,z:0,w:.95,d:.4,top:.94}]},
  bed(b){for(const s of [-1,1]){b.cyl(s*1.15,-.3,0,.1,.08,1.7,{l:L.bark,c:wood,n:7});b.beam([s*1.15,1.15,0],[s*.85,.72,0],.03,{c:0xbfa67a})}b.cloth([-.95,.72,-.42],[.95,.72,-.42],[.95,.72,.42],[-.95,.72,.42],.25,{c:cloths[1],stripe:0xe9dcc0,n:14,m:6});b.ball(-.62,.62,0,.2,{l:L.cloth,c:0xd9c9a4,sy:.6,n:9,m:6});b.at(.25,.5,0,0,0,0,1,()=>b.box(0,0,0,.8,.08,.62,{l:L.cloth,c:cloths[0]}));return [{x:0,z:0,w:1,d:.35,top:.55}]},
  chest(b){b.box(0,.05,0,1.05,.5,.62,{l:L.plank,c:0x9c7350});b.at(.525,.55,0,0,0,PI/2,1,()=>b.cyl(0,0,0,.31,.31,1.05,{l:L.plank,c:0x8a6242,n:14}));for(const x of [-.4,0,.4])b.box(x,.04,0,.07,.55,.66,{l:L.metal,c:0x9a8a5a});b.box(0,.42,.33,.15,.18,.05,{l:L.metal,c:0xd8b860});return [{x:0,z:0,w:.52,d:.32,top:.72}]},
  torch(b){b.cyl(0,-.4,0,.05,.045,1.9,{l:L.bark,c:wood,n:7});b.cyl(0,1.45,0,.07,.11,.2,{l:L.thatch,c:0x5a4433,n:8});b.ball(0,1.72,0,.11,{l:L.stone,c:0xff9a42,glow:5,sy:1.5,n:7,m:6});return []},
  planter(b){b.box(0,0,0,1.5,.42,.7,{l:L.plank,c:0x9c7350});b.box(0,.38,0,1.36,.06,.56,{l:L.earth,c:0x4a3626});for(let i=0;i<9;i++){const x=-.6+(i%5)*.3,z=i>4?.14:-.14;for(let k=0;k<4;k++)b.beam([x,.42,z],[x+b.r(-.16,.16),.42+b.r(.2,.42),z+b.r(-.13,.13)],.035,{l:L.cloth,c:b.pick([0x4f7a36,0x7f9a3c,0x5f8f3a]),t2:.01})}return [{x:0,z:0,w:.75,d:.35,top:.45}]},
  table(b){b.box(0,.74,0,1.8,.1,.95,{l:L.plank,c:light,g:'x'});for(const x of [-.75,.75])for(const z of [-.36,.36])b.box(x,0,z,.11,.74,.11,{l:L.beam,c:dark});b.cyl(.3,.84,.1,.08,.1,.16,{l:L.brick,c:0xc97a4e,n:9});b.cyl(-.35,.84,-.1,.17,.2,.05,{l:L.brick,c:0x5d7a80,n:11});for(const s of [-1,1])b.box(0,.4,s*.85,1.6,.08,.3,{l:L.plank,c:wood,g:'x'}),b.box(-.6,0,s*.85,.1,.4,.24,{l:L.beam,c:dark}),b.box(.6,0,s*.85,.1,.4,.24,{l:L.beam,c:dark});return [{x:0,z:0,w:.9,d:.48,top:.84}]},
  banner(b){b.cyl(0,-.5,0,.06,.05,4.2,{l:L.bark,c:wood,n:7});b.beam([-.1,3.5,0],[1.0,3.5,0],.06,{c:dark});b.cloth([.05,3.46,.02],[.95,3.46,.02],[.95,1.7,.06],[.05,1.7,.06],.08,{c:cloths[3],stripe:0xe9dcc0,n:6,m:8});return []}}
for(const [k,draw] of Object.entries(pieceArt)){
  pieceArt[k]=b=>{const solids=draw(b);finish(k,b);return solids}
}
// Large houses share their parts with the world. Avoid rebuilding and keeping
// a second full copy of their geometry at boot just for the placement ghost.
for(const plan of plans)if(plan.cat!=='Homes')pieceArt[plan.id]=b=>{
  for(const p of plan.tiles)b.at(p.x,p.y,p.z,p.r*PI/2,0,0,1,()=>pieceArt[p.k](b))
  return []
}
function planks_(b,x,w,h,y){const n=2;for(let i=0;i<n;i++)b.box(x-w/2+(i+.5)*w/n,y,0,w/n-.012,h,.11,{l:L.plank,c:b.pick([wood,0xa88a68]),g:'y'})}
export function createBuild(G,surfaces,models){
  const P=G.town.pieces,kit=G.kit,ghostU={value:new T.Vector4(.2,1,.4,.6)},ghostM=kitMaterial(G.gfx,surfaces,{ghost:ghostU});ghostM.depthWrite=false
  const made=new Map();for(const [k,f] of Object.entries(pieceArt)){const b=new Builder(k.length*17+k.charCodeAt(0));const solids=f(b);const g=b.geometry();g.computeBoundingBox();P.define('b-'+k,[[g,kit]],null,{range:420,shadow:110});made.set(k,{g,solids})}
  for(const [k,part] of Object.entries(models))if(part.solids){
    P.define('b-'+k,[[part.g,part.mat]],null,{range:420,shadow:110})
    made.set(k,part)
  }
  const ghost=new T.Mesh(made.get('wall').g,ghostM);ghost.visible=false;ghost.castShadow=false;G.overlay.add(ghost)
  const houseGhost=new T.Group();G.overlay.add(houseGhost)
  let pattern
  function showHouse(plan,spot){
    if(pattern?.plan!==plan){
      houseGhost.clear()
      const batches=new Map(),m=new T.Matrix4()
      for(const t of plan.tiles){
        if(!batches.has(t.k))batches.set(t.k,[])
        batches.get(t.k).push(t)
      }
      pattern?.batches?.forEach(batch=>batch.dispose())
      pattern={plan,batches:[]}
      for(const [k,tiles] of batches){
        const batch=new T.InstancedMesh(made.get(k).g,ghostM,tiles.length)
        tiles.forEach((t,i)=>batch.setMatrixAt(i,m.makeRotationY(t.r*PI/2).setPosition(t.x,t.y,t.z)))
        pattern.batches.push(batch);houseGhost.add(batch)
      }
    }
    houseGhost.position.set(spot.x,spot.y,spot.z)
    houseGhost.rotation.y=spot.r*PI/2
    houseGhost.visible=true
  }
  const brush=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0xffe08a,transparent:true,opacity:.9,depthTest:false}));brush.rotation.x=-PI/2;brush.visible=false;G.overlay.add(brush)
  const grid=buildIndex(C),targets=[],socketsNear=[],occupied=[]
  const gates=new Set(),list=new Map(),ray={o:V(),d:V()};let rot=0,spot=null
  const B=G.build={active:false,index:0,tool:'build',list,pieces,made,nearby:grid.nearby,
    solidsOf:p=>p.solids,
    // o: {id,k,x,y,z,r,by}
    place(o){
      if(!parts.has(o.k)||parts.get(o.k).tiles)return
      const old=list.get(o.id)
      if(old&&['k','x','y','z','r','a','open'].every(k=>o[k]===old[k]))return old
      if(old)B.remove(o.id)
      const art=o.k==='gate'&&o.open?'raised':o.k,yaw=o.r*PI/2+(o.a||0),q={...o,yaw,art}
      q.piece=P.add(o.k==='gate'?'b-gateFrame':'b-'+art,mat4(o.x,o.y,o.z,yaw),q)
      if(o.k==='gate'){
        const target=o.open?2.18:0
        q.lift=old?.lift??target
        q.leaf=P.add('b-gateLeaf',mat4(o.x,o.y+q.lift,o.z,yaw),q)
        if(q.lift!==target)gates.add(q)
      }
      list.set(o.id,q);grid.add(q)
      B.breach(q,false)
      const light={oriel:[1.61,4],cupola:[1.5,9],portico:[1.7,8],starvault:[1.2,7],frogshow:[1.66,5],nightfire:[2.44,19],hearth:[.84,12],iris:[1.46,7],leaded:[1.38,4],bastion:[4.45,10],torch:[1.75,11],campfire:[.6,16],lamp:[1.5,12],books:[2.2,6],lily:[1,4]}[o.k]
      if(light){
        q.lamp={x:o.x,y:o.y+light[0],z:o.z,c:o.k==='starvault'?0x55d9ff:o.k==='iris'?0x43ddd7:o.k==='lily'?0xff937c:0xffb070,p:light[1]}
        G.town.extra.push(q.lamp)
      }
      if(o.k==='hearth')G.town.smokes.push(q.smoke=[o.x,o.y+2.6,o.z,.42])
      if(o.k==='campfire')G.town.smokes.push(q.smoke=[o.x,o.y+1,o.z,.8])
      const station=parts.get(o.k).cat==='Games'?o.k:{nightfire:'nightfire',wardrum:'wardrum',quiver:'quiver',loom:'loom',bath:'bath',hearth:'cook',campfire:'cook',bench:'bench',bed:'bed',chest:'store',planter:'planter',table:'table',gate:'gate',ballista:'ballista',standard:'standard'}[o.k]
      if(station){
        q.station={kind:station,x:o.x,y:o.y,z:o.z,r:parts.get(o.k).reach||(o.k==='campfire'?2.2:1.9),built:o.id}
        G.town.stations.push(q.station)
      }
      q.flat=o.k==='foundation'||(o.k==='floor'||o.k==='ramp')&&o.y-height(o.x,o.z)<2?1.9:parts.get(o.k).free&&o.y-height(o.x,o.z)<2?.9:0
      if(q.flat){cover(o.x,o.z,q.flat,true,G.flora.variants);G.flora.refresh()}
      return q
    },
    breach(q,on){
      if(q.piece.hidden===on)return
      q.piece.hidden=on
      if(q.leaf)q.leaf.hidden=on
      q.solids?.forEach(removeSolid)
      const shapes=made.get(q.art).solids.map(s=>s.rz!=null?{...s,yaw:PI/2,w:s.d,d:s.w,ramp:s.rz}:s)
      q.solids=on?[]:placeSolids(shapes,q.x,q.y,q.z,q.yaw,{built:q.id})
      for(const s of q.solids){
        if(s.ramp===0)delete s.ramp
        if(s.bottom==null&&q.k!=='foundation'&&!s.ramp)s.bottom=q.y-.1
      }
    },
    remove(id){const q=list.get(id);if(!q)return;grid.remove(q);P.remove(q.piece);if(q.leaf){P.remove(q.leaf);gates.delete(q)}q.solids.forEach(removeSolid);const rm=(l,x)=>{const i=l.indexOf(x);if(i>=0)l.splice(i,1)};if(q.lamp)rm(G.town.extra,q.lamp);if(q.station)rm(G.town.stations,q.station);if(q.smoke)rm(G.town.smokes,q.smoke);if(q.flat){cover(q.x,q.z,q.flat,false,G.flora.variants);G.flora.refresh()}list.delete(id);return q},
    clear(){for(const id of [...list.keys()])B.remove(id)},
    toggle(on=!B.active){
      B.commission=null
      B.active=on;B.moving=null;B.survey();B.hint='';houseGhost.visible=ghost.visible=brush.visible=false
      G.combat.cancel();G.combat.lock=null;G.hud.build();sound('take')
    },
    choose(i){B.index=i;B.tool='build';B.moving=null;rot=0;G.hud.build()},
    cost:p=>materials(p,G.growth.rank('mason'),parts),
    grid:true
  }
  const {planSpot,freeSpot,scoutPlot}=placement(G,B)
  B.scoutPlot=scoutPlot
  const sparkle=motes(G,B)
  B.update=dt=>{
    sparkle()
    for(const q of gates){
      const lift=q.open?min(2.18,q.lift+dt*4):max(0,q.lift-dt*5.5)
      q.leaf.c.y+=lift-q.lift;q.leaf.m.elements[13]=q.y+lift;q.lift=lift
      if(lift===(q.open?2.18:0))gates.delete(q)
    }
    B.war.tick(dt)
    B.house.watch()
  }
  B.practice=()=>{
    // Only boot calls this in a temporary solo game. No character or
    // world is written and no materials enter normal progression.
    const elite=new URLSearchParams(location.search).has('nightwatch')
    const spot=planSpot(parts.get('court'),{x:25.5,z:264},0)
    G.world.op({k:'plan',plan:'court',id:'practice',x:spot.x,y:+spot.y.toFixed(2),z:spot.z,r:0})
    if(elite){
      const standard=[...list.values()].find(p=>p.k==='standard')
      G.world.op({k:'unbuild',id:standard.id})
      for(const [k,x,z,h] of [['nightfire',0,0,0],['wardrum',2.95,1.16,0],['quiver',-1.27,-3.86,2.8],['iris',-2.8,3,0]]){
        G.world.op({k:'build',o:{id:'demo-'+k,k,x:spot.x+x,y:+(spot.y+h).toFixed(2),z:spot.z+z,r:0}})
      }
    }
    Object.assign(G.save.bag,{hide:12,crystal:4,wood:240,fibre:160,stone:240,clay:70,ore:25,resin:24,herb:20,silk:20,petal:20,arrow:96,bone:24})
    G.save.arms.push('broadsword','woodbow')
    Object.assign(G.save,{weapon:'broadsword',bow:'woodbow',hand:'melee'})
    G.player.reset(25.5,270.43,0);G.player.zoom=7;G.player.pitch=.28;G.world.clock=elite?.733:.38;G.refresh()
    G.hud.banner(elite?'Nightwatch practice':'Castle Wars practice',elite?'Open the gate · Press E at the beacon':'E to lift the gate · E at the standard to start')
  }
  B.war=createCastleWars(G,B)
  B.house=createHouse(G,B)
  carpentry(G,B,surfaces)
  function cast(range=11){ // march the view ray to the ground or a built surface
    G.camera.getWorldDirection(ray.d);ray.o.copy(G.camera.position);const start=G.player.arm*.9,q=V();let hit=null;for(let t=start;t<start+range;t+=.12){q.copy(ray.o).addScaledVector(ray.d,t);if(q.y<max(height(q.x,q.z),-.4)){hit=q.clone();break}
      const p=grid.surface(q.x,q.y,q.z);if(p){hit=q.clone();hit.y=p.y;hit.on=p;break}}
    if(!hit){hit=q.copy(ray.o).addScaledVector(ray.d,start+(range>11?range*.69:4.5)).clone()}return hit}
  const rayD=(x,y,z)=>{const v=V(x-ray.o.x,y-ray.o.y,z-ray.o.z),t=max(0,v.dot(ray.d));return v.addScaledVector(ray.d,-t).length()+abs(t-G.player.arm-4)*.10}
  const eligible=p=>hypot(p.x-G.p.x,p.z-G.p.z)<18&&!parts.get(p.k).free
  const at=(f,x,y,z)=>{for(const p of grid.nearby(x,z,.2,occupied))if(f(p.k)&&abs(p.x-x)<.2&&abs(p.y-y)<.2&&abs(p.z-z)<.2&&eligible(p))return p}
  const E=[[0,1.5,0],[1.5,0,1],[0,-1.5,2],[-1.5,0,3]]
  const ridge=k=>k==='ridge'||k==='patina'||k==='cupola'
  function sockets(k){const out=[],near=grid.nearby(G.p.x,G.p.z,18,socketsNear,true)
    const add=(x,y,z,r)=>out.push({x,y,z,r})
    for(const p of near){if(!eligible(p))continue;const base=p.k==='foundation'||p.k==='floor'
      if(k==='foundation'&&p.k==='foundation')for(const [dx,dz] of E)add(p.x+dx*2,p.y,p.z+dz*2,rot)
      if(k==='bastion'&&base)for(const [dx,dz,r] of [[1,1,0],[1,-1,1],[-1,-1,2],[-1,1,3]])add(p.x+1.5*dx,p.y,p.z+1.5*dz,(r+rot)%4)
      if((k==='ramp'||k==='portico')&&base)E.forEach(([dx,dz,r])=>add(p.x+dx*2,p.y,p.z+dz*2,r))
      if(edgeKind.has(k)&&k!=='gable'&&k!=='pediment'&&base)E.forEach(([dx,dz,r])=>add(p.x+dx,p.y,p.z+dz,(r+(rot&2))%4))
      if(edgeKind.has(k)&&tall.has(p.k))add(p.x,p.y+H,p.z,(p.r+(rot&2))%4)
      if(k==='stairs'&&base)add(p.x,p.y,p.z,rot)
      if((k==='floor'||k==='roof'||ridge(k))&&tall.has(p.k)){const s=p.r%2?[1.5,0]:[0,1.5];add(p.x+s[0],p.y+H,p.z+s[1],rot);add(p.x-s[0],p.y+H,p.z-s[1],rot)}
      if(k==='floor'&&base)for(const [dx,dz] of E)if(p.k==='floor')add(p.x+dx*2,p.y,p.z+dz*2,rot)
      if(k==='floor'&&p.k==='pillar')add(round(p.x/C)*C,p.y+H,round(p.z/C)*C,rot)
      if((k==='roof'||k==='ridge')&&p.k==='roof'){const f=[[0,-1],[-1,0],[0,1],[1,0]][p.r];add(p.x+f[0]*C,p.y+1.5,p.z+f[1]*C,k==='roof'?p.r:p.r);const s=[-f[1],f[0]];add(p.x+s[0]*C,p.y,p.z+s[1]*C,p.r);add(p.x-s[0]*C,p.y,p.z-s[1]*C,p.r)}
      if(ridge(k)&&ridge(p.k)){const s=p.r%2?[0,1]:[1,0];for(const q of [-1,1])add(p.x+s[0]*q*C,p.y,p.z+s[1]*q*C,p.r)}
    }return out}
  const group=k=>k==='foundation'||k==='floor'?q=>q==='foundation'||q==='floor':k==='roof'||ridge(k)?q=>q==='roof'||ridge(q):edgeKind.has(k)?q=>edgeKind.has(q):q=>q===k
  function find(p){const hit=cast(p.tiles?p.reach:undefined),k=p.id;let best=null,score=2.6
    if(p.tiles){
      if(p.reach){
        // Stand outside the footprint even when aiming down at your feet.
        const d=hypot(hit.x-G.p.x,hit.z-G.p.z),near=p.standoff
        if(d<near){
          const t=near/max(.001,hypot(ray.d.x,ray.d.z))
          hit.x=G.p.x+t*ray.d.x;hit.z=G.p.z+t*ray.d.z
        }
      }
      const pin=G.marker
      if(pin?.id==='plot-'+p.id&&hypot(pin.x-hit.x,pin.z-hit.z)<3.8)return planSpot(p,pin,rot)
      return planSpot(p,hit,rot)
    }
    if(p.free)return freeSpot(p,hit,rot)
    const accepts=group(k)
    for(const s of sockets(k)){if(at(accepts,s.x,s.y,s.z))continue;if(k==='foundation'&&(height(s.x,s.z)>s.y+.5||height(s.x,s.z)<s.y-3.2))continue;const d=rayD(s.x,s.y+(edgeKind.has(k)?1.2:0),s.z);if(d<score){score=d;best=s}}
    if(best)return {...best,ok:true}
    if(['foundation','pillar','fence','spikes','stonewall','half','gate','bastion'].includes(k)){const x=round(hit.x/1.5)*1.5,z=round(hit.z/1.5)*1.5;let y=height(x,z);if(k==='foundation'){for(const a of [-1.4,1.4])for(const b of [-1.4,1.4])y=max(y,height(x+a,z+b));y=max(y,0)+.22}return {x,y,z,r:rot,ok:hypot(x-G.p.x,z-G.p.z)<10&&!at(group(k),x,y,z)}}
    return {x:hit.x,y:hit.y+.05,z:hit.z,r:rot,ok:false,why:k==='roof'||k==='floor'||ridge(k)?'Needs a wall to rest on':'Needs a foundation or floor'}}
  // Intersect the actual oriented bounds. This lets a rug or chest win
  // over the floor underneath, including on a second storey.
  const localRay=new T.Ray(),inv=new T.Matrix4(),hit=V()
  function target(){
    G.camera.getWorldDirection(ray.d);ray.o.copy(G.camera.position)
    let best=null,dist=11
    for(const q of grid.nearby(G.p.x,G.p.z,10,targets,true)){
      if(hypot(q.x-G.p.x,q.z-G.p.z)>10)continue
      inv.copy(q.piece.m).invert()
      localRay.origin.copy(ray.o).addScaledVector(ray.d,max(0,G.player.arm-.35)).applyMatrix4(inv)
      localRay.direction.copy(ray.d).transformDirection(inv)
      if(!localRay.intersectBox(made.get(q.art).g.boundingBox,hit))continue
      const d=hit.distanceTo(localRay.origin)
      if(d<dist){best=q;dist=d}
    }
    return best
  }
  function preview(k,p,color){
    const part=parts.get(k)
    if(part?.cat==='Homes'){ghostU.value.set(...color,.53);showHouse(part,p);return}
    ghost.geometry=made.get(k).g;ghost.position.set(p.x,p.y,p.z)
    ghost.rotation.y=p.r*PI/2+(p.a||0);ghost.scale.setScalar(1.004)
    ghost.visible=true;ghostU.value.set(...color,.62)
  }
  function changeTool(tool){B.moving=null;B.tool=tool;G.hud.build()}
  function denied(why){G.hud.toast(why);sound('impact')}
  const fix=n=>+n.toFixed(2)
  let last=0
  B.tick=(dt,I)=>{
    if(I.hit('build')){B.toggle();return}
    if(!B.active)return
    if(B.commission){
      const {id,plan}=B.commission,p=parts.get(plan)
      if(I.hit('aim'))return B.toggle(false)
      if(I.hit('quick'))rot=(rot+1)%4
      const spot=planSpot(p,cast(),rot)
      preview(plan,spot,spot.ok?[.2,.95,.66]:[1,.26,.18])
      B.hint=spot.why||G.helpers.find(id).name+' · Click to assign · R rotate · B cancel'
      if(I.hit('light')){
        const why=G.helpers.assign(id,'build',plan,spot,rot)
        if(why)return denied(why)
        B.toggle(false);G.hud.toast('Site assigned · Shift + N for progress')
      }
      return
    }
    if(I.hit('lock')){G.ui.open('construction',pieces[B.index].cat);return}
    if(!B.moving&&I.hit('aim')&&B.tool==='build'){
      const q=target()
      if(!q||q.piece.hidden)return denied('Aim at a piece to copy it')
      B.choose(pieces.indexOf(parts.get(q.k)))
      rot=parts.get(q.k).free?((round(q.yaw*4/PI)%8)+8)%8:q.r
      G.hud.toast('Copied '+parts.get(q.k).name)
    }
    if(B.moving&&(I.hit('aim')||list.get(B.moving.id)!==B.moving)){changeTool('remove');return}
    if(I.wheel&&!B.moving){
      if(B.tool==='build')B.index=(B.index+(I.wheel>0?1:-1)+pieces.length)%pieces.length
      else B.size=min(5,max(1.2,(B.size||2.2)-I.wheel*.3))
      G.hud.build()
    }
    if(I.hit('quick'))rot=(rot+1)%(pieces[B.index].free?8:4)
    if(I.hit('guard')){B.grid=!B.grid;G.hud.build()}
    if(I.hit('school')||I.hit('vine'))changeTool({build:'remove',remove:'dig',dig:'raise',raise:'build'}[B.tool])
    for(let i=1;i<=4;i++)if(I.hit('m'+i))changeTool(['build','remove','dig','raise'][i-1])
    houseGhost.visible=ghost.visible=brush.visible=false;B.survey()
    if(B.tool==='build'){
      const p=pieces[B.index],cost=B.moving?{}:B.cost(p)
      rot%=p.free?8:4
      spot=find(p)
      const short=Object.entries(cost).filter(([k,n])=>G.count(k)<n)
      let why=zone(spot.x,spot.z)||(!spot.ok?spot.why||'Too far away':'')
      if(!why&&list.size+(B.moving?0:p.tiles?.length||1)>4000)why='World building limit reached'
      if(!why&&short.length)why='Need '+short.map(([k,n])=>(n-G.count(k))+' '+items[k].name).join(' · ')
      if(!why&&p.id==='foundation'){
        for(const q of grid.nearby(spot.x,spot.z,3,occupied))if(q.k==='foundation'&&abs(q.x-spot.x)<2.95&&abs(q.z-spot.z)<2.95){why='Foundations overlap';break}
      }
      B.survey(p,spot,!why)
      preview(p.id,spot,why?[1,.22,.12]:[.25,.95,.55])
      B.hint=why
      if(I.hit('light')){
        if(why)return denied(why)
        const pos={x:fix(spot.x),y:fix(spot.y),z:fix(spot.z),r:spot.r,a:fix(spot.a||0)}
        if(B.moving){
          if(!G.world.op({k:'relocate',id:B.moving.id,...pos}))return denied('This piece is no longer available')
          changeTool('remove')
        }else{
          const id=G.net.pid+'-'+Date.now().toString(36)+'-'+(last++).toString(36)
          const n=p.tiles?.length||1
          if(!G.world.op(p.tiles?{k:'plan',plan:p.id,id,...pos}:{k:'build',o:{id,k:p.id,...pos}}))return denied('Cannot build here')
          if(G.marker?.id==='plot-'+p.id)G.marker=null
          G.pay(cost);B.complete(p);G.stat('built',n);G.xp(3*n,'maker')
          G.hud.build()
        }
        sound('impact');G.fx.dust?.(V(spot.x,spot.y,spot.z),8)
      }
    }else if(B.tool==='remove'){
      const t=target()
      if(!t){B.hint='Look at something you built';return}
      const p=parts.get(t.k),active=B.war.active&&B.war.protected(t)
      preview(t.art,t,active?[1,.7,.2]:[1,.25,.12])
      B.hint=active?'In use during Castle Wars':p.name+(p.free?' · E to move':'')
      if(active)return
      if(I.hit('use')&&p.free){
        B.choose(pieces.indexOf(p));B.moving=t
        rot=((round(t.yaw*4/PI)%8)+8)%8;G.hud.build()
      }else if(I.hit('light')){
        if(t.k==='chest'&&Object.keys(G.world.store[t.id]||{}).length)return denied('Empty the chest or move it with E')
        const refund=B.cost(p)
        G.world.op({k:'unbuild',id:t.id})
        for(const [i,n] of Object.entries(refund))if(n>=2)G.give(i,Math.floor(n*.75),true)
        sound('impact')
      }
    }
    else{const h=cast(),r=B.size||2.2,no=zone(h.x,h.z);B.hint=no||(hypot(h.x-G.p.x,h.z-G.p.z)>9?'Too far away':'');brush.visible=true;brush.position.set(h.x,max(height(h.x,h.z),0)+.12,h.z);brush.scale.setScalar(r);brush.material.color.set(B.hint?0xff5030:B.tool==='dig'?0xffe08a:0x9ce07a)
      B.wait=max(0,(B.wait||0)-dt);if(I.down('light')&&!B.wait&&!B.hint){const up=B.tool==='raise';if(up&&!G.can({clay:1})){G.hud.toast('Raising ground needs clay. Dig some first.');B.wait=.6;return}B.wait=.28;B.shapeGround(h,r,up)}}
  }
  B.shapeGround=(h,r,up=false)=>{
    if(zone(h.x,h.z)||hypot(h.x-G.p.x,h.z-G.p.z)>9||up&&!G.can({clay:1}))return false
    if(!G.world.op({k:'dig',x:+h.x.toFixed(2),z:+h.z.toFixed(2),r:+r.toFixed(1),a:up?.4:-.4})){denied('This ground is protected');return false}
    if(up)G.pay({clay:1})
    if(!up&&Math.random()<.4)G.harvest(Math.random()<.72?'clay':'stone',1)
    sound('step');G.fx.dust?.(V(h.x,height(h.x,h.z),h.z),10)
    return true
  }
  B.digAt=(x,z,r,a)=>{dig(x,z,r,a);G.terrain.touch?.(x,z,r)}
  return B
}
