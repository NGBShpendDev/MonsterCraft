// Lanternrest, the five villages, the monster dens and the ruins between.
import * as T from 'three'
import {Builder,L,house,hall,stall,bridge,post,garland,barrel,crate,sack,pots,rug,lamp,stairs,rail,kitMaterial,lampGlow,houseHour,cloths} from './kit.js'
import {heart} from './frontier.js'
import {landscape} from './habitats.js'
import {createWayposts} from './wayposts.js'
import {city,villages,dens,temple,start,plan,oldSettlementAt,denAt,weights} from './layout.js'
import {height,addSolid,slopeAt,maskAt} from './world.js'
import {hash,random} from './noise.js'
import {wall} from '../ape/parkour.js'
import {harbor} from './harbor.js'
import {raiseWharves} from './wharves.js'
import {buildWaterfront} from './waterfront.js'
import {createPieces} from './pieces.js'
const {sin,cos,PI,hypot,atan2,min,max,round}=Math,Y=new T.Vector3(0,1,0)
export const lamps=[],spots=[],smokes=[],chests=[],pois=[],stations=[]
export const mat4=(x,y,z,yaw=0,s=1)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(Y,yaw),new T.Vector3(s,s,s))
export function placeSolids(list,x,y,z,yaw,extra){ // local shapes into world space
  const c=cos(yaw),s=sin(yaw);return list.map(o=>{const a={...wall(x+o.x*c+o.z*s,z-o.x*s+o.z*c,o.w||0,o.d||0,o.top!=null?o.top+y:null,yaw+(o.yaw||0)),...extra}
    if(!o.w){delete a.w;delete a.d;a.r=o.r;a.h=o.h;if(o.top==null)delete a.top}
    if(o.bottom!=null)a.bottom=o.bottom+y;if(o.gable){a.gable=o.gable;a.eave=o.eave+y}if(o.ramp){a.ramp=o.ramp;a.bottom0=o.bottom0+y;a.top=a.bottom0+max(0,o.ramp)}if(o.grid){a.grid=o.grid;a.bottom0=y}if(o.deck)a.deck=true;return addSolid(a)})}
