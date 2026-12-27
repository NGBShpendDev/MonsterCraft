// Preserve the controller's canonical action list, including optional systems
// supplied by the lobby, garden, party and siege modules.
const tabs=[
  ['field','Field','leaf',['bag','craft','skills','map','hunts','journal','build','home','town','scout']],
  ['crew','Companions','paw',['travelers','helpers','beasts','tame','ride','whistle','kit6','kit7','kit8']],
  ['world','World','peak',['river','garden','skiff','skyway','vaults','camp','siege']],
  ['more','More','gear',['photo','chat','ping','help','menu']]
]
const art={bag:'pack',build:'hammer',home:'home',helpers:'leaf',craft:'craft',map:'map',hunts:'hunt',town:'home',beasts:'paw',ride:'wing',travelers:'folk',
  kit6:'blade',kit7:'bow',kit8:'shield',journal:'study',scout:'waypost',tame:'heart',whistle:'bell',river:'water',garden:'leaf',skiff:'wave',
  skyway:'wing',vaults:'lock',camp:'wall',siege:'crown',photo:'sun',chat:'folk',ping:'waypost',help:'study',menu:'gear'}
const enc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const hints={
  field:['swift','Keep moving','Slide the stick straight up until Release appears. Lift to keep jogging. Touch the stick again to stop.'],
  crew:['wing','Take to the air','Once mounted on a flying beast, hold Rise to climb or Dive to descend. Hold Coast to glide.'],
  world:['waypost','Find your way','Mark a destination on the map. Open Find and select the pin to see its distance and direction.']
}
const signals=[
  ['Meet here','folk','Meet me here!'],['Need help','heart','I need help here!'],['Danger','blade','Danger ahead!'],['Supplies','pack','Supplies here.']
]
export function pocketMenu(G){
  let tab='field',editing=false,book=[],help='',lastSignal=-Infinity
  const glyph=G.ui.glyph
  const pins=()=>{
    const v=G.save.settings.touchPins
    return (Array.isArray(v)?v:['map','craft','beasts','build']).filter(k=>book.some(([key])=>key===k)).slice(0,4)
  }
  function routeCards(){
    const row=(id,name,pos,info='')=>'<button data-route="'+id+'">'+glyph(id==='pin'?'map':'folk')+
      '<span>'+enc(name)+'</span><small>'+Math.round(Math.hypot(pos.x-G.p.x,pos.z-G.p.z))+' m'+info+'</small></button>'
    let cards=G.marker?row('pin',G.marker.name||'Map pin',G.marker):''
    for(const peer of G.net.peers.values()){
      if(peer.id&&peer.d&&!peer.inside)cards+=row(peer.id,peer.name,peer.pos,peer.dead?' · Down':'')
    }
    return '<div class="pm-head"><strong>Direction finder</strong><button data-route="off">Clear</button></div>'+
      (cards?'<div class="pm-dest">'+cards+'</div>':'<p>Mark the map or join a friend outdoors to get a bearing.</p>')+
      (G.net.online?'<h4>Party signals</h4><div class="pm-tiles">'+signals.map(([name,icon],i)=>'<button data-signal="'+i+'">'+glyph(icon)+name+'</button>').join('')+'</div>':'')+
      '<p>Pick a destination for a live bearing. Tap its arrow while walking to face it. Your map pin stays saved.</p>'
  }
  function page(){
    const saved=pins(),known=new Set(tabs.flatMap(a=>a[3]))
    const section=tabs.find(t=>t[0]===tab)
    const selected=section?book.filter(([k])=>section[3].includes(k)||tab==='more'&&!known.has(k)):[]
    const tile=([k,name])=>'<button '+(editing?'data-favorite="'+k+'" aria-pressed="'+saved.includes(k)+'"':'data-do="padAction" data-v="'+k+'"')+
      '>'+glyph(art[k]||k)+'<span>'+enc(name)+'</span>'+(editing&&saved.includes(k)?glyph('star'):'')+'</button>'
    const tiles=selected.filter(([k])=>editing||!saved.includes(k)).map(tile).join('')
    const hint=hints[tab]
    const note=hint?'<aside class="pm-note">'+glyph(hint[0])+'<div><b>'+hint[1]+'</b><p>'+hint[2]+'</p></div></aside>':''
    const nav=[...tabs,['way','Find','waypost']]
    return '<section class="pm-book"><div class="pm-nav">'+nav.map(([key,name,ico])=>
      '<button data-section="'+key+'" aria-pressed="'+(tab===key)+'">'+glyph(ico)+'<span>'+name+'</span></button>').join('')+'</div>'+
      '<div class="pm-body" data-scroll="palm">'+(tab==='way'?routeCards():
        '<div class="pm-head"><strong>'+ (editing?'Pick up to four · '+saved.length+'/4':'Shortcuts')+'</strong><button data-edit>'+ (editing?'Done':'Edit')+'</button></div>'+
        '<div class="pm-pins">'+saved.map(k=>tile(book.find(b=>b[0]===k))).join('')+'</div>'+
        '<h4>'+section[1]+'</h4><div class="pm-tiles">'+(tiles||'<p>All pinned above.</p>')+'</div>'+
        (tab==='more'?help:note))+'</div></section>'
  }
  const menu=document.querySelector('#menu')
  function repaint(){
    const current=menu.querySelector('.pm-book')
    if(current)current.outerHTML=page()
  }
  menu.addEventListener('click',e=>{
    const b=e.target.closest('.pm-book button')
    if(!b||b.dataset.do)return
    const d=b.dataset
    if(d.section){
      tab=d.section
      if(tab==='way')editing=false
    }else if(b.hasAttribute('data-edit'))editing=!editing
    else if(d.favorite){
      const selected=pins(),k=d.favorite
      if(selected.includes(k))selected.splice(selected.indexOf(k),1)
      else if(selected.length<4)selected.push(k)
      else{G.hud.toast('Remove a starred shortcut first');return}
      G.save.settings.touchPins=selected;G.persist()
    }else if(d.route){
      G.input.path.find(d.route)
      G.ui.close()
      return
    }else if(d.signal!=null&&G.net.online){
      if(performance.now()-lastSignal<900)return
      lastSignal=performance.now()
      const {x,z}=G.p
      G.net.send('chat',{text:signals[+d.signal][2]})
      G.net.send('ping',{x,z});G.hud.ping(x,z,'')
      G.ui.close()
      return
    }
    repaint()
  })
  return {
    openWay(){tab='way';editing=false;G.ui.open('actions')},
    render(list,guide){
      if(G.ui.page==='actions'&&!menu.querySelector('.pm-book'))editing=false
      book=list;help=guide
      return page()
    }
  }
}
