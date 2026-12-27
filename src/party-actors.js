// Render locally controlled party members and remote, visual-only replicas.
import {MathUtils,Vector3} from 'three'
import {createHero} from '../ape/hero.js'
import {load} from '../ape/scene.js'
import {baseMove,poseOf,tint} from '../ape/styles.js'
import {arms,validParty} from './party-rules.js'
import {walker,gap} from './party-travel.js'
import {loft} from './ranged.js'
const {min,max,sin,cos,atan2}=Math
export function outfit(row){
  const school=arms[row.weapon].school,bow=school==='bow'
  return {meebit:row.id,companion:true,hand:bow?'bow':'melee',school,weapon:bow?'fists':row.weapon,bow:bow?row.weapon:''}
}
export function swing(a,special){
  const {school,skill}=arms[a.row.weapon],i=special?skill:0,m=baseMove(school,i)
  if(school==='bow')Object.assign(m,{contact:.58,duration:.94})
  m.color=tint(school)
  const dir=new Vector3(sin(a.yaw),0,cos(a.yaw))
  return {m,school,i,special,age:0,id:poseOf(school,m),chain:a.seq%2,plain:true,dir,beats:[m.contact],
    ticket:{},center:a.pos.clone(),travel:0,offset:0,beat:0,e:a.enemy}
}
export function actor(G,row,index){
  const a={...walker(),row,index,seed:(row.id%41)*.13,goal:new Vector3(),seq:0,cool:.32+index*.3,
    think:index*.12,workDelay:0,healthDelay:0,state:'Following',weapon:row.weapon}
  createHero(load,outfit(row)).then(h=>{
    if(a.removed){h.dispose();return}
    a.hero=h;h.root.name='Traveling Meeb #'+row.id
    h.root.scale.setScalar(.87+(row.id%5)*.012)
    h.root.visible=false;G.scene.add(h.root)
  }).catch(e=>console.warn('Party figure unavailable',e))
  return a
}
export function remove(a){
  a.removed=true;a.hero?.dispose()
}
export function pose(G,a,dt){
  const h=a.hero
  if(!h)return
  if(a.weapon!==a.row.weapon||h.held.school!==arms[a.row.weapon].school){
    h.equip(outfit(a.row));a.weapon=a.row.weapon
  }
  const R=h.root
  R.visible=!a.hidden&&gap(a.pos,G.p)<105&&(gap(a.pos,G.camera.position)>1.3||G.camera.position.y-a.pos.y>3.3)
  if(!R.visible)return
  R.position.copy(a.pos);R.rotation.y=a.yaw
  const swing=a.swing,work=a.work,swim=a.swim,pace=a.speed
  const draw=swing&&swing.age<swing.m.contact?swing.age/swing.m.contact:0
  const side=atan2(a.vel.x,a.vel.z)-a.yaw,run=MathUtils.smoothstep(pace,4,8)
  a.hit=max(0,a.hit-dt*3)
  h.update(dt,G.t+a.seed,{
    speed:pace,turnRate:a.turn,hit:a.hit,downed:a.row.hp<=0,guarded:a.guarding,locked:!!a.enemy,
    moveX:sin(side),moveZ:cos(side),airborne:a.air,vertical:a.dy||0,style:h.held.school,
    technique:swing,work:work?.phase||0,workType:work?.motion,
    bow:h.held.hand==='bow'?{aim:!!swing,nocked:draw>0,draw,arrow:'arrow',pitch:0}:null,
    wild:{idle:pace<.12?1:0,run,swim,depth:swim*1.4,vertical:0,stow:swim>.35,look:.3*sin(G.t+a.seed),
      dive:0,rain:G.rain,cameraDip:0,reach:0}
  })
}
const motions=['','attack','foraging','construction','chop']
const round=x=>Math.round(x*100)/100
function pack(a){
  const p=a.pos,s=a.swing,w=a.work
  return [a.row.id,a.row.weapon,round(p.x),round(p.y),round(p.z),round(a.yaw),round(a.speed),
    Math.ceil(a.row.hp),s?1:w?motions.indexOf(w.motion):0,round(s?min(1,s.age/s.m.duration):w?.phase||0),
    round(a.swim),s?.special?1:0,a.seq]
}
export function replicas(G){
  let next=0,sent=false
  function receive(q,rows){
    if(!validParty(rows))return
    const group=q.travelers??=new Map()
    for(const [id,a] of group)if(!rows.some(r=>r[0]===id)){remove(a);group.delete(id)}
    for(const [id,weapon,x,y,z,yaw,speed,hp,mode,phase,swim,special,seq] of rows){
      let a=group.get(id)
      if(!a){a=actor(G,{id,weapon,hp},group.size);a.pos.set(x,y,z);group.set(id,a)}
      a.row.hp=hp;a.row.weapon=weapon;a.speed=speed;a.swim=swim;a.time=G.t
      a.goal.set(x,y,z);a.face=yaw
      if(gap(a.pos,a.goal)>9)a.pos.copy(a.goal)
      a.work=mode>=2?{motion:motions[mode],phase}:null
      if(mode===1&&(!a.swing||a.seq!==seq)){
        a.seq=seq;a.swing=swing(a,!!special);a.swing.age=phase*a.swing.m.duration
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
          const from=a.pos.clone();from.y+=1.3
          G.arrows.shoot({kind:'arrow',from,vel:loft(from,from.clone().addScaledVector(s.dir,13),36),show:true,arrival:.36})
        }
      }
      pose(G,a,dt)
    }
  }
  function leave(q){q.travelers?.forEach(remove);q.travelers?.clear()}
  return {tick,leave,receive}
}
