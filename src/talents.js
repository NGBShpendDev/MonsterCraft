// A projection of the existing trees. Ownership, costs and purchases remain in growth and combat.
import {trees,nodeOf,gates} from './growth.js'
import {styles,schools} from '../ape/styles.js'
import {linksFor,conjunctive,pathNodes,ultimates} from '../ape/paths.js'
import {styleXP,progressAt} from '../ape/experience.js'
import {magicTraits} from '../ape/magic.js'

const magicBase=[['Lasting Mark','star',magicTraits[0]],['Witchfire','flame',magicTraits[1]],['Spellstorm','bolt',magicTraits[2]],['Quickdraw','swift',magicTraits[3]],['Still Mind','soul',magicTraits[4]],['Starfall','sun',magicTraits[5]],['Focus','star','Spells deal 10% more damage.'],['Channel','swift','Spells deal 10% more damage.'],['Thrift','study','Spells cost 10% less mana.'],['Orrery','star','Spells deal 10% more damage.']]
const techniques=id=>[...(id==='magic'?magicBase:styles[id].talents),...pathNodes[id],...ultimates[id]]
// Each row shares a height. The two outer lanes carry the finishers past tier four.
const rows=[[0],[1,5,3],[10,2,6,7,4,11],[12,14,8,9,15,13],[18,16,17,19]]
const columns={1:[50],2:[29,71],3:[18,50,82],4:[12,37,63,88],6:[10,26,42,58,74,90]}
const lock='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.8 7V5a3.2 3.2 0 0 1 6.4 0v2" stroke="currentColor" stroke-width="1.7" fill="none"/><rect x="2.5" y="7" width="11" height="8" rx="1.4" fill="currentColor"/></svg>'
const points=(n,kind='')=>n+' '+(kind?kind+' ':'')+(n===1?'point':'points')
const btn=(key,id,label,opts='')=>`<button data-do="${key}" data-v="${id}" ${opts}>${label}</button>`
const total=(nodes,key)=>nodes.reduce((n,x)=>n+x[key],0)
const glow=(a,b)=>a.rank&&b.rank?'lit':a.rank?'lit-end':''
// All mastery links are alternatives. A single learned rank of any parent is sufficient.
export function masteryPlan(id,rank){
  if(rank(id))return []
  const ways=nodeOf[id].from.map(parent=>masteryPlan(parent,rank))
  return [...(ways.sort((a,b)=>a.length-b.length)[0]||[]),id]
}

