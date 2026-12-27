// Use the same ground/floor checks for prompts and both room servers.
// The extra half metre at the server tolerates one sample of movement.
export function beside(a,b,radius=3){
  return !!a&&!!b&&Math.abs(a.y-b.y)<2.15&&Math.hypot(a.x-b.x,a.z-b.z)<radius
}
const point=d=>d&&{x:d[0],y:d[1],z:d[2]}
export function mayHelp(a,b){
  return !!b&&a!==b&&!a.inside&&!b.inside&&!a.pos?.[5]&&!!b.pos?.[5]&&beside(point(a.pos),point(b.pos),3.5)
}
export function flareReady(player,now){
  if(!player.pos?.[5]||player.inside||now<(player.nextCall||0))return false
  player.nextCall=now+8000
  return true
}
export function freshPeer(G,q){
  return !!q.d&&!q.inside&&G.t-q.seen<1.2&&(!q.track||q.track.status().bars>0)
}
export function nearestFallen(G,all=false){
  if(!G.net.online||G.player.dead||G.rooms?.active||G.assault?.active||G.skiff?.active)return
  let best,dist=Infinity
  for(const q of G.net.peers.values()){
    if(!q.dead||!freshPeer(G,q)||(!all&&!beside(G.p,q.pos)))continue
    const score=G.p.distanceToSquared(q.pos)*(q.callUntil>G.t?.35:1)
    if(score<dist){dist=score;best=q}
  }
  return best
}
// A second rescuer can help without stacking additional speed per player.
// On release, losing range or disconnect, the other helper keeps their progress.
export function helping(G,id,p){
  let best
  for(const q of G.net.peers.values()){
    if(q.aid!==id||q.dead||!freshPeer(G,q)||q.d[17]!=='foraging'||!beside(p,q.pos,3.35))continue
    const amount=Math.max(0,Math.min(1,(q.d[16]||0)*2))
    if(!best||amount>best.amount)best={amount,q}
  }
  return best
}
export function rescueOffer(G){
  const q=nearestFallen(G)
  if(!q||G.player.mount)return
  const valid=()=>G.net.online&&G.net.peers.get(q.id)===q&&q.dead&&freshPeer(G,q)&&
    !G.rooms?.active&&!G.player.mount&&!G.player.falling&&beside(G.p,q.pos)
  return {label:'Help '+q.name+' up',hold:1.6,assist:true,rescue:q.id,x:q.pos.x,z:q.pos.z,
    type:'foraging',valid,rate:()=>helping(G,q.id,q.pos)?1.6:1,
    run(){if(valid())G.net.send('help',{to:q.id})}}
}
