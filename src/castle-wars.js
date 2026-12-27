// The monster authority runs the siege. Wall damage belongs to this round
// only. Send the complete, small damage list so late arrivals catch up.
import * as T from 'three'
import {height,nearby} from './world.js'
import {cameraBlocked,distanceTo} from '../ape/parkour.js'
import {parts,zone} from './construction.js'
import {createGarrison} from './garrison.js'
import {warMap} from './war-map.js'
import {sound} from '../ape/foley.js'
const {sin,cos,atan2,min,max,hypot,abs,ceil,PI}=Math
const durability={bastion:245,gate:165,stonewall:210,parapet:120,wall:100,door:80,window:80,leaded:105,half:60,fence:55,spikes:75}
const waves=[['imp','imp','ghoul'],['ghoul','imp','ghoul','imp'],['brute','ghoul','brute','imp','imp']]
const nightwatch=[['brute','ghoul','ghoul','imp'],['brute','brute','ghoul','ghoul','imp','imp'],['brute','brute','brute','ghoul','ghoul','ghoul','imp','imp']]
const elite=b=>b?.k==='nightfire'
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const point=(p,h=1)=>new T.Vector3(p.x,p.y+h,p.z)
export function createCastleWars(G,B){
  let state=null,local=null,next=0,pulse=0,readyAt=0
  const damage=new Map(),bar=document.createElement('div')
  bar.id='siege';bar.hidden=true;document.getElementById('hud').append(bar)
  const map=warMap(G,B,bar,damage)
  const flag=()=>B.list.get(state?.id)
  const raiders=()=>G.beasts.filter(m=>m.spot==='siege'&&!m.dead&&!m.gone)
  const near=(b,r=55)=>b&&gap(G.p,b)<=r
  const visible=(b,p)=>abs(p.y-b.y)<2.4&&!b.open&&!b.piece.hidden
  const soundAt=b=>{if(near(b,42)){G.fx.dust(point(b),12);sound('impact')}}
  function show(o){
    const terminal=['won','lost','ended'].includes(o.phase)
    const b=B.list.get(o.id)
    if(terminal){
      if(state&&near(b)){
        if(o.phase==='won'&&!G.player.dead){
          const coin=elite(b)?165:90,xp=elite(b)?200:120
          G.coins(coin);G.xp(xp,'maker');G.stat('sieges')
          if(elite(b))G.stat('nightwatch')
          G.hud.banner(elite(b)?'Nightwatch held':'Keep defended',coin+' coins · '+xp+' Maker XP')
        }else G.hud.banner(o.phase==='lost'?'Standard fallen':'Siege ended','Your fort has been restored')
      }
      for(const id of damage.keys()){const q=B.list.get(id);if(q)B.breach(q,false)}
      damage.clear();state=local=null;bar.hidden=true;readyAt=G.t+20
      for(const m of raiders())G.beastsys.drop(m)
      return
    }
    if(!b)return
    if(near(b)&&state?.phase!==o.phase&&o.phase==='fight')G.hud.banner('Wave '+o.wave,elite(b)?'Protect the ember beacon':'Defend the war standard')
    state=o
    let weakest=null,ratio=1
    for(const [id,hp] of o.hits){
      const q=B.list.get(id)
      if(!q||!durability[q.k])continue
      if(!hp&&!q.piece.hidden&&near(q)){
        G.fx.emit(point(q,1.6),0xff9b41,3,21)
        G.hud.toast(parts.get(q.k).name+' breached · Host can repair with E')
      }
      if(hp&&q.piece.hidden&&near(q))G.fx.seal(point(q,.15),0x64e3bb,2)
      if(damage.get(id)!==hp)soundAt(q)
      if(hp/durability[q.k]<ratio){weakest=q;ratio=hp/durability[q.k]}
      B.breach(q,hp===0);damage.set(id,hp)
    }
    bar.hidden=false
    const detail=o.phase==='ready'?'Incoming in '+o.seconds+'s':o.left+' attackers · '+o.seconds+'s'
    let alert=''
    if(weakest){
      const angle=atan2(weakest.x-b.x,b.z-weakest.z)
      const dir=['N','NE','E','SE','S','SW','W','NW'][(8+Math.round(angle*4/PI))%8]
      alert='<span>'+dir+' · '+parts.get(weakest.k).name+' '+(ratio?ceil(ratio*100)+'%':'breached')+'</span>'
    }
    map.draw(b,true)
    bar.classList.toggle('critical',o.hp<=100)
    bar.classList.toggle('elite',elite(b))
    map.label.innerHTML='<div><b>'+(elite(b)?'Nightwatch':'Castle Wars')+'</b> Wave '+o.wave+' / 3 <span>'+detail+'</span></div>'+
      '<div class="siegeMeter"><i style="width:'+o.hp/3+'%"></i></div><small>'+alert+(elite(b)?'Beacon ':'Standard ')+o.hp+' / 300 · '+Math.round(gap(G.p,b))+' m away</small>'
  }
  function publish(phase=local.phase){
    const a=local
    G.world.op({k:'siege',id:a.id,wave:a.wave,phase,hp:a.hp,seconds:max(0,ceil(a.timer)),left:raiders().length,hits:[...damage]})
    next=G.t+.75
  }
  function start(b){
    if(!G.net.auth||state||G.t<readyAt||G.player.dead||!near(b,3)||!B.list.has(b.id))return
    if(abs(b.y-height(b.x,b.z))>2)return G.hud.toast('Place the '+(elite(b)?'beacon':'standard')+' near ground level')
    local={id:b.id,wave:1,hp:300,phase:'ready',timer:8}
    publish()
    G.hud.banner(elite(b)?'Nightwatch':'Castle Wars',elite(b)?'Hold the beacon through three elite waves':'Defend the standard through three waves')
  }
  let confirmUntil=0
  function offer(b){
    const mode=elite(b)?'Nightwatch':'Castle Wars'
    if(state){
      if(!G.net.auth||state.id!==b.id)return [elite(flag())?'Defend the ember beacon':'Defend the active standard',()=>G.hud.toast('Defeat the attackers before time runs out')]
      return [confirmUntil>G.t?'Confirm retreat · No reward':'Withdraw from '+mode,()=>{
        if(!local)return
        if(confirmUntil>G.t)publish('ended')
        else {confirmUntil=G.t+3;G.hud.toast('Press E again within 3s to end the siege')}
      }]
    }
    if(!G.net.auth)return [mode+' · Only the host can start · Shift+B for PvP',()=>G.hud.toast('Ask the host to start a siege')]
    if(G.t<readyAt)return ['Regroup · '+ceil(readyAt-G.t)+'s',()=>{}]
    return [elite(b)?'Start Nightwatch · 3 elite waves · Shift+B for PvP':'Start Castle Wars · 3 waves · Shift+B for PvP',()=>start(b)]
  }
  function wave(b){
    const kinds=(elite(b)?nightwatch:waves)[local.wave-1].slice()
    for(let i=1;i<G.players().length;i++)kinds.push('ghoul')
    for(const [i,kind] of kinds.entries()){
      let made=false
      for(let j=0;j<24;j++){
        const a=i*2*PI/kinds.length+local.wave*1.12+j*.29,d=15+(j%4)*2
        const x=b.x+sin(a)*d,z=b.z+cos(a)*d,y=height(x,z)
        if(zone(x,z)||y<-.4||abs(y-b.y)>5||nearby(x,z,2).some(s=>distanceTo(s,x,z)<1))continue
        G.beastsys.spawn(kind,x,z,{spot:'siege',summoned:'siege',yaw:a+PI,lvl:1})
        made=true;break
      }
      if(!made){G.hud.toast('The siege needs more open ground');publish('ended');return}
    }
    local.timer=105;local.phase='fight';publish()
  }
  const garrison=createGarrison(G,B,{raiders,repair(){
    if(!local||local.phase!=='fight')return
    let weakest,ratio=1
    for(const [id,hp] of damage){
      const b=B.list.get(id)
      if(b&&hp/durability[b.k]<ratio){weakest=b;ratio=hp/durability[b.k]}
    }
    if(!weakest)return
    damage.set(weakest.id,min(durability[weakest.k],damage.get(weakest.id)+12))
    publish()
    return weakest
  }})
  function tick(dt){
    garrison.tick(dt,state)
    if(state)map.draw(flag())
    if(G.net.auth&&state&&!local){
      // A successor may take over before the first monster snapshot arrives.
      // End cleanly instead of treating an empty list as a cleared wave.
      local={...state,timer:0};publish('ended')
    }
    if(local&&!G.net.auth)local=null
    if(G.net.auth&&local){
      const b=flag()
      local.timer-=dt
      if(!b||!local.hp||!G.players().some(p=>!p.dead&&gap(p.pos,b)<55))publish('lost')
      else if(local.phase==='fight'&&!raiders().length){
        if(local.wave===3)publish('won')
        else {local.wave++;local.phase='ready';local.timer=9;publish()}
      }else if(local.timer<=0){
        if(local.phase==='ready')wave(b)
        else publish('lost')
      }else if(G.t>=next)publish()
    }
    if(G.net.auth&&G.t>=pulse&&B.list.size){
      pulse=G.t+.25
      for(const m of G.beasts){
        if(m.dead||m.gone||m.s.flee||m.nextSpike>G.t||['bait','calm'].includes(m.state))continue
        for(const s of nearby(m.pos.x,m.pos.z,m.r+1)){
          const q=B.list.get(s.built)
          if(q?.k!=='spikes'||!visible(q,m.pos)||distanceTo(s,m.pos.x,m.pos.z)>m.r*.62+.21)continue
          m.nextSpike=G.t+1.35
          G.combat.damage(m,12,{name:'Spikes',dot:true,slow:.7});break
        }
      }
    }
  }
  // Raid parties push toward the banner and strike the first barrier across
  // their path. The ordinary attack animation drives the actual hit frame.
  function advance(m,dt,begin){
    const b=flag()
    if(!b||!local||m.spot!=='siege')return false
    const p=m.pos,yaw=atan2(b.x-p.x,b.z-p.z),x=sin(yaw),z=cos(yaw)
    let target=b,dist=gap(p,b)
    for(const s of nearby(p.x,p.z,3)){
      const q=B.list.get(s.built)
      if(!q||!durability[q.k]||!visible(q,p))continue
      const d=distanceTo(s,p.x,p.z)
      if(d<dist&&d<m.r+.85&&distanceTo(s,p.x+x*.65,p.z+z*.65)<d){target=q;dist=d}
    }
    m.yaw=yaw;m.speed=0;m.state='chase';m.wait-=dt
    const contact=target===b?1.5+m.r:m.r*.65+.52
    if(dist>contact){
      m.speed=m.s.speed*(m.slow>G.t?.45:.82)
      p.x+=x*m.speed*dt;p.z+=z*m.speed*dt
    }else if(m.wait<=0){
      begin(m,0,target.x,target.z,yaw,true)
      m.act.structure=target.id
    }
    return true
  }
  function strike(m,id){
    if(!local||!G.net.auth)return
    const q=B.list.get(id),n=m.kind==='brute'?44:m.kind==='ghoul'?22:14
    if(!q||!visible(q,m.pos))return
    if(q===flag()){
      if(gap(m.pos,q)>m.r+2.1)return
      local.hp=max(0,local.hp-n)
      soundAt(q)
    }else{
      if(!q.solids.some(s=>distanceTo(s,m.pos.x,m.pos.z)<m.r+1))return
      if(!damage.has(id)&&damage.size>=96)return
      damage.set(id,max(0,(damage.get(id)??durability[q.k])-n))
      // show() reads the last displayed health to play remote impacts.
      soundAt(q)
    }
    if(near(q))G.hud.number(point(q,2.3),n,'bad')
    if(local.hp)publish()
  }
  function repair(){
    if(!state||!G.net.auth)return
    for(const [id,hp] of damage){
      const q=B.list.get(id)
      if(!q||!near(q,2.5)||abs(q.y-G.p.y)>2||hp>=durability[q.k])continue
      const stone=!!parts.get(q.k).cost.stone,cost=stone?{stone:1}:{wood:1}
      return {s:-.85,assist:true,label:'Repair '+parts.get(q.k).name+' · '+hp+'/'+durability[q.k]+' · 1 '+(stone?'stone':'timber'),run(){
        if(!local||!B.list.has(id))return
        if(!G.can(cost))return G.hud.toast('Need '+(stone?'stone':'timber'))
        G.pay(cost);damage.set(id,min(durability[q.k],damage.get(id)+60));soundAt(q);publish()
      }}
    }
  }
  const sample=new T.Vector3(),nearbySolids=[]
  function blocked(from,to){
    if(!B.list.size)return false
    const n=max(1,ceil(from.distanceTo(to)/.16))
    const candidates=nearby(from.x,from.z,from.distanceTo(to)+1,nearbySolids)
    for(const s of candidates)if(s.built&&durability[B.list.get(s.built)?.k]){
      for(let i=0;i<=n;i++)if(cameraBlocked(s,sample.lerpVectors(from,to,i/n),height))return true
    }
    return false
  }
  function reset(){
    garrison.reset()
    if(state)show({id:state.id,phase:'ended'})
    if(G.net.auth)for(const m of raiders())G.beastsys.drop(m)
  }
  return {tick,show,offer,advance,strike,repair,blocked,reset,get active(){return !!state},
    protected:q=>q.id===state?.id||damage.has(q.id)}
}
