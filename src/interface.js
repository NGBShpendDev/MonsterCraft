import {items,weapons} from './items.js'
import {belt,resources} from './loadout.js'
import {styles} from '../ape/styles.js'
import {manaCost} from '../ape/magic.js'

// The reed mark is shared across the in-game menus.
const mark=`<svg class="reed-mark" viewBox="0 0 48 48" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M24 2 44 23 24 46 4 23Z" opacity=".52"/><path d="M21 4 3 20m24-16 18 16M5 27l14 15m24-15L29 42"/>
  <path d="M24 8c-4 10-3 16 0 26 3-10 4-16 0-26M11 15q1 14 11 19-3-10-11-19m26 0q-1 14-11 19 3-10 11-19M8 26q10 13 14 10zm32 0Q30 39 26 36zM24 36l-2 3 2 3 2-3z" fill="currentColor" stroke="none"/>
</svg>`
export function menuHeader(tabs,pg,G,glyph){
  const tab=tabs.find(([k])=>k===pg)
  const title=tab?.[1]||({actions:'Field actions',board:'Notice board',store:'Storage',shop:'Trade',help:'Controls',construction:'Construction'})[pg]||'Mirewild'
  const links=tabs.map(([k,n,key,g])=>`<button data-do="page" data-v="${k}" title="${n}${k==='settings'?'':' · '+key}" aria-label="${n}" ${k===pg?'class="on" aria-current="page"':''}>
    ${glyph(g)}<span>${n}</span>${k==='settings'?'':'<kbd>'+key+'</kbd>'}</button>`).join('')
  return `<header class="folio">${mark}${tab||pg==='help'?`<nav aria-label="Game menu">${links}</nav>`:`<h2>${title}</h2>`}
    <span class="coin" title="Coins">${G.save.coins.toLocaleString('en-US')}</span>
    <button class="x" data-do="close" aria-label="Close" title="Close · Esc"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg><kbd>Esc</kbd></button>
  </header>`
}

// Let the menu consume arrows before the game's movement bindings see them.
export function menuKeys(menu){
  const focus=b=>{if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'})}}
  menu.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
    const t=e.target,search=menu.querySelector('#pack-search')
    const consume=()=>{e.preventDefault();e.stopPropagation()}
    if(t===search&&['Enter','ArrowDown'].includes(e.key)){consume();focus(menu.querySelector('.stack.on'));return}
    if(t.matches('input,select,textarea'))return
    if(search&&e.key==='/'){consume();search.select();return}
    if(!e.key.startsWith('Arrow'))return
    if(t===menu){
      consume()
      focus(menu.querySelector('.stack.on,.fitting-list .on')||menu.querySelector('.folio .on')||menu.querySelector('button:enabled'))
      return
    }
    const parent=t.closest('.stash,.fitting-list,.pack-tabs,.rack,.folio nav,.set-catalog')
    if(!parent)return
    if(parent.matches('.folio nav')&&e.key==='ArrowDown'){
      consume()
      focus(menu.querySelector('.stack.on,.fitting-list .on')||menu.querySelector('main button:enabled'))
      return
    }
    const buttons=[...parent.querySelectorAll('button:enabled')],i=buttons.indexOf(t)
    const columns=parent.matches('.set-catalog')?7:parent.matches('.stash')?getComputedStyle(parent).gridTemplateColumns.split(' ').length:1
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key]
    const b=buttons[i+step]
    consume()
    if(b){
      focus(b)
      if(parent.matches('.stash,.fitting-list'))b.click()
    }
  })
}

export function displayOptions(on){
  const toggle=(k,label,defaultOn=true)=>`<label>${label}<input type="checkbox" data-set="${k}" ${on(k,defaultOn)?'checked':''}></label>`
  return `<h4>Interface</h4>${toggle('moonrise','Moonrise theme')}${toggle('meterValues','Show resource values')}${toggle('guidance','Show starter tips')}${toggle('contrast','High contrast',false)}${toggle('compact','Compact HUD',false)}`
}

