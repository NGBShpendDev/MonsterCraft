// Controller menus activate existing controls so purchases, confirmations,
// Pack changes and multiplayer commands all pass through the normal handlers.
export const guide=`<h3>DualSense</h3><div class="keys">`+[
  ['Left stick · L3','Move · Toggle sprint'],['Right stick · R3','Look · Target lock'],
  ['× / ○','Jump or rise / Dodge or scan'],['□ / △','Interact or hold to gather / Switch style'],
  ['L2 / R2','Aim or dive / Attack, hold to draw'],['L1','Guard or change arrows'],
  ['R1 + × ○ □ △','Abilities 1 to 4'],['R1 + L1','Ultimate'],['R1 + L2 / R2','Slide or descend / Swing or glide'],
  ['↑ ↓ ← →','Quick item, food, Pack, map'],['R1 + ↑ ↓ ← →','Ride, whistle, tame, build'],
  ['R1 + R3','Hold for field overview'],['Options','Pause or settings'],
  ['Create / pad click','Field actions and equipment kits'],
  ['Building','← → piece · △ rotate · ↑ tool · ↓ catalogue · L1 grid · L2 move · R2 place · ○ exit'],
  ['Menus','× select · ○ back · L1 / R1 tabs · L2 / R2 previous or next control'],
  ['Right stick','Scroll or move pointer · R3 toggle pointer · × click']
].map(([a,b])=>'<kbd>'+a+'</kbd><span>'+b+'</span>').join('')+'</div>'

export function actions(G,instructions=guide){
  const buttons=[
    ['bag','Pack'],['craft','Craft'],['skills','Skills'],['map','Map'],
    ['beasts','Beasts'],['hunts','Hunts'],['town','Town'],['journal','Journal'],
    ['build','Build'],['ride','Ride'],['whistle','Whistle'],['tame','Tame'],
    ['home','Home'],['travelers','Party'],
    ...(G.helpers&&!G.autoplay?.active?[['helpers','Helpers']]:[]),
    ['river','River'],['garden','Garden'],...(G.skiff?[['skiff','Skiffs']]:[]),...(G.fieldwork?[['scout','Scout']]:[]),...(G.skyway?[['skyway','Skyway']]:[]),...(G.vault?[['vaults','Vaults']]:[]),
    ...(G.siege?[['siege','Siege table']]:[]),...(G.assault?[['camp','Field siege']]:[]),
    ['kit6','Kit 1'],['kit7','Kit 2'],['kit8','Kit 3'],
    ...(G.net.online?[['chat','Chat'],['ping','Ping']]:[['photo','Photo mode']]),
    ['help','Controls'],['menu','Settings']
  ]
  if(G.input?.touch&&G.input.deck)return G.input.deck.render(buttons,instructions)
  return '<section class="field-actions"><div>'+buttons.map(([a,b])=>'<button data-do="padAction" data-v="'+a+'">'+b+'</button>').join('')+'</div><aside>'+instructions+'</aside></section>'
}

const controls='button:enabled,summary,a[href],input:enabled:not([type=hidden]),select:enabled,textarea:enabled,[tabindex="0"],[role=button]'
const show=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden],[inert]')
const all=root=>Array.from(root.querySelectorAll(controls)).filter(show)
const aim=e=>{if(e){e.focus({preventScroll:true});e.scrollIntoView({block:'nearest',inline:'nearest'})}}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function send(target,key,code=key){
  target.dispatchEvent(new KeyboardEvent('keydown',{key,code,bubbles:true,cancelable:true}))
}
function step(root,way,linear=0){
  const list=all(root),from=document.activeElement,i=list.indexOf(from)
  if(i<0)return aim(list[0])
  if(linear)return aim(list[(i+linear+list.length)%list.length])
  const h=way==='Left'||way==='Right',sign=way==='Left'||way==='Up'?-1:1
  if(h&&from.matches('select,input[type=range]')){
    if(from.matches('select'))from.selectedIndex=clamp(from.selectedIndex+sign,0,from.options.length-1)
    else from.stepUp(sign)
    for(const type of ['input','change'])from.dispatchEvent(new Event(type,{bubbles:true}))
    return
  }
  if(from.matches('.map-window'))return send(from,'Arrow'+way)
  // Respect the native row/column behaviour of the Pack and Sets grids.
  if(from.closest('.stash,.set-catalog,.fitting-list,.rack,.pack-tabs')){
    send(from,'Arrow'+way)
    if(document.activeElement!==from)return
  }
  const p=from.getBoundingClientRect()
  let best,score=Infinity
  for(const b of list){
    if(b===from)continue
    const r=b.getBoundingClientRect()
    const dx=r.x+r.width/2-p.x-p.width/2,dy=r.y+r.height/2-p.y-p.height/2
    const ahead=(h?dx:dy)*sign,across=Math.abs(h?dy:dx)
    if(ahead<3)continue
    const gap=Math.max(0,across-(h?r.height+p.height:r.width+p.width)*.5)
    const cost=ahead+across*.35+gap*3
    if(cost<score){best=b;score=cost}
  }
  aim(best||list[(i+sign+list.length)%list.length])
}

