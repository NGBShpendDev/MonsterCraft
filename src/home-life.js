// Follow the deck that actually supports the bed. Adjoining houses without
// a connecting floor don't grant each other amenities. No second save format.
const {abs,hypot}=Math
const features=[
  ['Kitchen',['hearth','campfire'],'table'],['Workshop',['bench'],'chest'],
  ['Games',['boxing','frogshow','springcap','starvault','heavybag']],['Spa',['bath']]
]
export function household(B,bed){
  const key=(x,z,y)=>[x,z,y].map(n=>Math.round(n*100)).join(',')
  const floor=new Map(),linked=new Set(),room=new Set(),queue=[]
  for(const b of B.list.values()){
    if(b.piece.hidden||b.k!=='foundation'&&b.k!=='floor')continue
    floor.set(key(b.x,b.z,b.y),b)
    if(abs(b.x-bed.x)<=1.51&&abs(b.z-bed.z)<=1.51&&abs(b.y-bed.y)<.1)queue.push(b)
  }
  for(const tile of queue){
    if(linked.has(tile))continue
    linked.add(tile)
    for(const [dx,dz] of [[0,3],[0,-3],[3,0],[-3,0],[0,0]]){
      for(const h of dx||dz?[0]:[-2.8,2.8]){
        const n=floor.get(key(tile.x+dx,tile.z+dz,tile.y+h))
        if(n&&!linked.has(n))queue.push(n)
      }
    }
    for(const q of B.nearby(tile.x,tile.z,1.52)){
      if(!q.piece.hidden&&abs(q.y-tile.y)<.12)room.add(q.k)
    }
  }
  const done=features.map(([,first,second])=>first.some(k=>room.has(k))&&(!second||room.has(second)))
  const count=done.filter(Boolean).length
  return {area:linked.size*9,count,done,bonus:count*30}
}
export function homeCard(G){
  const B=G.build,b=B.list.get(G.save.spawn?.bed)
  if(!b||b.piece.hidden)return `<div class="home-life"><strong>Make a home</strong>
    <span>Place a plan on open ground. Use the bed with E to set your return point. Track a design to gather its supplies.</span></div>`
  const life=household(B,b),n=B.house.comfort(b)
  const next=['Add a hearth and dining table','Add a workbench and storage chest','Build a game on your floor','Install a spring basin'][life.done.indexOf(false)]
  return `<div class="home-life"><strong>${life.area} m² · Comfort ${n}/4</strong>
    <button data-do="wayhome">Mark home · ${Math.round(hypot(b.x-G.p.x,b.z-G.p.z))} m</button>
    <span>${features.map(([name],i)=>life.done[i]?'<b>✓ '+name+'</b>':name).join(' · ')}</span>
    <span>${!n?'Cover the bed and add two walls to rest.':(45*n+life.bonus)+'s of Breath after resting. '+(next?next+' for 30s more.':'All four amenities complete.')}</span></div>`
}
export function visitHome(G,plan){
  const gym=plan==='gym'||plan==='bag',manor=plan==='manor',kind=gym?'boxinghall':manor?'highmanor':'fightclub'
  const x=manor||gym?39:30,z=manor||gym?268.5:265.5,y=2.08
  G.practice='house'
  G.world.op({k:'plan',plan:kind,id:'showroom',x,y,z,r:0})
  Object.assign(G.save.bag,{wood:700,stone:240,ore:120,clay:60,fibre:200,hide:30,petal:30,resin:90,silk:24,herb:40,crystal:25})
  if(plan==='bag')G.player.reset(x+3.3,z-1.42,0,y+.09)
  else G.player.reset(x-(gym?4.17:manor?4.62:2.62),z+(gym?2.15:3.15),0,y+.02)
  G.player.zoom=3.2;G.player.pitch=.24;G.world.clock=.41;G.refresh()
  G.hud.banner(gym?'Copperbell gym':manor?'Stargazer manor':'Ringside lodge',(plan==='bag'?'E to train':'E to spar')+' · Shift + I for homes and games · Practice only')
}
