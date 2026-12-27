import {tames} from './pets.js'
import {guideTier} from './growth.js'

// Filter in place. Keeping the canvases mounted preserves their camera, pose and drag state.
export function createIndex(G,{menu,pic,glyph,esc,sel,meter,flag}){
  const q=s=>menu.querySelector(s)
  const search=text=>`<label class="folio-find"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="m12 12 6 6"/></svg>
    <input type="search" maxlength="60" aria-label="${text}" placeholder="${text}" autocomplete="off"><kbd>/</kbd></label>`
  menu.addEventListener('keydown',e=>{
    const field=q('.folio-find input')
    if(!field||e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return
    if(e.key==='/'&&!e.target.matches('input,textarea,select')){
      e.preventDefault();e.stopPropagation();field.select()
    }
    if(e.target===field&&['Enter','ArrowDown'].includes(e.key)){
      e.preventDefault();e.stopPropagation()
      const first=q('[data-entry]:not([hidden])')
      const b=first?.matches('button')?first:first?.querySelector('button:enabled')
      b?.focus()
      if(b?.matches('[data-inspect]'))b.click()
    }
  })
  function guide(){
    const list=q('.guide>.grow')
    const stats=G.save.guide
    const complete=Object.keys(stats).filter(k=>guideTier(k,stats[k])>=3).length
    list.insertAdjacentHTML('afterbegin',`<div class="guide-search">${search('Search known beasts')}
      <select aria-label="Study filter"><option value="all">All species</option><option value="known">Discovered</option>
      <option value="tame">Known tameables</option><option value="study">Still studying</option><option value="done">Fully studied</option></select>
      <span>${complete} mastered</span></div>`)
    for(const b of list.querySelectorAll('.beast')){
      const k=b.dataset.v,record=stats[k],tier=record?guideTier(k,record):0
      b.dataset.entry=''
      b.dataset.filters=[record?'known':'',!b.classList.contains('dark')&&tames[k]?'tame':'',record&&tier<3?'study':'',tier===3?'done':''].join(' ')
    }
    q('.guide .show').classList.add('scene')
  }
  function roster(town){
    const list=q('.roster')
    if(!list)return
    const l=G.world.folk||[],names={stall:'Stalls',walk:'Walkers',guard:'Guards'}
    const info=town?`<div class="town-counts">${Object.entries(names).map(([job,label])=>`<span><b>${l.filter(f=>f.job===job).length}</b>${label}</span>`).join('')}</div>${meter(l.length,24)}`:''
    list.insertAdjacentHTML('afterbegin',`<div class="roster-head">${flag(town?'Lanternrest':'Your stable')}${info}${search(town?'Name, job or number':'Find a companion')}</div>`)
    for(const b of list.querySelectorAll('.mate,.faces button')){
      b.dataset.entry=''
      if(town){
        const id=+b.dataset.v,person=l.find(f=>f.id===id)
        b.dataset.extra=[id,person&&names[person.job],G.folk.find(id)?.name].filter(Boolean).join(' ')
      }
    }
  }
  function settings(){
    const keys=q('.keys')
    if(!keys)return
    keys.insertAdjacentHTML('beforebegin',search('Find a key or action'))
    for(const k of keys.querySelectorAll('kbd')){
      const item=document.createElement('div')
      item.dataset.entry=''
      const label=k.nextElementSibling
      keys.insertBefore(item,k);item.append(k,label)
    }
    const look=q('[data-set=look]')
    if(!look)return
    const output=document.createElement('output')
    look.after(output)
    look.oninput=()=>output.textContent=Number(look.value).toFixed(1)+'×'
    look.oninput()
    const titles=q('.set-list').querySelectorAll('h4')
    titles.forEach((el,i)=>el.insertAdjacentHTML('afterbegin',glyph(['sun','bell','gear'][i])))
    const group=document.createElement('nav')
    group.className='jump-links'
    for(const h of titles){
      const b=document.createElement('button')
      b.textContent=h.textContent.split(' and ')[0]
      b.onclick=()=>{
        const section=q('.set-list'),top=section.getBoundingClientRect().top
        const sticky=q('.pause-actions')?.offsetHeight||0
        section.scrollTop+=h.getBoundingClientRect().top-top-sticky-6
        if(section.scrollHeight<=section.clientHeight)h.scrollIntoView({block:'nearest'})
        h.tabIndex=-1;h.focus({preventScroll:true})
      }
      group.append(b)
    }
    q('.set-list h3').after(group)
  }
  function mount(pg){
    if(pg==='beasts'&&q('.guide'))guide()
    else if(pg==='town'||pg==='beasts'){
      q('.show')?.classList.add('scene')
      roster(pg==='town')
    }else if(pg==='settings'||pg==='help')settings()
    const field=q('.folio-find input')
    if(!field)return
    const pick=q('.guide-search select')
    const key=pg+'-'+field.placeholder
    if(sel.queryKey!==key){sel.queryKey=key;sel.folioQuery='';sel.studyFilter='all'}
    field.value=sel.folioQuery||''
    if(pick)pick.value=sel.studyFilter||'all'
    const entries=[...menu.querySelectorAll('[data-entry]')]
    const note=document.createElement('small')
    note.className='no-results';note.setAttribute('role','status')
    field.parentElement.after(note)
    const groups=menu.querySelectorAll('.beasts,.faces')
    function filter(){
      sel.folioQuery=field.value
      const words=field.value.toLowerCase().trim().split(/\s+/)
      const mode=sel.studyFilter=pick?.value||'all'
      const shown=entries.filter(row=>{
        const text=[row.textContent,row.dataset.extra, row.dataset.materials].join(' ').toLowerCase()
        row.hidden=!words.every(w=>text.includes(w))||mode!=='all'&&!row.dataset.filters?.split(' ').includes(mode)
        return !row.hidden
      })
      groups.forEach(g=>{g.hidden=!g.querySelector('[data-entry]:not([hidden])');g.previousElementSibling.hidden=g.hidden})
      note.hidden=shown.length>0||!entries.length
      note.textContent=note.hidden?'':'No matches'
    }
    field.oninput=()=>{
      filter()
      menu.querySelectorAll('.grid,.market .list,.roster,.guide>.grow').forEach(e=>e.scrollTop=0)
    }
    if(pick)pick.onchange=field.oninput
    filter()
  }
  return {mount,search}
}
