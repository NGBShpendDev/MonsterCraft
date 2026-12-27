// Character sheet, supply stacks and equipment comparisons.
import {items,gear,sets,weapons,vests,ammo,recipes,price} from './items.js'
import {titleAt,need,RANKS} from './growth.js'
import {lookOf} from './survive.js'
import {belt,equipmentStats,healAmount,potionIssue,resources} from './loadout.js'

const groups={all:'All',material:'Materials',food:'Food',potion:'Potions',ammo:'Arrows',bait:'Bait',trophy:'Trophies',tack:'Tack'}
const names={helmet:'Head',chest:'Chest',gloves:'Arms',boots:'Boots',ring:'Ring',amulet:'Amulet',weapon:'Melee',bow:'Bow',arrow:'Arrows',vest:'Vest'}
const paths={
  helmet:'M4 14V9a8 8 0 0 1 16 0v5l-5 6v-6l3-3-6 2-6-2 3 3v6zM12 2v6',
  chest:'M8 3l-6 3 1 5 3-1 1 10q5 2 10 0l1-10 3 1 1-5-6-3-4 5zM6 10l6 3 6-3M12 13v8',
  gloves:'M7 21l-4-9 2-1 3 3V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7l-3 7zM6 18h12',
  boots:'M9 3h10l-2 12 1 6H3q-1-4 5-6l3-3zM10 7h8M3 18h14',
  ring:'M9 8a7 7 0 1 0 6 0M7 5l3-3h4l3 3-5 6zM8 5h8',
  amulet:'M2 3l8 8m4 0 8-8M7 15l5-6 5 6-5 7zM12 14v2',
  vest:'M9 2 5 4q3 7-2 8l1 9h16l1-9q-5-1-2-8l-4-2-3 7zM12 9v12',
  arrow:'M4 19 20 3m-7 2 8-3-2 8-2-4zM8 15v-4L3 16v5h5l5-5H8',
  find:'M20 20l-5-5M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0',
  fav:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  turn:'M7 9 3 13l4 4M3 13c0-5 18-5 18 0 0 2-4 4-9 4'
}
const icon=k=>`<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const sorts={default:'Pack order',name:'Name',count:'Quantity',value:'Stack value'}
const controls={food:'V',potion:'R',ammo:'X'}
const kindOf=id=>ammo.includes(id)?'bows':recipes.find(r=>r.id===id)?.at==='fire'?'food':'basics'
const attributes={armour:'Armour',maxHealth:'Health',maxStamina:'Stamina',maxMana:'Mana'}
const delta=n=>`<strong class="${n<0?'loss':'gain'}">${n>0?'+':''}${Math.round(n*10)/10}</strong>`
const info=(label,value)=>`<div class="pack-line"><span>${label}</span><b>${value}</b></div>`
const action=(k,v,label,extra='')=>`<button data-do="${k}" data-v="${v}" ${extra}>${label}</button>`

export function createPack(G,{esc,glyph,pic,ring,menu,draw,craft}){
  let state={},look
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const fav=id=>G.save.favourites?.includes(id)
  const worth=id=>Math.max(1,Math.round(price(id,true)*(1+.1*G.growth.rank('haggle'))))
  function filter(){
    const {kind='all',query='',sort}=state,s=G.save
    const list=Object.keys(s.bag).filter(id=>items[id]&&s.bag[id]>0&&
      (kind==='all'||(kind==='fav'?fav(id):items[id].kind===kind))&&
      items[id].name.toLowerCase().includes(query.trim().toLowerCase()))
    const compare={name:(a,b)=>items[a].name.localeCompare(items[b].name),count:(a,b)=>s.bag[b]-s.bag[a],
      value:(a,b)=>s.bag[b]*worth(b)-s.bag[a]*worth(a)}[sort]
    return compare?list.sort(compare):list
  }
  function choices(x){
    const s=G.save
    if(x==='vest')return s.vests
    if(x==='arrow')return ammo.filter(id=>G.count(id))
    if(x==='weapon'||x==='bow')return s.arms.filter(id=>(weapons[id].school==='bow')===(x==='bow'))
    return s.owned.filter(id=>gear[id]?.slot===x)
  }
  function detail(x,id){
    if(!id)return
    if(x==='vest')return {name:vests[id][0],icon:'vest-'+id,desc:'Changes your vest colour without affecting your stats.'}
    if(x==='arrow')return {...items[id],icon:id}
    if(x==='weapon'||x==='bow')return {...weapons[id],icon:'arm-'+id}
    return {...gear[id],icon:id}
  }
  function worn(x){
    const s=G.save
    return x==='arrow'?belt(s).ammo:s.gear[x]||s[x]
  }
  const reading=([,label,key])=>Math.ceil(G.stats[key])+' / '+(G.stats['max'+label]||100)
  function hunter(x,id){
    const s=G.save,S=G.stats,max=s.level>=RANKS
    const slot=k=>{
      const d=detail(k,worn(k)),n=names[k]+(d?' · '+d.name:' · Empty')
      const image=d?pic(d.icon):paths[k]?icon(k):glyph(k==='weapon'?'blade':k)
      return action('slot',k,image+`<small>${names[k]}</small>`,`class="outfit-slot ${x===k?'on':''}" aria-label="${esc(n)}" title="${esc(n)}" aria-pressed="${x===k}"`)
    }
    const column=keys=>`<div class="rack">${keys.map(slot).join('')}</div>`
    look=lookOf(s)
    const trial=state.trial&&id&&x!=='arrow'&&(id!==worn(x)||x==='bow'&&s.hand!=='bow'||x==='weapon'&&s.hand!=='melee')
    if(trial){
      if(gear[id]){look.gear={...s.gear,[x]:id};look.armour=true}
      else if(x==='vest')look.vest=id
      else{look[x]=id;look.hand=x==='bow'?'bow':'melee';look.school=weapons[look.weapon].school}
    }
    return `<section class="outfit" aria-label="Equipped items">
      <div class="hunter-title"><span class="medal">${ring(max?1:s.xp/need(s.level),{size:52,w:3})}<b>${s.level}</b></span>
      <div><h2>${esc(s.name)}</h2><small>${titleAt(s.level)} · ${max?'Highest rank':s.xp+' / '+need(s.level)+' XP'}</small></div><button class="open-kits" data-do="page" data-v="kits" title="Equipment kits · 6, 7, 8">Kits</button></div>
      <div class="fitting">
        <canvas data-hunter aria-label="Drag to turn your hunter"></canvas>
        ${column(['helmet','chest','gloves','boots','vest'])}
        ${column(['weapon','bow','arrow','ring','amulet'])}
        <span class="turn-label">${icon('turn')}${trial?'Preview':'Drag to turn'}</span>
      </div>
      <label class="armour-toggle"><input type="checkbox" data-armour ${s.showArmour?'checked':''}>Show equipped armour</label>
      <div class="hunter-stats">${resources.map(r=>info(glyph(r[0])+r[1],reading(r))).join('')}
        ${info(glyph('shield')+'Armour',S.armour+' · '+Math.round(S.armour/(S.armour+90)*100)+'% reduction')}</div>
      ${Object.entries(G.setCount||{}).filter(([,n])=>n>=2-G.setLess).map(([k,n])=>`<p class="set" style="--c:${sets[k].color}"><b>${sets[k].name}</b> · ${sets[k].two}${n>=4-G.setLess?' · '+sets[k].four:''}</p>`).join('')}
    </section>`
  }
  function supplies(list,id){
    const {kind='all',sort='default',query=''}=state
    const tab=(k,n)=>action('kind',k,n,`class="${k===kind?'on':''}" aria-pressed="${k===kind}" ${k==='fav'?'aria-label="Favourites" title="Favourites"':''}`)
    const current=belt(G.save)
    return `<section class="supplies">
      <div class="pack-heading"><h2>Inventory</h2><small aria-live="polite">${list.length} ${list.length===1?'stack':'stacks'}</small></div>
      <div class="pack-tools"><label>${icon('find')}<input type="search" id="pack-search" maxlength="48" aria-label="Search pack" placeholder="Search pack" value="${esc(query)}" autocomplete="off">${query?'':'<kbd>/</kbd>'}</label>
        <select aria-label="Sort pack" id="pack-sort">${Object.entries(sorts).map(([k,n])=>`<option value="${k}" ${sort===k?'selected':''}>${n}</option>`).join('')}</select></div>
      <nav class="pack-tabs" aria-label="Filter items">${Object.entries(groups).filter(([k])=>k!=='tack'||G.count('saddle')||kind===k).map(([k,n])=>tab(k,n)).join('')}${tab('fav',icon('fav'))}</nav>
      <div class="stash" data-scroll="stacks">${list.map(k=>{
        const it=items[k],n=G.count(k),key=current[it.kind]===k?controls[it.kind]:null
        return action('item',k,`<span>${pic(k)}${key?'<kbd>'+key+'</kbd>':''}${fav(k)?icon('fav'):''}<b>${n}</b></span><small>${it.name}</small>`,
          `class="stack ${k===id?'on':''}" title="${esc(it.name)}" aria-label="${esc(it.name)}, ${n}" aria-pressed="${k===id}"`)
      }).join('')||`<div class="empty-pack">${glyph('pack')}<p>${query?'No items match your search.':kind==='fav'?'Mark an item with a star to keep it here.':kind==='all'?'Gather supplies by holding E near reeds, rocks or trees.':'No '+groups[kind].toLowerCase()+' in your pack.'}</p>${kind!=='all'||query?action('clearPack','','Show all items'):''}</div>`}</div>
      <div class="belt"><h4>Quick slots</h4><div>${['potion','food'].map(k=>{const i=current[k];return action('belt',k,`<kbd>${controls[k]}</kbd>${i?pic(i):glyph(k==='food'?'leaf':'heart')}<span>${i?items[i].name:'Choose '+k}</span>${i?'<b>'+G.count(i)+'</b>':''}`)}).join('')}</div></div>
    </section>`
  }
  function display(name,type,art,star=''){
    return `<div class="relic-art">${art}${star}</div><span class="item-kind">${type}</span><h2>${name}</h2>`
  }
  function inspect(id){
    if(!id)return `<aside class="inspector empty-pack">${glyph('leaf')}<p>Select a stack to inspect it.</p></aside>`
    const o=items[id],s=G.save,n=G.count(id),use=['potion','food'].includes(o.kind),key=controls[o.kind]
    const star=action('favourite',id,icon('fav'),`class="favourite" aria-label="Favourite ${esc(o.name)}" title="${fav(id)?'Remove from favourites':'Add to favourites'}" aria-pressed="${!!fav(id)}"`)
    const links=recipes.filter(r=>r.id===id||r.cost[id]).map(r=>({id:r.id,name:items[r.id].name,tab:kindOf(r.id)}))
    for(const [k,w] of Object.entries(weapons))if(w.cost?.[id]&&!s.arms.includes(k))links.push({id:k,name:w.name,tab:w.school==='bow'?'bows':'arms'})
    const bonus=o.buff?Math.round(o.buff[1]*(1+.4*G.growth.rank('feast'))):0
    const stats=[['Health',healAmount(G,o)],['Stamina',o.stamina],['Mana',o.mana],['Hunger',o.food],['Arrow power',o.power]]
    const selected=o.kind==='food'?s.snack:s.quick
    return `<aside class="inspector" data-scroll="inspect-${id}">
      ${display(o.name,{trophy:'Trophy',material:'Material',ammo:'Ammunition',potion:'Potion'}[o.kind]||groups[o.kind],pic(id),star)}
      <p>${o.desc}</p>
      <div class="facts-pack">${stats.filter(([,v])=>v).map(([k,v])=>info(k,delta(v))).join('')}
        ${bonus?info('Duration',bonus+' s'):''}
        ${info('In pack',n)}${info('Sell value',`<span class="coin">${worth(id)*n}</span>`)}
      </div>
      <div class="pack-actions">
        ${use?action('eat',id,(o.kind==='food'&&id!=='tea'?'Eat':'Use')+' one','class="big"'):''}
        ${use&&!(o.heal<0)?action('quick',id,`${selected===id?'Use auto-select for':'Assign to'} <kbd>${key}</kbd>`,`aria-pressed="${selected===id}"`):''}
        ${o.kind==='ammo'?action('nock',id,s.arrow===id?'Selected arrows':'Select arrows',s.arrow===id?'disabled':'class="big"'):''}
      </div>
      ${links.length?`<div class="usage"><h4>Crafting</h4>${links.map(l=>action('recipeLink',l.tab+':'+l.id,(l.id===id?'Make more':l.name)+'<span>›</span>')).join('')}</div>`:''}
    </aside>`
  }
  function wardrobe(x,list,id){
    const equipped=worn(x),active=k=>k===equipped&&(x==='bow'?G.save.hand==='bow':x==='weapon'?G.save.hand==='melee':true)
    const d=detail(x,id),cur=detail(x,equipped)
    const tab=x==='weapon'?'arms':['bow','arrow'].includes(x)?'bows':'armour'
    let effect='',act=''
    if(d){
      if(gear[id]){
        const s=G.save,proposed={...s.gear,[x]:active(id)?null:id}
        const {stats,counts,discount}=equipmentStats(s,k=>G.growth.rank(k),proposed)
        effect=info('Piece armour',d.armour)+`<h4>${active(id)?'If removed':'If equipped'}</h4>`
        for(const [k,name] of Object.entries(attributes)){
          const diff=stats[k]-G.stats[k]
          if(diff)effect+=info(name,stats[k]+' '+delta(diff))
        }
        for(const key of new Set([d.set,cur?.set].filter(Boolean))){
          const set=sets[key],before=G.setCount[key]||0,after=counts[key]||0
          effect+=`<h4 style="--c:${set.color}">${set.name} · ${before} → ${after}</h4>`
          for(const [limit,text] of [[2-discount,set.two],[4-discount,set.four]]){
            effect+=`<small class="${after>=limit?'gain':before>=limit?'loss':''}">${limit} pc · ${text}${after<limit&&before>=limit?' (lost)':''}</small>`
          }
        }
        act=action('wear',id,active(id)?'Take off':'Equip','class="big"')
      }else{
        if(d.power!=null)effect=info('Power',d.power+(d.power!==(cur?.power||0)?' '+delta(d.power-(cur?.power||0)):''))
        if(x==='arrow')effect+=info('In pack',G.count(id))
        const locked=(x==='weapon'||x==='bow')&&G.combat.action
        act=action(x==='vest'?'vest':x==='arrow'?'nock':'wield',id,active(id)?'Equipped':locked?'Finish attack first':'Equip',active(id)||locked?'disabled':'class="big"')
      }
    }
    return `<section class="supplies">
      <div class="pack-heading"><h2>${names[x]}</h2>${action('slot','','← Back to pack')}</div>
      <div class="fitting-list" data-scroll="rack-${x}">${list.map(k=>{
        const o=detail(x,k)
        return action('tryOn',k,pic(o.icon)+`<span>${o.name}<small>${gear[k]?'Armour '+o.armour:o.power!=null?'Power '+o.power:'Vest'}${x==='arrow'?' · ×'+G.count(k):''}</small></span>${active(k)?'<em>Equipped</em>':''}`,`class="${k===id?'on':''}" aria-pressed="${k===id}"`)
      }).join('')||`<div class="empty-pack">${glyph('craft')}<p>${x==='bow'?'Make a wooden bow with 5 timber and 4 fibre.':x==='arrow'?'Make eight arrows from 1 timber and 1 fibre.':'Make armour at a workbench or visit the smith.'}</p></div>`}</div>
      ${x==='vest'?'<p class="dim">Visit a tailor for more colours.</p>':action('recipeLink',tab,'Browse '+(tab==='bows'?'bows and arrows':tab==='arms'?'weapons':'armour'))}
    </section><aside class="inspector" data-scroll="gear-${id}">
      ${d?display(d.name,names[x],pic(d.icon))+(d.desc?`<p>${d.desc}</p>`:'')+`<div class="pack-actions">${act}</div><div class="facts-pack">${effect}</div>`:'<p>Select another equipment slot or return to the pack.</p>'}
    </aside>`
  }
  const reset=()=>{state={}}
  const acts={
    kind(k){state.kind=k;state.item=null;state.query='';top()},
    slot(k){
      state.slot=state.slot===k?null:k;state.trial=null
      if(innerWidth<780)menu.querySelector('.pack-layout').scrollTop=0
    },
    tryOn(k){state.trial=k;if(innerWidth<590)queueMicrotask(()=>menu.querySelector('.inspector')?.scrollIntoView({block:'nearest'}))},
    item(k){state.item=k;if(innerWidth<590)queueMicrotask(()=>menu.querySelector('.inspector')?.scrollIntoView({block:'nearest'}))},
    clearPack(){reset();top()},
    belt(k){acts.kind(k);state.item=belt(G.save)[k]},
    favourite(k){
      const s=G.save,ids=new Set(s.favourites||[])
      if(!ids.delete(k))ids.add(k)
      s.favourites=[...ids];G.persist()
    },
    quick(k){
      const s=G.save,field=items[k].kind==='food'?'snack':'quick'
      s[field]=s[field]===k?null:k;G.persist()
      G.hud.toast(controls[items[k].kind]+' · '+(s[field]?items[k].name:'Auto-select'))
    },
    recipeLink(v){const [tab,id]=v.split(':');craft(tab,id)}
  }
  function top(){const grid=menu.querySelector('.stash');if(grid)grid.scrollTop=0}
  menu.addEventListener('input',e=>{
    if(e.target.id!=='pack-search'||e.isComposing)return
    state.query=e.target.value;top();draw()
  })
  menu.addEventListener('change',e=>{
    if(e.target.id==='pack-sort'){state.sort=e.target.value;top();draw()}
    if(e.target.hasAttribute('data-armour')){state.trial=null;queueMicrotask(draw)}
  })
  menu.addEventListener('pointerdown',e=>{if(e.target.matches('[data-hunter]'))e.target.setPointerCapture(e.pointerId)})
  menu.addEventListener('pointermove',e=>{if(e.target.matches('[data-hunter]')&&e.target.hasPointerCapture(e.pointerId))G.portraits.rotateHunter(e.movementX*.014)})
  function page(){
    const x=state.slot,list=x?choices(x):filter(),candidate=x?state.trial:state.item
    const id=list.includes(candidate)?candidate:x&&list.includes(worn(x))?worn(x):list[0]
    return `<div class="pack-layout">${hunter(x,x?id:null)}${x?wardrobe(x,list,id):supplies(list,id)+inspect(id)}</div>`
  }
  // In shared worlds a hit or a cure can change eligibility while the Pack is open.
  let refresh=0
  function tick(dt){
    const c=menu.querySelector('[data-hunter]')
    if(c)G.portraits.outfit(dt,c,look,G.save.settings.calm||reducedMotion.matches)
    refresh-=dt
    if(dt&&refresh>0)return
    refresh=.15
    const lines=menu.querySelectorAll('.hunter-stats b')
    resources.forEach((r,i)=>{
      const v=reading(r)
      if(lines[i].textContent!==v)lines[i].textContent=v
    })
    const use=menu.querySelector('[data-do="eat"]')
    if(use&&items[use.dataset.v].kind==='potion'){
      const issue=potionIssue(G,items[use.dataset.v])
      if(use.disabled!==!!issue)use.disabled=!!issue
      if(use.textContent!==(issue||'Use one'))use.textContent=issue||'Use one'
    }
  }
  return {page,acts,tick,reset,finishTrial(){state.trial=null}}
}
