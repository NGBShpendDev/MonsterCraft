// The species book never searches secret names or reveals an unearned weakness.
import {species} from './beasts.js'
import {tames,diets,roles,weakAt} from './pets.js'
import {guideSteps,guidePoints,guideTier} from './growth.js'
import {items} from './items.js'
import {skies} from './sky.js'
import {styles} from '../ape/styles.js'
import {recipePlan} from './workbench-orders.js'

export function preparation(G,kind){
  const t=tames[kind],s=G.save
  if(!t)return []
  const boss=species[kind].boss,level=G.growth.mastery('keeper').level
  const checks=boss?[[G.growth.rank('king'),'Kingmaker skill'],[s.trophies.includes(kind),'Defeat it once']]:
    [[level>=t.mastery,'Beastkeeper '+level+' / '+t.mastery]]
  const slot=G.growth.stable()-s.pets.length,bait=diets[t.diet].bait
  return [...checks,[slot>0,slot>0?slot+' free stable '+(slot===1?'place':'places'):'Stable full'],[G.count(bait),items[bait].name+' × '+G.count(bait)]]
}

export function supply(G,{pic,esc},id){
  const o=recipePlan(G,'recipe:'+id)
  if(!o)return ''
  const pinned=G.save.recipePin===o.key
  return `<div class="den-supply"><div>${pic(id)}<span><b>${esc(o.name)} × ${G.count(id)}</b>
    <small>${o.station?'Needs '+o.station:o.ready?'Ready to make':'Gather ingredients'}</small></span>
    <button data-do="keeperRecipe" data-v="${id}">Recipe</button></div>
    <div class="den-cost">${o.needs.map(v=>`<span class="${v.have<v.q?'short':''}">${v.id?pic(v.id):''}${v.name} ${v.have}/${v.q}</span>`).join('')}</div>
    <button data-do="pin" data-v="${o.key}" aria-pressed="${pinned}">${pinned?'Unpin recipe':G.save.recipePin?'Replace pinned recipe':'Pin recipe to HUD'}</button></div>`
}

const quantity=(n,name)=>n+' '+name+(n===1?'':'s')
function research(k,z,t,e){
  const steps=guideSteps(k),points=guidePoints(e),tier=guideTier(k,e)
  const bonus=z.boss?2:1
  const wild=t?.home||(z.boss?'In its den':'Dark corners of the mire')
  const facts=[wild+(z.weak?' · Weak to '+(styles[z.weak]?.name||z.weak):z.armour?' · Armoured':''),
    'Deal 8% more damage',t?'10% faster trust and better carving':'Better carving']
  return `<h4>Field research <span>${tier===3?'Complete':points+' / '+quantity(steps[tier],'point')}</span></h4>
    <div class="den-record">${quantity(e?.k||0,'hunt')} · ${quantity(e?.t||0,'tame')} · ${quantity(points,'point')}</div>
    <ol class="den-levels">${steps.map((n,i)=>`<li class="${i<tier?'earned':i===tier?'next':''}">
      <b>${n}</b><div>${i||tier?facts[i]:'Reveal habitat and defences'}
      <small>${i<tier?'Unlocked':n-points+' more '+(n-points===1?'point':'points')+' · +'+[40,90,180][i]*bonus+' XP'}</small></div></li>`).join('')}</ol>
    <small>A hunt earns one point.${t?' A tame earns three.':''}</small>`
}

