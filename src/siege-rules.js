// A ten-Hz battle on a 1.5 m grid. The room and offline drills share all rules.
// Never keep references to persistent pieces or take costs from a character.
import {plans} from './blueprints.js'
export const X=8,Z=6,ready=140,limit=1500,hold=60
export const roles=['Raiders','Wardens']
export const pieces={
  captain:{name:'Captain',hp:150,speed:2.5,hit:19,range:1.25,delay:8},
  ram:{name:'Iron ram',cost:30,hp:230,speed:1.03,hit:50,range:1.1,delay:14},
  sling:{name:'Trebuchet',cost:42,hp:94,hit:55,range:12,delay:43},
  sapper:{name:'Sapper',cost:19,hp:60,speed:2.1,range:1.1},
  tower:{name:'Bolt tower',cost:32,hp:110,hit:14,range:5.4,delay:13},
  spikes:{name:'Briar trap',cost:11,hp:22},
  wall:{name:'Palisade',cost:15,hp:95},
  fix:{name:'Rebuild',cost:14},
  oil:{name:'Hot pitch',cost:22},
  flare:{name:'Firepot',cost:20},
  gate:{name:'Gate',hp:140}, stone:{name:'Curtain wall',hp:180},bastion:{name:'Bastion',hp:220}
}
export const tools=[['captain','ram','sling','sapper','flare'],['captain','wall','tower','spikes','fix','oil']]
const {abs,round,min,max,hypot}=Math
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const inBounds=({x,z})=>Number.isInteger(x)&&Number.isInteger(z)&&abs(x)<=X&&abs(z)<=Z
const border=({x,z})=>abs(x)>=7||abs(z)>=5
const inside=({x,z})=>abs(x)<=5&&abs(z)<=4
const key=p=>p.x+17*p.z
const origin={x:0,z:0}
const solid=u=>u.hp&&!pieces[u.k].speed&&u.k!=='spikes'
const barrier=u=>['wall','gate','stone','bastion'].includes(u.k)
const fortTypes=new Map(Object.entries({gate:'gate',stonewall:'stone',bastion:'bastion',wall:'wall',window:'wall',door:'gate',fence:'wall',half:'wall',spikes:'spikes',ballista:'tower',leaded:'wall'}))
const marsh=plans.find(p=>p.id==='court').tiles

export function layout(builds=[],id){
  const flag=id&&builds.find(p=>p.id===id&&(p.k==='standard'||p.k==='nightfire'))
  const out=[],used=new Set([0])
  for(const p of flag?builds:marsh){
    const k=fortTypes.get(p.k)
    if(!k||abs(p.y-(flag?.y??0))>(k==='tower'?4:1.5))continue
    const cell={k,x:round((p.x-(flag?.x||0))/1.5),z:round((p.z-(flag?.z||0))/1.5),r:p.r%4}
    if(!inside(cell)||used.has(key(cell)))continue
    if(out.length>=40||k==='tower'&&out.filter(a=>a.k===k).length>=3)continue
    used.add(key(cell));out.push(cell)
  }
  return {custom:!!flag,tiles:out}
}

