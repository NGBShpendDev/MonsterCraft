import {gardenSite,crops,hiveGoods,commissions,capacity,full,fraction,yieldOf,stage,eligible} from './garden-rules.js'
import {items} from './items.js'

const icon={
  bee:'<path d="M9 10C5 1 0 6 3 10q2 2 6 0m6 0c4-9 9-4 6 0q-2 2-6 0M9 8q3-4 6 0l1 6q0 4-4 6-4-2-4-6zM8 12h8m-8 4h8M10 6 8 3m6 3 2-3"/>',
  water:'<path d="M12 2Q5 11 5 14a7 7 0 1 0 14 0Q19 11 12 2Zm-4 12q0 3 3 4"/>',
  sprout:'<path d="M12 20v-7Q12 7 3 7q0 7 9 7m0-3q0-8 9-8 0 8-9 8M4 21q8-4 16 0"/>',
  sun:'<circle cx="12" cy="12" r="5"/><path d="M12 5V1m0 22v-4M5 12H1m22 0h-4M4 4l3 3m13 13-3-3M20 4l-3 3M4 20l3-3"/>',
  rain:'<path d="M4 13a4 4 0 0 1 2-8 6 6 0 0 1 11 2q7 0 4 6zm1 8 2-5m3 5 2-5m3 5 2-5"/>'
}
const sig=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+icon[k]+'</svg>'
const btn=(k,v,text,attrs='')=>`<button type="button" data-do="garden" data-k="${k}" data-v="${v}" ${attrs}>${text}</button>`
const bar=f=>`<span class="gd-bar"><i style="width:${Math.min(100,100*f)}%"></i></span>`
const checked=x=>'aria-pressed="'+!!x+'"'
const disabled=x=>x?'disabled':''
export function gardenPage(G,g,view,status){
  const {i,tab,pending}=view,b=g.beds[i],c=crops[b.seed],rain=G.world.rainAim>=.3
  const pic=G.ui.pic,away=status==='away',locked=!!pending||status!=='here'
  const ready=g.beds.filter(full).length
  const remain=p=>Math.ceil((crops[p.seed].seconds-p.age)/(rain?1.55:1))
  const secs=n=>n>=60?Math.floor(n/60)+'m '+n%60+'s':n+'s'
  const board=g.beds.map((p,j)=>{
    const type=crops[p.seed],txt=full(p)?'Ripe':type?secs(remain(p)):'Plant'
    const cls=(full(p)?' gd-ripe':'')+(type?'':' gd-empty')
    const label='Bed '+(j+1)+' · '+(type?.name||'Empty')+' · '+txt
    const card=away?`${type?pic(type.id):sig('sprout')}<b>${type?.name||'Empty'}</b><span>${txt}</span>${bar(fraction(p))}`:
      `<b>${j+1}</b><span>${txt}</span>`
    return btn('bed',j,card,`${checked(j===i&&tab==='beds')} class="gd-tile${cls}" aria-label="${label}" title="${label}"`)
  }).join('')
  const sowing=()=>`<small>Bed 0${i+1} · choose a crop</small><h3>Seed chest</h3>
    <p>${b.last!=null?'Last crop was '+crops[b.last].name+'. Change crops for one extra item.':'Seeds are free. Plant different crops side by side to attract bees.'}</p>
    <div class="gd-seeds">${crops.map((r,k)=>{
      const un=g.picked>=r.unlock,bonus=b.last!=null&&b.last!==k
      return btn('sow',k,`${pic(r.id)}<span><b style="color:${un?r.color:'inherit'}">${r.name}</b><em>${un?secs(r.seconds)+' · '+(r.n+Number(bonus))+' × '+items[r.id].name:'Unlock after '+r.unlock+' harvests'}</em></span>${un&&bonus?'<strong>+1</strong>':''}`,disabled(locked||!un))
    }).join('')}</div>`
  function tending(){
    const ripe=full(b)
    return `<small>Bed 0${i+1} · ${stage(b)}</small>
      <div class="gd-item" style="--crop:${c.color}">${pic(c.id)}<h3>${c.name}</h3></div>
      <div class="gd-pair"><b>${ripe?'Ready to pick':secs(remain(b))+' left'}</b><span>${Math.floor(fraction(b)*100)}%</span></div>
      ${bar(fraction(b))}
      <p>${c.use}. ${b.rotated?'Includes one extra for rotating crops.':''}</p>
      <div class="gd-summary gd-yield"><div>${sig('sprout')}${yieldOf(b)} × ${items[c.id].name}</div>
      <div>${sig('bee')}${b.pollinated?'Pollinated · +1 nectar':'Waiting for pollination'}</div></div>
      ${ripe?btn('pick',i,'Harvest '+yieldOf(b)+' × '+items[c.id].name,'class="gd-cta" '+disabled(locked)):
        btn('water',i,sig('water')+(b.watered?'Already watered':g.water>=1?'Water · +40% growth':'Collecting water'), 'class="gd-cta" '+disabled(locked||!eligible(g,'water',i)))}
      <p>${b.pollinated?'Nectar goes into the shared hive at harvest.':'Let two different crops bloom in neighbouring beds to collect nectar.'}</p>`
  }
  function hive(){
    return `<small>Shared apiary</small><h3>${sig('bee')}${g.nectar} nectar</h3>
      <p>Grow different crops next to each other. At 60% growth both can bloom. Each pollinated harvest adds one nectar.</p>
      <div class="gd-seeds">${hiveGoods.map((o,k)=>btn('press',k,`${pic(o.id)}<span><b>${o.name}</b><em>${o.text}</em></span><strong>${o.cost} ◆</strong>`,disabled(locked||!eligible(g,'press',i,k)))).join('')}</div>
      <p>A dose goes into your Pack. Everyone draws from the same hive.</p>
      <div class="gd-summary">${g.picked<4?'Pick '+(4-g.picked)+' more crops for a six-charge barrel.':'Large barrel · 6 charges'}<p>One charge returns every 36 daylight seconds, or nine in rain.</p></div>`
  }
  function orders(){
    const done=G.save.gardenOrders
    return `<small>Personal orders · ${done.length} / ${commissions.length}</small><h3>Market baskets</h3>
    <p>Send goods from your Pack. Each basket earns coins, a supply item and 14 Survivor XP once.</p>
    <div class="gd-orders">${commissions.map((r,k)=>{
      const sent=done.includes(k)
      return `<div><div class="gd-pair"><b>${r.name}</b><strong>${sent?'Sent':r.gold+' coins'}</strong></div>
      ${sent?'':`<div class="gd-needs">${Object.entries(r.need).map(([id,n])=>`<span class="${G.count(id)>=n?'gd-ok':''}" title="${items[id].name}">${pic(id)}${G.count(id)}/${n}</span>`).join('')}</div>
      ${btn('deliver',k,'Send for '+items[r.reward].name,disabled(locked||!G.can(r.need)))}`}</div>`
    }).join('')}</div>`
  }
  const meters=`<div class="gd-supplies"><span>${sig('water')}${Math.floor(g.water)}/${capacity(g)} water</span><span>${sig('bee')}${g.nectar} nectar</span><span>${sig('sprout')}${g.picked} picked</span></div>`
  const where=Math.round(Math.hypot(G.p.x-gardenSite.x,G.p.z-gardenSite.z))
  const foot=away?btn('pin',0,'Mark garden · '+where+' m','class="gd-cta"'):status==='busy'?'Stand safely on foot to tend the garden.':pending?'Waiting for the shared garden…':view.note|| (G.net.code?'Shared garden · the world stays live':'Return to the field to let your crops grow.')
  return `<div class="gd">
    <section class="gd-field${away?' gd-away':''}">
      <div class="gd-head"><div><small>East of camp · ${ready} ripe</small><h2>Honeybell Garden</h2></div>
      <span>${sig(rain?'rain':'sun')}${rain?'Rain · +55% growth':'Day '+G.world.day}</span></div>
      <div ${away?'class="gd-map"':'id="garden-lens"'}>${board}</div>
      ${meters}
    </section>
    <section class="gd-pane">
      <nav>${[['beds','Beds'],['hive','Hive'],['orders','Orders']].map(([v,l])=>btn('tab',v,l,checked(v===tab))).join('')}</nav>
      <div class="gd-body" data-scroll="gd-${tab}-${i}-${b.seed??'empty'}">${tab==='orders'?orders():tab==='hive'?hive():c?tending():sowing()}</div>
      <div class="gd-note" role="status">${foot}</div>
    </section></div>`
}
