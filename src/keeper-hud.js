import {species} from './beasts.js'
import {tames} from './pets.js'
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
    const key=G.input.pad?'X':'E'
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
    <small><kbd>Space</kbd> Climb <kbd>F</kbd> Coast <kbd>C</kbd> Dive</small>`
  const mode=flight.querySelector('b'),[alt,speed]=flight.querySelectorAll('strong')
  function flying(){
    const e=G.player.mount
    flight.hidden=!e?.t.fly||G.player.dead
    if(flight.hidden)return
    const f=e.motion,winded=G.player.winded&&e.airborne
    const label=!e.airborne?'Take off':winded?'Resting':e.clearance>45&&G.input.down('jump')?'Ceiling':
      e.vertical>1?'Climbing':e.clearance<3&&e.vertical<0?'Landing':e.vertical<-4?'Diving':G.input.down('vine')?'Coasting':'Gliding'
    text(mode,label)
    flight.classList.toggle('tired',!!winded)
    text(alt,String(Math.round(e.clearance||0)))
    text(speed,String(Math.round(f?.speed||0)))
  }
  function trail(){
    const t=G.pets.trail()
    if(!t||G.tame.m)return ''
    const {kind,near,distance,bait}=t,have=G.count(bait)
    const where=near?Math.round(distance)+' m · '+(tames[kind].shy?'No fighting needed':'Tame at '+(near.boss?20:45)+'% health'):tames[kind].home
    return `<div class="tame-trail"><b>${glyph('paw')} ${species[kind].name}</b>
      <small>${where}</small><small>${items[bait].name} ×${have} · O for guide</small></div>`
  }
  return {flying,taming,trail}
}
