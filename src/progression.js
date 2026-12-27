import * as T from 'three'
import {sound} from '../ape/foley.js'
import {trees,need,RANKS,titleAt} from './growth.js'
import {rankTier} from './rank-journal.js'
import {items} from './items.js'
import {createRankFX} from './rank-fx.js'

const clamp=n=>Math.max(0,Math.min(1,n))
const points=(n,kind)=>`+${n} ${kind} point${n===1?'':'s'}`
const ratio=s=>s.level>=RANKS?1:clamp(s.xp/need(s.level))
const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0Q13 10 23 12Q13 14 12 24Q11 14 1 12Q11 10 12 0"/></svg>'

// One transaction may grant several ranks and extra points from each milestone.
// Derive the display from the awards, never from the player's unspent balance.
export function rankRewards(up,got){
  const result={points:up,coins:0,stable:0,items:{}}
  for(const m of got){
    for(const key of ['points','coins','stable'])result[key]+=m[key]||0
    for(const [id,n] of Object.entries(m.items||{}))result.items[id]=(result.items[id]||0)+n
  }
  return result
}

export function createProgression(G,{hud,el,esc,pic,glyph}){
  const vitals=hud.querySelector('#vitals'),medal=vitals.querySelector('.medal')
  const meter=el('<div class="xp-meter" role="progressbar" aria-label="Hunter XP"><i></i><b></b></div>')
  vitals.querySelector('.who').append(meter)
  const notes=el('<div class="xp-notes" role="status" aria-live="polite"></div>')
  vitals.append(notes)
  const total=el('<div class="xp-gain" hidden></div>')
  notes.append(total)
  const stage=el('<section class="rank-event" role="status" aria-atomic="true" hidden></section>')
  hud.append(stage)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const calm=()=>reduce.matches||G.save.settings.calm
  const emptySession=()=>({xp:0,rested:0,ranks:0,points:0})
  let player=G.save,session=emptySession()
  const floats=new Map(),target=new T.Vector3()
  let event=null,fx=null,amount=0,bonus=0,source='',clock=0,until=0,deposit=0
  let pending=false,fill=ratio(G.save),from=fill,to=fill,moving=false,roll=false
  let pickupAt=-1,noticeAt=-1,notify=false
  const paint=value=>{
    fill=value
    meter.firstChild.style.transform=`scaleX(${fill.toFixed(4)})`
  }
  function sync(){
    const s=G.save,cap=s.level>=RANKS
    if(player!==s){player=s;session=emptySession()}
    meter.classList.toggle('close',!cap&&ratio(s)>=.8)
    meter.setAttribute('aria-valuenow',cap?100:s.xp)
    meter.setAttribute('aria-valuemax',cap?100:need(s.level))
    meter.setAttribute('aria-valuetext',cap?'Max rank':`${s.xp} of ${need(s.level)} XP`)
    meter.classList.toggle('capped',cap)
    if(!moving)paint(ratio(s))
  }
  // Reuse the three sparks. Paths are evaluated by the compositor, with just
  // one position measurement per pickup burst, never one per frame.
  const sparks=Array.from({length:3},()=>{
    const e=el(`<div class="xp-spark" aria-hidden="true">${star}</div>`)
    hud.append(e)
    return e
  })
  function flight(){
    if(G.rooms?.active||G.save.settings.quality===0||!CSS.supports('offset-path','path("M0 0 L1 1")'))return
    target.copy(G.hero.root.position)
    target.y+=1.3
    target.project(G.camera)
    if(Math.abs(target.x)>1||Math.abs(target.y)>1||Math.abs(target.z)>1)return
    const box=medal.getBoundingClientRect(),view=hud.getBoundingClientRect()
    const scale=hud.offsetWidth/view.width
    if(!Number.isFinite(scale)||!box.width)return
    const x=(target.x+1)*view.width*scale/2,y=(1-target.y)*view.height*scale/2
    const tx=(box.left+box.width/2-view.x)*scale,ty=(box.top+box.height/2-view.y)*scale
    for(const [i,e] of sparks.entries()){
      const h=40+i*32
      e.style.offsetPath=`path("M${x-20} ${y} C${x-85} ${y-h} ${tx+125} ${ty-h} ${tx} ${ty}")`
      e.animate([{offsetDistance:'0%',opacity:0},{offsetDistance:'15%',opacity:1,offset:.24},
        {offsetDistance:'98%',opacity:1,offset:.95},{offsetDistance:'100%',opacity:0}],
        {delay:25*i,duration:465,easing:'cubic-bezier(.27,.06,.56,1)'})
    }
  }
  function pulse(){
    if(calm())return
    meter.animate([{filter:'brightness(2.1)',boxShadow:'0 0 12px #e6c466'}, {filter:'brightness(1)'}],
      {duration:540,easing:'ease-out'})
    medal.animate([{filter:'brightness(2) drop-shadow(0 0 9px #ffe386)',transform:'scale(1.16)'},
      {filter:'none',transform:'none'}],{duration:470,easing:'ease-out'})
  }
  function gain(n,track,rested=0){
    if(clock>=until-.72){amount=0;bonus=0;source=track}
    if(track!==source)source=null
    amount+=n;bonus+=rested;until=clock+2.15
    session.xp+=n;session.rested+=rested
    const tree=trees[source],s=G.save
    const near=s.level<RANKS&&ratio(s)>=.8
    const detail=near?`<b class="xp-close">${need(s.level)-s.xp} to rank ${s.level+1}</b>`:tree?`<b>${esc(tree.name)}</b>`:''
    total.innerHTML=`<i>${star}</i><strong>+${amount}<small> XP</small></strong>${detail}${bonus?`<em>${bonus} rested</em>`:''}`
    total.classList.remove('leaving')
    total.hidden=false
    if(!moving){from=fill;deposit=clock;moving=true}
    to=ratio(G.save)
    if(calm()){paint(to);moving=false;roll=false}
    pending=true
  }
  // Independent tracks share a small, bounded stack. Updating an existing
  // row preserves its position and never piles up a backlog of old ranks.
  function note(id,label,value,icon,color,detail=''){
    let row=floats.get(id)
    if(!row){
      if(floats.size>=2)remove(floats.keys().next().value)
      row={el:el('<div class="xp-note"></div>')}
      floats.set(id,row)
      total.before(row.el)
    }
    row.until=clock+(detail?3.35:2.5)
    row.el.classList.remove('leaving')
    row.el.style.setProperty('--tone',color)
    row.el.innerHTML=`<i>${glyph(icon)}</i><div><strong>${esc(label)} <b>${esc(value)}</b></strong>${detail?`<small>${esc(detail)}</small>`:''}</div>`
    notify=true
  }
  function remove(key){floats.get(key).el.remove();floats.delete(key)}
  function mastery(t,l,x=''){note(t,t.name+' mastery',l,t.icon,t.color,x)}
  function talent(style,level,n){note(style,style.name,level,style.icon,style.color,n?points(n,'talent'):'')}
  function companion(q,skill){note(q.id,q.name,'Lv. '+q.lvl,'paw','#9beabe',skill?'New skill available':'')}
  function guide(n,t){note('guide',n,'','study','#ade3a0',['','Field guide updated','Damage against this beast +8%','Fully studied'][t])}

  function rank(level,up,got){
    session.ranks+=up;session.points+=rankRewards(up,got).points
    const merge=event&&(!event.started||clock-event.start<1.2)
    event={level,up:up+(merge?event.up:0),got:merge?[...event.got,...got]:got,started:false}
    roll=true
    deposit=clock;from=fill;moving=true
    to=ratio(G.save)
  }
  function present(){
    const {level,up,got}=event,r=rankRewards(up,got)
    const rewards=[]
    if(r.points)rewards.push(glyph('skills')+points(r.points,'skill'))
    if(r.coins)rewards.push(`<i class="rank-coin"></i>+${r.coins} coins`)
    if(r.stable)rewards.push(glyph('paw')+`+${r.stable} stable slots`)
    const loot=Object.entries(r.items)
    if(loot.length>3)rewards.push(glyph('pack')+'+'+loot.reduce((sum,[,n])=>sum+n,0)+' items')
    else for(const [id,n] of loot)rewards.push(pic(id)+`+${n} ${esc(items[id]?.name||id)}`)
    const major=got.length>0,cap=level===RANKS
    const label=cap?'Max rank':up>1?`${up} ranks gained`:'Hunter rank up'
    const heading=major?titleAt(level):'Rank up'
    const eyebrow=major||up>1?label:'Hunter'
    const key=G.input.pad||G.input.touch?'':'<kbd>K</kbd>'
    // Dense milestone bursts use two lines of spoils, never a tower of panels.
    stage.innerHTML=`<div class="rank-glow"></div>
      <div class="rank-wings"><strong aria-label="Rank ${level}">${level}</strong><i>${star}</i><i>${star}</i></div>
      <div class="rank-caption">${eyebrow}</div><h2>${esc(heading)}</h2>
      <div class="rank-gifts">${rewards.map(x=>`<span>${x}</span>`).join('')}</div>
      ${r.points?`<div class="rank-next">${key}Skills</div>`:''}`
    stage.dataset.tier=rankTier(level)
    stage.classList.toggle('milestone',major)
    stage.classList.toggle('at-cap',cap)
    stage.hidden=false
    stage.classList.remove('leaving')
    event.start=clock;event.started=true
    event.until=clock+(cap?5.4:major?4.45:3.25)
    sound(cap?'rank-cap':major?'rank-milestone':'rank-up')
    if(!calm()&&!G.rooms?.active)(fx??=createRankFX(G)).play(true,major,cap)
  }
  const reveal=hud.querySelector('#reveal'),boss=hud.querySelector('#boss')
  function tick(dt){
    if(!moving&&!pending&&!event&&!floats.size&&total.hidden&&!fx?.active)return
    const paused=G.ui.modal||G.player.dead||hud.classList.contains('inspecting')||G.field?.shot
    if(paused){fx?.update(0,true);return}
    clock+=dt
    const still=calm()
    if(event&&!event.started&&!reveal.querySelector('.tamedc'))present()
    if(notify){
      if(!event&&clock>noticeAt){sound('take');noticeAt=clock+.6}
      notify=false
    }
    if(pending){
      pending=false
      if(clock>=pickupAt){
        pickupAt=clock+.48
        if(!still){
          flight()
          if(!event&&!G.rooms?.active)(fx??=createRankFX(G)).play(false,false)
        }
        if(!event&&clock>noticeAt)sound('xp-pickup')
      }
    }
    if(moving){
      const t=clock-deposit
      if(still||t>=(roll?1.02:.68)){paint(to);moving=false;roll=false}
      else if(roll&&t>.52)paint(to*(1-(1-clamp((t-.52)/.5))**3))
      else paint(from+((roll?1:to)-from)*(1-(1-clamp((t-.13)/(roll?.34:.55)))**3))
      if(t>=.47&&t-dt<.47)pulse()
    }
    if(!total.hidden){
      if(clock>=until)total.hidden=true
      else if(clock>until-.3)total.classList.add('leaving')
    }
    for(const [id,row] of floats){
      if(clock>=row.until)remove(id)
      else if(clock>row.until-.29)row.el.classList.add('leaving')
    }
    if(event?.started){
      // Stay compact through the end of a fight. Expanding as danger clears
      // would move the rewards while the player is reading them.
      event.compact ||= !!(boss.classList.contains('on')||G.player.mount||G.danger||G.combat?.drawing||hud.classList.contains('threatened')||reveal.childElementCount)
      stage.classList.toggle('compact-rank',event.compact)
      if(clock>event.until-.36)stage.classList.add('leaving')
      if(clock>=event.until){stage.hidden=true;stage.replaceChildren();event=null}
    }
    fx?.update(dt,still||G.rooms?.active)
  }
  return {sync,tick,gain,mastery,rank,guide,talent,companion,journey:()=>({...session})}
}
