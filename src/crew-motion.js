// Only send extra pose channels when used. Existing movement, mount and
// party packets stay usable on older builds.
const unit=x=>Number.isFinite(x)?Math.min(1,Math.max(0,x)):0
const cues=['','aid','signal','rise']
export function crewPacket(s){
  const code=Math.max(0,cues.indexOf(s.activity))
  const parts=[s.slide,s.footwork?.bound,s.footwork?.spring,s.greeting,s.gesture]
  if(!code&&!parts.some(x=>x>.008))return
  return [code,...parts.map(x=>Math.round(unit(x)*100))]
}
export function receiveCrew(data){
  if(!Array.isArray(data)||data.length!==6||!data.every(Number.isFinite))return
  const [id,slide,bound,spring,wave,phase]=data
  return {activity:cues[id]||undefined,slide:unit(slide/100),bound:unit(bound/100),
    spring:unit(spring/100),greeting:unit(wave/100),gesture:unit(phase/100)}
}
export function showCrew(q,d,dt){
  const pose=q.crewPose??={footwork:{}}
  const f=pose.footwork,c=d.crew,k=1-Math.exp(-dt*23)
  f.quick=!!d[27]
  for(const prop of ['spring','bound']){
    const value=c?.[prop]||0
    f[prop]=value>0?value:Math.max(0,(f[prop]||0)-dt*2.5)
  }
  pose.slide=(pose.slide||0)+((c?.slide||0)-(pose.slide||0))*k
  pose.greeting=c?.greeting||0
  pose.gesture=pose.activity===c?.activity&&pose.activity?
    pose.gesture+(c.gesture-pose.gesture)*k:c?.gesture
  pose.activity=c?.activity
  return pose
}
// Contact effects are generated from observed transitions. They have no
// gameplay side effects and require no additional event messages.
export function crewContacts(G,q,d,seat){
  const air=!!d[7],wet=d[12]>.25,dy=d[8]||0
  const last=q.contactState??={}
  if(!q.dead&&!seat&&!G.save.settings.calm&&!d[14]&&G.t-last.t<.24&&
    q.pos.distanceToSquared(G.p)<32*32&&G.t>(last.next||0)){
    if(wet!==last.wet&&Math.abs(q.pos.y)<1.3){
      G.water.ripple(q.pos.x,q.pos.z,1.6)
      G.fx.emit(q.pos,0x97ebe6,.55,5);last.next=G.t+.35
    }else if(!wet&&last.air&&!air&&last.dy<-4){
      G.fx.emit(q.pos,last.drop?0xffd178:0xdac291,.64,6)
      if(last.drop)G.fx.seal(q.pos.clone().setY(q.pos.y+.11),0xffce75,2.7)
      last.next=G.t+.22
    }else if(!wet&&air&&last.air&&dy-last.dy>4&&dy>3){
      G.fx.emit(q.pos,0x89f7d4,.7,6);last.next=G.t+.18
    }
  }
  Object.assign(last,{air,dy,wet,drop:d.plunging,t:G.t})
}