// Across the canal: the height of a bridge deck at a distance from the centre.
export const deck=r=>{const t=(r-62.6)/14;return t<=0||t>=1?1.72:1.72+.95*4*t*(1-t)}
export async function createTown(G,surfaces){
  const {gfx}=G,P=createPieces(gfx),kit=G.kit=kitMaterial(gfx,surfaces),T_={lamps,spots,smokes,chests,pois,stations,pieces:P,deck}
  const made=new Map()
  function type(key,fn,o={}){const b=new Builder(o.seed||key.length*31+key.charCodeAt(0)),r=fn(b)||{solids:[],lamps:[]};let far=null;if(o.lite!==false){const f=new Builder(o.seed||key.length*31+key.charCodeAt(0),true);fn(f);far=[[f.geometry(),kit]]}
    const t=P.define(key,[[b.geometry(),kit]],far,{lod:o.lod||95,range:o.range||640,shadow:o.shadow});made.set(key,{...r,t,door:b.door});return t}
  function put(key,x,z,yaw=0,y=height(x,z),extra){const r=made.get(key);if(r){
      for(const [u,h,v] of r.smoke||[])smokes.push([x+u*cos(yaw)+v*sin(yaw),y+h,z-u*sin(yaw)+v*cos(yaw),.74])
      for(const l of r.lamps||[]){const c=cos(yaw),s=sin(yaw);lamps.push({...l,x:x+l.x*c+l.z*s,y:y+l.y,z:z-l.x*s+l.z*c})}placeSolids(r.solids||[],x,y,z,yaw,extra)}
    else{const g=P.types.get(key).grid;if(g){const c=cos(yaw),s=sin(yaw),a=wall(x+g.cx*c+g.cz*s,z-g.cx*s+g.cz*c,g.w,g.d,y+g.top,yaw);a.grid=g;a.bottom0=y;addSolid(a)}}
    return P.add(key,mat4(x,y,z,yaw))}
  const polar=(r,a)=>[cos(a)*r,sin(a)*r],inward=a=>atan2(-cos(a),-sin(a)),outward=a=>atan2(cos(a),sin(a))
  await Promise.all([['lodge',23],['townhall',12],['barracks',9.5],['conservatory',12.5],['wayhouse',10],['shipyard',9],['shop',7],['shack',6.6],['house',6],['lumber',5.6],['fishing',5.2],['shrine',6.5],['tower',11.5],['arch',9],['temple',30,{cells:40}],['idol',7],['portal',8],['pillar',6],['brazier',1.25],['camp',1.9],['sign',2.6],['boat',5.4,{cells:16}],['chest',.95,{range:160}],['stump',1.7],['giantshroom',4.2],['crystal',2.6,{emissive:.55}],['boulders',2.6],['fence',1.3,{range:200}],['gorilla',5.5,{colour:null}],['lantern',.8,{solid:false}]]
    .map(([k,h,o])=>P.defineModel(k,h,k==='gorilla'?{colour:new T.MeshStandardMaterial({color:0x6d6a5c,roughness:.92})}:o)))
  // ---- house types
  const styles=[['a',{style:'plaster',floors:2,w:8.2,d:6.8,awning:1,sign:1}],['b',{style:'plaster',floors:2,w:7.2,d:7.2}],['c',{style:'mixed',floors:3,w:7.4,d:6.6,sign:1}],['d',{style:'stone',floors:2,w:9,d:7,awning:1,sign:1,roof:'thatch'}],['e',{style:'plank',floors:1,w:8.4,d:6.4,awning:1}],['f',{style:'plaster',floors:3,w:8.4,d:7,awning:1}],['g',{style:'mixed',floors:2,w:9.2,d:7.4,sign:1}],['h',{style:'stone',floors:1,w:7.8,d:6.6}],['i',{style:'plaster',floors:1,w:8.8,d:6.6,awning:1,sign:1}],['j',{style:'mixed',floors:2,w:7,d:6.4,awning:1}]]
  styles.forEach(([k,o],i)=>type('home-'+k,b=>{const smoke=[];return {...house(b,{...o,smoke}),smoke}},{seed:41+i*17,lod:75}))
  for(let i=0;i<4;i++)type('stilt-'+i,b=>house(b,{style:i%2?'plank':'mixed',floors:i===3?2:1,w:6.6+i*.5,d:5.8,stilt:[1.3,1.6,2.4,1.5][i],roof:'thatch',balcony:i===3}),{seed:301+i*13})
  for(let i=0;i<3;i++)type('stone-'+i,b=>house(b,{style:'stone',floors:i===2?2:1,w:7.4+i*.6,d:6.4,roof:i?'shingle':'thatch',porch:i===1}),{seed:501+i*13})
  type('hall',b=>hall(b,{}),{seed:7});type('hall-small',b=>hall(b,{w:9,d:6.4,h:3.5}),{seed:9})
  const wares=['fruit','fish','herbs','cloth','ore','pots','arms','egg'];wares.forEach((k,i)=>type('stall-'+k,b=>stall(b,{kind:k,c:cloths[i]}),{seed:601+i*7,lod:60,range:420}))
  type('post',b=>{const l=[];post(b,0,0,3.6,l);return {solids:[{x:0,z:0,r:.13,h:3.6}],lamps:l}},{seed:71,lod:60,range:300});cloths.slice(0,5).forEach((c,i)=>type('banner-'+i,b=>{const l=[];post(b,0,0,4.4,l,c);return {solids:[{x:0,z:0,r:.13,h:4.4}],lamps:l}},{seed:75+i,lod:60,range:300}))
  type('quay',b=>{for(let i=0;i<3;i++)b.box(-1.8+i*1.8,-3.4,0,1.76,3.62,1.1,{l:L.temple,c:0xb4b09f,b:.06});b.box(0,.2,0,5.5,.18,1.3,{l:L.stone,c:0xc4bfae,b:.05});b.cyl(-1.9,.3,-.2,.13,.16,.55,{l:L.beam,c:0x6d5138});return {solids:[],lamps:[]}},{seed:81,lod:90})
  type('rampart',b=>{b.box(0,-2.6,0,6.05,4.1,1.5,{l:L.temple,c:0xb9b5a2,b:.05});for(let i=0;i<13;i++){const h=b.r(3.9,4.5);b.cyl(-2.8+i*.467,1.2,.3,.235,.21,h,{l:L.bark,c:b.pick([0xb99b77,0xa58763]),n:7,wob:.05});b.cyl(-2.8+i*.467,1.2+h,.3,.21,.02,.5,{l:L.bark,c:0xc9ae88,n:7})}for(const y of [2.2,4.3])b.beam([-3,y,.02],[3,y,.02],.2,{c:0x7d6248})
    b.box(0,3.3,-1.0,6.05,.16,1.9,{l:L.plank,c:0xb99a76,g:'z'});for(const x of [-2,2])b.cyl(x,-1.5,-1.75,.15,.13,4.9,{l:L.bark,c:0xa58763,n:7});for(const x of [-2,2])b.beam([x,2.3,-.4],[x,3.3,-1.8],.14,{c:0x7d6248});rail(b,[-3,-1.88],[3,-1.88],3.44)
    return {solids:[{x:0,z:.1,w:3.05,d:.75,top:5.6},{x:0,z:-1.0,w:3.05,d:.95,top:3.46,bottom:3.2}],lamps:[]}},{seed:83,lod:90})
  type('ramp',b=>{const s=[];stairs(b,0,0,0,0,1.8,3.44,5,s);return {solids:s,lamps:[]}},{seed:85})
  type('bench',b=>{b.box(0,.42,0,1.9,.08,.46,{l:L.plank,c:0xb99a76,g:'x'});for(const x of [-.7,.7])b.box(x,0,0,.12,.42,.42,{l:L.beam,c:0x7d6248});return {solids:[{x:0,z:0,w:.95,d:.23,top:.5}],lamps:[]}},{seed:87,lod:50,range:180})
  type('table',b=>{b.cyl(0,.0,0,.09,.09,.78,{l:L.beam});b.cyl(0,.78,0,.62,.62,.07,{l:L.plank,c:0xc7a27a,n:14,g:'x'});for(let i=0;i<4;i++){const a=i*PI/2+.5;b.cyl(sin(a)*1.0,0,cos(a)*1.0,.19,.22,.46,{l:L.plank,c:0x9c7350,n:9})}b.cyl(.2,.85,.1,.06,.07,.15,{l:L.plank,c:0x8a5b3c,n:8});b.cyl(-.25,.85,-.1,.06,.07,.15,{l:L.plank,c:0x8a5b3c,n:8});pots(b,0,.85,.2,1);return {solids:[{x:0,z:0,r:.65,h:.8}],lamps:[]}},{seed:89,lod:50,range:180})
  type('clutter-0',b=>{barrel(b,0,0,0);barrel(b,.65,0,.1,.86);crate(b,-.8,0,.1,.72,.2,'veg');sack(b,.3,0,.75);return {solids:[{x:-.1,z:.1,w:1.1,d:.5,top:.8}],lamps:[]}},{seed:91,lod:45,range:170})
  type('clutter-1',b=>{crate(b,0,0,0,.8,.1);crate(b,.85,0,.1,.7,-.2,'fruit');crate(b,.05,.8,0,.6,.5);pots(b,-.8,0,.1,3);return {solids:[{x:.35,z:0,w:.9,d:.45,top:.8}],lamps:[]}},{seed:93,lod:45,range:170})
  type('planter',b=>{for(let i=0;i<8;i++){const a=i*PI/4;b.box(cos(a)*1.15,0,sin(a)*1.15,1.0,.55,.28,{l:L.temple,c:0xbdb8a6,ry:-a+PI/2,b:.04})}b.cyl(0,.0,0,1.1,1.1,.45,{l:L.earth,c:0x4a3524,n:12});for(let i=0;i<26;i++){const a=b.r(0,6.28),r=b.r(0,.95);b.ball(cos(a)*r,.5+b.r(0,.35)*(1-r*.6),sin(a)*r,b.r(.12,.26),{l:L.cloth,c:b.pick([0x3f6a28,0x567f2e,0x6d9438,0xd0588c,0xe2b94a]),n:6,m:5})}return {solids:[{x:0,z:0,r:1.25,h:.55}],lamps:[]}},{seed:95,lod:60,range:220})
  // Shells and bones on the ground around a den.
  type('bones',b=>{for(let i=0;i<7;i++){const x=b.r(-1.6,1.6),z=b.r(-1.6,1.6),a=b.r(0,6);b.at(x,.05,z,a,0,PI/2+b.r(-.2,.2),1,()=>{b.cyl(0,-.5,0,.05,.05,1,{l:L.stone,c:0xe8dfc6,n:6});b.ball(0,.5,0,.1,{l:L.stone,c:0xe8dfc6});b.ball(0,-.5,0,.1,{l:L.stone,c:0xe8dfc6})})}for(let i=0;i<6;i++)b.beam([-1+i*.4,0,.6],[-1+i*.4,1.3-.12*Math.abs(i-2.5),.3],.07,{l:L.stone,c:0xe8dfc6});return {solids:[],lamps:[]}},{seed:97,range:220})
  // ---- the city
  const tau=PI*2;put('lodge',0,0,-PI/2)
  for(let k=0;k<16;k++){const a=(k+.5)*tau/16,s=wares[k%8],[x,z]=polar(21,a),[X,Z]=polar(31.2,a);put('stall-'+s,x,z,outward(a));put('stall-'+wares[(k*3+2)%8],X,Z,inward(a))
    for(const [q,yaw,kind] of [[21,outward(a),s],[31.2,inward(a),wares[(k*3+2)%8]]]){const [px,pz]=polar(q,a),f=(l,sx=0)=>[px+sin(yaw)*l+cos(yaw)*sx,pz+cos(yaw)*l-sin(yaw)*sx];const [vx,vz]=f(-.35);spots.push({town:'city',role:'vendor',kind,x:vx,z:vz,yaw});for(let i=0;i<(k%3?1:2);i++){const [cx,cz]=f(1.75+hash(k,i,3)*.5,(i?1:-1)*(.5+hash(k,i,4)*.6));spots.push({town:'city',role:'buyer',x:cx,z:cz,yaw:yaw+PI+(hash(k,i,5)-.5)*.7})}}
    const [bx,bz]=polar(37.6,k*tau/16+(k%2?0:.09));if(k%2)put('banner-'+k%5,bx,bz,outward(k*tau/16));else put('post',bx,bz,outward(k*tau/16))}
  {const b=new Builder(5),l=[];for(let k=0;k<8;k++){const a=(k+.5)*tau/8,p=polar(9,a),q=polar(37.4,a+.0);garland(b,[p[0],12.5,p[1]],[q[0],6.6,q[1]],l,{sag:2.6})}for(let k=0;k<16;k++){const p=polar(37.4,k*tau/16),q=polar(37.4,(k+1)*tau/16);if(k%2===0){b.cyl(q[0],1,q[1],.12,.09,5.9,{l:L.bark,c:0x9c7c5a,n:7})}garland(b,[p[0],k%2?6.4:5.4,p[1]],[q[0],k%2?5.4:6.4,q[1]],l,{sag:.9})}
    for(let k=0;k<8;k++){const a=k*tau/8;for(const r of [45,53]){const p=polar(r,a),d=[-sin(a)*4.6,cos(a)*4.6];garland(b,[p[0]-d[0],6.4,p[1]-d[1]],[p[0]+d[0],6.4,p[1]+d[1]],l,{sag:.8})}}
    P.define('garlands',[[b.geometry(),kit]],null,{range:260,shadow:0,cast:false});P.add('garlands',new T.Matrix4())}
  buildWaterfront({G,type,put,spots,stations,smokes,lamps})
  const special={1:['townhall',PI],4:['conservatory',PI],7:['barracks',PI],10:['wayhouse',PI],13:['hall'],16:['shop',PI/2],19:['hall-small'],22:['shipyard',PI]}
  let n=0;for(let s=0;s<8;s++){
    for(let i=0;i<3;i++){const id=s*3+i,a=(s+.5)*tau/8+(i-1)*.235,[x,z]=polar(i===1?50.5:48.5,a),sp=special[id];if(sp)put(sp[0],x,z,inward(a)+(sp[0]==='shop'?-PI/2:0));else put('home-'+'abcdefghij'[(n++*7+s)%10],x,z,inward(a))}
    for(let i=0;i<5;i++){
      const a=(s+.5)*tau/8+(i-2)*.134,shop=i===2&&s%3===0
      const key=shop?'shop':i===(s%2?1:3)?'loft-'+s:'home-'+'abcdefghij'[(n++*7+s)%10]
      put(key,...polar(84.6,a),inward(a)-(shop?PI/2:0))
    }
    for(let i=0;i<6;i++){
      const a=(s+.5)*tau/8+(i-2.5)*.117
      const key=i===2&&s%2?'hall-small':i===1||i===4?'loft-'+s:'home-'+'abcdefghij'[(n++*7+s*3)%10]
      put(key,...polar(101.5,a),inward(a))
    }
    for(const r of [58.5,79,93])for(const i of [-1,1]){const a=s*tau/8+i*(r<60?.075:.055),[x,z]=polar(r,a);put(r===93&&i>0?'banner-'+s%5:'post',x,z,outward(a)+(i<0?PI:0))}
    for(let i=0;i<3;i++){const a=(s+.22+i*.28)*tau/8,[x,z]=polar(77.6,a);put(['bench','planter','table'][(i+s)%3],x,z,inward(a));if((i+s)%3===0)spots.push({town:'city',role:'sit',x,z,yaw:inward(a)});if((i+s)%3===2)for(let q=0;q<2;q++){const b=q*PI+.5+inward(a);spots.push({town:'city',role:'chat',x:x+sin(b)*1.35,z:z+cos(b)*1.35,yaw:b+PI})}}
    for(let i=0;i<3;i++){const a=(s+.18+i*.31)*tau/8,[x,z]=polar(i%2?95.4:39.6,a);put('clutter-'+i%2,x,z,inward(a))}
  }
  for(const r of [64.2,75])for(let i=0,m=round(tau*r/5.45);i<m;i++){const a=i/m*tau,[x,z]=polar(r,a);P.add('quay',mat4(x,1.55,z,(r<70?outward:inward)(a)))}
  {const b=new Builder(6);const s=[];for(let k=0;k<8;k++){const a=k*tau/8;bridge(b,polar(62.6,a),polar(76.6,a),1.72,1.72,k%2?4.2:6,s,lamps,{lift:.95})}P.define('bridges',[[b.geometry(),kit]],null,{range:400});P.add('bridges',new T.Matrix4());s.forEach(o=>{const a={...wall(o.x,o.z,o.w,o.d,o.top,o.yaw),ramp:o.ramp,bottom0:o.bottom0,bottom:o.bottom,deck:true};addSolid(a)})}
  {const m=round(tau*114/6);for(let i=0;i<m;i++){const a=(i+.5)/m*tau,g=a/(PI/2),near=Math.abs(g-round(g))*PI/2*114;if(near<9)continue;const [x,z]=polar(114,a);put('rampart',x,z,outward(a),1.7)}
    for(let k=0;k<4;k++){const a=k*PI/2,[x,z]=polar(114,a);put('arch',x,z,outward(a)-PI/2,1.6);for(const i of [-1,1]){const b=a+i*.083,[X,Z]=polar(113.4,b);put('tower',X,Z,inward(b)-PI/2);const [R,Q]=polar(108.6,a+i*.13);put('ramp',R,Q,outward(a)+i*-PI/2,1.7)}for(const i of [-1,1])for(const r of [119,126,133]){const [X,Z]=polar(r,a+i*3.6/r);if(height(X,Z)>.3)put('post',X,Z,outward(a)+(i<0?PI:0))}
      spots.push({town:'city',role:'guard',x:polar(110,a+.045)[0],z:polar(110,a+.045)[1],yaw:outward(a)},{town:'city',role:'guard',x:polar(110,a-.045)[0],z:polar(110,a-.045)[1],yaw:outward(a)})}}
  stations.push({kind:'market',x:0,z:15.5,r:3},{kind:'shrine',x:14.5,z:14.5,r:3});put('shrine',14.2,14.2,-PI/4-PI/2+PI,1.7)
  put('gorilla',-14.2,14.2,-PI/4)
  // ---- villages
  const sets={mossmere:['stilt-0','stilt-1','stilt-3','stilt-0'],reedhollow:['stilt-1','stilt-0','stilt-2','stilt-3'],canopy:['stilt-2','stilt-3','stilt-2','home-e'],saltroot:['stilt-1','stilt-2','home-j','stilt-0'],highstone:['stone-0','stone-1','stone-2','home-h']}
  const landmark={mossmere:['shop',-PI/2],reedhollow:['fishing',0],canopy:['lodge',-PI/2,14],saltroot:['shipyard',0],highstone:['wayhouse',0]},trade={mossmere:['herbs','fruit','egg'],reedhollow:['fish','cloth','fish'],canopy:['fruit','egg','cloth'],saltroot:['fish','pots','cloth'],highstone:['ore','arms','pots']}
  villages.forEach((v,vi)=>{
    const at=(r,a)=>[v.x+cos(a)*r,v.z+sin(a)*r],set=sets[v.id];put('camp',v.x,v.z,vi);lamps.push({x:v.x,y:height(v.x,v.z)+.7,z:v.z,c:0xffb070,p:16});smokes.push([v.x,height(v.x,v.z)+1.2,v.z,1]);stations.push({kind:'cook',x:v.x,z:v.z,r:2.6})
    const road=(x,z)=>false;let c=0
    for(let i=0;i<8;i++){const a=(i+.5)*tau/8,[x,z]=at(21.5,a);if(i===1){const [k,yw]=landmark[v.id];const [X,Z]=at(24,a);put(k,X,Z,inward(a)+yw);continue}if(i%3===2){const w=trade[v.id][(i-2)/3%3|0],[X,Z]=at(11.5,a),yaw=inward(a);put('stall-'+w,X,Z,yaw);spots.push({town:v.id,role:'vendor',kind:w,x:X-sin(yaw)*.35,z:Z-cos(yaw)*.35,yaw},{town:v.id,role:'buyer',x:X+sin(yaw)*1.9,z:Z+cos(yaw)*1.9,yaw:yaw+PI})}put(set[c++%4],x,z,inward(a))}
    for(let i=0;i<9;i++){const a=(i+.1)*tau/9+.2,[x,z]=at(35.5,a);if(maskAt(x,z,0)>.62&&i%4===0)continue;put(set[(i*3+1)%4],x,z,inward(a))}
    for(let i=0;i<6;i++){const a=i*tau/6+.35,[x,z]=at(13.2,a);put(i%2?'banner-'+(vi+i)%5:'post',x,z,outward(a))}for(let i=0;i<3;i++){const a=i*tau/3+.9,[x,z]=at(4.3,a);put('bench',x,z,inward(a));spots.push({town:v.id,role:'sit',x,z,yaw:inward(a)})}
    for(let i=0;i<4;i++){const [x,z]=at(16+i%2*12,i*1.57+.8);put('clutter-'+i%2,x,z,i)}
    const [sx,sz]=at(7,.5);put('sign',sx,sz,inward(.5)-PI/2);stations.push({kind:'board',town:v.id,x:sx,z:sz,r:2.4})
    spots.push({town:v.id,role:'elder',x:at(6.6,2.4)[0],z:at(6.6,2.4)[1],yaw:inward(2.4)})
    const b=new Builder(40+vi),y=height(v.x,v.z);for(let i=0;i<3;i++){const p=at(13.2,(i*2+1)*tau/6+.35),q=at(13.2,((i*2+3)%6)*tau/6+.35);garland(b,[p[0],y+4.3,p[1]],[q[0],y+4.3,q[1]],[],{sag:1.0})}P.define('gar-'+v.id,[[b.geometry(),kit]],null,{range:200,cast:false,shadow:0});P.add('gar-'+v.id,new T.Matrix4())
  })
  stations.push({kind:'board',town:'city',x:4.5,z:36.5,r:2.6});put('sign',4.5,36.5,PI)
  // ---- dens, the temple and the starting camp
  const ring=(d,key,n,r,o={})=>{for(let i=0;i<n;i++){const a=i*tau/n+(o.a||.4),q=r*(.92+.16*hash(i,n,d.x|0)),x=d.x+cos(a)*q,z=d.z+sin(a)*q;if(maskAt(x,z,0)>.4)continue;put(key,x,z,inward(a)+(o.yaw||0)+hash(i,3,n)*(o.jit||0))}}
  for(const d of dens){ring(d,'boulders',7,d.r+2,{jit:6});ring(d,'bones',4,d.r*.55,{a:1.1,jit:6});ring(d,'brazier',4,d.r*.8,{a:.9});for(let i=0;i<4;i++){const a=.9+i*tau/4,x=d.x+cos(a)*d.r*.8,z=d.z+sin(a)*d.r*.8;lamps.push({x,y:height(x,z)+1.5,z,c:0xffb070,p:11})}
    if(['colossus','heron','serpent'].includes(d.id)){ring(d,'pillar',8,d.r-3,{a:.1});ring(d,'idol',2,d.r+3,{a:.8})}if(['witch','spider','toad'].includes(d.id))ring(d,'giantshroom',7,d.r-1,{a:.2,jit:6});if(['turtle','colossus','spider'].includes(d.id))ring(d,'crystal',6,d.r-2,{a:.7,jit:6});ring(d,'portal',1,d.r+4,{a:2.4})}
  put('temple',temple.x,temple.z,0,height(temple.x,temple.z)-.6);ring(temple,'idol',4,38,{a:.78});ring(temple,'pillar',12,41,{a:.2});ring(temple,'brazier',6,34,{a:.5});for(let i=0;i<6;i++){const a=.5+i*tau/6;lamps.push({x:temple.x+cos(a)*34,y:height(temple.x,temple.z)+1.6,z:temple.z+sin(a)*34,c:0xffb070,p:12})}
  // Ruins, camps and lookouts scattered through the wild, each with a chest.
  const rnd=random(4242);for(let tries=0;pois.length<44&&tries<4000;tries++){const x=(rnd()-.5)*size_*.86,z=(rnd()-.5)*size_*.86,y=height(x,z);if(y<.55||slopeAt(x,z)>.07||oldSettlementAt(x,z,34)||denAt(x,z,30)||hypot(x-temple.x,z-temple.z)<75||hypot(x-start.x,z-start.z)<60||maskAt(x,z,0)>.15||pois.some(p=>hypot(p.x-x,p.z-z)<125))continue
    const k=pois.length,kind=['ruin','camp','tower','grove','hermit'][k%5],p={x,z,kind,id:'poi'+k,r:12};pois.push(p);const d={x,z},a0=rnd()*6
    if(kind==='ruin'){ring(d,'pillar',5,7,{a:a0});put('shrine',x,z,a0)}else if(kind==='camp'){put('camp',x,z,a0);ring(d,'stump',3,3.4,{a:a0});put('clutter-0',x+4,z+3,a0);put('shack',x-7.5,z-4,a0);lamps.push({x,y:y+.7,z,c:0xffb070,p:14});smokes.push([x,y+1.2,z,1]);stations.push({kind:'cook',x,z,r:2.6})}
    else if(kind==='tower'){put('tower',x,z,a0);ring(d,'fence',4,6,{a:a0})}else if(kind==='grove'){ring(d,'giantshroom',5,6,{a:a0,jit:6});ring(d,'crystal',4,3.6,{a:a0+.5,jit:6})}else{put('stilt-'+k%3,x,z,a0);put('fence',x+6,z+2,a0);put('clutter-1',x+5,z-3,a0)}
    const ca=a0+2.1,cr=kind==='ruin'?4.6:kind==='tower'?4.4:5.4;chests.push({id:p.id,x:x+cos(ca)*cr,z:z+sin(ca)*cr,yaw:inward(ca),tier:1+(hypot(x,z)>430?1:0)})}
  createWayposts({type,put,chests,stations})
  landscape({type,pieces:P})
  for(const d of dens)chests.push({id:'den-'+d.id,x:d.x+cos(2.4)*(d.r-4),z:d.z+sin(2.4)*(d.r-4),yaw:inward(2.4),tier:3})
  chests.push({id:'temple',x:temple.x,z:temple.z+36,yaw:0,tier:3});for(const c of chests)put('chest',c.x,c.z,c.yaw)
  put('camp',start.x-3.2,start.z-4,0);lamps.push({x:start.x-3.2,y:height(start.x-3.2,start.z-4)+.7,z:start.z-4,c:0xffb070,p:15});smokes.push([start.x-3.2,height(start.x-3.2,start.z-4)+1.2,start.z-4,1]);stations.push({kind:'cook',x:start.x-3.2,z:start.z-4,r:2.6})
  put('sign',start.x+3.6,start.z-6,PI*.4);put('clutter-1',start.x-6.4,start.z-2,1.2);put('stump',start.x-5.2,start.z-6.2,0)
  const sailing=harbor(G,type,put)
  const wharves=raiseWharves({G,type,put,spots,stations})
  G.terrain.lightStreets(lamps)
  // ---- a few real lights follow the nearest lamps
  const pool=Array.from({length:6},()=>{const l=new T.PointLight(0xffb878,0,15,1.7);G.scene.add(l);return l}),near=[]
  let clock=0;T_.extra=[]
  T_.update=(dt,cam,p,dark)=>{houseHour.value=24*(G.world?.clock??.665);sailing(G.t);wharves(G.world?.clock??.665,G.t);P.update(cam);lampGlow.value=.10+.9*dark;clock-=dt;if(clock<=0){clock=.25;near.length=0;for(const l of lamps){const d=(l.x-p.x)**2+(l.z-p.z)**2;if(d<1600)near.push([d/(l.p||7),l])}for(const l of T_.extra)near.push([((l.x-p.x)**2+(l.z-p.z)**2)/(l.p||7)*.5,l]);near.sort((a,b)=>a[0]-b[0])}
    pool.forEach((o,i)=>{const l=near[i]?.[1];if(!l){o.intensity=0;return}o.position.set(l.x,l.y+.1,l.z);o.color.set(l.c);const f=smooth(1-Math.sqrt((l.x-p.x)**2+(l.z-p.z)**2)/40);o.intensity=(l.p||7)*(.14+.86*dark)*f*(.92+.08*sin(G.t*11+i*7))});gfx.lights(pool)}
  T_.put=put;T_.made=made;return T_
}
const size_=heart,smooth=t=>{t=Math.max(0,Math.min(1,t*2.5));return t*t*(3-2*t)}
