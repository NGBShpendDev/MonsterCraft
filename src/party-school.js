import {items,sets} from './items.js'
import {arms,nameOf} from './party-rules.js'
import {outfit} from './party-actors.js'
import {catalogue,piece,baseArm,places,placeNames,quote,free} from './party-equipment.js'
import {level,points,knows,requirement,skills,paths,stats,milestones,setBonus} from './party-training.js'

const kinds={blade:'Blade',spear:'Spear',bow:'Bow',brawn:'Heavy'}
const tabs={orders:['Tactics','shield'],train:['Skills','star'],equip:['Gear','hammer']}
const symbols=['blade','crown','shield','hand','swift']
const pct=x=>Math.round(x*100)+'%'
const badge=n=>`<i class="ms-rank" aria-label="Level ${n}">${n}</i>`
export function academy(G,party,button){
  const {school}=party,{book}=school
  let tab='orders',key='edge',slot='weapon',item='',kind='blade',confirm=false
  const student=r=>school.profile(r.id)
  const gear=r=>school.equipment(r.id)
  const available=id=>piece(id)?.slot===slot&&(slot!=='weapon'||piece(id).school===kind)
  function select(r,target){
    confirm=false
    if(target&&piece(target)){
      slot=piece(target).slot;item=target
      if(slot==='weapon')kind=piece(target).school
    }else{
      kind=arms[r.weapon].school
      item=gear(r)[slot]||''
    }
  }
  function inspect(r){
    const kit=gear(r),o=piece(item)
    if(tab!=='equip'||!o||!available(item)||kit[slot]===item)return {row:r,kit}
    const row=slot==='weapon'?{...r,weapon:baseArm[o.school]}:r
    return {row,kit:{...kit,[slot]:item},trying:true}
  }
  function look(r){
    const {row,kit}=inspect(r)
    return outfit(row,kit)
  }
  function rank(r){
    const p=student(r)
    return badge(level(p))+(points(p)?`<i class="ms-pip" title="Unspent points">+${points(p)}</i>`:'')
  }
  function summary(r){
    const p=student(r),lv=level(p),total=p?.xp||0,base=milestones[lv-1],next=milestones[lv]
    const xp=next?`${total-base} / ${next-base} XP`:'Max level'
    const width=next?pct((total-base)/(next-base)):'100%'
    if(tab==='equip'&&!available(item))item=Object.values(catalogue).find(o=>available(o.id))?.id||''
    return `<div class="ms-progress"><span><b>Level ${lv}</b><small>${xp}</small></span>
      <div class="ms-track"><i style="width:${width}"></i></div>
    </div>`
  }
  function numbers(r){
    const {row,kit,trying}=inspect(r)
    const before=school.sheet(r),after=stats(row,student(r),kit,G.save.level)
    const values=s=>[Math.round(s.damage),Math.round(100-100*s.taken),Math.round(100*s.speed-100)]
    const current=values(before),candidate=values(after)
    return `<div class="ms-numbers">${['Hit','Protection','Work speed'].map((label,i)=>{
      const n=current[i],v=candidate[i],sign=i===2?'+':'',unit=i?'%':''
      return `<div><small>${label}</small><b>${sign}${n}${unit}${n===v?'':` <em class="${v<n?'worse':''}">→ ${sign}${v}${unit}</em>`}</b></div>`
    }).join('')}</div>${trying?'<span class="ms-fitting">Preview · '+piece(item).name+'</span>':''}`
  }
  function tree(r,glyph){
    const p=student(r),n=points(p),on=party.member(r.id)
    const nodes=paths.map(({title,keys},i)=>`<div class="ms-path branch-${i}"><b>${title}</b>${keys.map((k,j)=>{
      const [name,icon,desc]=skills[k],learned=knows(p,k),reason=requirement(p,k)
      const state=learned?'known':reason?'locked':'ready'
      const title=name+' · '+(reason||'1 point')+' · '+desc
      return button('node',k,`<i>${glyph(icon)}</i><span>${name}</span><em>${learned?'✓':reason?'◇':'+'}</em>`,key===k,'ms-node '+state,false,title)
    }).join('')}</div>`).join('')
    const [name,icon,description]=skills[key],reason=requirement(p,key)
    const progress=knows(p,key)&&key==='bounty'?' · '+p.bonus+'/3 harvests':''
    const action=confirm?`<div class="ms-confirm">${button('reset',1,'Refund all points',false,'ms-cta')}${button('cancel',1,'Cancel')}</div>`:
      button('learn',key,!on?'Recruit to train':reason+progress||'Learn · 1 point',false,'ms-cta',!on||!!reason)
    return `<div class="ms-branch-head"><b>${n} ${n===1?'point':'points'} to spend</b>${button('refund',1,'Reset skills',false,'ms-link',!on||!p?.skills.length)}</div>
      <div class="ms-tree">${nodes}</div>
      <div class="ms-description"><strong>${glyph(icon)}${confirm?'Reset '+nameOf(r.id)+'’s skills?':name}</strong>
        <p>${confirm?'Get all spent points back for free. Level, XP and equipment stay with this Meeb.':description}</p>${action}</div>
      <div class="ms-hint">${level(p)===8?'Level cap reached · 7 points to spend across 9 skills.':'Earn XP in battle, at work and every 40 m on foot. Each level grants a point, stronger hits, protection and faster work.'}</div>`
  }
  function armory(r,pic,glyph){
    const kit=gear(r),worn=kit[slot],on=party.member(r.id)
    const active=school.sheet(r).same
    const choices=Object.values(catalogue).filter(o=>available(o.id))
    const tabs=places.map((k,i)=>{
      const id=kit[k]
      return button('slot',k,(id?pic(i?id:'arm-'+id):glyph(symbols[i]))+'<span>'+placeNames[i]+'</span>',slot===k,'ms-slot'+(id?' filled':''),false,piece(id)?.name||placeNames[i])
    }).join('')
    const types=slot!=='weapon'?'':`<div class="ms-types">${Object.entries(kinds).map(([k,v])=>button('kind',k,v,k===kind)).join('')}</div>`
    const options=choices.map(o=>{
      const worn=o.id===kit[slot],count=free(book,o.id)
      const suffix=worn?'Equipped':count?count+' in armory':'Craft'
      return button('inspect',o.id,pic(slot==='weapon'?'arm-'+o.id:o.id)+
        (worn||count?`<em>${worn?'✓':count}</em>`:''),item===o.id,'ms-item',false,o.name+' · '+suffix)
    }).join('')
    const now=worn?piece(worn).name:slot==='weapon'?'Starter '+arms[r.weapon].title.toLowerCase():'Empty slot'
    let detail=''
    if(available(item)){
      const o=piece(item),bill=quote(G,book,item),fitted=item===worn
      const extra=slot==='weapon'?'+'+(Math.max(2,o.power*.32)).toFixed(1)+' base damage'+(o.element?' · '+o.element+' affinity':''):
        o.armour+' armor · '+Object.values(inspect(r).kit).filter(id=>piece(id)?.set===o.set).length+'/4 '+sets[o.set].name+' · '+setBonus[o.set]+' at 4'
      const needs=Object.entries(bill.cost).map(([id,n])=>{
        const have=G.count(id)
        return `<span class="${have<n?'short':''}" title="${items[id]?.name}">${pic(id)}${items[id]?.name||id} <b>${have}/${n}</b></span>`
      })
      if(bill.coins)needs.push(`<span class="${G.save.coins<bill.coins?'short':''}"><i class="coin"></i>Coins <b>${G.save.coins}/${bill.coins}</b></span>`)
      const site=bill.station?(bill.here?'At workbench':'Workbench needed'):'By hand'
      const make=!fitted&&!bill.count
      const cost=make?`<div class="ms-cost">${needs.join('')}</div><div class="ms-place">${site}${G.growth.rank('master')?' · Master discount':''}${!bill.here?'<button data-do="benchRoute" data-v="bench" class="ms-link">Map marker</button>':''}</div>`:''
      const holders=party.save.members.filter(m=>gear(m)[slot]===item)
      const move=!on||!make?'':holders.map(m=>button('move',m.id,'Move from '+nameOf(m.id),false,'ms-transfer')).join('')
      const action=fitted?'Equipped':!on?'Recruit to equip':bill.count?'Equip from armory · '+bill.count+' available':bill.reason||'Craft & equip'
      detail=`<div class="ms-description"><strong>${o.name}<small>Tier ${o.tier}</small></strong>
        <p>${extra}</p>${cost}
        ${move}${button(make?'make':'fit',item,action,false,'ms-cta',fitted||!on||!!(make&&bill.reason))}
      </div>`
    }
    return `<div class="ms-slots">${tabs}</div>
      <div class="ms-held"><b>${now}</b>${worn?button('stow',slot,'Stow',false,'ms-link'):''}</div>
      ${types}<div class="ms-items">${options}</div>${detail}
      ${active?`<div class="ms-set">${glyph('star')} ${sets[active].name} · ${setBonus[active]}</div>`:''}
      <div class="ms-hint">Craft a separate copy using your Pack. Swapped and dismissed gear returns to the shared party armory.</div>`
  }
  function panel(r,pic,glyph,tactics){
    const nav=Object.entries(tabs).map(([k,[label,icon]])=>{
      const n=k==='train'?points(student(r)):0
      return button('tab',k,glyph(icon)+label+(n?`<b>${n}</b>`:''),k===tab)
    }).join('')
    const activeName=`<div class="ms-name">${nameOf(r.id)} <small>Level ${level(student(r))}</small></div>`
    return `${activeName}<div class="ms-tabs">${nav}</div><div class="ms-panel ms-${tab}" data-scroll="ms-${tab}">
      ${tab==='orders'?tactics:tab==='train'?tree(r,glyph):armory(r,pic,glyph)}</div>`
  }
  function act(r,k,v){
    if(k!=='reset')confirm=false
    if(k==='tab'&&Object.hasOwn(tabs,v)){
      tab=v
      if(tab==='equip')select(r)
    }
    if(k==='node'&&Object.hasOwn(skills,v))key=v
    if(k==='learn'&&v===key&&school.learn(r,v))return nameOf(r.id)+' learned '+skills[v][0]
    if(k==='refund'&&student(r)?.skills.length)confirm=true
    if(k==='reset'&&confirm){confirm=false;school.reset(r);return 'All skill points refunded'}
    if(k==='slot'&&places.includes(v)){slot=v;select(r)}
    if(k==='kind'&&Object.hasOwn(kinds,v)){
      kind=v;item=piece(gear(r).weapon)?.school===kind?gear(r).weapon:''
    }
    if(k==='inspect'&&available(v))item=v
    if(k==='move'&&school.transfer(+v,r,item))return piece(item).name+' · '+nameOf(+v)+' → '+nameOf(r.id)
    if(k==='stow'&&school.dress(r,v,'stow'))return 'Returned to the party armory'
    if((k==='make'||k==='fit')&&v===item&&available(v)){
      if(!school.dress(r,v,k==='make'))return 'Check your supplies and party gear'
      return nameOf(r.id)+' equipped '+piece(v).name
    }
    return ''
  }
  function recipe(r,target){
    tab='equip';select(r,target)
  }
  function focus(r){select(r,tab==='equip'?item:null)}
  const move=r=>arms[inspect(r).row.weapon].move
  return {act,move,focus,recipe,look,rank,summary,numbers,panel,get tab(){return tab}}
}
