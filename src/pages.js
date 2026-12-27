// The growth and beast menus: hunter rank, masteries, companions, field guide.
import {trees,trackIds,gates,milestones,titleAt,need,nodeOf,guideSteps,guidePoints,guideTier,RANKS,MASTERY} from './growth.js'
import {tames,diets,traits,roles,skillLevels,petNeed,PETCAP,hearts,skillsOf,weakAt} from './pets.js'
import {species,tints} from './beasts.js'
import {items,recipes} from './items.js'
import {styles,schools} from '../ape/styles.js'
import {styleXP,progressAt} from '../ape/experience.js'
import {createPortraits} from './portraits.js'
import {isResident,LAST} from './crowd.js'
const {min,max,round,floor}=Math,tau=Math.PI*2
// A ring that fills. With parts it becomes one arc for each rank.
export function ring(f,{size=56,w=4,parts=0,have=0,cls=''}={}){const r=size/2-w/2-1,c=size/2,l=tau*r;if(!parts)return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}"><circle cx="${c}" cy="${c}" r="${r}"/><circle class="f" cx="${c}" cy="${c}" r="${r}" style="stroke-dasharray:${(l*min(1,max(0,f))).toFixed(1)} ${l.toFixed(1)}"/></svg>`
  const g=parts>1?7:0,s=l/parts-g;return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}">${Array.from({length:parts},(_,i)=>`<circle class="${i<have?'f':''}" cx="${c}" cy="${c}" r="${r}" style="stroke-dasharray:${s.toFixed(1)} ${(l-s).toFixed(1)};stroke-dashoffset:${(-(i*(s+g)+g/2)).toFixed(1)}"/>`).join('')}</svg>`}
