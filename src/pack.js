// Character sheet, supply stacks and equipment comparisons.
import {items,gear,sets,weapons,vests,ammo} from './items.js'
import {titleAt,need,RANKS} from './growth.js'
import {lookOf} from './survive.js'
import {belt,potionIssue,resources} from './loadout.js'
import {styles} from '../ape/styles.js'
import {createSets,comparison} from './armory-sets.js'
import {sellEach,tints,kinds,forecast,timedEffect,projects,matches,spare} from './armory.js'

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
  list:'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  turn:'M7 9 3 13l4 4M3 13c0-5 18-5 18 0 0 2-4 4-9 4'
}
const icon=k=>`<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const sorts={default:'Pack order',name:'Name',count:'Quantity',value:'Stack value'}
const controls={food:'V',potion:'R',ammo:'X'}
const delta=n=>`<strong class="${n<0?'loss':'gain'}">${n>0?'+':''}${Math.round(n*10)/10}</strong>`
const info=(label,value)=>`<div class="pack-line"><span>${label}</span><b>${value}</b></div>`
const action=(k,v,label,extra='')=>`<button data-do="${k}" data-v="${v}" ${extra}>${label}</button>`

export function createPack(G,{esc,glyph,pic,ring,menu,draw,craft,plan}){
  let state={},look,drag
  const setsPage=createSets(G,{action,plan,pic,glyph,esc})
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const fav=id=>G.save.favourites?.includes(id)
  const worth=id=>sellEach(G,id)
  const bindable=k=>controls[items[k]?.kind]&&!(items[k].heal<0)
  function filter(){
    const {kind='all',query='',sort}=state,s=G.save
    const words=query.toLowerCase().trim().split(/\s+/)
    const list=Object.keys(s.bag).filter(id=>items[id]&&s.bag[id]>0&&
      (kind==='all'||(kind==='fav'?fav(id):items[id].kind===kind))&&
      matches(id,words))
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
      return action('slot',k,image+`<small>${names[k]}</small>`,`style="--tint:${d?.color||styles[d?.school]?.color||'#deb974'}" class="outfit-slot ${x===k?'on':''}" aria-label="${esc(n)}" title="${esc(n)}" aria-pressed="${x===k}"`)
    }
    const column=keys=>`<div class="rack">${keys.map(slot).join('')}</div>`
    look=lookOf(s)
    const trial=state.collection||state.trial&&id&&x!=='arrow'&&(id!==worn(x)||x==='bow'&&s.hand!=='bow'||x==='weapon'&&s.hand!=='melee')
    if(state.collection){look.gear=setsPage.proposal(state.collection,state.full);look.armour=true}
    else if(trial){
      if(gear[id]){look.gear={...s.gear,[x]:id};look.armour=true}
      else if(x==='vest')look.vest=id
      else{look[x]=id;look.hand=x==='bow'?'bow':'melee';look.school=weapons[look.weapon].school}
    }
    return `<section class="outfit" aria-label="Equipped items">
      <div class="hunter-title"><span class="medal">${ring(max?1:s.xp/need(s.level),{size:52,w:3})}<b>${s.level}</b></span>
      <div><h2>${esc(s.name)}</h2><small>${titleAt(s.level)} · ${max?'Highest rank':s.xp+' / '+need(s.level)+' XP'}</small></div><button class="open-sets" data-do="collection" data-v="open" aria-pressed="${!!state.collection}">Sets</button><button class="open-kits" data-do="page" data-v="kits" title="Equipment kits · 6, 7, 8">Kits</button></div>
      <div class="fitting">
        <div class="plinth"></div><canvas data-hunter data-zoom="${!!state.zoom}" data-low="${x==='boots'}" aria-label="Drag to turn your hunter"></canvas>
        ${column(['helmet','chest','gloves','boots','vest'])}
        ${column(['weapon','bow','arrow','ring','amulet'])}
        <div class="turn-label">
          ${action('turnHunter','left','‹','aria-label="Rotate left"')}
          ${action('zoomHunter','',icon('turn')+(state.zoom?'Full view':trial?'Preview · Zoom':'Zoom'),`aria-pressed="${!!state.zoom}" title="Drag to turn · Click to zoom"`)}
          ${action('turnHunter','right','›','aria-label="Rotate right"')}
        </div>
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
    const current=belt(G.save),unitTotal=list.reduce((n,k)=>n+G.count(k),0)
    const total=list.reduce((n,k)=>n+G.count(k)*worth(k),0)
    const pin=plan(G.save.recipePin),cost=pin&&!pin.own?pin.def.cost:{}
    const layout=state.ledger?'grid':'list'
    return `<section class="supplies">
      <div class="pack-heading"><h2>Inventory</h2><small aria-live="polite">${unitTotal} ${unitTotal===1?'item':'items'} <span class="coin" title="Sell value of visible items">${total}</span></small>
        ${action('layout','',icon(layout),`class="view-switch" aria-label="Switch to ${layout} view" title="Switch to ${layout} view"`)}</div>
      <div class="pack-tools"><label>${icon('find')}<input type="search" id="pack-search" maxlength="48" aria-label="Search pack" placeholder="Find item, effect or recipe" value="${esc(query)}" autocomplete="off">${query?'':'<kbd>/</kbd>'}</label>
        <select aria-label="Sort pack" id="pack-sort">${Object.entries(sorts).map(([k,n])=>`<option value="${k}" ${sort===k?'selected':''}>${n}</option>`).join('')}</select></div>
      <nav class="pack-tabs" aria-label="Filter items">${Object.entries(groups).filter(([k])=>k!=='tack'||G.count('saddle')||kind===k).map(([k,n])=>tab(k,n)).join('')}${tab('fav',icon('fav'))}</nav>
      <div class="stash ${state.ledger?'ledger':''}" data-scroll="stacks">${list.map(k=>{
        const it=items[k],n=G.count(k),key=current[it.kind]===k?controls[it.kind]:null
        const note=cost[k]?`<em class="reserved ${n<cost[k]?'short':''}" aria-label="Pinned recipe needs ${cost[k]}">◆</em>`:''
        const row=state.ledger?`<small>${it.name}<em>${kinds[it.kind]} · ${worth(k)} each</em></small>
          <strong>× ${n}</strong><strong class="coin">${worth(k)*n}</strong>`:`<small>${it.name}</small>`
        return action('item',k,`<span>${pic(k)}${key?'<kbd>'+key+'</kbd>':''}${fav(k)?icon('fav'):''}${note}${state.ledger?'':'<b>'+n+'</b>'}</span>${row}`,
          `style="--tint:${tints[it.kind]}" draggable="${!!bindable(k)}" class="stack ${k===id?'on':''}" aria-label="${esc(it.name)}, ${n}${cost[k]?', pinned recipe needs '+cost[k]:''}" aria-pressed="${k===id}"`)
      }).join('')||`<div class="empty-pack">${glyph('pack')}<p>${query?'No items match your search.':kind==='fav'?'Mark an item with a star to keep it here.':kind==='all'?'Gather supplies by holding E near reeds, rocks or trees.':'No '+groups[kind].toLowerCase()+' in your pack.'}</p>${kind!=='all'||query?action('clearPack','','Show all items'):''}</div>`}</div>
      <div class="belt"><h4>Quick slots <small>Drag a stack or select a slot</small></h4><div>${['potion','food','ammo'].map(k=>{
        const i=current[k],back=spare(G.save,k,i),name=i?items[i].name:groups[k]
        return action('belt',k,`<kbd>${controls[k]}</kbd>${i?pic(i):glyph(k==='food'?'leaf':k==='ammo'?'bow':'heart')}
          <span>${name}${back?'<small>Backup</small>':''}</span>${i?'<b>'+G.count(i)+'</b>':''}`,`aria-label="${controls[k]} · ${name}"`)
      }).join('')}</div></div>
    </section>`
  }
  function display(name,type,art,star=''){
    return `<div class="relic-art">${art}${star}</div><span class="item-kind">${type}</span><h2>${name}</h2>`
  }
  function inspect(id){
    if(!id)return `<aside class="inspector empty-pack">${glyph('leaf')}<p>Select a stack to inspect it.</p></aside>`
    const o=items[id],s=G.save,n=G.count(id),use=['potion','food'].includes(o.kind),key=controls[o.kind]
    const star=action('favourite',id,icon('fav'),`class="favourite" aria-label="Favourite ${esc(o.name)}" title="${fav(id)?'Remove from favourites':'Add to favourites'}" aria-pressed="${!!fav(id)}"`)
    const links=projects(id,plan),effect=timedEffect(G,o)
    const pin=plan(s.recipePin),need=pin&&!pin.own&&pin.def.cost[id]
    const selected=o.kind==='food'?s.snack:s.quick
    return `<aside class="inspector" style="--tint:${tints[o.kind]}" data-scroll="inspect-${id}">
      ${display(o.name,kinds[o.kind],pic(id),star)}
      <p>${o.desc}</p>
      <div class="facts-pack">${use?'<div data-forecast>'+forecast(G,o)+'</div>':''}
        ${effect?'<small class="gain">'+effect+'</small>':''}
        ${o.kind==='ammo'?info('Arrow power',delta(o.power))+info('Recovery',Math.round(o.keep*100)+'%'):''}
        ${info('In pack',n)}${info('Stack value',`<span class="coin">${worth(id)*n}</span>`)}
        ${need?info('◆ '+pin.name,`<span class="${n>=need?'gain':'loss'}">${n}/${need}</span>`):''}
      </div>
      <div class="pack-actions">
        ${use?action('eat',id,(o.kind==='food'&&id!=='tea'?'Eat':'Use')+' one','class="big"'):''}
        ${use&&!(o.heal<0)?action('quick',id,`${selected===id?'Use auto-select for':'Assign to'} <kbd>${key}</kbd>`,`aria-pressed="${selected===id}"`):''}
        ${o.kind==='ammo'?action('nock',id,s.arrow===id?'Selected arrows':'Select arrows',s.arrow===id?'disabled':'class="big"'):''}
      </div>
      ${links.length?`<div class="usage"><h4>Crafting · ${links.length}</h4>${links.map(l=>{
        const pinned=s.recipePin===l.key
        const note=l.ready?'Ready':l.missing.length?'Need '+l.missing[0]+(l.missing.length>1?' +'+(l.missing.length-1):''):l.station
        return `<div class="pack-plan">${action('recipeLink',l.tab+':'+l.id,`${pic(l.icon)}<span>${l.id===id?'Make more':l.name}<small class="${l.ready?'gain':''}">${esc(note)}</small></span>`)}
          ${action('pin',l.key,pinned?'Unpin':'Pin',`aria-pressed="${pinned}" aria-label="${pinned?'Unpin':'Pin'} ${l.name}"`)}</div>`
      }).join('')}</div>`:''}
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
        effect=info('Piece armour',d.armour)+`<h4>${active(id)?'If removed':'If equipped'}</h4>`+comparison(G,proposed,d.set)
        act=action('wear',id,active(id)?'Take off':'Equip','class="big"')
      }else{
        if(d.power!=null)effect=info('Power',d.power+(d.power!==(cur?.power||0)?' '+delta(d.power-(cur?.power||0)):''))
        if(x==='arrow')effect+=info('In pack',G.count(id))+info('Recovery',Math.round(d.keep*100)+'%')
        if(d.school)effect+=info('Style',styles[d.school].name)+info('Tier',d.tier)
        if(d.chop)effect+=info('Woodcutting','× '+d.chop)
        const locked=(x==='weapon'||x==='bow')&&G.combat.action
        act=action(x==='vest'?'vest':x==='arrow'?'nock':'wield',id,active(id)?'Equipped':locked?'Finish attack first':'Equip',active(id)||locked?'disabled':'class="big"')
      }
    }
    const stat=gear[id]?'armour':'power',max=Math.max(1,...list.map(k=>detail(x,k)[stat]||0))
    return `<section class="supplies">
      <div class="pack-heading"><h2>${names[x]}</h2>${action('slot','','← Back to pack')}</div>
      <div class="fitting-list" data-scroll="rack-${x}">${list.map(k=>{
        const o=detail(x,k),v=o[stat],diff=v-(cur?.[stat]||0)
        const track=v!=null?`<i class="power-track" style="--length:${100*v/max}%"></i>`:''
        return action('tryOn',k,pic(o.icon)+`<span>${o.name}<small>${gear[k]?'Armour '+v:o.power!=null?(o.school?styles[o.school].name+' · ':'')+'Power '+v:'Vest'}${x==='arrow'?' · ×'+G.count(k):''}</small>${track}</span>${active(k)?'<em>Equipped</em>':diff?delta(diff):''}`,
          `style="--tint:${o.color||styles[o.school]?.color||'#d0ce99'}" class="${k===id?'on':''}" aria-pressed="${k===id}"`)
      }).join('')||`<div class="empty-pack">${glyph('craft')}<p>${x==='bow'?'Make a wooden bow with 5 timber and 4 fibre.':x==='arrow'?'Make eight arrows from 1 timber and 1 fibre.':'Make armour at a workbench or visit the smith.'}</p></div>`}</div>
      ${x==='vest'?'<p class="dim">Visit a tailor for more colours.</p>':action('recipeLink',tab,'Browse '+(tab==='bows'?'bows and arrows':tab==='arms'?'weapons':'armour'))}
    </section><aside class="inspector" style="--tint:${d?.color||styles[d?.school]?.color||'#d0ce99'}" data-scroll="gear-${id}">
      ${d?display(d.name,names[x],pic(d.icon))+(d.desc?`<p>${d.desc}</p>`:'')+`<div class="pack-actions">${act}</div><div class="facts-pack">${effect}</div>`:'<p>Select another equipment slot or return to the pack.</p>'}
    </aside>`
  }
  const reset=()=>{state={};setsPage.clear();drag=null}
  const toTop=()=>{if(innerWidth<780)menu.querySelector('.pack-layout').scrollTop=0}
  const acts={
    layout(){state.ledger=!state.ledger;top()},
    turnHunter(v){G.portraits.rotateHunter(v==='left'?-Math.PI/2:Math.PI/2)},
    zoomHunter(){state.zoom=!state.zoom},
    collection(k){
      if(k==='open')k=state.collection?null:Object.keys(sets).sort((a,b)=>(G.setCount[b]||0)-(G.setCount[a]||0))[0]
      state.slot=state.trial=state.piece=null;state.collection=k;state.full=!!k&&!G.save.owned.some(i=>gear[i]?.set===k)
      toTop()
    },
    piece(k){
      if(G.save.owned.includes(k)){acts.slot(gear[k].slot);acts.tryOn(k)}
      else{acts.collection(gear[k].set);state.piece=k}
    },
    setMode(k){state.full=k==='full'},
    equipSet(k){if(setsPage.equip(k))state.full=false},
    kind(k){state.kind=k;state.item=null;state.query='';top()},
    slot(k){
      state.slot=state.slot===k?null:k;state.trial=null
      state.collection=null;toTop()
    },
    tryOn(k){state.trial=k;if(innerWidth<590)queueMicrotask(()=>menu.querySelector('.inspector')?.scrollIntoView({block:'nearest'}))},
    item(k){state.item=k;if(innerWidth<590)queueMicrotask(()=>menu.querySelector('.inspector')?.scrollIntoView({block:'nearest'}))},
    clearPack(){acts.kind('all')},
    belt(k){acts.kind(k);state.item=belt(G.save)[k]},
    favourite(k){
      const s=G.save,ids=new Set(s.favourites||[])
      if(!ids.delete(k))ids.add(k)
      s.favourites=[...ids];G.persist()
    },
    quick(k,button){
      if(!G.count(k)||!bindable(k))return
      const s=G.save,field=items[k].kind==='food'?'snack':'quick'
      s[field]=button&&s[field]===k?null:k;G.persist();G.hud.quiver()
      G.hud.toast(controls[items[k].kind]+' · '+(s[field]?items[k].name:'Auto-select'))
    },
    recipeLink(v){const [tab,id]=v.split(':');craft(tab,id)}
  }
  // Only a stack dragged within this menu can change equipment.
  function endDrag(){
    menu.querySelector('.belt .drop')?.classList.remove('drop')
    drag=null
  }
  menu.addEventListener('dragstart',e=>{
    const id=e.target.closest('.stack')?.dataset.v
    if(!id||!bindable(id)||!G.count(id))return
    drag=id
    e.dataTransfer.setData('text/plain',items[id].name)
    e.dataTransfer.effectAllowed='link'
    menu.querySelector('.belt [data-v="'+items[id].kind+'"]').classList.add('drop')
  })
  menu.addEventListener('dragover',e=>{
    if(drag&&e.target.closest('.belt .drop')){e.preventDefault();e.dataTransfer.dropEffect='link'}
  })
  menu.addEventListener('drop',e=>{
    const id=drag,slot=e.target.closest('.belt .drop')
    endDrag()
    if(!id||!slot||!G.count(id)||items[id].kind!==slot.dataset.v)return
    e.preventDefault()
    if(slot.dataset.v==='ammo'){G.save.arrow=id;G.persist();G.hud.quiver()}
    else acts.quick(id)
    state.item=id;draw()
  })
  menu.addEventListener('dragend',endDrag)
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
    if(state.collection)return `<div class="pack-layout">${hunter()}${setsPage.page(state.collection,state.full,state.piece)}</div>`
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
    if(use){
      const bar=menu.querySelector('[data-forecast]'),html=forecast(G,items[use.dataset.v])
      if(bar&&bar._html!==html){bar.innerHTML=html;bar._html=html}
    }
    if(use&&items[use.dataset.v].kind==='potion'){
      const issue=potionIssue(G,items[use.dataset.v])
      if(use.disabled!==!!issue)use.disabled=!!issue
      if(use.textContent!==(issue||'Use one'))use.textContent=issue||'Use one'
    }
  }
  return {page,acts,tick,reset,finishTrial(){state.trial=null}}
}