// Text entry for names, codes, numeric IDs, search and party chat. Keep
// focus in the actual input so the chat's blur handler doesn't dismiss it.
function typePad(input){
  const panel=document.createElement('div')
  panel.className='type-pad'
  const digits=input.inputMode==='numeric'||input.type==='number'
  const keys=[...(digits?'1234567890':'1234567890QWERTYUIOPASDFGHJKL-ZXCVBNM.,?'),...(digits?[]:['Case','Space']), 'Delete','Done']
  let index=0,lower=false
  const cols=digits?3:10,start=input.value
  panel.style.setProperty('--cols',cols)
  panel.innerHTML='<output></output><div>'+keys.map(()=>'<button tabindex="-1"></button>').join('')+'</div><small>× Type　 □ Delete　 △ Done　 ○ Cancel</small>'
  const keysEl=[...panel.querySelectorAll('button')]
  const paint=()=>{
    panel.firstChild.textContent=input.type==='password'?'•'.repeat(input.value.length):input.value+'▏'
    keysEl.forEach((b,i)=>{b.textContent=lower&&keys[i].length===1?keys[i].toLowerCase():keys[i];b.classList.toggle('chosen',i===index)})
  }
  const update=value=>{
    input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));paint()
  }
  const close=cancel=>{
    panel.remove()
    if(cancel)update(start)
    else input.dispatchEvent(new Event('change',{bubbles:true}))
    if(input.closest('#chat'))send(input,cancel?'Escape':'Enter')
    else if(!cancel&&input.id==='variant')send(input,'Enter')
  }
  function act(way,hit){
    if(!input.isConnected||input.hidden||!panel.isConnected){panel.remove();return false}
    if(way){
      const n={Up:-cols,Down:cols,Left:-1,Right:1}[way]
      index=(index+n+keys.length)%keys.length;paint()
    }
    const key=hit(1)?'Cancel':hit(2)?'Delete':hit(3)||hit(9)?'Done':hit(0)?keys[index]:null
    if(key==='Cancel'||key==='Done'){close(key==='Cancel');return false}
    if(key==='Case'){lower=!lower;paint()}
    else if(key==='Delete')update(input.value.slice(0,-1))
    else if(key&&(input.maxLength<0||input.value.length<input.maxLength))update(input.value+(key==='Space'?' ':lower?key.toLowerCase():key))
    return true
  }
  panel.onmousedown=e=>e.preventDefault()
  keysEl.forEach((b,i)=>b.onclick=()=>{index=i;act('',n=>n===0)})
  ;(input.closest('dialog')||document.body).append(panel)
  paint()
  return {act,close,panel}
}

