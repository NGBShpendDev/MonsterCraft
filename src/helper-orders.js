// One crew per solo world. A level belongs to a resident, never a job slot.
export const jobs={idle:'Off duty',build:'Builder',farm:'Farmer',gather:'Gatherer',guard:'Guard'}
export const maxLevel=10
export const levelCost=level=>level>=maxLevel?0:24+12*(level-1)
export const paceOf=h=>1+.08*(h.level-1)
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function member(id,name){
  return {id,name,job:'idle',level:1,xp:0,work:0,done:0,report:'Ready for an order'}
}
export function credit(h,xp){
  const before=h.level
  h.xp+=xp
  h.done++
  while(h.level<maxLevel&&h.xp>=levelCost(h.level)){
    h.xp-=levelCost(h.level);h.level++
  }
  if(h.level===maxLevel)h.xp=0
  return before!==h.level
}
export function startOrder(h,job,order){
  h.job=job;h.order=order;h.work=0
}
export function switchDuty(h,job,order){
  if(h.job==='build')h.project={order:h.order,work:h.work}
  startOrder(h,job,order)
}
export function resumeProject(h){
  if(!h.project)return false
  startOrder(h,'build',h.project.order)
  h.work=h.project.work
  delete h.project
  return true
}
export function readyIn(world,id){
  return Math.max(0,(world.plots[id]||0)-(world.day+world.clock))
}
export function supplies(G,cost){
  return Object.entries(cost).map(([id,n])=>[id,n-G.count(id)]).filter(([,n])=>n>0)
}
// An interrupted project keeps its paid-for pieces. Each succeeding piece
// needs the original foundations, an empty site and a successful world op.
export function obstruction(G,order,tiles){
  const old=new Set(tiles.slice(0,order.step).map(t=>t.id))
  for(let i=0;i<order.step;i++){
    const t=tiles[i],b=G.build.list.get(t.id)
    if(!b||b.k!==t.k||b.x!==t.x||b.z!==t.z||b.y!==t.y||b.r!==t.r)return 'Site changed · cancel and inspect'
  }
  if(G.build.list.size+tiles.length-order.step>4000)return 'Building limit reached'
  for(const t of tiles.filter(t=>t.k==='foundation'||tiles.length===1)){
    const gap=t.k==='foundation'?1.91:.92
    if(G.players().some(a=>Math.abs(a.pos.x-t.x)<gap&&Math.abs(a.pos.z-t.z)<gap))return 'Step off the building site'
    for(const b of G.build.list.values()){
      if(old.has(b.id))continue
      if(order.attach&&['wall','door','window','fence','pillar','half','pediment'].includes(b.k)&&
         Math.max(Math.abs(b.x-t.x),Math.abs(b.z-t.z))>=1.49)continue
      const d=t.k==='foundation'?(b.k==='foundation'?2.96:1.6):.83
      if(Math.abs(b.x-t.x)<d&&Math.abs(b.z-t.z)<d)return 'Building site occupied'
    }
  }
  return ''
}
export function checkPiece(G,tiles,order){
  const tile=tiles[order.step]
  if(!tile)return {blocked:'No pieces remaining'}
  const blocked=obstruction(G,order,tiles)
  if(blocked)return {blocked}
  const cost=G.build.cost(G.build.pieces.find(p=>p.id===tile.k))
  const missing=supplies(G,cost)
  if(missing.length)return {blocked:'Waiting for '+missing.map(([id,n])=>n+' '+id).join(', ')}
  return {cost,tile}
}
export function assemble(G,h,tiles){
  const order=h.order,{blocked,cost,tile}=checkPiece(G,tiles,order)
  if(blocked)return blocked
  if(!G.world.op({k:'build',o:{...tile}}))return 'Placement refused'
  G.pay(cost);order.step++;G.stat('built');G.xp(3,'maker')
  return ''
}

// A resident in an existing job or chosen as the player's avatar cannot
// simultaneously appear at the work site. Recheck after staff changes.
export function otherDuty(G,id){
  const w=G.world
  if(G.save.meebit===id)return 'Your player character'
  if(G.save.party?.members?.some(h=>h.id===id))return 'In your traveling party'
  if(w.garrison?.crew?.some(h=>h.mb===id))return 'On castle duty'
  if(Object.values(w.properties||{}).some(d=>d.staff===id||d.crew?.some(h=>h.mb===id)||
      d.depot?.drivers?.some(h=>h.mb===id)||[d.manager,d.inbound,d.visit].some(h=>h?.mb===id)))return 'Working at a shop'
  return ''
}
