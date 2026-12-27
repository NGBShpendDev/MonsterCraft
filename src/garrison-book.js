import {capacity,company,delivery,duties,employed,gap,home,post} from './garrison-rules.js'
import {items} from './items.js'
import {LAST} from './crowd.js'

const pageSize=12
const clean=n=>String(n||'').replace(/[^\p{L}\p{N} '_-]/gu,'').trim().slice(0,14)
const postName=b=>b.k==='nightfire'?'Ember beacon':'War standard'
export function castleBook(G,{sel,art,pic,glyph,esc}){
  const w=()=>G.world,team=()=>company(w()),kit=()=>G.folk.crowd
  const label=()=>kit().kit?'Meebit':'Resident'
  const named=id=>w().folk?.find(p=>p.id===id)?.name||''
  const title=h=>h.name||label()+' '+h.mb
  const member=id=>team().find(h=>h.mb===id)
  const selected=()=>sel.mb||team()[0]?.mb||kit().kinds[0]?.id||8506
  const frozen=()=>!G.net.auth||G.build.war.active||G.assault?.active||G.siege?.active
  const distance=b=>Math.round(gap(G.p,b))+' m'
  function entry(id){
    const h=member(id)
    return `<button class="keep-entry" data-do="keepOpen" data-v="${id}">${glyph('shield')} <span>Castle team · ${team().length} / ${capacity}<small>${h?duties[h.role].title+' · Manage assignment':'Recruit for work or battle'}</small></span> ›</button>`
  }
  function order(task,fields,message){
    if(frozen())return
    if(task==='deliver'&&G.net.online){
      const {day,clock,rainAim}=w()
      G.net.send('clock',{day,clock,rainAim})
    }
    if(!w().op({k:'muster',task,id:'team',...fields})){
      G.hud.toast('Order unavailable. Check the roster and castle.');return
    }
    sel.keepFire=sel.keepRole=sel.keepName=null
    sel.report=message;G.hud.toast(message)
  }
  let last
  const shiftKey=()=>[w().day,frozen(),w().builds.length,w().garrison?.lastDay].join('/')
  function screen(){
    last=shiftKey()
    const world=w(),crew=team(),site=home(world),id=selected(),h=member(id),locked=frozen()
    const role=sel.keepRole||h?.role||'archer',job=duties[role],traveling=G.party?.active.includes(id),busy=traveling||employed(world,id)
    const blocked=locked||busy||(!h&&crew.length>=capacity)
    const name=sel.keepName??h?.name??named(id)
    const candidates=new Set([...(world.folk||[]).map(f=>f.id),...kit().kinds.map(k=>k.id)])
    const ids=[...candidates].filter(v=>!member(v)&&!G.party?.active.includes(v))
    const pages=Math.max(1,Math.ceil(ids.length/pageSize)),at=sel.recruits=Math.min(sel.recruits||0,pages-1)
    const slot=(v)=>`<button data-do="keepPick" data-v="${v}" title="${esc(named(v)||label()+' '+v)}" aria-pressed="${v===id}">${art.mug('mb-'+v)}<small>${v}</small></button>`
    const posts=world.builds.filter(post).sort((a,b)=>gap(G.p,a)-gap(G.p,b))
    const {chest,goods,reason}=delivery(world)
    const defenders=crew.filter(m=>!duties[m.role].item).length
    const readOnly=!G.net.auth?'Host manages this team':locked?'Orders locked during battle':''
    const choices=Object.entries(duties).map(([key,d])=>`<button data-do="keepRole" data-v="${key}" aria-pressed="${key===role}" style="--job:${d.colour}">${glyph(d.icon)} ${d.title}</button>`).join('')
    return `<div class="lodge keep-book ${G.save.settings.calm?'low-motion':''}">
      <section class="lodge-left" data-scroll="crew">
        <div class="lodge-head"><small>${glyph('shield')} Castle team · ${crew.length} / ${capacity}</small><h2>Garrison</h2></div>
        <div class="keep-team">${crew.map(m=>`<button data-do="keepPick" data-v="${m.mb}" aria-pressed="${m.mb===id}" style="--job:${duties[m.role].colour}">
          ${art.mug('mb-'+m.mb)}<span><b>${esc(title(m))}</b><small>${duties[m.role].title} · #${m.mb}</small></span>${glyph(duties[m.role].icon)}</button>`).join('')||'<p>Choose a recruit below or enter their number. Your roster stays in this world.</p>'}</div>
        <h4>Recruits <span>${ids.length} available to view</span></h4>
        <div class="keep-faces">${ids.slice(at*pageSize,(at+1)*pageSize).map(slot).join('')}</div>
        <div class="keep-pager"><button data-do="crewPage" data-v="-1" aria-label="Previous recruits" ${!at?'disabled':''}>‹</button>${at+1} / ${pages}<button data-do="crewPage" data-v="1" aria-label="Next recruits" ${at+1>=pages?'disabled':''}>›</button></div>
      </section>
      <section class="lodge-centre" data-scroll="recruit-${id}">
        <div class="lodge-title"><small>${label()} #${id} · ${h?'On the roster':'Candidate'}</small>
          <h2>${esc(name||label()+' '+id)}</h2></div>
        <div class="specimen"><canvas data-live="mb-${id}:0" aria-label="Turn recruit"></canvas></div>
        <div class="crew-lookup"><input id="crew-number" type="number" min="1" max="${LAST}" value="${id}" aria-label="${label()} number">
          <button data-do="crewFind">Look up</button><button data-do="keepTown">Town</button></div>
        <label class="keep-name">Name <input id="crew-name" maxlength="14" value="${esc(name)}" placeholder="Optional" autocomplete="off"></label>
        <div class="keep-roles">${choices}</div>
        <p>${job.text}</p>
        <div class="keep-buttons">${sel.keepFire===id?`<button data-do="keepCancel">Keep</button><button data-do="keepDismiss" data-v="${id}">Confirm release</button>`:
          `${h?`<button data-do="keepDismiss" data-v="${id}" ${locked?'disabled':''}>Release</button>`:''}
          <button class="lodge-gold" data-do="keepHire" data-v="${id}" data-locked="${!!blocked}" ${blocked||kit().kit&&kit().state(id)!=='ready'?'disabled':''}>
          ${readOnly||(traveling?'In your party':busy?'On a shop shift':blocked?'Roster full':h?'Save assignment':'Recruit '+job.title)}</button>`}</div>
        <small class="keep-state" role="status">${esc(sel.report||'')}</small>
      </section>
      <section class="lodge-right" data-scroll="castle">
        <h3>${site?postName(site):'Castle orders'}</h3>
        <small>${site?'Posted · '+distance(site):'Team in reserve'}</small>
        ${posts.length?`<div class="keep-posts">${posts.map((b,i)=>`<button data-do="keepPost" data-v="${esc(b.id)}" aria-pressed="${b.id===site?.id}" ${locked?'disabled':''}>${glyph('home')} ${i+1}. ${postName(b)} · ${distance(b)}</button>`).join('')}</div>`:
          '<p>Build a War standard with 3 timber and 4 fibre, or use the Marsh keep plan. Press B outside to build.</p>'}
        ${site?'<button data-do="crewMark" data-v="post">Mark castle on map</button>':'<small>Choose a post to send everyone to the castle.</small>'}
        <h4>Team orders</h4><p>Set roles across the roster. You can adjust each assignment afterward.</p>
        <div class="keep-drills">${[['mixed','Balanced'],['supply','Work'],['watch','Battle']].map(([v,n])=>`<button data-do="keepDrill" data-v="${v}" ${!crew.length||locked?'disabled':''}>${n}</button>`).join('')}</div>
        <h4>Daily shift <span>Day ${world.day}</span></h4>
        <div class="keep-goods">${Object.entries(goods).map(([k,n])=>`<span>${pic(k)} ${n} ${items[k].name}${k==='arrow'?'s':''}</span>`).join('')||'No trades assigned'}</div>
        <small>One delivery per world day to the nearest chest within 24 m of your post.</small>
        <button data-do="keepSupply" ${locked||reason?'disabled':''}>${reason||'Deliver supplies'}</button>
        ${chest?`<button data-do="crewMark" data-v="chest">Mark chest · ${distance(chest)}</button>`:''}
        <h4>Castle defense <span>${defenders} defender${defenders===1?'':'s'}</span></h4>
        <p>Press E at your chosen standard or beacon to face three monster waves. Only the host issues orders.</p>
        <button data-do="page" data-v="hunts">Great hunts <kbd>L</kbd></button>
      </section></div>`
  }
  function mount(menu){
    const number=menu.querySelector('#crew-number'),name=menu.querySelector('#crew-name')
    number.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();menu.querySelector('[data-do=crewFind]').click()}}
    name.oninput=()=>sel.keepName=name.value
    tick(menu)
  }
  function tick(menu){
    if(last!==shiftKey()&&!menu.querySelector('input:focus')){G.ui.draw();return}
    if(!kit().kit)return
    const hire=menu.querySelector('[data-do=keepHire]')
    if(!hire||hire.dataset.locked==='true')return
    const state=kit().state(+hire.dataset.v),msg=menu.querySelector('.keep-state')
    hire.disabled=state!=='ready'
    const text=state==='ready'?sel.report||'':state==='offline'||state==='missing'?'Unavailable · choose a loaded recruit':'Loading recruit…'
    if(msg.textContent!==text)msg.textContent=text
  }
  function pick(id){
    sel.mb=+id;sel.keepFire=sel.keepRole=sel.keepName=sel.report=sel.mbname=sel.job=null
  }
  const acts={
    keepOpen(id){sel.keep=true;pick(id||selected());if(G.ui.page!=='town')G.ui.open('town')},
    keepTown(){sel.keep=false;pick(selected())},
    keepPick:pick,
    crewPage(d){sel.recruits=Math.max(0,(sel.recruits||0)+Number(d))},
    crewFind(){const n=+document.querySelector('#crew-number').value
      if(Number.isInteger(n)&&n>0&&n<=LAST)pick(n)
      else sel.report='Choose a number from 1 to '+LAST.toLocaleString('en-US')},
    keepRole(v){sel.keepRole=v;sel.keepFire=sel.report=null},
    keepHire(id){
      if(G.party?.active.includes(+id))return
      const h=member(+id),name=clean(sel.keepName??h?.name??named(+id))
      if(kit().kit&&kit().state(+id)!=='ready')return
      order('assign',{mb:+id,role:sel.keepRole||h?.role||'archer',name},h?'Assignment updated':home(w())?'Recruit deployed':'Recruited · choose a post')
    },
    keepCancel(){sel.keepFire=null},
    keepDismiss(id){
      if(sel.keepFire!==+id){sel.keepFire=+id;return}
      order('release',{mb:+id},'Released from castle duty')
    },
    keepPost(id){order('post',{id},'Team deployed to the castle')},
    keepDrill(plan){order('drill',{plan},'Team orders updated')},
    keepSupply(){const {reason,chest}=delivery(w());if(!reason)order('deliver',{id:chest.id,day:w().day},'Supplies delivered to the chest')},
    crewMark(k){
      const b=k==='post'?home(w()):delivery(w()).chest
      if(b){G.marker={x:b.x,z:b.z,name:k==='post'?postName(b):'Supply chest'};G.persist();G.ui.open('map')}
    }
  }
  return {entry,screen,mount,tick,acts}
}
