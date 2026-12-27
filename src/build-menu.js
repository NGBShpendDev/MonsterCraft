import {items,pieces} from './items.js'
const descriptions={
  foundation:'Start here. Snaps to nearby foundations, even over shallow water.',
  floor:'Add a storey above a wall or extend an existing deck.',
  pillar:'Support a raised floor on a timber column.',
  stairs:'Climb one floor. Leave the space above the steps open.',
  ramp:'Connect a foundation to lower ground.',
  wall:'A full timber panel with a diagonal brace.',
  window:'A timber panel with a firing window.',
  door:'A permanently open doorway. Use a portcullis for a working gate.',
  half:'A waist-high railing for a balcony.',
  stonewall:'Heavy masonry. The strongest barrier in a siege.',
  fence:'A light boundary for a garden or animal pen.',
  spikes:'Wound and slow hostile beasts that touch the stakes.',
  roof:'Slope a thatched roof up from a wall.',
  ridge:'Cap a roof or cover a single tile.',
  gable:'Finish the end of a pitched roof.',
  campfire:'Cook food and prepare bait with E.',
  bench:'Forge equipment and tools with E.',
  bed:'Set your return point or sleep at night. Furnish a covered room for longer stamina recovery.',
  chest:'Store supplies. Move a filled chest without emptying it.',
  torch:'A torch for the path home.',
  planter:'Harvest herbs and petals. Regrows with the world clock.',
  table:'Serve cooked food for stamina and protection. Comfort extends the effect.',
  banner:'Mark your camp on the world map.'
}
const labels={Base:'Foundations',Roofs:'Roofing',Living:'Home'}
const help={
  Plans:'Turn with R. The full cost includes every piece. You can edit each one after building.',
  Castle:'Use E at a war standard to defend against three waves. The host can repair damaged walls. All damage clears after battle.',
  Decor:'Add different decorations around a covered bed or table to improve comfort. X switches the quarter-metre grid on and off.',
  Living:'A floor, two walls and a roof give one comfort. Each different decoration nearby adds one more, up to four.'
}
export function buildMenu(G,category,pic){
  const B=G.build,cats=['Plans','Base','Walls','Roofs','Living','Decor','Castle']
  const cat=cats.includes(category)?category:'Plans'
  const cards=pieces.map((p,i)=>{
    if(p.cat!==cat)return ''
    const bill=B.cost(p)
    const costs=Object.entries(bill).map(([k,n])=>'<span class="'+(G.count(k)<n?'short':'')+'">'+G.count(k)+'/'+n+' '+items[k].name+'</span>').join('')
    return `<button data-do="bpick" data-v="${i}" class="bc-card ${B.index===i?'on':''}">
      ${pic('b-'+p.id)}<span><b>${p.name}</b><small>${p.desc||descriptions[p.id]}</small>
      <span class="bc-price">${costs}</span></span></button>`
  }).join('')
  return `<div class="bc-head"><h2>Builder’s book</h2><span>In pack / needed</span></div>
    <nav class="pills">${cats.map(k=>`<button class="${k===cat?'on':''}" data-do="bcat" data-v="${k}">${labels[k]||k}</button>`).join('')}</nav>
    <p class="bc-help">${help[cat]||'Choose a piece to preview. Green means ready to build. Click to place, or B to leave.'}</p>
    <div class="bc-cards ${cat==='Plans'?'plans':''}">${cards}</div>`
}
export function buildBar(G,pic,cost){
  const B=G.build,p=pieces[B.index]
  const tips={remove:'Click to salvage · E to move furniture',dig:'Hold click to dig · Scroll to resize',raise:'Hold click to raise · 1 clay · Scroll to resize'}
  const tools=[['build','Build'],['remove','Salvage'],['dig','Dig'],['raise','Raise']]
  const head='<div class="tools"><span class="on"><kbd>Tab</kbd>Book</span>'+tools.map(([k,t],i)=>
    `<span class="${B.tool===k?'on':''}"><kbd>${i+1}</kbd>${t}</span>`).join('')+'<span><kbd>B</kbd>Done</span></div>'
  if(tips[B.tool])return head+'<div class="costs">'+tips[B.tool]+'</div>'
  const strip=[-2,-1,0,1,2].map(d=>{
    const q=pieces[(B.index+d+pieces.length)%pieces.length]
    return `<div class="${d?'':'on'}">${pic('b-'+q.id)}<small>${q.name}</small></div>`
  }).join('')
  const tip=B.moving?'Click to move · Right click to cancel':'Scroll to choose · Click to place'
  return head+'<div class="strip">'+strip+'</div><div class="costs">'+(B.moving?'':cost(G,B.cost(p)))+
    '<span class="tip">'+tip+' · R turn'+(p.free?' · X grid '+(B.grid?'on':'off'):'')+'</span></div>'
}
