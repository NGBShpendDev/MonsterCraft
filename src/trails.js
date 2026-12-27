// Personal expeditions. Only the pack travels between worlds. A lost purse
// stays in the world in which the hunter fell, even across a disconnect.
import {nearestFallen} from './rescue.js'
import {settlements,roads,temple,dens} from './layout.js'
import {height,nearby,slopeAt} from './world.js'
import {sound} from '../ape/foley.js'
import {createTrailArt} from './trail-art.js'
import {trailPage,createRadar} from './trail-menu.js'

const {hypot,min,max,round,abs}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const point=([x,z])=>({x,z})
const routes=[
  ['Southgate dash',18,[[24,253],[20,226],[14,190],[7,158],[1,129]]],
  ['Reedhollow relay',47,[[35,276],[70,330],[130,336],[190,340],[245,326],[300,310],[360,294]]],
  ['Highstone ascent',49,[[0,-134],[14,-210],[60,-300],[40,-390],[96,-428]]]
].map(([name,gold,path],id)=>({id,name,gold,gates:path.map(point)}))
const lights=[
  ['First spark',[14,190],'South road','The gate lamps were lit from this very flame.'],
  ['River thread',roads[1][1],'West fork','The river carried silk before it carried boats.'],
  ['Reed song',roads[0][4],'Reedhollow road','Fishers count the wind by the bend of the reeds.'],
  ['Crown of leaves',roads[2][3],'Canopy road','Here the old trees held the first houses above the flood.'],
  ['Salt glass',roads[3][3],'East road','On still nights the salt flats mirror two moons.'],
  ['Sky ember',roads[4][3],'North pass','A coal from the first forge still glows below the pass.'],
  ['Veil light',roads[10][1],'Gloom Fen trail','A string of lights once led the lost through the fen.'],
  ['Last vigil',roads[5][1],'Temple approach','Eight keepers stood here when the doors were sealed.']
].map(([name,xy,region,note],id)=>({id,name,...point(xy),region,note}))
const medals=['—','Bronze','Silver','Gold']
function rank(r,t){return !t?0:t<=r.gold?3:t<=r.gold*1.35?2:1}
export function createTrails(G){
  const art=createTrailArt(G),radar=createRadar(G),s=G.save
  const rewards=document.querySelector('#reveal')
  const data=s.journey??={chapter:0,lights:[],best:{},purses:{}}
  const world=()=>G.net.code||'solo'
  const purse=()=>data.purses[world()]
  const seen=o=>s.seen.includes(o.id)
  const here=()=>settlements.find(o=>dist(o,G.p)<o.r&&seen(o))
  const known=()=>settlements.filter(seen)
  const nearest=list=>list.slice().sort((a,b)=>dist(a,G.p)-dist(b,G.p))[0]
  const remaining=()=>lights.filter(l=>!data.lights.includes(l.id))
  const chapters=[
    ['A hunter’s hands','Forge a weapon in Craft',1,()=>s.arms.length-1,'craft',25],
    ['South to north','Reach Lanternrest through the south gate',1,()=>+seen(settlements[0]),()=>({x:0,z:116,name:'South gate'}),40],
    ['A light in the reeds','Gather two wandering lights',2,()=>data.lights.length,()=>nearest(remaining()),50],
    ['Beyond the walls','Discover three settlements',3,()=>known().length,()=>nearest(settlements.filter(o=>!seen(o))),65],
    ['Break the first seal','Defeat a great beast',1,()=>s.trophies.length,()=>nearest(dens),80],
    ['On every road','Visit all six settlements',6,()=>known().length,()=>nearest(settlements.filter(o=>!seen(o))),100],
    ['The eight keepers','Defeat all eight guardians',8,()=>dens.filter(o=>s.trophies.includes(o.id)).length,()=>nearest(dens.filter(o=>!s.trophies.includes(o.id))),180],
    ['The last door','Defeat the Sovereign',1,()=>+s.trophies.includes('sovereign'),()=>({...temple,name:'Sealed Temple'}),300]
  ]
  function chapter(i=data.chapter){
    if(!chapters[i])return null
    const [title,goal,total,count,guide,coins]=chapters[i],n=min(total,count())
    return {i,title,goal,total,n,guide,coins,ready:n>=total}
  }
  let run=null,view='journey',lastNotice=-1,lastCheck=0,lossDelay=0
  const active=()=>run?.r.gates[run.index]
  const raceClock=()=>run?.index?G.t-run.start:0
  function endRun(message){
    if(!run)return
    run=null
    if(message)G.hud.toast(message)
  }
  function race(){
    if(!run)return
    const {r,index,splits}=run
    if(G.player.dead||G.player.mount||G.build.active||G.player.sit||G.player.swim.dive)
      return endRun('Run ended · stay on foot')
    const a=active(),elapsed=raceClock()
    if(index&&elapsed>r.gold*4)return endRun('Time up · retry from the field journal')
    if(dist(G.p,a)>4.4||abs(G.p.y-height(a.x,a.z))>5)return
    if(!index){run.start=G.t;sound('take')}
    else{
      splits.push(+elapsed.toFixed(3))
      const prev=data.best[r.id]?.splits[index-1]
      run.delta=prev!=null?elapsed-prev:null
      sound('relic')
    }
    art.burst(a)
    if(++run.index<r.gates.length)return
    const old=data.best[r.id],time=splits.at(-1),medal=rank(r,time)
    if(!old||old.time>time){
      data.best[r.id]={time,splits}
      const gained=medal-rank(r,old?.time)
      if(gained>0){G.coins(gained*20);G.xp(gained*30,'wayfinder')}
      G.persist()
    }
    G.hud.banner(medals[medal]+' · '+time.toFixed(2)+' s',r.name+(!old||time<old.time?' · Personal best':''))
    endRun()
  }
  function blocked(dest){
    const p=G.player
    if(!seen(dest))return 'Visit to unlock'
    if(!here())return 'Enter a settlement'
    if(here()===dest)return 'You are here'
    if(run||p.busy()||p.sit||p.falling||G.build.active)return 'Stand idle on foot'
    if(p.dead||G.danger||G.combat.action||G.combat.drawing||G.t-(p.lastHurt??-99)<8||G.net.reconnecting)return 'Wait for safety'
    if(s.coins<fare())return 'Need '+fare()+' coins'
    return ''
  }
  const fare=()=>data.lights.length===lights.length?0:8
  function travel(dest){
    if(!dest||blocked(dest))return
    // Find a clear landing around the village fire or Lanternrest's south plaza.
    const z0=dest.z+(dest.id==='city'?31:0)
    for(let i=0;i<48;i++){
      const r=5+Math.floor(i/12)*1.5,a=i*2.4,x=dest.x+Math.sin(a)*r,z=z0+Math.cos(a)*r
      if(height(x,z)<.4||slopeAt(x,z)>.13||nearby(x,z).some(o=>hypot(o.x-x,o.z-z)<(o.r||1)+1))continue
      if(G.actors().some(o=>dist(o.pos,{x,z})<(o.solid||1)+1))continue
      if(fare())G.coins(-fare())
      G.combat.lock=null;G.player.reset(x,z,-a);G.ui.close()
      G.graceUntil=G.t+2;art.burst(G.p);G.hud.toast('Arrived in '+dest.name)
      sound('relic');G.persist();return
    }
    G.hud.toast('Landing blocked · find another route')
  }
  function fall(){
    endRun()
    data.fall={x:G.p.x,z:G.p.z,world:world()}
    G.persist()
  }
  function revive(here){
    const site=data.fall
    delete data.fall
    if(!here){
      const coins=Math.floor(s.coins*.1)
      if(coins){
        G.coins(-coins)
        if(site){
          data.purses[site.world]={x:site.x,z:site.z,coins}
          lossDelay=G.t+1
        }
      }
    }
    G.persist()
  }
  function target(radarOnly=false){
    // The dedicated rescue overlay owns the directional prompt and beacon.
    // Retain a matching minimap pin without displacing other objectives.
    const friend=radarOnly&&!G.world.pvp&&nearestFallen(G,true)
    if(friend)return {x:friend.pos.x,z:friend.pos.z,cls:'rescue'}
    if(run)return {...active(),name:run.index?'Gate '+run.index+' / '+(run.r.gates.length-1):'Cross to start',cls:'race'}
    if(purse())return {...purse(),name:'Lost purse · '+purse().coins,cls:'lost'}
    return null
  }
  function discover(){
    const o=purse()
    if(o&&G.t>lossDelay&&dist(o,G.p)<3.5&&G.p.y-max(0,height(o.x,o.z))<5){
      delete data.purses[world()];G.coins(o.coins);art.burst(o)
      sound('relic');G.hud.toast('Recovered '+o.coins+' coins')
    }
    for(const l of remaining()){
      if(dist(l,G.p)>3.6||abs(G.p.y-max(0,height(l.x,l.z)))>4)continue
      data.lights.push(l.id);G.xp(20,'wayfinder');sound('relic');art.burst(l)
      if(s.lightGuide===l.id){
        if(s.guideWorld===world()&&G.marker?.x===l.x&&G.marker?.z===l.z)G.marker=null
        delete s.lightGuide
      }
      G.persist()
      if(data.lights.length===lights.length)G.hud.banner('Keeper of the road','All eight lights · Free passage between settlements')
      else G.hud.toast(l.name+' · '+data.lights.length+' / 8 lights · +20 XP')
    }
  }
  function tick(dt){
    if(G.player.dead){radar.hide();art.hide();return}
    race()
    lastCheck-=dt
    if(lastCheck<=0){
      lastCheck=.1
      discover()
      const c=chapter()
      if(c?.ready&&lastNotice!==c.i&&!run&&!G.ui.modal&&!G.danger&&!rewards.childElementCount){
        lastNotice=c.i;G.hud.toast('Chapter complete · Shift + M to claim '+c.coins+' coins')
      }
      radar.draw(target(true),remaining())
    }
    art.tick(active(),run?.r.gates[run.index+1],purse(),remaining(),null)
  }
  function act(op,v,mark){
    const i=Number(v)
    switch(op){
      case 'section':view=v;break
      case 'radar':s.settings.radar=s.settings.radar===false;G.persist();break
      case 'guide':{
        const c=chapter()
        if(c&&!c.ready){
          if(typeof c.guide==='string')return G.ui.open(c.guide)
          const o=c.guide()
          if(lights.includes(o))return act('light',o.id,mark)
          if(o){mark(o);G.ui.close()}
        }
        break
      }
      case 'claim':{
        const c=chapter()
        if(c?.ready&&i===c.i&&!G.player.dead){
          data.chapter++;G.coins(c.coins);G.xp(c.coins,'wayfinder');sound('promotion');G.persist()
        }
        break
      }
      case 'light':if(remaining().includes(lights[i])){
        s.lightGuide=i;s.guideWorld=world();mark(lights[i]);G.ui.close()
      }break
      case 'mark':if(settlements[i]){mark(settlements[i]);G.ui.close()}break
      case 'travel':travel(settlements[i]);break
      case 'run':if(routes[i]&&!G.player.dead&&!G.player.mount&&!G.build.active){
        run={r:routes[i],index:0,splits:[]};G.ui.close()
      }break
      case 'stop':endRun('Run cancelled');break
    }
  }
  function tracker(){
    if(run){
      const delta=run.delta
      return '<div class="goal"><b>'+run.r.name+'</b><small>'+(run.index?raceClock().toFixed(1)+' s'+(delta!=null?' · '+(delta>=0?'+':'')+delta.toFixed(2)+' s vs best':''):'Cross the gold arch to start')+'</small></div>'
    }
    return ''
  }
  return {tick,target,fall,revive,act,tracker,purse,active,chapter,
    start(fresh){if(fresh){delete data.purses.solo;if(data.fall?.world==='solo')delete data.fall}},
    page:()=>trailPage({G,view,chapter,count:chapters.length,data,lights,routes,rank,medals,known,here,blocked,fare,run,dist})}
}
