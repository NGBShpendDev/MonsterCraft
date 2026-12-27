import {table,seat,start,order,step,drill,roles,ready,limit,hold,tools,pieces} from './siege-rules.js'
import {battlefield} from './siege-view.js'
import {sound} from '../ape/foley.js'
const descriptions={
  captain:'Tap ground to march or an enemy to focus fire. Your captain fights nearby enemies automatically.',
  ram:'Rolls to the flag, smashing walls. Deals double damage to gates.',
  sling:'Hurls stones over walls every 4.3s. Order your captain to focus a target. Minimum range 2½ tiles.',
  sapper:'A fast runner with an explosive charge. Blasts the first barrier in its path.',
  flare:'Set a target area ablaze. Slows troops and burns enemies for 2½ seconds.',
  wall:'Block a tile with stout timber. Leave a route for your captain.',
  tower:'Automatic heavy bolts. Aim with your captain’s focus order. Four towers maximum.',
  spikes:'A spiked snare that breaks on contact, damaging and slowing a group.',
  fix:'Restore 70 health to a damaged defense or rebuild an unoccupied ruin.',
  oil:'Douse the approach in pitch. Burns and slows enemies for four seconds.'
}
const paths={
  captain:'M12 2 21 6v6q-1 6-9 10-8-4-9-10V6zM8 10l4 4 4-4',
  ram:'M2 12l4-7h11l5 7H2m3 0v6m12-6v6M2 16h20m-2-2 2 2-2 2M8 20h7',
  sling:'M3 20h17M7 19l5-12 5 12M2 3l18 9m-2-1v4h4v-3l-4-2M2 3q1 6 6 2',
  sapper:'M14 6a8 8 0 1 1-6 0l1-3h5zM14 4q5 1 4-2m2 2 2 1M6 13q0-3 3-4',
  tower:'M2 3h4v4h4V3h4v4h4V3h4v8H2zM6 12 5 21h14l-1-9M12 14v4',
  wall:'M3 20V9l3-5 3 5v11m0-12 3-5 3 5v12m0-11 3-5 3 5v11M2 11h20M2 17h20',
  spikes:'M2 20 5 7l3 13 4-17 4 17 3-13 3 13z',
  fix:'M5 18l10-10 3 3L8 21zM9 6l5-4 8 8-4 4M15 8 10 4 3 10',
  fire:'M12 2C9 9 19 7 18 12l2-2c5 16-23 16-15-1l2 3zM12 13q-5 7 0 8 5-1 0-8',
  swords:'M3 3l5 1 13 16m0-5-6 6M21 3l-5 1-6 7m-2 3-6 7m1-6 6 6',
  turn:'M4 9a8 8 0 1 1 0 6M4 3v6h6',top:'M2 8l10-5 10 5-10 5zM2 13l10 5 10-5M2 17l10 5 10-5'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(paths[k]||paths.fire)+'"/></svg>'
const time=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')

export function createSiege(G){
  const dialog=document.createElement('dialog')
  dialog.id='siege-table'
  dialog.setAttribute('aria-label','Castle Wars siege table')
  document.body.append(dialog)
  dialog.innerHTML=`
    <header><div class="st-title">${icon('tower')}<div><small>Castle Wars</small><h1>Siege table</h1></div></div>
      <div class="st-clock"><b></b><div><i></i></div></div>
      <div class="st-nav"><button data-action="turn" title="Rotate the board" aria-label="Rotate the board">${icon('turn')}</button>
      <button data-action="angle" title="Change elevation" aria-label="Change elevation">${icon('top')}</button>
      <button data-action="exit">Leave</button></div></header>
    <div class="st-field" aria-label="Siege battlefield"></div>
    <section class="st-side"></section>
    <footer><span></span><strong role="status"></strong></footer>`
  const q=s=>dialog.querySelector(s),side=q('section'),field=q('.st-field')
  const online=()=>!!G.net.code
  let view,state,remote,flag,me,key='captain',frame,prev,carry,id='',lastNotice=0,confirm=0,lastSound=0
  const mine=()=>state?.roster.find(p=>p.pid===G.net.pid)
  const live=()=>state?.phase==='ready'||state?.phase==='fight'
  const source=()=>table([...G.build.list.values()],flag)
  const nearest=()=>[...G.build.list.values()].filter(p=>p.k==='standard'||p.k==='nightfire')
    .sort((a,b)=>Math.hypot(a.x-G.p.x,a.z-G.p.z)-Math.hypot(b.x-G.p.x,b.z-G.p.z))[0]?.id
  function notify(str){
    q('footer strong').textContent=str;lastNotice=performance.now()
  }
  function dismiss(){
    if(!dialog.open)return
    cancelAnimationFrame(frame)
    if(online())G.net.send('siegeTable',{action:'leave'})
    dialog.close()
    state=me=null
  }
  function open(){
    if(dialog.open||!G.playing||G.player.dead||G.net.reconnecting||G.talking)return
    if(G.build.war.active)return G.hud.toast('Finish the current wave battle first.')
    flag=nearest()
    if(G.build.active)G.build.toggle(false)
    G.ui.page=null;G.ui.modal=true
    document.querySelector('#menu').hidden=true
    document.querySelector('#hud').classList.add('dim')
    G.input.free();G.input.clear();G.combat.cancel()
    state=online()&&remote||source()
    prev=performance.now();carry=confirm=lastSound=0
    id='';key='captain'
    dialog.showModal()
    try{view??=battlefield(G,field)}
    catch(e){
      G.ui.close();G.hud.toast('The siege table needs an available WebGL context.')
      console.warn('Siege table',e);return
    }
    view.clear()
    noticeDefault()
    render(prev)
  }
  function receive(m){
    if(m.error){if(dialog.open)notify(m.error);return}
    const before=remote
    remote=m.state
    if(!dialog.open){
      if(remote?.roster.some(p=>p.pid===G.net.pid)){
        G.net.send('siegeTable',{action:'leave'});return
      }
      if(remote?.phase==='lobby'&&before?.phase!=='lobby')G.hud.toast('Castle siege open · Shift+B to choose a side')
      return
    }
    state=remote||source()
    if(before?.phase==='over'&&remote?.phase==='lobby')key='captain'
  }
  function send(action,args={}){
    if(online())return G.net.send('siegeTable',{action,flag,...args})
    if(action==='seat'){
      state=source()
      seat(state,G.net.pid,G.save.name,args.team)
      seat(state,0,'Marsh Marshal',1-args.team)
      start(state,G.net.pid)
      carry=lastSound=0;key='captain'
    }
    if(action==='order')return order(state,G.net.pid,args)
  }
  const actionButton=(k,title,sub)=>`<button data-action="${k}">${icon(k==='attack'?'swords':'captain')}<span>${title}<small>${sub}</small></span></button>`
  function lobby(){
    const multiplayer=online(),mineFirst=state.roster[0]===me
    const count=state.units.length
    return `<small>${multiplayer?'World '+G.net.code+' · PvP':'Solo · Training'}</small>
      <h2>Choose a side</h2>
      <p>${multiplayer?'Up to two commanders per side. The first to enlist starts the match.':'Face the Marsh Marshal in a practice battle. Host or join a shared world to fight friends.'}</p>
      <div class="st-fort"><span>${icon('tower')}${state.custom?'Nearest standard':'Marsh keep'} · ${count}</span>
      ${!state.roster.length&&nearest()?'<button data-action="fort">Switch</button>':''}</div>
      ${actionButton('attack','Raiders','Breach and take the flag')}${actionButton('defend','Wardens','Hold for 2½ minutes')}
      ${multiplayer?`<div class="st-roster"></div><button class="st-start" data-action="start" ${!me||!mineFirst||!state.roster.some(p=>p.team!==me.team)?'disabled':''}>${me&&!mineFirst?'Waiting for leader':!me?'Enlist to join':!state.roster.some(p=>p.team!==me.team)?'Awaiting opponent':'Start siege'}</button>`:''}
      <p class="st-fine">Fort defenses are copied onto the board. Your buildings and supplies stay intact.${multiplayer?' Find a safe spot first. The world stays live.':''}</p>`
  }
  function rebuild(){
    const signature=[state.phase,state.custom,state.units.filter(u=>u.original).length,...state.roster.map(a=>a.pid+'-'+a.team)].join('.')
    if(signature===id)return
    id=signature
    side.className='st-side '+state.phase
    if(state.phase==='lobby'){
      side.innerHTML=lobby()
      for(const p of state.roster){
        const a=document.createElement('div')
        a.className='st-team'+p.team
        a.textContent=(p===me?'You':p.name)+' · '+roles[p.team]
        q('.st-roster').append(a)
      }
    }else if(state.phase==='over'){
      side.innerHTML=`<small>Battle report</small><h2>${roles[state.winner]} win</h2><p>${state.reason}</p>
        <div class="st-report"><b>${state.breaches} breaches</b><b>${state.score[0]} raider kills</b><b>${state.score[1]} warden kills</b></div>
        <p>The fort is intact. Pick a side for a fresh round.</p>
        ${actionButton('attack','Attack','New round')}${actionButton('defend','Defend','New round')}`
    }else{
      side.innerHTML=`<small>${me?roles[me.team]:'Spectating'} · ${online()?'PvP':'Drill'}</small>
        <h2>${!me?'Flag watch':me.team?'Hold the keep':'Take the flag'}</h2>
        <div class="st-supplies"></div>
        <div class="st-tools">${me?tools[me.team].map((k,i)=>`<button data-k="${k}" title="${descriptions[k]}"><em>${i+1}</em>${icon(k)}<span>${pieces[k].name}</span><b>${pieces[k].cost||'Free'}</b></button>`).join(''):''}</div>
        <p class="st-guide"></p>
        <div class="st-report"></div>`
    }
    noticeDefault()
  }
  function noticeDefault(){
    q('footer strong').textContent=live()?'Only captains can capture. Hold uncontested for 6s.':'Shift + B opens the siege table.'
    lastNotice=0
  }
  function hud(now){
    me=mine()
    rebuild()
    if(lastNotice&&now-lastNotice>3000)noticeDefault()
    const prep=state.phase==='ready'
    const remaining=Math.ceil((ready+(prep?0:limit)-state.t)/10)
    q('.st-clock b').textContent=live()?((prep?'Deploy':state.contested?'Contested':'Assault')+'  ·  '+time(remaining)):state.phase==='lobby'?'War council':state.reason
    q('.st-clock i').style.width=100*state.capture/hold+'%'
    q('footer span').textContent=state.custom?'Standard · copied defenses':'Marsh keep'
    q('[data-action="exit"]').textContent=now<confirm?'Confirm leave':'Leave'
    if(!live())return
    q('.st-report').textContent='Kills   '+state.score[0]+'  –  '+state.score[1]+'     ·     Flag   '+Math.floor(100*state.capture/hold)+'%'
    if(!me){q('.st-guide').textContent='The siege is underway. Join the next round.';return}
    if(!tools[me.team].includes(key))key='captain'
    const stock=state.stock[me.team],cap=state.units.find(u=>u.pid===me.pid)
    q('.st-supplies').textContent=stock+' supplies  ·  '+(cap?.hp?cap.hp+' HP':'Returns in '+Math.ceil((cap?.revive-state.t)/10)+'s')
    for(const button of side.querySelectorAll('[data-k]')){
      const k=button.dataset.k,cost=pieces[k].cost,volley=['flare','oil'].includes(k)
      const wait=volley&&me.volley>state.t
      button.disabled=cost>stock||volley&&(prep||wait)
      button.setAttribute('aria-pressed',String(key===k))
      button.querySelector('b').textContent=wait?Math.ceil((me.volley-state.t)/10)+'s':cost||'Free'
    }
    q('.st-guide').textContent=descriptions[key]
  }
  function render(now){
    if(!dialog.open)return
    const elapsed=Math.min(500,now-prev)
    prev=now
    if(!online()&&live()){
      carry+=elapsed
      while(carry>=100&&live()){drill(state,0);step(state);carry-=100}
    }
    hud(now)
    view.draw(state,me,key,now,elapsed,G.save.settings.calm)
    const fx=state.events.findLast(e=>e.id>lastSound&&['break','blast','build'].includes(e.type))
    if(fx){sound('impact');lastSound=fx.id}
    frame=requestAnimationFrame(render)
  }
  function choose(k){key=k;view.clear();noticeDefault();hud(performance.now())}
  function exit(){
    if(mine()&&live()&&performance.now()>confirm){
      confirm=performance.now()+3000;notify('Leave again to withdraw from this siege.');return
    }
    G.ui.close()
  }
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled)return
    const {action,k}=b.dataset
    if(k)return choose(k)
    if(action==='turn'||action==='angle'){view.clear();view[action]();return}
    if(action==='exit')return exit()
    if(action==='fort'){flag=flag?null:nearest();state=source()}
    if(action==='attack'||action==='defend')send('seat',{team:+(action==='defend')})
    if(action==='start')send('start')
    hud(performance.now())
  })
  field.onpointermove=e=>{if(live()&&me)view.pick(e,state,key,me.team)}
  field.onpointerleave=()=>view.clear()
  field.onclick=e=>{
    if(!live()||!me)return
    const p=view.pick(e,state,key,me.team)
    const error=send('order',{k:key,...p})
    if(error)return notify(error)
    view.mark(p)
    if(key!=='captain')choose('captain')
  }
  dialog.oncancel=e=>{e.preventDefault();exit()}
  addEventListener('keydown',e=>{
    if(dialog.open){
      e.stopImmediatePropagation()
      if(e.code==='Escape'){e.preventDefault();if(!e.repeat)exit();return}
      if(!e.repeat&&live()&&me&&/^Digit[1-6]$/.test(e.code))side.querySelectorAll('[data-k]')[Number(e.code.at(-1))-1]?.click()
    }else if(e.shiftKey&&e.code==='KeyB'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&G.playing&&!G.ui.modal&&!e.target.matches('input,textarea,select')){
      e.stopImmediatePropagation();e.preventDefault();open()
    }
  },true)
  return {open,dismiss,receive,get active(){return dialog.open},get state(){return state},
    reset(){remote=null;if(dialog.open)G.ui.close()}}
}
