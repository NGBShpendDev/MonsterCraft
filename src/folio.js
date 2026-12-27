// Additional field menus use the existing character, craft, combat and world APIs.
import {stations} from './town.js'
import {items,boards,shops,vests,jobsFor,price} from './items.js'
import {settlements,dens,temple} from './layout.js'
import {species} from './beasts.js'
import {styles} from '../ape/styles.js'
import {createChartView} from './folio-map.js'
import {createIndex} from './folio-index.js'

const sizes=[1,5,10,0]
const meter=(n,max)=>`<span class="thread-meter" aria-hidden="true"><i style="width:${Math.min(100,100*n/Math.max(1,max))}%"></i></span>`
const flag=label=>`<span class="ribbon">${label}</span>`
const heading=(title,kicker,icon)=>`<div class="folio-title">${icon}<div>${flag(kicker)}<h2>${title}</h2></div></div>`
const status=(label,value)=>`<div class="folio-line"><span>${label}</span><b>${value}</b></div>`
const quantity=(key,n)=>`<div class="amounts" role="group" aria-label="Quantity">${sizes.filter(v=>v||key==="portion").map(v=>`<button data-do="${key}" data-v="${v}" aria-pressed="${v===n}">${v||'All'}</button>`).join('')}</div>`
const conditions=(id,cost,G)=>G.save.coins<cost?`Need ${cost-G.save.coins} more coins`:`In pack · ${G.count(id)}`
export function createFolio(G,{menu,pic,glyph,esc,sel,arg,plan,jobText,jobPanel,markAt}){
  const chart=createChartView(G,menu)
  const index=createIndex(G,{menu,pic,glyph,esc,sel,plan,meter,flag})
  const findJob=id=>G.save.jobs.find(j=>j.id===id)
  const atBoard=()=>settlements.find(t=>t.id===arg())||settlements[0]
  const boardSpot=t=>({...(t.id==='sovereign'?{...temple,z:temple.z+30}:dens.find(d=>d.id===t.spot)),name:species[t.id].name})
  function hunts(){
    const s=G.save,seals=boards.slice(0,-1).filter(b=>s.trophies.includes(b.id)).length
    const target=boards.find(b=>b.id===(sel.quarry||s.hunt))||boards.find(b=>!s.trophies.includes(b.id))||boards[0]
    const locked=b=>b.id==='sovereign'&&seals<8
    const z=species[target.id],closed=locked(target),spot=boardSpot(target)
    const taken=s.trophies.includes(target.id),tracked=s.hunt===target.id
    const roster=boards.map(b=>{
      const done=s.trophies.includes(b.id)
      return `<button class="quarry" data-do="quarry" data-v="${b.id}" aria-pressed="${b===target}">
        ${locked(b)?glyph('lock'):pic('trophy-'+b.id)}
        <span><b>${locked(b)?'Sealed Temple':species[b.id].name}</b>
        <small>${locked(b)?seals+' of 8 seals':s.hunt===b.id?'Tracking':done?'Trophy claimed':'Tier '+b.tier+' · '+b.coins+' coins'}</small></span>
        ${s.hunt===b.id?glyph('hunt'):done?glyph('crown'):''}</button>`
    }).join('')
    const panel=closed?`<div class="sealed">${glyph('lock')}<h2>Sealed Temple</h2><p>Take the other eight trophies to open the temple.</p>${meter(seals,8)}<small>${seals} / 8 seals</small></div>`:
      `<div class="hunt-name">${flag('Tier '+target.tier+(tracked?' · Tracking':taken?' · Trophy claimed':''))}<h2>${z.name}</h2><p>${target.text}</p></div>
       <div class="specimen"><canvas data-live="${target.id}:0" data-motion="${sel.pose||'idle'}" aria-label="${z.name} · drag to rotate"></canvas></div>
       <div class="hunt-info">
         <div class="pose-controls">${[['idle','Rest'],['move','Move'],['attack','Strike']].map(([k,v])=>`<button data-do="huntPose" data-v="${k}" aria-pressed="${k===(sel.pose||'idle')}">${v}</button>`).join('')}</div>
         <div class="tally">${status('Bounty',target.coins+' coins')}${status('Distance',Math.round(Math.hypot(spot.x-G.p.x,spot.z-G.p.z))+' m')}${status(z.weak?'Weakness':'Tier',z.weak?styles[z.weak]?.name||z.weak:target.tier)}</div>
         <div class="hunt-actions"><button data-do="hunt" data-v="${target.id}" class="big">${glyph('hunt')}${tracked?'Stop tracking':'Track hunt'}</button>
         <button data-do="huntMap" data-v="${target.id}">${glyph('map')}Mark on map</button></div>
       </div>`
    return `<div class="hunters">
      <section class="quarry-list list" data-scroll="quarries"><div class="quarry-head">${heading('Great hunts',s.trophies.length+' / '+boards.length+' trophies',glyph('hunt'))}${meter(s.trophies.length,boards.length)}</div>${roster}</section>
      <section class="hunt-show scene" data-scroll="quarry-${target.id}">${panel}</section>
      <aside class="assignments list" data-scroll="contracts">${heading('Jobs',s.jobs.length+' / 4 active',glyph('study'))}${G.dispatch.tracker(true)}
      ${s.jobs.map(jobPanel).join('')||`<div class="no-jobs"><p>Find work at a notice board in town. Finish the job and return to the same board to collect.</p>
      <button data-do="nearestBoard">${glyph('map')}Find nearest board</button></div>`}
      <button data-do="page" data-v="journal">Field journal <kbd>Shift + M</kbd></button>
      <div class="seals">${flag('Temple seals · '+seals+' / 8')}
        <div>${boards.slice(0,8).map(b=>`<span title="${species[b.id].name}" class="${s.trophies.includes(b.id)?'earned':''}"></span>`).join('')}</div>
        <small>${seals===8?'The temple is open.':'Claim all eight trophies to enter the Sealed Temple.'}</small>
      </div></aside></div>`
  }
  function board(){
    const s=G.save,t=atBoard(),here=s.jobs.filter(j=>j.town===t.id)
    const available=jobsFor(t.id,G.world.day).filter(j=>!s.done.includes(j.id)&&!here.some(q=>q.id===j.id))
    const jobs=available.map(j=>`<div class="contract">${glyph(({gather:'leaf',kill:'hunt',tame:'paw'})[j.type])}
      <div><b>${jobText(j)}</b><small>${j.coins} coins · ${j.xp} XP</small></div>
      <button class="big" data-do="job" data-v="${j.id}" ${s.jobs.length>=4?'disabled':''}>${s.jobs.length>=4?'Jobs full':'Accept'}</button></div>`).join('')
    return `<div class="bulletin">
      <section class="list"><div class="folio-scenery">${heading(t.name,'Notice board · Day '+G.world.day,glyph('study'))}</div>
      ${here.length?flag('Your work here'):''}${here.map(j=>`<div class="contract">${glyph(j.done?'crown':'star')}
        <div><b>${jobText(j)}</b><small>${j.have||0} / ${j.n} · ${j.coins} coins · ${j.xp} XP</small>${meter(j.have||0,j.n)}</div>
        <button data-do="turnin" data-v="${j.id}" ${j.done?'class="big"':'disabled'}>${j.done?'Collect':'In progress'}</button></div>`).join('')}
      ${flag('Available today · '+s.jobs.length+' / 4 accepted')}${jobs||'<p class="dim">No more notices today. Check again tomorrow.</p>'}
      <button data-do="page" data-v="hunts">See all jobs</button></section>
      <aside class="list">${heading('Great hunts',s.trophies.length+' trophies',glyph('hunt'))}
        ${boards.slice(0,8).map(b=>`<button class="hunt ${s.hunt===b.id?'on':''}" data-do="hunt" data-v="${b.id}">${pic('trophy-'+b.id)}<span><b>${species[b.id].name}</b><small>${b.coins} coins ${s.hunt===b.id?'· Tracking':s.trophies.includes(b.id)?'· Taken':''}</small></span></button>`).join('')}</aside>
      </div>`
  }
  const unit=(i,sell)=>{const h=1-.1*G.growth.rank('haggle');return Math.max(1,Math.round(price(i,sell)*(sell?2-h:h)))}
  const amount=(i,sell)=>Math.min(sel.tradeCount??1,sell?G.count(i):Infinity)
  function shop(){
    const s=G.save,sh=shops[arg().kind],sell=!!sel.sell,count=sel.tradeCount??1
    const list=sell?Object.keys(s.bag).filter(i=>items[i].value):sh.sells
    const card=(i,name,desc,c,n,act,icon)=>`<div class="row market-item" data-entry>
      ${pic(icon)}<div class="grow"><b>${name}</b><small>${desc}</small>
      <small class="quote">${act==='vest'?'Cosmetic':sell?'In pack · '+G.count(i):conditions(i,c*n,G)} · ${c} each</small></div>
      <div class="deal"><span class="coin">${n*c}</span><button data-do="${act}" data-v="${i}" ${!sell&&s.coins<c*n?'disabled':''}>${sell?'Sell':'Buy'}${n>1?' × '+n:''}</button>
      ${sell&&G.count(i)>n?`<button data-do="sellall" data-v="${i}">All · ${c*G.count(i)}</button>`:''}</div></div>`
    return `<div class="market"><div class="shopfront">${heading(sh.name,esc(arg().name)+' · '+s.coins+' coins',glyph('pack'))}
      <nav class="pills"><button data-do="buying" class="${sell?'':'on'}">Buy</button><button data-do="selling" class="${sell?'on':''}">Sell</button>
      ${sh.smith?'<button data-do="smith">Make gear</button>':''}</nav></div>
      <div class="folio-tools">${index.search('Search goods')}<span>Quantity</span>${quantity('tradeCount',count)}</div>
      <div class="list two" data-scroll="trade-${sell}">${list.map(i=>card(i,items[i].name,items[i].desc,unit(i,sell),amount(i,sell),sell?'sell':'buy',i)).join('')}
      ${!sell&&sh.vests?Object.entries(vests).filter(([r])=>!s.vests.includes(r)).map(([r,[n,c]])=>card(r,n,'Changes your appearance.',c,1,'vest','vest-'+r)).join(''):''}</div></div>`
  }
  const transfer=(i,take)=>Math.min(sel.portion||Infinity,take?G.world.store[arg()]?.[i]||0:G.count(i))
  function store(){
    const pane=(bag,take)=>{
      const entries=Object.entries(bag).filter(([,n])=>n>0).sort(([a],[b])=>items[a].name.localeCompare(items[b].name))
      return `<section>${heading(take?'Storage chest':'Your pack',entries.length+' stacks · '+(take?'Take out':'Put in'),glyph(take?'home':'pack'))}
        <div class="grid" data-scroll="${take?'chest':'pack'}">${entries.map(([i,n])=>`<button class="cell" data-entry data-do="${take?'take':'put'}" data-v="${i}"
         aria-label="${take?'Take':'Store'} ${transfer(i,take)} ${esc(items[i].name)}">
         ${pic(i)}<b>${n}</b><span>${items[i].name}</span><small>${take?'Take':'Store'} ${transfer(i,take)}</small></button>`).join('')||'<p class="empty">Empty</p>'}</div></section>`
    }
    return `<div class="vault"><div class="folio-tools">${index.search('Search both sides')}<span>Transfer</span>${quantity('portion',sel.portion||0)}</div>
      <div class="lockers">${pane(G.world.store[arg()]||{},true)}${pane(G.save.bag,false)}</div></div>`
  }
  function deposit(id,take){
    const n=transfer(id,take)
    if(!n)return
    if(!take)G.pay({[id]:n})
    G.world.op({k:'store',id:arg(),i:id,n:take?-n:n})
    if(take)G.give(id,n)
  }
  function locate(place){
    markAt(place)
    sel.chart=false
    G.ui.open('map')
  }
  function highlight(j){
    const s=G.save
    return `<button class="pin-work" data-do="focusJob" data-v="${j.id}" aria-pressed="${s.focusJob===j.id}">${s.focusJob===j.id?'Unpin':'Pin to HUD'}</button>`
  }
  function assignments(){
    const s=G.save,focus=findJob(s.focusJob)
    const jobs=focus?[focus]:s.jobs
    return jobs.map(j=>{
      const at=settlements.find(t=>t.id===j.town)
      return `<div class="work-goal ${j.done?'done':''} ${j===focus?'focused':''}">
        <span>${j===focus?glyph('star'):''}${jobText(j)}</span>
        <small>${j.done?'Return to '+at.name:(j.have||0)+' / '+j.n}${focus&&s.jobs.length>1?' · +'+(s.jobs.length-1)+(s.jobs.length===2?' job':' jobs'):''}</small>
        ${meter(j.have||0,j.n)}</div>`
    }).join('')
  }
  const durations=new Map()
  function effects(){
    const left=t=>t<60?Math.ceil(t)+'s':Math.ceil(t/60)+'m'
    const groups=[[G.buffs,{power:'Power',guard:'Tough',mind:'Focus',stam:'Breath',cry:'War cry'}],
      [G.ail,{poison:'Poisoned',burn:'Burning',web:'Webbed',chill:'Chilled'}]]
    return groups.map(([values,names],bad)=>Object.entries(names).map(([k,n])=>{
      const seconds=values[k]-G.t
      if(!(seconds>0)){durations.delete(k);return ''}
      if(durations.get(k)?.end!==values[k])durations.set(k,{end:values[k],total:seconds})
      const percent=Math.min(100,Math.ceil(100*seconds/durations.get(k).total))
      return `<span class="${bad?'bad':''} ${seconds<=5?'expiring':''}" style="--time-left:${percent}%">${n} <b>${left(seconds)}</b></span>`
    }).join('')).join('')
  }
  const acts={
    quarry(id){sel.quarry=id;sel.pose='idle'},
    huntPose(p){sel.pose=p},
    huntMap(id){const b=boards.find(o=>o.id===id);if(b)locate(boardSpot(b))},
    nearestBoard(){
      const dist=q=>Math.hypot(q.x-G.p.x,q.z-G.p.z)
      const station=stations.filter(q=>q.kind==='board').sort((a,b)=>dist(a)-dist(b))[0]
      if(station)locate({...station,name:settlements.find(t=>t.id===station.town).name+' board'})
    },
    focusJob(id){if(findJob(id)){G.save.focusJob=G.save.focusJob===id?null:id;G.persist()}},
    tradeCount(n){sel.tradeCount=+n},
    buy(i){G.trade(i,false,amount(i,false))},
    sell(i){const n=amount(i,true);if(n)G.trade(i,true,n)},
    portion(n){sel.portion=+n},
    put(i){deposit(i,false)},take(i){deposit(i,true)}
  }
  return {hunts,board,shop,store,highlight,assignments,effects,acts,chart,index,
    mount(pg){index.mount(pg);if(pg==='map')chart.mount(sel.chart)}}
}
