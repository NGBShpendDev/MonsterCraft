// Everyone who lives in the mire: stall keepers, buyers, strollers and the
// named characters who trade, teach and hand out hunts.
import * as T from 'three'
import {createCrowd,LAST} from './crowd.js'
import {fit,model} from '../ape/scene.js'
import {villages,city} from './layout.js'
import {height} from './world.js'
import {hash} from './noise.js'
import {cloneClips} from './beasts.js'
const {sin,cos,atan2,hypot,PI,min,max,floor,round,abs}=Math
export const names='Odo Marrow Tilla Fenn Bram Wick Sorrel Juno Pell Hatch Ivo Reed Mabel Rook Quill Nettie Gus Lark Osric Bea Clem Dov Etta Finch Greta Hob Isla Jory Kit Lune Milo Nan Otis Posy Rafe Sable Toby Una Vern Wren Yara Zeb'.split(' ')
export const cast=[
  {id:'sage',model:'sage',h:2.0,name:'Sage Mother Ilun',role:'sage',town:'city',x:10.6,z:18.2,title:'Keeper of the five schools'},
  {id:'razz',model:'razz',h:1.95,name:'Razz',role:'hunts',town:'city',x:6.4,z:35.0,title:'Hunt broker'},
  {id:'koda',model:'koda',h:1.9,name:'Koda',role:'smith',town:'city',x:-9.5,z:19.0,title:'Armourer'},
  {id:'dabney',model:'dabney',h:1.8,name:'Captain Dabney',role:'ferry',town:'city',x:-5.0,z:59.8,title:'Ferry captain'},
  {id:'duke',model:'duke',h:1.95,name:'Duke Barrowby',role:'trade',town:'city',x:4.6,z:18.8,title:'Market master'},
  {id:'warden',model:'warden',h:2.05,name:'Warden Holt',role:'arena',town:'city',x:4.6,z:109,title:'Captain of the gate'},
  {id:'pip',model:'pip',h:1.35,name:'Pip',role:'talk',town:'city',x:-3.4,z:36.4,title:'Knows every rooftop'},
  {id:'granny',model:'granny',h:1.6,name:'Granny Moss',role:'elder',town:'mossmere',title:'Herb mother'},
  {id:'elder-reed',model:'dabney',h:1.8,name:'Old Tam',role:'elder',town:'reedhollow',title:'Net master'},
  {id:'elder-canopy',model:'warden',h:2,name:'Brenna Oak',role:'elder',town:'canopy',title:'Head woodcutter'},
  {id:'elder-salt',model:'duke',h:1.9,name:'Salt Marlow',role:'elder',town:'saltroot',title:'Harbour master'},
  {id:'elder-high',model:'koda',h:1.9,name:'Garrick Flint',role:'elder',town:'highstone',title:'Mine boss'}]
