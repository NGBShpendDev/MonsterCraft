// Shared by solo, LAN and hosted worlds. The host issues orders. No character inventory is involved.
export const capacity=6
export const duties={
  archer:{title:'Archer',icon:'bow',colour:'#ffc976',text:'Shoots a raider within 24 m every 4 seconds.'},
  warden:{title:'Warden',icon:'shield',colour:'#86c4fc',text:'Slows approaching raiders within 12 m.'},
  mason:{title:'Mason',icon:'hammer',colour:'#bcabff',text:'Mends 12 HP on the weakest damaged wall every 8 seconds.'},
  wood:{title:'Forester',icon:'leaf',colour:'#93df9e',text:'Delivers 4 timber per shift.',item:'wood',n:4},
  stone:{title:'Miner',icon:'peak',colour:'#f6ab8e',text:'Delivers 3 stone per shift.',item:'stone',n:3},
  arrow:{title:'Fletcher',icon:'craft',colour:'#85ded3',text:'Delivers 8 wooden arrows per shift.',item:'arrow',n:8}
}
export const drills={
  supply:['wood','stone','arrow','wood','stone','arrow'],
  watch:['archer','warden','mason','archer','warden','archer'],
  mixed:['archer','wood','mason','stone','warden','arrow']
}
export const company=w=>w.garrison?.crew||[]
export const post=b=>b.k==='standard'||b.k==='nightfire'
export const home=w=>w.garrison?.post?w.builds.find(b=>b.id===w.garrison.post&&post(b)):null
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function employed(w,id){
  return Object.values(w.properties||{}).some(d=>d.staff===id||d.crew?.some(h=>h.mb===id)||
    d.depot?.drivers?.some(h=>h.mb===id)||[d.manager,d.inbound,d.visit].some(h=>h?.mb===id))
}
export function delivery(w){
  const at=home(w),goods={}
  for(const member of company(w)){
    const {item,n}=duties[member.role]
    if(item)goods[item]=(goods[item]||0)+n
  }
  let chest
  if(at)for(const b of w.builds)if(b.k==='chest'&&gap(b,at)<=24&&(!chest||gap(b,at)<gap(chest,at)))chest=b
  const reason=!at?'Assign a standard first':!Object.keys(goods).length?'Assign a trade first':
    !chest?'Build a chest within 24 m':w.garrison.lastDay>=w.day?'Delivered · next shift tomorrow':''
  return {goods,chest,reason}
}
const validMember=n=>Number.isInteger(n)&&n>=1&&n<=20000
export function validOrder(o){
  if(o.task==='post'||o.task==='deliver')return true // fort rules validate the building ID
  if(o.task==='drill')return typeof o.plan==='string'&&Object.hasOwn(drills,o.plan)
  if(!validMember(o.mb))return false
  if(o.task==='release')return true
  return o.task==='assign'&&typeof o.role==='string'&&Object.hasOwn(duties,o.role)&&
    typeof o.name==='string'&&/^[\p{L}\p{N} '_-]{0,14}$/u.test(o.name)
}
export function canOrder(w,o){
  const crew=company(w)
  if(o.task==='post')return w.builds.some(b=>b.id===o.id&&post(b))
  if(o.task==='deliver'){
    const {chest,reason}=delivery(w)
    return !reason&&chest.id===o.id&&Number.isSafeInteger(o.day)&&o.day===w.day
  }
  if(o.task==='drill')return !!crew.length
  const hired=crew.some(h=>h.mb===o.mb)
  if(o.task==='release')return hired
  return (hired||crew.length<capacity)&&!employed(w,o.mb)
}
export function applyOrder(w,o){
  if(!validOrder(o)||!canOrder(w,o))return false
  const g=w.garrison??={crew:[]}
  if(o.task==='post')g.post=o.id
  else if(o.task==='drill')g.crew.forEach((h,i)=>h.role=drills[o.plan][i])
  else if(o.task==='deliver'){
    const {goods,chest}=delivery(w),bin=w.store[chest.id]??={}
    for(const [id,n] of Object.entries(goods))bin[id]=(bin[id]||0)+n
    g.lastDay=o.day
  }else if(o.task==='release')g.crew=g.crew.filter(h=>h.mb!==o.mb)
  else{
    const member={mb:o.mb,name:o.name.trim(),role:o.role}
    const i=g.crew.findIndex(h=>h.mb===o.mb)
    if(i<0)g.crew.push(member)
    else g.crew[i]=member
  }
  return true
}
