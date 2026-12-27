import {species,tints} from './beasts.js'
import {diets,roles,tames,traits,skillLevels,hearts,PETCAP,petNeed} from './pets.js'
import {items} from './items.js'
import {skies} from './sky.js'
import {supply} from './den-guide.js'

const {min,max,round,ceil,floor}=Math
export const pending=q=>skillLevels.filter((level,i)=>q.lvl>=level&&q.sk[i]==null).length
const active=(G,q)=>G.pets.out.find(e=>e.q===q&&!e.fallen)
const hp=(G,q)=>{const e=active(G,q);return e?e.hp/e.max:q.down>0?0:q.hp}
const progress=(p,cls='')=>`<i class="den-meter ${cls}"><i style="width:${min(100,max(0,p*100))}%"></i></i>`
const timer=n=>ceil(n/60)>1?floor(n/60)+'m '+ceil(n%60)+'s':ceil(n)+'s'
const state=(G,q)=>q.down>0?'Rest · '+timer(q.down):G.player.mount?.q===q?'Riding':G.pets.isOut(q)?'With you':G.save.team.includes(q.id)?'On call':'Resting'
const role=q=>roles[tames[q.kind].role]
const baseStats=f=>[['Health',f.max],['Attack',f.hit],['Armour',round(f.cut*100),'%'],['Run',+f.run.toFixed(1)],['Ride',+f.ride.toFixed(1)]]
const statList=f=>[...baseStats(f),['Crit',round(f.crit*100),'%'],['Haste',round(f.haste*100),'%']]
const delta=(n,u='')=>`<em class="${n>0?'gain':n<0?'short':''}">${n>0?'+':''}${Math.round(n*10)/10}${u}</em>`
const pairCost=(q,i)=>q.sk[i]==null?0:q.lvl*25

function compare(G,{esc,sel},q){
  const rest=G.save.pets.filter(p=>p!==q)
  if(!rest.length)return '<h4>Compare</h4><p>Tame a second beast to compare stats and skills.</p>'
  const other=rest.find(p=>p.id===sel.rival)||rest.find(p=>G.pets.isOut(p))||rest[0]
  const values=p=>statList(G.pets.stats(p)),a=values(q),b=values(other)
  return `<label class="den-opponent">Compare against
    <select>${rest.map(p=>`<option value="${esc(p.id)}" ${p===other?'selected':''}>${esc(p.name)} · Lv ${p.lvl}</option>`).join('')}</select></label>
    <div class="den-compare"><div><small>Stat</small><b>${esc(q.name)}</b><b>${esc(other.name)}</b></div>
    ${a.map(([label,x,u],i)=>{
      const y=b[i][1],m=max(1,x,y)
      return `<div><span>${label} ${delta(x-y,u)}</span>${[x,y].map(n=>`<b>${label==='Ride'&&!n?'—':n+(u||'')}${progress(n/m)}</b>`).join('')}</div>`
    }).join('')}</div>
    <small>Difference for ${esc(q.name)} at current levels, including traits and learned skills.</small>
    <button data-do="swapCompare" data-v="${esc(other.id)}">View ${esc(other.name)} instead</button>`
}

function training(G,{sel,esc,glyph},q){
  const f=statList(G.pets.stats(q))
  return `<h4>${role(q).name} skills <span>${pending(q)} available</span></h4>
    ${role(q).skills.map((pair,i)=>{
      const open=q.lvl>=skillLevels[i],cost=pairCost(q,i)
      const change=sel.replaceSkill,paid=change?.id===q.id&&change.i===i
      const label=open?cost?'Retrain · '+cost+' coins':'First choice free':'Locked'
      return `<section class="den-branch ${open?'':'locked'}"><small>Level ${skillLevels[i]} · ${label}</small>
        <div>${pair.map((x,j)=>{
          const picked=q.sk[i]===j,disabled=!open||picked||cost>G.save.coins
          const after=open&&!picked?statList(G.pets.stats({...q,sk:{...q.sk,[i]:j}})):[]
          const edits=after.map(([label,y,u],idx)=>y===f[idx][1]?'':label+' '+delta(y-f[idx][1],u)).filter(Boolean)
          return `<button data-do="petskill" data-p="${esc(q.id)}" data-v="${i}:${j}" aria-pressed="${picked}" ${disabled?'disabled':''}>
            ${glyph(x.icon)}<b>${x.name}</b><small>${x.text}</small>${edits.length?'<small>'+edits.join(' · ')+'</small>':''}
            ${picked?'<strong>Learned</strong>':paid&&change.j===j?'<strong>Confirm · '+cost+' coins</strong>':cost>G.save.coins?'<small>Need '+(cost-G.save.coins)+' more coins</small>':''}</button>`
        }).join('')}</div>${paid?'<button data-do="cancelChoice">Keep current skill</button>':''}</section>`
    }).join('')}`
}

