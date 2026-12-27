import {Vector3} from 'three'
import {clearPath,center,loft} from './ranged.js'
import {swing} from './party-actors.js'
import {arrowStart,react} from './party-motion.js'
import {gap,bearing} from './party-travel.js'
import {nameOf,arms} from './party-rules.js'

const {max,min,abs,sin,cos}=Math
export function battle(G,group){
  const alive=m=>m&&!m.dead&&!m.gone&&!m.pvp&&!m.pet&&!m.ghost&&!m.tamer&&m.state!=='bait'&&m.state!=='calm'&&
    m!==G.tame?.m&&!G.tame?.flying?.some(b=>b.m===m)&&m.kind!==G.save.tameTrail
  const hostile=m=>m.state==='chase'||m.state==='roar'||m.act||m.spot==='siege'
  const inRange=m=>alive(m)&&gap(m.pos,G.p)<24&&abs(m.pos.y-G.p.y)<9
  const origin=a=>a.pos.clone().setY(a.pos.y+1.28)
  function acquire(a,order,focus){
    if(a.row.stance==='peace'||order==='rally'||a.swim>.5||gap(a.pos,G.p)>24)return null
    if(focus&&inRange(focus))return focus
    const guard=a.row.stance==='guard',hunt=a.row.stance==='hunt'
    let best=null,score=Infinity
    for(const m of G.beasts){
      if(!inRange(m)||m.s.flee||m.state==='return')continue
      const near=gap(G.p,m.pos),d=gap(a.pos,m.pos)
      const assist=G.combat.lastHit?.e===m&&G.t-G.combat.lastHit.t<5||m===G.combat.lock&&hostile(m)
      if(!hostile(m)&&!assist&&!(hunt&&!m.boss&&near<14))continue
      if(near>(guard?7:assist?22:16)||order==='hold'&&d>arms[a.row.weapon].range+m.r)continue
      const cost=d+near*.35-(assist?8:0)-(m===a.enemy?2:0)
      if(cost<score){best=m;score=cost}
    }
    return best
  }
  function impact(a,s,echo=false){
    const m=s.e,k=arms[a.row.weapon],special=s.special
    if(!inRange(m)||a.row.stance==='peace'||!a.row.hp)return
    const school=G.party.school,sheet=school.sheet(a.row)
    const hit=(e,power=1)=>{
      if(!alive(e)||a.removed||a.hidden||e!==m&&!hostile(e))return
      if(!a.row.hp||a.row.stance==='peace'||G.party.order==='rally')return
      const n=sheet.damage*power*(echo?.65:1)
      const dealt=G.combat.damage(e,n,{pet:1,source:a.pos,name:nameOf(a.row.id),element:sheet.element,
        slow:special&&k.school==='spear'?2.6:0,stun:special&&k.school==='blade'&&!e.boss?.72:0})
      if(!dealt)return
      // A volley, sweep or delayed second hit only pays once per attack.
      if(!s.credited){
        s.credited=true;school.award(a.row.id,'hit')
        if(sheet.same==='bloom')a.row.hp=min(100,a.row.hp+2)
        if(s.burst){
          G.fx.seal(e.pos,0xffbd74,3.6)
          for(const other of G.beasts){
            if(other!==e&&inRange(other)&&hostile(other)&&other.pos.distanceTo(e.pos)<3.6&&
              clearPath(center(e),center(other)))hit(other,.55)
          }
        }
      }
      G.fx.emit(center(e),echo?0x91ddff:0xffd484,.7,5)
    }
    if(k.school==='bow'){
      const socket=arrowStart(a),from=clearPath(origin(a),socket)?socket:origin(a),to=center(m)
      const velocity=loft(from,to,38)
      G.arrows.shoot({kind:'arrow',from,vel:velocity,hit:e=>hit(e)})
      if(special&&!echo)G.arrows.shoot({kind:'arrow',from,vel:loft(from,to.setY(to.y+.14),31),hit:e=>hit(e,.72)})
      return
    }
    const contact=e=>gap(a.pos,e.pos)<k.range+e.r*.8+.52&&abs(a.pos.y-e.pos.y)<2.6&&clearPath(origin(a),center(e))
    if(contact(m))hit(m,!echo&&special&&k.school==='blade'?1.65:1)
    if(!echo&&special&&k.school==='brawn')for(const e of G.beasts){
      if(e!==m&&inRange(e)&&hostile(e)&&contact(e))hit(e,.72)
    }
  }
  function fight(a,dt,order){
    const m=a.enemy
    if(!inRange(m)||a.row.stance==='peace'||order==='rally'||a.swim>.55){
      a.swing=a.enemy=null;return
    }
    const k=arms[a.row.weapon],ranged=k.school==='bow',hold=order==='hold'
    const d=gap(a.pos,m.pos),reach=k.range+m.r*.77
    const angle=bearing(a.pos,m.pos)
    const ready=d<=reach&&(ranged||abs(a.pos.y-m.pos.y)<2.6)&&clearPath(origin(a),center(m))
    const back=ranged&&d<5+m.r&&!hold&&a.stuck<.3
    if(ready&&!a.swing&&a.cool<=0&&!back&&cos(angle-a.yaw)>.78){
      a.seq=(a.seq+1)%65536
      a.swing=swing(a,a.seq%3===0)
      a.cool=G.party.school.sheet(a.row).delay
      a.swing.twin=a.seq%4===0&&G.party.school.trained(a,'twin')
      a.swing.burst=a.swing.special&&G.party.school.trained(a,'burst')
      if(a.swing.twin)a.swing.m.name=ranged?'Double shot':'Double strike'
      if(a.swing.burst)a.swing.m.name='Shockwave'
    }
    if(a.swing){
      const s=a.swing;s.age+=dt
      if(!s.beat&&s.age>=s.m.contact){s.beat=1;impact(a,s)}
      if(s.twin&&s.beat===1&&s.age>=min(s.m.duration,s.m.contact+.16)){
        s.beat=2;impact(a,s,true)
      }
      if(s.age>=s.m.duration)a.swing=null
    }
    a.guarding=a.row.stance==='guard'&&!a.swing&&d<4
    a.state=a.swing?a.swing.m.name:back?'Evading':a.guarding?'Blocking':'Engaging'
    const radius=ranged?8+m.r:k.range*.76+m.r*.68
    // Attack from separate angles. A bow steps out of melee when crowded.
    const flank=bearing(m.pos,G.p)+[-.83,.83,0][a.index]
    const q=a.goal.copy(m.pos)
    q.x+=sin(flank)*radius;q.z+=cos(flank)*radius
    if(back){q.copy(a.pos);q.x-=sin(angle)*3;q.z-=cos(angle)*3}
    return {goal:q,stop:.32,face:m.pos,freeze:hold||!!a.swing||ready&&!back}
  }
  function hurt(a,n,source){
    if(!a||!a.row.hp||a.hidden)return
    const r=a.row,loss=Math.ceil(n*G.party.school.sheet(r).taken)
    react(a,source||a.enemy?.pos)
    r.hp=max(0,r.hp-loss);a.hit=1;a.healthDelay=7
    G.hud.number(a.pos.clone().add(new Vector3(0,2,0)),loss,'bad',nameOf(r.id))
    if(!r.hp){
      r.rest=35;a.swing=a.enemy=a.work=a.task=null
      G.hud.toast(nameOf(r.id)+' fell · Hold E nearby to help')
    }
    G.persist()
  }
  function revive(a){
    a.row.hp=46;a.row.rest=0;a.healthDelay=4
    G.fx.seal(a.pos,0x86efc8,1.2);G.persist()
  }
  function offer(){
    const a=group.find(b=>!b.hidden&&!b.row.hp&&b.pos.distanceTo(G.p)<2.6)
    if(!a||G.player.mount)return
    const valid=()=>!a.removed&&!a.row.hp&&!a.hidden&&a.pos.distanceTo(G.p)<2.8
    return {label:'Help '+nameOf(a.row.id)+' up',assist:true,hold:1.55,type:'foraging',
      x:a.pos.x,z:a.pos.z,valid,run(){if(valid())revive(a)}}
  }
  function targets(){
    const list=[]
    const add=(a,id)=>{
      if(!a.hidden&&a.row.hp>0)list.push({id:'p'+id,pos:a.pos,vel:a.vel,pet:true,pull:a.row.stance==='guard'?2.5:0})
    }
    for(const a of group)add(a,G.net.pid)
    for(const p of G.net.peers.values())p.travelers?.forEach(a=>add(a,p.id))
    return list
  }
  function strike(m,move,test,at){
    for(const a of group)if(!a.hidden&&a.row.hp&&test(a.pos)&&
      (at||!G.build.war.blocked(center(m),origin(a))))hurt(a,move.dmg*(1+.14*(m.lvl-1))*(m.enraged?1.15:1),m.pos)
  }
  const near=(p,r)=>group.find(a=>!a.hidden&&a.row.hp&&gap(a.pos,p)<r+.34&&p.y>a.pos.y-.2&&p.y<a.pos.y+2.1)
  return {acquire,fight,inRange,hurt,offer,revive,targets,strike,near}
}
