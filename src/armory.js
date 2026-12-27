// Common measurements for the Pack, field cards and quick belt.
import {items,gear,weapons,recipes,tools,price} from './items.js'
import {healAmount,resources} from './loadout.js'

export const tints={potion:'#77edd1',food:'#edb678',material:'#a1cc90',trophy:'#e4afff',bait:'#ed9690',ammo:'#93cafa',tack:'#f0d38f'}
export const kinds={food:'Food',material:'Material',ammo:'Ammunition',potion:'Potion',trophy:'Trophy',tack:'Tack',bait:'Bait'}
export const sellEach=(G,id)=>Math.max(1,Math.round(price(id,true)*(1+.1*G.growth.rank('haggle'))))
export const change=n=>(n>0?'+':'')+Math.round(n*10)/10
export const reduction=n=>Math.round(n/(90+n)*1000)/10
export const spare=(s,kind,id)=>{
  const preferred=kind==='food'?s.snack:kind==='potion'?s.quick:null
  return items[preferred]?.kind===kind&&preferred!==id&&!s.bag[preferred]?preferred:null
}

const effects={health:'heal',stamina:'stamina',mana:'mana',hunger:'food'}
const buffs={stam:'Stamina recovery',guard:'Damage resistance',mind:'Spell discount',power:'Attack power'}
export function timedEffect(G,o){
  if(!o.buff)return ''
  const [id,duration]=o.buff
  const t=Math.round(duration*(1+.4*G.growth.rank('feast')))
  return buffs[id]+' · '+Math.floor(t/60)+'m'+(t%60?' '+t%60+'s':'')
}
export function recovery(G,o){
  const S=G.stats,list=[]
  for(const [,label,k] of resources){
    const amount=k==='health'?healAmount(G,o):o[effects[k]]
    if(!amount)continue
    const max=S['max'+label]||100
    const now=Math.ceil(S[k]),after=Math.ceil(Math.max(k==='health'?1:0,Math.min(max,S[k]+amount)))
    list.push({label,k,amount,now,max,after,gain:after-now})
  }
  return list
}
export function forecast(G,o){
  return recovery(G,o).map(({label,amount,now,after,max,gain})=>`<div class="forecast ${gain<0?'risk':''}">
    <span>${label} <em>${change(amount)}</em></span><b>${now} → ${after} <em>/ ${max}</em></b>
    <i style="--start:${100*Math.min(now,after)/max}%;--end:${100*Math.max(now,after)/max}%"></i>
    </div>`).join('')
}

// Index by ingredient once. Read discounts, ownership and station access from
// the same plan used by Craft, so pins and costs never use a second rule set.
const uses=new Map(),search=new Map()
function add(kind,id,cost,name,tab){
  const key=kind+':'+id
  for(const k of [...Object.keys(cost||{}),...(kind==='recipe'?[id]:[])]){
    if(!uses.has(k))uses.set(k,[])
    uses.get(k).push({key,tab,name})
  }
}
for(const r of recipes)add('recipe',r.id,r.cost,items[r.id].name,items[r.id].kind==='ammo'?'bows':r.at==='fire'?'food':'basics')
for(const [id,w] of Object.entries(weapons))add('weapon',id,w.cost,w.name,w.school==='bow'?'bows':'arms')
for(const g of Object.values(gear))add('gear',g.id,g.cost,g.name,'armour')
tools.forEach((t,i)=>add('tool',i,t.cost,t.name,'basics'))
for(const [id,it] of Object.entries(items)){
  search.set(id,[it.name,kinds[it.kind],it.desc,it.heal>0?'health healing':'',it.cure?'cure poison burn chill web':'',
    it.mana?'mana':'',it.food?'hunger':'',it.buff?buffs[it.buff[0]]:'',it.kind==='ammo'?'arrow':'',
    ...(uses.get(id)||[]).map(l=>l.name)].join(' ').toLowerCase())
}
export function matches(id,words){
  return words.every(w=>search.get(id)?.includes(w))
}
export function projects(id,plan){
  return (uses.get(id)||[]).map(({key,tab})=>({...plan(key),tab})).filter(l=>l.def&&!l.own)
    .sort((a,b)=>Number(b.id===id)-Number(a.id===id)||Number(b.ready)-Number(a.ready)||a.missing.length-b.missing.length)
}
