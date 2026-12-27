import {actor,pose,remove,replicas} from './party-actors.js'
import {limit,partySave,validId,recruit,duty,arms,jobs,tactics} from './party-rules.js'
import {fieldJobs} from './party-work.js'
import {battle} from './party-battle.js'
import {path,walk,gap} from './party-travel.js'
import {training} from './party-training.js'
import {partyMenu} from './party-menu.js'

export function createParty(G){
  const save=G.save.party=partySave(G.save.party),rows=save.members,group=[]
  const school=training(G,rows,group)
  const route=path(G),work=fieldJobs(G,group),fight=battle(G,group),net=replicas(G)
  let order='follow',focus=null,recheck=0,hidden=false
  const busy=id=>duty(G.world,id,G.save.meebit)
  const member=id=>rows.find(r=>r.id===id)
  function sync(){
    const ids=rows.filter(r=>!busy(r.id))
    const changed=ids.map(r=>r.id).join()!==group.map(a=>a.row.id).join()
    if(!changed)return
    for(const a of [...group])if(!ids.includes(a.row)){
      remove(a);group.splice(group.indexOf(a),1)
    }
    for(const row of ids)if(!group.some(a=>a.row===row)){
      const a=actor(G,row,group.length)
      route.place(a);a.anchor=a.pos.clone();a.showUntil=G.t+4
      group.push(a)
    }
    group.sort((a,b)=>ids.indexOf(a.row)-ids.indexOf(b.row))
    group.forEach((a,i)=>a.index=i)
    if(!group.length){order='follow';focus=null}
    G.folk.recast()
  }
  function add(row){
    if(!validId(row?.id)||rows.length>=limit||member(row.id)||busy(row.id))return false
    school.enlist(row.id)
    rows.push(partySave({members:[{...row,hp:100}]}).members[0]);sync();G.persist()
    return true
  }
  function release(id){
    const r=member(id)
    if(!r||!r.hp&&!busy(id))return false
    school.release(id)
    rows.splice(rows.indexOf(r),1);sync();G.persist()
    return true
  }
  function change(row,key,value){
    if(!Object.hasOwn(({weapon:arms,job:jobs,stance:tactics})[key]||{},value))return
    if(key==='weapon'&&rows.includes(row))school.dress(row,'weapon','stow')
    const a=group.find(b=>b.row===row)
    if(a){work.clear(a);a.swing=a.enemy=null;a.think=0}
    row[key]=value;G.persist()
  }
  function command(k){
    if(!group.length)return 'Recruit a Meeb first'
    let target=null
    if(k==='focus'){
      target=G.combat.target
      if(!fight.inRange(target)||!G.beasts.includes(target))return 'Aim at a wild foe within 24 m · Tab locks on'
      if(!group.some(a=>a.row.hp&&a.row.stance!=='peace'))return 'Choose a combat stance for a healthy Meeb'
    }
    if(!['follow','hold','rally','focus'].includes(k))return
    order=k;focus=target
    party.signal=.72
    for(const a of group){
      work.clear(a);a.swing=a.enemy=null;a.think=0;a.anchor.copy(a.pos);a.showUntil=G.t+2.8
    }
    if(k==='focus')return 'Focus · '+target.s.name
    return {hold:'Holding position · 0 to recall',follow:'Following · jobs resumed',rally:'Regrouping · weapons down until Follow'}[k]
  }
  function tick(dt){
    if(party.signal>0)party.signal=Math.max(0,party.signal-dt)
    if(rows.length&&(recheck-=dt)<=0){sync();recheck=.75}
    if(group.length){
      route.record(dt)
      const away=G.rooms.active||G.skiff?.active||G.assault?.active||G.siege?.active||G.vault?.active||
        G.player.mount?.t.fly&&G.player.mount.clearance>3
      if(focus&&!fight.inRange(focus))command('follow')
      if(order==='hold'&&group.some(a=>gap(a.anchor,G.p)>38)){
        G.hud.toast('Party recalled · out of range');command('follow')
      }
      for(const a of group){
        a.hidden=!!away
        if(away){
          if(a.hero)a.hero.root.visible=false
          a.effects?.clear()
          work.clear(a);a.swing=a.enemy=null
          continue
        }
        if(hidden||gap(a.pos,G.p)>42||a.stuck>3&&gap(a.pos,G.p)>9&&order!=='hold'){
          route.place(a);work.clear(a);a.enemy=a.swing=null;a.anchor.copy(a.pos)
          G.fx.seal(a.pos,0x91dbca,.85)
        }
        update(a,dt);pose(G,a,dt)
      }
      hidden=!!away
    }
    net.tick(dt,group)
    menu.refresh()
  }
  function update(a,dt){
    const r=a.row
    a.cool-=dt;a.healthDelay-=dt;a.guarding=false
    if(!r.hp){
      r.rest=Math.max(0,r.rest-dt)
      a.state='Down · '+Math.ceil(r.rest)+'s'
      a.speed=0;a.vel.set(0,0,0)
      if(!r.rest)fight.revive(a)
      return
    }
    if(r.hp<100&&a.healthDelay<=0&&!a.enemy&&!G.danger)r.hp=Math.min(100,r.hp+dt*4)
    const waiting=G.player.dead||G.player.mount||G.player.climb||G.player.swing||G.player.glide||a.parkour
    school.tick(a,dt,fight.revive,waiting||order==='rally')
    if(waiting){a.enemy=a.swing=null;work.clear(a)}
    else if((a.think-=dt)<=0){
      a.think=.24+a.seed*.012
      if(!a.swing)a.enemy=fight.acquire(a,order,focus)
      if(a.enemy||order!=='follow')work.clear(a)
      else work.choose(a)
    }
    const scout=r.job==='scout'&&order==='follow'&&!G.danger&&!waiting
    let move=fight.fight(a,dt,order)||work.step(a,dt)
    if(!move){
      if(order==='hold'){
        move={goal:a.anchor,stop:.28,freeze:gap(a.anchor,a.pos)<.4};a.state='Holding'
      }else{
        const goal=route.slot(a,order==='rally'?'close':save.formation,scout)
        const near=gap(goal,a.pos)<1.15
        a.state=G.player.dead?'Waiting':order==='rally'?'Recalled':scout?'Scouting':near?'On watch':'Following'
        move={goal,stop:.57,face:near&&G.player.speed<.2&&Math.sin(G.t*.66+a.seed)>.38?G.p:null}
      }
    }
    walk(G,a,dt,move.goal,move.stop,move.face,group,move.freeze)
    if(a.swim>.5)a.state='Swimming'
  }
  const party={save,school,group,add,release,member,busy,command,change,sync,tick,
    get focus(){return focus},get order(){return order},
    get active(){return group.map(a=>a.row.id)},
    receive:net.receive,leave:net.leave,reset:work.reset,forage:work.receive,claim:work.claim,
    strike:fight.strike,near:fight.near,hurt:fight.hurt,offer:fight.offer,targets:fight.targets}
  const menu=partyMenu(G,party)
  return Object.assign(party,menu)
}
