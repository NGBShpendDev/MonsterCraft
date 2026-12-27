// Everyone who lives in the mire: stall keepers, buyers, strollers and the
// named characters who trade, teach and hand out hunts.
import {interiors} from './interiors.js'
import {shopHours} from './market-life.js'
import {dispatches} from './dispatch.js'
import {cityLife} from './routines.js'
import {travellers,wayfinders} from './travellers.js'
import {createCrowd,LAST} from './crowd.js'
import {fit,model} from '../ape/scene.js'
import {villages} from './layout.js'
import {height} from './world.js'
import {hash,random} from './noise.js'
import {cloneClips} from './beasts.js'
const {sin,cos,atan2,hypot,PI,min,max,floor}=Math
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
  const {town}=G,people=[],named=[]
  const mk=(o,i)=>{const h={seed:hash(i,3,9),t:hash(i,1,1)*9,clip:'idle',rate:1,name:names[floor(hash(i,11,2)*names.length)],uid:i,...o};h.y??=height(h.x,h.z);h.home={x:h.x,z:h.z,yaw:h.yaw};h.pos=h;h.born=h.name;people.push(h);return h}
  let i=0;for(const s of town.spots)if(s.role!=='elder')mk({...s},i++)
  for(const s of travellers(town))mk(s,i++)
  // Small groups in the gaps between neighbouring stalls and at the docks.
  for(let k=0;k<16;k++){
    const a=k*PI/8
    for(const r of (k%2?[24,32.8,57.45]:[40.7])){
      if(k===4)continue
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
  for(let k=0;k<312;k++){
    const r=k%5,off=(hash(k,4,4)-.5)*1.38,radius=rings[r]+off
    const a=(floor(k/5)+.26+hash(k,3,5)*.48)*PI*2/(r<2?63:62)
    mk({town:'city',role:'walk',x:cos(a)*radius,z:sin(a)*radius,yaw:0},i++)
  }
  for(const v of villages)for(let k=0;k<12;k++){const a=k*PI/6+.4,r=17+k%2*11;mk({town:v.id,role:'walk',vx:v,x:v.x+cos(a)*r,z:v.z+sin(a)*r,a,yaw:0},i++)}
  for(const s of wayfinders())mk(s,i++)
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
  const rooms=G.rooms=interiors(G,people,names)
  function recast(){const w=G.world||{},onDuty=new Set([...(w.garrison?.crew.map(h=>h.mb)||[]),...(G.party?.active||[]),...(G.helpers?.list.filter(h=>h.job!=='idle').map(h=>h.id)||[])]),guests=(w.folk||[]).filter(f=>!onDuty.has(f.id)),only=w.folkOnly&&guests.length,faces=[...crowd.home]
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
    const all=only?guests.map(g=>g.id):faces.filter(id=>!onDuty.has(id)),free={stall:[...by.stall],guard:[...by.guard],walk:[...by.walk]};for(const h of people){h.mb=all[h.uid%all.length];h.guest=null;h.name=h.born}
    for(const g of guests){const h=free[g.job]?.shift()||free.walk.shift();if(!h)continue;h.mb=g.id;h.guest=g;h.name=g.name||h.born}
    rooms.cast(all)
    crowd.want([...(G.helpers?.list.map(h=>h.id)||[]),...guests.map(g=>g.id),...all])
  }
  G.dispatch=dispatches(G,people)
  const schedules=cityLife(town,people)
  const shutters=shopHours(G,people)
  rooms.settle()
  recast()
  let syncClock=-1,extra=0
  const F={people,named,crowd,recast,talking:null,find:id=>people.find(h=>h.guest?.id===id)||people.find(h=>h.town==='city'&&h.wear?.id===id)||people.find(h=>h.wear?.id===id),
    update(dt,cam){const p=G.p,clock=G.world?.clock??.4
      if(clock!==syncClock||G.net.auth){syncClock=clock;extra=0}
      else if(G.playing&&G.net.online)extra=min(.004,extra+dt/(G.night>.6?780:1260))
      schedules((clock+extra)%1,F.talking)
      rooms.clock=(clock+extra)%1
      if(rooms.active)return
      shutters((clock+extra)%1)
      G.dispatch.tick()
      for(const h of people){const d=hypot(h.x-p.x,h.z-p.z);h.d=d;if(h.asleep||d>190)continue
        if(F.talking===h){face(h,p,dt);crowd.play(h,'talk')}
        else if(h.motion){
          turn(h,h.aim,min(1,dt*9));crowd.play(h,h.motion,h.motion==='walk'||h.motion==='walk2'||h.motion==='stroll'?h.life.speed/1.08:1)
        }else{h.next=(h.next??h.seed*5)-dt;const l=loops[h.role]||loops.chat;if(h.role==='vendor'&&d<5.5&&!h.met){h.met=1;crowd.play(h,'wave');h.next=3}else if(d>14)h.met=0;if(h.next<=0){const c=l[floor(Math.random()*l.length)];crowd.play(h,c);h.next=crowd.length(h)*(c==='bench'?4:1)*(.9+Math.random()*.4)}
          if(h.role==='vendor'&&d<4.5)turn(h,atan2(p.x-h.x,p.z-h.z),dt*3);else turn(h,h.home.yaw,dt*2)}}
      const crew=G.helpers?.live
      crowd.draw(crew?.length?people.concat(crew):people,cam,dt)
      for(const n of named){const d=hypot(n.x-p.x,n.z-p.z);n.body.visible=d<150;if(!n.body.visible)continue;const near=d<4.5||F.talking===n,y=near?atan2(p.x-n.x,p.z-n.z):n.home;n.yaw+=atan2(sin(y-n.yaw),cos(y-n.yaw))*min(1,dt*4);n.body.rotation.y=n.yaw;const has=x=>n.body.clips?.includes(x);n.body.animate?.(F.talking===n&&has('greet')?'greet':F.talking===n&&has('taunt')?'taunt':'idle',d<60?dt:0)}},
    nearest(p,r=2.6){let b=null,q=r;for(const n of named){const d=hypot(n.x-p.x,n.z-p.z)-.5;if(d<q){q=d;b=n}}for(const h of people){if(h.asleep)continue;const d=hypot(h.x-p.x,h.z-p.z)-(h.role==='vendor'&&h.onDuty!==false?.9:0)-(h.contract!=null&&h.onDuty?.24:0);if(d<q){q=d;b=h}}return b}}
  return F
}
