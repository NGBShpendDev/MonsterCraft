import {items,weapons,gear,sets,tools,vests} from './items.js'
import {belt,equipmentStats,healAmount,potionIssue} from './loadout.js'
import {styles} from '../ape/styles.js'

import {tints,kinds,sellEach,timedEffect,recovery,reduction} from './armory.js'
import {notches} from './armory-sets.js'

const value=(key,v,tone='')=>`<div class="tip-value"><span>${key}</span><b class="${tone}">${v}</b></div>`
const change=(label,n)=>n?value(label,(n>0?'+':'')+Math.round(n*10)/10,n>0?'positive':'negative'):''
const current=(s,g)=>s.gear[g.slot]===g.id

function equipment(G,g){
  const s=G.save,old=gear[s.gear[g.slot]],worn=current(s,g)
  const {stats,counts,discount}=equipmentStats(s,id=>G.growth.rank(id),{...s.gear,[g.slot]:g.id})
  let details=value('Piece armour',g.armour)
  if(!worn){
    for(const [key,label] of Object.entries({armour:'Armour',maxHealth:'Health',maxStamina:'Stamina',maxMana:'Mana'})){
      details+=change(label,stats[key]-G.stats[key])
    }
    for(const set of new Set([g.set,old?.set].filter(Boolean))){
      for(const [n,bonus] of [[2,sets[set].two],[4,sets[set].four]]){
        const before=(G.setCount[set]||0)>=n-discount,after=(counts[set]||0)>=n-discount
        if(before!==after)details+=`<p class="${after?'positive':'negative'}">${after?'Gain':'Lose'} ${sets[set].name} · ${bonus}</p>`
      }
    }
  }
  const set=sets[g.set],pieces=counts[g.set],first=2-discount,full=4-discount
  if(!worn&&stats.armour!==G.stats.armour)details+=value('Armour reduction',reduction(G.stats.armour)+'% → '+reduction(stats.armour)+'%')
  details+=notches(G.setCount[g.set]||0,pieces,discount)
  const footer=pieces>=full?'Set active · '+set.two+' · '+set.four:
    pieces>=first?`Next bonus · ${pieces}/${full} · ${set.four}`:`Next bonus · ${pieces}/${first} · ${set.two}`
  return {name:g.name,color:set.color,kind:set.name+' · Tier '+g.tier,details,
    desc:worn?'Currently equipped':(s.owned.includes(g.id)?'Owned':'Unowned')+' · '+(old?'Compared with '+old.name:'Empty slot'),footer}
}
function itemData(G,id,anchor){
  const s=G.save,it=items[id],cost=anchor.closest('.cost,[data-material]')
  if(it){
    const count=G.count(id),amount=sellEach(G,id)
    const use=belt(s),key=use.potion===id?'R':use.food===id?'V':use.ammo===id?'X':''
    const required=cost?Number(cost.dataset.required||cost.textContent.split('/')[1]):0
    let details=''
    const gains=recovery(G,it)
    for(const {label,amount} of gains)details+=change(label,amount)
    if(gains.length)details+=`<div class="tip-now">${gains.map(({label,now,after,max})=>
      `<div>${label} <b>${now} → ${after}</b><i style="--start:${100*Math.min(now,after)/max}%;--end:${100*Math.max(now,after)/max}%" class="${after<now?'risk':''}"></i></div>`).join('')}</div>`
    if(it.kind==='ammo'){
      const prior=items[use.ammo]
      details+=value('Arrow power',it.power)+value('Recovery',Math.round(100*it.keep)+'%')
      if(prior&&use.ammo!==id)details+=change('Power vs '+prior.name,it.power-prior.power)
    }
    if(it.buff)details+=value('Buff',timedEffect(G,it))
    if(it.cure){
      const active=Object.keys(G.ail).filter(k=>G.ail[k]>G.t)
      if(active.length)details+=value('Clears',active.join(' · '),'positive')
    }
    details+=value('In pack',count)
    if(required)details+=value('For this recipe',count>=required?'Enough':'Need '+(required-count)+' more',count>=required?'positive':'negative')
    if(amount&&it.value)details+=value('Sell each · Stack',amount+' · '+(amount*count)+' coins')
    const footer=[key?'Quick slot · '+key:'',potionIssue(G,it),s.favourites?.includes(id)?'★ Favourite':''].filter(Boolean).join(' · ')
    return {name:it.name,color:tints[it.kind],kind:kinds[it.kind]||'Item',desc:it.desc,details,footer}
  }
  if(gear[id])return equipment(G,gear[id])
  if(id.startsWith('arm-')){
    const key=id.slice(4),w=weapons[key]
    if(!w)return
    const equipped=w.school==='bow'?s.bow:s.weapon,prev=weapons[equipped]
    return {name:w.name,kind:styles[w.school].name+' · Tier '+w.tier,color:styles[w.school].color,desc:w.desc,
      details:value('Power',w.power)+(w.chop?value('Woodcutting','× '+w.chop):'')+(prev&&key!==equipped?change('Power vs '+prev.name,w.power-prev.power):''),
      footer:key===equipped?'Equipped':s.arms.includes(key)?'In your armoury':'Craft to unlock'}
  }
  if(id.startsWith('vest-')&&vests[id.slice(5)])return {name:vests[id.slice(5)][0],kind:'Vest',desc:'Changes your appearance only.'}
  if(id.startsWith('tool-')&&tools[id.slice(5)]){
    const t=tools[id.slice(5)]
    return {name:t.name,kind:'Tool',desc:'Gather resources faster.',details:change('Gathering yield (%)',100*(t.yield-1))}
  }
}