export function createReadouts(G,root,glyph,pic){
  const get=k=>root.querySelector(k),vitals=get('#vitals'),quick=get('#quick'),skills=get('#skills')
  const rows=resources.map(([icon,label,stat,cls])=>{
    const track=vitals.querySelector('.'+cls),wrap=document.createElement('div')
    wrap.className='meter '+stat
    wrap.innerHTML=`${glyph(icon)}<span class="readout"></span>`
    wrap.setAttribute('aria-label',label);wrap.setAttribute('role','meter')
    track.before(wrap);wrap.insertBefore(track,wrap.lastChild)
    return {wrap,stat,label}
  })
  const apply=()=>{
    const s=G.save.settings
    root.classList.toggle('moonrise',s.moonrise!==false)
    root.classList.toggle('crisp',!!s.contrast)
    root.classList.toggle('compact',!!s.compact)
    root.classList.toggle('hide-values',s.meterValues===false)
    root.classList.toggle('calm',!!s.calm)
    root.classList.toggle('hide-tips',s.guidance===false)
  }
  function values(){
    for(const {wrap,stat,label} of rows){
      const now=Math.max(0,Math.ceil(G.stats[stat])),max=G.stats['max'+label]||100
      const str=now+' / '+max
      if(str!==wrap.dataset.value){
        wrap.dataset.value=str;wrap.lastChild.textContent=str
        wrap.setAttribute('aria-valuenow',now);wrap.setAttribute('aria-valuemax',max)
        wrap.classList.toggle('depleted',now<max*.2)
      }
    }
  }
  let last=''
  function quickbar(){
    const s=G.save,{potion,food,ammo}=belt(s)
    const held=s.hand==='magic'?'Magic':weapons[s.hand==='bow'?s.bow:s.weapon]?.name
    const list=[['R',potion,'salve'],['V',food,'steak']]
    if(s.hand==='bow')list.push(['X',ammo,'arrow'])
    const key=held+s.coins+G.input.pad+list.map(([,id])=>id+':'+G.count(id)).join('/')
    if(key!==last){
      last=key
      quick.innerHTML=`<span class="purse">${s.coins.toLocaleString('en-US')}</span>`+list.map(([key,id,empty])=>
        `<div title="${items[id||empty].name}" class="${id?'':'none'}">${pic(id||empty)}<b>${G.count(id)}</b><kbd>${G.input.pad?({R:'↑',V:'↓',X:'L1'})[key]:key}</kbd></div>`).join('')
    }
    const name=G.player.mount?'Riding':held
    if(skills.dataset.weapon!==name)skills.dataset.weapon=name
  }
  let moves=[],tiles=[]
  function abilities(){
    tiles=[...skills.querySelectorAll('.sk:not(.rm)')]
    moves=tiles.map((e,i)=>G.combat.book.moveFor(G.save.school,i))
  }
  function updateMoves(){
    if(!tiles.length||G.player.mount||G.build.active)return
    const id=G.save.school,res=styles[id].resource
    const available=id==='bow'?G.count(belt(G.save).ammo):0
    const costFactor=res==='mana'&&G.buff('mind')?.7:1
    for(let i=0;i<tiles.length;i++){
      const move=moves[i],e=tiles[i]
      const cost=(id==='magic'&&i<5?manaCost(G.combat.skills,i):move.cost)*costFactor
      const warning=id==='bow'&&i<5&&available<(move.ammo||1)?'Arrows':G.stats[res]<cost?res==='mana'?'Mana':'Stamina':''
      if(e.dataset.short!==warning)e.dataset.short=warning
      if(i<5){
        const spent=cost?Math.round(cost*10)/10+' '+res:''
        const arrows=id==='bow'&&move.ammo?move.ammo+(move.ammo===1?' arrow':' arrows'):''
        const expense=arrows&&spent?arrows+' · '+spent:arrows||spent
        if(e.dataset.expense!==expense)e.dataset.expense=expense
      }
      if(i===5){
        const percent=Math.floor(G.combat.charge[id])+'%'
        if(percent!==e._charge){e._charge=percent;e.style.setProperty('--charge',percent)}
      }
    }
  }
  return {apply,values,quickbar,abilities,updateMoves}
}
