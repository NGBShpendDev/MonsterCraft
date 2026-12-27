import {gardenSite,beds,crops,commissions,advanceGarden,tend,eligible,full,atGarden} from './garden-rules.js'
import {gardenArt} from './garden-art.js'
import {gardenPage} from './garden-menu.js'
import {items} from './items.js'
import {sound} from '../ape/foley.js'

export function createGarden(G){
  const art=gardenArt(G),p=G.p,P=G.player
  const view={i:0,tab:'beds',note:'',pending:0}
  const done=G.save.gardenOrders??=[]
  let ticket=0,assistant,timeout,seen=0,watch=0,stamp=''
  const open=()=>G.ui.page==='garden'
  const nearby=()=>atGarden(p.x,p.y,p.z)&&!G.rooms.active&&!G.skiff?.active
  const allowed=()=>nearby()&&!P.dead&&!P.mount&&!P.falling&&!P.busy()&&!G.combat.action&&
    !G.build.active&&!G.assault?.active&&!G.build.war.active&&!G.siege?.active&&!G.danger&&!G.net.reconnecting
  const status=()=>!nearby()?'away':!allowed()?'busy':'here'
  const mask=g=>g.beds.reduce((v,b,i)=>v|(full(b)?1<<i:0),0)
  const page=()=>gardenPage(G,advanceGarden(G.world),view,status())
  function clear(){
    clearTimeout(timeout)
    view.pending=0;assistant=null
  }
  function resume(){
    clear()
    const g=advanceGarden(G.world)
    seen=mask(g)
    view.note=''
    if(open())G.ui.draw()
  }
  function offer(){
    if(!allowed())return
    let i=0,d=2.3
    for(const [k,s] of beds.entries()){
      const n=Math.hypot(p.x-s.x,p.z-s.z)
      if(n<d){i=k;d=n}
    }
    const hive=Math.hypot(p.x-38.74,p.z-257.08)<Math.min(d,1.55)
    if(d>=2.3&&!hive)return
    const b=G.world.garden.beds[i],name=crops[b.seed]?.name
    return {label:hive?'Visit the beehive':full(b)?'Pick '+name+' · Garden':name?'Tend '+name:'Plant a seed',
      run(){Object.assign(view,{i,tab:hive?'hive':'beds',note:''});G.ui.open('garden')}}
  }
  function fulfill(k){
    const r=commissions[k]
    if(!r||done.includes(k)||!G.can(r.need))return
    G.pay(r.need);done.push(k);G.coins(r.gold);G.give(r.reward);G.xp(14,'survivor')
    view.note=r.name+' · +'+r.gold+' coins · '+items[r.reward].name
    G.persist();G.saveNow()
  }
  function settle(r,g,worker){
    if(!r){view.note='The garden changed. Check the beds and try again.';return}
    worker?.(r)
    art.effect(r)
    if(r.op==='pick'){
      G.harvest(r.id,r.n);G.xp(6,'survivor');G.stat('garden')
      view.note='Picked '+r.n+' × '+items[r.id].name+(r.nectar?' · +1 nectar':'')
      const unlock=crops.find(c=>c.unlock===g.picked)
      if(unlock)view.note+=' · '+unlock.name+' unlocked'
      if(g.picked===4)view.note+=' · Larger water barrel'
    }else if(r.op==='press'){
      G.give(r.id);view.note='Made '+items[r.id].name
    }else{
      const b=g.beds[r.i]
      view.note=r.op==='sow'?crops[b.seed].name+' planted'+(b.rotated?' · Rotation bonus':''):'Watered · +40% growth'
      sound('take')
    }
    seen=mask(g)
    if(!open())G.hud.toast(view.note)
    G.persist();G.saveNow()
  }
  function receive(m){
    if(m.state.rev<G.world.garden.rev)return
    G.world.garden=m.state
    if(m.ticket&&m.ticket===view.pending){const worker=assistant;clear();settle(m.receipt,m.state,worker)}
    else if(m.fx){art.effect(m.fx);view.note='A teammate tended the garden.'}
    if(open())G.ui.draw()
  }
  function act(op,v,markAt,i=view.i,worker){
    const k=Number(v),g=advanceGarden(G.world)
    view.note=''
    if(op==='bed'&&beds[k]){view.i=k;view.tab='beds';return}
    if(op==='tab'&&['beds','hive','orders'].includes(v)){view.tab=v;return}
    if(op==='pin'){
      markAt(gardenSite);G.ui.close();G.hud.toast('Honeybell Garden marked · east of camp');return
    }
    if(!allowed()||view.pending)return
    if(op==='deliver'){fulfill(k);return}
    if(!eligible(g,op,i,k))return
    const cmd={op,i,k,rev:g.rev,ticket:++ticket}
    if(!G.net.code)return settle(tend(G.world,cmd),g,worker)
    if(!G.net.online)return
    view.pending=ticket;assistant=worker
    if(G.net.auth){
      const {clock,day,rainAim}=G.world
      G.net.send('clock',{clock,day,rainAim})
    }
    G.net.send('garden',cmd)
    timeout=setTimeout(()=>{
      clear();view.note='No response from this world. Rejoin to check the bed.'
      if(open())G.ui.draw()
    },9000)
  }
  function tick(dt){
    watch-=dt
    if(watch>0)return
    watch=.36
    const g=advanceGarden(G.world),ready=mask(g),fresh=ready&~seen
    seen=ready
    if(open()){
      const key=[status(),ready,Math.floor(g.water),Math.floor(g.at),g.rev].join('/')
      if(stamp!==key){stamp=key;G.ui.draw()}
    }else if(fresh&&g.rev&&!G.ui.modal&&!G.danger&&!G.assault?.active&&!P.dead&&!G.build.war.active){
      const i=g.beds.findIndex((_,j)=>fresh&(1<<j))
      G.hud.toast(crops[g.beds[i].seed].name+' ripe · Shift + H for the garden')
    }
  }
  function practice(){
    G.player.reset(gardenSite.x,gardenSite.z+3.14,0)
    G.ui.open('garden')
  }
  function assist(op,i,k,worker){
    if(open()||view.pending||!allowed()||!['sow','water','pick'].includes(op))return
    act(op,k,null,i,worker)
  }
  return {act,page,offer,resume,receive,tick,practice,assist,
    frame(){if(G.playing)art.frame(G.world.garden,open()&&nearby(),view.tab==='beds'?view.i:-1)},
    restore:art.restore}
}
