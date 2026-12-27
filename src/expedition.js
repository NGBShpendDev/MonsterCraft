// Persistent solo runs use the active character/world pair, including ordinary
// manual play after takeover. An extra profile lets an established player
// start empty without replacing either of their old records.
const prefix='mirewild.'
export function saveSlots(storage){
  const read=k=>storage.getItem(prefix+k)
  const slot=read('soloSlot')==='homestead'?'homestead':'main'
  const key=(k,id=slot)=>(id==='homestead'&&['ape','world'].includes(k)?'homestead.':'')+k
  const occupied=id=>Boolean(read(key('ape',id))||read(key('world',id)))
  const other=slot==='main'?'homestead':'main'
  return {key,slot,other,occupied,
    switchTo(id){
      if(id!=='main'&&id!=='homestead')return false
      storage.setItem(prefix+'soloSlot',id)
      return true
    }}
}
export function emptyStart(s){
  s.bag={};s.coins=0
}
export const chapters=['Explore','Collect','Build','Farm','Craft','Battle','Return']
export function beginJourney(w,p){
  if(!w.journey){
    const bed=w.builds.find(b=>b.k==='bed'),base=bed||w.builds.find(b=>b.k==='foundation')||p
    w.journey={cycle:1,stage:'Explore',home:{x:base.x,z:base.z},wings:0,projects:0,scout:0}
  }
  return w.journey
}
export function remaining(tiles,step,price){
  const bill={}
  for(const t of tiles.slice(step)){
    for(const [id,n] of Object.entries(price(t.k)))bill[id]=(bill[id]||0)+n
  }
  return bill
}
export function shortage(cost,count){
  return Object.entries(cost).filter(([id,n])=>n>count(id))
    .map(([id,n])=>({id,n:n-count(id)}))
}
// Reuse a paid foundation only as the attachment point. The new structure
// gets its own IDs and normal piece costs. The centre is a clear walkway.
const t=(k,x=0,z=0,r=0,y=0)=>({k,x,z,r,y})
const veranda=[t('foundation'),t('pillar',-1.33,1.33),t('pillar',1.33,1.33),t('ridge',0,0,1,2.8)]
export const wings=[
  ['Covered porch',[...veranda,t('runner'),t('torch',1.15,-1.03)]],
  ['Workshop wing',[...veranda,t('bench',-1,0,1),t('chest',1,-.6,3)]],
  ['Garden terrace',[t('foundation'),t('planter',-1,0,1),t('planter',1,0,3),t('fence',0,1.5)]],
  ['Outdoor kitchen',[t('foundation'),t('campfire',-1,.45),t('table',1,-.37,1),t('torch',1.25,1.25)]],
  ['Reading room',[...veranda,t('books',-1,0,1),t('lamp',1,.9)]],
  ['Guest room',[...veranda,t('bed',1,0,1),t('window',0,1.5),t('runner')]],
  ['Store room',[...veranda,t('chest',-1,0,1),t('chest',1,0,3)]],
  ['Sun deck',[t('foundation'),t('sunrug'),t('fence',0,1.5),t('banner',1.25,1.25)]]
].map(([name,tiles],i)=>({id:'annex'+i,name,tiles}))
export const wing=id=>wings.find(p=>p.id===id)
export const knownPlan=id=>id==='cottage'||id==='workshop'||!!wing(id)
export function rememberPath(j,p){
  const path=j.path??=[]
  const far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  if(far(p,j.home)<7){path.length=0;return}
  if(path.length&&far(path.at(-1),p)<3)return
  const old=path.findIndex((q,i)=>i<path.length-2&&far(q,p)<3.8)
  if(old!==-1)path.length=old
  path.push({x:+p.x.toFixed(2),z:+p.z.toFixed(2)})
  if(path.length>90)path.shift()
}
