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
    <b></b><i><i></i></i></div><div class="mood"></div>`
  const cue=tame.querySelector('.cue b'),timer=tame.querySelector('.cue i i')
  const meter=tame.querySelector('circle+circle'),trust=tame.querySelector('strong')
  const name=tame.querySelector('small'),miss=tame.querySelector('span'),icon=tame.querySelector('.mood')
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
    meter.style.strokeDasharray=pct+' 100'
    timer.style.transform='scaleX('+Math.max(0,Math.min(1,t.on?t.next/t.span:1-t.idle/17))+')'
  }
  flight.innerHTML=`<div class="flight-line">${glyph('wing')}<b></b>
    <span>${glyph('rise')}<strong></strong> m</span>
    <span>${glyph('swift')}<strong></strong> m/s</span></div>
    <small><kbd>Space</kbd> Climb <kbd>F</kbd> <span>Coast</span> <kbd>C</kbd> Dive</small>
    <div class="power" hidden><span></span><i><i></i></i></div><div class="talents"></div>`
  const verb=flight.querySelector('small span'),power=flight.querySelector('.power'),charge=power.querySelector('i i'),powerText=power.querySelector('span'),talents=flight.querySelector('.talents')
  const mode=flight.querySelector('b'),[alt,speed]=flight.querySelectorAll('strong')
  function flying(){
    const e=G.player.mount
    flight.hidden=!e?.t.fly||G.player.dead
    if(flight.hidden)return
    const f=e.motion,winded=G.player.winded&&e.airborne,sky=skies[e.kind]
    if(flight.dataset.mount!==e.kind){
      flight.dataset.mount=e.kind
      flight.style.setProperty('--accent',sky?.ink||'#9ee4ea')
      text(verb,sky?.verb||'Coast')
      text(talents,G.pets.rideMoves(e).map((a,i)=>(i||'Click')+' '+a.id).join('   ·   '))
      power.hidden=!sky||e.kind==='moth'
    }
    if(!power.hidden){
      const q=e.charge||0,r=e.kind==='ray'
      const hint=e.kind==='cinder'?(e.spring?'Surging':e.braking?'Release F to surge':'Brake at speed'):
        e.kind==='frost'?(e.updraft?'Rising':q>.22?'F to rise':'Glide for frost'):
        e.kind==='umbra'?(q>=1?'F + direction':'Recovering'):
        e.ignite?'Burning heat':q>(r?.25:.18)?(r?'Space to vault':'F to ignite'):(r?'Skim water':'Dive for heat')
      text(powerText,hint)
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
      near.wary>G.t?'Wait for calm':!shy&&health>limit?'Weaken first':distance>=19?'Move within 19 m':'Face it · T'
    const gauge=near&&!shy?`<i class="den-gauge" style="--limit:${limit}%"><i style="width:${health}%"></i></i>`:''
    return `<div class="tame-trail"><b>${glyph('paw')} ${species[kind].name}</b>
      <small>${where}</small>${gauge}<small>${items[bait].name} ×${have} · ${hint}</small></div>`
  }
  return {flying,taming,trail,team}
}
