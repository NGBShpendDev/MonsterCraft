// The journal is a projection of the same ranks and rewards as the field HUD.
import {trees,need,milestones,titleAt,RANKS} from './growth.js'

export const rankTier=level=>level>=RANKS?4:level>=20?3:level>=10?2:level>=5?1:0
const fmt=n=>n.toLocaleString('en-US')
const count=(n,label)=>fmt(n)+' '+label+(n===1?'':'s')

// XP still needed to cross each level boundary up to the chosen title.
export function xpToTitle(s,target){
  let cost=0
  for(let rank=s.level;rank<target;rank++)cost+=need(rank)
  return Math.max(0,cost-s.xp)
}

export function rankJournal(G,sel,reward,glyph){
  const s=G.save,g=G.growth,a=G.hud.journey(),cap=s.level>=RANKS
  const next=milestones.find(m=>m.rank>s.level)
  const selected=milestones.find(m=>m.rank===sel.rankView)
  const focus=selected||next||milestones.at(-1)
  const unlocked=s.level>=focus.rank,shown=selected?.rank||s.level
  const remaining=xpToTitle(s,focus.rank),ratio=cap?1:s.xp/need(s.level)
  const sources=Object.entries(s.src).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])
  const total=sources.reduce((sum,[,n])=>sum+n,0)
  const section=selected?unlocked?'Title earned':'Title preview':cap?'Max rank':'Hunter rank'
  const name=selected?.title||titleAt(s.level)
  const state=unlocked?'Earned':focus===next?'Next title':'Milestone'
  const info=cap?'Highest rank':fmt(s.xp)+' / '+fmt(need(s.level))+' XP'
  const back=selected?'<button class="rj-back" data-do="rankView" data-v="0">My rank</button>':''
  const road=milestones.map(m=>{
    const status=m.rank<=s.level?'earned':m===next?'next':'locked'
    return `<button data-do="rankView" data-v="${m.rank}" class="rj-mile ${status}" aria-pressed="${selected===m}"
      aria-label="Rank ${m.rank}, ${m.title}, ${status}"><b>${m.rank}</b><span>${m.title}</span></button>`
  }).join('')
  return `<section class="stage road rj" data-scroll="rank-road">
    <div class="rj-vista">
      ${back}
      <div class="rank-event" data-tier="${rankTier(shown)}">
        <div class="rank-wings"><strong>${shown}</strong></div>
        <div class="rj-label">${section}</div><h2>${name}</h2>
      </div>
      <div class="rj-xp"><span>Rank ${s.level}</span><span>${info}</span></div>
      <div class="rj-rail"><span style="width:${ratio*100}%"></span></div>
    </div>
    <section class="rj-focus" aria-live="polite">
      <div class="rj-what"><span>${state} · ${focus.rank}</span><strong>${focus.title}</strong></div>
      <div class="rj-loot">${reward(focus)}</div>
      ${remaining?`<span class="rj-distance">${fmt(remaining)} XP to go</span>`:`<span class="rj-distance">${glyph('star')} Unlocked</span>`}
    </section>
    <div class="rj-route">
      <div class="rj-line"><h3>Hunter titles</h3><span>${milestones.filter(m=>s.level>=m.rank).length} / ${milestones.length} earned</span></div>
      <div class="rj-milestones">${road}</div>
      <p class="rj-help">Each rank grants one skill point. Select a title to see its crest and bonus rewards.</p>
    </div>
  </section>
  <section class="detail wide card rj-summary" data-scroll="rank-stats">
    <div class="rj-label">This session</div>
    <div class="rj-earned">+${fmt(a.xp)} <span>XP</span></div>
    <p>${count(a.ranks,'rank')} gained · ${count(a.points,'skill point')}</p>
    ${a.rested?`<p class="rj-rest">Includes ${fmt(a.rested)} rested XP</p>`:''}
    <h3>Lifetime XP</h3>
    ${total?`<div class="rj-mix">${sources.map(([k,n])=>`<i style="flex:${n};background:${trees[k]?.color||'#c7ae83'}"></i>`).join('')}</div>
      <dl class="rj-sources">${sources.map(([k,n])=>`<dt style="color:${trees[k]?.color||'#c7ae83'}">${glyph(trees[k]?.icon||'star')} ${trees[k]?.name||'Jobs'}</dt><dd>${fmt(n)}</dd>`).join('')}</dl>`:
      '<p>Hunt, gather, build, tame or explore to earn your first XP.</p>'}
    <p class="rj-rest">${s.rested?fmt(s.rested)+' bonus XP left after resting.':'Sleep in a bed to earn a 50% XP bonus for a while.'}</p>
    <h3>Hunter record</h3>
    <dl>${[['Health',G.stats.maxHealth],['Stamina',G.stats.maxStamina],['Mana',G.stats.maxMana],['Skill points spent',g.spent()],['Monsters slain',s.stats.kills||0],['Beasts tamed',s.stats.tamed||0]].map(([label,n])=>`<dt>${label}</dt><dd>${fmt(n)}</dd>`).join('')}</dl>
    <p>Practice a mastery to unlock deeper skills. Land hits to level each weapon independently.</p>
    ${g.spent()?`<button data-do="respec" ${s.coins<g.resetCost()?'disabled':''}>${s.coins<g.resetCost()?`Resetting costs ${g.resetCost()} coins`:sel.sure?`Yes, reset for ${g.resetCost()} coins`:'Take all points back'}</button>`:''}
  </section>`
}
