// Room codes are the invite. Character progress stays in the current browser.
import {emptyStart} from './expedition.js'
import {rescueWatch} from './rescue-watch.js'
import {selection} from './selection.js'
const paths={
  group:'M14 20H2v-1a6 6 0 0 1 12 0v1ZM8 4a3 3 0 1 0 .01 0ZM14 4a3 3 0 1 1 0 6m2 3a6 6 0 0 1 6 6v1h-4',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  invite:'M14 21H3v-1a7 7 0 0 1 11-6M10 3a4 4 0 1 0 .01 0ZM15 17h8M19 13v8',
  copy:'M9 8h12v13H9zM14 5V3H3v13h3',
  enter:'M13 4h7v16h-7M2 12h13m-5-5 5 5-5 5',
  camp:'M3 20h18M4 16l10-14m6 14L10 2M2 16h20m-13 0 3-5 3 5',
  arrow:'M4 12h16M14 6l6 6-6 6'
}
const icon=id=>`<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>`
const valid=code=>/^[A-Z0-9]{4,8}$/.test(code)
const clean=code=>code.trim().toUpperCase().replace(/[\s-]/g,'')
const readCode=text=>{
  try{return clean(new URL(text).searchParams.get('join')||'')}catch{return clean(text)}
}

export function createLobby(G,{root,esc,glyph,hosted,dockLink,soloOnly}){
  const title=root.querySelector('#title'),hud=root.querySelector('#hud')
  const party=root.querySelector('#party'),ui=G.ui
  const rescue=rescueWatch(G,hud)
  G.input.menuOpen=()=>!G.playing||ui.modal||G.net.reconnecting
  const reconnect=document.createElement('dialog')
  reconnect.id='reconnect'
  root.append(reconnect)
  reconnect.addEventListener('cancel',e=>e.preventDefault())
  reconnect.onkeydown=e=>e.stopPropagation()
  reconnect.onclick=e=>{
    if(e.target.closest('[data-retry]'))G.net.retry()
    if(e.target.closest('[data-leave]'))G.leave()
  }
  ui.connection=(state,message)=>{
    if(state==='online'){
      reconnect.close()
      updateParty()
      G.hud.toast(ui.modal||G.input.touch?'Reconnected':'Reconnected · Click to look around')
      return
    }
    const failed=state==='failed'
    G.input.free()
    G.input.clear()
    reconnect.innerHTML=`
      <div class="room-label">${icon('group')} World ${esc(G.net.code||'')}</div>
      <h2>${failed?'Connection lost':'Reconnecting…'}</h2>
      <p role="status">${esc(message||'Trying to return you to your friends.')}</p>
      ${failed?'<button class="big" data-retry>Try again</button>':''}
      <button data-leave>Return to title</button>`
    if(!reconnect.open)reconnect.showModal()
  }
  ui.title=()=>{
    hud.hidden=true
    G.playing=false
    ui.modal=true
    const has=G.saves.has(),last=G.saves.recent?.()||''
    const params=new URLSearchParams(location.search),invited=!soloOnly&&params.has('join')
    title.hidden=false
    title.innerHTML=`
      ${dockLink}
      <div class="landing">
        <h1>Mirewild</h1>
        <p class="motto">Hunt the great beasts. Build a home in the mire.</p>
        <div class="choices">
          <label class="player-name" for="nm">${glyph('folk')}<span>Your name</span>
            <input id="nm" maxlength="18" autocomplete="off" spellcheck="false" value="${esc(G.save.name)}">
          </label>
          <div id="character"></div>
          <div id="modes"></div>
          <p class="err" role="alert"></p>
          <p class="joining" role="status"></p>
        </div>
      </div>
      <footer>${[['W A S D','Move'],['J','Craft'],['E','Gather'],['Click','Attack'],['Q','Dodge'],['H','Controls']].map(([key,what])=>`<span><kbd>${key}</kbd> ${what}</span>`).join('')}</footer>`
    const find=s=>title.querySelector(s),modes=find('#modes'),name=find('#nm'),err=find('.err'),status=find('.joining')
    const pick=selection(G,find('#character'))
    let mode='home',busy=false
    const action=(id,text,g='arrow')=>`<button class="big embark" data-t="${id}">${text} ${icon(g)}</button>`
    const show=(next,focus)=>{
      mode=next
      err.textContent=''
      const back='<button data-t="back" class="subtle">← Back</button>'
      if(next==='home'){
        modes.innerHTML=`
          <div class="room-label">Solo ${has?'<button data-t="new" class="subtle">New world</button>':''}</div>
          ${has?action('go','Continue solo','camp'):action('new','Start solo','camp')}
          ${soloOnly?'':`
          <div class="room-label">Play together <span>${hosted?'Online':'Local network'} · Up to 4</span></div>
          <div class="together">
            <button data-t="host">${icon('invite')} Host world</button>
            <button data-t="joinp">${icon('enter')} Join world</button>
          </div>
          ${valid(last)?`<button data-t="rejoin" class="recent">${glyph('return')} Rejoin <b>${last}</b> ${icon('arrow')}</button>`:''}`}
          <button class="demo-launch" data-t="watch">${icon('group')}<span>Autoplay<small>Explore · Collect · Build · Battle · Autosave</small></span>${icon('arrow')}</button>
          <p class="save-note">${G.slots.slot==='homestead'?'Homestead':'Main'} save · This browser ${G.slots.occupied(G.slots.other)?'<button data-t="switch" class="subtle">Switch save</button>':''}</p>`
      }else if(next==='autoplay'){
        const any=G.slots.occupied(),other=G.slots.occupied(G.slots.other)
        modes.innerHTML=`<div class="room-label">Autoplay · ${G.slots.slot==='main'?'Main':'Homestead'} save ${back}</div>
          <p class="explainer">${any?'Continue with your current character and inventory.':'Start at rank 1 with an empty pack and no coins.'} Your Meebits will change jobs, spend gathered materials and expand your home. Progress saves as you watch.</p>
          ${action('live',any?'Continue my save':'Start from zero','camp')}
          ${any&&!other?action('empty','Start from zero in a new save'):''}
          ${any&&!other?'<p class="save-note">Keep your current save. Switch between the two from the title.</p>':''}
          ${other?'<button class="subtle" data-t="switch">Switch to the other save</button>':''}
          <button class="subtle" data-t="practice">Watch an unsaved practice run</button>`
      }else if(next==='reset'){

        modes.innerHTML=`<div class="room-label">New solo world ${back}</div>
          <p class="explainer">This replaces your solo world. Your character keeps its gear and skills.</p>
          ${action('replace','Replace solo world')}`
      }else if(next==='host'){
        modes.innerHTML=`<div class="room-label">Host world ${back}</div>
          <p class="explainer">${G.input.touch?'Tap the party code':'Press <kbd>Esc</kbd>'} in the world to invite up to three friends${hosted?'':' on your Wi-Fi'}. Anyone with the code can revisit.</p>
          <label class="pvp"><input type="checkbox" id="pv"> Allow players to fight each other</label>
          ${action('create','Open world','invite')}`
      }else{
        modes.innerHTML=`<div class="room-label"><label for="cd">World code</label> ${back}</div>
          <input id="cd" enterkeyhint="go" autocorrect="off" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="8" placeholder="Enter code" aria-describedby="invite-help">
          <p id="invite-help" class="explainer">Use the code or invite link from your friend.</p>
          ${action('join','Join world','enter')}`
        const code=find('#cd')
        code.onpaste=e=>{
          const pasted=e.clipboardData?.getData('text')
          if(pasted){e.preventDefault();code.value=readCode(pasted).slice(0,8);err.textContent=''}
        }
      }
      if(focus)find(focus)?.focus()
    }
    show(invited?'join':'home')
    if(invited){
      const code=clean(params.get('join'))
      if(valid(code))find('#cd').value=code
      else err.textContent='Check your invite or enter a valid world code.'
    }
    const start=async key=>{
      if(busy)return
      if(key==='watch')return show('autoplay','[data-t="live"]')
      if(key==='practice')return location.assign('./?solo&clean&autoplay')
      if(key==='switch'||key==='empty'){
        if(G.slots.occupied(G.slots.other)!==(key==='switch'))return
        try{G.slots.switchTo(G.slots.other)}catch{return err.textContent='Enable browser storage to change saves.'}
        return location.assign(key==='empty'?'./?autoplay':'./')
      }
      if(key==='back')return show('home','[data-t="'+(mode==='join'?'joinp':mode==='host'?'host':'new')+'"]')
      if(key==='new'&&has)return show('reset','[data-t="back"]')
      if(key==='host')return show('host','#pv')
      if(key==='joinp')return show('join','#cd')
      const create=key==='create'
      const code=create?G.saves.code():key==='rejoin'?last:key==='join'?clean(find('#cd').value):null
      if(code!==null&&!valid(code)){
        err.textContent='Enter 4 to 8 letters or numbers.'
        find('#cd')?.focus()
        return
      }
      if(!name.value.trim()){
        err.textContent='Choose a name for your character.'
        name.focus()
        return
      }
      G.save.name=name.value.trim()
      err.textContent=''
      busy=true
      title.setAttribute('aria-busy','true')
      status.textContent=code?'Connecting to the world…':'Entering the mire…'
      const pvp=create&&find('#pv').checked
      const controls=title.querySelectorAll('button,input')
      controls.forEach(e=>e.disabled=true)
      try{
        await pick.confirm()
        if(key==='live'&&!G.slots.occupied())emptyStart(G.save)
        await G.play({fresh:key==='replace'||key==='new',code,create,pvp})
        // Reopening an existing world restores its last rules. Only a host
        // starting a session can override them from the title.
        if(create&&G.net.auth&&G.world.pvp!==pvp)G.world.op({k:'pvp',on:pvp})
        ui.ready()
        G.input.clear()
        if(key==='live'){
          if(!G.startAutoplay())G.hud.toast('Go on foot and start autoplay from Helpers')
        }else G.input.grab()
      }catch(error){
        err.textContent=error.message||'Could not open this world. Try again.'
      }finally{
        controls.forEach(e=>e.disabled=false)
        if(!G.playing&&key==='join')find('#cd')?.select()
        title.removeAttribute('aria-busy')
        status.textContent=''
        busy=false
      }
    }
    title.onclick=e=>{
      const key=e.target.closest('[data-t]')?.dataset.t
      if(key)start(key)
    }
    title.oninput=()=>{err.textContent=''}
    title.onkeydown=e=>{
      e.stopPropagation()
      if(e.key==='Escape'&&mode!=='home')start('back')
      if(e.key==='Enter'&&e.target.matches('input[type="text"],input:not([type])')&&!e.isComposing){
        e.preventDefault()
        if(mode==='autoplay')return start('live')
        if(mode==='reset')return
        start(mode==='join'?'join':mode==='host'?'create':has?'go':'new')
      }
    }
  }

  // An invite URL needs a reachable host name. A loopback address only works on this device.
  const link=()=>new URL('?join='+G.net.code,location.href).href
  const local=()=>['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const canLink=()=>!local()
  const friends=()=>[...G.net.peers.values()]
  const host=id=>G.net.host===id||G.net.auth&&id===G.net.pid
  const occupancy=()=>`${friends().length+1} / 4`
  const role=id=>host(id)?`<span class="host-mark" title="Host">${glyph('crown')}<span>Host</span></span>`:''
  const tags=document.createElement('div')
  tags.id='party-tags'
  hud.prepend(tags)
  const displayName=q=>{
    const copies=friends().filter(p=>p.name===q.name).length+(G.save.name===q.name?1:0)
    return esc(q.name)+(copies>1?' · '+q.id:'')
  }
  let pvp=false
  function updateParty(){
    tags.replaceChildren()
    if(!G.net.online){party.replaceChildren();return}
    pvp=!!G.world?.pvp
    tags.innerHTML=friends().map(q=>`<span hidden data-player="${q.id}">${displayName(q)}</span>`).join('')
    party.innerHTML=`<div class="room-status">
      <div>${icon('group')}<b>${occupancy()}</b>${pvp?'<em>PvP</em>':''}<strong>${esc(G.net.code)}</strong></div>
      <small><kbd>Esc</kbd> Invite <kbd>Enter</kbd> Chat</small>
    </div>`+friends().map(q=>`<div data-p="${q.id}">
      <div class="mate-name"><b>${displayName(q)}</b>${role(q.id)}</div>
      <div class="bar hp"><i></i></div></div>`).join('')
    if(ui.page==='settings')ui.draw()
  }
  let nextUpdate=0
  function linkInfo(q){
    const s=q.track?.status()||{label:'Syncing',bars:0}
    const activity=!q.d?'Joining':!s.bars?'No updates':q.dead?'Down':q.inside?'Indoors':
      G.world.pvp?'In field':Math.round(G.p.distanceTo(q.pos))+' m'
    return {bars:s.bars,text:activity+' · '+s.label+(s.hz!=null?' · '+s.hz+'/s':''),
      find:!!(s.bars&&q.d&&!q.inside&&!G.world.pvp&&!G.rooms?.active&&!G.assault?.active&&!G.player.dead)}
  }
  function linkRow(q){
    if(q.id===G.net.pid)return ''
    const s=linkInfo(q)
    return '<div class="link-readout" data-link="'+q.id+'" data-bars="'+s.bars+'"><i aria-hidden="true"><i></i><i></i><i></i></i><span>'+s.text+'</span>'+
      '<button type="button" data-locate="'+q.id+'" '+(s.find?'':'hidden')+'>Find</button></div>'
  }
  function latency(){
    const s=G.net.link.status()
    return s.ms==null?s.label:s.label+' · '+s.ms+' ms'
  }
  function updateLinks(){
    const delay=root.querySelector('[data-world-delay]')
    if(delay)delay.textContent=latency()
    for(const row of root.querySelectorAll('.link-readout')){
      const q=G.net.peers.get(+row.dataset.link)
      if(!q)continue
      const s=linkInfo(q)
      row.dataset.bars=s.bars;row.children[1].textContent=s.text
      row.lastElementChild.hidden=!s.find
    }
  }
  function placeTags(project){
    rescue.tick()
    if(ui.page==='settings'&&performance.now()>=nextUpdate){
      nextUpdate=performance.now()+500;updateLinks()
    }
    if(pvp!==!!G.world.pvp)updateParty()
    if(ui.modal)return
    for(const tag of tags.children){
      const q=G.net.peers.get(+tag.dataset.player)
      const near=q?.d&&q.hero?.root.visible&&G.p.distanceToSquared(q.pos)<(pvp?144:900)
      const point=near&&project(q.pos.x,q.pos.y+(q.dead?1.35:2.05)+Math.max(0,q.d[24]||0),q.pos.z)
      tag.hidden=!point||point[1]<75
      if(tag.hidden)continue
      tag.classList.toggle('down',q.dead)
      tag.style.transform=`translate(${Math.round(point[0])}px,${Math.round(point[1])}px) translate(-50%,-100%)`
    }
  }
  function invite(){
    const roster=[{id:G.net.pid,name:G.save.name},...friends()]
    return `<section class="room-pane">
      <div class="room-label">Party · ${occupancy()} <span title="Round-trip time to the world" data-world-delay>${latency()}</span></div>
      <div class="code-row"><strong class="code">${esc(G.net.code)}</strong>
        <button data-copy="code">${icon('copy')} Copy code</button>
      </div>
      <ul class="crew-list">${roster.map(q=>`<li>${glyph('folk')}<b>${displayName(q)}</b>${q.id===G.net.pid?'<small>You</small>':''}${role(q.id)}${linkRow(q)}</li>`).join('')}</ul>
      ${roster.length>1?'<p class="link-caption">Movement updates per second · up to 15</p>':''}
      <div class="room-label">Invite friends</div>
      ${canLink()?`<div class="share-row"><input aria-label="Invite link" value="${esc(link())}" readonly>
        <button class="big" data-copy="link">${icon('link')} Copy link</button></div>`
      :'<p>Share the Wi-Fi address from your server window and this code.</p>'}
      ${navigator.share&&canLink()?'<button data-copy="share">'+icon('invite')+' Share invite</button>':''}
      <p class="share-note" role="status">Anyone with this code can revisit your world.</p>
      ${G.net.roomOwner?`<label class="pvp"><input type="checkbox" data-set="pvp" ${G.world?.pvp?'checked':''}> Allow players to fight each other</label>`:`<p>${G.world?.pvp?'Players can fight each other.':'Friendly fire is off.'}</p>`}
      <p class="party-help">${G.input.touch?'Tap Chat or Ping · Hold Use to revive':'<kbd>Enter</kbd> Chat &nbsp; <kbd>N</kbd> Ping &nbsp; <kbd>E</kbd> Revive'}</p>
      <div class="room-actions"><button class="big" data-do="close">Resume</button>
        <button data-do="quit">Save and leave</button></div>
      ${dockLink}
    </section>`
  }
  root.addEventListener('click',async e=>{
    if(e.target.closest('[data-call-help]'))return rescue.call()
    const locate=e.target.closest('[data-locate]')
    if(locate&&ui.page==='settings'){
      const q=G.net.peers.get(+locate.dataset.locate)
      if(!q||!linkInfo(q).find)return
      // Private navigation. Don't broadcast teammates' positions.
      if(G.input.touch)G.input.path?.find(q.id)
      G.hud.ping(q.pos.x,q.pos.z,q.name)
      if(!G.combat.locked&&!G.danger&&G.p.distanceToSquared(q.pos)>1)
        G.player.yaw=Math.atan2(q.pos.x-G.p.x,G.p.z-q.pos.z)
      ui.close();return
    }
    if(e.target.matches('.share-row input'))return e.target.select()
    const kind=e.target.closest('[data-copy]')?.dataset.copy
    if(!kind)return
    if(kind==='share'){
      try{await navigator.share({title:'Mirewild',text:'Join my Mirewild world · '+G.net.code,url:link()})}
      catch(e){if(e.name!=='AbortError')root.querySelector('.share-note').textContent='Use Copy link or share the world code.'}
      return
    }
    const note=root.querySelector('.share-note'),url=kind==='link'
    try{
      await navigator.clipboard.writeText(url?link():G.net.code)
      note.textContent=url?'Invite link copied.':'World code copied.'
    }catch{
      if(url)root.querySelector('.share-row input')?.select()
      else{
        const code=root.querySelector('.room-pane .code')
        if(code)getSelection().selectAllChildren(code)
      }
      note.textContent=G.input.touch?'Touch and hold the selection to copy.':'Press Ctrl+C or ⌘C to copy the selected text.'
    }
  })
  return {updateParty,invite,placeTags,rescue}
}