function care(G,ui,q,f){
  const {esc,pic,glyph,heartRow,sel}=ui,t=tames[q.kind],diet=diets[t.diet],e=active(G,q),mounted=G.player.mount?.q===q
  const h=hearts(q),v=hp(G,q),hurt=v<1,available=!(q.down>0||q.full>0&&!hurt)
  const bond=min(100-q.bond,5*(1+.2*G.growth.rank('friends'))*(1+(traits[q.trait]?.bond||0)))
  const after=q.full>0?f:G.pets.stats({...q,bond:q.bond+bond})
  const heal=round(min(1,v+.35)*after.max)-round(v*f.max)
  const food=diet.food.filter(id=>G.count(id))
  const next=q.down>0?'Recovering · '+timer(q.down):q.full>0?'Bond in '+timer(q.full):bond?'+'+Number(bond.toFixed(1))+' bond':'Kindred'
  const dist=e?Math.hypot(e.pos.x-G.p.x,e.pos.z-G.p.z):0
  const ride=mounted?'In saddle':q.down>0?'Recovering':h<2?ceil(40-q.bond)+' bond to ride':!G.count('saddle')?'Needs saddle':!e?'Call to ride':G.player.mount?'Dismount first':dist>14?'Move within 14 m':''
  return `<h4>Bond <span>${floor(q.bond)} / 100</span></h4>
    <div class="den-bond">${heartRow(h)} <small>${h===5?'Kindred · faster recovery':ceil((h+1)*20-q.bond)+' to next heart'}</small></div>
    ${progress(q.bond/100,'gold')}
    <div class="den-meal"><b>Feed</b><small>${next}${available&&heal>0?' · +'+heal+' HP':''}</small></div>
    <div class="den-food">${food.map(id=>`<button data-do="petfeed" data-p="${esc(q.id)}" data-v="${id}" aria-label="Feed ${items[id].name} · ${G.count(id)} held" title="${items[id].name}" ${available?'':'disabled'}>${pic(id)}<b>${G.count(id)}</b></button>`).join('')||`<small>Gather ${diet.name}.</small>`}</div>
    ${e&&!mounted?`<small>${q.pet>0?'Pet again in '+timer(q.pet):'Hold E nearby to pet'}</small>`:''}
    ${t.ride?`<h4>${t.fly?'Flight':t.swim?'Amphibious mount':'Riding'} <span>${ride||'Ready'}</span></h4>
      ${!ride?`<button class="den-primary" data-do="petRide" data-v="${esc(q.id)}">${glyph('paw')}Ride now</button>`:''}
      ${G.count('saddle')?'':supply(G,ui,'saddle')}
      ${t.fly?`<small>${skies[q.kind]?.power||'Space to climb · F to coast · C to dive'}</small>`:''}
      <div class="den-moves">${G.pets.rideMoves({s:species[q.kind]}).map((m,i)=>`<span><kbd>${i||'Click'}</kbd> ${m.id==='butt'?'Headbutt':m.id}</span>`).join('')}</div>`:''}
    <small>Joined on day ${q.day} · ${q.kills} ${q.kills===1?'assist':'assists'}</small>
    ${sel.free===q.id?`<div class="den-danger"><p>Release ${esc(q.name)} permanently? This cannot be undone.</p>
      <button data-do="cancelChoice">Keep companion</button><button data-do="petfree" data-v="${esc(q.id)}">Release forever</button></div>`:
      `<button class="den-quiet" data-do="petfree" data-v="${esc(q.id)}">Return to the wild</button>`}`
}

