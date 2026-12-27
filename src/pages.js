// The growth and beast menus: hunter rank, masteries, companions, field guide.
import {castleBook} from './garrison-book.js'
import {createMenagerie} from './menagerie.js'
import {trees,trackIds,milestones,titleAt,need,RANKS,MASTERY} from './growth.js'
import {items} from './items.js'
import {styles,schools} from '../ape/styles.js'
import {styleXP,progressAt} from '../ape/experience.js'
import {sound} from '../ape/foley.js'
import {createTalents} from './talents.js'
import {createPortraits} from './portraits.js'
import {isResident,LAST} from './crowd.js'
const {min,max,round,floor}=Math,tau=Math.PI*2
// A ring that fills. With parts it becomes one arc for each rank.
export function ring(f,{size=56,w=4,parts=0,have=0,cls=''}={}){const r=size/2-w/2-1,c=size/2,l=tau*r;if(!parts)return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}"><circle cx="${c}" cy="${c}" r="${r}"/><circle class="f" cx="${c}" cy="${c}" r="${r}" style="stroke-dasharray:${(l*min(1,max(0,f))).toFixed(1)} ${l.toFixed(1)}"/></svg>`
  const g=parts>1?7:0,s=l/parts-g;return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}">${Array.from({length:parts},(_,i)=>`<circle class="${i<have?'f':''}" cx="${c}" cy="${c}" r="${r}" style="stroke-dasharray:${s.toFixed(1)} ${(l-s).toFixed(1)};stroke-dashoffset:${(-(i*(s+g)+g/2)).toFixed(1)}"/>`).join('')}</svg>`}
