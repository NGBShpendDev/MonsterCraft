import {gear,items,sets,tools,weapons} from './items.js'
import {comparison} from './armory-sets.js'
import {forecast,timedEffect,change} from './armory.js'
import {lookOf} from './survive.js'
import {targetCount} from './workbench-orders.js'

export const action=(k,v,label,attrs='')=>`<button data-do="${k}" data-v="${v}" ${attrs}>${label}</button>`
export const labelAt={fire:'Campfire',bench:'Workbench',hand:'By hand'}
export const marked=(G,key)=>G.save.recipeStars?.includes(key)
export function summary(G,o){
  const r=o.def
  if(o.kind==='weapon')return o.type+' · Power '+r.power
  if(o.kind==='gear')return 'Armour '+r.armour+(r.health?' · Health +'+r.health:r.mana?' · Mana +'+r.mana:'')
  if(o.kind==='tool')return 'Gather '+Math.round(100*(r.yield-1))+'% more'
  return o.type+' · '+G.count(o.id)+' held'
}
export function togglePin(G,o){
  const pinned=G.save.recipePin===o.key,same=pinned&&targetCount(G.save,o.key)===o.n
  return action('pin',o.key,same?'Unpin':pinned?'Update pin':'Pin',`data-batches="${o.n}" aria-pressed="${same}" aria-label="${same?'Unpin':'Pin'} ${o.name}"`)
}
export function ownedAction(G,o){
  const s=G.save
  if(o.kind==='gear')return action('wear',o.id,s.gear[o.def.slot]===o.id?'Take off':'Wear')
  if(o.kind==='tool')return +o.id===s.tool?'<small>Equipped</small>':'<small>Superseded</small>'
  const bow=o.tab==='bows',held=bow?s.hand==='bow'&&s.bow===o.id:s.hand==='melee'&&s.weapon===o.id
  return action('wield',o.id,held?'Held':'Hold',held?'disabled':'')
}

function stats(G,o){
  const s=G.save,r=o.def
  if(o.kind==='gear'){
    const base=gear[s.gear[r.slot]],name=sets[r.set].name
    const title=base===r||base?.id===o.id?'Equipped':base?'Compared with '+base.name:'Empty slot'
    const next={...s.gear,[r.slot]:o.id}
    return `<div class="bench-comparison"><small>${title} · ${name}</small>${comparison(G,next,r.set)}</div>`
  }
  if(o.kind==='weapon'){
    const id=o.tab==='bows'?s.bow:s.weapon,held=weapons[id],delta=r.power-(held?.power||0)
    return `<div class="bench-power"><span>${o.type} · Power ${r.power}</span>
      ${id===o.id?'<b>Equipped</b>':held?`<b class="${delta<0?'loss':'gain'}">${change(delta)} vs ${held.name}</b>`:'<b>Empty slot</b>'}</div>`
  }
  if(o.kind==='tool')return `<div class="bench-power">Gathering yield <b>×${tools[s.tool]?.yield||1} → ×${r.yield}</b></div>`
  const it=items[o.id]
  const hint=timedEffect(G,it)
  const benefits=forecast(G,it)
  return benefits?`<div class="bench-benefits"><small>Per serving${hint?' · '+hint:''}</small>${benefits}</div>`:''
}

export function previewLook(G,o){
  const look=lookOf(G.save)
  if(o.kind==='gear'){
    look.armour=true;look.gear={...look.gear,[o.def.slot]:o.id}
  }else if(o.tab==='bows'){look.hand='bow';look.bow=o.id}
  else{look.hand='melee';look.weapon=o.id;look.school=o.def.school}
  return look
}
function quantity(G,o){
  const max=G.batches(o.raw),n=o.n
  const adjust=(v,label,title,disabled)=>action('quantity',v,label,`aria-label="${title}" ${disabled?'disabled':''}`)
  const cook=o.at==='fire'&&G.growth.rank('cook')
  return `<div class="order-size">
    <div><b>${o.output} × ${o.name}</b><small>${n} ${n===1?'batch':'batches'} · ${G.count(o.id)} held${cook?' · '+30*cook+'% bonus chance per batch':''}</small></div>
    <div>${adjust('less','−','One fewer batch',n===1)}<output>${n}</output>${adjust('more','+','One more batch',n===5)}${adjust('max','Max','Maximum affordable batches',!max||max===n)}</div></div>`
}

