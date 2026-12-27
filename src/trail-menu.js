import {wards} from './wards.js'
import {passes} from './frontier.js'
import {settlements,size} from './layout.js'
const {round,hypot,PI}=Math
const button=(op,v,name,attr='')=>`<button data-do="trail" data-k="${op}" data-v="${v}" ${attr}>${name}</button>`
const line=(title,sub,end,icon='◆',active=false)=>`<div class="trail-row ${active?'current':''}">
  <i>${icon}</i><div><b>${title}</b><small>${sub}</small></div><span>${end}</span></div>`

export function trailPage({G,view,chapter,count,data,lights,routes,rank,medals,known,here,blocked,fare,run,dist}){
  const c=chapter(),lit=data.lights.length
  const tabs=[['journey','Chapters'],['lights','Wandering lights'],['roads','Fast travel'],['runs','Lantern runs']]
  const range=o=>round(dist(o,G.p))+' m'
  const info={
    journey:'Follow the road from your first weapon to the Sealed Temple. Earlier discoveries count.',
    lights:'Walk within four metres of a jade light to collect its story and 20 XP. Find all eight for free passage.',
    roads:'Visit a settlement to unlock it. Depart on foot from any settlement while safe. '+(fare()?'Each trip costs 8 coins.':'Passage is free.'),
    runs:'Cross the first arch on foot to start. Pass each gate in order. Earn 20 coins and 30 XP per new medal tier.'
  }
  let body=''
  if(view==='journey'){
    for(let i=0;i<count;i++){
      const h=chapter(i),done=i<data.chapter,now=i===data.chapter
      const action=h.ready?button('claim',i,'Claim '+h.coins+' coins + XP','class="big"'):button('guide',i,i?'Show the way':'Open Craft')
      body+=line(h.title,h.goal,done?'Complete':now?action:'+'+h.coins+' coins',done?'✓':String(i+1).padStart(2,'0'),now)
    }
  }else if(view==='lights'){
    body=lights.map(l=>{
      const found=data.lights.includes(l.id)
      return line(l.name,found?l.note:l.region+' · '+range(l),found?'Collected':button('light',l.id,'Track light'),found?'✦':'◇',found)
    }).join('')
  }else if(view==='roads'){
    body=settlements.map((o,i)=>{
      const reason=blocked(o)
      return line(o.name,o.blurb+' · '+range(o),(here()===o?'':button('mark',i,'Pin'))+button('travel',i,reason||('Travel · '+(fare()?fare()+' coins':'Free')),reason?'disabled':'class="big"'),known().includes(o)?'◆':'◇',here()===o)
    }).join('')
  }else{
    body=routes.map(r=>{
      const best=data.best[r.id],record=best?medals[rank(r,best.time)]+' · '+best.time.toFixed(2)+' s':'No record'
      const on=run?.r===r
      return line(r.name,`${r.gates.length-1} gates · ${range(r.gates[0])} to start<br>Gold ${r.gold} s · Silver ${(r.gold*1.35).toFixed(1)} s · Finish for bronze`,
        '<strong>'+record+'</strong>'+(on?button('stop',r.id,'Cancel run'):button('run',r.id,G.player.mount?'Dismount first':G.build.active?'Leave build mode':run?'Switch run':'Start run',G.player.mount||G.build.active?'disabled':'')),r.id+1,on)
    }).join('')
  }
  return `<div class="journal" data-scroll="journal">
    <aside><div class="trail-cover">
      <small>Field journal &nbsp; / &nbsp; Shift + M</small>
      <h2>${c?c.title:'Keeper of the mire'}</h2>
      <p>${c?c.goal+' · '+c.n+' / '+c.total:'All chapters complete'}</p>
      <div class="trail-meter">${Array.from({length:count},(_,i)=>'<i class="'+(i<data.chapter?'filled':i===data.chapter?'pending':'')+'"></i>').join('')}</div>
    </div>
    <dl><dt>Chapters</dt><dd>${data.chapter} / ${count}</dd><dt>Wandering lights</dt><dd>${lit} / 8</dd>
    <dt>Settlements</dt><dd>${known().length} / 6</dd><dt>Runs finished</dt><dd>${Object.keys(data.best).length} / 3</dd></dl>
    <div class="trail-actions"><button data-do="page" data-v="map">World map</button><button data-do="page" data-v="river">River log</button>
    ${button('radar',0,'Minimap · '+(G.save.settings.radar===false?'Off':'On'),'aria-pressed="'+(G.save.settings.radar!==false)+'"')}</div>
    </aside>
    <section><nav>${tabs.map(([v,n])=>button('section',v,n,v===view?'aria-current="page" class="on"':'')).join('')}</nav>
    <p>${info[view]}</p><div class="entries" data-scroll="${view}">${body}</div></section>
  </div>`
}