export const heartRow=n=>`<span class="hearts" title="${n} of 5 hearts">${Array.from({length:5},(_,i)=>`<svg viewBox="0 0 24 24" class="${i<n?'on':''}"><path d="M12 21C-8 8 7-1 12 8 17-1 32 8 12 21Z"/></svg>`).join('')}</span>`
export function createPages(G,{esc,glyph,pic,sel,bar}){
  const art=G.portraits=createPortraits(G),S=()=>G.save,g=()=>G.growth
  const reward=m=>[m.points?`<span class="gift">${glyph('star')}${m.points} skill ${m.points>1?'points':'point'}</span>`:'',m.stable?`<span class="gift">${glyph('paw')}${m.stable} stable places</span>`:'',m.coins?`<span class="gift coin">${m.coins}</span>`:'',...Object.entries(m.items||{}).map(([i,n])=>`<span class="gift">${pic(i)}${n>1?n+' ':''}${items[i].name}</span>`)].join('')
  const xpNow=()=>S().level>=RANKS?[1,'Highest rank']:[S().xp/need(S().level),`${S().xp} / ${need(S().level)} XP`]
  function rail(on){const s=S(),[f,t]=xpNow(),B=G.combat.book
    return `<nav class="rail"><button class="me ${on==='road'?'on':''}" data-do="grow" data-v="road"><span class="medal">${ring(f,{size:64,w:5})}<b>${s.level}</b></span><span><b>${titleAt(s.level)}</b><small>${t}</small>${s.perkPts?`<em>${s.perkPts} ${s.perkPts>1?'points':'point'} to spend</em>`:''}</span></button>
      <h5>Masteries</h5>${trackIds.map(k=>{const m=g().mastery(k),x=trees[k],free=s.perkPts&&x.nodes.some(n=>!g().why(n.id));return `<button class="${on===k?'on':''}" data-do="grow" data-v="${k}" style="--c:${x.color}">${glyph(x.icon)}<span><b>${x.name}</b><i class="thin"><i style="width:${m.need?m.have/m.need*100:100}%"></i></i></span><u class="${free?'free':''}">${m.level}</u></button>`}).join('')}
      <h5>Weapons</h5>${schools.map(k=>{const xp=k==='magic'?s.skills.magic.xp:s.schools[k]?.xp||0,[a,b]=progressAt(xp,styleXP);return `<button class="${on===k?'on':''}" data-do="grow" data-v="${k}" style="--c:${styles[k].color}">${glyph(styles[k].icon)}<span><b>${styles[k].name}</b><i class="thin"><i style="width:${b?a/b*100:100}%"></i></i></span><u class="${B.points(k)?'free':''}">${B.level(k)}</u></button>`}).join('')}</nav>`}
  const talents=createTalents(G,{sel,esc,glyph})
  function road(){const s=S(),[f,t]=xpNow(),src=Object.entries(s.src).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),sum=src.reduce((a,e)=>a+e[1],0),nx=milestones.find(m=>m.rank>s.level),name=k=>trees[k]?.name||'Jobs',col=k=>trees[k]?.color||'#b3ae98'
    return `<section class="stage road"><div class="top"><span class="medal huge">${ring(f,{size:168,w:9})}<b>${s.level}</b><small>Hunter rank</small></span><div><h2>${titleAt(s.level)}</h2><p class="xpt">${t}</p>${s.rested?`<p class="rested">Rested. The next ${s.rested*2} XP comes 50% faster.</p>`:'<p class="dim">Sleep in a bed to earn XP 50% faster for a while.</p>'}${nx?`<div class="nextup"><small>At rank ${nx.rank} you become a ${nx.title}</small><div>${reward(nx)}</div></div>`:''}</div></div>
      <h4>Where your XP came from</h4>${sum?`<div class="mix">${src.map(([k,n])=>`<i style="flex:${n};--c:${col(k)}" title="${name(k)} ${n} XP"></i>`).join('')}</div><div class="legend">${src.map(([k,n])=>`<span style="--c:${col(k)}">${name(k)} <b>${n}</b></span>`).join('')}</div>`:'<p class="dim">Everything counts: hunting, taming, gathering, building and travelling.</p>'}
      <h4>The road to rank ${RANKS}</h4><div class="miles">${milestones.map(m=>`<div class="mile ${s.level>=m.rank?'done':m===nx?'next':''}"><b>${m.rank}</b><strong>${m.title}</strong>${reward(m)}</div>`).join('')}</div></section>
      <section class="detail wide card"><h3>How you grow</h3><p>Every rank gives a skill point. Spend it in any mastery.</p><p>Doing a thing raises its mastery, and higher mastery opens deeper skills.</p><p>Each kind of weapon levels up on its own, by landing hits.</p><dl>${[['Health',G.stats.maxHealth],['Stamina',G.stats.maxStamina],['Mana',G.stats.maxMana],['Skill points spent',g().spent()],['Monsters slain',s.stats.kills||0],['Beasts tamed',s.stats.tamed||0]].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${g().spent()?`<button data-do="respec" ${s.coins<g().resetCost()?'disabled':''}>${s.coins<g().resetCost()?`Resetting costs ${g().resetCost()} coins`:sel.sure?`Yes, reset for ${g().resetCost()} coins`:'Take all points back'}</button>`:''}</section>`}
  const den=createMenagerie(G,{esc,glyph,pic,sel,art,heartRow,ring})
  // ---- townsfolk: a deterministic look for every resident number
  const jobs={stall:['Keeps a stall','pack'],walk:['Walks the streets','map'],guard:['Guards a gate','shield']},moved=()=>G.world.folk||[],shown=()=>sel.mb||moved()[0]?.id||G.folk.crowd.kinds[0]?.id||8506
  const guard=castleBook(G,{sel,art,pic,glyph,esc})
  function town(){if(sel.keep)return guard.screen();const id=shown(),l=moved(),me=l.find(f=>f.id===id),job=sel.job||me?.job||'stall',near=G.folk.find(id),nm=sel.mbname??me?.name??'',full=!me&&l.length>=24,crowd=G.folk.crowd.kinds.map(k=>k.id).filter(i=>!l.some(f=>f.id===i))
    const mate=f=>`<button class="mate ${f.id===id?'on':''}" data-do="mblook" data-v="${f.id}">${art.mug('mb-'+f.id)}<span><b>${esc(f.name||'Resident '+f.id)}</b><small>${f.name?'Resident '+f.id+' · ':''}${jobs[f.job][0]}</small></span></button>`
    return `<div class="stable town" style="--c:#7fd0c4"><div class="list roster">${G.helpers?'<button data-do="page" data-v="helpers" class="hr-link">Meebit helpers <small>Shift + N</small></button>':''}<h4>Moved in <small>${l.length} of 24</small></h4>${l.map(mate).join('')||'<p class="dim">Pick a face below and give them a job in Lanternrest.</p>'}<h4>Around the mire <small>${crowd.length}</small></h4><div class="faces">${crowd.map(i=>`<button class="${i===id?'on':''}" data-do="mblook" data-v="${i}" title="Resident ${i}" aria-label="Resident ${i}">${art.mug('mb-'+i)}</button>`).join('')}</div></div>
      <section class="show"><canvas data-live="mb-${id}:0"></canvas><div class="nameplate"><h2>${esc(me?.name||(me?'Resident '+id:near?.name)||'Reedfolk')}</h2><p>Resident #${id}</p></div>
        <div class="acts"><button data-do="mbstep" data-v="-1" aria-label="Previous Resident">‹</button><input id="mbnum" inputmode="numeric" maxlength="6" value="${id}" aria-label="Resident number, 1 to ${LAST}"><button data-do="mbstep" data-v="1" aria-label="Next Resident">›</button><button class="big" data-do="mbgo">Look up</button><button data-do="mbroll">Surprise me</button></div></section>
      <section class="detail wide card list">${guard.entry(id)}<h3>${me?'Lives in Lanternrest':'Invite them'}</h3><p class="dim">Resident number from 1 to ${LAST.toLocaleString('en-US')}. Choose a name and a job for your new neighbour.</p>
        <label class="field">Name <input id="mbname" maxlength="14" value="${esc(nm)}" placeholder="${esc(near?.name||'Optional')}"></label>
        <div class="jobs3">${Object.entries(jobs).map(([k,[t,g]])=>`<button data-do="mbjob" data-v="${k}" class="${job===k?'on':''}">${glyph(g)}${t}</button>`).join('')}</div>
        <button class="big wide" data-do="mbin" data-v="${id}" ${full?'disabled':''}>${full?'The town is full':me?'Save changes':'Move in'}</button>
        ${near?`<button data-do="mbfind" data-v="${id}">Mark them on the map</button>`:''}${me?`<button class="quiet" data-do="mbout" data-v="${id}">Send them away</button>`:''}
        <label class="only"><input type="checkbox" data-mbonly ${G.world.folkOnly?'checked':''} ${l.length?'':'disabled'}> Only people who moved in</label><p class="dim">Fill the streets and stalls with your residents.</p>
        ${!G.net.code&&!G.world.folkOnly?'<button data-do="mbshuffle">Shuffle townspeople</button>':''}</section></div>`}
  const look=n=>{if(!isResident(n)){G.hud.toast(`Resident numbers run from 1 to ${LAST.toLocaleString('en-US')}`);return}if(n!==shown()){sel.job=sel.mbname=null}sel.mb=n}
  const pages={town,skills(){const v=sel.grow??=talents.first();return `<div class="growth">${rail(v)}${v==='road'?road():talents.map(v)}</div>`},beasts:den.page}
  const acts={...guard.acts,
    node(v){sel.node=+v},
    train(v){const k=sel.school;if(G.combat.train(k,+v)){sel.burst=v;talents.complete();G.hud.school();sound('relic')}},
    mbshuffle(){
      G.world.faces=1+floor(Math.random()*1e9)
      G.folk.recast();G.persist()
      G.hud.toast('New faces in town. Your invited neighbours kept their jobs.')
    },
    mblook(v){look(+v)},mbstep(v){look((shown()-1+ +v+LAST)%LAST+1)},mbgo(){const val=document.querySelector('#mbnum').value.trim().replace(/^#/,'').replace(',','');look(/^\d+$/.test(val)?+val:0)},mbroll(){look(1+floor(Math.random()*LAST))},mbjob(v){sel.job=v},
    mbin(v){const id=+v;if(G.world.garrison?.crew.some(h=>h.mb===id))return G.hud.toast('Release from castle duty first');const me=moved().find(f=>f.id===id),name=(sel.mbname??me?.name??'').replace(/[^\p{L}\p{N} '_-]/gu,'').trim().slice(0,14);G.world.op({k:'folk',id,job:sel.job||me?.job||'stall',name});sel.mb=id;sel.job=sel.mbname=null;art.cheer();G.hud.toast(me?'Saved':`${name||'Resident '+id} moved into Lanternrest`)},
    mbout(v){const id=+v;G.world.op({k:'folk',id,job:''});sel.mb=id;sel.job=sel.mbname=null},mbfind(v){const h=G.folk.find(+v);if(h){G.marker={x:h.x,z:h.z,name:h.name};G.persist();G.ui.open('map',h.town==='city'?'city':null)}},
    skillGoal(){talents.toggle()},grow(v){sel.grow=v;sel.node=sel.perk=null;sel.showMoves=false;sel.sure=false;if(schools.includes(v))sel.school=v},perkpick(v){sel.perk=v},perk(v){sel.perk=v;if(G.growth.learn(v)){sel.burst=v;talents.complete()}},respec(){if(!sel.sure){sel.sure=true;return}sel.sure=false;G.growth.reset()},
    ...den.acts
  }
  return {pages,acts,art,den,guard,reward}
}