function add(s,k,team,p,extra){
  const a={id:++s.last,k,team,x:p.x,z:p.z,r:p.r||0,hp:pieces[k].hp,cd:0,...extra}
  s.units.push(a)
  return a
}
function event(s,type,p,q=p,n=0){
  s.events.push({type,t:s.t,x:p.x,z:p.z,tx:q.x,tz:q.z,n,id:++s.last})
}
export function table(builds,id){
  const {custom,tiles}=layout(builds,id)
  const s={custom,phase:'lobby',t:0,last:0,roster:[],units:[],stock:[105,83],capture:0,
    fires:[],shots:[],events:[],score:[0,0],breaches:0}
  for(const a of tiles)add(s,a.k,1,a,{original:true})
  return s
}
const teamOf=(s,team)=>s.roster.filter(p=>p.team===team)
export function seat(s,pid,name,team){
  if(s.phase!=='lobby'||(team!==0&&team!==1))return 'Choose a side before battle.'
  const old=s.roster.find(p=>p.pid===pid)
  if(old?.team===team)return
  if(teamOf(s,team).length>=2)return 'That side is full.'
  if(old)old.team=team
  else s.roster.push({pid,name,team})
}
function finish(s,winner,reason){
  s.phase='over';s.winner=winner;s.reason=reason
}
export function leave(s,pid){
  const p=s.roster.find(a=>a.pid===pid)
  if(!p)return
  s.roster=s.roster.filter(a=>a!==p)
  s.units=s.units.filter(a=>a.pid!==pid)
  if(['ready','fight'].includes(s.phase)&&!teamOf(s,p.team).length)finish(s,1-p.team,'Opponent withdrew')
}
function spawn(s,p){
  const i=teamOf(s,p.team).indexOf(p)
  const home=p.team?{x:0,z:-i}:{x:i?-2:0,z:Z}
  const q=add(s,'captain',p.team,home,{pid:p.pid,shield:18})
  if(!p.team)q.goal=origin
  return q
}
export function start(s,pid){
  if(s.phase!=='lobby'||s.roster[0]?.pid!==pid)return 'The first commander starts the round.'
  if(!teamOf(s,0).length||!teamOf(s,1).length)return 'Both sides need a commander.'
  for(const p of s.roster)spawn(s,p)
  s.phase='ready'
}
function closest(list,pos,filter,r=Infinity){
  let found
  for(const v of list)if(filter(v)){
    const d=gap(v,pos)
    if(d<=r){found=v;r=d}
  }
  return found
}
function repairable(s,p){
  return closest(s.units,p,u=>u.team&&u.k!=='captain'&&u.k!=='spikes'&&u.hp<pieces[u.k].hp&&(u.hp||u.original),.6)
}
export function invalid(s,team,k,p){
  if(!inBounds(p)||!tools[team]?.includes(k))return 'Choose a marked tile.'
  if(k==='captain')return
  if(k==='fix'){
    const target=repairable(s,p)
    if(!target)return 'Choose damaged masonry, a tower or a ruin.'
    if(!target.hp&&s.units.some(u=>u.hp&&gap(p,u)<.8))return 'Clear the breach first.'
    return
  }
  if(k==='oil'||k==='flare'){
    if(s.phase!=='fight')return 'Wait for the assault.'
    if(k==='oil'&&gap(p,origin)>5.8)return 'Pitch must land near the keep.'
    return
  }
  if(team?!inside(p)||gap(p,origin)<1.5:!border(p))return team?'Build inside the ward, clear of the flag.':'Deploy on the outer rows.'
  if(s.units.some(u=>(u.hp||u.original)&&gap(p,u)<.8))return 'Tile occupied.'
  if(s.units.filter(u=>u.hp&&u.k===k).length>=({tower:4,sling:3,ram:4,sapper:5,spikes:8,wall:18}[k]||40))return 'At the field limit for this design.'
}
function fire(s,p,team,k){
  s.fires.push({x:p.x,z:p.z,team,until:s.t+(k==='oil'?39:25),r:k==='oil'?1.85:1.5})
  event(s,k,p)
}
export function order(s,pid,{k,x,z}){
  const a=s.roster.find(p=>p.pid===pid),p={x,z}
  if(!a||!['ready','fight'].includes(s.phase))return 'Join the next round.'
  const team=a.team,why=invalid(s,team,k,p)
  if(why)return why
  const cost=pieces[k].cost||0
  if(cost>s.stock[team])return 'Waiting for supplies.'
  if(k==='captain'){
    const q=s.units.find(u=>u.pid===pid)
    if(!q?.hp)return 'Your captain is regrouping.'
    const target=closest(s.units,p,u=>u.hp&&u.team!==team,.86)
    q.goal=p;q.focus=target?.id;q.step=null
    for(const u of s.units)if(u.team===team&&u.k!=='captain'){
      u.focus=target?.id
      if(!team&&pieces[u.k].speed)u.goal=target&&solid(target)?p:origin
    }
    return
  }
  if(k==='oil'||k==='flare'){
    if(a.volley>s.t)return 'Fire is cooling down.'
    a.volley=s.t+110;fire(s,p,team,k)
  }else if(k==='fix'){
    const v=repairable(s,p)
    v.hp=min(pieces[v.k].hp,v.hp+70)
    event(s,'fix',v)
  }else{
    const facing=abs(z)>=abs(x)?(z<0?2:0):(x<0?3:1)
    add(s,k,team,p,{r:facing,goal:team?undefined:origin})
    event(s,'build',p)
  }
  s.stock[team]-=cost
}