export function createTalents(G,{sel,esc,glyph}){
  const validGoal=()=>{
    const goal=G.save.trainingGoal
    if(!goal)return null
    if(nodeOf[goal.id]?.track===goal.tree&&trees[goal.tree]&&G.growth.rank(goal.id)<nodeOf[goal.id].max)return goal
    if(schools.includes(goal.tree)&&Number.isInteger(goal.id)&&goal.id>=0&&goal.id<20&&!G.combat.book.has(goal.tree,goal.id))return goal
    return null
  }
  function map(k){
    const t=trees[k],s=G.save,b=G.combat.book,g=G.growth
    const track=t||styles[k],links=t?null:linksFor(k),list=t?t.nodes:techniques(k)
    const m=t?g.mastery(k):null
    const bank=t?s.perkPts:b.points(k)
    const [have,need]=t?[m.have,m.need]:progressAt((k==='magic'?s.skills.magic:s.schools[k]).xp,styleXP)
    const groups=t?gates.map((_,tier)=>list.filter(q=>q.tier===tier).map(n=>n.id)):rows
    const nodes=list.map((q,i)=>{
      const id=t?q.id:i,rank=t?g.rank(id):Number(b.has(k,i)),max=t?q.max:1
      const tier=groups.findIndex(l=>l.includes(id)),row=groups[tier]
      const from=t?q.from:links[i],gate=t&&gates[tier]>m.level?gates[tier]:0
      const unlocked=t?!gate&&(!from.length||from.some(g.rank)):b.open(k,id)
      return {id,tier,x:columns[row.length][row.indexOf(id)],y:88-19.5*tier,
        name:t?q.name:q[0],icon:t?q.icon:q[1],desc:t?q.text(Math.min(rank+1,max)):q[2],
        rank,max,from,gate,unlocked,done:rank===max,can:unlocked&&rank<max&&bank>0,
        active:!t&&b.equipped(k)===id,fin:!t&&i>=18,all:!t&&conjunctive(k,id)}
    })
    const at=id=>nodes.find(q=>q.id===id)
    const goal=validGoal(),saved=goal?.tree===k?at(goal.id):null
    const n=at(t?sel.perk:sel.node)||saved||nodes.find(x=>x.unlocked&&!x.done)||nodes[0]
    if(t)sel.perk=n.id
    else{sel.node=n.id;sel.school=k}
    const target=saved||n
    const route=t?(target.rank&&!target.done?[target.id]:masteryPlan(target.id,g.rank)):b.plan(k,target.id)
    const step=at(route[0])
    const pick=t?'perkpick':'node'
    const status=x=>x.active?'Equipped':x.done?'Learned':x.gate?'Mastery '+x.gate:!x.unlocked?'Locked':x.can?'Available':'Needs a point'
    const state=x=>x.done?'learned':x.rank?'part':x.unlocked?'open':'locked'
    const line=(a,d)=>{
      const mid=(a.y+d.y)/2
      const rail=d.fin&&a.tier===2?(d.id===18?1:99):null
      const path=rail?`M${a.x} ${a.y} C${rail} ${a.y} ${rail} ${d.y} ${d.x} ${d.y}`:
        `M${a.x} ${a.y} C${a.x} ${mid} ${d.x} ${mid} ${d.x} ${d.y}`
      const via=route.includes(d.id)&&(route.includes(a.id)||a.rank)
      return `<path class="${glow(a,d)} ${via?'trace':''} ${d===n?'direct':''}" d="${path}"/>`
    }
    const icon=x=>`<span class="seal">${glyph(x.icon)}${x.active?'<i>Z</i>':!x.unlocked?'<i>'+lock+'</i>':x.done?'<i>✓</i>':''}</span>`
    const node=x=>{
      const label=x.name+' · '+status(x)+(t?' · '+x.rank+' of '+x.max:'')
      const classes=['talent',state(x),x===n?'chosen':'',x.can?'buyable':'',route.includes(x.id)?'route':'',saved===x?'pinned':'',x.fin||t&&x.tier===4?'signature':''].join(' ')
      const pips=x.max>1?`<span class="pips">${Array.from({length:x.max},(_,j)=>`<i class="${j<x.rank?'filled':''}"></i>`).join('')}</span>`:''
      return btn(pick,x.id,icon(x)+pips+`<span class="talent-name">${x.name}</span>`,
        `class="${classes}" aria-label="${esc(label)}" aria-pressed="${x===n}" tabindex="${x===n?0:-1}" data-tier="${x.tier}" data-rank="${x.rank}" data-tip="${esc(x.desc)}" data-state="${esc(status(x))}" style="left:${x.x}%;top:${x.y}%;--tier:${x.tier}"`)
    }
    const text=t?track.how+'.':track.title
    const header=`<div class="canopy-heading"><div><h2>${track.name}</h2><span>${t?'Mastery':'Level'} ${t?m.level:b.level(k)}</span>
      <span class="xp-numbers">${need?have+' / '+need+' XP':'Complete'}</span></div>
      <strong class="bank">${glyph('skills')} ${points(bank,t?'skill':track.name)}</strong>
      <div class="training-progress"><i style="width:${need?100*have/need:100}%"></i></div></div>`
    const details=x=>btn(pick,x.id,x.name,`class="step-name ${x.rank?'known':''}"`)
    const parents=n.from.map(at)
    const canTrain=n.can
    const learn=btn(t?'perk':'train',n.id,!n.unlocked?'Locked':bank?'Learn · 1 point':t?'Needs a skill point':'Needs a weapon point',`class="big wide" ${canTrain?'':'disabled'}`)
    const apply=n.done?n.fin?btn('finisher',n.active?'base':n.id,n.active?'Restore '+track.moves[5].name:'Equip '+n.name,'class="big wide"'):'':learn
    const why=`${n.gate?'<p class="gate-note">'+lock+' Requires mastery '+n.gate+'</p>':''}
        ${parents.length&&!n.done?`<div class="needs"><h4>${n.all?'Requires both':parents.length>1?'Requires either':'Requires'}</h4>${parents.map(details).join('')}</div>`:''}`
    const goalBtn=!n.done?btn('skillGoal',n.id,(saved===n?'Unpin':'Pin')+' goal',`class="set-goal" aria-pressed="${saved===n}"`):''
    const plan=step?`<div class="plan">
        <h4>${saved?'Pinned goal':'Training path'}<b>${points(route.length)}</b></h4>
        <div class="steps">${route.map(id=>details(at(id))).join('<span>›</span>')}</div>
        <p>${step.can?'Ready to learn '+step.name+'.':step.gate?'Raise '+track.name+' mastery to '+step.gate+'.':t?'Gain a hunter rank to earn a skill point.':'Land hits with '+track.name+' to earn a point.'}</p>
      </div>`:''
    const moves=t?'':`<details class="school-moves" ${sel.showMoves?'open':''}><summary>Moves &amp; controls</summary>
        ${['Click','1','2','3','4','Z'].map((key,i)=>{const m=b.moveFor(k,i);return `<div class="move">${glyph(m.icon)}<div><b>${m.name}</b> <kbd>${key}</kbd><small>${m.description||m.type||''}</small></div></div>`}).join('')}</details>
        ${btn('useschool',k,s.school===k?'In use':'Fight with '+track.name,`class="wide" ${s.school===k?'disabled':''}`)}`
    return `<section class="canopy ${t?'mastery':'techniques'}" data-tree="${k}" style="--c:${track.color}" aria-label="${track.name} skill tree">
      ${header}
      <div class="sky"><div class="dial"></div><div class="motes" aria-hidden="true">${sparks}</div>
        <svg class="branches" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${nodes.map(d=>d.from.map(id=>line(at(id),d)).join('')).join('')}</svg>
        ${nodes.map(node).join('')}
      </div>
      <div class="key-tree"><span>${total(nodes,'rank')} / ${total(nodes,'max')} learned</span><span>${lock} Locked</span><span>◇ Open</span><span>✓ Learned</span></div>
    </section>
    <aside class="detail study-panel" data-scroll="study-${k}-${n.id}" style="--c:${track.color}" aria-label="Selected skill">
      <div class="study-head ${state(n)}">${icon(n)}<div><small>${n.fin?'Finisher · ':''}${status(n)}${t?' · '+n.rank+' / '+n.max:''}</small><h3>${n.name}</h3></div></div>
      ${t&&n.rank&&!n.done?'<div><h4>Current</h4><p>'+nodeOf[n.id].text(n.rank)+'</p></div>':''}
      <div><h4>${n.rank&&!n.done?'Next rank':'Effect'}</h4><p>${n.desc}</p></div>
      ${why}<div class="learn-actions">${apply}${goalBtn}</div>${plan}
      <div class="training-note"><h4>${t?'How to train':track.name}</h4><p>${text} ${t?track.each:''}</p></div>${moves}
    </aside>`
  }
  return {map,first:()=>validGoal()?.tree||'hunter',toggle(){
    const tree=sel.grow,id=trees[tree]?sel.perk:sel.node,goal=validGoal()
    if(goal?.tree===tree&&goal.id===id)delete G.save.trainingGoal
    else G.save.trainingGoal={tree,id}
    G.persist()
  },complete(){if(G.save.trainingGoal&&!validGoal()){delete G.save.trainingGoal;G.persist()}}}
}
const sparks=Array.from({length:24},(_,i)=>`<i style="left:${(i*67+13)%98}%;top:${(i*43+11)%96}%;animation-delay:-${i*.43}s"></i>`).join('')

// A pinned target keeps the next attainable step in view during play.
export function goalBrief(G){
  const g=G.growth,b=G.combat.book,goal=G.save.trainingGoal
  if(!goal)return
  const {tree,id}=goal,t=trees[tree]
  if(t&&nodeOf[id]?.track===tree&&g.rank(id)<nodeOf[id].max){
    const next=nodeOf[masteryPlan(id,g.rank)[0]||id],gate=gates[next.tier]
    const state=g.mastery(tree).level<gate?t.name+' '+gate:G.save.perkPts?'Ready':'Rank up'
    return {name:next.name,state}
  }
  if(!schools.includes(tree)||!Number.isInteger(id)||id<0||id>=20||b.has(tree,id))return
  const next=b.plan(tree,id)[0]
  return {name:techniques(tree)[next][0],state:b.points(tree)?'Ready':styles[tree].name+' '+(b.level(tree)+1)}
}
