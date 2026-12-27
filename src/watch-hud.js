import {spare} from './armory.js'
import {items} from './items.js'
import {belt,healAmount,potionIssue} from './loadout.js'
import {need} from './growth.js'
import {createCompass} from './watch-hud-nav.js'
import {styles} from '../ape/styles.js'

const {min,max,ceil,round}=Math
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text}
const tpl=(tag,cls,parent)=>{
  const el=document.createElement(tag)
  el.className=cls;parent.append(el)
  return el
}

export function watchOptions(s){
  const choice=(key,label,list)=>`<label>${label}<select data-set="${key}">${list.map((item,i)=>`<option value="${i}" ${i===(s[key]||0)?'selected':''}>${item}</option>`).join('')}</select></label>`
  return `<div class="watch-options">
    <div><b>Field HUD</b><small>Hold <kbd>Backquote</kbd> in the field for moves, supplies and recent finds.</small></div>
    ${choice('watchMode','Display',['Standard','Fade while exploring','Always show move names'])}
    <label>Show minimap<input type="checkbox" data-set="radar" ${s.radar!==false?'checked':''}></label>
    ${choice('watchNorth','Map orientation',['North up','Heading up'])}
    ${choice('watchZoom','Map radius',['90 m','55 m','150 m'])}
  </div>`
}