// Adjacent three-metre wall segments meet halfway between their anchors.
// Destroying one creates a real route through the gap.
function walls(s){
  const m=new Map()
  for(const u of s.units)if(solid(u))m.set(key(u),u)
  for(const u of s.units)if(u.hp&&barrier(u)){
    for(const step of [1,17]){
      const v=m.get(key(u)+step*2)
      if(v&&barrier(v)&&gap(u,v)===2&&!m.has(key(u)+step))m.set(key(u)+step,u)
    }
  }
  return m
}
// Search through walkable ground first, treating an enemy wall as a costly
// path. A ram prefers gates. The next occupied tile triggers a strike.
function path(q,goal,map){
  const from={x:round(q.x),z:round(q.z)},end=key({x:round(goal.x),z:round(goal.z)})
  const open=[{...from,d:0}],seen=new Map([[key(from),0]])
  while(open.length){
    let i=0
    for(let j=1;j<open.length;j++)if(open[j].d<open[i].d)i=j
    const [p]=open.splice(i,1)
    if(key(p)===end)return p.first
    for(const [x,z] of [[p.x,p.z-1],[p.x-1,p.z],[p.x+1,p.z],[p.x,p.z+1]]){
      const n={x,z}
      if(!inBounds(n))continue
      const tile=key(n),b=map.get(tile)
      if(b&&b.team===q.team&&b.k!=='gate')continue
      n.d=p.d+1+(b&&b.team!==q.team?(b.k==='gate'?2:6):0)
      if(seen.has(tile)&&seen.get(tile)<=n.d)continue
      seen.set(tile,n.d);n.first=p.first||{x,z,block:b?.team!==q.team?b:null};open.push(n)
    }
  }
}
function hit(s,u,n,team){
  if(!u?.hp||u.shield>0||u.team===team)return
  u.hp=max(0,u.hp-n)
  event(s,'hit',u,u,n)
  if(!u.hp){
    event(s,'break',u)
    if(u.k==='captain'){u.revive=s.t+85;s.score[team]++}
    if(barrier(u))s.breaches++
  }
}
function blast(s,p,team,n,r){
  event(s,'blast',p)
  for(const u of s.units)if(gap(u,p)<=r)hit(s,u,n,team)
}
function shoot(s,q,target){
  const a=pieces[q.k]
  q.cd=a.delay
  if(q.k==='sapper'){
    q.hp=0;blast(s,q,0,85,1.65)
  }else if(q.k==='tower'||q.k==='sling'){
    const time=q.k==='tower'?4:12
    s.shots.push({kind:q.k,x:q.x,z:q.z,tx:target.x,tz:target.z,id:target.id,at:s.t+time,time})
    event(s,'shoot',q,target)
  }else{
    hit(s,target,a.hit*(q.k==='ram'&&target.k==='gate'?2:1),q.team)
    event(s,'swing',q,target)
  }
}
function act(s,q,map){
  const a=pieces[q.k]
  if(q.shield>0)q.shield--
  if(q.cd>0)q.cd--
  if(!a.range)return
  const focus=s.units.find(u=>u.id===q.focus&&u.hp&&u.team!==q.team)
  if(!a.speed){
    if(q.cd)return
    const can=u=>u.hp&&q.team!==u.team&&gap(q,u)<=a.range&&(q.k==='tower'||gap(q,u)>=2.5)
    const target=focus&&can(focus)?focus:closest(s.units,q,u=>can(u)&&u.k!=='spikes')
    if(target)shoot(s,q,target)
    return
  }
  const soldier=q.k==='captain'
  const goal=(soldier||focus&&solid(focus))&&focus||q.goal||origin
  if(!soldier&&q.goal!==origin&&!focus)q.goal=origin
  const enemy=soldier&&closest(s.units,q,u=>u.hp&&u.team!==q.team&&u.k!=='spikes'&&!barrier(u),a.range)
  if(enemy&&(!focus||!solid(focus))){if(!q.cd)shoot(s,q,enemy);return}
  if(gap(q,goal)<.07){
    if(!soldier){
      const target=closest(s.units,q,u=>u.hp&&u.team&&solid(u))
      if(target)q.focus=target.id
    }
    return
  }
  // Hold a waypoint until reaching its centre, avoiding diagonal corner cuts.
  if(!q.step||gap(q,q.step)<.01||map.get(key(q.step))?.team!==undefined){
    const n=path(q,goal,map)
    if(n?.block){
      if(!q.cd)shoot(s,q,n.block)
      return
    }
    q.step=n&&{x:n.x,z:n.z}
  }
  const to=q.step||goal,d=gap(q,to)
  if(!q.step&&d>.74)return
  const speed=a.speed*(q.slow>s.t?.38:1)
  if(d>0){
    const f=min(1,speed/10/d)
    q.x=+(q.x+(to.x-q.x)*f).toFixed(3);q.z=+(q.z+(to.z-q.z)*f).toFixed(3)
  }
}
export function step(s){
  if(!['ready','fight'].includes(s.phase))return
  s.t++
  s.events=s.events.filter(e=>s.t-e.t<=9)
  if(s.t<ready)return
  s.phase='fight'
  if(s.t%10===0)for(const team of [0,1])s.stock[team]=min(155,s.stock[team]+(team?2:3))
  for(const p of s.shots)if(p.at<=s.t){
    if(p.kind==='sling')blast(s,{x:p.tx,z:p.tz},0,pieces.sling.hit,1.65)
    else hit(s,s.units.find(u=>u.id===p.id),pieces.tower.hit,1)
  }
  s.shots=s.shots.filter(p=>p.at>s.t)
  s.fires=s.fires.filter(p=>p.until>s.t)
  for(const p of s.fires)for(const u of s.units)if(u.hp&&u.team!==p.team&&gap(u,p)<p.r){
    u.slow=s.t+6
    if(s.t%5===0)hit(s,u,solid(u)?5:10,p.team)
  }
  for(const u of s.units)if(u.k==='spikes'&&u.hp&&s.units.some(v=>v.hp&&!v.team&&gap(u,v)<.91)){
    u.hp=0;blast(s,u,1,48,1.25)
    for(const v of s.units)if(!v.team&&gap(u,v)<1.25)v.slow=s.t+26
  }
  const map=walls(s)
  for(const q of s.units){
    if(q.hp)act(s,q,map)
    else if(q.k==='captain'&&q.revive<=s.t){
      const a=s.roster.find(a=>a.pid===q.pid)
      if(a){delete q.pid;spawn(s,a)}
    }
  }
  s.units=s.units.filter(q=>q.hp||q.pid!=null||q.original&&q.k!=='spikes')
  const flags=s.units.filter(q=>q.hp&&q.k==='captain'&&gap(q,origin)<=1.38)
  const raid=flags.some(q=>!q.team)
  s.contested=raid&&flags.some(q=>q.team)
  if(!s.contested)s.capture=max(0,s.capture+(raid?1:-2))
  if(s.capture>=hold)finish(s,0,'Standard captured')
  else if(s.t>=ready+limit)finish(s,1,'The keep held')
}

