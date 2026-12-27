import {approaches,approach,calls,callFor,controlNames} from './outrider.js'
import {fieldSound} from '../ape/foley.js'
import {species} from './beasts.js'
import {tames,roles,hearts} from './pets.js'
import {skies} from './sky.js'
import {supply} from './den-guide.js'
import {pace,paces,events,seconds,practiceRound,warningTime} from './ride-handling.js'

const type=t=>t.fly?'Flight':t.swim?'Amphibious':'Ground'
const title=s=>s.charAt(0).toUpperCase()+s.slice(1)
const status=(G,q)=>{
  if(G.player.mount?.q===q)return 'In saddle'
  if(q.down>0)return 'Recovering'
  if(hearts(q)<2)return Math.ceil(40-q.bond)+' bond needed'
  if(!G.count('saddle'))return 'Needs a saddle'
  const e=G.pets.out.find(o=>o.q===q&&!o.fallen)
  if(G.player.mount)return 'Dismount first'
  if(!e)return 'Call to ride'
  return Math.hypot(e.pos.x-G.p.x,e.pos.z-G.p.z)>14?'Move within 14 m':'Ready'
}
export function ridingBook(G,ui){
  const {sel,esc,glyph,art,portrait,library}=ui
  const pets=G.save.pets.filter(q=>tames[q.kind].ride),mounted=G.player.mount?.q
  const q=pets.find(p=>p.id===sel.ridePet)||mounted||pets.find(p=>G.pets.isOut(p))||pets[0]
  if(!q)return `<div class="den-grid den-start"><section class="nobeasts">
    <small>Riding · First steps</small><h2>Earn the saddle</h2>
    <p>Try a Moss Stag on land or a Moonveil Moth in the air. Both take Sweet Bait.</p>
    <ol><li><b>Bring one home</b>Track a species in the field guide. Calm it by holding and releasing at the bell.</li>
    <li><b>Reach two hearts</b>Feed your companion in the stable and pet it nearby.</li>
    <li><b>Make a saddle</b>One saddle fits every mount. Call your partner and ride within 14 m.</li></ol>
    ${supply(G,ui,'saddle')}</section>
    ${portrait({k:'moth',title:species.moth.name,sub:'First flight',caption:'Hover above the mire and strafe between branches.',
      actions:`<button data-do="denSpecies" data-v="moth">${glyph('wing')} Moth guide</button><button data-do="rideStag" class="den-primary">${glyph('hunt')} ${G.save.tameTrail==='stag'?'Stag guide':'Track Moss Stag'}</button>`})}</div>`
  const rows=pets.map(p=>{
    const t=tames[p.kind],state=status(G,p),on=p===q
    return `<button class="den-row mount-row ${on?'on':''}" data-entry data-inspect data-do="ridePick" data-v="${esc(p.id)}"
      data-flags="${t.fly?'air':t.swim?'water':'land'} ${['Ready','In saddle'].includes(state)?'ready':''}" data-extra="${type(t)}" aria-pressed="${on}">
      ${art.mug(p.kind,p.tint)}<span><b>${esc(p.name)}</b><small>${species[p.kind].name}</small><small>${state}</small></span>${glyph(t.fly?'wing':t.swim?'wave':'paw')}</button>`
  }).join('')
  const list=library(rows,'ride',[['all','All mounts'],['ready','Ready'],['air','Flight'],['water','Amphibious'],['land','Ground']])
  const t=tames[q.kind],z=species[q.kind],state=status(G,q),f=G.pets.stats(q)
  const id=esc(q.id),active=mounted===q,mode=pace(q),trial=G.pets.handling.race
  const swap=!G.save.team.includes(q.id)&&G.save.team.length>=G.pets.slots()&&G.pets.find(G.save.team.at(-1))
  const action=state==='Ready'?`<button class="den-primary" data-do="petRide" data-v="${id}">Ride now</button>`:
    state==='Call to ride'?`<button class="den-primary" data-do="petcall" data-v="${id}">${swap?'Replace '+esc(swap.name):'Call to your side'}</button>`:
    active?'<button class="den-primary" data-do="close">Resume ride</button>':
    state==='Needs a saddle'?'<button class="den-primary" data-do="keeperRecipe" data-v="saddle">Saddle recipe</button>':
    `<button disabled>${state}</button>`
  const flightTip=skies[q.kind]?.power?.replace(/\bF\b/g,G.input.touch?'Coast':G.input.pad?'R1 + R2':'F')
    .replace(/\bSpace\b/g,G.input.touch?'Rise':G.input.pad?'×':'Space')
  const kit=G.pets.rideMoves({s:z}),battle=!!sel.rideBattle
  const shown=kit[sel.rideMove]||kit[0]
  const centre=portrait({move:battle?z.moves.indexOf(shown):0,k:q.kind,tint:q.tint,title:esc(q.name),colour:roles[t.role].color,
    sub:type(t)+' · '+z.name+' · '+state,
    caption:battle?`${shown.id==='butt'?'Headbutt':title(shown.id)} · ${(shown.wind/(1.2+.48*f.haste)).toFixed(2)} s to contact · ${title(shown.shape)}`:flightTip||(t.fly?'Climb, coast and dive. Land before dismounting.':t.swim?'Cross deep water at full pace.':'Sprint on dry ground. Deep water halves your pace.'),
    actions:`<button data-do="denVisit" data-v="${id}">${glyph('heart')} Care</button>${action}`})
  const controls=G.input.touch?['Strike','1','2','3']:G.input.pad?['R2','R1 ×','R1 ○','R1 □']:['Click','1','2','3']
  const moves=kit.map((m,i)=>{
    const effect=m.heal?'Allies +18% · 12 m':title(m.shape)+' · '+m.range[1]+' m'
    const amount=m.heal?'You +22 HP':Math.round(m.dmg*f.pw*(m.shape==='rain' ? .6 : 1))+' damage'
    return `<button class="ride-move" data-do="rideMove" data-v="${i}" aria-pressed="${battle&&shown===m}" title="Preview this move"><kbd>${controls[i]}</kbd>
      <span>${m.id==='butt'?'Headbutt':title(m.id)}<small>${effect}</small></span>
      <span>${amount}<small>${((m.cd||.9)/(1+f.haste)).toFixed(1)} s cooldown</small></span></button>`
  }).join('')
  const [lock,brace,dash,call]=controlNames(G.input)
  const selected=callFor(q)
  const cards=`<h4>Mounted moves <span>Choose a preview</span></h4>
    <div class="ride-moves">${moves}</div>`
  const tactics=`<div class="call-banner">
    <span>${glyph(calls[selected].icon)}</span><div><small>${call} · 100 resolve</small><h3>${calls[selected].name}</h3></div>
    <strong>${active?G.player.mount.saddle.charge+'%':''}</strong></div>
    <nav>${Object.entries(calls).map(([k,a])=>`<button data-do="rideCall" data-p="${id}" data-v="${k}" aria-pressed="${selected===k}">${a.name}</button>`).join('')}</nav>
    <p>${calls[selected].tip} Land hits for 25 resolve each. A perfect brace grants 40.</p>
    ${cards}
    <h4>In the saddle <span>${esc(q.name)}</span></h4>
    <div class="ride-keys">
      <div><kbd>${lock}</kbd><span>Lock a wild target<small>Tracked species stay protected.</small></span></div>
      <div><kbd>${brace}</kbd><span>Brace · 8 stamina per hit<small>Face the attacker. Block 60% or press within 0.24 s before impact to stop the hit.</small></span></div>
      <div><kbd>${dash}</kbd><span>Dash · 18 stamina<small>Choose a direction to evade on land or in flight. Recovers in 2.4 s.</small></span></div>
    </div>`
  const travel=`
    <h4>Saddle <span>${hearts(q)} / 5 hearts</span></h4>
    <div class="ride-speeds">${[['Pace',f.ride*(mode==='trail' ? .62 : 1)],['Sprint',f.ride*1.55]].map(([label,n])=>`<div>${glyph(label==='Pace'?'paw':'swift')}<span><small>${label}</small>${n.toFixed(1)} m/s</span></div>`).join('')}</div>
    <nav>${Object.entries(paces).map(([k,[name]])=>`<button data-do="ridePace" data-p="${id}" data-v="${k}" aria-pressed="${mode===k}">${name}</button>`).join('')}</nav>
    <p>${paces[mode][1]}</p>
    <h4>Time trials <span>Best for ${esc(q.name)}</span></h4>
    <div class="ride-trials">${events.map(n=>`<button data-do="rideTrial" data-p="${id}" data-v="${n}" ${trial||!active&&state!=='Ready'?'disabled':''}>
      ${n} m<small>${seconds(q.rides?.[n])}</small></button>`).join('')}</div>
    ${trial?`<button data-do="rideCancel">Cancel ${trial.metres} m trial</button>`:
      `<small>${active||state==='Ready'?'Choose a distance and move to start. Ride any path.':'Ready a mount to start a trial.'} Only horizontal distance counts. Dismounting ends the run.</small>`}
    ${cards}
    ${G.count('saddle')?'':supply(G,ui,'saddle')}`
  const notes=`<aside class="den-notes ride-notes" data-scroll="ride-${id}-${battle}">
    <nav class="rider-tabs"><button data-do="rideTab" data-v="travel" aria-pressed="${!battle}">${glyph('wing')} Travel</button>
      <button data-do="rideTab" data-v="battle" aria-pressed="${battle}">${glyph('shield')} Battle</button></nav>
    ${battle?tactics:travel}
    </aside>`
  return `<div class="den-grid riding-book" data-scroll="ride-grid-${id}">${list}${centre}${notes}</div>`
}

