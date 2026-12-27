import {pocketMenu} from './palm-menu.js'
import {palmControls} from './palm-controls.js'
import {phone,stickMotion} from './phone-profile.js'
import {belt} from './loadout.js'

export const touchGuide=`<section class="touch-guide"><h3>Touch controls</h3>
<p><b>Walk</b> with the stick. Push past its rim to sprint. Hold Low to sneak, dive or slide.</p>
<p><b>Look</b> by swiping the world. Pinch to zoom. Drag on Strike to turn while attacking, or draw a bow and release to shoot.</p>
<p><b>Use</b> gathers, talks and opens doors. Keep holding to harvest or revive. Hold Jump to climb and glide. Hold Vine in the air to swing.</p>
<p><b>Fight</b> with the move bar and tap its first button to switch weapons. Guard just before impact to parry.</p>
<p><b>Travel</b> by dragging the stick straight up past its rim until Release appears. Lift to jog, swipe the world to steer and touch the stick to stop. Menu → Find tracks a map pin or teammate. Tap the bearing to face them.</p>
<p>Tap an opponent to lock on, then tap again to unlock. Swipe Lock to switch targets. Hold Vine on the ground for a jumping grab. In a group, hold Ping for signals.</p>
<p>Tap your map to navigate. Open the party code to invite friends. Settings can swap the controls and adjust look speed.</p></section>`
export function touchOptions(on){
  const option=(key,label,initial)=>'<label>'+label+'<input type="checkbox" data-set="'+key+'" '+(on(key,initial)?'checked':'')+'></label>'
  return '<h4>Touch controls</h4>'+option('touchLeft','Movement on the right',false)+option('touchRun','Sprint past the stick rim',true)+option('touchNames','Show button names',true)+option('touchCruise','Slide up to keep jogging',true)+option('touchLeap','Jump into a vine grab',true)+option('touchTarget','Tap opponents to lock on',true)+option('touchCentre','Centre the camera',false)+option('touchBattery','Battery saver · 30 FPS limit',false)+'<button data-do="page" data-v="actions">Field actions and touch guide</button>'
}

