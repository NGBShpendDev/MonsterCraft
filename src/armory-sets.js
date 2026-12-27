import {gear,slots,sets} from './items.js'
import {equipmentStats} from './loadout.js'
import {kitIssue} from './field-tools.js'
import {change,reduction} from './armory.js'

const list=Object.keys(sets)
const equal=(a,b)=>slots.every(k=>a[k]===b[k])
const pieces=key=>slots.map(k=>key+'-'+k)
const fields={armour:'Armour',maxHealth:'Health',maxMana:'Mana',maxStamina:'Stamina'}
export function notches(before,after,discount){
  return `<span class="notches" aria-hidden="true">${slots.map((_,i)=>
    `<i class="${i<after?i<before?'lit':'plus':i<before?'minus':''} ${[2,4].includes(i+1+discount)?'milestone':''}"></i>`).join('')}</span>`
}
export function comparison(G,proposed,focus){
  const {stats,counts,discount}=equipmentStats(G.save,k=>G.growth.rank(k),proposed)
  const diff=(label,a,b,unit='')=>`<div class="pack-line"><span>${label}</span><b>${a}${unit} → ${b}${unit} <strong class="${b<a?'loss':'gain'}">${change(b-a)}</strong></b></div>`
  let body=''
  for(const [k,label] of Object.entries(fields)){
    if(stats[k]!==G.stats[k])body+=diff(label,G.stats[k],stats[k])
  }
  if(stats.armour!==G.stats.armour)body+=diff('Reduction',reduction(G.stats.armour),reduction(stats.armour),'%')
  for(const k of new Set([focus,...list])){
    const set=sets[k],before=G.setCount[k]||0,after=counts[k]||0
    if(before===after&&k!==focus)continue
    body+=`<section class="bonus-track" style="--tint:${set.color}">
      <h4>${set.name} · ${before} → ${after}${notches(before,after,discount)}</h4>`
    for(const [limit,text] of [[2-discount,set.two],[4-discount,set.four]]){
      const gained=before<limit&&after>=limit,lost=before>=limit&&after<limit
      body+=`<small class="${after>=limit?'gain':lost?'loss':''}">${limit} pc · ${text}${gained?' (new)':lost?' (lost)':''}</small>`
    }
    body+='</section>'
  }
  return body
}

export function createSets(G,{action,plan,pic,glyph,esc}){
  const s=G.save
  let previous
  function proposal(key,full=false){
    const worn={...s.gear}
    for(const id of pieces(key))if(full||s.owned.includes(id))worn[gear[id].slot]=id
    return worn
  }
  function allowed(){
    return previous&&equal(s.gear,previous.applied)&&Object.entries(previous.gear).every(([slot,id])=>
      !id||gear[id]?.slot===slot&&s.owned.includes(id))
  }
  // Commit once, so a set swap never passes through a lower intermediate
  // resource cap or sends six different appearances to the rest of a party.
  function equip(key){
    if(!list.includes(key)&&key!=='undo')return
    const issue=kitIssue(G)
    if(issue)return G.hud.toast(issue)
    const undo=key==='undo'
    if(undo&&!allowed())return
    const next=undo?previous.gear:proposal(key)
    if(equal(next,s.gear))return
    previous=undo?null:{gear:{...s.gear},applied:{...next}}
    s.gear=next
    G.refresh();G.persist();G.net.look()
    G.hud.toast(undo?'Previous armour restored':sets[key].name+' equipped')
    return true
  }
  function page(key,full,selected){
    const set=sets[key],ids=pieces(key),owned=ids.filter(i=>s.owned.includes(i))
    const gearNext=proposal(key,full),current=equal(s.gear,gearNext)
    const missing=ids.filter(i=>!s.owned.includes(i))
    const target=missing.includes(selected)?selected:missing.find(i=>plan('gear:'+i).ready)||missing[0]
    const project=target&&plan('gear:'+target)
    const grid=list.map(k=>{
      const z=sets[k],all=pieces(k),n=all.filter(i=>s.owned.includes(i)).length
      const label=action('collection',k,`<strong>${z.name}</strong><small>${n}/6 owned · ${G.setCount[k]||0} worn</small>`,`aria-pressed="${k===key}"`)
      const cells=all.map(id=>{
        const g=gear[id],worn=s.gear[g.slot]===id,has=s.owned.includes(id)
        const desc=worn?'Worn':has?'Owned':plan('gear:'+id).ready?'Craftable':'Missing'
        return action('piece',id,pic(id),`class="set-piece" data-have="${desc}" aria-label="${g.name} · ${desc}" aria-pressed="${id===target}"`)
      })
      return `<div class="set-row ${k===key?'chosen':''}" style="--tint:${z.color}">${label}${cells.join('')}</div>`
    }).join('')
    const pin=project&&s.recipePin===project.key
    return `<section class="supplies collection">
      <div class="pack-heading"><h2>Armour sets</h2>${action('slot','','← Pack')}</div>
      <div class="set-legend">${glyph('shield')}<span>Choose a set to try it on. Select a piece to inspect or craft.</span></div>
      <div class="set-catalog" data-scroll="sets">${grid}</div>
      <div class="legend"><span>◆ Worn</span><span>✓ Owned</span><span>+ Craftable</span></div>
      <div class="project" style="--tint:${set.color}">${project?`
        ${pic(target)}<div><b>${gear[target].name}</b>
        <small>${esc(project.missing.join(' · ')||project.station||'Ready to forge')}</small></div>
        ${action('pin',project.key,pin?'Unpin':'Pin',`aria-pressed="${!!pin}"`)}
        ${action('recipeLink','armour:'+target,'Craft ›')}`:`${glyph('shield')}<b>All six ${set.name} pieces collected</b>`}</div>
      </section><aside class="inspector collection-inspect" style="--tint:${set.color}" data-scroll="set-${key}">
      <div class="relic-art">${pic(key+'-chest')}</div>
      <span class="item-kind">Tier ${set.tier} · ${owned.length} / 6 owned</span><h2>${set.name}</h2>
      ${missing.length?`<div class="try-mode">${action('setMode','owned','Owned only',`aria-pressed="${!full}"`)}${action('setMode','full','Full preview',`aria-pressed="${full}"`)}</div>`:''}
      <div class="facts-pack">${comparison(G,gearNext,key)}</div>
      <div class="pack-actions">${full&&missing.length?'<small>Preview includes unowned pieces.</small>':
        action('equipSet',key,current?owned.length?'Already worn':'No pieces owned':'Equip '+owned.length+' owned',current?'disabled':'class="big"')}
      ${allowed()?action('equipSet','undo','Restore previous armour'):''}</div>
      <small>${full&&missing.length?'Try the full set without changing your gear.':'Other slots stay equipped. Lower limits can reduce current health, stamina or mana.'}</small>
    </aside>`
  }
  return {page,proposal,equip,clear(){previous=null}}
}