export function createWatch(G,{hud,nav,pings,pic,glyph,esc,plan}){
  const compass=createCompass(G,hud,glyph,pings)
  const q=s=>hud.querySelector(s)
  const vitals=q('#vitals'),feed=q('#feed'),skills=q('#skills'),quick=q('#quick')
  const xp=tpl('span','rank-xp',q('.who'))
  const prompt=q('#prompt'),tracker=q('#track')
  const ledger=tpl('aside','watch-log',hud)
  ledger.append(nav,tracker)
  const extra=tpl('small','more-goals',ledger)
  const sheet=tpl('section','watch-sheet',hud)
  sheet.hidden=true
  sheet.setAttribute('aria-label','Field overview')
  const record=[]
  const pane=(icon,name,body)=>`<section><h3>${glyph(icon)}${name}</h3>${body}</section>`
  const line=(key,name,note)=>`<div class="entry">${key}<span>${name}</span><small>${note}</small></div>`
  const keycap=k=>'<kbd>'+esc(k)+'</kbd>'
  let wait=0,quiet=0,revision=0,lastGoals='',lastPage='',lastHeight=0
  const meterRows=['health','stamina','mana','hunger'].map(key=>[key,q('.meter.'+key)])
  let firstTile,usingPad
  function bindings(pad){
    if(firstTile===skills.firstElementChild&&pad===usingPad)return
    firstTile=skills.firstElementChild;usingPad=pad
    const labels=pad?['R2','R1×','R1○','R1□','R1△','R1 L1']:['Click','1','2','3','4','Z']
    skills.querySelectorAll('.sk kbd').forEach((cap,i)=>put(cap,labels[i]||String(i)))
    if(firstTile)put(firstTile.querySelector('kbd'),G.player.mount?(pad?'R1↑':'U'):(pad?'△':'G'))
  }
  function loot(id,n){
    const recent=record.findIndex(x=>x.id===id)
    const prior=recent>=0?record.splice(recent,1)[0]:null
    const total=prior&&G.t>=prior.t&&G.t-prior.t<3.4?n+prior.n:n
    record.unshift({id,n:total,t:G.t})
    if(record.length>5)record.pop()
    const old=[...feed.children].find(el=>el.dataset.id===id)
    old?.remove()
    const el=tpl('div','pickup',feed)
    el.dataset.id=id
    el.dataset.n=total
    el.innerHTML=`${pic(id)}<span>${esc(items[id]?.name||id)}<small>${G.count(id)} in pack</small></span><b>+${total}</b>`
    const pin=G.save.recipePin&&plan(G.save.recipePin),need=pin&&!pin.own&&pin.def.cost[id]
    if(need){
      el.dataset.progress=G.count(id)>=need?'met':'short'
      put(el.querySelector('small'),'◆ '+G.count(id)+'/'+need+' · '+pin.name)
    }
    el.onanimationend=e=>{if(e.target===el)el.remove()}
    if(feed.children.length>5)feed.firstElementChild.remove()
  }
  function overview(){
    const s=G.save,st=styles[s.school],mounted=G.player.mount
    const moves=[...skills.querySelectorAll('.sk')].map((el,i)=>{
      const name=el.querySelector('small').textContent
      let note=el.dataset.expense||'Free'
      if(mounted){
        const a=G.pets.rideMoves(mounted)[i],left=(mounted.cds[a.id]||0)-G.t
        note=left>0?ceil(left)+'s':'Ready'
      }else if(i===5)note=G.combat.charge[s.school]>=100?'Ready':Math.floor(G.combat.charge[s.school])+'%'
      else if(el.dataset.timer)note=el.dataset.timer+'s · '+note
      return line(keycap(el.querySelector('kbd').textContent),esc(name),note)
    }).join('')
    const b=belt(s),stats=G.stats
    const gain=(amount,key,limit)=>Math.max(0,ceil(min(limit,stats[key]+amount))-ceil(stats[key]))
    const supplies=[['R',b.potion],['V',b.food],...(s.hand==='bow'?[['X',b.ammo]]:[])].map(([k,id])=>{
      if(!id)return line(keycap(G.input.pad?({R:"↑",V:"↓",X:"L1"})[k]:k),({V:'Food',R:'Potion',X:'Arrows'})[k],'Empty')
      const item=items[id],back=spare(s,item.kind,id)
      const detail= k==='X'?(item.power?'+'+item.power+' damage':'Standard'):
        k==='V'&&stats.hunger>95&&!(item.mana&&stats.mana<stats.maxMana)?'Not hungry':
        potionIssue(G,item)||[
          item.food?'+'+gain(item.food,'hunger',100)+' food':'',
          item.heal?'+'+gain(healAmount(G,item),'health',stats.maxHealth)+' HP':'',
          item.mana?'+'+gain(item.mana,'mana',stats.maxMana)+' mana':'',
          item.stamina?'+'+gain(item.stamina,'stamina',stats.maxStamina)+' stamina':'',item.cure?'Cures ailments':''
        ].filter(Boolean).join(' · ')
      return line(keycap(G.input.pad?({R:"↑",V:"↓",X:"L1"})[k]:k),esc(item.name)+' × '+G.count(id),back?'Backup · Out of '+esc(items[back].name):detail)
    }).join('')
    const finds=record.map(({id,n})=>line(pic(id),esc(items[id]?.name||id)+' +'+n,G.count(id)+' held')).join('')
    const html=pane(mounted?'paw':st.icon,esc(mounted?mounted.q.name:skills.dataset.weapon||st.name),moves)+
      '<div>'+pane('pack','Quick belt',supplies)+pane('leaf','Recent finds',finds||'<p>Items you collect appear here.</p>')+'</div>'
    if(html!==lastPage){sheet.innerHTML=html;lastPage=html}
  }
  // Keep a focused job on screen when the rail fills up.
  function goals(){
    const rows=[...tracker.children].filter(el=>!el.classList.contains('tipbox'))
    const n=innerHeight<700||innerWidth<760?1:innerHeight<870?2:3
    const limit=innerWidth<=760?rows.length:n
    const count=Math.max(0,rows.length-limit)
    rows.sort((a,b)=>Number(b.classList.contains('focused'))-Number(a.classList.contains('focused')))
    rows.forEach((el,i)=>el.classList.toggle('watch-fold',i>=limit))
    tracker.classList.toggle('has-orders',rows.length>0)
    extra.hidden=!count
    if(count)put(extra,'+'+count+' more · Hold Backquote')
  }
  function status(){
    const s=G.save,settings=s.settings
    put(xp,s.level>=40?'Max rank':s.xp+' / '+need(s.level)+' XP')
    hud.classList.toggle('move-names',settings.watchMode===2)
    const b=belt(s),it=items[b.potion],stats=G.stats
    const eligible=it&&!potionIssue(G,it)
    const doses=[b.potion,b.food,b.ammo]
    let i=0
    for(const slot of quick.children){
      if(slot.tagName!=='DIV')continue
      const id=doses[i]
      const state=!id?'empty':i===0&&!eligible?'full':i===1&&stats.hunger>95&&!(items[id].mana&&stats.mana<stats.maxMana)?'full':
        i===0&&stats.health<stats.maxHealth*.35&&it.heal||i===1&&stats.hunger<20?'urgent':G.count(id)<=(i===2?3:1)?'low':''
      const back=i<2?spare(s,i?'food':'potion',id):null
      slot.toggleAttribute('data-backup',!!back&&!!id)
      if(slot.dataset.stock!==state)slot.dataset.stock=state
      i++
    }
    for(const [key,row] of meterRows){
      const benefit=key==='hunger'&&b.food?items[b.food].food:!eligible?0:key==='health'?healAmount(G,it):it[key]
      const maxValue=+row.getAttribute('aria-valuemax')||100
      const value=round(100*max(0,min(benefit||0,maxValue-stats[key]))/maxValue)
      if(row._start!==row.dataset.value){
        row._start=row.dataset.value;row.style.setProperty('--now',100*stats[key]/maxValue+'%')
      }
      if(row._gain!==value){
        row._gain=value;row.style.setProperty('--gain',value+'%')
      }
    }
    if(lastGoals!==tracker._h||lastHeight!==innerHeight||revision!==innerWidth){
      lastGoals=tracker._h;lastHeight=innerHeight;revision=innerWidth;goals()
    }
    compass.time()
  }
  function update(dt,I){
    if(G.ui.modal)return
    bindings(I.pad)
    const peek=I.down('stats')&&!G.player.dead&&!G.build.active&&!G.talking&&!G.rooms?.active&&!G.tame.m&&!hud.classList.contains('threatened')
    if(sheet.hidden===peek){
      sheet.hidden=!peek;hud.classList.toggle('inspecting',peek);wait=0
    }
    const s=G.stats
    const active=peek||G.save.settings.watchMode!==1||G.danger||G.player.dead||G.build.active||G.player.mount||
      G.combat.lock||G.combat.action||G.combat.drawing||s.health<s.maxHealth||s.hunger<20||
      s.stamina<s.maxStamina*.8||s.mana<s.maxMana*.8||I.pressed.size||G.player.work
    quiet=active?0:quiet+dt
    hud.classList.toggle('scouting',quiet>4)
    compass.frame()
    wait-=dt
    if(wait<=0){wait=.2;status();if(peek)overview()}
  }
  function reset(){
    wait=quiet=0;record.length=0;feed.replaceChildren()
  }
  function interaction(p,progress,building){
    const mode=building?'build':!p?'':p.assist?'assist':p.bite?'bite':p.repeat?'repeat':p.hold?'work':'tap'
    if(mode!==prompt.dataset.mode)prompt.dataset.mode=mode
    if(prompt.lastElementChild?.tagName==='I'){
      const amount=round(max(0,min(1,progress))*100)+'%'
      if(prompt.lastElementChild.style.width!==amount)prompt.lastElementChild.style.width=amount
      if(prompt._fill!==amount){prompt._fill=amount;prompt.style.setProperty('--held',amount)}
    }
  }
  return {update,reset,loot,interaction}
}