// The drill commander uses exactly the same prices, limits and orders.
export function drill(s,pid){
  const a=s.roster.find(p=>p.pid===pid)
  if(!a||s.t%30!==0)return
  const issue=(k,x,z)=>order(s,pid,{k,x:round(x),z:round(z)})
  const foe=closest(s.units,origin,u=>u.hp&&u.team!==a.team&&u.k==='captain')
  if(a.team){
    issue('captain',0,0)
    if(foe&&gap(foe,origin)<4)issue('oil',foe.x,foe.z)
    const weak=s.units.find(u=>u.original&&barrier(u)&&u.hp<pieces[u.k].hp*.52)
    if(weak&&s.t%90===0)issue('fix',weak.x,weak.z)
    if(!s.units.some(u=>u.hp&&u.k==='tower'&&u.z>0))issue('tower',1,2)
    for(const x of [0,-2,2])if(!issue('spikes',x,4))break
  }else{
    const gate=closest(s.units,{x:0,z:Z},u=>u.hp&&u.k==='gate')
    issue('captain',gate?.x||0,gate?.z||0)
    if(foe&&s.t>=ready&&gap(foe,origin)<2)issue('flare',foe.x,foe.z)
    if(!s.units.some(u=>u.hp&&u.k==='sling'))issue('sling',-3,Z)
    if(!s.units.some(u=>u.hp&&u.k==='ram'))issue('ram',0,Z-1)
    else if(s.t%90===0)issue('sapper',2,Z)
  }
}
