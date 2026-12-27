// Render locally controlled party members and remote, visual-only replicas.
import {MathUtils,Vector3} from 'three'
import {createHero} from '../ape/hero.js'
import {load} from '../ape/scene.js'
import {baseMove,poseOf,tint} from '../ape/styles.js'
import {arms,validParty} from './party-rules.js'
import {packKit,unpackKit} from './party-equipment.js'
import {walker,gap} from './party-travel.js'
import {arrowStart,cue,cues,intent,partyEffects} from './party-motion.js'
const {min,max,sin,cos,atan2}=Math
export function outfit(row,kit={}){
  const school=arms[row.weapon].school,bow=school==='bow'
  const weapon=kit.weapon||row.weapon
  return {meebit:row.id,companion:true,gear:kit,armour:true,hand:bow?'bow':'melee',school,weapon:bow?'fists':weapon,bow:bow?weapon:''}
}
export function swing(a,special){
  const {school,skill}=arms[a.row.weapon],i=special?skill:0,m=baseMove(school,i)
  // Pin uses the original cooldown and hit frame. Keep the spear in the
  // hands throughout the thrust instead of playing the player's Hurl.
  if(school==='spear'&&special)Object.assign(m,{form:'thrust',name:'Pin',shot:undefined})
  if(school==='brawn'&&special)m.name='Sweep'
  if(school==='bow')Object.assign(m,{contact:.58,duration:.94})
  if(school==='bow'&&special)m.name='Volley'
  m.color=tint(school)
  const dir=new Vector3(sin(a.yaw),0,cos(a.yaw))
  return {m,school,i,special,age:0,id:poseOf(school,m),chain:a.seq%2,plain:true,dir,beats:[m.contact],
    ticket:{},center:a.pos.clone(),travel:0,offset:0,beat:0,e:a.enemy}
}
export function actor(G,row,index){
  const a={...walker(),row,index,seed:(row.id%41)*.13,goal:new Vector3(),seq:0,cool:.32+index*.3,
    think:index*.12,workDelay:0,healthDelay:0,state:'Following',weapon:row.weapon}
  const kit=G.party.member(row.id)===row?G.party.school.equipment(row.id):{}
  a.bits=packKit(kit)
  createHero(load,outfit(row,kit)).then(h=>{
    if(a.removed){h.dispose();return}
    a.hero=h;h.root.name='Traveling Meeb #'+row.id
    h.root.scale.setScalar(.87+(row.id%5)*.012)
    h.root.visible=false;G.scene.add(h.root)
  }).catch(e=>console.warn('Party figure unavailable',e))
  return a
}
export function remove(a){
  a.removed=true;a.effects?.dispose();a.hero?.dispose()
}
export function pose(G,a,dt){
  const h=a.hero
  if(!h)return
  const bits=a.remoteBits??packKit(G.party.school.equipment(a.row.id))
  if(bits!==a.bits||a.weapon!==a.row.weapon||h.held.school!==arms[a.row.weapon].school){
    h.equip(outfit(a.row,unpackKit(bits)));a.weapon=a.row.weapon;a.bits=bits
  }
  const R=h.root
  R.visible=!a.hidden&&gap(a.pos,G.p)<105&&(gap(a.pos,G.camera.position)>1.3||G.camera.position.y-a.pos.y>3.3)
  if(!R.visible){a.effects?.clear();return}
  R.position.copy(a.pos);R.rotation.y=a.yaw
  const swing=a.swing,swim=a.swim,pace=a.speed
  const draw=swing&&swing.age<swing.m.contact?MathUtils.smoothstep(swing.age,0,swing.m.contact*.91):0
  const side=atan2(a.vel.x,a.vel.z)-a.yaw
  const job=intent(a,dt)
  const run=job.activity||swing||a.work||a.enemy||swim>.1?0:MathUtils.smoothstep(pace,4,8)
  a.hit=max(0,a.hit-dt*3)
  h.update(dt,G.t+a.seed,{
    ...job,speed:pace,turnRate:a.turn,hit:a.hit,downed:a.row.hp<=0,locked:!!a.enemy||!!swing,
    moveX:sin(side),moveZ:cos(side),style:h.held.school,technique:swing,
    bow:h.held.hand==='bow'?{aim:!!swing,nocked:draw>0,draw,arrow:'arrow',pitch:a.pitch}:null,
    wild:{idle:pace<.12?1:0,run,swim,depth:swim*1.4,vertical:0,stow:swim>.35,look:.3*sin(G.t+a.seed),
      dive:0,rain:G.rain,cameraDip:0,reach:0}
  })
  a.effects??=partyEffects(G,a)
  a.effects.tick(dt,job)
}
const motions=['','attack','foraging','construction','chop']
const round=x=>Math.round(x*100)/100
export function pack(a){
  const p=a.pos,s=a.swing,w=a.work
  const row=[a.row.id,a.row.weapon,round(p.x),round(p.y),round(p.z),round(a.yaw),round(a.speed),
    Math.ceil(a.row.hp),s?1:w?motions.indexOf(w.motion):0,round(s?min(1,s.age/s.m.duration):w?.phase||a.parkour?.u||0),
    round(a.swim),s?.special?1:0,a.seq,cues.indexOf(cue(a)),round(a.pitch||0),round(a.hurtSide||0),round(a.hurtFront??1)]
  if(a.bits)row.push(a.bits)
  return row
}
export function replicas(G){
  let next=0,sent=false
  function receive(q,rows){
    if(!validParty(rows))return
    const group=q.travelers??=new Map()
    for(const [id,a] of group)if(!rows.some(r=>r[0]===id)){remove(a);group.delete(id)}
    for(const [id,weapon,x,y,z,yaw,speed,hp,mode,phase,swim,special,seq,act=0,pitch=0,side=0,front=1,bits=0] of rows){
      let a=group.get(id)
      if(!a){a=actor(G,{id,weapon,hp},group.size);a.pos.set(x,y,z);group.set(id,a)}
      if(a.row.hp>hp){a.hit=1;a.hurtSide=side;a.hurtFront=front}
      a.remoteBits=bits
      a.remote=cues[act];a.remotePitch=pitch
      a.row.hp=hp;a.row.weapon=weapon;a.speed=speed;a.swim=swim;a.time=G.t
      a.parkour=a.remote==='vault'?{kind:'vault',u:phase,age:phase*.56,speed,
        fx:sin(yaw),fz:cos(yaw),face:yaw,ax:x+sin(yaw)*(1.5-phase*3),
        az:z+cos(yaw)*(1.5-phase*3),top:y+1-3.5*phase*(1-phase),depth:.78}:null
      a.goal.set(x,y,z);a.face=yaw
      if(gap(a.pos,a.goal)>9)a.pos.copy(a.goal)
      a.work=mode>=2?{motion:motions[mode],phase}:null
      if(mode===1&&(!a.swing||a.seq!==seq)){
        a.seq=seq;a.swing=swing(a,!!special);a.swing.age=phase*a.swing.m.duration
        a.swing.dir.set(sin(yaw),0,cos(yaw))
      }else if(mode!==1)a.swing=null
    }
  }
  function tick(dt,group){
    if(!G.net.online)return
    next-=dt
    if(next<=0){
      next=.12
      const l=group.filter(a=>!a.hidden).map(pack)
      if(l.length||sent)G.net.send('travelers',{l})
      sent=!!l.length
    }
    for(const q of G.net.peers.values())for(const a of q.travelers?.values()||[]){
      a.hidden=G.rooms.active||G.t-a.time>2
      const mix=1-Math.exp(-dt*16)
      a.vel.subVectors(a.goal,a.pos).multiplyScalar(10);a.pos.lerp(a.goal,mix)
      a.yaw+=atan2(sin(a.face-a.yaw),cos(a.face-a.yaw))*mix
      if(a.swing){
        const s=a.swing;s.age=min(s.m.duration,s.age+dt)
        if(s.age>=s.m.contact&&a.shot!==a.seq&&s.school==='bow'){
          a.shot=a.seq
          const from=arrowStart(a),p=a.remotePitch||0
          const vel=s.dir.clone().multiplyScalar(cos(p)*38).setY(sin(p)*38)
          G.arrows.shoot({kind:'arrow',from,vel,show:true,arrival:.36})
          if(s.special)G.arrows.shoot({kind:'arrow',from,vel:vel.clone().multiplyScalar(.82).add(new Vector3(0,.78,0)),show:true,arrival:.44})
        }
      }
      pose(G,a,dt)
    }
  }
  function leave(q){q.travelers?.forEach(remove);q.travelers?.clear()}
  return {tick,leave,receive}
}
