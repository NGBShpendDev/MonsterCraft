// The monster host applies hits and repairs. Other players animate the same watch
// locally, using the existing monster snapshots and the shared castle roster.
import * as T from 'three'
import {height} from './world.js'
import {company,duties,gap} from './garrison-rules.js'

const offsets=[[-1.8,-1.8],[0,-2.15],[1.8,-1.8],[2.15,1.5],[-1.7,1.5],[.25,2.45]]
export function createGarrison(G,B,{repair,raiders}){
  const actors=new Map()
  let anchor=null,next=0,atWork=0,lastDay,active=false
  const position=new T.Vector3()
  const shots=[]
  function launch(a,m,colour){
    const from=a.root.position.clone();from.y+=1.37
    const to=m.pos.clone();to.y+=m.h*.63
    const line=new T.Line(new T.BufferGeometry().setFromPoints([from,to]),new T.LineBasicMaterial({color:colour,transparent:true,opacity:.86}))
    G.scene.add(line);shots.push({from,to,line,life:0})
  }
  function animateShots(dt){
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i],p=s.line.geometry.attributes.position,t=s.life+=dt*4
      if(t>=1){s.line.removeFromParent();s.line.geometry.dispose();s.line.material.dispose();shots.splice(i,1);continue}
      for(let j=0;j<2;j++){
        const u=Math.max(0,t-.18*(1-j))
        position.lerpVectors(s.from,s.to,u)
        p.setXYZ(j,position.x,position.y+Math.sin(u*Math.PI)*2.8,position.z)
      }
      p.needsUpdate=true
    }
  }
  function remove(a){
    actors.delete(a.id)
    a.root.removeFromParent();a.model?.off()
    a.band.geometry.dispose();a.band.material.dispose()
  }
  function reset(){
    for(const a of actors.values())remove(a)
    animateShots(1);anchor=null;next=atWork=0;lastDay=undefined;active=false
  }
  function attach(a){
    a.loading=true
    Promise.resolve(G.folk.crowd.figure(a.id)).then(model=>{
      if(actors.get(a.id)!==a){model?.off();return}
      a.loading=false
      if(!model){a.retry=G.t+12;return}
      a.root.add(model.mesh);a.model=model
    }).catch(()=>{a.loading=false;a.retry=G.t+12})
  }
  function put(member,i,post){
    const root=new T.Group(),job=duties[member.role]
    const band=new T.Mesh(new T.RingGeometry(.33,.36,24),new T.MeshBasicMaterial({color:job.colour,transparent:true,opacity:.64,side:T.DoubleSide}))
    band.rotation.x=-Math.PI/2;band.position.y=.03;root.add(band)
    const [dx,dz]=offsets[i],angle=(post.r||0)*Math.PI/2
    const x=post.x+dx*Math.cos(angle)-dz*Math.sin(angle),z=post.z+dx*Math.sin(angle)+dz*Math.cos(angle)
    const a={id:member.mb,i,root,band,job,role:member.role,x,z,cool:G.t+1+i*.28,act:0}
    actors.set(a.id,a);root.name='Castle crew '+a.id;root.position.set(x,post.y,z)
    G.scene.add(root);attach(a)
  }
  function mend(a){
    const at=repair()
    if(!at)return
    a.act=G.t+1;a.cool=G.t+8;a.aim=at
    G.fx.seal(new T.Vector3(at.x,at.y+.3,at.z),new T.Color(a.job.colour).getHex(),1)
  }
  function defend(a,targets,post){
    if(a.job.item||G.t<a.cool)return
    if(a.role==='mason'){a.cool=G.t+1;if(G.net.auth)mend(a);return}
    const ward=a.role==='warden'
    let best,d=ward?12:24
    for(const enemy of targets){
      const range=gap(post,enemy.pos)
      if(range<d&&!enemy.dead&&!enemy.gone){best=enemy;d=range}
    }
    if(!best)return
    a.cool=G.t+(ward?5:4);a.aim=best.pos;a.act=G.t+.78
    if(a.root.visible)launch(a,best,a.job.colour)
    if(G.net.auth)G.combat.damage(best,ward?5:12,{name:a.job.title,dot:true,slow:ward?2.5:0})
  }
  function tick(dt,siege){
    if(shots.length)animateShots(dt)
    const w=G.world
    if(!w.garrison?.crew.length&&!actors.size)return
    const crew=company(w)
    const site=B.list.get(w.garrison?.post)
    const fighting=site&&siege?.id===site.id&&siege?.phase==='fight'
    const nearby=site&&gap(site,G.p)<88&&!G.rooms?.active&&!G.assault?.active
    if(!site||!crew.length||!nearby&&!fighting){if(actors.size)reset();return}
    if(anchor!==site||actors.size!==crew.length||crew.some((h,i)=>{
      const a=actors.get(h.mb)
      return a?.i!==i||a.role!==h.role
    })){
      reset();anchor=site;lastDay=w.garrison.lastDay
      crew.forEach((h,i)=>put(h,i,site))
    }
    if(w.garrison.lastDay!==lastDay){lastDay=w.garrison.lastDay;atWork=G.t+4}
    if(fighting!==active){
      active=fighting
      if(active)for(const a of actors.values())a.cool=G.t+1+a.i*.42
    }
    const fire=active&&next<=G.t
    const targets=fire?raiders():[]
    if(fire)next=G.t+.22
    for(const a of actors.values()){
      a.root.visible=!!nearby
      if(fire)defend(a,targets,site)
      if(!nearby)continue
      if(!a.model){if(!a.loading&&G.t>a.retry)attach(a);continue}
      const work=a.job.item&&(G.t<atWork||(G.t+a.i*1.37)%7<2.1)
      const act=a.act>G.t,walk=!act&&!work
      const u=G.t*.92+a.i*1.56,step=walk?.43*Math.sin(u):0
      const p=a.root.position
      a.offset=(a.offset||0)+(step-(a.offset||0))*Math.min(1,dt*6)
      const x=a.x+a.offset,z=a.z+a.offset*.48
      p.set(x,Math.max(site.y,height(x,z)),z)
      const aim=act?a.aim:site
      const yaw=act?Math.atan2(aim.x-x,aim.z-z):Math.atan2(x-site.x,z-site.z)+.46*Math.cos(u)
      a.root.rotation.y+=Math.atan2(Math.sin(yaw-a.root.rotation.y),Math.cos(yaw-a.root.rotation.y))*Math.min(1,dt*7)
      a.model.animate(act?'attack':work?'talk':walk&&Math.abs(Math.cos(u))>.6?'walk':'idle',dt,.55)
      a.band.material.opacity=act?.97:work?.7:.32
    }
  }
  return {tick,reset}
}
