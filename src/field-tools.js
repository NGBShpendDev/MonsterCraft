import {gear,slots,weapons,items,vests,ammo,schoolOf} from './items.js'
import {equipmentStats} from './loadout.js'
import {height} from './world.js'
import {sound} from '../ape/foley.js'

export function kitIssue(G){
  const p=G.player
  if(G.combat.action||G.combat.drawing||p.dead||p.busy()||p.guarding||p.falling||G.build.active||G.talking||G.net.reconnecting)
    return 'Finish your current action first'
  if(G.danger||G.t-(p.lastHurt??-99)<5)return 'Wait until you are safe to switch kits'
}

// A preset stores preferences only. Ownership, ammunition, active buffs,
// inventory quantities and skill cooldowns always come from the living save.
export function createFieldTools(G,menu,pic,glyph){
  const s=G.save,slotsByKey=s.outfits??={}
  let replace=0
  const snapshot=()=>({
    hand:s.hand,weapon:s.weapon,bow:s.bow||null,vest:s.vest,gear:{...s.gear},
    showArmour:!!s.showArmour,arrow:s.arrow,quick:s.quick,snack:s.snack
  })
  function available(a){
    return a&&['magic','melee','bow'].includes(a.hand)&&weapons[a.weapon]&&s.arms.includes(a.weapon)
      &&(!a.bow&&a.hand!=='bow'||weapons[a.bow]?.school==='bow'&&s.arms.includes(a.bow))
      &&a.gear&&Object.entries(a.gear).every(([k,id])=>slots.includes(k)&&gear[id]?.slot===k&&s.owned.includes(id))
      &&s.vests.includes(a.vest)&&Object.hasOwn(vests,a.vest)
  }
  function equip(n){
    const a=slotsByKey[n]
    if(!available(a))return G.hud.toast('Save a kit in Pack first')
    const issue=kitIssue(G)
    if(issue)return G.hud.toast(issue)
    G.combat.reset()
    Object.assign(s,{hand:a.hand,weapon:a.weapon,bow:a.bow,gear:{...a.gear},vest:a.vest,showArmour:!!a.showArmour})
    if(ammo.includes(a.arrow))s.arrow=a.arrow
    if(items[a.quick]?.kind==='potion')s.quick=a.quick
    s.snack=items[a.snack]?.kind==='food'?a.snack:undefined
    G.refresh()
    for(const k of ['health','stamina','mana'])G.stats[k]=Math.min(G.stats[k],G.stats['max'+k[0].toUpperCase()+k.slice(1)])
    G.hud.school();G.net.look();G.persist();sound('take')
    G.hud.toast('Kit '+n+' equipped'+(s.hand==='bow'&&!ammo.some(k=>G.count(k))?' · Empty quiver':''))
    replace=0
    return true
  }
  function kits(){
    const card=n=>{
      const a=slotsByKey[n],ok=available(a),w=ok?weapons[a.hand==='bow'?a.bow:a.weapon]:null
      const stats=ok&&equipmentStats(s,k=>G.growth.rank(k),a.gear).stats
      return `<section class="kit-card">
        <small>Kit 0${n-5} &nbsp; <kbd>${n}</kbd></small>
        ${ok?`<h3>${a.hand==='magic'?'Spellcasting':w.name}</h3>
        <p>${schoolOf(a)} · ${vests[a.vest][0]}</p>
        <div class="kit-items">${slots.map(k=>a.gear[k]?pic(a.gear[k]):'<span>'+glyph('shield')+'</span>').join('')}</div>
        <p>${stats.armour} armour &nbsp; · &nbsp; ${stats.maxHealth} HP &nbsp; · &nbsp; ${stats.maxMana} MP</p>
        <p>${items[a.quick]?.name||'Auto potion'} · ${items[a.snack]?.name||'Auto food'}</p>`:
        `<h3>${a?'Missing equipment':'Empty kit'}</h3><p>Equip your preferred weapons, armour and supplies in Pack, then save them here.</p>`}
        <div>${ok?`<button class="big" data-do="kitEquip" data-v="${n}">Equip</button>`:''}
        <button data-do="kitSave" data-v="${n}">${!a?'Save current kit':replace===n?'Confirm overwrite':'Replace'}</button></div>
        </section>`
    }
    return `<section class="kit-book"><div><button data-do="page" data-v="bag">‹ Pack</button><h2>Equipment kits</h2></div>
      <p>Use 6, 7 or 8 on foot when safe. Each kit remembers weapons, armour, vest and belt choices.</p>
      <div class="kit-cards">${[6,7,8].map(card).join('')}</div></section>`
  }
  function save(n){
    if(![6,7,8].includes(n))return
    if(slotsByKey[n]&&replace!==n){replace=n;return}
    slotsByKey[n]=snapshot();replace=0;G.persist();G.hud.toast('Saved to key '+n)
  }

  // Photo mode borrows the paused solo camera without touching the simulation,
  // time of day, weather, player orientation or settings.
  let shot=null
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
  const defaults=()=>({yaw:0,pitch:12,distance:5,lift:0,fov:50,exposure:0,clock:-1,grid:false})
  function photo(){
    if(G.net.code||G.net.online)return '<p>Photo mode is available in solo worlds.</p>'
    const c=G.camera
    if(!shot)shot={...defaults(),position:c.position.clone(),rotation:c.quaternion.clone(),originalFov:c.fov,visible:G.hero.root.visible}
    const slider=(k,title,min,max,step=1)=>`<label>${title}<input type="range" data-lens="${k}" min="${min}" max="${max}" step="${step}" value="${shot[k]}"><output>${shot[k]}</output></label>`
    return `<div id="finder" class="${shot.grid?'thirds':''}" aria-label="Drag to orbit your hunter"></div>
    <section class="lens"><small>Solo &nbsp; / &nbsp; Paused</small><h2>Photo mode</h2>
      <p>Drag the scene to orbit. Scroll to zoom.</p>
      ${slider('yaw','Orbit',-180,180)}${slider('pitch','Tilt',-50,75)}
      ${slider('distance','Distance',1.4,18,.1)}${slider('lift','Height',-1,5,.1)}
      ${slider('fov','Lens',22,85)}${slider('exposure','Light',-2,2,.1)}
      <label>Sky<select data-lens="clock">${[[-1,'Current'],[.245,'Dawn'],[.5,'Noon'],[.74,'Dusk'],[.93,'Moonlight']].map(([v,t])=>`<option value="${v}" ${v===shot.clock?'selected':''}>${t}</option>`).join('')}</select></label>
      <div><button data-do="gridLines" aria-pressed="${shot.grid}">Grid</button><button data-do="resetLens">Reset</button></div>
      <button class="big" data-do="capture">Save PNG</button>
      <button data-do="close">Resume &nbsp; Esc</button>
    </section>`
  }
  function frame(){
    if(!shot)return
    const c=G.camera,d=shot.distance,a=G.player.yaw+shot.yaw*Math.PI/180,b=shot.pitch*Math.PI/180
    const target=G.p.clone();target.y+=1.1+shot.lift
    c.position.set(-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(d).add(target)
    c.position.y=Math.max(c.position.y,height(c.position.x,c.position.z)+.22)
    c.lookAt(target)
    if(c.fov!==shot.fov){c.fov=shot.fov;c.updateProjectionMatrix()}
    G.hero.root.visible=true
  }
  function leave(page){
    if(page!=='kits')replace=0
    if(!shot||page==='photo')return
    const c=G.camera
    c.position.copy(shot.position);c.quaternion.copy(shot.rotation);c.fov=shot.originalFov;c.updateProjectionMatrix()
    G.hero.root.visible=shot.visible;shot=null
  }
  function capture(){
    if(!shot)return
    G.draw(0)
    document.querySelector('#view').toBlob(blob=>{
      if(!blob)return G.hud.toast('Could not save the photo')
      const a=document.createElement('a');a.download='Mirewild-'+Date.now()+'.png';a.href=URL.createObjectURL(blob)
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    },'image/png')
  }
  function lens(k,value){
    const input=menu.querySelector('[data-lens="'+k+'"]')
    if(!shot||!input)return
    input.value=value;shot[k]=Number(input.value)
    if(input.nextElementSibling)input.nextElementSibling.textContent=input.value
  }
  menu.addEventListener('input',e=>{if(e.target.dataset.lens)lens(e.target.dataset.lens,e.target.value)})
  menu.addEventListener('pointerdown',e=>{if(e.target.id==='finder')e.target.setPointerCapture(e.pointerId)})
  menu.addEventListener('pointermove',e=>{
    if(!shot||e.target.id!=='finder'||!e.target.hasPointerCapture(e.pointerId))return
    lens('yaw',((shot.yaw+e.movementX*.45+540)%360)-180);lens('pitch',clamp(shot.pitch+e.movementY*.32,-50,75))
  })
  menu.addEventListener('wheel',e=>{
    if(!shot||e.target.id!=='finder')return
    e.preventDefault();lens('distance',shot.distance+Math.sign(e.deltaY)*.5)
  },{passive:false})
  return {kits,photo,equip,leave,frame,get shot(){return shot},acts:{
    kitSave:n=>save(+n),kitEquip:n=>{if(equip(+n))G.ui.close()},
    capture,gridLines(){shot.grid=!shot.grid},resetLens(){Object.assign(shot,defaults())}
  }}
}