export function ridingActions(G,sel){
  return {
    ridePick(v){sel.ridePet=v;sel.rideMove=0;sel.view=sel.rideBattle?'attack':null;sel.zoom=1},
    rideTab(v){sel.rideBattle=v==='battle';sel.view=sel.rideBattle?'attack':null},
    rideMove(v){sel.rideMove=+v;sel.view='attack';sel.rideBattle=true},
    rideCall(v,b){
      const q=G.pets.find(b.dataset.p)
      if(!q||!tames[q.kind].ride||!Object.hasOwn(calls,v))return
      q.call=v;G.persist()
    },
    tameMethod(v){
      if(!Object.hasOwn(approaches,v)||G.tame.m)return
      G.save.tameMethod=v;G.persist()
    },
    ridePace(v,b){
      const q=G.pets.find(b.dataset.p)
      if(!q||!tames[q.kind].ride||!Object.hasOwn(paces,v))return
      q.pace=v;sel.ridePet=q.id;G.persist()
    },
    rideCancel(){G.pets.handling.cancel()},
    rideTrial(v,b){
      const q=G.pets.find(b.dataset.p)
      if(!q||!events.includes(+v)||G.pets.handling.race)return
      if(!G.player.mount)G.pets.ride(q)
      if(G.player.mount?.q===q&&G.pets.handling.start(+v))G.ui.close()
    }
  }
}

