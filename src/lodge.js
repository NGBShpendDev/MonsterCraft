import {boards,items,gear,weapons,loot} from './items.js'
import {species} from './beasts.js'
import {dens} from './layout.js'
import {styles} from '../ape/styles.js'
import {company,duties,gap,home,delivery} from './garrison-rules.js'
import {route,enqueue,seals,locked} from './hunt-route.js'

const calm=matchMedia('(prefers-reduced-motion: reduce)')
const title=s=>s.charAt(0).toUpperCase()+s.slice(1)
const weak=z=>styles[z.weak]?.name||title(z.weak)
const icons={brawn:'fist',magic:'staff',lightning:'bolt',ice:'ice',fire:'flame',bow:'bow',water:'water'}
const land=b=>dens.find(d=>d.id===b.spot)?.name||'Sealed Temple'
const compass=(a,b)=>['N','NE','E','SE','S','SW','W','NW'][Math.round(Math.atan2(b.x-a.x,a.z-b.z)*4/Math.PI+8)%8]
const details={
  cone:'Dodge past the shoulder',line:'Step to one side',ring:'Move beyond the ring',
  circle:'Leave the impact zone',bolt:'Strafe the volley'
}

export function createLodge(G,{menu,pic,glyph,esc,sel,jobPanel,boardSpot,meter,search}){
  const stars=()=>new Set(Array.isArray(G.save.huntStars)?G.save.huntStars:[])
  const travel=spot=>Math.round(gap(spot,G.p))+' m '+compass(G.p,spot)
  const living=id=>G.beasts.find(m=>m.kind===id&&!m.dead&&!m.gone)
  const btn=(k,v,t,on=false,extra='')=>`<button data-do="${k}" data-v="${v}" aria-pressed="${!!on}" ${extra}>${t}</button>`
  const name=b=>locked(G.save,b.id)?'Sealed Temple':species[b.id].name
  function library(target){
    const s=G.save,favs=stars(),routeIds=route(s),filter=sel.huntFilter||'all'
    const order=[...boards],dist=b=>gap(G.p,boardSpot(b))
    if(sel.huntSort==='coins')order.sort((a,b)=>b.coins-a.coins)
    if(sel.huntSort==='near')order.sort((a,b)=>dist(a)-dist(b))
    return `<section class="lodge-left quarry-list" data-scroll="quarries">
      <div class="lodge-head quarry-head">
        <small>${glyph('hunt')} ${s.trophies.length} / 9 trophies</small><h2>Great hunts</h2>
        ${search('Quarry, den or weakness')}
        <div class="lodge-filters">
          ${[['all','All'],['open','Unclaimed'],['star',glyph('star')]].map(([k,t])=>btn('huntFilter',k,t,k===filter,k==='star'?'aria-label="Favourites"':'')).join('')}
          <select aria-label="Sort hunts">${[['level','Tier'],['near','Near'],['coins','Coins']].map(([v,n])=>`<option value="${v}" ${sel.huntSort===v?'selected':''}>${n}</option>`).join('')}</select>
        </div>
      </div>
      <div class="lodge-roll">
        ${order.map(b=>{
          const id=b.id,z=species[id],done=s.trophies.includes(id),shut=locked(s,id),i=routeIds.indexOf(id)
          const tags=[name(b),land(b),'tier '+b.tier,shut?'sealed':weak(z)+' '+z.weak+' '+z.title,done?'claimed':'unclaimed']
          return `<button class="quarry" data-entry data-inspect data-do="quarry" data-v="${id}" data-tags="${esc(tags.join(' ').toLowerCase())}" data-star="${favs.has(id)}" data-claimed="${done}" aria-pressed="${b===target}">
            ${shut?glyph('lock'):pic('trophy-'+id)}
            <span><b>${name(b)}</b><small>${shut?seals(s)+' of 8 seals':i===0?'Tracking · '+travel(boardSpot(b)):i>0?'Route stop '+(i+1):sel.huntSort==='near'?travel(boardSpot(b))+' · '+b.coins+' c':'Tier '+b.tier+' · '+b.coins+' coins'}</small></span>
            ${i===0?glyph('hunt'):favs.has(id)?glyph('star'):done?glyph('crown'):''}</button>`
        }).join('')}
        <button data-do="huntClear" hidden>No matches · Clear filters</button>
      </div></section>`
  }
  function sealsRail(){
    const s=G.save
    return `<div class="seal-path"><h4>Temple seals <span>${seals(s)} / 8</span></h4>
      <div>${boards.slice(0,8).map(b=>btn('sealPick',b.id,pic('trophy-'+b.id),s.trophies.includes(b.id),`title="${species[b.id].name}" aria-label="${species[b.id].name}"`)).join('')}</div></div>`
  }
  function centre(b){
    const s=G.save,id=b.id,z=species[id],spot=boardSpot(b),ids=route(s),tracked=ids[0]===id
    if(locked(s,id))return `<div class="sealed">${glyph('lock')}<h2>Sealed Temple</h2><p>Bring down all eight guardians to open the temple. Choose a seal to inspect its guardian.</p>${sealsRail()}
      ${btn('sealPick',boards.find(t=>!s.trophies.includes(t.id)).id,'View next guardian')}</div>`
    const still=sel.huntStill??(s.settings.calm||calm.matches)
    const later=ids.includes(id),full=ids.length>=3&&!later,fav=stars().has(id)
    return `<div class="lodge-title"><small>${land(b)} · Tier ${b.tier}${tracked?' · Tracking':s.trophies.includes(id)?' · Claimed':''}</small>
      <h2>${z.name}</h2><p>${z.title}</p>
      ${btn('huntStar',id,glyph('star'),fav,'aria-label="Favourite hunt"')}</div>
      <div class="specimen"><canvas data-live="${id}:0" data-motion="${sel.pose||'idle'}" data-still="${!!still}" aria-label="${z.name} · drag to turn"></canvas>
        <label class="study-zoom">Zoom <input type="range" min=".65" max="2.6" step=".05" value="${sel.huntZoom||1}" aria-label="Hunt model zoom"></label></div>
      <div class="lodge-stage">
        <div class="lodge-pose">${[['idle','Rest'],['move','Move'],['attack','Strike']].map(([k,n])=>btn('huntPose',k,n,k===(sel.pose||'idle'))).join('')}
          ${btn('huntPause','',still?'Play':'Pause',still)}</div>
        <p>${b.text}</p>
        <div class="lodge-stats">${[['Bounty',b.coins+' coins'],['Journey',travel(spot)],['Weakness',glyph(icons[z.weak])+weak(z)]].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
        <div class="hunt-actions">
          <button data-do="hunt" data-v="${id}" class="lodge-gold">${glyph('hunt')}${tracked?'Stop route':ids.length?'Track instead':'Track hunt'}</button>
          ${ids.length&&!tracked?btn('huntQueue',id,later?'Remove':full?'Route full':'+ Route',later,full?'disabled':''):''}
          <button data-do="huntMap" data-v="${id}">${glyph('map')} Map</button></div>
      </div>`
  }
  function recipe(id,note){
    const d=weapons[id]||gear[id]||items[id]
    return `<button class="lodge-recipe" data-do="lodgeCraft" data-v="${id}">${pic(weapons[id]?'arm-'+id:id)} <span>${d.name}<small>${note}</small></span> ${glyph('craft')}</button>`
  }
  function plan(b){
    const s=G.save,z=species[b.id],m=living(b.id)
    const match=key=>{const w=weapons[key];return w&&(w.element===z.weak||w.school===z.weak)}
    const owned=s.arms.filter(match).sort((a,b)=>weapons[b].power-weapons[a].power)[0]
    const key=z.weak==='magic'?'magic':owned||Object.keys(weapons).find(k=>match(k)&&weapons[k].cost)
    const hand=s.hand==='magic'?'magic':s.hand==='bow'?s.bow:s.weapon
    const bar=(label,value,total,caption)=>`<div class="lodge-bar${label.endsWith('health')||label==='Health'?' health':''}"><span>${label}</span><b>${caption}</b>${meter(value,total)}</div>`
    return `<h3>Field notes</h3><div class="lodge-weak">${glyph(icons[z.weak])}<span>${weak(z)} <small>Matching hits deal 30% more</small></span></div>
      ${key==='magic'||owned?`<button data-do="wield" data-v="${key}" ${hand===key?'disabled':''}>${hand===key?'Equipped':'Equip'} · ${key==='magic'?'Magic':weapons[key].name}</button>`:key?recipe(key,'View counter weapon'):''}
      <h4>Vital points <span>${z.xp} base XP</span></h4>
      ${bar(m?'Health':'Base health',m?.hp??z.hp,m?.max||z.hp,Math.ceil(m?.hp??z.hp)+' HP')}
      ${Object.entries(z.parts||{}).map(([k,n])=>{
        const broken=m?.broken?.includes(k),hp=broken?0:!G.net.auth?n:Math.ceil(m?.partHp?.[k]??n)
        return bar(title(k),hp,n,broken?'Broken':hp+' to break')
      }).join('')}
      <small>Break a part to knock the beast down for 3.2 seconds.</small>
      <h4>Attack patterns <span>Base windup</span></h4>
      ${z.moves.map(a=>`<details><summary>${title(a.id)}${a.rage?' · Rage':''}<b>${a.wind} s</b></summary><small>${title(a.shape)} · ${a.dmg} base damage${a.elem?' · '+a.elem:''}<br>${details[a.shape]||'Watch the warning and dodge.'}</small></details>`).join('')}
      ${s.guide[b.id]?btn('lodgeGuide',b.id,'Open field guide'):''}`
  }
  function spoils(b){
    const id='trophy-'+b.id
    return `<h3>Carving & spoils</h3>
      <div class="lodge-weak">${pic(id)}<span>${species[b.id].name}<small>${G.count(id)} trophies in pack</small></span></div>
      <p>Hold E to carve up to ${G.growth.rank('apex')?6:4} times. Get a trophy on the first carve, then a 50% chance per carve.</p>
      <h4>Base drops <span>Per carve</span></h4>
      ${loot.boss.map(([k,p,lo,hi])=>`<div class="lodge-drop">${pic(k)} <span>${items[k].name} × ${lo}–${hi}</span><b>${Math.round(p*100)}%</b></div>`).join('')}
      <h4>Trophy recipes</h4>
      ${Object.entries({...weapons,...gear}).filter(([,v])=>v.cost?.[id]).map(([k])=>recipe(k,saved(k)?'Owned':'View in Craft')).join('')||'<small>Keep this trophy for your collection.</small>'}`
  }
  const saved=k=>G.save.arms.includes(k)||G.save.owned.includes(k)
  function packing(){
    return `<h3>Pack check</h3><p>Choose a supply to inspect its recipe and pin missing materials in Craft.</p>
      ${['salve','antidote','tonic','arrow'].map(id=>recipe(id,G.count(id)+' in pack · '+items[id].desc)).join('')}
      ${btn('page','bag','Change equipment')}`
  }
  function jobs(){
    const s=G.save
    return `<h3>Jobs · ${s.jobs.length} / 4</h3>${G.dispatch.tracker(true)}
      ${s.jobs.map(jobPanel).join('')||'<p>Take a job at a town notice board. Return to the same board to collect your pay.</p>'}
      <button data-do="nearestBoard">${glyph('map')} Find nearest board</button>
      <button data-do="page" data-v="journal">Field journal <kbd>Shift + M</kbd></button>`
  }
  function page(){
    const s=G.save,ids=route(s)
    const b=boards.find(v=>v.id===(sel.quarry||s.hunt))||boards.find(v=>!s.trophies.includes(v.id))||boards[0]
    const shut=locked(s,b.id)
    const tab=shut?'jobs':sel.huntTab||(s.jobs.length?'jobs':'plan')
    const content={jobs,plan,packing,spoils}
    return `<div class="lodge ${s.settings.calm?'low-motion':''}">
      ${library(b)}
      <section class="lodge-centre hunt-show" data-scroll="quarry-${b.id}">${centre(b)}</section>
      <aside class="lodge-right assignments" data-scroll="intel-${tab}-${b.id}">
        ${ids.length?`<div class="lodge-route"><h4>Hunt route <span>${ids.length} / 3</span></h4>
          ${ids.map((id,i)=>btn('sealPick',id,(i+1)+' · '+species[id].name,i===0)).join('')}
          <small>${ids.length>1?'Next hunt starts on victory.':'Choose another hunt to add a stop.'}</small></div>`:''}
        ${shut?'':`<nav class="lodge-tabs">${[['plan','Intel'],['packing','Kit'],['spoils','Loot'],['jobs','Jobs'+(s.jobs.length?' '+s.jobs.length:'')]].map(([k,t])=>btn('huntTab',k,t,tab===k)).join('')}</nav>`}
        <div class="lodge-copy">${content[tab](b)}</div>
        ${shut?'':sealsRail()}
        <button data-do="keepOpen">${glyph('shield')} Castle team · ${company(G.world).length} / 6</button>
      </aside></div>`
  }
  function mount(){
    const q=k=>menu.querySelector(k),field=q('.lodge-head input'),sort=q('.lodge-head select'),zoom=q('.study-zoom input')
    if(zoom)zoom.oninput=()=>sel.huntZoom=zoom.valueAsNumber
    if(!field)return
    function filter(){
      const text=(sel.huntQuery=field.value).trim().toLowerCase(),mode=sel.huntFilter
      let count=0
      for(const row of menu.querySelectorAll('.lodge-roll [data-entry]')){
        const d=row.dataset
        row.hidden=!(d.tags.includes(text)&&(mode!=='star'||d.star==='true')&&(mode!=='open'||d.claimed==='false'))
        if(!row.hidden)count++
      }
      q('[data-do=huntClear]').hidden=!!count
    }
    field.value=sel.huntQuery||'';field.oninput=filter;filter()
    sort.onchange=()=>{sel.huntSort=sort.value;G.ui.draw();q('.lodge-head select').focus({preventScroll:true})}
  }
  const acts={
    quarry(id){sel.quarry=id;sel.pose='idle';sel.huntZoom=1},
    sealPick(id){acts.huntClear();acts.quarry(id);sel.huntTab='plan'},
    huntClear(){sel.huntFilter='all';sel.huntQuery=''},
    huntPose(p){sel.pose=p},
    huntPause(_,b){sel.huntStill=b.getAttribute('aria-pressed')!=='true'},
    huntFilter(v){sel.huntFilter=v},
    huntTab(v){sel.huntTab=v},
    huntQueue(id){enqueue(G.save,id);G.persist()},
    huntStar(id){
      const set=stars()
      if(set.has(id))set.delete(id);else set.add(id)
      G.save.huntStars=[...set];G.persist()
    }
  }
  function hud(){
    const s=G.save,w=G.world,id=s.hunt,site=G.build.list.get(w.garrison?.post)
    let html=''
    if(id&&species[id]&&G.huntSpot()){
      const ids=route(s),z=species[id],m=living(id),near=m&&gap(G.p,m.pos)<55
      const cures=G.count('salve')+G.count('elixir')
      const note=near?(m.enraged?'Enraged · ':'')+Math.ceil(m.hp)+' HP · '+(m.broken?.length||0)+' broken':
        cures?cures+' healing item'+(cures>1?'s':'')+' in pack':'No healing potions · Craft J'
      html=`<div class="hunt-watch"><b>${near?z.name:'Weak to '+weak(z)+' · +30%'}</b><small>${note}</small>
        ${near?meter(m.hp,m.max):''}${ids[1]?`<small>Next · ${species[ids[1]].name}</small>`:''}</div>`
    }
    const crew=company(w)
    if(crew.length&&site&&gap(G.p,site)<45){
      const n=crew.filter(m=>!duties[m.role].item).length
      const shift=G.build.war.active?'On watch':!delivery(w).reason?'Supplies ready':'On duty'
      html+=`<div class="crew-watch"><b>Castle · ${n} defending</b><small>${crew.length-n} working · ${shift} · P</small></div>`
    }
    return html
  }
  return {page,mount,acts,hud}
}