export async function createFolk(G){
  const {town}=G,crowd=await createCrowd(G.gfx),quiet=new URLSearchParams(location.search).has('clean'),people=[],named=[],strollers=[]
  const mk=(o,i)=>{const h={seed:hash(i,3,9),t:hash(i,1,1)*9,clip:'idle',rate:1,name:names[floor(hash(i,11,2)*names.length)],uid:i,...o};h.y??=height(h.x,h.z);h.home={x:h.x,z:h.z,yaw:h.yaw};h.pos=h;h.born=h.name;people.push(h);return h}
  let i=0;for(const s of town.spots)if(s.role!=='elder')mk({...s},i++)
  // Strollers know the city as rings joined by eight spokes.
  const rings=[26.4,37.5,59.6,78.2,92.6]
  for(let k=0;k<84;k++){const r=floor(hash(k,2,5)*5),a=hash(k,3,5)*PI*2;strollers.push(mk({town:'city',role:'walk',r:rings[r]+(hash(k,4,4)-.5)*2.4,a,ring:r,off:(hash(k,4,4)-.5)*2.4,x:cos(a)*rings[r],z:sin(a)*rings[r],yaw:0,pace:1.05+hash(k,5,5)*.4,route:[],wait:hash(k,6,5)*4},i++))}
  for(const v of villages)for(let k=0;k<4;k++){const a=k*1.6+.4,r=17+k%2*11;strollers.push(mk({town:v.id,role:'walk',vx:v,x:v.x+cos(a)*r,z:v.z+sin(a)*r,a,r,yaw:0,pace:1.1,route:[],wait:.1+k*2},i++))}
  function route(h){
    if(h.vx){const s=hash(h.uid,floor(h.t*7),1)<.5?1:-1,to=h.a+s*(.6+hash(h.uid,floor(h.t*9),2)*1.4);h.route=[];for(let q=1;q<=8;q++){const a=h.a+(to-h.a)*q/8;h.route.push([h.vx.x+cos(a)*h.r,h.vx.z+sin(a)*h.r])}h.a=to;return}
    const go=floor(Math.random()*5),a1=Math.random()*PI*2,w=[];const arc=(r,a,b)=>{let d=atan2(sin(b-a),cos(b-a));const n=max(1,round(abs(d)*r/4));for(let q=1;q<=n;q++)w.push([r,a+d*q/n])}
    if(go===h.ring)arc(h.r,h.a,a1);else{const sp=round(h.a/(PI/4))*PI/4+(h.off*.35)/max(20,h.r);arc(h.r,h.a,sp);const r1=rings[go]+h.off,n=round(abs(r1-h.r)/3);for(let q=1;q<=n;q++)w.push([h.r+(r1-h.r)*q/n,sp]);arc(r1,sp,a1);h.r=r1;h.ring=go}
    h.a=a1;h.route=w.map(([r,a])=>[cos(a)*r,sin(a)*r])}
  function stroll(h,dt,p){
    if(h.wait>0){h.wait-=dt;if(h.wait<=0)route(h);crowd.play(h,h.idle||'look');return}
    const w=h.route[0];if(!w){h.wait=2+Math.random()*6;h.idle=['look','arms','idle2','talk','idle3'][floor(Math.random()*5)];return}
    const dx=w[0]-h.x,dz=w[1]-h.z,d=hypot(dx,dz);if(d<.5){h.route.shift();return}
    const pd=hypot(p.x-h.x,p.z-h.z);if(pd<1.1){crowd.play(h,'idle');face(h,p,dt);return}
    turn(h,atan2(dx,dz),dt*5);const v=h.pace*dt;h.x+=sin(h.yaw)*v;h.z+=cos(h.yaw)*v;const r=hypot(h.x,h.z);h.y=h.town==='city'?town.deck(r):height(h.x,h.z);crowd.play(h,h.uid%3?h.uid%3===1?'walk':'walk2':'stroll',h.pace/(h.uid%3?.66:.57))}
  const turn=(h,y,k)=>{h.yaw+=atan2(sin(y-h.yaw),cos(y-h.yaw))*min(1,k)},face=(h,p,dt)=>turn(h,atan2(p.x-h.x,p.z-h.z),dt*5)
  const loops={vendor:['sell','sell2','idle','arms','look'],buyer:['listen','talk','look','point','idle2'],chat:['talk','listen','laugh','argue'],guard:['arms','look','idle'],sit:['bench']}
  // ---- named characters use full rigs
  for(const c of cast){
    const v=villages.find(v=>v.id===c.town),s=v&&town.spots.find(s=>s.town===c.town&&s.role==='elder');const x=c.x??s.x,z=c.z??s.z
    const raw=await model(c.model);if(!raw.animations.some(a=>a.name==='idle'))raw.animations=c.model==='koda'?await cloneClips('razz',raw):await cloneClips('cultist',raw)
    const body=fit(raw,c.h),y=height(x,z);body.position.set(x,y,z);const yaw=c.town==='city'?(c.id==='warden'?0:atan2(x,z)):atan2(v.x-x,v.z-z);body.rotation.y=yaw;G.scene.add(body);body.animate?.('idle',.01)
    named.push({...c,body,x,y,z,yaw,home:yaw,pos:body.position,named:true,t:0})}
  // ---- who wears which face. Every player in a world gets the same answer.
  const by={stall:people.filter(h=>h.role==='vendor'&&h.town==='city'),guard:people.filter(h=>h.role==='guard'),walk:people.filter(h=>h.role==='walk'&&h.town==='city')}
  const first=(l,x,z)=>l.sort((a,b)=>hypot(a.home.x-x,a.home.z-z)-hypot(b.home.x-x,b.home.z-z));first(by.stall,0,24);first(by.guard,0,110);first(by.walk,0,30)
  function recast(){const w=G.world||{},guests=w.folk||[],only=w.folkOnly&&guests.length,faces=[...crowd.home]
    if(!quiet&&w.faces)for(let i=0;faces.length<64&&i<200;i++){const id=1+floor(hash(i,w.faces%9973,w.faces%7919)*LAST);if(!faces.includes(id))faces.push(id)}
    const all=only?guests.map(g=>g.id):faces,free={stall:[...by.stall],guard:[...by.guard],walk:[...by.walk]};for(const h of people){h.was=h.mb;h.mb=all[h.uid%all.length];h.guest=null;h.name=h.born}
    for(const g of guests){const h=free[g.job]?.shift()||free.walk.shift();if(!h)continue;h.mb=g.id;h.guest=g;h.name=g.name||h.born}
    for(const h of people)if(h.was!==h.mb&&(h.guest||only))h.snap=true
    // On Low, strangers share the faces that ship with the game.
    return crowd.want([...guests.map(g=>g.id),...(only?[]:G.save.settings.quality===0?crowd.home:faces)])}
  await Promise.race([recast(),new Promise(r=>setTimeout(r,25000))]);crowd.gap=220
  const F={people,named,crowd,recast,talking:null,find:id=>people.find(h=>h.guest?.id===id)||people.find(h=>h.town==='city'&&h.wear?.id===id)||people.find(h=>h.wear?.id===id),
    update(dt,cam){const p=G.p
      for(const h of people){const d=hypot(h.x-p.x,h.z-p.z);if(d>190){h.d=1e9;continue}
        if(F.talking===h){face(h,p,dt);crowd.play(h,'talk')}
        else if(h.role==='walk')stroll(h,dt,p)
        else{h.next=(h.next??h.seed*5)-dt;const l=loops[h.role]||loops.chat;if(h.role==='vendor'&&d<5.5&&!h.met){h.met=1;crowd.play(h,'wave');h.next=3}else if(d>14)h.met=0;if(h.next<=0){const c=l[floor(Math.random()*l.length)];crowd.play(h,c);h.next=crowd.length(h)*(c==='bench'?4:1)*(.9+Math.random()*.4)}
          if(h.role==='vendor'&&d<4.5)turn(h,atan2(p.x-h.x,p.z-h.z),dt*3);else turn(h,h.home.yaw,dt*2)}}
      crowd.draw(people,cam,dt)
      for(const n of named){const d=hypot(n.x-p.x,n.z-p.z);n.body.visible=d<150;if(!n.body.visible)continue;const near=d<4.5||F.talking===n,y=near?atan2(p.x-n.x,p.z-n.z):n.home;n.yaw+=atan2(sin(y-n.yaw),cos(y-n.yaw))*min(1,dt*4);n.body.rotation.y=n.yaw;const has=x=>n.body.clips?.includes(x);n.body.animate?.(F.talking===n&&has('greet')?'greet':F.talking===n&&has('taunt')?'taunt':'idle',d<60?dt:0)}},
    nearest(p,r=2.6){let b=null,q=r;for(const n of named){const d=hypot(n.x-p.x,n.z-p.z)-.5;if(d<q){q=d;b=n}}for(const h of people){const d=hypot(h.x-p.x,h.z-p.z)-(h.role==='vendor'?.9:0);if(d<q){q=d;b=h}}return b}}
  return F
}