const icons={
  jump:'M5 13 12 6l7 7M12 7v14M4 3h16',
  vine:'M16 2c-1 7-10 10-9 17 1 5 8 3 7-1-1-3-4-2-4 0M12 9Q1 10 3 2q9 0 9 7Zm3 4q2-6 7-6-1 6-7 6Z',
  low:'M4 21h16M6 9l6 6 6-6M12 15V3',
  light:'m8 14 10-11 4-1-1 5L10 17m-5-5 7 7M3 21l5-5m-6 3 3 3',
  dodge:'M3 12h5m-3-7h5m-6 14h3m2-3 6-10 6 5-6 7-6-2ZM19 3h.1',
  use:'M4 13c-2-3 0-5 2-3l2 2V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6q0 8-7 8-5 0-9-9Z',
  guard:'M12 2 3 6q0 12 9 16 9-4 9-16L12 2ZM12 7v10',
  lock:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v5m0 10v5M2 12h5m10 0h5',
  actions:'M3 6h18M3 12h18M3 18h18',
  quick:'M9 2h6m-5 1v5L5 14a5 5 0 0 0 5 8h4a5 5 0 0 0 5-8l-5-6V3M9 16h6m-3-3v6',
  eat:'M12 8Q3 4 3 12t6 10l3-1 3 1q6-1 6-10T12 8Zm0 0q0-6 6-6-1 5-6 6Zm0 0L8 3',
  build:'M3 21 14 9m-4-3 4-4 7 7-4 4-7-7Z',
  aim:'M5 3q17 9 0 18V3ZM2 12h20m-4-3 4 3-4 3',
  ping:'M12 22q-7-8-7-13a7 7 0 1 1 14 0q0 5-7 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  chat:'M3 4h18v13H9l-6 4V4ZM7 9h10M7 13h6',
  party:'M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0M2 19a6 6 0 0 1 12 0M15 5a3 3 0 0 1 0 6m2 2q5 0 5 6'
}
const icon=(G,name)=>icons[name]?'<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>':G.ui.glyph(name)
const slot=name=>'<button type="button" class="tc-'+name+'" data-slot="'+name+'"></button>'
const put=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const slots=names=>names.split(' ').map(slot).join('')
const noMotion=()=>({x:0,z:0,sprint:false})
export function connectTouch(G,canvas,I,press,lift){
  const html=document.documentElement,chat=document.querySelector('#chat input')
  const layer=document.createElement('div'),pointers=new Map()
  layer.id='touch-play';layer.hidden=true
  layer.innerHTML='<div class="tc-stick"><i></i><span>Move</span></div>'+
    '<div class="tc-tools">'+slots('vine low quick eat')+'</div>'+
    '<div class="tc-combat">'+slots('light jump dodge guard lock use')+'</div>'+
    '<div class="tc-links">'+slots('party chat ping')+'</div>'+
    '<div class="tc-nav">'+slots('actions bag')+'</div>'+slot('map')+
    '<div class="tc-bar">'+slots('school m1 m2 m3 m4 ult')+'</div>'
  document.body.append(layer)
  const buttons=Object.fromEntries([...layer.querySelectorAll('button')].map(b=>[b.dataset.slot,b]))
  const stick=layer.querySelector('.tc-stick'),knob=stick.firstElementChild,caption=stick.lastElementChild
  const bar=document.querySelector('#skills')
  const path=I.path=palmControls(G,I,layer,stick,buttons,press,lift)
  I.deck=pocketMenu(G)
  let motion=noMotion(),mode='',lastBar,check=0
  const set=(key,action,label,pic=action,svg)=>{
    const b=buttons[key],name=key+'|'+action+'|'+label+'|'+pic
    if(!svg&&b._spec===name)return b
    b._spec=name
    b.hidden=!action;b.dataset.action=action||''
    if(!action)return b
    b.setAttribute('aria-label',label)
    b.innerHTML=(svg?'':icon(G,pic))+'<span></span><small></small>'
    if(svg)b.prepend(svg.cloneNode(true))
    put(b.querySelector('span'),label)
    return b
  }
  const active=()=>G.playing&&!G.ui.modal&&!G.talking&&!G.net.reconnecting&&!G.player?.dead&&
    !G.siege?.active&&!G.assault?.camp&&!G.vault?.active&&!G.field?.shot&&chat.hidden&&!document.hidden
  function configure(){
    const p=G.player,build=G.build.active,boat=G.skiff?.active,ride=p.mount,fly=ride?.t.fly,room=G.rooms?.active
    const field=G.assault?.active,tool=G.assault?.tool,bow=G.save.school==='bow',swim=p.swim?.active
    const cfg=G.save.settings
    const air=!boat&&!ride&&!build&&!swim&&!room&&p.falling&&!p.climb&&!p.swing&&!p.travel.active
    const id=[air,p.rollCue,build,G.build.tool,boat,ride?.kind,room,field,tool,G.save.school,swim,G.net.online,cfg.touchLeft,cfg.touchNames,cfg.radar,cfg.calm,G.build.moving?.id].join('/')
    if(id===mode&&lastBar===bar.firstElementChild)return
    mode=id;lastBar=bar.firstElementChild
    layer.classList.toggle('mirror',!!cfg.touchLeft)
    layer.classList.toggle('symbols',cfg.touchNames===false)
    html.classList.toggle('touch-calm',!!cfg.calm)
    layer.dataset.context=boat?'boat':build?'build':ride?'ride':room?'room':field?'siege':'walk'
    set('actions','actions','Menu')
    set('map',!room&&cfg.radar!==false?'map':null,'Map')
    set('bag',boat?'skiff':'bag',boat?'Chart':'Pack',boat?'map':'pack')
    set('party',G.net.online?'settings':null,G.net.code,'party')
    set('chat',G.net.online?'chat':null,'Chat')
    set('ping',G.net.online?'ping':null,'Ping')
    set('jump',room?null:'jump',boat?'Boost':fly||swim?'Rise':'Jump')
    set('low',room?null:'low',boat?'Dock':fly||swim?'Dive':ride?'Off':air?'Plunge':'Low')
    set('vine',room||boat?null:'vine',build?'Tool':fly?'Coast':'Vine')
    set('use','use',build?(G.build.tool==='remove'?'Move':'Layout'):boat?'Haul':'Use')
    set('dodge',room?null:'dodge',ride?'Dash':boat?'Brake':air&&p.rollCue?'Roll':'Dodge')
    set('guard',room||boat?null:ride||build||bow?'guard':G.combat.ranged?'aim':'guard',ride?'Brace':build?'Grid':bow?'Arrow':G.combat.ranged?'Aim':'Guard',bow?'aim':'guard')
    set('lock',room||boat?null:ride?'lock':build?'lock':tool?'aim':bow?'aim':'lock',build?'Plans':tool?'Back':bow?'Aim':'Lock')
    set('light',room?'build':boat?null:'light',room?'Home':build?({build:'Place',remove:'Clear',dig:'Dig',raise:'Raise'})[G.build.tool]:tool?'Act':bow?'Draw':'Strike',room?'build':'light')
    set('quick',boat?null:'quick',build?'Turn':tool?'Cycle':'Heal')
    set('eat',boat?null:'eat',build?'Cut':'Eat')
    set('school',boat||room?null:ride?'ride':build||field?'build':'school',ride?'Off':build?'Done':field?'Build':'Swap',build||field?'build':'swift',!build&&!field&&!ride&&bar.querySelector('.school svg'))
    const moves=bar.querySelectorAll('.sk')
    for(let i=1;i<=5;i++){
      const k=i===5?'ult':'m'+i,move=moves[i]
      if(build)set(k,i===5?'aim':k,['','Build','Clear','Dig','Raise',G.build.moving?'Back':'Copy'][i],['','build','light','low','jump','return'][i])
      else if(field&&tool)set(k,i===5?'aim':k,i===5?'Back':'Slot '+i,'build')
      else if(ride&&i===5)set(k,'ult','Call','spiral')
      else set(k,!room&&!boat&&move?k:null,move?.querySelector('small')?.textContent||k,k,move?.querySelector('svg'))
    }
  }
  function refresh(){
    const {potion,food}=belt(G.save),battle=G.combat
    const count=(key,n)=>{const el=buttons[key].lastElementChild;if(el)put(el,n)}
    const tools=G.build.active||G.assault?.tool
    count('quick',!tools&&potion?G.count(potion)+'':'')
    count('eat',!tools&&food?G.count(food)+'':'')
    buttons.use.classList.toggle('near',!!(G.survival?.prompt||G.tame?.m||G.player.work))
    buttons.lock.classList.toggle('near',!!battle.locked)
    if(tools||G.rooms?.active||G.skiff?.active)return
    const mount=G.player.mount,moves=mount&&G.pets.rideMoves(mount)
    for(let i=1;i<=5;i++){
      const k=i===5?'ult':'m'+i
      if(buttons[k].hidden)continue
      const wait=Math.ceil((mount?mount.cds[moves[i]?.id]:battle.ready[G.save.school]?.[i])-G.t)
      const charge=i===5?mount?mount.saddle?.charge||0:Math.floor(battle.charge[G.save.school]):100
      count(k,charge<100?charge+'%':wait>0?String(wait):'')
      buttons[k].classList.toggle('recharging',wait>0||charge<100)
    }
  }
  function resetStick(){
    motion=noMotion()
    knob.style.transform=''
    stick.classList.remove('running')
    put(caption,'Move')
  }
  function clear(){
    for(const p of pointers.values()){
      if(p.action)lift(p.action)
      p.el.classList.remove('held')
    }
    if(motion.sprint)lift('sprint')
    pointers.clear();resetStick();path.reset()
  }
  I.touchClear=()=>{if(I.touch)clear();if(!active())layer.hidden=true}
  function toggle(value){
    if(value===I.touch)return
    clear();I.touch=value;html.classList.toggle('using-touch',value)
    if(value){I.free();I.drag=false}
    else layer.hidden=true
  }
  toggle(phone)
  function move(p,x,y){
    const dx=x-p.ox,dy=y-p.oy,r=p.radius
    const n=Math.min(1,r/Math.hypot(dx,dy))
    const next=stickMotion(dx,dy,r,motion.sprint,G.save.settings.touchRun!==false&&!G.skiff?.active&&!G.rooms?.active)
    if(next.sprint!==motion.sprint){
      if(next.sprint)press('sprint');else lift('sprint')
      stick.classList.toggle('running',next.sprint)
      put(caption,next.sprint?'Sprint':'Move')
    }
    motion=next
    path.prepare(dx,dy,r)
    knob.style.transform='translate('+Math.round(dx*n)+'px,'+Math.round(dy*n)+'px)'
  }
  // Open sheets on click so the releasing finger cannot hit a new control.
  // Chat still focuses the native keyboard in the same trusted gesture.
  const opens=new Set(['actions','bag','map','settings','skiff','chat'])
  layer.addEventListener('click',e=>{
    const name=e.target.closest('[data-action]')?.dataset.action
    if(!active()||!opens.has(name))return
    if(name==='chat')G.ui.chatOpen()
    else G.ui.open(name)
  })
  function start(e){
    if(e.pointerType==='mouse'){if(!layer.contains(e.target))toggle(false);return}
    toggle(true)
    if(!active())return
    const b=e.target.closest('button[data-action]'),pad=stick.contains(e.target)
    if(!b&&!pad&&e.target!==canvas)return
    const action=b?.dataset.action
    if(opens.has(action))return
    e.preventDefault()
    const el=b||(pad?stick:canvas)
    if(el!==canvas&&[...pointers.values()].some(p=>p.el===el))return
    const p={el,action,start:performance.now(),sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,look:el===canvas||action==='light'||action==='aim'}
    if(el===canvas)for(const q of pointers.values())if(q.el===canvas)p.swipe=q.swipe=true
    pointers.set(e.pointerId,p)
    el.setPointerCapture(e.pointerId)
    if(el!==canvas)el.classList.add('held')
    if(pad){
      path.stopRun()
      const box=stick.getBoundingClientRect()
      p.ox=box.left+box.width/2;p.oy=box.top+box.height/2;p.radius=box.width*.34
      move(p,p.x,p.y)
    }else if(action==='lock'&&G.combat.locked&&!G.build.active){p.switchFrom=G.combat.locked;path.stopRun()}
    else if(action&&action!=='ping'&&!path.trigger(action,el))press(action)
  }
  function drag(e){
    const p=pointers.get(e.pointerId)
    if(!p)return
    e.preventDefault()
    const x=e.clientX,y=e.clientY
    if(Math.hypot(x-p.sx,y-p.sy)>8)p.swipe=true
    if(p.el===stick)move(p,x,y)
    else if(p.look){
      let other
      if(p.el===canvas)for(const q of pointers.values())if(q!==p&&q.el===canvas){other=q;break}
      if(other){
        const delta=Math.hypot(p.x-other.x,p.y-other.y)-Math.hypot(x-other.x,y-other.y)
        path.pinch(delta)
      }else{
        const sensitivity=(G.combat?.drawing||I.down('aim')?1.18:2.5)
        I.dx+=(x-p.x)*sensitivity;I.dy+=(y-p.y)*sensitivity
      }
    }
    p.x=x;p.y=y
  }
  function release(e){
    const p=pointers.get(e.pointerId)
    if(!p)return
    pointers.delete(e.pointerId)
    p.el.classList.remove('held')
    if(p.el===stick){
      if(motion.sprint)lift('sprint')
      resetStick();path.releaseRun(e.type==='pointerup')
    }else if(p.el===canvas){
      path.endPinch()
      if(e.type==='pointerup'&&!p.swipe&&performance.now()-p.start<330&&active())path.tap(p.x,p.y)
    }else if(p.switchFrom){
      if(e.type!=='pointerup'||!active()||G.combat.locked!==p.switchFrom||G.build.active)return
      const dx=e.clientX-p.sx
      if(Math.abs(dx)>25&&Math.abs(dx)>Math.abs(e.clientY-p.sy))I.pressed.add(dx<0?'lockLeft':'lockRight')
      else if(!p.swipe)I.pressed.add('lock')
    }else if(p.action==='ping'){
      if(e.type!=='pointerup'||!active())return
      if(performance.now()-p.start>=400)I.deck.openWay()
      else I.pressed.add('ping')
    }else if(p.action&&!path.end(p.action)){
      if(e.type!=='pointerup'&&p.action==='light'&&G.combat?.drawing)G.combat.cancel()
      lift(p.action)
    }
  }
  addEventListener('pointerdown',start,{capture:true,passive:false})
  addEventListener('pointermove',drag,{capture:true,passive:false})
  for(const type of ['pointerup','pointercancel','lostpointercapture'])addEventListener(type,release,true)
  addEventListener('keydown',e=>{
    if(e.isTrusted&&!e.target.closest?.('input,textarea,select')&&!I.menuOpen())toggle(false)
  },true)
  const stop=()=>{
    if(!I.touch)return
    if(G.combat?.drawing)G.combat.cancel()
    I.clear()
  }
  addEventListener('blur',stop)
  addEventListener('pagehide',stop)
  addEventListener('orientationchange',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  // The keyboard can cover part of the layout viewport in Safari.
  const viewport=window.visualViewport
  function fit(){
    if(!viewport||!I.touch)return
    html.style.setProperty('--visible-height',viewport.height+'px')
    html.style.setProperty('--visible-top',viewport.offsetTop+'px')
  }
  viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit);fit()
  // On some WebKit rotations the window turns but media queries retain the
  // previous layout width. Ask the browser to recalculate only in that case.
  // Leave text entry, pinch zoom and ordinary viewport changes alone.
  let turnTimer,repairing=false
  function checkTurn(){
    if(!viewport||!I.touch||repairing)return
    clearTimeout(turnTimer)
    turnTimer=setTimeout(()=>{
      fit()
      const width=window.innerWidth
      if(!I.touch||document.hidden||Math.abs(viewport.scale-1)>.01||
        Math.abs(viewport.width-width)>2||Math.abs(html.clientWidth-width)<3||
        document.activeElement?.matches('input,textarea,[contenteditable]'))return
      const meta=document.querySelector('meta[name=viewport]')
      if(!meta||/\bheight\s*=/.test(meta.content))return
      const initial=meta.content
      repairing=true
      meta.content=initial+',height=device-height'
      requestAnimationFrame(()=>{
        if(meta.content===initial+',height=device-height')meta.content=initial
        repairing=false
        fit()
      })
    },100)
  }
  addEventListener('resize',checkTurn)
  addEventListener('orientationchange',checkTurn)
  viewport?.addEventListener('resize',checkTurn)
  I.touchPoll=dt=>{
    if(I.pad&&I.touch)toggle(false)
    if(!I.touch)return
    if(!active()){
      if(!layer.hidden){clear();layer.hidden=true}
      return
    }
    if(layer.hidden){layer.hidden=false;check=0;mode=''}
    configure()
    if((check-=dt)<=0){refresh();check=.12}
    if(motion.x||motion.z){I.x=motion.x;I.z=motion.z}
    path.tick(dt)
  }
}
