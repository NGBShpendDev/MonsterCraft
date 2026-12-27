import {Vector3} from 'three'
import {volunteers,limit,recruit,jobs,tactics,arms,nameOf,validId} from './party-rules.js'
import {academy} from './party-school.js'
import {level,points} from './party-training.js'
import {piece} from './party-equipment.js'
import {gardenSite} from './garden-rules.js'

const orders={follow:['Follow','Resume jobs and tactics'],hold:['Hold','Stay here and defend in reach'],focus:['Focus','Attack the target ahead'],rally:['Rally','Fall back and stop fighting']}
const formations={close:'Close',wide:'Wide',trail:'Single file'}
const icons={gather:'leaf',farm:'sun',scout:'map',escort:'shield',assist:'blade',guard:'shield',hunt:'hunt',peace:'hand',
  follow:'swift',hold:'wall',focus:'hunt',rally:'return'}
const button=(k,v,text,selected=false,cls='',disabled=false,title='')=>
  `<button class="${cls}" data-do="traveler" data-k="${k}" data-v="${v}" ${selected?'aria-pressed="true"':''} ${disabled?'disabled':''} ${title?'title="'+title+'"':''}>${text}</button>`
const health=r=>`<span class="way-life"><i style="width:${Math.ceil(r.hp)}%"></i></span>`
export function partyMenu(G,party){
  const {members}=party.save
  const desk=academy(G,party,button),drafts=new Map()
  let id=members[0]?.id||volunteers[0][0],note='',next=0,last=''
  const hud=document.createElement('div')
  hud.id='way-team';document.querySelector('#mates').before(hud)
  const point=new Vector3(),tags=[]
  // Avoid persistent labels over the scenery. Check names after giving an
  // order, hold the field overview to see them, or locate a fallen Meeb.
  function labels(){
    if(!tags.length&&!party.group.length)return
    for(let i=0;i<Math.max(tags.length,party.group.length);i++){
      const a=party.group[i],r=a?.row
      if(!tags[i]){
        const tag=tags[i]=document.createElement('span')
        tag.className='way-tag';document.querySelector('#hud').append(tag)
      }
      const tag=tags[i]
      tag.hidden=true
      if(!a||a.hidden||!a.hero?.root.visible||G.ui.modal||G.player.dead||G.field?.shot)continue
      if(r.hp>0&&a.showUntil<G.t&&!G.input.down('stats')&&a.hit<=0)continue
      point.copy(a.pos);point.y+=r.hp?2.26:1.25;point.project(G.camera)
      if(point.z>1||point.z<0||Math.abs(point.x)>.92||Math.abs(point.y)>.86)continue
      const text=nameOf(r.id)+(r.hp?'':' · E to help')
      if(tag.textContent!==text)tag.textContent=text
      tag.classList.toggle('fallen',!r.hp)
      tag.style.left=(point.x+1)*50+'%';tag.style.top=(1-point.y)*50+'%'
      tag.hidden=false
    }
  }
  const row=()=>{
    if(party.member(id))return party.member(id)
    if(!drafts.has(id))drafts.set(id,recruit(id))
    return drafts.get(id)
  }
  function page(pic,glyph){
    const r=row(),kit=arms[r.weapon],onTeam=party.member(id),busy=party.busy(id),full=members.length===limit
    const available=[...new Set([...volunteers.map(([v])=>v),...Object.keys(party.school.book.profiles).map(Number)])].filter(v=>!party.member(v))
    const weapon=piece(party.school.equipment(id).weapon)
    const cards=members.map((m,i)=>button('select',m.id,
      `<span class="way-number">${desk.rank(m)}</span>${pic('arm-'+(party.school.equipment(m.id).weapon||m.weapon))}<span><b>${nameOf(m.id)}</b><small>${party.busy(m.id)||jobs[m.job][0]+' · '+tactics[m.stance][0]}</small>${health(m)}</span>`,
      id===m.id,'way-card')).join('')
    const empty=Array.from({length:limit-members.length},(_,i)=>{
      const v=available.filter(n=>!party.busy(n))[i]
      return button('select',v,`<span class="way-number">0${members.length+i+1}</span><em>＋</em> Open slot`,false,'way-card empty',!v)
    }).join('')
    const roster=available.map(n=>button('select',n,`<b>${nameOf(n)}</b><small>${party.busy(n)||(party.school.profile(n)?'Lv '+level(party.school.profile(n))+' · ':'')+'#'+n}</small>`,n===id)).join('')
    const choices=(k,opts,value)=>Object.entries(opts).map(([v,[title,tip]])=>button(k,v,glyph(icons[v])+title,value===v,'',false,tip)).join('')
    const weapons=Object.entries(arms).map(([v,o])=>button('weapon',v,pic('arm-'+v)+o.title,r.weapon===v&&!weapon)).join('')
    const formation=Object.entries(formations).map(([v,label])=>button('formation',v,label,party.save.formation===v)).join('')
    const commands=Object.entries(orders).map(([v,[title,tip]])=>button('command',v,glyph(icons[v])+title,party.order===v,'',!party.group.length,tip)).join('')
    const action=onTeam?button('leave',id,r.hp||busy?'Dismiss from party':'Revive before dismissing',false,'way-out',!r.hp&&!busy):
      button('join',id,busy||(full?'Party full · dismiss a member':'Recruit '+nameOf(id)),false,'big',!!busy||full)
    return `<div class="way-page ms-page">
      <div class="way-layout">
        <section class="way-roll" data-scroll="way-roll">
          <h2>Traveling party <small>${members.length} / 3</small></h2>
          <div class="way-slots">${cards}${empty}</div>
          <div class="way-label">Available Meebs</div>
          <div class="way-list">${roster}</div>
          <div class="way-lookup"><input id="way-id" type="text" inputmode="numeric" maxlength="5" aria-label="Meebit number from 1 to 20000" placeholder="Meebit #1–20000">${button('find',0,'Find')}</div>
          ${!full?button('fill',0,'Fill open slots',false,'way-fill'):''}
        </section>
        <section class="way-stage">
          <div class="way-title"><small>${onTeam?'Party member':'Volunteer'} · #${id}</small><h2>${nameOf(id)}</h2></div>
          ${desk.summary(r)}
          <canvas aria-label="Armed companion preview"></canvas>
          <div class="way-turn">${button('turn',-1,'‹',false,'',false,'Turn left')}<span class="turn-label">${desk.move(r)}</span>${button('turn',1,'›',false,'',false,'Turn right')}</div>
          ${desk.numbers(r)}
          ${action}
        </section>
        <section class="way-plan">
          ${desk.panel(r,pic,glyph,`<div class="way-label">Starter kit <small>${weapon?'Switch to stow '+weapon.name:'Free to switch'}</small></div>
          <div class="way-arms">${weapons}</div>
          <p><strong>${kit.title} · ${kit.range} m</strong> &nbsp;${kit.hint}</p>
          <div class="way-label">Field job ${r.job==='farm'?button('garden',0,'Mark Honeybell'):''}</div>
          <div class="way-picks">${choices('job',jobs,r.job)}</div>
          <p>${jobs[r.job][1]}</p>
          <div class="way-label">Combat stance</div>
          <div class="way-picks">${choices('stance',tactics,r.stance)}</div>
          <p>${tactics[r.stance][1]}</p>`)}
        </section>
      </div>
      <div class="way-orders">
        <div><div class="way-label">Formation</div><div class="way-line">${formation}</div></div>
        <div><div class="way-label">Party orders <small>0 Rally / resume &nbsp; − Focus &nbsp; = Hold</small></div><div class="way-line">${commands}</div></div>
      </div>
      <div class="way-note" role="status">${note||(members.length?orders[party.order][1]+' · Hold E near a fallen Meeb to revive them.':'Select a Meeb and choose Recruit, or fill all three slots at once.')}</div>
    </div>`
  }
  function act(k,v){
    const r=row()
    note=desk.act(r,k,v)
    if(k==='select'&&validId(+v))id=+v
    if(k==='find'){
      const input=document.querySelector('#way-id').value.trim()
      if(!/^\d{1,5}$/.test(input)||!validId(+input))note='Enter a number from 1 to 20,000.'
      else id=+input
    }
    if(k==='join'&&party.add(r))note=nameOf(id)+' joined your party.'
    if(k==='leave'&&party.release(id)){drafts.set(id,{...r,hp:100,rest:0});note='Training saved · Gear returned to the armory'}
    if(k==='fill'){
      for(const [n] of volunteers)party.add(drafts.get(n)||recruit(n))
      if(members.length)id=members[0].id
      note=members.length+' of 3 slots filled.'
    }
    if(k==='turn')G.portraits.rotateHunter(+v*Math.PI/3)
    if(k==='formation'&&Object.hasOwn(formations,v)){party.save.formation=v;G.persist()}
    if(['weapon','stance','job'].includes(k))party.change(r,k,v)
    if(k==='command')note=party.command(v)
    if(k==='garden'){G.marker={...gardenSite};G.persist();note='Honeybell marked on the map · east of camp'}
    if(['select','fill','join','leave','find'].includes(k))desk.focus(row())
    if(k==='weapon')note='Starter '+arms[v].title.toLowerCase()+' equipped'
    if(['select','tab','fill','join','find'].includes(k)&&matchMedia('(max-width:830px)').matches){
      requestAnimationFrame(()=>document.querySelector(k==='tab'||desk.tab!=='orders'?'.way-plan':'.way-stage')?.scrollIntoView({block:'start'}))
    }
    next=0;refresh()
  }
  function preview(dt,menu){
    const canvas=menu.querySelector('.way-stage canvas')
    if(canvas)G.portraits.outfit(dt,canvas,desk.look(row()),G.save.settings.calm)
  }
  function refresh(){
    labels()
    if(next>G.t)return
    next=G.t+.2
    const html=members.length?`<div><b>9 · Party</b><small>${orders[party.order][0]} · 0 ${party.order==='rally'?'Resume':'Rally'}</small></div>`+
      members.map(r=>{
        const a=party.group.find(a=>a.row===r)
        const p=party.school.profile(r.id),recent=a&&a.xpUntil>G.t
        return `<div class="${r.hp<30?'hurt':''}"><b><em>${level(p)}${points(p)?'⁺':''}</em> ${nameOf(r.id)}</b>${health(r)}<small>${a?(a.hidden?'Waiting':recent&&r.hp?'+'+a.gain+' XP':a.state):party.busy(r.id)}</small></div>`
      }).join(''):''
    if(last!==html){hud.innerHTML=last=html}
  }
  function inspectRecipe(target){
    if(!piece(target))return
    if(!party.member(id)&&members.length)id=members[0].id
    desk.recipe(row(),target)
    note='Choose a Meeb, then craft a party copy'
  }
  return {page,act,preview,refresh,inspectRecipe}
}