export function drill(G,k){
  const method=approach(G.save)
  const span=warningTime(tames[k],species[k].boss)*approaches[method].span
  return `<div class="tame-method">
    <nav aria-label="Taming approach">${Object.entries(approaches).map(([v,a])=>`<button data-do="tameMethod" data-v="${v}" aria-pressed="${v===method}" ${G.tame.m?'disabled':''}>${a.name}</button>`).join('')}</nav>
    <small>${approaches[method].note} Two precise releases protect against a miss.</small></div>
    <details class="bell-drill" data-span="${span}"><summary>Practice the bell <span>${span.toFixed(2)} s</span></summary>
    <p>Hold the button, release on the cue and wait for the next round. Three tries, no bait needed.</p>
    <button class="bell-key" type="button"><b>Hold to begin</b><span>0 / 3</span><i></i></button>
    <small role="status">Follow the same rhythm in the wild.</small></details>`
}
export function mountDrill(menu){
  const panel=menu.querySelector('.bell-drill')
  if(!panel)return
  const key=panel.querySelector('.bell-key'),bar=key.querySelector('i'),score=key.querySelector('span')
  const title=key.querySelector('b'),note=panel.querySelector('small')
  // A key press can arrive before the browser dispatches the details toggle.
  const reset=()=>practiceRound(+panel.dataset.span)
  let game=reset(),frame,time
  const update=now=>{
    if(!panel.isConnected||!panel.open||menu.hidden)return
    const {phase,remaining,round,score:total,held}=game.tick((now-time)/1000)
    time=now
    if(key.dataset.phase!==phase){
      key.dataset.phase=phase
      if(phase==='bell')fieldSound('alarm',0,.7)
      title.textContent=({ready:'Hold to begin',hold:'Keep holding',bell:'Release now',perfect:'Perfect release',miss:'Missed the bell',done:'Try again'})[phase]
      score.textContent=total+' / 3'
      note.textContent=phase==='done'?'Finished · '+total+' precise releases':phase==='miss'?(held?'Release sooner next time.':'Wait for the release cue.'):'Round '+Math.min(3,round+1)+' of 3 · Practice only'
    }
    bar.style.transform='scaleX('+remaining+')'
    frame=requestAnimationFrame(update)
  }
  panel.ontoggle=()=>{
    cancelAnimationFrame(frame)
    if(!panel.open){game=reset();delete key.dataset.phase;return}
    time=performance.now()
    update(time)
  }
  key.onpointerdown=e=>{if(e.isPrimary&&e.button===0){key.setPointerCapture(e.pointerId);game.press()}}
  key.onlostpointercapture=key.onpointerup=key.onpointercancel=key.onblur=()=>game.release()
  key.onkeydown=key.onkeyup=e=>{
    if(!['Space','Enter'].includes(e.code))return
    e.preventDefault();e.stopPropagation()
    if(!e.repeat)game[e.type==='keydown'?'press':'release']()
  }
  key.onclick=e=>{if(!e.detail)game[game.tick(0).held?'release':'press']()}
}