export function menuPad(G){
  const cursor=document.createElement('div')
  cursor.id='pad-point'
  const chat=document.querySelector('#chat input')
  let page,previous='',delay=0,typing,cx=0,cy=0,point=false
  const scope=()=>document.querySelector('dialog[open]')||(!G.playing?document.querySelector('#title'):
    G.player?.dead?document.querySelector('#dead'):G.talking?document.querySelector('#talk'):
    G.ui.modal?document.querySelector('#menu'):!chat.hidden?chat:null)
  function reset(){
    typing?.close(true);typing=null;cursor.remove();point=false;page=null;previous=''
  }
  function handle(root,dt,x,y,a,b,down,hit){
    const tag=root.id+'/'+G.ui.page
    if(page!==tag){
      reset();page=tag
      if(root===chat){typing=typePad(chat)}
    }
    const dir=down(12)?'Up':down(13)?'Down':down(14)?'Left':down(15)?'Right':
      Math.max(Math.abs(x),Math.abs(y))<.46?'':Math.abs(x)>Math.abs(y)?x<0?'Left':'Right':y<0?'Up':'Down'
    delay-=dt
    const way=dir&&(previous!==dir||delay<=0)?dir:''
    if(way)delay=previous===dir?.135:.36
    previous=dir
    if(typing?.panel.isConnected){
      if(!typing.act(way,hit))typing=null
      return
    }
    if(hit(1)||hit(9)||hit(8)||hit(17)){
      if(point){cursor.remove();point=false;return}
      if(root.id==='title')root.querySelector('[data-t=back]')?.click()
      else if(root.id==='reconnect'||root.id==='dead')return
      else if(root.matches('dialog'))send(root,'Escape')
      else if(root===chat)send(chat,'Escape')
      else G.ui.close()
      return
    }
    if(root.id==='lantern-vault'&&root.querySelector('.vt-summary')?.hidden){
      const action=way?{Up:0,Right:1,Down:2,Left:3}[way]:hit(0)?4:hit(2)?5:hit(3)?'hint':hit(4)?'undo':hit(5)?'retry':null
      if(action!=null)root.querySelector('[data-vt="'+action+'"]')?.click()
      return
    }
    const field=root.querySelector('#mapc,.st-field')
    if(hit(11))point=!point
    else if(field&&(a||b))point=true
    if(point){
      if(!cursor.isConnected){
        ;(root.closest('dialog')||document.body).append(cursor)
        const r=(field?.closest('.map-window')||field||root).getBoundingClientRect()
        cx=r.x+r.width/2;cy=r.y+r.height/2
      }
      cx=clamp(cx+(a||x)*dt*670,4,innerWidth-4);cy=clamp(cy+(b||y)*dt*670,4,innerHeight-4)
      cursor.style.transform='translate('+cx+'px,'+cy+'px)'
      const target=document.elementFromPoint(cx,cy),opts={bubbles:true,clientX:cx,clientY:cy}
      target?.dispatchEvent(new PointerEvent('pointermove',opts))
      if(hit(0)||hit(7))target?.dispatchEvent(new MouseEvent('click',opts))
      if(hit(4)||hit(5))root.querySelector('[data-zoom="'+(hit(4)?'out':'in')+'"]')?.click()
      if(way)send(root.querySelector('.map-window')||root,'Arrow'+way)
      return
    }
    cursor.remove()
    const active=document.activeElement
    if(!root.contains(active)||active===root||!show(active)||active.closest('[inert]')){
      aim(root.querySelector('[data-t=go],[data-t=new].big,[data-do=padAction],.stack.on')||all(root).find(b=>b.closest('main'))||all(root)[0])
    }
    if(hit(4)||hit(5)){
      const tabs=[...root.querySelectorAll('.folio nav button')]
      const i=tabs.findIndex(t=>t.matches('.on'))
      if(tabs.length)tabs[(i+(hit(4)?-1:1)+tabs.length)%tabs.length].click()
      else step(root,'',hit(4)?-1:1)
      return
    }
    if(hit(6)||hit(7))step(root,'',hit(6)?-1:1)
    else if(way)step(root,way)
    if(b){
      let parent=document.activeElement
      while(parent&&parent!==root&&parent.scrollHeight<=parent.clientHeight+1)parent=parent.parentElement
      if(parent&&root.contains(parent))parent.scrollTop+=dt*b*620
    }
    const el=document.activeElement
    if(hit(0)&&root.contains(el)&&el!==root){
      if(el.matches('input:not([type=checkbox],[type=radio],[type=range]),textarea'))typing=typePad(el)
      else if(el.matches('select,input[type=range]'))step(root,'Right')
      else el.click()
    }
  }
  return {scope,handle,reset}
}