export function guidePage(G,ui){
  const {sel,art,esc,glyph,portrait,library}=ui,s=G.save
  const all=Object.keys(species),seen=k=>!!(s.guide[k]||skies[k]||s.tameTrail===k||fav(k)||s.pets.some(p=>p.kind===k))
  const k=all.includes(sel.kind_)?sel.kind_:G.pets.trail()?.kind||all.find(k=>s.guide[k])||all.find(seen)||all[0]
  function fav(id){return Array.isArray(s.beastStars)&&s.beastStars.includes(id)}
  const rows=all.map(id=>{
    const z=species[id],t=tames[id],e=s.guide[id],n=guideTier(id,e),publicEntry=seen(id)
    const flags=[e?'known':'',e&&n<3?'study':'',n===3?'done':'',!e?'new':'']
    let extra='',label='Unknown',tag='Uncharted'
    if(publicEntry){
      label=z.name
      if(fav(id))flags.push('stars')
      if(t){
        flags.push('tame')
        if(t.ride)flags.push('ride')
        if(t.fly)flags.push('fly')
        if(preparation(G,id).every(([ok])=>ok))flags.push('ready')
        tag=roles[t.role].name
        extra=[tag,items[diets[t.diet].bait].name,t.diet,t.ride?'mount':'',t.swim?'swim':'',skies[id]||n?t.home:''].join(' ')
      }else tag='Wild only'
      if(z.boss)flags.push('boss')
    }
    return `<button class="beast den-row ${publicEntry?'':'dark'} ${k===id?'on':''}" data-do="species" data-v="${id}" data-entry data-inspect data-flags="${flags.join(' ')}" data-extra="${esc(extra)}" aria-pressed="${k===id}">
      ${publicEntry?art.mug(id):'<i class="den-secret">'+glyph('paw')+'</i>'}<span><b>${label}</b><small>${tag}${publicEntry&&t?.fly?' · Flight':''}</small>
      <i class="den-marks">${[1,2,3].map(j=>`<i class="${n>=j?'lit':''}"></i>`).join('')}</i></span>
      ${s.tameTrail===id?glyph('hunt'):publicEntry&&fav(id)?glyph('star'):e?.t?glyph('paw'):''}</button>`
  }).join('')
  const kList=library(rows,true,[['all','All beasts'],['stars','Favourites'],['known','Discovered'],['new','Unseen'],['tame','Tameable'],['ready','Prepared'],['ride','Mounts'],['fly','Flyers'],['boss','Great beasts'],['study','Still studying'],['done','Fully studied']])
  const z=species[k],t=tames[k],shown=seen(k),e=s.guide[k],mine=s.pets.filter(p=>p.kind===k)
  const tracked=s.tameTrail===k,r=t&&roles[t.role]
  const label=shown?z.name:'Unknown beast',note=skies[k]?t.home+'. ':''
  const centre=portrait({k,title:label,hidden:!shown,colour:shown&&r?r.color:null,
    sub:shown?[z.boss?'Great beast':skies[k]?'Sky mount':'Wild beast',r?.name,t?.fly?'Flight':t?.ride?'Mount':'',t?.swim?'Swimmer':''].filter(Boolean).join(' · '):'Uncharted',
    caption:shown?note+(t?.note||z.title||'Untameable in the wild.'):'Look for new silhouettes as you travel.',
    actions:shown?`<button data-do="beastStar" data-v="${k}" aria-pressed="${fav(k)}">${glyph('star')}${fav(k)?'Saved':'Favourite'}</button>
      ${t?`<button class="den-primary" data-do="tameTrail" data-v="${k}" aria-pressed="${tracked}">${glyph('hunt')}${tracked?'Stop tracking':'Track for taming'}</button>`:''}`:''})
  const checks=preparation(G,k),ready=t&&checks.every(([ok])=>ok)
  const intel=shown?`${t?`<h4>Taming <span class="${ready?'gain':''}">${ready?'Prepared':'Prepare first'}</span></h4>
    <div class="den-checks">${checks.map(([ok,text])=>`<span class="${ok?'done':'short'}">${ok?'✓':'◇'} ${text}</span>`).join('')}</div>
    <p>${t.shy?'Approach quietly. No need to fight.':'Weaken to '+Math.round(100*weakAt(z))+'% health.'} Face it within 19 m and press <kbd>T</kbd> to throw bait.</p>
    <small>Track this species, stand still and face it for 1.8 seconds before throwing bait to start with 8% extra trust.</small>
    ${ui.drill(k)}
    ${supply(G,ui,diets[t.diet].bait)}
    <small>${r.name} · ${r.text} Tracking keeps your pack from attacking this species.</small>
    ${G.practice==='bestiary'&&t.ride?`<a class="test-ride" href="?solo&clean&ride=${k}">Ride in practice ${glyph('paw')}</a>`:''}`:'<h4>Wild only</h4><p>This species cannot be tamed.</p>'}
    ${mine.length?`<div class="den-links">${mine.map(p=>`<button data-do="denVisit" data-v="${esc(p.id)}">${glyph('paw')} ${esc(p.name)} ›</button>`).join('')}</div>`:''}
    ${research(k,z,t,e)}`:`<h4>Undiscovered</h4><p>Encounter this beast to reveal its name and begin research.</p><small>Hunt or tame a species to unlock its habitat, combat bonuses and better carving.</small>`
  return kList+centre+`<aside class="den-notes" data-scroll="study-${k}">${intel}</aside>`
}