export function createTooltips(G,{root,menu,pic,esc,glyph},calm){
  const tip=document.createElement('div')
  tip.id='field-tip';tip.hidden=true;tip.setAttribute('role','tooltip')
  root.append(tip)
  let timer,active,lastTime=0
  const selector='.ingredient[data-material],.set-piece,.pack-plan [data-do=recipeLink],.talent,.stack,.outfit-slot,.fitting-list button,.cost:has([data-art]),.belt button,.row>[data-art],.cell:has([data-art]),.gift:has([data-art]),.gearc:has([data-art])'
  function hide(){
    clearTimeout(timer)
    if(!tip.hidden)lastTime=performance.now()
    tip.hidden=true
    if(active?.getAttribute('aria-describedby')===tip.id)active.removeAttribute('aria-describedby')
    active=null
  }
  function show(a,refresh=false){
    if(menu.hidden||!a.isConnected||a!==active)return
    const id=(a.matches('[data-art]')?a:a.querySelector('[data-art]'))?.dataset.art
    const data=a.matches('.talent')?
      {kind:a.dataset.state,name:a.querySelector('.talent-name').textContent,desc:a.dataset.tip,color:getComputedStyle(a).getPropertyValue('--c')}:
      id?itemData(G,id,a):null
    if(!data)return
    const {name,desc,details,kind,color,footer}=data
    tip.style.setProperty('--tone',color||'#f0cd87')
    tip.classList.toggle('artifact',!!id)
    // Effects can change while a shared world keeps running behind the menu.
    if(items[id]&&['food','potion'].includes(items[id].kind))timer=setTimeout(()=>show(a,true),250)
    const html=`<div class="tip-head">${id?pic(id):a.querySelector('.seal>.glyph')?.outerHTML||glyph('skills')}
      <div><small>${esc(kind)}</small><strong>${esc(name)}</strong></div></div>
      ${desc?'<p>'+esc(desc)+'</p>':''}${details?'<div class="tip-stats">'+details+'</div>':''}${footer?'<footer>'+esc(footer)+'</footer>':''}`
    if(refresh&&tip._last===html)return
    tip.innerHTML=html;tip._last=html
    a.setAttribute('aria-describedby',tip.id)
    tip.hidden=false
    const r=a.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,gap=14
    // The inspector owns Equip and Use. Keep its controls visible while comparing.
    const inspector=a.closest('.supplies')?.nextElementSibling?.getBoundingClientRect()
    const limit=inspector&&inspector.left>=r.right?inspector.left:innerWidth
    const inList=a.closest('.fitting-list')&&r.width>=w&&Math.max(r.top,innerHeight-r.bottom)>=h+gap+8
    const right=limit-r.right>=w+gap+8,side=!inList&&(right||r.left>=w+gap+8)
    let x=side?right?r.right+gap:r.left-gap-w:r.left+(r.width-w)/2
    if(a.closest('.row')&&right){
      const info=a.closest('.row').querySelector('.grow')?.getBoundingClientRect()
      if(info&&info.width>=w+380)x=Math.max(x,Math.min(info.right-w-gap,info.left+395))
    }
    if(inspector)x=Math.min(x,limit-w-8)
    const y=side?r.top+(r.height-h)/2:r.top>h+gap?r.top-gap-h:r.bottom+gap
    tip.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+'px'
    tip.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+'px'
    if(!refresh&&!calm())tip.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:120,easing:'ease-out'})
  }
  function request(a,keyboard=false){
    if(!a||a===active||menu.hidden)return
    hide();active=a
    const recent=lastTime&&performance.now()-lastTime<220
    timer=setTimeout(()=>show(a),keyboard?120:recent?65:320)
  }
  const anchor=el=>el?.closest?.(selector)
  // A stationary hold previews an item on a touch screen. Dragging to
  // scroll cancels the hold, and releasing it never buys or equips anything.
  let touch,blocked
  menu.addEventListener('pointerdown',e=>{
    blocked=null
    if(e.pointerType!=='touch')return
    const a=anchor(e.target)
    if(a){
      touch={a,x:e.clientX,y:e.clientY}
      active=a
      timer=setTimeout(()=>show(a),390)
    }
  })
  menu.addEventListener('contextmenu',e=>{if(touch)e.preventDefault()})
  menu.addEventListener('pointermove',e=>{
    if(touch&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>10){touch=null;hide()}
  })
  menu.addEventListener('pointercancel',()=>{touch=null;hide()})
  menu.addEventListener('pointerup',()=>{
    if(touch&&!tip.hidden)blocked=touch.a
    if(touch)hide()
    touch=null
  })
  menu.addEventListener('click',e=>{
    if(blocked?.contains(e.target)&&e.detail){e.stopPropagation();e.preventDefault()}
    blocked=null
  },true)
  menu.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')request(anchor(e.target))})
  menu.addEventListener('pointerout',e=>{if(active&&active.contains(e.target)&&!active.contains(e.relatedTarget))hide()})
  menu.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))request(anchor(e.target),true)})
  menu.addEventListener('focusout',()=>{if(!touch)hide()})
  menu.addEventListener('pointerdown',hide,true)
  menu.addEventListener('scroll',hide,true)
  window.addEventListener('blur',hide)
  window.addEventListener('resize',hide)
  function prepare(){
    for(const el of menu.querySelectorAll('.stack[title],.outfit-slot[title]:has([data-art]),.cost[title]:has([data-art]),.cell[title]:has([data-art])')){
      if(!el.hasAttribute('aria-label'))el.setAttribute('aria-label',el.title)
      el.removeAttribute('title')
    }
  }
  return {hide,prepare}
}
