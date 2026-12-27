import {species} from './beasts.js'
import {tames} from './pets.js'
import {guideTier} from './growth.js'
import {ridingBook,ridingActions,drill,mountDrill} from './riding-book.js'
import {stablePage} from './den-care.js'
import {guidePage,supply} from './den-guide.js'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
export function createMenagerie(G,ui){
  const {sel,glyph,esc,art}=ui
  const calm=()=>reduced.matches||G.save.settings?.calm
  const pets=()=>G.save.pets,find=id=>G.pets.find(id)
  const options=(id,items)=>items.map(([k,v])=>`<option value="${k}" ${sel[id]===k?'selected':''}>${v}</option>`).join('')
  const clear=()=>{sel.free=null;sel.replaceSkill=null}
  function choose(id,guide){
    clear()
    sel.btab=guide?'guide':'mine'
    if(guide)sel.kind_=id
    else sel.pet=id
    sel.view=null;sel.zoom=1
  }
  function portrait({move=0,k,title,id,tint=0,colour,sub,caption,actions,hidden=false}){
    const still=sel.still??calm(),mode=sel.view||'idle'
    const modes=[['idle','Rest'],...(G.practice==='bestiary'?[['walk','Walk']]:[]),['move','Run'],['attack','Strike'],...(tames[k]?.fly?[['fly','Fly']]:[])]
    return `<section class="den-stage" style="--coat:${colour||'#ebc77d'}" data-scroll="stage-${k}">
      <div class="den-title"><small>${sub}</small>
        ${id?`<input id="petname" aria-label="Rename companion" title="Rename companion" data-pet="${esc(id)}" maxlength="14" value="${title}" autocomplete="off">`:`<h2>${title}</h2>`}</div>
      <div class="den-window ${hidden?'silhouette':''}">
        <canvas data-live="${k}:${tint||0}" data-motion="${mode}" data-move="${move}" data-still="${!!still}" aria-label="${title} · drag to turn"></canvas>
        ${hidden?'':`<label class="study-zoom">Zoom <input aria-label="Model zoom" type="range" min=".65" max="2.7" step=".05" value="${sel.zoom||1}"></label>`}
      </div>
      ${hidden?'':`<nav class="den-pose">${modes.map(([v,label])=>`<button data-do="beastView" data-v="${v}" aria-pressed="${v===mode}">${label}</button>`).join('')}
        <button data-do="denPause" aria-pressed="${!!still}">${still?'Play':'Pause'}</button></nav>`}
      <p>${caption}</p><div class="den-actions">${actions}</div>
    </section>`
  }
  function library(rows,guide,filters){
    const riding=guide==='ride',id=riding?'ride':guide?'wild':'stable',title=riding?'Mounts':guide?'Field guide':'Companions'
    return `<section class="den-book">
      <h2>${glyph(guide?'study':'paw')}${title}</h2>
      <div class="den-find ${guide?'guide-search':''}">
        <label class="folio-find">${glyph('hunt')}<input type="search" aria-label="Search ${title}" value="${esc(sel[id+'Text']||'')}" placeholder="${riding?'Mount or terrain':guide?'Species, habitat, bait':'Name, trait or role'}" maxlength="60" autocomplete="off"><kbd>/</kbd></label>
        <select aria-label="${title} filter">${options(id+'Filter',filters)}</select>
        <small role="status"></small>
      </div>
      <div class="den-list" data-scroll="${id}">${rows}<button hidden data-do="clearDen">No matches · Clear filters</button></div>
    </section>`
  }
  Object.assign(ui,{portrait,library,drill:k=>drill(G,k)})
  function first(){
    const on=G.save.tameTrail==='stag'
    return `<div class="den-grid den-start"><section class="nobeasts">
      <small>Beastkeeper · First steps</small><h2>Your first companion</h2>
      <p>Look for a Moss Stag in forest clearings or high meadows. A quiet approach is enough.</p>
      <ol><li><b>Pack Sweet Bait</b>Gather the ingredients, then make it by hand.</li>
      <li><b>Face the stag within 19 m</b>Press <kbd>T</kbd> to throw the bait.</li>
      <li><b>Earn its trust</b>Move close, hold <kbd>E</kbd> while calm and release at the bell. Wait for green to start again.</li></ol>
      ${drill(G,'stag')}${supply(G,ui,'bait-sweet')}</section>
      ${portrait({k:'stag',title:species.stag.name,sub:'Runner · Forest clearings',caption:'Two hearts and a saddle unlock riding.',
        actions:`<button data-do="btab" data-v="guide">Field guide</button><button class="den-primary" data-do="tameTrail" data-v="stag">${glyph('hunt')}${on?'Stop tracking':'Track Moss Stag'}</button>`})}</div>`
  }
  function page(){
    const guide=sel.btab==='guide',ride=sel.btab==='ride',s=G.save,all=Object.keys(species)
    const studied=all.filter(k=>guideTier(k,s.guide[k])===3).length
    const tabs=`<div class="den-top">
      <nav>${[['mine','Stable',pets().length,G.growth.stable()],['guide','Field guide',all.filter(k=>s.guide[k]).length,all.length],['ride','Riding',pets().filter(q=>tames[q.kind].ride).length]].map(([id,n,a,b])=>`<button data-do="btab" data-v="${id}" aria-pressed="${(sel.btab||'mine')===id}">${n} <small>${a}${b?' / '+b:''}</small></button>`).join('')}</nav>
      ${ride?`<small>${G.count('saddle')?'Saddle packed':'Saddle needed'}</small>`:guide?`<small>${studied} fully studied · Beastkeeper ${G.growth.mastery('keeper').level}</small>`:pets().length?`<span>Team ${G.pets.out.length} / ${G.pets.slots()}</span>
        <nav>${[['guard','Defend me'],['wild','Hunt freely'],['calm','Do not fight']].map(([id,n])=>`<button data-do="stance" data-v="${id}" aria-pressed="${id===(s.stance||'guard')}">${n}</button>`).join('')}</nav>`:''}</div>`
    return `<div class="beast-book ${calm()?'low-motion':''} ${G.practice==='bestiary'?'bestiary':''}">${tabs}
      ${ride?ridingBook(G,ui):!guide&&!pets().length?first():`<div class="den-grid">${guide?guidePage(G,ui):stablePage(G,ui)}</div>`}</div>`
  }
  function mount(menu){
    mountDrill(menu)
    const book=menu.querySelector('.den-book'),zoom=menu.querySelector('.study-zoom input')
    if(zoom)zoom.oninput=()=>sel.zoom=zoom.valueAsNumber
    if(!book)return
    const name=menu.querySelector('#petname')
    if(name)name.onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();name.blur()}
    }
    const opponent=menu.querySelector('.den-opponent select')
    if(opponent)opponent.onchange=()=>{sel.rival=opponent.value;G.ui.draw();menu.querySelector('.den-opponent select')?.focus({preventScroll:true})}
    const id=sel.btab==='ride'?'ride':sel.btab==='guide'?'wild':'stable',text=book.querySelector('input'),pick=book.querySelector('select')
    const rows=[...book.querySelectorAll('[data-entry]')],list=book.querySelector('.den-list')
    function filter(){
      const words=(sel[id+'Text']=text.value).trim().toLowerCase().split(/\s+/)
      const opt=sel[id+'Filter']=pick.value
      const shown=rows.filter(b=>{
        const hay=(b.textContent+' '+b.dataset.extra).toLowerCase()
        b.hidden=opt!=='all'&&!b.dataset.flags.split(' ').includes(opt)||!words.every(w=>hay.includes(w))
        return !b.hidden
      })
      book.querySelector('[role=status]').textContent=shown.length+' shown'
      book.querySelector('[data-do=clearDen]').hidden=!!shown.length
    }
    filter()
    text.oninput=pick.onchange=()=>{filter();list.scrollTop=0}
    list.onkeydown=e=>{
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
      e.preventDefault();e.stopPropagation()
      const shown=rows.filter(b=>!b.hidden)
      const i=e.key==='Home'?0:e.key==='End'?shown.length-1:shown.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)
      const next=shown[i]
      if(next){next.focus();next.click()}
    }
    queueMicrotask(()=>{
      if(!book.isConnected)return
      const target=list.querySelector('.on:not([hidden])')
      if(target){
        const a=target.getBoundingClientRect(),b=list.getBoundingClientRect()
        if(a.bottom>b.bottom||a.top<b.top)list.scrollTop+=a.top-b.top-(b.height-a.height)/2
      }
    })
  }
  const acts={
    ...ridingActions(G,sel),
    btab(v){
      if(v==='ride'){
        clear();sel.btab='ride';sel.rideMove=0;sel.rideBattle=false;sel.view=null;sel.zoom=1
        sel.ridePet=G.player.mount?.q.id||sel.pet||sel.ridePet
        return
      }
      choose(v==='mine'?sel.pet:sel.kind_,v==='guide')},
    clearDen(){const id=sel.btab==='ride'?'ride':sel.btab==='guide'?'wild':'stable';sel[id+'Text']='';sel[id+'Filter']='all'},
    beastView(v){sel.view=v;sel.still=false},denPause(){sel.still=!(sel.still??calm())},
    pet(id){choose(id,false)},species(k){choose(k,true)},
    rideStag(){
      if(G.save.tameTrail!=='stag')G.pets.track('stag')
      acts.denSpecies('stag')
    },
    denSpecies(k){choose(k,true);acts.clearDen()},
    denVisit(id){choose(id,false);acts.clearDen();sel.denPage='care'},
    denPage(v){clear();sel.denPage=v},
    swapCompare(id){sel.rival=find(sel.pet||G.pets.latest)?.id||pets().find(q=>G.pets.isOut(q))?.id||pets()[0]?.id;choose(id,false);acts.clearDen()},
    beastStar(k){
      const s=G.save,stars=new Set(Array.isArray(s.beastStars)?s.beastStars:[])
      if(!stars.delete(k))stars.add(k)
      s.beastStars=[...stars];G.persist()
    },
    tameTrail(k){G.pets.track(k);sel.kind_=k},
    stance(v){G.save.stance=v;for(const e of G.pets.out)e.target=null;G.persist()},
    petRide(id){const q=find(id);if(q&&!G.player.mount){G.pets.ride(q);if(G.player.mount)G.ui.close()}},
    petcall(id){clear();sel.pet=id;G.pets.call(find(id));art.cheer()},
    petrest(id){clear();sel.pet=id;G.pets.rest(find(id))},
    petfeed(v,e){clear();sel.pet=e.dataset.p;G.pets.feed(find(sel.pet),v);art.cheer()},
    petskill(v,e){
      const q=find(e.dataset.p),[i,j]=v.split(':').map(Number),pending=sel.replaceSkill
      if(!q)return
      sel.pet=q.id
      if(q.sk[i]!=null&&(pending?.id!==q.id||pending.i!==i||pending.j!==j||pending.level!==q.lvl)){
        sel.replaceSkill={id:q.id,i,j,level:q.lvl};return
      }
      clear();G.pets.choose(q,i,j);art.cheer()
    },
    cancelChoice:clear,
    petfree(v){const q=find(v);if(!q)return;if(sel.free!==v){sel.free=v;return}clear();sel.pet=null;G.pets.release(q)}
  }
  return {page,acts,mount}
}
