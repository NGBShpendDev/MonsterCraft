import {sets} from './items.js'
import {keys,recipePlan,targetCount,makeOrder} from './workbench-orders.js'
import {action,describe,previewLook,labelAt,marked,summary,ownedAction} from './workbench-detail.js'

const tabs={
  all:['All recipes','study'],arms:['Weapons','blade'],bows:['Bows & arrows','bow'],
  armour:['Armour','shield'],basics:['Tools & supplies','hammer'],food:['Cooking','flame'],
  stars:['Favourites','star'],recent:['Recently made','return']
}
const calmed=matchMedia('(prefers-reduced-motion: reduce)')
export function createWorkbench(G,ui){
  const {menu,sel,pic,esc,glyph,cost,search,markAt,destinations,distance}=ui
  const q=s=>menu.querySelector(s)
  const recent=[]
  const nearest=at=>destinations().find(place=>place.icon===(at==='fire'?'flame':'craft'))
  const helpers={...ui,nearest,hasRecipe:id=>keys.includes('recipe:'+id)}
  let current,look,canvas,receipt
  const recipe=(key,n=1)=>recipePlan(G,key,n)
  const fits=(tab,o)=>tab==='all'||tab===o.tab||tab==='stars'&&marked(G,o.key)||tab==='recent'&&recent.includes(o.key)
  function rows(tab,list){
    const group=o=>o.kind==='gear'?sets[o.def.set].name:o.kind==='tool'?'Tools':o.kind==='weapon'?'Weapons':o.tab==='bows'?'Arrows':'Supplies'
    const order=sel.order
    if(tab==='recent')list.sort((a,b)=>recent.indexOf(a.key)-recent.indexOf(b.key))
    else if(order==='name')list.sort((a,b)=>a.name.localeCompare(b.name))
    else if(order==='close')list.sort((a,b)=>Number(a.own)-Number(b.own)||Number(b.ready)-Number(a.ready)||b.progress-a.progress)
    else if(tab==='bows'&&G.save.bow)list.sort((a,b)=>Number(a.kind==='weapon')-Number(b.kind==='weapon'))
    let last
    return list.map(o=>{
      const {key,kind,id,def:r}=o
      const disabled=o.ready?'':'disabled'
      const max=kind==='recipe'?G.batches(r):0
      const one=kind==='recipe'?action('craft',id,'Make '+o.output,disabled):action('forge',id,'Make',`data-k="${kind}" ${disabled}`)
      const bulk=max>1?action('batch',id,'Max '+max*o.output,`data-batches="${max}" ${disabled} title="Make ${max} batches"`):''
      const pin=G.save.recipePin===key
      const pinButton=action('pin',key,glyph('hunt'),`class="pin-design" aria-label="${pin?'Unpin':'Pin'} ${esc(o.name)}" aria-pressed="${pin}"`)
      const g=group(o),head=(!order||order==='type')&&tab!=='recent'&&g!==last&&['armour','all','basics','bows'].includes(tab)
      last=g
      const status=o.own?'Owned':o.ready?'Ready':o.station?labelAt[o.at]:o.missing.length+' short'
      return `${head?'<h4>'+g+'</h4>':''}<div class="row" data-entry data-recipe="${key}" style="--tint:${o.color}">
        ${pic(o.icon)}
        <div class="grow"><button data-inspect type="button">${o.name}${marked(G,key)?glyph('star'):''}</button>
          <small>${summary(G,o)} <em class="${o.ready&&!o.own?'gain':''}">${status}</em></small>
          ${!o.own?'<div class="supply-line">'+cost(G,r.cost,r.coins)+'</div>':''}
        </div>
        <div class="make-actions">${o.own?ownedAction(G,o):pinButton+bulk+one}</div>
      </div>`
    }).join('')
  }
  function page(arg){
    const s=G.save
    const tab=sel.craft??=(arg==='fire'?'food':s.hand==='bow'?'bows':'arms')
    const all=keys.map(k=>recipe(k))
    const list=all.filter(o=>fits(tab,o)&&(!sel.ready||!o.own&&o.ready))
    const counts=k=>all.filter(o=>fits(k,o)&&o.ready&&!o.own).length
    const sites=[['hand','hand'],['bench','craft'],['fire','flame']].map(([k,icon])=>{
      const on=k==='hand'||G.stationNear(k)
      return `<span class="${on?'available':''}">${glyph(icon)}${labelAt[k]}<i>${on?'✓':'–'}</i></span>`
    }).join('')
    const links=Object.entries(tabs).map(([k,[label,icon]])=>action('ctab',k,glyph(icon)+`<span>${label}</span><b>${counts(k)}</b>`,`class="${tab===k?'on':''}" aria-current="${tab===k}"`)).join('')
    const goal=recipe(s.recipePin)
    const locate=goal&&!goal.own?action('locateRecipe','',glyph('hunt')+`<span>${goal.name}</span>›`,'class="find-plan"'):''
    const options=[['type','By type'],['close','Closest first'],['name','Name']].map(([k,n])=>`<option value="${k}" ${sel.order===k?'selected':''}>${n}</option>`).join('')
    const result=receipt;receipt=null
    return `<div class="bench-grid">
      <nav class="bench-tabs pills" aria-label="Recipe groups">
        <div class="bench-emblem">${glyph('craft')}<h2>Workshop</h2></div>
        <small>Recipes <b>Ready</b></small>${links}
        <div class="bench-sites"><h4>In reach</h4>${sites}</div>
      </nav>
      <section class="bench-library">
        <div class="bench-heading"><h2>${tabs[tab][0]}</h2>${locate}</div>
        <div class="bench-search">${search('Find a recipe or ingredient')}<select aria-label="Sort recipes" id="bench-order">${options}</select></div>
        <div class="worktop"><span><b data-count>${list.length}</b> shown · ${counts(tab)} ready</span>
          ${action('readyOnly','','Craftable only',`aria-pressed="${!!sel.ready}"`)}</div>
        <div class="list bench-list" data-scroll="recipes-${tab}">${rows(tab,list)}</div>
        ${result?`<div class="bench-receipt" role="status">${pic(result.icon)}${esc(result.text)}</div>`:''}
      </section><aside class="bench-preview" aria-label="Recipe details" data-scroll="recipe-detail"></aside></div>`
  }

  function inspect(row){
    const stage=q('.bench-preview'),key=row?.dataset.recipe
    const selected=q('.bench-list [aria-pressed=true][data-inspect]')
    selected?.setAttribute('aria-pressed','false')
    current=key;canvas=null;look=null
    if(!row){
      const note=sel.ready?'No recipes are ready here.':sel.folioQuery?'No recipes match this search.':
        sel.craft==='stars'?'Star recipes in the preview to keep them here.':'Items you make this session will appear here.'
      stage.innerHTML=`<div class="sealed">${glyph('craft')}<h3>No matches</h3><p>${note}</p>${action('ctab','all','Show all recipes')}</div>`
      return
    }
    row.querySelector('[data-inspect]').setAttribute('aria-pressed','true')
    const n=sel.quantityKey===key?sel.quantity:targetCount(G.save,key)
    const o=recipe(key,n)
    stage.style.setProperty('--tint',o.color)
    stage.innerHTML=describe(G,o,helpers);stage.scrollTop=0
    canvas=stage.querySelector('canvas')
    if(canvas){
      look=previewLook(G,o)
      canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
      canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))G.portraits.rotateHunter(e.movementX*.014)}
      tick(0)
    }
  }

  function mount(){
    const list=q('.bench-list'),field=q('.bench-search input'),sort=q('#bench-order')
    const entries=[...list.querySelectorAll('.row')]
    field.value=sel.folioQuery||''
    function filter(){
      sel.folioQuery=field.value
      const words=field.value.trim().toLowerCase().split(/\s+/)
      const visible=entries.filter(row=>{
        row.hidden=!words.every(word=>row._terms.includes(word))
        return !row.hidden
      })
      for(const h of list.querySelectorAll('h4')){
        let next=h.nextElementSibling
        while(next?.hidden&&next.matches('.row'))next=next.nextElementSibling
        h.hidden=!next?.matches('.row')
      }
      q('.worktop [data-count]').textContent=visible.length
      inspect(visible.find(row=>row.dataset.recipe===sel.inspected)||visible[0])
    }
    for(const row of entries){
      const key=row.dataset.recipe
      row._terms=recipe(key).terms
      row.onclick=e=>{
        sel.inspected=key
        if(!e.target.closest('[data-do]')){
          inspect(row)
          if(innerWidth<=600)q('.bench-preview').scrollIntoView({block:'start'})
        }
      }
    }
    list.onkeydown=e=>{
      const b=e.target.closest('[data-inspect]')
      if(!b||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
      e.preventDefault();e.stopPropagation()
      const buttons=entries.filter(el=>!el.hidden).map(el=>el.querySelector('[data-inspect]'))
      const i=e.key==='Home'?0:e.key==='End'?buttons.length-1:buttons.indexOf(b)+(e.key==='ArrowUp'?-1:1)
      if(buttons[i]){buttons[i].focus();buttons[i].click()}
    }
    field.oninput=()=>{filter();list.scrollTop=0}
    sort.onchange=()=>{sel.order=sort.value;list.scrollTop=0;ui.draw();q('#bench-order').focus({preventScroll:true})}
    filter()
    const result=q('.bench-receipt')
    if(result)setTimeout(()=>result.remove(),3200)
    if(sel.reveal){
      sel.reveal=false
      queueMicrotask(()=>q('.bench-list [aria-pressed=true][data-inspect]')?.scrollIntoView({block:'center'}))
    }
    const active=q('.bench-tabs .on')
    if(active&&active.parentNode.scrollWidth>active.parentNode.clientWidth)
      active.parentNode.scrollLeft=active.offsetLeft-12
  }

  function choose(tab,key){
    sel.craft=tab;sel.inspected=key;sel.folioQuery='';sel.ready=false
    sel.parent=null;sel.quantityKey=null;sel.reveal=!!key
    q('.bench-list').scrollTop=0
  }
  function submit(key,n){
    const result=makeOrder(G,key,n)
    if(!result)return
    const i=recent.indexOf(key)
    if(i!==-1)recent.splice(i,1)
    recent.unshift(key)
    if(recent.length>8)recent.pop()
    receipt={icon:recipe(key).icon,text:result}
    sel.quantityKey=null;sel.inspected=key
    if(key.startsWith('weapon:')&&recipe(key).tab==='bows')q('.bench-list').scrollTop=0
  }
  const acts={
    ctab(v){choose(v)},
    locateRecipe(){const o=recipe(G.save.recipePin);if(o)choose(o.tab,o.key)},
    readyOnly(){sel.ready=!sel.ready;q('.bench-list').scrollTop=0},
    quantity(v){
      const n=sel.quantityKey===current?sel.quantity:targetCount(G.save,current)
      sel.quantityKey=current
      sel.quantity=Math.max(1,Math.min(5,v==='max'?G.batches(recipe(current).raw):n+(v==='more'?1:-1)))
      sel.inspected=current
    },
    component(id){
      const o=recipe('recipe:'+id)
      const parent={key:current,tab:sel.craft,name:recipe(current).name,query:sel.folioQuery,n:sel.quantityKey===current?sel.quantity:null}
      choose(o.tab,o.key);sel.parent=parent
    },
    backRecipe(){
      const p=sel.parent
      choose(p.tab,p.key);sel.folioQuery=p.query
      if(p.n){sel.quantityKey=p.key;sel.quantity=p.n}
    },
    starRecipe(id,b){
      const key=b.dataset.k+':'+id
      const stars=new Set(G.save.recipeStars||[])
      if(!stars.delete(key))stars.add(key)
      G.save.recipeStars=[...stars];G.persist();sel.inspected=key
    },
    benchRoute(v){
      const at=nearest(v)
      if(at)markAt(G.marker?.x===at.x&&G.marker?.z===at.z?null:at)
      sel.inspected=current
    },
    tryRecipe(id,b){sel.inspected=b.dataset.k+':'+id;sel.iconView=!sel.iconView},
    craft(id){submit('recipe:'+id,1)},
    batch(id,b){submit('recipe:'+id,+b.dataset.batches)},
    forge(id,b){submit(b.dataset.k+':'+id,1)},
    makeOrder(id,b){submit(b.dataset.k+':'+id,+b.dataset.batches)}
  }
  function tick(dt){
    if(canvas?.isConnected)G.portraits.outfit(dt,canvas,look,G.save.settings.calm||calmed.matches)
  }
  return {page,mount,acts,tick}
}
