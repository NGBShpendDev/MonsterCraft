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
  function townRoster(){
    const list=q('.roster')
    if(!list)return
    const l=G.world.folk||[],names={stall:'Stalls',walk:'Walkers',guard:'Guards'}
    const info=`<div class="town-counts">${Object.entries(names).map(([job,label])=>`<span><b>${l.filter(f=>f.job===job).length}</b>${label}</span>`).join('')}</div>${meter(l.length,24)}`
    list.insertAdjacentHTML('afterbegin',`<div class="roster-head">${flag('Lanternrest')}${info}${search('Name, job or number')}</div>`)
    for(const b of list.querySelectorAll('.mate,.faces button')){
      const id=+b.dataset.v,person=l.find(f=>f.id===id)
      b.dataset.entry=''
      b.dataset.extra=[id,person&&names[person.job],G.folk.find(id)?.name].filter(Boolean).join(' ')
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
    if(pg==='town'){
      q('.show')?.classList.add('scene')
      townRoster()
    }else if(pg==='settings'||pg==='help')settings()
    const field=q('.folio-find input')
    if(!field)return
    const key=pg+'-'+field.placeholder
    if(sel.queryKey!==key){sel.queryKey=key;sel.folioQuery=''}
    field.value=sel.folioQuery||''
    const entries=[...menu.querySelectorAll('[data-entry]')]
    const note=document.createElement('small')
    note.className='no-results';note.setAttribute('role','status')
    field.parentElement.after(note)
    const groups=menu.querySelectorAll('.faces')
    function filter(){
      sel.folioQuery=field.value
      const words=field.value.toLowerCase().trim().split(/\s+/)
      const shown=entries.filter(row=>{
        const text=[row.textContent,row.dataset.extra, row.dataset.materials].join(' ').toLowerCase()
        row.hidden=!words.every(w=>text.includes(w))
        return !row.hidden
      })
      groups.forEach(g=>{g.hidden=!g.querySelector('[data-entry]:not([hidden])');g.previousElementSibling.hidden=g.hidden})
      note.hidden=shown.length>0||!entries.length
      note.textContent=note.hidden?'':'No matches'
    }
    field.oninput=()=>{
      filter()
      menu.querySelectorAll('.grid,.market .list,.roster').forEach(e=>e.scrollTop=0)
    }
    filter()
  }
  return {mount,search}
}
