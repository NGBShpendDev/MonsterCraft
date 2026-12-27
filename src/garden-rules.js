// The same six beds and world clock are used in solo, LAN and hosted worlds.
// Everything in a garden is JSON. Progress is measured in daylight seconds.
export const gardenSite={x:35,z:258.5,name:'Honeybell Garden'}
export const beds=Array.from({length:6},(_,i)=>({x:gardenSite.x+(i%3-1)*2.08,z:gardenSite.z+(i<3?-1.27:1.27)}))
export const crops=[
  {id:'herb',name:'Bogmint',seconds:48,n:3,unlock:0,color:'#97ecc1',use:'Salves and camp cooking'},
  {id:'fruit',name:'Star Fruit',seconds:82,n:3,unlock:0,color:'#ffb26a',use:'Food and sweet bait'},
  {id:'fibre',name:'Silk Reed',seconds:60,n:5,unlock:0,color:'#e9d89a',use:'Swamp Fibre for building'},
  {id:'petal',name:'Lantern Lily',seconds:96,n:3,unlock:2,color:'#ff91b1',use:'Petals for tea and bait'},
  {id:'resin',name:'Amber Pine',seconds:130,n:2,unlock:5,color:'#ffc361',use:'Resin for the workshop'},
  {id:'crystal',name:'Glassbell',seconds:190,n:1,unlock:9,color:'#b9b7ff',use:'Glow Crystal for rare gear'}
]
export const hiveGoods=[
  {name:'Mint comb',cost:2,id:'salve',text:'Bogmint Salve · 55 health'},
  {name:'Sun comb',cost:3,id:'tonic',text:'Reed Tonic · full stamina'},
  {name:'Moon comb',cost:4,id:'draught',text:'Moon Draught · 80 mana'}
]
// Orders are personal, unordered, and paid only once. No inventory is shared.
export const commissions=[
  {name:'Infirmary',need:{herb:3},gold:12,reward:'salve'},
  {name:'Ferry crew',need:{fruit:3,fibre:5},gold:20,reward:'skewer'},
  {name:'Tea house',need:{petal:3,herb:2},gold:25,reward:'tea'},
  {name:'Boat builders',need:{resin:3,fibre:8},gold:32,reward:'tonic'},
  {name:'Night watch',need:{crystal:2,petal:4},gold:56,reward:'elixir'},
  {name:'Lantern festival',need:{fruit:5,resin:2,petal:6,crystal:1},gold:80,reward:'chowder'}
]
export const clock=w=>(w.day+w.clock)*1260
export const capacity=g=>g.picked>=4?6:3
export const full=b=>b.seed!=null&&b.age>=crops[b.seed].seconds
export const fraction=b=>b.seed==null?0:Math.min(1,b.age/crops[b.seed].seconds)
export const blooming=b=>fraction(b)>=.6
export const stage=b=>b.seed==null?'Empty':full(b)?'Ripe':blooming(b)?'In bloom':fraction(b)>.22?'Growing':'Sprout'
export const atGarden=(x,y,z)=>[x,y,z].every(Number.isFinite)&&Math.abs(y-1.65)<3&&Math.hypot(x-gardenSite.x,z-gardenSite.z)<=5.8

function pollinate(g){
  for(const [i,b] of g.beds.entries()){
    if(!blooming(b)||b.pollinated)continue
    // Across a path is fine, but never wrap from the end of one row to the next.
    if(g.beds.some((p,j)=>blooming(p)&&p.seed!==b.seed&&
      Math.abs((i%3)-(j%3))+Math.abs((i/3|0)-(j/3|0))===1))b.pollinated=true
  }
}
export function newGarden(w){
  const g={rev:0,at:clock(w),water:3,nectar:0,picked:0,beds:[
    {seed:0,age:48},{seed:1,age:64},{},{},{seed:2,age:16},{}
  ]}
  pollinate(g)
  return g
}
// Never run backwards on a clock correction, nor with the browser's wall clock.
// Rain is calculated from the replicated weather target, not local effect density.
export function advanceGarden(w){
  const g=w.garden??=newGarden(w),delta=clock(w)-g.at
  if(!(delta>0))return g
  const rain=w.rainAim>=.3
  g.at=clock(w)
  g.water=Math.min(capacity(g),g.water+delta/(rain?9:36))
  let changed=false
  for(const b of g.beds){
    if(b.seed==null||full(b))continue
    const before=blooming(b)
    b.age=Math.min(crops[b.seed].seconds,b.age+delta*(rain?1.55:1))
    if(!before&&blooming(b))changed=true
  }
  if(changed)pollinate(g)
  return g
}
export const yieldOf=b=>b.seed==null?0:crops[b.seed].n+Number(!!b.rotated)
export function eligible(g,op,i,k){
  if(!Number.isInteger(i)||i<0||i>=6)return false
  const b=g.beds[i]
  switch(op){
    case 'sow':return b.seed==null&&Number.isInteger(k)&&k>=0&&k<crops.length&&g.picked>=crops[k].unlock
    case 'water':return b.seed!=null&&!full(b)&&!b.watered&&g.water>=1
    case 'pick':return full(b)
    case 'press':return Number.isInteger(k)&&k>=0&&k<hiveGoods.length&&g.nectar>=hiveGoods[k].cost
    default:return false
  }
}
// Compare and commit before distributing any harvest. A rejected command can
// refresh the caller, but can never carry an award.
export function tend(w,{op,i,k,rev}){
  const g=advanceGarden(w)
  if(rev!==g.rev||!eligible(g,op,i,k))return null
  const b=g.beds[i],receipt={op,i}
  if(op==='sow')g.beds[i]={seed:k,age:0,rotated:b.last!=null&&b.last!==k}
  if(op==='water'){
    g.water--;b.watered=true
    const t=crops[b.seed].seconds
    b.age=Math.min(t,b.age+t*.4)
  }
  if(op==='pick'){
    receipt.id=crops[b.seed].id;receipt.n=yieldOf(b)
    if(b.pollinated){g.nectar++;receipt.nectar=1}
    g.picked++
    if(g.picked===4)g.water=capacity(g)
    g.beds[i]={last:b.seed}
  }
  if(op==='press'){
    g.nectar-=hiveGoods[k].cost
    receipt.id=hiveGoods[k].id;receipt.n=1
  }
  pollinate(g)
  g.rev++
  return receipt
}
export function gardenRequest(w,me,m,blocked=false){
  const p=me.pos
  if(!Number.isSafeInteger(m.ticket)||m.ticket<=0)return
  const can=!blocked&&!me.inside&&p&&!p[5]&&!p[14]&&!p[24]&&!String(p[17]).startsWith('skiff')&&atGarden(p[0],p[1],p[2])
  const receipt=can?tend(w,m):null
  return {t:'garden',ticket:m.ticket,receipt,state:w.garden||newGarden(w)}
}
