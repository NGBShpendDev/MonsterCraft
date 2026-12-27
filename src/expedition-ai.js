// Drive normal field inputs. Explicit work orders, inventory and terrain
// operations are shared with manual play. Only long-lived goals are saved.
import {beginJourney,wing,wings,remaining,shortage,rememberPath} from './expedition.js'
import {distance,otherDuty,readyIn} from './helper-orders.js'
import {steering,walkable} from './field-route.js'
import {plantsNear,treesNear,pick_,taken,covered} from './flora.js'
import {height,nearby} from './world.js'
import {settlementAt} from './layout.js'
import {zone} from './construction.js'
import {items,recipes,tools,weapons} from './items.js'

const {cos,sin,min,max,abs,round}=Math
const salve=recipes.find(r=>r.id==='salve')
const point=(p,a,r)=>({x:p.x+r*sin(a),z:p.z+r*cos(a)})
const label=k=>items[k]?.name||k
const dist=(a,b)=>distance(a.pos||a,b.pos||b)
export function expedition(G,state){
  const {world:w,player:P,build:B,input:I,helpers:H,p,save:s}=G
  const j=beginJourney(w,zone(p.x,p.z)?{x:26,z:262}:p),go=steering(G),cost=k=>B.cost(H.planOf(k))
  const roles=H.list.filter(h=>!otherDuty(G,h.id)).slice(0,3)
  let builder=roles.find(h=>h.job==='build'||h.project)||roles[0]
  let farmer=roles.find(h=>h!==builder&&h.job==='farm')||roles.find(h=>h!==builder)
  let guard=roles.find(h=>h!==builder&&h!==farmer)
  const avoided=new Map(),ignore=(o,seconds=20)=>avoided.set(o,G.t+seconds)
  const usable=o=>!(avoided.get(o)>G.t)
  const underConstruction=()=>builder?.job==='build'?builder.order:builder?.project?.order
  const pieceCount=o=>H.planOf(o.plan).tiles.length
  const nearHome=()=>distance(p,j.home)
  const free=(h)=>h&&!h.project&&!otherDuty(G,h.id)
  let clock=0,age=0,scan=0,work=null,attempt=0,patrol=null,foe=null,defence=null
  let waypoint=null,landmark=Infinity,progressAt=0,retrace=false,seekAt=0
  let hit=0,care=0,respawn=0,dig=0,finish=0,stuck=0,wait=0,craftDelay=0
  state.journey=j
  state.team=roles
  function say(action,detail){
    state.action=action;state.detail=detail
  }
  function stage(name){
    j.stage=name;landmark=Infinity;waypoint=null;retrace=false;progressAt=G.t;age=0;patrol=null;work=null;scan=0;attempt=0;finish=0;stuck=0;wait=0
    G.persist()
  }
  function job(h,duty,key){
    if(!free(h)||h.job==='build'||h.job===duty&&(duty!=='gather'||h.order.resource===key))return
    H.assign(h.id,duty,key)
  }
  function guardUp(){
    job(guard,'guard')
    if(builder?.job==='idle'||builder?.job==='gather')job(builder,'guard')
  }
  function scout(dt,r=19){
    if(!patrol||G.t>patrol.until){
      const a=++j.scout*2.39996
      for(let i=0;i<12;i++){
        const q=point(j.home,a+i*.55,r)
        if(walkable(q.x,q.z)&&!zone(q.x,q.z)){
          patrol={...q,until:G.t+13};break
        }
      }
      if(!patrol)patrol={...j.home,until:G.t+4}
    }
    if(go(patrol,1.5,dt)!=='walking')patrol=null
  }
  function pickResource(id){
    const r=min(105,42+attempt*11)
    const options=plantsNear(p.x,p.z,r,G.flora.variants)
      .filter(a=>pick_[a.kind]===id&&a.y>-.18&&usable(a.id)&&!zone(a.x,a.z))
      .map(a=>({target:a,tree:false,score:distance(a,p)+.27*distance(a,j.home)}))
    if(id==='wood'||id==='resin'){
      for(const t of treesNear(p.x,p.z,r)){
        if(t.r>=2.5||t.y<-.1||!usable(t)||settlementAt(t.x,t.z,4)||zone(t.x,t.z))continue
        options.push({target:t,tree:true,score:distance(t,p)+.3*distance(t,j.home)+(id==='wood'?5:23)})
      }
    }
    return options.sort((a,b)=>a.score-b.score)[0]
  }
  function clay(dt){
    // Dig with the regular brush at a clear, unbuilt patch away from the home.
    if(nearHome()<11){scout(dt,18);return}
    if(G.t<dig)return
    dig=G.t+.52
    for(let i=0;i<12;i++){
      const at=point(p,++j.scout*2.4,2.8+i*.16)
      if(height(at.x,at.z)<.65||zone(at.x,at.z)||distance(at,j.home)<10)continue
      if(nearby(at.x,at.z,2).some(a=>a.built||a.tree&&!a.tree.gone))continue
      if(w.builds.some(b=>distance(b,at)<3.4))continue
      if(B.shapeGround(at,1.2))return
    }
    scout(dt,20);dig=G.t
  }
  function collect(id,n,dt){
    say(id==='clay'?'Digging for clay':'Gathering '+label(id),n+' more needed · '+G.count(id)+' in the pack')
    if(id==='clay'){clay(dt);return}
    if(work&&(id!==work.resource||work.tree&&work.target.gone||!work.tree&&(taken.has(work.target.id)||covered.has(work.target.id)))){
      work=null;scan=0
    }
    if(P.work){I.held.add('use');return}
    if(!work&&G.t>=scan){
      work=pickResource(id)
      if(work){work.resource=id;work.start=G.t;work.near=0}
      else{attempt++;scan=G.t+1.6}
    }
    if(!work){scout(dt,min(74,18+attempt*5));return}
    const {target:t,tree}=work
    const result=go(t,tree?t.r+.69:1.19,dt)
    if(result==='arrived'){
      work.near+=dt
      const a=Math.atan2(t.x-p.x,p.z-t.z)
      P.yaw+=Math.atan2(sin(a-P.yaw),cos(a-P.yaw))*(1-Math.exp(-dt*15))
      const action=G.survival.look()
      if(!P.falling&&!P.busy()&&(action?.repeat==='gather'||action?.repeat==='tree')){
        I.pressed.add('use');I.held.add('use')
      }
    }
    if(result==='blocked'||work.near>4||G.t-work.start>32){
      ignore(tree?t:t.id,45);work=null;attempt++;scan=0
    }
  }
  function returnHome(dt,r=5){
    if(nearHome()<=r)return true
    say('Walking home',round(nearHome())+' m to the homestead')
    const path=j.path||[]
    if(nearHome()<landmark-1.2){landmark=nearHome();progressAt=G.t}
    if(G.t-progressAt>5){retrace=true;progressAt=G.t;stuck++}
    if(waypoint&&G.t<waypoint.until){
      if(go(waypoint,.95,dt)!=='walking')waypoint=null
      return false
    }
    while(path.length&&distance(path.at(-1),p)<1.65)path.pop()
    const back=retrace&&path.length&&nearHome()>9?path.at(-1):null
    const result=go(back||j.home,back?1.25:r,dt)
    if(result==='blocked'||stuck>=2){
      if(nearHome()<9)return true
      if(back)path.pop()
      retrace=true;stuck=0
      const angle=Math.atan2(j.home.x-p.x,j.home.z-p.z)
      waypoint={...point(p,angle+(j.scout++%2?1.25:-1.25),5),until:G.t+2.7}
    }
    return false
  }
  function order(o){
    j.build={id:o.id,plan:o.plan,x:o.x,z:o.z,r:o.r}
    if(o.plan==='cottage')j.home={x:o.x,z:o.z}
    G.persist()
  }
  function build(dt){
    const current=underConstruction()
    if(!current&&j.build){
      const {id,plan}=j.build
      const total=pieceCount(j.build)
      if(w.builds.filter(b=>b.id.startsWith(id+'-')).length===total){
        if(wing(plan))j.wings++
        j.projects++
        say(H.planOf(plan).name+' finished',total+' pieces completed')
        j.build=null;stage('Farm');return
      }
      j.build=null
    }
    if(!current){
      if(!returnHome(dt,5.8))return
      const isHome=w.builds.some(b=>b.k==='foundation'&&distance(j.home,b)<6)
      let plan='cottage'
      if(isHome&&j.wings<wings.length){
        plan=wings[j.wings].id
      }else if(isHome){
        stage('Farm');return
      }
      const why=H.assign(builder.id,'build',plan,wing(plan)?j.home:undefined)
      if(why){
        say(wing(plan)?'Looking for room to expand':'Looking for a level site',why)
        scout(dt,9)
        if((wait+=dt)>8){stage('Farm');j.scout++}
        return
      }
      order(builder.order)
      return
    }
    if(!j.build||j.build.id!==current.id)order(current)
    if(builder.project){
      const why=H.assign(builder.id,'build','resume')
      if(why)state.problem(why)
      return
    }
    const tiles=H.planTiles(current)
    const bill=remaining(tiles,current.step,cost)
    const need=shortage(bill,G.count)
    const title=H.planOf(current.plan).name+' · '+current.step+' / '+tiles.length
    const action=H.actors.get(builder.id)?.action||'Heading to site'
    if(action.includes('Step off')||distance(current,p)<2.8){
      if(!patrol)patrol=point(current,current.r*Math.PI/2+.44,5.8)
      if(go(patrol,.75,dt)==='blocked')patrol=point(current,++j.scout*2.4,6.5)
      say('Clearing the building site',title);return
    }
    if(/Site changed|occupied|refused|limit reached/.test(action)){
      state.problem(action+' · Check the plan in Helpers.');return
    }
    if(need.length){
      const first=need[0]
      if(first.id!=='clay')job(guard,'gather',first.id)
      const second=need.find(q=>q.id!=='clay'&&q!==first)
      if(farmer?.job!=='farm')job(farmer,'gather',second?.id||'fibre')
      collect(first.id,first.n,dt)
      state.detail=title+' · '+first.n+' '+label(first.id)+' needed'
    }else{
      if(!returnHome(dt,6.5))return
      say(builder.name+' is building',title+' · '+action)
      if(action==='Walking to site'&&(wait+=dt)>28)state.problem('The builder cannot reach the site. Inspect the route in Helpers.')
    }
    state.watch=current
  }
  function farm(dt){
    if(!farmer){stage('Craft');return}
    if(farmer.job!=='farm'){
      const plot=H.farmPlot(farmer)
      if(!plot){
        const need=shortage(cost('planter'),G.count)[0]
        if(need){collect(need.id,need.n,dt);return}
      }
      if(!returnHome(dt,6))return
      const why=H.assign(farmer.id,'farm')
      if(why){stage('Craft');return}
    }
    // Rotate among the new terrace plots while earlier crops regrow.
    if(farmer.order.plot&&readyIn(w,farmer.order.plot)>0){
      const freePlot=H.farmPlot(farmer)
      if(freePlot&&!readyIn(w,freePlot.id))H.assign(farmer.id,'farm')
    }
    const o=farmer.order
    state.watch=o
    say(farmer.name+' is tending Bogmint',H.actors.get(farmer.id)?.action||'Heading to the garden')
    if(o.plot&&(readyIn(w,o.plot)>0||age>16)||age>48)stage('Craft')
  }
  function craft(dt){
    if(P.work||G.combat.action)return
    if(craftDelay>G.t)return
    const make=(kind,id,recipe)=>{
      const missing=shortage(kind?G.forgeCost(recipe).cost:recipe.cost,G.count)[0]
      if(missing){collect(missing.id,missing.n,dt);return}
      if(kind?G.forge(kind,id):G.craft(recipe)){
        say('Crafted '+(recipe.name||label(id)),kind?'Made and equipped':'Ready for the hunt')
        craftDelay=G.t+1.5
      }else stage('Battle')
    }
    if(G.count('salve')<2)return make(null,'salve',salve)
    if(!s.tool)return make('tool',1,tools[1])
    if(s.weapon==='fists'&&!s.arms.includes('woodsword'))return make('weapon','woodsword',weapons.woodsword)
    if(s.weapon==='woodsword'&&G.can(weapons.stoneaxe.cost)&&!s.arms.includes('stoneaxe'))
      return make('weapon','stoneaxe',weapons.stoneaxe)
    const next=tools[s.tool+1]
    if(next&&G.stationNear('bench')&&G.can(next.cost))return make('tool',s.tool+1,next)
    if(G.stationNear('fire')&&G.count('meat')&&G.count('steak')<3)
      return make(null,'steak',recipes.find(r=>r.id==='steak'))
    guardUp()
    stage('Battle')
  }
  function fight(m,dt){
    if(m.dead||m.gone)return false
    say('Fighting '+m.s.name,Math.ceil(m.hp)+' / '+m.max+' HP · '+round(dist(m,p))+' m')
    if(!m.body)return true
    if(s.hand!=='melee')G.wield(s.weapon||'fists')
    const gap=dist(p,m)
    if(gap<10)G.combat.lock=m
    if(go(m.pos,1.25+m.r*.76,dt,true)==='blocked'){ignore(m);G.combat.lock=null;return false}
    if(gap<=1.53+m.r&&G.t>=hit&&!P.falling){
      I.pressed.add('light');hit=G.t+.44
    }
    return true
  }
  function hunt(dt){
    if(foe?.dead){
      G.combat.lock=null
      say('Victory · '+foe.s.name,'Gathering loot before heading home')
      finish+=dt
      if(foe.carves>0&&finish<4){
        if(go(foe.pos,1.2,dt)==='arrived'&&G.survival.look()?.repeat==='carve'){
          I.pressed.add('use');I.held.add('use')
        }
        return
      }
      foe=null;stage('Return');return
    }
    if(foe&&(dist(foe,j.home)>91||G.t-seekAt>12&&dist(foe,p)>9)){
      ignore(foe,60);foe=null;G.combat.lock=null
    }
    if(nearHome()>91){foe=null;G.combat.lock=null;stage('Return');return}
    if(!foe||foe.gone||dist(foe,p)>100){
      foe=G.beasts.filter(m=>!m.dead&&!m.gone&&!m.boss&&m.body&&usable(m)&&m.pos.y>-.3&&dist(m,j.home)<90&&dist(p,m)<95)
        .sort((a,b)=>(dist(a,p)+a.hp*.075)-(dist(b,p)+b.hp*.075))[0]
      hit=0;seekAt=G.t
    }
    if(foe){
      if(!fight(foe,dt))foe=null
    }else{
      say('Scouting for wild monsters','Looking for a manageable fight outside camp')
      scout(dt,45)
    }
    if(age>52){foe=null;G.combat.lock=null;stage('Return')}
  }
  function upkeep(){
    if(care>G.t)return
    care=G.t+.7
    if(G.stats.health<G.stats.maxHealth*.58&&G.count('salve'))G.eat('salve')
    if(G.stats.hunger<58){
      const food=['skewer','fruit','stew','steak','grilled','egg','fish','meat'].find(k=>G.count(k)&&items[k]?.food)
      if(food)G.eat(food)
    }
    if(avoided.size>12)for(const [k,t] of avoided)if(t<G.t)avoided.delete(k)
  }
  function tick(dt){
    if(!builder)return state.problem('No available helpers. Release someone from another duty first.')
    if(P.dead){
      say('Recovering at camp','Returning through the normal respawn')
      if((respawn+=dt)>2){G.respawn();respawn=0;foe=defence=null;stage('Return')}
      return
    }
    age+=dt;clock+=dt;state.watch=null
    if(!retrace&&j.stage!=='Return')rememberPath(j,p)
    upkeep()
    if(defence?.dead||defence?.gone||defence&&dist(defence,p)>15){defence=null;G.combat.lock=null}
    if(clock>.27){
      clock=0
      if(guard?.job==='gather'&&H.actors.get(guard.id)?.action?.includes('Patch empty')&&
         distance(guard.order,p)>13&&!P.work)H.assign(guard.id,'gather','any')
      if(!defence)defence=G.beasts.find(m=>!m.dead&&!m.gone&&!m.boss&&m!==foe&&m.body&&dist(m,p)<8&&(m.state==='chase'||m.act))
    }
    if(defence){
      guardUp()
      if(!fight(defence,dt))defence=null
      return
    }
    if(G.combat.lock&&G.combat.lock!==foe)G.combat.lock=null
    if(j.stage==='Explore'){
      if(!underConstruction())job(builder,'gather',j.wings>=wings.length?'any':'wood')
      if(farmer?.job!=='farm')job(farmer,'gather','fibre')
      job(guard,'gather','stone')
      say('Scouting the wilderness','Expedition '+j.cycle+' · Looking for resources')
      if(age>1.7)stage('Collect')
      else scout(dt,9)
    }else if(j.stage==='Collect'){
      const target=underConstruction()?{}:j.wings>=wings.length?{wood:6,herb:3,fibre:3}:{wood:7,stone:4,fibre:3}
      const wanted=shortage(target,G.count)[0]
      if(wanted&&age<50)collect(wanted.id,wanted.n,dt)
      else stage('Build')
    }else if(j.stage==='Build')build(dt)
    else if(j.stage==='Farm')farm(dt)
    else if(j.stage==='Craft')craft(dt)
    else if(j.stage==='Battle')hunt(dt)
    else if(returnHome(dt,6)){
      state.watch=j.home
      say('Back at the homestead','Preparing the next expedition')
      if((finish+=dt)>2){j.cycle++;stage('Explore')}
    }
  }
  return tick
}