export function stablePage(G,ui){
  const {sel,art,esc,glyph,portrait,library,ring}=ui,s=G.save
  const q=G.pets.find(sel.pet||G.pets.latest)||s.pets.find(p=>G.pets.isOut(p))||s.pets[0]
  const rows=s.pets.map(p=>{
    const team=G.pets.isOut(p),job=role(p),open=pending(p)
    return `<button class="mate den-row ${p===q?'on':''}" data-entry data-inspect data-do="pet" data-v="${esc(p.id)}" aria-pressed="${p===q}"
      data-extra="${job.name} ${traits[p.trait]?.name||''} ${tints[p.tint]?.name||''}" style="--coat:${job.color}"
      data-flags="${team?'team':'home'} ${open?'learn':''} ${hp(G,p)<1||!(p.full>0)&&p.bond<100?'care':''} ${tames[p.kind].ride?'ride':''}">
      ${art.mug(p.kind,p.tint)}<span><b>${esc(p.name)} ${open?glyph('star'):''}</b><small>${species[p.kind].name} · Lv ${p.lvl}</small>
      ${progress(hp(G,p))}<small class="${team?'gain':''}">${state(G,p)}</small></span></button>`
  }).join('')
  const list=library(rows,false,[['all','Full stable'],['team','With you'],['home','At home'],['learn','Skills ready'],['care','Needs care'],['ride','Mounts']])
  const f=G.pets.stats(q),t=tames[q.kind],job=role(q),out=G.pets.isOut(q),xp=q.lvl>=PETCAP?1:q.xp/petNeed(q.lvl)
  const lost=!s.team.includes(q.id)&&s.team.length>=G.pets.slots()?G.pets.find(s.team.at(-1)):null
  const call=q.down>0?timer(q.down):out?'Send home':lost?'Replace '+esc(lost.name):'Call to your side'
  const trait=traits[q.trait],coat=tints[q.tint]
  const centre=portrait({k:q.kind,tint:q.tint,colour:job.color,title:esc(q.name),id:q.id,
    sub:`${coat&&q.tint?coat.name+' ':''}${species[q.kind].name} · ${job.name}`,
    caption:`<b>${trait?.name||job.name}</b> · ${trait?.text||job.text}`,
    actions:`<button data-do="denSpecies" data-v="${q.kind}">${glyph('study')}Guide</button>
      <button class="den-primary" data-do="${out?'petrest':'petcall'}" data-v="${esc(q.id)}" ${q.down>0?'disabled':''}>${call}</button>`})
  const page=sel.denPage||'care',mode=page==='train'?training(G,ui,q):page==='compare'?compare(G,ui,q):care(G,ui,q,f)
  const stats=baseStats(f).filter((_,i)=>i!==(t.ride?3:4))
  return list+centre+`<aside class="den-notes" data-scroll="pet-${esc(q.id)}-${page}" style="--coat:${job.color}">
    <div class="den-rank"><span>${ring(xp,{size:50,w:4})}<b>${q.lvl}</b></span>
      <div><b>${state(G,q)} · ${round(hp(G,q)*f.max)} / ${f.max} HP</b>${progress(hp(G,q))}<small>${q.lvl>=PETCAP?'Fully grown':q.xp+' / '+petNeed(q.lvl)+' XP'}</small></div></div>
    <div class="den-stats">${stats.map(([label,n,u])=>`<span><b>${n}${u||''}</b><small>${label}</small></span>`).join('')}</div>
    <nav class="den-tabs">${[['care','Care'],['train','Skills'+(pending(q)?' · '+pending(q):'')],['compare','Compare']].map(([id,title])=>`<button data-do="denPage" data-v="${id}" aria-pressed="${page===id}">${title}</button>`).join('')}</nav>${mode}</aside>`
}
