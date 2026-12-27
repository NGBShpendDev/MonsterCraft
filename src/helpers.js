import {wing,knownPlan} from './expedition.js'
import {route} from './field-route.js'
import * as T from 'three'
import {height,nearby} from './world.js'
import {plantsNear,taken,covered,pick_} from './flora.js'
import {placement,parts,zone} from './construction.js'
import {expand} from './blueprints.js'
import {distanceTo} from '../ape/parkour.js'
const cadence=(clip,speed)=>Math.max(.38,Math.min(2.45,speed/1.08))
import {jobs,member,credit,paceOf,startOrder,distance,assemble,checkPiece,readyIn,otherDuty,switchDuty,resumeProject,obstruction} from './helper-orders.js'
import {sound} from '../ape/foley.js'
const {sin,cos,atan2,abs,min,max,round,PI}=Math
const fix=n=>+n.toFixed(2)
const labels=['Pipkin','Clover','Flint']
const choices=['wood','fibre','stone','herb','resin','petal','any']
const solids=[]
function clear(x,z,r=.29){
  if(height(x,z)<-.19)return false
  for(const s of nearby(x,z,2,solids)){
    if(s.plant||s.tree?.gone||s.bottom>height(x,z)+1.8||s.top<height(x,z)+.32)continue
    if(distanceTo(s,x,z)<r)return false
  }
  return true
}
function canStep(x,z,from){return abs(height(x,z)-from)<=.39&&clear(x,z)}
const planOf=id=>parts.get(id)||wing(id)
function planTiles(o){
  if(o.plan==='planter')return [{id:o.id,k:'planter',x:o.x,y:o.y,z:o.z,r:0}]
  const tiles=expand(planOf(o.plan),o)
  const stage=k=>k==='foundation'?0:['wall','window','door'].includes(k)?1:['ridge','pediment'].includes(k)?2:3
  return tiles.sort((a,b)=>stage(a.k)-stage(b.k))
}
export function createHelpers(G){
  if(G.net.code||G.net.online)return null
  const {world:w,build:B,folk:{crowd}}=G
  const {planSpot,freeSpot}=placement(G,B)
  const starters=[41,1017,314].filter(id=>crowd.home.includes(id))
  const home=[...new Set([...starters,...crowd.home,41,314,776,118,617,722])].filter(id=>!otherDuty(G,id))
  const crew=w.helpers??={members:home.slice(0,3).map((id,i)=>member(id,labels[i])),serial:0}
  const list=crew.members,actors=new Map(),live=[],busy=new Set()
  const find=id=>list.find(h=>h.id===Number(id))
  const available=()=>!G.rooms.active&&!G.assault?.active&&!B.war?.active&&!G.player.dead&&!G.skiff?.active&&!G.player.mount
  function join(id){
    id=Number(id)
    const f=w.folk?.find(r=>r.id===id)
    if(!f||find(id)||list.length>=6||otherDuty(G,id))return false
    list.push(member(id,f.name||'Meebit '+id));G.persist();return true
  }
  function report(h,line){h.report=line;G.persist()}
  function earn(h,xp,text){
    const up=credit(h,xp)
    report(h,text)
    if(up)G.hud.toast(h.name+' reached level '+h.level+' · Faster work')
    else if(h.job!=='guard')G.hud.toast(h.name+' · '+text)
  }
  function site(plan,at,r=0,who){
    const p=parts.get(plan)
    if(!p||!['cottage','workshop','planter'].includes(plan))return
    const q=plan==='planter'?freeSpot(p,{...at,y:height(at.x,at.z)},0):planSpot(p,at,r)
    if(!q.ok||zone(q.x,q.z))return
    const span=plan==='workshop'?3.5:plan==='planter'?.86:1.96
    if(plan==='planter'&&(!clear(q.x,q.z,.92)||Math.abs(q.y-height(q.x,q.z))>.15))return
    if(list.some(h=>h!==who&&h.order?.plan&&distance(q,h.order)<span+(h.order.plan==='workshop'?3.5:1.96)))return
    if(B.list.size+(p.tiles?.length||1)>4000)return
    return {plan,x:fix(q.x),z:fix(q.z),y:fix(q.y),r,step:0}
  }
  // Snap additions to the same 3 m grid and elevation as a standing home.
  function addition(plan,home){
    const foundations=[...B.list.values()].filter(b=>b.k==='foundation'&&!b.piece.hidden&&distance(b,home)<16)
    foundations.sort((a,b)=>distance(a,home)-distance(b,home))
    for(const b of foundations)for(const dr of [0,1,3,2]){
      const r=(b.r+dr)%4,angle=r*PI/2,x=fix(b.x+3*sin(angle)),z=fix(b.z+3*cos(angle))
      const o={plan,x,z,r,y:b.y,attach:b.id,step:0}
      if(distance(G.p,o)>11||zone(x,z)||obstruction(G,o,planTiles(o)))continue
      if(list.some(h=>h.order?.plan&&distance(o,h.order)<3))continue
      let ok=true
      for(const i of [-1.46,0,1.46])for(const j of [-1.46,0,1.46]){
        const y=height(x+i,z+j)
        if(y<-.22||y>b.y+.04||b.y-y>1.38||zone(x+i,z+j))ok=false
      }
      if(!ok||nearby(x,z,3,solids).some(s=>!s.built&&!s.tree?.gone&&distanceTo(s,x,z)<1.5))continue
      return o
    }
  }
  function nearbySite(plan,h){
    for(const d of [5,7.5,9])for(const a of [0,-.64,.64,-1.35,1.35,2.2,-2.2,PI]){
      const yaw=G.player.yaw+a
      const q=site(plan,{x:G.p.x+d*sin(yaw),z:G.p.z-d*cos(yaw)},0,h)
      if(q)return q
    }
  }
  const blockedBeds=new Map()
  function farmPlot(h){
    return [...B.list.values()].filter(b=>b.k==='planter'&&!b.piece.hidden&&distance(b,G.p)<28&&
      !(blockedBeds.get(b.id)>G.t)&&
      !list.some(o=>o!==h&&o.order?.plot===b.id)).sort((a,b)=>readyIn(w,a.id)-readyIn(w,b.id)||distance(a,G.p)-distance(b,G.p))[0]
  }
  // Validate the new order before releasing the old one. Only completed
  // pieces cost materials, so a cancellation never needs a refund.
  function assign(id,job,value,at,r=0){
    const h=find(id)
    if(!h||!Object.hasOwn(jobs,job))return 'Unknown helper or job'
    if(job!=='idle'&&otherDuty(G,id))return otherDuty(G,id)
    if(job!=='idle'&&!available())return 'Return to the field on foot first'
    if(job==='build'&&value==='resume'){
      if(!h.project)return 'No paused project'
      const o=h.project.order
      const why=obstruction(G,o,planTiles(o))
      if(why)return why
      resumeProject(h);report(h,planOf(o.plan).name+' resumed')
      return ''
    }
    if(job==='build'&&(h.job==='build'||h.project))return 'Finish or clear the current plan first'
    let order=null
    if(job==='build'||job==='farm'){
      const plot=job==='farm'&&!at&&farmPlot(h)
      if(plot)order={plot:plot.id,x:plot.x,z:plot.z}
      else{
        const plan=job==='farm'?'planter':value
        if(job==='build'&&!knownPlan(plan))return 'Choose a house plan'
        order=wing(plan)?addition(plan,at||G.p):at?site(plan,at,r,h):nearbySite(plan,h)
        if(!order)return 'Choose open, level ground outside town'
        order.id='crew-'+(++crew.serial)+'-'+h.id
      }
    }else if(job==='gather'){
      if(!choices.includes(value))return 'Select a resource'
      order={x:fix(G.p.x),z:fix(G.p.z),resource:value}
    }else if(job==='guard')order={}
    switchDuty(h,job,order)
    report(h,job==='idle'?(h.project?'Project paused':'Off duty'):job==='build'?planOf(value).name+' queued':jobs[job]+' assigned')
    return ''
  }
  function position(h,i){
    const a=G.player.yaw+(i%2?1.9:-1.9),r=1.7+.52*i
    let x=G.p.x+sin(a)*r,z=G.p.z-cos(a)*r
    if(!clear(x,z)){x=G.p.x;z=G.p.z}
    return {uid:30000+h.id,mb:h.id,x,z,y:height(x,z),yaw:0,t:0,seed:(h.id*.733)%1,clip:'idle',rate:1,role:'helper',speed:0,scan:0}
  }
  function move(a,point,reach,dt,run=false){
    const d=distance(a,point)
    if(d>reach+.1&&(!a.dest||distance(a.dest,point)>1.7||a.repath<G.t)){
      a.dest={x:point.x,z:point.z};a.path=route(a,point,reach,canStep);a.repath=G.t+2.4
    }
    while(a.path?.length&&distance(a,a.path[0])<.47)a.path.shift()
    const next=d>reach+.045&&a.path?.[0]||point
    const theta=atan2(next.x-a.x,next.z-a.z)
    const stride=min(d-reach,dt*(run?4.75:2.05))
    let dir=theta,walk=0
    if(stride>.001){
      for(const offset of [0,.56,-.56,1.09,-1.09,1.56,-1.56]){
        const phi=theta+offset,x=a.x+sin(phi)*stride,z=a.z+cos(phi)*stride
        if(!canStep(x,z,a.y))continue
        dir=phi;walk=stride/dt;a.x=x;a.z=z;break
      }
    }
    a.yaw+=atan2(sin(dir-a.yaw),cos(dir-a.yaw))*(1-Math.exp(-dt*12))
    a.y=height(a.x,a.z)
    if(walk>.04){
      const clip=crowd.kit&&walk>1.62?'run':'walk'
      crowd.play(a,clip,cadence(clip,walk))
    }else if(d>reach+.045)crowd.play(a,'idle')
    return d<=reach+.045
  }
  function work(a,h,dt,seconds,clip,at){
    crowd.play(a,clip,paceOf(h)*1.25)
    h.work=min(1,h.work+dt*paceOf(h)/seconds)
    if(h.work<1)return false
    h.work=0
    if(distance(G.p,a)<24){
      G.fx.emit(new T.Vector3(at.x,(at.y??height(at.x,at.z))+.5,at.z),clip==='hammer'?0xffc276:0x9ee676,1.1,7)
      if(clip==='hammer')sound('impact')
    }
    return true
  }
  function build(h,a,dt){
    const o=h.order,tiles=planTiles(o),tile=tiles[o.step]
    if(!tile)return
    // Approach from outside the front wall so an assembled roof cannot trap
    // the builder. A single farm bed needs much less working room.
    const angle=o.r*PI/2,d=o.plan==='planter'?1.28:2.17
    const dock={x:o.x+sin(angle)*d,z:o.z+cos(angle)*d}
    if(!move(a,dock,.35,dt)&&distance(a,o)>d+.72){a.action='Walking to site';return}
    a.yaw=atan2(o.x-a.x,o.z-a.z)
    if(!h.work){
      const {blocked}=checkPiece(G,tiles,o)
      if(blocked){a.action=blocked;a.hold=1;if(h.report!==blocked)report(h,blocked);return}
    }
    a.action=parts.get(tile.k).name+' · '+(o.step+1)+'/'+tiles.length
    if(!work(a,h,dt,1.85,'hammer',tile))return
    const error=assemble(G,h,tiles)
    if(error){a.action=error;report(h,error);a.hold=2;return}
    earn(h,o.plan==='planter'?8:5,'Built '+parts.get(tile.k).name)
    if(o.step===tiles.length){
      B.complete(planOf(o.plan))
      if(h.job==='farm')startOrder(h,'farm',{plot:tile.id,x:tile.x,z:tile.z})
      else{
        startOrder(h,'idle',null)
        report(h,planOf(o.plan).name+' complete')
        G.hud.banner(h.name+' finished the '+planOf(o.plan).name,'Home ready · '+tiles.length+' pieces')
      }
    }
  }
  function farm(h,a,dt){
    const o=h.order,b=B.list.get(o.plot)
    if(!b||b.k!=='planter'){startOrder(h,'idle',null);report(h,'Planter removed · assign a new one');return}
    if(b.piece.hidden){a.action='Planter damaged';return}
    const left=readyIn(w,b.id)
    if(!move(a,b,1.48,dt)){
      a.action='Walking to planter'
      // A new wall can cut off a terrace. Keep the crop intact and try
      // another ready bed, leaving explicit manual assignments alone.
      if(G.autoplay?.active&&(a.approach=(a.approach||0)+dt)>12){
        a.approach=0
        blockedBeds.set(b.id,G.t+95)
        const next=farmPlot(h)
        if(next&&!readyIn(w,next.id))assign(h.id,'farm')
      }
      return
    }
    a.approach=0
    if(left>0){a.action='Growing · '+Math.ceil(left*24)+' game hours';crowd.play(a,'look');return}
    a.action='Gathering Bogmint'
    if(work(a,h,dt,4.5,'tend',b)&&G.survival.harvestPlot(b.id)){
      if(h.level>=4)G.give('herb',1,true)
      G.xp(4,'survivor')
      earn(h,16,'Harvested '+(h.level>=4?5:4)+' Bogmint and 2 petals')
    }
  }
  function gather(h,a,dt){
    const o=h.order
    if(a.target&&(taken.has(a.target.id)||covered.has(a.target.id)||pick_[a.target.kind]!==o.resource&&o.resource!=='any')){
      a.target=null;h.work=0
    }
    if(!a.target){
      a.scan-=dt
      if(a.scan<=0){
        const options=plantsNear(o.x,o.z,23,G.flora.variants)
          .filter(p=>!busy.has(p.id)&&p.id!==a.blocked&&p.y>=0&&(o.resource==='any'||pick_[p.kind]===o.resource))
        a.target=options.sort((p,q)=>distance(p,a)-distance(q,a))[0]
        a.scan=3;a.travel=0;if(!a.target)a.blocked=null
      }
      if(!a.target){crowd.play(a,'look');a.action='Patch empty · reassign elsewhere';return}
    }
    const p=a.target,k=pick_[p.kind]
    busy.add(p.id)
    a.action='Collecting '+k
    if(!move(a,p,1.11,dt)){
      a.travel+=dt
      if(a.travel>17){a.blocked=p.id;a.target=null;a.action='Route blocked · try another patch';a.scan=4}
      return
    }
    if(!work(a,h,dt,4.9,'tend',p))return
    if(!taken.has(p.id)&&!covered.has(p.id)&&w.op({k:'take',id:p.id,x:round(p.x),z:round(p.z)})){
      const n=(k==='wood'?4:k==='stone'?3:2)+(h.level>=4?1:0)
      G.harvest(k,n,true);G.stat('gathered',n);G.xp(1,'survivor')
      earn(h,8,'Collected '+n+' '+k)
    }
    a.target=null;a.scan=0
  }
  function guard(h,a,i,dt){
    const p=G.p
    const foe=G.beasts.filter(m=>!m.dead&&!m.gone&&!m.boss&&distance(m.pos,p)<10&&abs(m.pos.y-p.y)<3&&
      (m===G.combat.lock||m.state==='chase'||m.act||m.hp<m.max)).sort((l,r)=>distance(l.pos,p)-distance(r.pos,p))[0]
    if(!foe){
      const tail=G.player.yaw+(i%2?-2.42:2.42)
      if(move(a,{x:p.x+sin(tail)*2.3,z:p.z-cos(tail)*2.3},.76,dt,true))crowd.play(a,'idle')
      a.action='Watching your flank';h.work=0
      return
    }
    a.action='Defending against '+foe.s.name
    if(!move(a,foe.pos,1.4+foe.r,dt,true))return
    if(work(a,h,dt,1.68,'hammer',foe.pos)){
      G.combat.damage(foe,8+2*h.level,{pet:true,name:h.name,stun:.11})
      earn(h,8,'Assisted against '+foe.s.name)
    }
  }
  let checkAt=0,roster=''
  function tick(dt){
    live.length=0;busy.clear()
    if(G.net.code||G.net.online||G.player.dead||G.assault?.active||B.war?.active||G.rooms.active)return
    const check=G.t>=checkAt
    if(check){
      checkAt=G.t+1
      const active=list.filter(h=>h.job!=='idle').map(h=>h.id).join()
      if(roster!==active){
        roster=active
        if(w.folk?.some(f=>find(f.id)))G.folk.recast()
      }
    }
    for(const [i,h] of list.entries()){
      if(h.job==='idle'){actors.delete(h.id);continue}
      if(check){
        const reason=otherDuty(G,h.id)
        if(reason){actors.delete(h.id);switchDuty(h,'idle',null);report(h,reason);continue}
      }
      let a=actors.get(h.id)
      if(!a||a.order!==h.order){
        const old=a
        a=position(h,i)
        if(old&&distance(old,G.p)<26&&(h.order.x==null||distance(old,h.order)<30))Object.assign(a,{x:old.x,z:old.z,y:old.y,yaw:old.yaw})
        else if(!old&&h.at&&distance(h.at,h.order.x!=null?h.order:G.p)<28&&clear(h.at.x,h.at.z)){
          a.x=h.at.x;a.z=h.at.z;a.y=height(a.x,a.z);a.yaw=h.at.yaw
        }else if(h.order.x!=null&&distance(h.order,G.p)>30){
          a.x=h.order.x;a.z=h.order.z+2.5;a.y=height(a.x,a.z)
        }
        a.order=h.order;actors.set(h.id,a)
      }
      if(h.job==='guard'&&distance(a,G.p)>31){
        if(G.skiff?.active||G.player.mount)continue
        Object.assign(a,position(h,i))
      }
      if(a.hold>0){a.hold-=dt;crowd.play(a,'look')}
      else if(h.order.plan)build(h,a,dt)
      else if(h.job==='farm')farm(h,a,dt)
      else if(h.job==='gather')gather(h,a,dt)
      else if(h.job==='guard')guard(h,a,i,dt)
      h.at??={}
      h.at.x=a.x;h.at.z=a.z;h.at.yaw=a.yaw
      if(distance(a,G.p)<160)live.push(a)
    }
  }
  const badges=new Map(),point=new T.Vector3()
  function showWork(camera){
    camera.updateMatrixWorld()
    const visible=G.playing&&!G.rooms.active&&!G.ui.modal&&!G.autoplay?.active&&!G.field?.shot
    for(const h of list){
      let badge=badges.get(h.id)
      const a=actors.get(h.id)
      if(!visible||!a||!live.includes(a)||a.order!==h.order||distance(a,G.p)>18){
        if(badge)badge.hidden=true
        continue
      }
      if(!badge){
        badge=document.createElement('div');badge.className='hr-badge'
        badge.innerHTML='<b></b><span></span><i></i>'
        document.getElementById('hud').append(badge);badges.set(h.id,badge)
      }
      point.set(a.x,a.y+2.1,a.z).project(camera)
      badge.hidden=point.z>1||point.z< -1||abs(point.x)>.94||abs(point.y)>.94
      if(badge.hidden)continue
      const name=h.name+' · Lv '+h.level,status=a.action||jobs[h.job]
      if(badge.firstChild.textContent!==name)badge.firstChild.textContent=name
      if(badge.children[1].textContent!==status)badge.children[1].textContent=status
      badge.lastChild.style.transform='scaleX('+h.work+')'
      badge.classList.toggle('hr-stop',a.hold>0)
      badge.style.left=(point.x+1)*50+'%';badge.style.top=(1-point.y)*50+'%'
    }
  }
  return {list,find,assign,join,actors,live,tick,showWork,planOf,addition,nearbySite,farmPlot,choices,available,planTiles}
}