export const heartRow=n=>`<span class="hearts" title="${n} of 5 hearts">${Array.from({length:5},(_,i)=>`<svg viewBox="0 0 24 24" class="${i<n?'on':''}"><path d="M12 21C-8 8 7-1 12 8 17-1 32 8 12 21Z"/></svg>`).join('')}</span>`
export function createPages(G,{esc,glyph,pic,sel,bar,fightTree}){
  const art=G.portraits=createPortraits(G),S=()=>G.save,g=()=>G.growth
  const reward=m=>[m.points?`<span class="gift">${glyph('star')}${m.points} skill ${m.points>1?'points':'point'}</span>`:'',m.stable?`<span class="gift">${glyph('paw')}${m.stable} stable places</span>`:'',m.coins?`<span class="gift coin">${m.coins}</span>`:'',...Object.entries(m.items||{}).map(([i,n])=>`<span class="gift">${pic(i)}${n>1?n+' ':''}${items[i].name}</span>`)].join('')
  const xpNow=()=>S().level>=RANKS?[1,'Highest rank']:[S().xp/need(S().level),`${S().xp} / ${need(S().level)} XP`]
  function rail(on){const s=S(),[f,t]=xpNow(),B=G.combat.book
    return `<nav class="rail"><button class="me ${on==='road'?'on':''}" data-do="grow" data-v="road"><span class="medal">${ring(f,{size:64,w:5})}<b>${s.level}</b></span><span><b>${titleAt(s.level)}</b><small>${t}</small>${s.perkPts?`<em>${s.perkPts} ${s.perkPts>1?'points':'point'} to spend</em>`:''}</span></button>
      <h5>Masteries</h5>${trackIds.map(k=>{const m=g().mastery(k),x=trees[k],free=s.perkPts&&x.nodes.some(n=>!g().why(n.id));return `<button class="${on===k?'on':''}" data-do="grow" data-v="${k}" style="--c:${x.color}">${glyph(x.icon)}<span><b>${x.name}</b><i class="thin"><i style="width:${m.need?m.have/m.need*100:100}%"></i></i></span><u class="${free?'free':''}">${m.level}</u></button>`}).join('')}
      <h5>Weapons</h5>${schools.map(k=>{const xp=k==='magic'?s.skills.magic.xp:s.schools[k]?.xp||0,[a,b]=progressAt(xp,styleXP);return `<button class="${on===k?'on':''}" data-do="grow" data-v="${k}" style="--c:${styles[k].color}">${glyph(styles[k].icon)}<span><b>${styles[k].name}</b><i class="thin"><i style="width:${b?a/b*100:100}%"></i></i></span><u class="${B.points(k)?'free':''}">${B.level(k)}</u></button>`}).join('')}</nav>`}
  const X=[9,29,50,71,91],Y=y=>15+y*.74
  function treePage(k){const x=trees[k],m=g().mastery(k),s=S(),n=nodeOf[sel.perk]?.track===k?nodeOf[sel.perk]:nodeOf[x.nodes.find(n=>!g().why(n.id))?.id||x.nodes[0].id],r=g().rank(n.id),why=g().why(n.id)
    const links=x.nodes.flatMap(q=>q.from.map(f=>{const a=nodeOf[f],x0=X[a.tier],x1=X[q.tier],y0=Y(a.y),y1=Y(q.y),on=g().rank(f)&&g().rank(q.id);return `<path class="${on?'on':g().rank(f)?'half':''}" d="M${x0} ${y0}C${(x0+x1)/2} ${y0} ${(x0+x1)/2} ${y1} ${x1} ${y1}"/>`})).join('')
    return `<section class="stage" style="--c:${x.color}"><div class="crest">${glyph(x.icon)}</div><header><h3>${x.name}</h3><p>${x.how} to raise this mastery. ${x.each}</p><div class="lvl"><b>Mastery ${m.level}</b><div class="bar xp"><i style="width:${m.need?m.have/m.need*100:100}%"></i></div><small>${m.need?`${m.have} / ${m.need}`:'Complete'}</small></div></header>
      <div class="web">${gates.map((q,i)=>`<div class="gate ${m.level>=q?'open':''}" style="left:${X[i]}%"><span>${i?m.level>=q?'Open':'Mastery '+q:'Start'}</span></div>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none">${links}</svg>
      ${x.nodes.map(q=>{const h=g().rank(q.id),w=g().why(q.id);return `<button class="skill ${h?'own':''} ${h>=q.max?'full':''} ${!w?'can':''} ${q.id===n.id?'on':''} ${q.tier>2?'great':''}" data-do="perkpick" data-v="${q.id}" style="left:${X[q.tier]}%;top:${Y(q.y)}%"><span class="orb">${ring(0,{size:60,w:4,parts:q.max,have:h})}${glyph(q.icon)}</span><small>${q.name}</small></button>`}).join('')}</div></section>
      <section class="detail wide card" style="--c:${x.color}"><span class="orb big">${ring(0,{size:96,w:5,parts:n.max,have:r})}${glyph(n.icon)}</span><h3>${n.name}</h3><small>${n.max>1?`Rank ${r} of ${n.max}`:r?'Learned':'One rank'}</small>
        ${r?`<div class="now"><small>Now</small><p>${n.text(r)}</p></div>`:''}${r<n.max?`<div class="next"><small>${r?'Next rank':'Effect'}</small><p>${n.text(r+1)}</p></div>`:''}
        <button class="big wide" data-do="perk" data-v="${n.id}" ${why?'disabled':''}>${why||'Learn for 1 point'}</button><p class="dim">${s.perkPts} skill ${s.perkPts===1?'point':'points'} left. You earn one every rank.</p></section>`}
  function road(){const s=S(),[f,t]=xpNow(),src=Object.entries(s.src).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),sum=src.reduce((a,e)=>a+e[1],0),nx=milestones.find(m=>m.rank>s.level),name=k=>trees[k]?.name||'Jobs',col=k=>trees[k]?.color||'#b3ae98'
    return `<section class="stage road"><div class="top"><span class="medal huge">${ring(f,{size:168,w:9})}<b>${s.level}</b><small>Hunter rank</small></span><div><h2>${titleAt(s.level)}</h2><p class="xpt">${t}</p>${s.rested?`<p class="rested">Rested. The next ${s.rested*2} XP comes 50% faster.</p>`:'<p class="dim">Sleep in a bed to earn XP 50% faster for a while.</p>'}${nx?`<div class="nextup"><small>At rank ${nx.rank} you become a ${nx.title}</small><div>${reward(nx)}</div></div>`:''}</div></div>
      <h4>Where your XP came from</h4>${sum?`<div class="mix">${src.map(([k,n])=>`<i style="flex:${n};--c:${col(k)}" title="${name(k)} ${n} XP"></i>`).join('')}</div><div class="legend">${src.map(([k,n])=>`<span style="--c:${col(k)}">${name(k)} <b>${n}</b></span>`).join('')}</div>`:'<p class="dim">Everything counts: hunting, taming, gathering, building and travelling.</p>'}
      <h4>The road to rank ${RANKS}</h4><div class="miles">${milestones.map(m=>`<div class="mile ${s.level>=m.rank?'done':m===nx?'next':''}"><b>${m.rank}</b><strong>${m.title}</strong>${reward(m)}</div>`).join('')}</div></section>
      <section class="detail wide card"><h3>How you grow</h3><p>Every rank gives a skill point. Spend it in any mastery.</p><p>Doing a thing raises its mastery, and higher mastery opens deeper skills.</p><p>Each kind of weapon levels up on its own, by landing hits.</p><dl>${[['Health',G.stats.maxHealth],['Stamina',G.stats.maxStamina],['Mana',G.stats.maxMana],['Skill points spent',g().spent()],['Monsters slain',s.stats.kills||0],['Beasts tamed',s.stats.tamed||0]].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${g().spent()?`<button data-do="respec" ${s.coins<g().resetCost()?'disabled':''}>${s.coins<g().resetCost()?`Resetting costs ${g().resetCost()} coins`:sel.sure?`Yes, reset for ${g().resetCost()} coins`:'Take all points back'}</button>`:''}</section>`}
  // ---- beasts
  const status=q=>q.down>0?['Recovering',`${Math.ceil(q.down/60)} min`,'bad']:G.pets.isOut(q)?['With you','','good']:['Resting','','']
  const hpOf=q=>{const e=G.pets.out.find(e=>e.q===q);return e&&!e.fallen?e.hp/e.max:q.hp}
  const pills=on=>`<nav class="pills beastnav"><button data-do="btab" data-v="mine" class="${on==='mine'?'on':''}">Companions <small>${S().pets.length} of ${g().stable()}</small></button><button data-do="btab" data-v="guide" class="${on==='guide'?'on':''}">Field guide <small>${Object.keys(S().guide).length} of ${Object.keys(species).length}</small></button>${on==='mine'&&S().pets.length?`<span class="stances">${[['guard','Defend me'],['wild','Hunt freely'],['calm','Do not fight']].map(([k,t])=>`<button data-do="stance" data-v="${k}" class="${S().stance===k?'on':''}">${t}</button>`).join('')}</span>`:''}</nav>`
  const preview=(kind,small=false)=>`<div class="beast-view ${small?'compact':''}">${[
    ['idle','Rest'],['move','Run'],['attack','Strike'],...(kind==='heron'?[['fly','Fly']]:[])
  ].map(([id,label])=>`<button data-do="beastView" data-v="${id}" aria-pressed="${(sel.view||'idle')===id}">${label}</button>`).join('')}</div>`
  function supplies(id){
    const recipe=recipes.find(r=>r.id===id)
    const cost=Object.entries(recipe.cost).map(([i,n])=>`<span class="${G.count(i)<n?'missing':''}">${items[i].name} ${G.count(i)}/${n}</span>`).join('')
    return `<div class="beast-supply">
      <div>${pic(id)}<span><b>${items[id].name} ×${G.count(id)}</b><small>${recipe.at==='bench'?'Workbench or smith':'Craft by hand'}</small></span>
      <button data-do="keeperRecipe" data-v="${id}">Recipe</button></div><small>${cost}</small></div>`
  }
  function care(q,t,h,out){
    const bond=Math.floor(q.bond),mounted=G.player.mount?.q===q
    const until=Math.min(100,20*(h+1))-bond
    return `<div class="companion-care">
      <div><b>Bond · ${bond}/100</b><small>${until?until+' to next heart':'Kindred'}</small></div>
      <div class="bond-meter"><i style="width:${bond}%"></i></div>
      <small>${q.full>0?'Full · '+Math.ceil(q.full)+'s until food builds bond':'Feed for health and bond'}${out&&!mounted?(q.pet>0?' · Pet again in '+Math.ceil(q.pet)+'s':' · Hold E nearby to pet'):''}</small>
      ${t.ride?`<div class="ride-ready"><b>${t.fly?glyph('wing'):glyph('paw')}${h<2?40-bond+' bond to ride':!G.count('saddle')?'Needs a saddle':mounted?'In the saddle':out?'Ready to ride':'Call to ride'}</b>
        ${out&&!mounted&&h>=2&&G.count('saddle')&&!G.player.mount?`<button data-do="petRide" data-v="${q.id}">Ride now</button>`:''}</div>
        ${!G.count('saddle')?supplies('saddle'):''}
        ${t.fly?'<small>Space to climb · F to coast · C to dive</small>':t.swim?'<small>Swims across deep water</small>':''}`:''}
    </div>`
  }
  function mine(){const s=S();if(!s.pets.length)return pills('mine')+`<div class="nobeasts"><div><h2>Your stable is empty</h2><p>Start with a Moss Stag in a forest clearing.</p><ol><li><b>Wear it down</b>Fight until its health is low. A Moss Stag only needs a quiet approach.</li><li><b>Throw bait</b>Face a stag within 19 m and press T to throw Sweet Bait.</li><li><b>Calm it by hand</b>Hold E while calm. Release at the bell for extra trust. Wait for green before holding again.</li><li><b>Raise it</b>It levels up, learns skills, fights beside you and may carry you.</li></ol>${supplies("bait-sweet")}<button class="big" data-do="btab" data-v="guide">Open the field guide</button></div><div class="show big"><canvas data-live="stag:0"></canvas></div></div>`
    const q=s.pets.find(q=>q.id===(sel.pet||G.pets.latest))||s.pets.find(q=>G.pets.isOut(q))||s.pets[0],t=tames[q.kind],ro=roles[t.role],f=G.pets.stats(q),h=hearts(q),[st,sx,sc]=status(q),out=G.pets.isOut(q),diet=diets[t.diet],food=diet.food.filter(i=>G.count(i)),tr=traits[q.trait]
    return pills('mine')+`<div class="stable" style="--c:${ro.color}"><div class="list roster">${s.pets.map(p=>{const [a,b,c]=status(p);return `<button class="mate ${p===q?'on':''}" data-do="pet" data-v="${p.id}" style="--c:${roles[tames[p.kind].role].color}">${art.mug(p.kind,p.tint)}<span><b>${esc(p.name)}</b><small>${species[p.kind].name} · level ${p.lvl}</small><i class="thin hpb"><i style="width:${hpOf(p)*100}%"></i></i><em class="${c}">${a} ${b}</em></span></button>`}).join('')}</div>
      <section class="show"><canvas data-live="${q.kind}:${q.tint}" data-motion="${sel.view||'idle'}"></canvas>${preview(q.kind)}<div class="nameplate"><input id="petname" maxlength="14" value="${esc(q.name)}" data-pet="${q.id}" aria-label="Name"><p>${q.tint?`<b style="color:${tints[q.tint].css}">${tints[q.tint].name}</b> `:''}${species[q.kind].name} · <span class="role">${glyph(ro.icon)}${ro.name}</span></p>${heartRow(h)}</div>
        <div class="acts"><button class="big" data-do="${out?'petrest':'petcall'}" data-v="${q.id}" ${q.down>0?'disabled':''}>${q.down>0?'Recovering · '+sx:out?'Send home':'Call to your side'}</button>${food.length?food.slice(0,4).map(i=>`<button class="feed" ${q.down>0||q.full>0&&hpOf(q)>=1?'disabled':''} data-do="petfeed" data-v="${i}" data-p="${q.id}" title="Feed ${esc(items[i].name)}">${pic(i)}<b>${G.count(i)}</b></button>`).join(''):`<small>Eats ${diet.name}.</small>`}</div></section>
      <section class="detail wide card list"><div class="lvl"><span class="medal small">${ring(q.lvl>=PETCAP?1:q.xp/petNeed(q.lvl),{size:52,w:4})}<b>${q.lvl}</b></span><div><b>Level ${q.lvl}</b><small>${q.lvl>=PETCAP?'Fully grown':`${q.xp} / ${petNeed(q.lvl)} XP`}</small></div></div>
        <div class="stats"><span><b>${f.max}</b><small>Health</small></span><span><b>${f.hit}</b><small>Attack</small></span><span><b>${round(f.cut*100)}%</b><small>Armour</small></span><span><b>${t.ride?f.ride.toFixed(1):f.run.toFixed(1)}</b><small>${t.ride?'Ride speed':'Speed'}</small></span></div>
        <p class="trait"><b>${tr.name}</b> ${tr.text}</p>${care(q,t,h,out)}
        <h4>Skills</h4>${ro.skills.map((pair,i)=>`<div class="pair ${q.lvl>=skillLevels[i]?q.sk[i]==null?'pick':'':'shut'}"><small>${q.lvl>=skillLevels[i]?q.sk[i]==null?'Choose one':'Level '+skillLevels[i]:'Opens at level '+skillLevels[i]}</small><div>${pair.map((x,k)=>`<button data-do="petskill" data-v="${i}:${k}" data-p="${q.id}" class="${q.sk[i]===k?'on':''}" ${q.lvl<skillLevels[i]||q.sk[i]===k?'disabled':''}>${glyph(x.icon)}<b>${x.name}</b><small>${x.text}</small>${q.sk[i]!=null&&q.sk[i]!==k?`<em class="coin">${25*q.lvl}</em>`:''}</button>`).join('')}</div></div>`).join('')}
        <p class="dim">${esc(q.name)} joined you on day ${q.day} and has helped with ${q.kills} ${q.kills===1?'kill':'kills'}.</p><button class="quiet" data-do="petfree" data-v="${q.id}">${sel.free===q.id?`Yes, let ${esc(q.name)} go for good`:'Return to the wild'}</button></section></div>`}
  function guide(){const s=S(),ks=Object.keys(species),k=sel.kind_||G.pets.trail()?.kind||ks.find(k=>s.guide[k])||ks[0],e=s.guide[k],z=species[k],t=tames[k],n=guideTier(k,e),steps=guideSteps(k),p=guidePoints(e),km=g().mastery('keeper').level,known=!!e
    const selected=k
    const card=k=>{const e=s.guide[k],n=guideTier(k,e),t=tames[k];return `<button class="beast ${e?'':'dark'} ${k===selected?'on':''}" data-do="species" data-v="${k}">${art.mug(k)}<b>${e?species[k].name:'Unknown'}</b><span class="tiers">${[1,2,3].map(i=>`<i class="${n>=i?'on':''}"></i>`).join('')}</span>${e?.t?`<em>${glyph('paw')}${e.t>1?e.t:''}</em>`:''}</button>`}
    const need_=t?z.boss?g().rank('king')?s.trophies.includes(k)?'':'Slay it once first':'Needs the Kingmaker skill':km<t.mastery?`Needs Beastkeeper mastery ${t.mastery}`:'':''
    return pills('guide')+`<div class="cols guide"><div class="grow list"><h4>The wild</h4><div class="beasts">${ks.filter(k=>!species[k].boss).map(card).join('')}</div><h4>Great beasts</h4><div class="beasts">${ks.filter(k=>species[k].boss).map(card).join('')}</div></div>
      <section class="detail wide card list"><div class="show small ${known?'':'dark'}"><canvas data-live="${k}:0" data-motion="${known?sel.view||'idle':'idle'}"></canvas>${known?preview(k,true):''}</div><h3>${known?z.name:'Unknown beast'}</h3>${known?`<p>${t?.note||z.title||'It wants nothing from you but distance.'}</p>
        <div class="tamebox ${t?need_?'shut':'ok':'never'}">${t?`${pic(diets[t.diet].bait)}<div><b>${need_||(s.pets.length>=g().stable()?'Stable full':G.count(diets[t.diet].bait)?'Bait packed':'Pack bait first')}</b><small>${t.shy?'No need to hurt it. Bait it before it runs.':`Bring it below ${round(weakAt({boss:z.boss})*100)}% health, then throw ${items[diets[t.diet].bait].name}.`}</small><small>${glyph(roles[t.role].icon)} ${roles[t.role].name}. ${roles[t.role].text}${t.ride?' Can be ridden.':''}${t.fly?' Flies.':''}</small></div>`:'<div><b>Cannot be tamed</b><small>Some things in the mire only know how to fight.</small></div>'}</div>
        ${t?`${supplies(diets[t.diet].bait)}
        <button class="trail-toggle" data-do="tameTrail" data-v="${k}" aria-pressed="${s.tameTrail===k}">${glyph('paw')}${s.tameTrail===k?'Stop tracking':'Track for taming'}</button>
        <small>Your pack will leave this species alone. Nearby sightings appear on the compass.</small>`:''}
        <div class="study"><small>${n>2?'Fully studied':`Studied ${p} of ${steps[n]}. Hunts count once, tamings three times.`}</small><div class="bar xp"><i style="width:${n>2?100:p/steps[n]*100}%"></i></div></div>
        <ul class="facts"><li class="${n>0?'':'shut'}">${n>0?`<b>Lives in</b> ${t?.home||(z.boss?'its den':'dark corners of the mire')}${z.weak?`<br><b>Weak to</b> ${styles[z.weak]?.name.toLowerCase()||z.weak}`:z.armour?'<br><b>Armoured</b> Heavy weapons crack it':''}`:'First study: where it lives and what it fears'}</li><li class="${n>1?'':'shut'}">${n>1?'You deal 8% more damage to it':'Second study: 8% more damage to it'}</li><li class="${n>2?'':'shut'}">${n>2?'It trusts you 10% faster and carves better':'Third study: trust comes faster and it carves better'}</li></ul>`:'<p class="dim">Meet it, hunt it or tame it to fill this page.</p>'}</section></div>`}
  // ---- townsfolk: a deterministic look for every resident number
  const jobs={stall:['Keeps a stall','pack'],walk:['Walks the streets','map'],guard:['Guards a gate','shield']},moved=()=>G.world.folk||[],shown=()=>sel.mb||moved()[0]?.id||G.folk.crowd.kinds[0]?.id||8506
  function town(){const id=shown(),l=moved(),me=l.find(f=>f.id===id),job=sel.job||me?.job||'stall',near=G.folk.find(id),nm=sel.mbname??me?.name??'',full=!me&&l.length>=24,crowd=G.folk.crowd.kinds.map(k=>k.id).filter(i=>!l.some(f=>f.id===i))
    const mate=f=>`<button class="mate ${f.id===id?'on':''}" data-do="mblook" data-v="${f.id}">${art.mug('mb-'+f.id)}<span><b>${esc(f.name||'Resident '+f.id)}</b><small>${f.name?'Resident '+f.id+' · ':''}${jobs[f.job][0]}</small></span></button>`
    return `<div class="stable town" style="--c:#7fd0c4"><div class="list roster"><h4>Moved in <small>${l.length} of 24</small></h4>${l.map(mate).join('')||'<p class="dim">Pick a face below and give them a job in Lanternrest.</p>'}<h4>Around the mire <small>${crowd.length}</small></h4><div class="faces">${crowd.map(i=>`<button class="${i===id?'on':''}" data-do="mblook" data-v="${i}" title="Resident ${i}" aria-label="Resident ${i}">${art.mug('mb-'+i)}</button>`).join('')}</div></div>
      <section class="show"><canvas data-live="mb-${id}:0"></canvas><div class="nameplate"><h2>${esc(me?.name||(me?'Resident '+id:near?.name)||'Reedfolk')}</h2><p>Resident #${id}</p></div>
        <div class="acts"><button data-do="mbstep" data-v="-1" aria-label="Previous Resident">‹</button><input id="mbnum" inputmode="numeric" maxlength="6" value="${id}" aria-label="Resident number, 1 to ${LAST}"><button data-do="mbstep" data-v="1" aria-label="Next Resident">›</button><button class="big" data-do="mbgo">Look up</button><button data-do="mbroll">Surprise me</button></div></section>
      <section class="detail wide card list"><h3>${me?'Lives in Lanternrest':'Invite them'}</h3><p class="dim">Resident number from 1 to ${LAST.toLocaleString('en-US')}. Choose a name and a job for your new neighbour.</p>
        <label class="field">Name <input id="mbname" maxlength="14" value="${esc(nm)}" placeholder="${esc(near?.name||'Optional')}"></label>
        <div class="jobs3">${Object.entries(jobs).map(([k,[t,g]])=>`<button data-do="mbjob" data-v="${k}" class="${job===k?'on':''}">${glyph(g)}${t}</button>`).join('')}</div>
        <button class="big wide" data-do="mbin" data-v="${id}" ${full?'disabled':''}>${full?'The town is full':me?'Save changes':'Move in'}</button>
        ${near?`<button data-do="mbfind" data-v="${id}">Mark them on the map</button>`:''}${me?`<button class="quiet" data-do="mbout" data-v="${id}">Send them away</button>`:''}
        <label class="only"><input type="checkbox" data-mbonly ${G.world.folkOnly?'checked':''} ${l.length?'':'disabled'}> Only people who moved in</label><p class="dim">Fill the streets and stalls with your residents.</p>
        ${!G.net.code&&!G.world.folkOnly?'<button data-do="mbshuffle">Shuffle townspeople</button>':''}</section></div>`}
  const look=n=>{if(!isResident(n)){G.hud.toast(`Resident numbers run from 1 to ${LAST.toLocaleString('en-US')}`);return}if(n!==shown()){sel.job=sel.mbname=null}sel.mb=n}
  const pages={town,skills(){const v=sel.grow||'road';return `<div class="growth">${rail(v)}${v==='road'?road():trees[v]?treePage(v):fightTree(v)}</div>`},beasts(){return sel.btab==='guide'?guide():mine()}}
  const find=id=>S().pets.find(q=>q.id===id),cur=()=>find(sel.pet||G.pets.latest)||S().pets.find(q=>G.pets.isOut(q))||S().pets[0]
  const acts={
    mbshuffle(){
      G.world.faces=1+floor(Math.random()*1e9)
      G.folk.recast();G.persist()
      G.hud.toast('New faces in town. Your invited neighbours kept their jobs.')
    },
    mblook(v){look(+v)},mbstep(v){look((shown()-1+ +v+LAST)%LAST+1)},mbgo(){const val=document.querySelector('#mbnum').value.trim().replace(/^#/,'').replace(',','');look(/^\d+$/.test(val)?+val:0)},mbroll(){look(1+floor(Math.random()*LAST))},mbjob(v){sel.job=v},
    mbin(v){const id=+v,me=moved().find(f=>f.id===id),name=(sel.mbname??me?.name??'').replace(/[^\p{L}\p{N} '_-]/gu,'').trim().slice(0,14);G.world.op({k:'folk',id,job:sel.job||me?.job||'stall',name});sel.mb=id;sel.job=sel.mbname=null;art.cheer();G.hud.toast(me?'Saved':`${name||'Resident '+id} moved into Lanternrest`)},
    mbout(v){const id=+v;G.world.op({k:'folk',id,job:''});sel.mb=id;sel.job=sel.mbname=null},mbfind(v){const h=G.folk.find(+v);if(h){G.marker={x:h.x,z:h.z,name:h.name};G.persist();G.ui.open('map',h.town==='city'?'city':null)}},
    grow(v){sel.grow=v;sel.node=0;sel.sure=false;if(schools.includes(v))sel.school=v},perkpick(v){sel.perk=v},perk(v){sel.perk=v;if(G.growth.learn(v))sel.burst=v},respec(){if(!sel.sure){sel.sure=true;return}sel.sure=false;G.growth.reset()},
    beastView(v){sel.view=v},
    tameTrail(k){G.pets.track(k)},
    petRide(id){const q=find(id);if(q&&!G.player.mount){G.pets.ride(q);if(G.player.mount)G.ui.close()}},
    btab(v){sel.btab=v;sel.view=null},pet(v){sel.pet=v;sel.free=null;sel.view=null},stance(v){S().stance=v;for(const e of G.pets.out)e.target=null;G.persist()},petcall(v){sel.pet=v;G.pets.call(find(v));art.cheer()},petrest(v){sel.pet=v;G.pets.rest(find(v))},petfeed(v,e){sel.pet=e.dataset.p;G.pets.feed(find(e.dataset.p),v);art.cheer()},petskill(v,e){sel.pet=e.dataset.p;const [i,k]=v.split(':').map(Number);G.pets.choose(find(e.dataset.p),i,k);art.cheer()},petfree(v){if(sel.free!==v){sel.free=v;return}sel.free=null;sel.pet=null;G.pets.release(find(v))},species(v){sel.kind_=v;sel.view=null}}
  return {pages,acts,art,reward}
}
