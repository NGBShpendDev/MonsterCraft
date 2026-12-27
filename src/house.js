import * as T from 'three'
import {household} from './home-life.js'
import {loft} from './arrows.js'
import {items} from './items.js'
import {deck,parts,tall} from './construction.js'
import {nearby,height} from './world.js'
import {cameraBlocked,distanceTo} from '../ape/parkour.js'
import {sound} from '../ape/foley.js'
const {abs,max,min,sin,cos,hypot,ceil}=Math
const vector=(x,y,z)=>new T.Vector3(x,y,z)
export function createHouse(G,B){
  const toast=t=>G.hud.toast(t)
  function comfort(s){
    const kinds=new Set()
    let floor=false,roof=false,walls=0
    for(const p of B.list.values()){
      if(p.piece.hidden||hypot(p.x-s.x,p.z-s.z)>4.4)continue
      const above=abs(p.x-s.x)<=1.52&&abs(p.z-s.z)<=1.52
      if(above&&p.y-s.y>1.9&&p.y-s.y<4.6&&['roof','ridge','patina','cupola','floor'].includes(p.k))roof=true
      if(abs(p.y-s.y)>.45)continue
      if(above&&deck(p))floor=true
      if(tall.has(p.k))walls++
      if(parts.get(p.k)?.cat==='Decor')kinds.add(p.k)
    }
    return floor&&roof&&walls>=2?min(4,1+kinds.size):0
  }
  const spawn=b=>({x:b.x,z:b.z,y:b.y+.59,yaw:-b.yaw,bed:b.id})
  function syncBed(){
    const id=G.save.spawn?.bed
    if(!id)return
    const bed=B.list.get(id)
    G.save.spawn=bed?.k==='bed'?spawn(bed):null
  }
  function rest(s){
    const b=B.list.get(s.built)
    if(!b)return
    G.save.spawn=spawn(b);G.persist()
    const n=comfort(s)
    if(n&&!G.danger&&!B.war.active){
      G.stats.mana=G.stats.maxMana
      const seconds=45*n+household(B,b).bonus
      G.buffs.stam=max(G.buffs.stam||0,G.t+seconds)
      toast('Home set · Mana restored · Breath for '+seconds+'s')
    }else toast(n?'Home set · Rest after the battle':'Home set · Add a floor, walls and roof for comfort')
    if(G.night>.4&&!B.war.active&&!G.danger){
      if(G.net.others()){G.net.send('sleep',{});G.net.sleepy(G.net.pid)}
      else G.sleep()
    }
  }
  const meal=()=>['stew','chowder','steak','grilled','skewer'].find(k=>G.count(k))
  function dine(s){
    const food=meal()
    if(!food)return toast('Cook meat or fish at a campfire first')
    if(!G.eat(food))return
    const duration=45+30*comfort(s)
    G.stats.stamina=G.stats.maxStamina
    G.buffs.guard=max(G.buffs.guard||0,G.t+duration)
    toast('Full stamina · 25% damage reduction for '+duration+'s')
  }
  function gate(b){
    if(b.piece.hidden)return toast('The gate has been breached')
    if(b.open){
      const frame={x:b.x,z:b.z,c:cos(b.yaw),s:sin(b.yaw),w:1.03,d:.19}
      if(G.players().some(a=>abs(a.pos.y-b.y)<2.2&&distanceTo(frame,a.pos.x,a.pos.z)<.52))return toast('Clear the gateway first')
    }
    G.world.op({k:'gate',id:b.id,open:!b.open})
    sound('gate')
  }
  // Only the operator spends arrows or applies damage. The other players
  // see the same bolt and the station's reload indicator.
  function launch(b,from,vel,show){
    b.reload=G.t+4
    b.piece.m.makeRotationY(Math.atan2(vel.x,vel.z)).setPosition(b.x,b.y,b.z)
    if(hypot(G.p.x-b.x,G.p.z-b.z)<48){sound('impact');G.fx.dust(from,6)}
    G.arrows.shoot({from,vel,kind:'arrow-iron',great:true,tint:0xffca6a,show,
      hit:show?undefined:(m,a,at)=>{if(!m.pvp){G.combat.damage(m,90,{dot:true,name:'Ballista',stun:.7});G.fx.emit(at,0xffca6a,1.6,12)}}})
  }
  function ghostBolt(id,velocity){
    const b=B.list.get(id)
    if(b?.k!=='ballista'||!Array.isArray(velocity)||velocity.length!==3||!velocity.every(Number.isFinite))return
    const vel=vector(...velocity)
    if(vel.lengthSq()>56*56||!vel.lengthSq())return
    launch(b,vector(b.x,b.y+1.59,b.z),vel,true)
  }
  // Optional host-controlled guard fire. Reserve no inventory. A shot spends
  // two arrows only once a live raider has a clear trajectory.
  const sentries=new Map()
  let scan=0
  function watch(){
    if(!sentries.size)return
    if(!G.net.auth||G.player.dead||!B.war.active){sentries.clear();return}
    if(G.t<scan)return
    scan=G.t+.5
    for(const [b,left] of sentries){
      if(B.list.get(b.id)!==b||b.piece.hidden){sentries.delete(b);continue}
      if(G.t<b.reload)continue
      if(G.count('arrow')<2){sentries.clear();toast('Sentries stopped · Out of arrows');return}
      if(!fire(b,true))continue
      if(left>1)sentries.set(b,left-1)
      else {sentries.delete(b);toast('Ballista volley complete')}
    }
  }
  function toggleGuard(b){
    if(sentries.delete(b))return toast('Sentry stopped')
    if(!G.net.auth||!B.war.active||G.player.dead)return
    if(sentries.size>=2)return toast('Two sentries already armed')
    if(G.count('arrow')<2)return toast('Need two arrows per bolt')
    sentries.set(b,3);toast('Guarding · Up to 3 bolts · 2 arrows each')
  }
  function fire(b,guard=false){
    if(G.t<b.reload)return toast('Reloading')
    if(G.count('arrow')<2)return toast('Craft two basic arrows with J')
    const from=vector(b.x,b.y+1.59,b.z)
    const targets=G.beasts.filter(m=>(!guard||m.spot==='siege')&&!m.dead&&!m.gone&&!m.s.flee&&!['calm','bait'].includes(m.state)&&from.distanceTo(m.pos)<=32)
    targets.sort((a,c)=>a.pos.distanceToSquared(from)-c.pos.distanceToSquared(from))
    const sample=vector(),solids=nearby(from.x,from.z,34)
    for(const e of targets){
      const to=e.pos.clone();to.y+=e.h*.56
      const vel=loft(from,to,51),duration=max(.02,from.distanceTo(to)/51)
      let clear=true
      for(let t=0;t<duration;t+=.006){
        sample.copy(from).addScaledVector(vel,t);sample.y-=6.5*t*t
        if(sample.y<height(sample.x,sample.z)||solids.some(s=>!s.person&&s.built!==b.id&&cameraBlocked(s,sample,height))){clear=false;break}
      }
      if(!clear)continue
      G.pay({arrow:2})
      launch(b,from,vel,false)
      G.net.send('act',{s:'ballista',i:0,station:b.id,velocity:vel.toArray()})
      return true
    }
    if(!guard)toast('No clear shot · Find a hostile within 32 m')
  }
  function offer(s){
    const b=B.list.get(s.built)
    if(!b||b.piece.hidden)return
    if(parts.get(b.k)?.cat==='Games')return G.home.offer(b)
    switch(s.kind){
      case 'gate':return [b.open?'Lower gate':'Raise gate',()=>gate(b)]
      case 'bed':return [(G.night>.4&&!B.war.active&&!G.danger?'Sleep':'Set home')+' · Comfort '+comfort(s)+'/4',()=>rest(s)]
      case 'table':return [meal()?'Serve '+items[meal()].name+' · Comfort '+comfort(s)+'/4':'Table · Needs a cooked meal',()=>dine(s)]
      case 'ballista':{
        const canGuard=G.net.auth&&B.war.active
        const hint=!canGuard?'':sentries.has(b)?' · Shift+E stop sentry ('+sentries.get(b)+')':' · Shift+E guard ×3'
        const text=G.t<b.reload?'Reloading · '+ceil(b.reload-G.t)+'s':'Fire ballista · 2 arrows'
        return [text+hint,()=>canGuard&&G.input.down('sprint')?toggleGuard(b):fire(b)]
      }
      case 'standard':return B.war.offer(b)
    }
  }
  return {offer,syncBed,comfort,ghostBolt,watch}
}