import {rim} from './watch-hud-nav.js'
// Apply the same rotation to terrain, streets, actors and the player.
export function createRadar(G){
  const canvas=document.createElement('canvas'),map=new Image()
  map.src='data/frontier.webp'
  canvas.id='trail-radar';canvas.width=canvas.height=300
  canvas.setAttribute('aria-label','Minimap · north up')
  canvas.hidden=true;document.querySelector('#hud').append(canvas)
  const g=canvas.getContext('2d')
  // Bake the static street plan once. The terrain map predates the canals.
  let town
  function streets(){
    const layer=document.createElement('canvas');layer.width=layer.height=512
    const c=layer.getContext('2d')
    c.translate(256,256);c.scale(2,2)
    function circle(r,color,w){
      c.beginPath();c.arc(0,0,r,0,2*PI)
      c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    circle(115,'#c9ad72',3)
    for(const r of [26,36,59,79,93])circle(r,'#ad9263',4)
    circle(69.5,'#359da8',11)
    for(let i=0;i<8;i++){
      c.fillStyle='#c6ad79';c.fillRect(0,-2.4,i%2?109:124,4.8)
      c.rotate(PI/4)
    }
    for(const [key,v] of G.town.pieces.types){
      if(!/^(home-|loft-|hall|stall-|townhall|barracks|conservatory|wayhouse|shop|shipyard|tower)/.test(key))continue
      const w=v.box.max.x-v.box.min.x,h=v.box.max.z-v.box.min.z
      c.fillStyle=key.startsWith('stall')?'#e8b469':'#885b3e'
      for(const {m} of v.list){
        const a=m.elements
        if(hypot(a[12],a[14])>117)continue
        c.save();c.translate(a[12],a[14]);c.rotate(Math.atan2(a[2],a[0]))
        c.fillRect(-w/2,-h/2,w,h);c.restore()
      }
    }
    return layer
  }
  function hide(){canvas.hidden=true}
  function draw(target,lights){
    if(G.save.settings.radar===false||G.build.active||G.ui.modal||!map.naturalWidth)return hide()
    canvas.hidden=false
    const {watchNorth,watchZoom}=G.save.settings
    const radius=[90,55,150][watchZoom]||90,angle=watchNorth?-G.player.yaw:0
    const p=G.p,k=128/radius,span=size*k
    const label='Minimap · '+(watchNorth?'heading up':'north up')+' · '+radius+' m'
    if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label)
    g.fillStyle='#102523';g.fillRect(0,0,300,300)
    g.save();g.translate(150,150);g.rotate(angle);g.translate(-150,-150)
    g.drawImage(map,150-span/2-p.x*k,150-span/2-p.z*k,span,span)
    const city=hypot(p.x,p.z)<radius+130
    if(city)g.drawImage(town??=streets(),150-(128+p.x)*k,150-(128+p.z)*k,256*k,256*k)
    g.fillStyle='#07141b47';g.fillRect(0,0,300,300)
    function pin(q,color,r,edge=false){
      if(!q)return
      const x=(q.x-p.x)*k,y=(q.z-p.z)*k,d=hypot(x,y)
      if(!edge&&d>125)return
      const a=d>114?114/d:1
      g.beginPath()
      if(edge&&d>114){
        g.save();g.translate(150+x*a,150+y*a);g.rotate(Math.atan2(y,x))
        g.moveTo(10,0);g.lineTo(-8,-8);g.lineTo(-5,0);g.lineTo(-8,8);g.closePath();g.restore()
      }else g.arc(150+x*a,150+y*a,r,0,2*PI)
      g.lineWidth=3;g.strokeStyle='#061315';g.fillStyle=color;g.fill();g.stroke()
    }
    if(city)for(const v of wards)pin(v,G.save.seen.includes(v.id)?'#7dc2a7':'#ffe9aa',5)
    for(const p of passes)pin(p,'#ffda8b',7)
    for(const v of settlements)pin(v,'#f6cc85',7)
    for(const l of lights)pin(l,'#71ffde',6)
    for(const m of G.beasts)if(!m.dead&&!m.gone&&(m.state==='chase'||m.act))pin(m.pos,'#ff7c60',m.boss?10:6)
    for(const q of G.net.peers.values())pin(q.pos,q.dead?'#ff7869':'#83c9ff',8,true)
    pin(G.save.spawn,'#bdf495',8)
    pin(G.marker,'#93e6ff',9,true);pin(G.huntSpot(),'#ffbf5c',9,true)
    pin(target,target?.cls==='rescue'?'#ff756d':'#ffe180',10,true)
    g.save();g.translate(150,150);g.rotate(G.player.yaw)
    g.beginPath();g.moveTo(0,-57);g.lineTo(-36,-57);g.lineTo(0,0);g.lineTo(36,-57)
    g.fillStyle='#fff4c34d';g.fill()
    g.beginPath();g.moveTo(0,-19);g.lineTo(13,13);g.lineTo(0,8);g.lineTo(-13,13);g.closePath()
    g.strokeStyle='#081619';g.lineWidth=5;g.stroke();g.fillStyle='#fff';g.fill();g.restore()
    g.restore();rim(g,angle)
  }
  return {draw,hide}
}
