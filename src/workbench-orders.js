// Craft, the Pack and pickup notices all read the same bill of materials.
import {items,gear,weapons,tools,recipes,ammo} from './items.js'
import {styles} from '../ape/styles.js'
import {tints,kinds} from './armory.js'

const book=new Map()
function add(kind,id,def,tab,icon=id){
  if(!def.cost)return
  const key=kind+':'+id
  const at=def.at||(kind==='gear'?'bench':'hand')
  const name=def.name||items[id].name
  const type=kind==='gear'?'Armour':kind==='weapon'?styles[def.school].name:kind==='tool'?'Tool':kinds[items[id].kind]
  const color=def.color||styles[def.school]?.color||tints[items[id]?.kind]||'#e9c582'
  const details=def.desc||items[id]?.desc||''
  const terms=[name,type,details,at==='bench'?'smith workbench':at==='fire'?'campfire cooking':'by hand',
    def.slot,def.tier?'tier '+def.tier:'',...Object.keys(def.cost).map(k=>items[k].name)].join(' ').toLowerCase()
  book.set(key,{key,id:String(id),raw:def,kind,tab,icon,at,name,type,color,details,terms})
}
for(const [k,w] of Object.entries(weapons))add('weapon',k,w,w.school==='bow'?'bows':'arms','arm-'+k)
for(const g of Object.values(gear))add('gear',g.id,g,'armour')
tools.forEach((t,i)=>add('tool',i,t,'basics','tool-'+i))
for(const r of recipes)add('recipe',r.id,r,ammo.includes(r.id)?'bows':r.at==='fire'?'food':'basics')

export const keys=[...book.keys()]
export const size=n=>Number.isInteger(n)&&n>=1&&n<=5?n:1
export const targetCount=(s,key)=>s.recipePin===key?size(s.recipeBatches):1
export function recipePlan(G,key,amount=1){
  const entry=book.get(key)
  if(!entry)return
  const {kind,id,raw,at}=entry,s=G.save,repeat=kind==='recipe'
  const own=kind==='gear'?s.owned.includes(id):kind==='weapon'?s.arms.includes(id):kind==='tool'&&s.tool>=+id
  const n=repeat?size(amount):1
  const def=!repeat?G.forgeCost(raw):n===1?raw:{...raw,coins:(raw.coins||0)*n,
    cost:Object.fromEntries(Object.entries(raw.cost).map(([k,v])=>[k,n*v]))}
  const station=at!=='hand'&&!G.stationNear(at)?at==='fire'?'Campfire':'Workbench or smith':''
  const needs=Object.entries(def.cost).map(([k,q])=>({id:k,name:items[k].name,have:G.count(k),q}))
  if(def.coins)needs.push({name:'Coins',have:s.coins,q:def.coins})
  const missing=needs.filter(v=>v.have<v.q).map(v=>(v.q-v.have)+' '+v.name)
  const output=repeat?n*(raw.n+(id.startsWith('bait-')?2*G.growth.rank('baiter'):0)):1
  const progress=needs.reduce((sum,v)=>sum+Math.min(1,v.have/v.q),0)/needs.length
  return {...entry,def,own,station,missing,needs,progress,ready:!station&&!missing.length,n,output}
}

export function pinRecipe(G,key,count=1){
  const s=G.save,o=recipePlan(G,key,count)
  if(!o||o.own)return
  const same=s.recipePin===key&&targetCount(s,key)===o.n
  s.recipePin=same?null:key
  if(!same&&o.n>1)s.recipeBatches=o.n
  else delete s.recipeBatches
  G.persist()
}

export function makeOrder(G,key,count){
  // Never trust a stale preview or silently buy a smaller quantity.
  const o=recipePlan(G,key,count)
  if(!o||o.own||!o.ready||o.n!==count){
    G.hud.toast(o?.station?'Needs a '+o.station.toLowerCase():'Check your supplies')
    return
  }
  const {id,kind,name,raw}=o,s=G.save
  let made=0
  if(kind==='recipe'){
    const before=G.count(id)
    while(made<count&&G.craft(raw))made++
    if(!made)return
    if(s.recipePin===key&&s.recipeBatches){
      const left=targetCount(s,key)-made
      if(left>0)s.recipeBatches=left
      else{s.recipePin=null;delete s.recipeBatches}
      G.persist()
    }
    return 'Made '+(G.count(id)-before)+' × '+name
  }
  if(G.forge(kind,id))return 'Equipped '+name
}

export function goalCard(G,pic,esc){
  const s=G.save,key=s.recipePin
  if(!key)return ''
  const o=recipePlan(G,key,targetCount(s,key))
  if(!o||o.own)return ''
  const text=o.missing.length?'Need '+o.missing.join(' · '):o.station?'Find a '+o.station.toLowerCase():'Ready to make · J'
  return `<div class="goal bench-goal ${o.ready?'complete':''}">
    ${pic(o.icon)}<div><b>${o.name}${o.output>1?' × '+o.output:''}</b>
    <small class="${o.ready?'good':''}">${esc(text)}</small>
    <div class="bill-bars" aria-hidden="true">${o.needs.map(v=>`<i style="--fill:${Math.min(100,100*v.have/v.q)}%"></i>`).join('')}</div></div>
  </div>`
}
