import {jobs,levelCost,paceOf,otherDuty} from './helper-orders.js'
import {parts} from './construction.js'
import {items} from './items.js'
export function helperMenu(G,art,esc,pic,glyph){
  let selected=0,plan='cottage',resource='wood',note=''
  const current=()=>G.helpers.find(selected)||G.helpers.list[0]
  const options=(values,chosen,action,name)=>values.map(k=>`<button data-do="${action}" data-v="${k}" aria-pressed="${k===chosen}">${name(k)}</button>`).join('')
  function bill(k){
    return Object.entries(G.build.cost(parts.get(k))).map(([id,n])=>
      `<span class="${G.count(id)<n?'hr-short':''}" title="${esc(items[id].name)}">${pic(id)} ${G.count(id)}/${n} ${esc(items[id].name)}</span>`).join('')
  }
  function page(){
    const H=G.helpers
    if(!H)return '<p>Open a solo world to send helpers into the field.</p>'
    const h=current(),n=levelCost(h.level),farm=H.farmPlot(h)
    const recruits=(G.world.folk||[]).filter(f=>!H.find(f.id)&&!otherDuty(G,f.id))
    const row=q=>`<button data-do="crewPick" data-v="${q.id}" aria-pressed="${q===h}">
      ${art.mug('mb-'+q.id)}<span><b>${esc(q.name)}</b><small>${jobs[q.job]} · #${q.id}</small></span><em>Lv ${q.level}</em></button>`
    const actor=H.actors.get(h.id),status=actor?.order===h.order&&actor?.action
    const project=h.job==='build'?h.order:h.project?.order
    const stop=h.job==='idle'?'':`<button data-do="crewAct" data-v="idle">${h.job==='build'?'Pause build':'End shift'}</button>`
    return `<section class="hr-layout" data-scroll="helpers">
      <aside><div class="hr-top"><h2>Meebit helpers</h2><button data-do="page" data-v="town">Town</button></div>
        <p>Solo crew · ${H.list.length} / 6</p><div class="hr-crew">${H.list.map(row).join('')}</div>
        ${H.list.length<6?'<h4>More helpers</h4>'+(recruits.length?recruits.map(f=>`<button data-do="crewJoin" data-v="${f.id}">+ Recruit ${esc(f.name||'#'+f.id)}</button>`).join(''):'<p>Move a Meebit into Town to recruit them here.</p>'):''}
        <button class="hr-watch" data-do="crewWatch">${glyph('folk')} ${G.world.journey?'Resume':'Start'} autoplay</button>
        <small>Assigns helpers and spends pack materials in this save. ${G.world.journey?'Expedition '+G.world.journey.cycle+' · '+G.world.journey.wings+' additions.':''}</small>
      </aside>
      <div class="hr-main">
        <div class="hr-profile"><canvas data-live="mb-${h.id}:0"></canvas><div>
          <small>${jobs[h.job]} · ${h.done} tasks completed</small>
          <div class="hr-top"><h2>${esc(h.name)} <em>Lv ${h.level}</em></h2>${stop}</div>
          <progress value="${n?h.xp:1}" max="${n||1}"></progress>
          <p>${n?h.xp+' / '+n+' XP':'Max level'} · +${Math.round((paceOf(h)-1)*100)}% work speed · ${8+2*h.level} guard damage</p>
          <b>${esc(h.job!=='idle'&&status||h.report)}</b>
          ${h.job!=='idle'&&status&&status!==h.report?'<small>'+esc(h.report)+'</small>':''}
        </div></div>
        <div class="hr-message" role="status">${esc(note||'Close the menu to work. Changing jobs pauses a building plan until you resume it.')}</div>
        <div class="hr-jobs">
          <article><h3>${glyph('camp')} Build a home</h3>
            ${project?`<p>${H.planOf(project.plan).name} · ${project.step} of ${H.planOf(project.plan).tiles.length} pieces built. ${h.project?'Resume with the next piece or leave this site unfinished.':'Pause or change jobs to return to this plan later.'}</p>
            <progress value="${project.step}" max="${H.planOf(project.plan).tiles.length}"></progress>
            ${h.project?'<div class="hr-actions"><button class="hr-gold" data-do="crewResume">Resume build</button><button data-do="crewClear">Clear plan, keep pieces</button></div>':''}`:`
            <div class="hr-picks">${options(['cottage','workshop'],plan,'crewPlan',k=>parts.get(k).name)}</div>
            <p>${parts.get(plan).desc} Materials come from your pack one piece at a time.</p>
            <div class="hr-bill">${bill(plan)}</div>
            <div class="hr-actions"><button class="hr-gold" data-do="crewAct" data-v="build">Build nearby</button><button data-do="crewSite">Choose site</button></div>`}
          </article>
          <article><h3>${glyph('leaf')} Farm Bogmint</h3><p>${farm?'Tend the nearest free planter.':'Build and tend a new planter nearby.'} Harvest every 0.7 game days for four herbs and two petals. Level 4 adds one herb.</p>
            ${farm?'':'<div class="hr-bill">'+bill('planter')+'</div>'}
            <button data-do="crewAct" data-v="farm">${farm?'Tend planter':'Plant a garden'}</button></article>
          <article><h3>${glyph('pack')} Gather supplies</h3>
            <p>Search within 23 m of this spot. Each pickup goes into your pack. Level 4 adds one extra.</p>
            <div class="hr-picks">${options(H.choices,resource,'crewResource',k=>k==='any'?'Any':items[k].name)}</div>
            <button data-do="crewAct" data-v="gather">Gather here</button></article>
          <article><h3>${glyph('shield')} Guard me</h3><p>Follow me and strike nearby monsters I engage. Each level adds two damage. Guards stay out of boss and siege fights.</p>
            <button data-do="crewAct" data-v="guard">Assign guard</button></article>
        </div>
      </div></section>`
  }
  function act(job){
    const h=current()
    note=G.helpers.assign(h.id,job,job==='build'?plan:resource)
    if(!note)note=h.name+' · '+h.report
  }
  return {page,acts:{
    crewPick(id){selected=+id;note=''},
    crewJoin(id){if(G.helpers.join(id)){selected=+id;note='Joined the crew';G.folk.recast()}},
    crewPlan(k){plan=k;note=''},crewResource(k){resource=k;note=''},
    crewAct:act,
    crewResume(){
      const h=current()
      note=G.helpers.assign(h.id,'build','resume')||h.name+' · '+h.report
    },
    crewClear(){
      const h=current()
      if(!h.project)return
      delete h.project
      if(h.job==='idle')h.report='Off duty'
      note='Plan cleared. Finished pieces stay in the world.'
      G.persist()
    },
    crewSite(){
      if(!G.helpers.available()){note='Return to the field on foot first';return}
      const id=current().id,B=G.build
      G.ui.close();B.choose(B.pieces.indexOf(parts.get(plan)));B.toggle(true)
      B.commission={id,plan}
      G.hud.toast('Click to assign · R rotate · B cancel')
    },
    crewWatch(){if(!G.startAutoplay())note='Start from a saved solo world, outdoors on foot.'}
  }}
}
