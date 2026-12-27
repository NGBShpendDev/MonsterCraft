import {species,sites,fishAt,reelStep} from './river-rules.js'
import {biomes,biomeAt} from './layout.js'
import {items} from './items.js'
import {height} from './world.js'
import {sound} from '../ape/foley.js'
import {riverArt} from './river-art.js'

const {hypot,round,max}=Math
const gear={
  line:['Braided line','Cuts strain on the reel by 30%.',{fibre:6,resin:2}],
  lure:['Shard spinner','Bites arrive 25% sooner. Rare fish bite twice as often.',{shell:2,ore:1}],
  fins:['Reed fins','Swim 25% faster above and below the surface.',{fibre:8,hide:2}],
  lung:['Air bell','Extends each dive by 50%. Stacks with Marsh Lungs.',{shell:3,crystal:1,resin:2}]
}
const distance=(o,p)=>hypot(o.x-p.x,o.z-p.z)
const btn=(act,key,name,props='')=>`<button data-do="river" data-k="${act}" data-v="${key}" ${props}>${name}</button>`
function plate(i){
  const [,color]=species[i],rise=[17,23,12,24,19,14,25,11][i]
  return `<svg aria-hidden="true" viewBox="0 0 154 82" style="color:#${color}"><g fill="currentColor">
    <path opacity=".64" d="M103 40 Q120 35 139 ${12+i*2} L134 40 L141 ${72-i*2}Z M46 33 Q70 3 96 ${5+i*3} L89 35 M60 48 L81 74 L88 51Z"/>
    <path d="M10 41 Q42 ${41-rise*2} 111 38 L111 44 Q48 ${41+rise*2} 10 41Z"/>
    <path fill="#fff" opacity=".46" d="M14 44 Q57 ${42+rise*.94} 106 43 Q50 ${42+rise*1.86} 14 44"/>
    <path stroke="#0e373c" stroke-width="2" opacity=".55" fill="none" d="M38 31 Q31 42 39 51 M49 40l20 9 -6 -10Z"/>
    <circle cx="26" cy="38" r="3.8" fill="#092127"/><circle cx="25" cy="37" r="1" fill="white"/>
    ${Array.from({length:2+i%4},(_,k)=>`<path d="M${52+k*10} ${36-rise*.27}l7 ${rise*.45}" stroke="#173944" opacity=".35" stroke-width="4"/>`).join('')}</g></svg>`
}
export function createRiver(G){
  const book=G.save.waters??={records:{},sites:[],gear:{},fight:false}
  const {records,gear:owned}=book
  const found=o=>book.sites.includes(o.id)
  const night=()=>G.world.clock<.24||G.world.clock>.75
  let tab='fish',lift=0,echo=0,alert=false
  const art=riverArt(G,sites,found,species)
  const meter=document.createElement('div')
  meter.id='sounder';meter.hidden=true
  document.querySelector('#hud').append(meter)
  function page(){
    const count=Object.keys(records).length
    const intro={fish:'Face open water from the bank. Press E to cast, then press E when the float dips. Fish count toward cooking, jobs and fishing skill.',
      sites:'Follow a pin to the bubbles. Swim with C to dive and Space to rise. Press Q to locate a relic. Hold E beside the chest to bring it up.',
      gear:'Build permanent upgrades from your pack. Choose Quick for a single pull or Reel for bonus catches. In Reel, hold E on slack and release under strain.'}
    const body=tab==='fish'?species.map(([name,,size,b,where],i)=>{
      const r=records[i],active=i===5?G.rain>.2:i===6?!night():i===7?night():b===biomeAt(G.p.x,G.p.z)
      return `<article class="specimen ${r?'logged':''}">${plate(i)}<small>${where}${active?' · In season':''}</small>
      <h3>${name}</h3><span>${r?r.n+' caught · Best '+r.best+' cm':'Unseen · up to '+size+' cm'}</span></article>`
    }).join(''):tab==='sites'?[...sites].sort((a,b)=>distance(G.p,a)-distance(G.p,b)).map(o=>{
      const got=found(o),pin=G.marker?.id===o.id
      return `<article><small>${biomes[biomeAt(o.x,o.z)]} · ${round(distance(G.p,o))} m</small>
        <h3>${o.name}</h3><p>${got?o.lore:'Bed at '+(-height(o.x,o.z)).toFixed(1)+' m · 2 shells + crystal'}</p>
        ${got?'<span>Recovered</span>':btn('pin',o.id,pin?'Clear pin':'Mark on map','class="big"')}</article>`
    }).join(''):Object.entries(gear).map(([k,[name,desc,cost]])=>`<article><h3>${name}</h3><p>${desc}</p>
      ${owned[k]?'<span>Equipped</span>':'<p>'+Object.entries(cost).map(([id,n])=>items[id].name+' '+G.count(id)+'/'+n).join(' · ')+'</p>'+btn('build',k,'Make',G.can(cost)?'class="big"':'disabled')}</article>`).join('')
    return `<section class="river-log"><div class="river-head"><div><small>Field journal &nbsp; / &nbsp; ${count} of 8 fish &nbsp; · &nbsp; ${book.sites.length} of 6 relics</small><h2>River log</h2></div>
      <nav>${[['fish','Fish'],['sites','Dive sites'],['gear','Tackle']].map(([k,t])=>btn('tab',k,t,'aria-pressed="'+(k===tab)+'"')).join('')}</nav></div>
      <p>${intro[tab]}</p>${tab==='gear'?'<div class="reel-mode">Catch style '+btn('mode','quick','Quick','aria-pressed="'+!book.fight+'"')+btn('mode','reel','Reel','aria-pressed="'+book.fight+'"')+'</div>':''}
      <div class="river-grid ${tab}" data-scroll="river-${tab}">${body}</div></section>`
  }
  function act(k,v,mark){
    if(k==='tab'){tab=v;return}
    if(k==='pin'){
      const o=sites.find(s=>s.id===v)
      if(!o||found(o))return
      mark(G.marker?.id===v?null:o);G.ui.close();return
    }
    if(k==='mode')book.fight=v==='reel'
    if(k==='build'){
      const spec=gear[v]
      if(!spec||owned[v]||!G.can(spec[2]))return
      G.pay(spec[2]);owned[v]=true;sound('relic');G.hud.toast(spec[0]+' equipped')
    }
    G.persist()
  }
  function cast(f){
    f.fight=book.fight
    const b=biomeAt(f.x,f.z)
    f.kind=fishAt(b,G.rain>.2,night(),owned.lure,Math.random())
    f.bite*=owned.lure?.75:1
  }
  function caught(f,perfect){
    const [name,,size]=species[f.kind],first=!records[f.kind]
    const r=records[f.kind]??={best:0,n:0}
    const length=round(size*(.42+.42*Math.random()+(perfect?.06:0)+(f.fight?.1:0)))
    const best=length>r.best
    art.jump(f,length)
    r.best=max(length,r.best);r.n++
    if(first||f.fight)G.give('shell',1,true)
    if(f.fight)G.harvest('fish',1)
    if(first&&Object.keys(records).length===species.length){
      G.coins(125);G.hud.banner('Master angler','All eight species · 125 coins')
    }
    G.hud.toast(name+' · '+length+' cm'+(first?' · New species':best?' · Best yet':'')+(perfect?' · Clean catch':''))
    G.persist()
  }
  function pull(f,dt,held){
    const previous=f.surge,status=reelStep(f,dt,held,owned.line)
    if(f.surge&&!previous)G.water.ripple(f.x,f.z,2)
    return status
  }
  function recover(o){
    if(found(o))return
    book.sites.push(o.id)
    if(G.marker?.id===o.id)G.marker=null
    const done=book.sites.length===sites.length
    G.give('shell',2,true);G.give('crystal',1,true);G.xp(28,'wayfinder');G.coins(done?130:30)
    G.fx.emit(G.p,0x9fffee,1.8,22);sound('relic')
    G.hud.banner(o.name,done?'All six relics · 130 coins':o.lore)
    G.persist()
  }
  function tick(dt,I){
    const p=G.p,w=G.player.swim
    art.tick(dt)
    echo=max(0,echo-dt)
    if(!w.active||G.player.dead||G.ui.modal||G.talking||G.build.active){
      lift=0;alert=false;meter.hidden=true;return
    }
    let closest,d=Infinity
    for(const o of sites)if(!found(o)&&distance(o,p)<d){closest=o;d=distance(o,p)}
    if(I.hit('dodge')&&echo<=3){
      echo=5;art.pulse();sound('splash')
    }
    const near=d<3,ready=near&&w.depth>.23&&Math.abs(p.y-height(closest.x,closest.z))<1.45
    lift=ready&&I.down('use')?lift+dt:0
    if(lift>=1){recover(closest);lift=0;meter.hidden=true;return}
    const low=w.breath<.28||w.forced
    if(low&&!alert)G.hud.toast('Low air · Hold Space to rise')
    alert=low
    let msg=I.pad?'L2 dive · × rise · ○ scan':'C dive · Space rise · Q scan'
    if(near)msg=ready?(I.pad?'Hold □':'Hold E')+' · '+closest.name:'Dive to '+closest.name
    else if(echo>0||d<24){
      if(!closest)msg='All relics recovered'
      else{
        const angle=Math.atan2(closest.x-p.x,p.z-closest.z)-G.player.yaw
        msg=['↑','↗','→','↘','↓','↙','←','↖'][(8+round(angle*4/Math.PI))%8]+' '+closest.name+' · '+round(d)+' m'
      }
    }
    if(low)msg=w.forced?'Rising for air':I.pad?'Low air · Hold ×':'Low air · Hold Space'
    meter.hidden=false;meter.classList.toggle('air-low',low)
    const label='<b>'+w.depth.toFixed(1)+' m &nbsp; · &nbsp; Air '+round(w.breath*100)+'%</b><i></i>'+msg+(lift?'<i class="salvage"></i>':'')
    if(meter._label!==label){meter.innerHTML=label;meter._label=label}
    meter.style.setProperty('--air',100*w.breath+'%')
    if(lift)meter.style.setProperty('--lift',100*lift+'%')
  }
  return {page,act,cast,caught,pull,tick,sites,owned,get reach(){return lift}}
}
