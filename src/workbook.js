import {pieces,items} from './items.js'
import {homeCard} from './home-life.js'
const shelves={Homes:'Houses',Games:'Games',Plans:'Plans',Base:'Foundations',Walls:'Walls',Roofs:'Roofs',Living:'Furnishings',Decor:'Décor',Castle:'Castle',Star:'Favourites'}
const paths={
  Homes:'M1 12L12 3l11 9M5 10v11h14V10M10 21v-7h4v7',
  Games:'M3 9c1-4 4-4 9-3 5-1 8-1 9 3l1 8q-1 4-4 1l-3-3H9l-3 3q-3 3-4-1zM6 10h5M8.5 8v5M15 11h1m1-2h1',
  Plans:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  Base:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  Walls:'M2 5h20v14H2zM2 10h20M2 15h20M8 5v5m8 0v5m-8 0v4',
  Roofs:'M2 15L12 4l10 11-2 2-8-9-8 9zM8 16h8v4H8z',
  Living:'M2 12L12 3l10 9M5 10v11h14V10M10 21v-7h4v7',
  Decor:'M7 20h10M12 20v-9M12 15Q2 15 3 7q9 0 9 8m0-3Q12 3 21 3q0 9-9 9',
  Castle:'M3 21V4h4v4h3V4h4v4h3V4h4v17zM10 21v-6q2-4 4 0v6',
  Star:'M12 2l3 6.5 7 .9-5.1 5 1.4 7-6.3-3.5-6.3 3.5 1.4-7-5.1-5 7-.9z',
  Search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  Turn:'M5 7c3-4 17-3 17 4 0 8-20 8-20 0M5 3v5h6',
  Pin:'M9 3h10l-2 3v5l3 4H5l3-4V6zM12 15v7'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const shelf=(key,stars)=>p=>key==='Star'?stars.includes(p.id):key==='Homes'?p.cat===key||['cottage','feast','workshop'].includes(p.id):p.cat===key
const canMake=(G,p)=>Math.min(...Object.entries(G.build.cost(p)).map(([k,n])=>Math.floor(G.count(k)/n)))
const favourites=G=>Array.isArray(G.save.buildStars)?G.save.buildStars:[]
export function book(G,category,pic,descriptions){
  const B=G.build,key=Object.hasOwn(shelves,category)?category:'Plans'
  const stars=favourites(G)
  let selected,query='',only=false,qty=1
  const pool=()=>pieces.filter(p=>{
    const match=query? (p.name+' '+(p.desc||descriptions[p.id])+' '+shelves[p.cat]).toLowerCase().includes(query):shelf(key,stars)(p)
    return match&&(!only||canMake(G,p))
  }).sort((a,b)=>key==='Homes'?Number(b.cat==='Homes')-Number(a.cat==='Homes'):0)
  const stock=p=>canMake(G,p)>0
  const card=p=>{
    const i=pieces.indexOf(p)
    return `<div class="sample ${p===selected?'chosen':''}" data-part="${p.id}">
      <button class="bc-card" data-inspect="${i}" aria-pressed="${p===selected}">${pic('b-'+p.id)}<strong>${p.name}</strong>
        <small class="${stock(p)?'yes':''}">${stock(p)?'Ready to build':p.tiles?p.tiles.length+' pieces':'Need supplies'}</small></button>
      <button class="quickpick" data-do="bpick" data-v="${i}" title="Place ${p.name}" aria-label="Place ${p.name}">+</button>
      <button class="bookmark" data-star="${i}" aria-label="Favourite ${p.name}" aria-pressed="${stars.includes(p.id)}">${icon('Star')}</button></div>`
  }
  function list(){
    const all=pool()
    if(!all.includes(selected))selected=all.includes(pieces[B.index])?pieces[B.index]:all[0]
    return all.map(card).join('')||'<p class="rest-note">No matches. Try another search, clear the filter or star a piece to save it here.</p>'
  }
  function mount(){
    const root=document.querySelector('#menu .workbook')
    if(!root||root.dataset.attached)return
    root.dataset.attached='1'
    const q=s=>root.querySelector(s),grid=q('.samples'),info=q('.model-card')
    function model(action){
      let cut=false
      try{cut=B.modelView(q('.maquette'),selected,action)}
      catch{
        // Keep the controls usable on devices that allow only one WebGL context.
        q('.maquette').innerHTML=pic('b-'+selected.id)
        q('.spin').hidden=true;q('.drag').hidden=true
      }
      const button=q('[data-cut]')
      if(button){
        const upstairs=selected.cat==='Homes'&&selected.tiles.some(t=>t.k==='floor'&&t.y>=2.8)
        button.textContent=cut===1&&upstairs?'Upstairs':cut?'Show roof':'Inside'
        q('.model-caption').textContent=cut===2?'Upper floor':cut?'Ground floor':selected.tiles.length+' pieces'
      }
    }
    function detail(){
      const p=selected
      q('.selection-title').textContent=query?'Search results':shelves[key]
      q('.match-count').textContent=pool().length+' designs'
      if(!p){info.innerHTML='<p class="rest-note">Select a design to inspect its model and materials.</p>';return}
      const cut=p.tiles?.some(t=>['roof','ridge','patina','cupola'].includes(t.k))
      info.innerHTML=`<div class="model-stage"><div class="maquette"></div>
        <small class="model-caption">${p.tiles?p.tiles.length+' pieces':shelves[p.cat]}</small>
        <div class="spin">${cut?'<button data-cut>Inside</button>':''}<button data-turn aria-label="Rotate model">${icon('Turn')}</button></div>
        <small class="drag">Drag to turn</small></div>
        <div class="bill" data-scroll="bill"><h2>${p.name}</h2><p>${p.desc||descriptions[p.id]}</p>
        ${p.cat==='Homes'?'<button data-plot>Find open ground nearby</button>':''}
        <div class="quantity"><b>Materials</b><button data-less aria-label="One fewer">−</button><output></output><button data-more aria-label="One more">+</button></div>
        <div class="resources"></div></div>
        <div class="draft-actions"><button data-pin></button><button class="lay" data-do="bpick" data-v="${pieces.indexOf(p)}">Place ${p.tiles?'plan':'piece'} →</button></div>`
      costs();model()
    }
    function costs(){
      if(!selected)return
      q('output').textContent='× '+qty
      q('[data-less]').disabled=qty<=1;q('[data-more]').disabled=qty>=20
      q('.resources').innerHTML=Object.entries(B.cost(selected)).map(([k,n])=>{
        const have=G.count(k),need=n*qty
        return `<div class="${have>=need?'enough':'scarce'}" title="${items[k].name} · ${have>=need?'Enough':'Need '+(need-have)+' more'}">${pic(k)}<span>${items[k].name}<b>${have} / ${need}</b></span></div>`
      }).join('')
      const on=G.save.buildGoal?.id===selected.id&&G.save.buildGoal.n===qty
      q('[data-pin]').innerHTML=icon('Pin')+(on?'Unpin':'Track')
      q('[data-pin]').setAttribute('aria-pressed',String(on))
    }
    function reset(){qty=1;grid.innerHTML=list();grid.scrollTop=0;detail()}
    q('input').oninput=e=>{query=e.target.value.trim().toLowerCase();reset()}
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b)return
      const d=b.dataset
      if('sieges' in d)return G.siege.open()
      if('plot' in d){
        if(G.rooms.active){b.textContent='Go outside to search';return}
        const plan=selected
        b.disabled=true;b.textContent='Checking the terrain…'
        B.scoutPlot(plan,()=>b.isConnected).then(site=>{
          if(!b.isConnected)return
          b.disabled=false
          if(!site){b.textContent='No open plot within 120 m';return}
          G.marker={x:site.x,z:site.z,id:'plot-'+plan.id,name:plan.name+' plot'}
          G.persist()
          b.textContent='Plot marked · '+Math.round(Math.hypot(G.p.x-site.x,G.p.z-site.z))+' m away'
        })
        return
      }
      if(d.inspect!==undefined){
        selected=pieces[+d.inspect];qty=1
        for(const el of grid.children){
          const active=el.dataset.part===selected.id
          el.classList.toggle('chosen',active);el.querySelector('.bc-card')?.setAttribute('aria-pressed',String(active))
        }
        detail()
      }else if(d.star!==undefined){
        const id=pieces[+d.star].id,i=stars.indexOf(id)
        if(i<0)stars.push(id);else stars.splice(i,1)
        G.save.buildStars=stars;G.persist()
        b.setAttribute('aria-pressed',String(i<0))
        if(key==='Star')reset()
      }else if('ready' in d){only=!only;b.setAttribute('aria-pressed',String(only));reset()}
      else if('turn' in d)model('turn')
      else if('cut' in d)model('cut')
      else if('more' in d||'less' in d){qty+=('more' in d?1:-1);costs()}
      else if('pin' in d){
        G.save.buildGoal=b.getAttribute('aria-pressed')==='true'?null:{id:selected.id,n:qty}
        G.persist();costs()
      }
    }
    detail()
  }
  queueMicrotask(mount)
  return `<div class="workbook">
    <nav class="shelves" aria-label="Building categories"><b>Builder’s book</b>${Object.entries(shelves).map(([k,title])=>
      `<button data-do="bcat" data-v="${k}" class="${k===key?'current':''}">${icon(k)}${title}</button>`).join('')}<button data-sieges title="Siege table · Shift + B">${icon('Castle')}Sieges · PvP</button></nav>
    <section class="catalogue"><div class="search-line"><label>${icon('Search')}<input type="search" placeholder="Search all designs" aria-label="Search all designs" maxlength="56"></label><button data-ready aria-pressed="false">Buildable</button></div>
      ${key==='Homes'?homeCard(G):''}<div class="shelf-title"><h2 class="selection-title"></h2><small class="match-count"></small></div>
      <div class="samples" data-scroll="shelf-${key}">${list()}</div>
    </section><section class="model-card"></section></div>`
}
