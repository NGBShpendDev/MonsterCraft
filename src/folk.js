// Everyone who lives in the mire: stall keepers, buyers, strollers and the
// named characters who trade, teach and hand out hunts.
import {travellers} from './travellers.js'
import {createCrowd,LAST} from './crowd.js'
import {fit,model} from '../ape/scene.js'
import {villages,city} from './layout.js'
import {height} from './world.js'
import {hash,random} from './noise.js'
import {cloneClips} from './beasts.js'
const {sin,cos,atan2,hypot,PI,min,max,floor,round,abs}=Math
export const names='Odo Marrow Tilla Fenn Bram Wick Sorrel Juno Pell Hatch Ivo Reed Mabel Rook Quill Nettie Gus Lark Osric Bea Clem Dov Etta Finch Greta Hob Isla Jory Kit Lune Milo Nan Otis Posy Rafe Sable Toby Una Vern Wren Yara Zeb'.split(' ')
export const cast=[
  {id:'sage',model:'sage',h:2.0,name:'Sage Mother Ilun',role:'sage',town:'city',x:10.6,z:18.2,title:'Keeper of old ways'},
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
  const crowd=createCrowd(G.gfx)
  const {town}=G,people=[],named=[],strollers=[]
  const mk=(o,i)=>{const h={seed:hash(i,3,9),t:hash(i,1,1)*9,clip:'idle',rate:1,name:names[floor(hash(i,11,2)*names.length)],uid:i,...o};h.y??=height(h.x,h.z);h.home={x:h.x,z:h.z,yaw:h.yaw};h.pos=h;h.born=h.name;people.push(h);return h}
  let i=0;for(const s of town.spots)if(s.role!=='elder')mk({...s},i++)
  for(const s of travellers(town))mk(s,i++)
  // Small groups in the gaps between neighbouring stalls and at the docks.
  for(let k=0;k<16;k++){
    const a=k*PI/8
    for(const r of (k%2?[24,32.8,57.45]:[40.7])){
      if(k%2===0&&k===4)continue
      for(const side of [-1,1]){
        const t=a+side*.83/r
        mk({town:'city',role:'chat',x:r*cos(t),z:r*sin(t),yaw:atan2(side*sin(a),-side*cos(a))},i++)
      }
    }
  }
  for(let k=0;k<8;k++){
    const a=(k+.5)*PI/4
    for(const side of [-1,1]){
      const t=a+side*.012
      mk({town:'city',role:'chat',x:67*cos(t),z:67*sin(t),y:1.78,yaw:atan2(side*sin(a),-side*cos(a))},i++)
    }
  }
  // Strollers know the city as rings joined by eight spokes.
  const rings=[26.4,36,59,79.35,93.2]
  for(let k=0;k<240;k++){
    const r=k%5,off=(hash(k,4,4)-.5)*1.38,radius=rings[r]+off
    const a=(floor(k/5)+.26+hash(k,3,5)*.48)*PI*2/48
    strollers.push(mk({town:'city',role:'walk',r:radius,a,ring:r,off,x:cos(a)*radius,z:sin(a)*radius,yaw:0,pace:1.05+hash(k,5,5)*.4,route:[],wait:hash(k,6,5)*4},i++))
  }
  for(const v of villages)for(let k=0;k<12;k++){const a=k*PI/6+.4,r=17+k%2*11;strollers.push(mk({town:v.id,role:'walk',vx:v,x:v.x+cos(a)*r,z:v.z+sin(a)*r,a,r,yaw:0,pace:1.1,route:[],wait:.1+k*.39},i++))}
  function route(h){
    if(h.vx){const s=hash(h.uid,floor(h.t*7),1)<.5?1:-1,to=h.a+s*(.6+hash(h.uid,floor(h.t*9),2)*1.4);h.route=[];for(let q=1;q<=8;q++){const a=h.a+(to-h.a)*q/8;h.route.push([h.vx.x+cos(a)*h.r,h.vx.z+sin(a)*h.r])}h.a=to;return}
    const go=floor(Math.random()*5),a1=Math.random()*PI*2,w=[];const arc=(r,a,b)=>{let d=atan2(sin(b-a),cos(b-a));const n=max(1,round(abs(d)*r/4));for(let q=1;q<=n;q++)w.push([r,a+d*q/n])}
    if(go===h.ring)arc(h.r,h.a,a1);else{const sp=round(h.a/(PI/4))*PI/4+(h.off*.35)/max(20,h.r);arc(h.r,h.a,sp);const r1=rings[go]+h.off,n=round(abs(r1-h.r)/3);for(let q=1;q<=n;q++)w.push([h.r+(r1-h.r)*q/n,sp]);arc(r1,sp,a1);h.r=r1;h.ring=go}
    h.a=a1;h.route=w.map(([r,a])=>[cos(a)*r,sin(a)*r])}
  // Keep walkers in separate lanes and steer round stopped shoppers.
  const lanes=new Map()
  const cell=(x,z)=>floor(x/2)*2048+floor(z/2)
  function indexPeople(p){
    lanes.clear()
    for(const h of people){
      if(abs(h.x-p.x)>92||abs(h.z-p.z)>92)continue
      const key=cell(h.x,h.z)
      if(!lanes.has(key))lanes.set(key,[])
      lanes.get(key).push(h)
    }
  }
  function steer(h,dx,dz){
    const key=cell(h.x,h.z)
    let side=0
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=lanes.get(key+i*2048+j)
      if(!group)continue
      for(const other of group){
        if(other===h)continue
        const x=other.x-h.x,z=other.z-h.z,a=x*dx+z*dz,b=x*dz-z*dx
        if(a<=0||a>1.45||abs(b)>.81)continue
        side+=(b>.05?-1:1)*(1-abs(b)/.81)*(1.6-a)
      }
    }
    return max(-1.08,min(1.08,side))
  }
  function stroll(h,dt,p){
    if(h.wait>0){h.wait-=dt;if(h.wait<=0)route(h);crowd.play(h,h.idle||'look');return}
    const w=h.route[0];if(!w){h.wait=2+Math.random()*6;h.idle=['look','arms','idle2','talk','idle3'][floor(Math.random()*5)];return}
    const dx=w[0]-h.x,dz=w[1]-h.z,d=hypot(dx,dz);if(d<.5){h.route.shift();return}
    const pd=hypot(p.x-h.x,p.z-h.z);if(pd<1.1){crowd.play(h,'idle');face(h,p,dt);return}
    const bend=h.d<88?steer(h,dx/d,dz/d):0
    turn(h,atan2(dx,dz)+bend,dt*7);const v=h.pace*dt*(1-.34*abs(bend));h.x+=sin(h.yaw)*v;h.z+=cos(h.yaw)*v;const r=hypot(h.x,h.z);h.y=h.town==='city'?town.deck(r):height(h.x,h.z);crowd.play(h,h.uid%3?h.uid%3===1?'walk':'walk2':'stroll',h.pace/(h.uid%3?.66:.57))}
  const turn=(h,y,k)=>{h.yaw+=atan2(sin(y-h.yaw),cos(y-h.yaw))*min(1,k)},face=(h,p,dt)=>turn(h,atan2(p.x-h.x,p.z-h.z),dt*5)
  const loops={vendor:['sell','sell2','idle','arms','look'],buyer:['listen','talk','look','point','idle2'],chat:['talk','listen','laugh','argue'],guard:['arms','look','idle'],sit:['bench']}
  // ---- named characters use full rigs
  // Fetch rigs in parallel, keeping scene and interaction order stable.
  const rigs=await Promise.all(cast.map(async c=>{
    const raw=await model(c.model)
    if(!raw.animations.some(a=>a.name==='idle'))raw.animations=await cloneClips(c.model==='koda'?'razz':'cultist',raw)
    return raw
  }))
  for(const [index,c] of cast.entries()){
    const v=villages.find(v=>v.id===c.town),s=v&&town.spots.find(s=>s.town===c.town&&s.role==='elder');const x=c.x??s.x,z=c.z??s.z
    const body=fit(rigs[index],c.h),y=height(x,z);body.position.set(x,y,z);const yaw=c.town==='city'?(c.id==='warden'?0:atan2(x,z)):atan2(v.x-x,v.z-z);body.rotation.y=yaw;G.scene.add(body);body.animate?.('idle',.01)
    named.push({...c,body,x,y,z,yaw,home:yaw,pos:body.position,named:true,t:0})}
  // ---- who wears which face. Every player in a world gets the same answer.
  const by={stall:people.filter(h=>h.role==='vendor'&&h.town==='city'),guard:people.filter(h=>h.role==='guard'),walk:people.filter(h=>h.role==='walk'&&h.town==='city')}
  const first=(l,x,z)=>l.sort((a,b)=>hypot(a.home.x-x,a.home.z-z)-hypot(b.home.x-x,b.home.z-z));first(by.stall,0,24);first(by.guard,0,110);first(by.walk,0,30)
  function recast(){const w=G.world||{},guests=w.folk||[],only=w.folkOnly&&guests.length,faces=[...crowd.home]
    const rng=random(w.faces||173)
    for(let i=faces.length-1;i>0;i--){
      const j=floor(rng()*(i+1))
      ;[faces[i],faces[j]]=[faces[j],faces[i]]
    }
    // Every client uses the same pool for a given world, even at low quality.
    const target=64
    if(w.faces&&!only)while(faces.length<target){
      const id=1+floor(rng()*LAST)
      if(!faces.includes(id))faces.push(id)
    }
    const all=only?guests.map(g=>g.id):faces,free={stall:[...by.stall],guard:[...by.guard],walk:[...by.walk]};for(const h of people){h.mb=all[h.uid%all.length];h.guest=null;h.name=h.born}
    for(const g of guests){const h=free[g.job]?.shift()||free.walk.shift();if(!h)continue;h.mb=g.id;h.guest=g;h.name=g.name||h.born}
    crowd.want([...guests.map(g=>g.id),...all])
  }
  recast()
  const F={people,named,crowd,recast,talking:null,find:id=>people.find(h=>h.guest?.id===id)||people.find(h=>h.town==='city'&&h.wear?.id===id)||people.find(h=>h.wear?.id===id),
    update(dt,cam){const p=G.p;indexPeople(p)
      for(const h of people){const d=hypot(h.x-p.x,h.z-p.z);h.d=d;if(d>190)continue
        if(F.talking===h){face(h,p,dt);crowd.play(h,'talk')}
        else if(h.role==='walk')stroll(h,dt,p)
        else{h.next=(h.next??h.seed*5)-dt;const l=loops[h.role]||loops.chat;if(h.role==='vendor'&&d<5.5&&!h.met){h.met=1;crowd.play(h,'wave');h.next=3}else if(d>14)h.met=0;if(h.next<=0){const c=l[floor(Math.random()*l.length)];crowd.play(h,c);h.next=crowd.length(h)*(c==='bench'?4:1)*(.9+Math.random()*.4)}
          if(h.role==='vendor'&&d<4.5)turn(h,atan2(p.x-h.x,p.z-h.z),dt*3);else turn(h,h.home.yaw,dt*2)}}
      crowd.draw(people,cam,dt)
      for(const n of named){const d=hypot(n.x-p.x,n.z-p.z);n.body.visible=d<150;if(!n.body.visible)continue;const near=d<4.5||F.talking===n,y=near?atan2(p.x-n.x,p.z-n.z):n.home;n.yaw+=atan2(sin(y-n.yaw),cos(y-n.yaw))*min(1,dt*4);n.body.rotation.y=n.yaw;const has=x=>n.body.clips?.includes(x);n.body.animate?.(F.talking===n&&has('greet')?'greet':F.talking===n&&has('taunt')?'taunt':'idle',d<60?dt:0)}},
    nearest(p,r=2.6){let b=null,q=r;for(const n of named){const d=hypot(n.x-p.x,n.z-p.z)-.5;if(d<q){q=d;b=n}}for(const h of people){const d=hypot(h.x-p.x,h.z-p.z)-(h.role==='vendor'?.9:0);if(d<q){q=d;b=h}}return b}}
  return F
}
