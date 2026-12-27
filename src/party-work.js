import {Vector3} from 'three'
import {chests} from './town.js'
import {height} from './world.js'
import {clearPath} from './ranged.js'
import {plantsNear,taken,covered,pick_} from './flora.js'
import {beds,eligible,advanceGarden,atGarden} from './garden-rules.js'
import {gap} from './party-travel.js'
import {nameOf} from './party-rules.js'
import {items} from './items.js'

export function fieldJobs(G,group){
  let ticket=0
  const pending=new Map(),found=new Set(),skip=new Map()
  const atBeds=()=>atGarden(G.p.x,G.p.y,G.p.z)
  const reserved=key=>skip.has(key)||group.some(b=>b.task?.key===key)
  function farm(a){
    if(!atBeds())return
    const g=advanceGarden(G.world)
    for(const op of ['pick','sow','water']){
      let best,dist=Infinity
      for(const [i,b] of g.beds.entries()){
        const key='bed'+i,q=beds[i],d=gap(a.pos,q)
        // Rotate the three starting crops. Never replace a growing crop.
        const k=((b.last??i)+1)%3
        if(!reserved(key)&&eligible(g,op,i,k)&&d<dist){
          dist=d;best={key,q,op,i,k,motion:'foraging',label:{pick:'Picking',sow:'Sowing',water:'Watering'}[op]}
        }
      }
      if(best)return best
    }
  }
  function gather(a){
    let best,score=Infinity
    for(const q of plantsNear(G.p.x,G.p.z,9,G.flora.variants)){
      if(reserved(q.id)||pending.has(q.id)||Math.abs(q.y-G.p.y)>3||q.y<-.65||
         G.player.work&&gap(G.player.work,q)<.45)continue
      const cost=gap(q,a.pos)+gap(q,G.p)*.35+(q.kind==='tuft'?4:0)
      if(cost<score){
        score=cost
        best={key:q.id,q,motion:({rock:'construction',log:'chop'})[q.kind]||'foraging',label:items[pick_[q.kind]].name}
      }
    }
    return best
  }
  function scout(a,range=30){
    let best,dist=range
    for(const c of chests){
      const d=gap(c,G.p)
      if(d<dist&&!G.world.chests[c.id]&&!reserved(c.id)&&!found.has(c.id)){
        best={key:c.id,q:c,scout:true,label:'Treasure'};dist=d
      }
    }
    if(!best)return
    found.add(best.key)
    G.party.school.award(a.row.id,'scout',best.key)
    const {x,z}=best.q
    G.hud.ping(x,z,nameOf(a.row.id)+' · Chest')
    G.hud.toast(nameOf(a.row.id)+' spotted a chest · '+Math.round(dist)+' m')
    return {...best,until:G.t+10,range}
  }
  function valid(t){
    if(!t)return false
    if(t.scout)return G.t<t.until&&!G.world.chests[t.key]&&gap(t.q,G.p)<t.range+2
    if(t.op)return atBeds()&&eligible(G.world.garden,t.op,t.i,t.k)
    return !taken.has(t.key)&&!covered.has(t.key)&&gap(t.q,G.p)<11&&!pending.has(t.key)
  }
  function pay(q,manual=false,perfect=false,worker){
    G.survival.collect(q,perfect,true)
    if(worker)G.party.school.award(worker,'gather',pick_[q.kind])
    if(!manual)G.fx.emit(new Vector3(q.x,height(q.x,q.z)+.4,q.z),0xb5df87,.8,7)
  }
  function receive(m){
    const id=m.o?.id,entry=pending.get(id)
    if(!entry||m.ticket!==entry.ticket)return
    pending.delete(id)
    if(!m.ok)return
    G.world.receive(m.o)
    pay(entry.q,entry.manual,entry.perfect,entry.worker)
  }
  // A player and a companion may reach the same node on different clients.
  // Both wait for the same room decision, retaining the player's timed bonus.
  function claim(q,manual=false,perfect=false,worker){
    if(taken.has(q.id)||covered.has(q.id))return
    const o={k:'take',id:q.id,x:Math.round(q.x),z:Math.round(q.z)}
    if(!G.net.code){if(G.world.op(o))pay(q,manual,perfect,worker);return}
    for(const [id,entry] of pending)if(entry.until<G.t)pending.delete(id)
    if(!G.net.online||pending.has(q.id))return
    pending.set(q.id,{q,manual,perfect,worker,ticket:++ticket,until:G.t+7})
    G.net.send('forage',{...o,ticket})
  }
  function finish(t,a){
    if(!valid(t))return
    if(t.op)G.garden.assist(t.op,t.i,t.k,r=>G.party.school.award(a.row.id,r.op,r.id))
    else claim(t.q,false,false,a.row.id)
  }
  function clear(a){a.task=a.work=null}
  function choose(a){
    for(const [id,entry] of pending)if(entry.until<G.t)pending.delete(id)
    for(const [id,until] of skip)if(until<G.t)skip.delete(id)
    if(a.task||a.workDelay>G.t||G.danger||G.player.mount||G.ui.modal)return
    const {job}=a.row
    const sense=G.party.school.trained(a,'sense')
    if(sense&&job!=='scout')scout(a,20)
    if(job!=='scout'&&G.player.speed>4.3)return
    a.task=job==='gather'?gather(a):job==='farm'?farm(a):job==='scout'?scout(a,sense?50:30):null
    if(a.task&&!a.task.scout)a.task.deadline=G.t+8
    a.workDelay=G.t+.9
  }
  function step(a,dt){
    const t=a.task
    if(!t)return
    if(!valid(t)||G.danger||G.player.mount||G.ui.modal){clear(a);return}
    if(a.stuck>1.6||G.t>t.deadline){
      skip.set(t.key,G.t+15);clear(a);return
    }
    const d=gap(a.pos,t.q)
    if(t.scout){
      if(gap(G.p,t.q)>14)return
      if(d<=2&&t.until-G.t>2){G.fx.seal(a.pos,0xffd98a,1.2);t.until=G.t+2}
      a.state='Chest'
      return {goal:t.q,stop:1.55,face:t.q}
    }
    a.state=t.label
    const y=height(t.q.x,t.q.z)
    if(!a.air&&d<1.68&&Math.abs(a.pos.y-y)<1.75){
      if(!a.work&&!clearPath(new Vector3(a.pos.x,a.pos.y+1.25,a.pos.z),new Vector3(t.q.x,Math.max(1,y+1.25),t.q.z))){
        skip.set(t.key,G.t+10);clear(a);return
      }
      a.work??={phase:.01,motion:t.motion}
      a.work.phase+=dt*G.party.school.sheet(a.row).speed/(t.motion==='foraging'?1.55:2.2)
      if(a.work.phase>=.83){
        finish(t,a);clear(a)
        a.workDelay=G.t+(t.op?1.25:3.6)+.08*a.seed
      }
    }else a.work=null
    return {goal:t.q,stop:1.08,face:t.q,freeze:!!a.work}
  }
  return {step,clear,choose,claim,receive,reset:()=>pending.clear()}
}
