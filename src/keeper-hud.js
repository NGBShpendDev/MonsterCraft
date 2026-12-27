import {calls,callFor,controlNames,approaches} from './outrider.js'
import {pace,paces,calmTime} from './ride-handling.js'
import {skies} from './sky.js'
import {species} from './beasts.js'
import {tames,roles,weakAt} from './pets.js'
import {pending} from './den-care.js'
import {preparation} from './den-guide.js'
import {items} from './items.js'

export function keeperHUD(G,root,glyph){
  const tame=root.querySelector('#tame'),flight=root.querySelector('#flight')
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  tame.innerHTML=`<div class="trust">
    <svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="31" cy="31" r="27"/><circle cx="31" cy="31" r="27" pathLength="100"/></svg>
    <strong></strong></div><div class="cue"><div><small></small><span></span></div>
    <b></b><i><i></i></i><div class="bell-count"><span></span><strong></strong></div>
    <div class="trust-chain"><em></em><span></span></div></div><div class="mood"></div>`
  const cue=tame.querySelector('.cue b'),timer=tame.querySelector('.cue i i')
  const meter=tame.querySelector('circle+circle'),trust=tame.querySelector('strong')
  const name=tame.querySelector('small'),miss=tame.querySelector('span'),icon=tame.querySelector('.mood')
  const beats=tame.querySelector('.bell-count'),beatText=beats.firstChild
  const chain=tame.querySelector('.trust-chain')
  function taming(t){
    tame.hidden=!t
    if(!t)return
    const pct=Math.min(100,Math.floor(t.trust*100))
    const mood=t.lock?'release':t.distance>0?'near':!t.on?'ready':t.mood===2?'wait':t.mood===1?'warn':'calm'
    if(tame.dataset.mood!==mood){
      tame.dataset.mood=mood
      icon.innerHTML=glyph(({near:'paw',warn:'bell',wait:'hand',release:'hand'})[mood]||'heart')
    }
    text(name,t.m.s.name)
    const key=G.input.touch?'Use':G.input.pad?'□':'E'
    const good=t.perfect>0&&!t.hold
    text(cue,({near:'Move closer · '+Math.ceil(t.distance)+' m',ready:'Hold '+key+' to calm',calm:t.hold?'Keep holding '+key:'Hold '+key+' to build trust',release:'Release '+key,warn:good?'Good timing · Wait':t.hold?'Release '+key+' now':'Wait for calm',wait:good?'Good timing · Wait':t.hold?'Let go now':'Wait for calm'})[mood])
    text(miss,good?'+'+Math.round(t.m.boss?4.7:7.9)+'% trust':t.miss?t.miss+' / 3 misses':'Trust')
    text(trust,pct+'%')
    const bonus=t.steady?'Steady +8% · ':''
    text(beatText,bonus+t.precise+' precise')
    text(chain.firstChild,approaches[t.method]?.name||'Steady')
    text(chain.lastChild,t.shield?'Shield ready':(t.chain||0)+' / 2 · Trust shield')
    chain.classList.toggle('protected',!!t.shield)
    text(beats.lastChild,t.lock?'Release':t.on?(Math.ceil(Math.max(0,t.next)*10)/10).toFixed(1)+' s':Math.ceil(17-t.idle)+' s left')
    meter.style.strokeDasharray=pct+' 100'
    timer.style.transform='scaleX('+Math.max(0,Math.min(1,t.on?t.next/t.span:1-t.idle/17))+')'
  }
  flight.innerHTML=`<div class="flight-line">${glyph('wing')}<b></b>
    <span>${glyph('rise')}<strong></strong> m</span>
    <span>${glyph('swift')}<strong></strong> m/s</span></div>
    <small><kbd>Space</kbd> Climb <kbd>F</kbd> <span>Coast</span> <kbd>C</kbd> Dive</small>
    <div class="stride-line"><span></span><i><i></i></i><b></b></div>
    <div class="ride-clock" hidden><div><b></b><span></span></div><i><i></i></i></div>
    <div class="power" hidden><span></span><i><i></i></i></div><div class="talents"></div>
    <section class="saddle-panel">
      <div><label></label><i><i></i></i><output></output></div>
      <footer><span></span><span></span><span></span></footer>
      <p hidden></p>
    </section>`
  const verb=flight.querySelector('small span'),power=flight.querySelector('.power'),charge=power.querySelector('i i'),powerText=power.querySelector('span'),talents=flight.querySelector('.talents')
  const mode=flight.querySelector('b'),[alt,speed]=flight.querySelectorAll('strong')
  const hud=root.querySelector('#hud'),stride=flight.querySelector('.stride-line')
  const trial=flight.querySelector('.ride-clock'),lap=trial.querySelector('b'),clock=trial.querySelector('span'),fill=trial.querySelector('i i')
  const energy=stride.querySelector('i i'),amount=stride.querySelector('b'),verbLine=flight.querySelector('small')
  const altitude=alt.parentNode,symbol=flight.querySelector('.flight-line>.glyph')
  const panel=flight.querySelector('.saddle-panel')
  const callName=panel.querySelector('label'),reserve=panel.querySelector('i i'),readout=panel.querySelector('output')
  const [lock,guard,evade]=panel.querySelectorAll('footer span'),target=panel.querySelector('p')
  function instruments(e){
    const s=e.saddle
    panel.hidden=!s
    if(!s)return
    const [focus,brace,dash,key]=controlNames(G.input),a=calls[callFor(e.q)],foe=G.combat.lock
    const ready=s.charge===100,cool=Math.max(0,2.4-G.t+s.dashAt)
    text(callName,key+' · '+a.name)
    text(readout,ready?'Ready':s.charge+'%')
    reserve.style.transform='scaleX('+s.charge/100+')'
    panel.classList.toggle('full',ready)
    panel.classList.toggle('braced',s.brace)
    text(lock,focus+(foe?' Free':' Lock'))
    text(guard,s.brace?'Bracing':brace+' Brace')
    text(evade,cool?cool.toFixed(1)+' s':dash+' Dash')
    target.hidden=!foe
    if(foe){
      const d=Math.max(0,Math.hypot(foe.pos.x-e.pos.x,foe.pos.z-e.pos.z)-(foe.r||0))
      const reach=e.s.moves[0].range[1]
      text(target,(foe.s?.name||'Target')+' · '+Math.ceil(d)+' m · '+(d<=reach?'In range':'Close in'))
    }
  }
  let ledger,inputMode
  function flying(){
    const e=G.player.mount
    flight.hidden=!e||G.player.dead
    if(flight.hidden)return
    const f=e.motion,winded=G.player.winded&&e.airborne,sky=skies[e.kind]
    ledger??=hud.querySelector('.watch-log')
    const touch=!!flight.closest('.using-touch'),container=touch?hud:ledger
    if(container&&container!==flight.parentNode)container.prepend(flight)
    instruments(e)
    const ride=G.pets.handling.race
    trial.hidden=!ride
    if(ride){
      text(lap,Math.floor(ride.length)+' / '+ride.metres+' m')
      text(clock,ride.started?ride.time.toFixed(1)+' s':'Move to start')
      fill.style.transform='scaleX('+ride.length/ride.metres+')'
    }
    const fraction=Math.max(0,Math.min(1,G.stats.stamina/G.stats.maxStamina))
    energy.style.transform='scaleX('+fraction+')'
    text(amount,Math.round(fraction*100)+'%')
    text(stride.firstChild,e.resting?'Recovering':paces[pace(e.q)][0]+' · Stamina')
    flight.classList.toggle('wind-low',fraction<.25||!!e.resting)
    const input=G.input.touch?'touch':G.input.pad?'pad':'keys'
    if(flight.dataset.mount!==e.kind||input!==inputMode){
      inputMode=input
      const controls=input==='pad'?['×','R1 + R2','R1 + L2']:['Space','F','C']
      verbLine.querySelectorAll('kbd').forEach((k,i)=>text(k,controls[i]))
      altitude.hidden=verbLine.hidden=!e.t.fly
      symbol.innerHTML=glyph(e.t.fly?'wing':e.t.swim?'wave':'paw').replace(/^<svg[^>]*>|<\/svg>$/g,'')
      flight.dataset.mount=e.kind
      flight.style.setProperty('--accent',sky?.ink||'#9ee4ea')
      text(verb,sky?.verb||'Coast')
      const buttons=input==='pad'?['R2','R1 ×','R1 ○','R1 □']:['Click','1','2','3']
      text(talents,G.pets.rideMoves(e).map((a,i)=>buttons[i]+' '+(a.id==='butt'?'Headbutt':a.id)).join('   ·   '))
      power.hidden=!sky||e.kind==='moth'
    }
    if(!e.t.fly){
      text(mode,G.player.falling?'Jumping':e.t.swim&&G.p.y<0?'Swimming':G.player.speed>e.f.ride*1.12?'Sprinting':G.player.speed>1?'Riding':'In saddle')
      text(speed,(G.player.speed||0).toFixed(1))
      flight.classList.remove('tired')
      return
    }
    if(!power.hidden){
      const q=e.charge||0,r=e.kind==='ray'
      const hint=e.kind==='cinder'?(e.spring?'Surging':e.braking?'Release F to surge':'Brake at speed'):
        e.kind==='frost'?(e.updraft?'Rising':q>.22?'F to rise':'Glide for frost'):
        e.kind==='umbra'?(q>=1?'F + direction':'Recovering'):
        e.ignite?'Burning heat':q>(r?.25:.18)?(r?'Space to vault':'F to ignite'):(r?'Skim water':'Dive for heat')
      text(powerText,G.input.pad?hint.replace('Space','×').replace(/\bF\b/,'R1 + R2'):hint)
      charge.style.transform='scaleX('+q+')'
    }
    const label=!e.airborne?'Take off':e.updraft?'Updraft':e.slip?'Slipping':e.braking?'Braking':e.spring?'Surging':e.ignite?'Igniting':e.hover?'Hovering':e.vaultTime?'Vaulting':e.skim?'Skimming':winded?'Resting':e.clearance>45&&G.input.down('jump')?'Ceiling':
      e.vertical>1?'Climbing':e.clearance<3&&e.vertical<0?'Landing':e.vertical<-4?'Diving':G.input.down('vine')&&(!sky||e.kind==='ray')?'Coasting':'Gliding'
    text(mode,label)
    flight.classList.toggle('tired',!!winded)
    text(alt,String(Math.round(e.clearance||0)))
    text(speed,String(Math.round(f?.speed||0)))
  }
  function team(art,esc){
    const host=root.querySelector('#mates'),list=G.pets?.out||[]
    const cards=list.map(e=>{
      const q=e.q,role=roles[tames[q.kind].role]
      const state=e.fallen?'Fallen':e.mounted?'Riding':e.order==='stay'?'Stay':e.target?'Fighting':({guard:'Guard',wild:'Hunt',calm:'Calm'})[G.save.stance]||'Guard'
      const skill=pending(q)>0
      return `<div class="mateh ${e.fallen?'gone':''} ${e.hp/e.max<.3?'hurt':''}" style="--coat:${role.color}">
        ${art.mug(e.kind,q.tint)}<span><b>${esc(q.name)}${skill?glyph('star'):''}</b>
        <small>${state} · ${Math.ceil(Math.max(0,e.hp))} HP</small>
        <i class="thin hpb"><i></i></i></span></div>`
    }).join('')
    const commands=list.length?`<p>${G.player.mount?'':`<kbd>T</kbd>${list.some(p=>p.order==='stay')?'Follow':'Command'}${list.some(p=>G.pets.mountable(p))?'<kbd>U</kbd>Ride':''}`}
      <kbd>O</kbd>${list.some(e=>pending(e.q))?'Skills ready':'Beasts'}</p>`:''
    if(host._h!==cards+commands){host._h=cards+commands;host.innerHTML=host._h}
  }
  function trail(){
    const t=G.pets.trail()
    if(!t||G.tame.m)return ''
    const {kind,near,distance,bait,roost}=t,have=G.count(bait)
    const limit=weakAt(species[kind])*100,shy=tames[kind].shy
    const missing=preparation(G,kind).find(([ok])=>!ok)
    const health=near?Math.max(0,Math.ceil(near.hp/near.max*100)):0
    const where=near?Math.round(distance)+' m · '+(shy?'Approach quietly':health+'% HP · Target '+limit+'%'):
      (roost?Math.round(distance)+' m · ':'')+tames[kind].home
    const hint=missing?(have?missing[1]:'Craft bait · J'):!near?'Find a sighting':G.player.mount?'Dismount first':
      near.wary>G.t?'Wait for calm':!shy&&health>limit?'Weaken first':distance>=19?'Move within 19 m':G.input.pad?'Face it · R1 + ←':'Face it · T'
    const gauge=near&&!shy?`<i class="den-gauge" style="--limit:${limit}%"><i style="width:${health}%"></i></i>`:''
    const focus=G.pets.handling.focus
    const aiming=near&&!missing&&!G.player.mount&&distance<19&&G.pets.ready(near)
    const progress=aiming&&focus.id===near.id?Math.floor(focus.time/calmTime*100):0
    const steady=aiming?`<div class="steady"><span>${progress===100?'Steady · +8% trust':progress?'Hold still · '+progress+'%':'Stand still and face it'}</span><i><i style="width:${progress}%"></i></i></div>`:''
    return `<div class="tame-trail"><b>${glyph('paw')} ${species[kind].name}</b>
      <small>${where}</small>${gauge}<small>${items[bait].name} ×${have} · ${hint}</small>${steady}</div>`
  }
  return {flying,taming,trail,team}
}