export function describe(G,o,ui){
  const {pic,glyph,sel,esc,nearest,distance}=ui
  const canTry=o.kind==='gear'||o.kind==='weapon',model=canTry&&!sel.iconView
  const star=action('starRecipe',o.id,glyph('star'),`data-k="${o.kind}" class="bench-star" aria-label="Favourite ${o.name}" aria-pressed="${!!marked(G,o.key)}"`)
  const heading=o.kind==='gear'?sets[o.def.set].name+' · Tier '+o.def.tier:o.kind==='weapon'?o.type+' · Tier '+o.def.tier:o.type
  const tryOn=canTry?action('tryRecipe',o.id,model?'Item art':'Try on',`data-k="${o.kind}" class="try-recipe" aria-pressed="${model}"`):''
  const art=`<div class="smithy ${model?'fitting-model':''}">
    <div class="kiln-light"></div><i class="cinders"></i>
    ${model?`<canvas data-fit aria-label="Drag to turn the preview"></canvas><span class="sample">${pic(o.icon)}</span><span class="turn-label turn-hint">Drag to turn</span>`:
      `<div class="specimen">${pic(o.icon)}</div>`}
    ${star}${tryOn}</div>`
  const destination=o.station&&nearest(o.at)
  const here=destination&&G.marker?.x===destination.x&&G.marker?.z===destination.z
  const route=destination?action('benchRoute',o.at,(here?'Clear marker':G.marker?'Replace marker':'Mark on map')+' · '+distance(destination)+' m'):''

  const ingredients=o.needs.map(({id,name,q,have})=>{
    const diff=have-q,possible=id&&ui.hasRecipe(id)
    const desc=diff>=0?diff+' left':'Need '+(-diff)
    const content=`${id?pic(id):'<i class="coin"></i>'}<div>${name}
      <span class="thread-meter"><i style="width:${Math.min(100,100*have/q)}%"></i></span></div>
      <b>${have} / ${q}<small>${desc}</small></b>${possible?'<em>›</em>':''}`
    const attrs=`class="ingredient ${diff>=0?'enough':''}" ${id?'data-material="'+id+'" data-required="'+q+'"':''}`
    return possible?action('component',id,content,attrs+' aria-label="Recipe for '+esc(name)+'"'):`<div ${attrs}>${content}</div>`
  }).join('')
  const discount=o.kind!=='recipe'&&G.growth.rank('master')
  const status=o.own?'Owned':o.ready?'Ready':o.missing.length?o.missing.length+' short':'Station needed'
  const actionText=o.kind==='recipe'?'Make '+o.output:'Make & equip'
  const back=sel.parent?action('backRecipe','',`‹ Back to ${esc(sel.parent.name)}`,'class="bench-back"'):''
  const crafting=o.own?'':`<div class="bench-bill">
    ${o.kind==='recipe'?quantity(G,o):''}
    <div class="bill-title"><h4>Materials</h4><span>${discount?'Master discount · ':''}${o.needs.length-o.missing.length}/${o.needs.length} ready</span></div>
    ${ingredients}
    ${o.station?`<div class="need-site">${glyph(o.at==='fire'?'flame':'craft')}<span>${o.station} needed</span>${route}</div>`:''}
  </div>`
  return `${back}${art}<div class="formula">
    <div class="craft-status"><span>${heading}</span><span class="${o.ready||o.own?'gain':''}">${status}</span></div>
    <h2>${o.name}</h2>${o.details?'<p>'+esc(o.details)+'</p>':''}
    ${o.kind==='gear'?'<p>'+summary(G,o)+'</p>':''}
    ${crafting}${stats(G,o)}
    ${canTry&&G.party&&!['amulet','ring'].includes(o.def.slot)?action('partyRecipe',o.id,glyph('party')+' Make a copy for a Meeb','class="ms-for-party"'):''}</div>
    <div class="make-actions">${o.own?ownedAction(G,o):togglePin(G,o)+action('makeOrder',o.id,actionText,`data-k="${o.kind}" data-batches="${o.n}" ${o.ready?'':'disabled'}`)}
    </div>`
}
