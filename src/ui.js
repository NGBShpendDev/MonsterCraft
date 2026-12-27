import {buildMenu,buildBar} from './build-menu.js'
// Title, HUD and every menu. Plain DOM over the canvas.
import * as T from 'three'
import {keeperHUD} from './keeper-hud.js'
import {createPack} from './pack.js'
import {menuHeader,menuKeys,createReadouts,displayOptions} from './interface.js'
import {createLobby} from './lobby.js'
import {items,gear,sets,slots,weapons,vests,ammo,tools,recipes,pieces,boards,shops,wares,price,jobsFor} from './items.js'
import {styles,schools,melee} from '../ape/styles.js'
import {pathNodes,ultimates,linksFor,routesByTree,roots} from '../ape/paths.js'
import {magicTraits,spells} from '../ape/magic.js'
import {styleXP,progressAt} from '../ape/experience.js'
import {species,tints} from './beasts.js'
import {need,titleAt} from './growth.js'
import {hearts,tames} from './pets.js'
import {atlas,drawAtlas,span} from './chart.js'
import {wards,stamps} from './wards.js'
import {createPages,ring,heartRow} from './pages.js'
import {settlements,dens,temple,size,start,roads,biomes,biomeAt} from './layout.js'
import {chests,stations} from './town.js'
import {sound,toggleAudio,audioEnabled} from '../ape/foley.js'
import {iconOrder,wearIcons} from './icon-order.js'
const {min,max,round,floor,hypot,sin,cos,PI,abs}=Math
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const el=(html)=>{const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild}
const glyphs={blade:'M20 2 9 12.500l2.500 2.500L22 4zM6.500 11l6.500 6.500M8 15 3 20M2 19l3 3',spear:'M22 2l-7.500 2.500 5 5zM16 8 3 21M12 9l3 3',axe:'M6 22 16 5M12 3Q19 1 22 9 17 11 13 10 14 6 12 3zM11 8l3 2',fist:'M5 11V8a1.700 1.700 0 0 1 3.400 0V7a1.700 1.700 0 0 1 3.400 0v0a1.700 1.700 0 0 1 3.400 0v1a1.700 1.700 0 0 1 3.300 0v6q0 5-4 6H9q-4-1-4-6zM5 12h9M8.400 8v3M11.800 7v4M15.200 8v3',bow:'M5 2Q21 5 22 19M5 2 22 19M3 21 17 7M17 7h-4M17 7v4M3 21v-3M3 21h3',throw:'M22 3l-7 1.500 5 5zM17 8 9 16M3 9l4-2M2 15l5-2M5 21l4-3',rain:'M6 2v9M6 11 4 8M6 11l2-3M12 6v11M12 17l-2-3M12 17l2-3M18 2v9M18 11l-2-3M18 11l2-3M3 22h18',paw:'M12 12c3 0 6 3.4 6 6 0 2-1.700 3-3 3-1.200 0-2-.6-3-.6s-1.800.6-3 .6c-1.300 0-3-1-3-3 0-2.600 3-6 6-6zM5.500 8a2 2.600 0 1 0 .1 0M18.500 8a2 2.600 0 1 0 .1 0M9.500 2.500a2 2.800 0 1 0 .1 0M14.500 2.500a2 2.800 0 1 0 .1 0',fang:'M4 4q8 4 16 0-1 6-4 8l-1.500 9L12 14l-2.500 7L8 12Q5 10 4 4z',hand:'M7 13V6a1.500 1.500 0 0 1 3 0v5V4a1.500 1.500 0 0 1 3 0v7V5a1.500 1.500 0 0 1 3 0v7l1-2.500a1.500 1.500 0 0 1 2.800 1L17.500 18Q16 22 12 22T6 18L3.500 13a1.500 1.500 0 0 1 2.600-1.400z',leaf:'M4 20Q2 6 20 3q2 16-12 15M4 21 14 10',crown:'M3 19h18M3 16 2 6l6 5 4-8 4 8 6-5-1 10z',star:'M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z',staff:'M4 21 17 8l-1-3 5-3 1 5-4 2M3 18l3 3M10 10l4 4',slash:'M2 18Q16 16 22 2Q21 20 2 18ZM6 22l11-4',spiral:'M4 20C-3 10 7 0 16 3S25 20 14 20 3 7 12 7 18 16 13 15L11 13',hammer:'M4 20 13 10M7 5l5-4 11 11-5 5zM3 14l7 7',cross:'M2 2l7 4 12 15M22 2l-7 4L3 21M3 15l6 6m6 0 6-6',sun:'M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3M12 6a6 6 0 1 0 .1 0',water:'M12 2Q-5 22 12 22T12 2M8 14q0 4 4 4',flame:'M11 22Q-1 17 9 8l1 5Q15 7 12 2Q25 13 16 21L14 15Z',bolt:'M15 1 4 14h7l-2 9 11-13h-7z',ice:'M12 1v22M3 6l18 12M3 18 21 6M9 3l3 3 3-3M9 21l3-3 3 3M3 10l4-1-1-4M21 14l-4 1 1 4',peak:'M1 20 8 6l3 4 4-8 8 18ZM7 20l5-10 4 6 2-3',shield:'M12 2 3 5Q3 18 12 22 21 18 21 5ZM12 6v11M8 10h8',wall:'M4 21V10Q4 5 12 2 20 5 20 10V21M8 21V11L12 7l4 4v10M1 21h22',return:'M4 10 11 3M4 10l7 7M5 10Q22 5 20 21Q15 13 8 14',wave:'M2 18Q5 4 16 5Q22 6 21 12Q18 8 14 11Q11 15 21 18M3 21h18',heart:'M12 21C-8 8 7-1 12 8 17-1 32 8 12 21ZM12 10v6m-3-3h6',bell:'M3 18C9 15 2 4 12 4S15 15 21 18ZM10 21h4M12 1v3',wing:'M4 21Q2 9 22 3L18 10l-8 2 7 1-4 4H8l3 1Z',rise:'M4 13 12 3 20 13 12 9ZM7 19l5-6 5 6M12 15v7',swift:'M3 7h10L9 3l13 8-13 9 4-6H6M1 11h8M3 18h3',dive:'M3 4l9 6 9-6-9 18ZM12 3v4M3 12l3 6m12 0 3-6',soul:'M12 2q8 6 5 13-2 6-5 7-3-1-5-7-3-7 5-13zM12 9v6',study:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2zM12 6v15',flare:'M11 22Q-1 17 9 8l1 5Q15 7 12 2Q25 13 16 21L14 15Z',drain:'M12 2q8 6 5 13-2 6-5 7-3-1-5-7-3-7 5-13zM12 9v6',
  pack:'M9 5q0-6 6 0M5 10q0-5 5-5h4q5 0 5 5v11H5zM5 10l5 3m4 0 5-3M10 12h4v4h-4z',map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',skills:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',hunt:'M12 3a9 9 0 1 0 .1 0M12 7v10M7 12h10M12 1v4m0 14v4M1 12h4m14 0h4',gear:'M10 2h4l.6 2.8 2 .9 2.5-1.4 2 3.5-2 2 .3 2.2 2.6 1.5-1.3 4-3-.2-1.5 1.4.1 2.7-4.3.6-1-2.6-2.3-.7-2.3 1.4-2.9-3 1.3-2.6-.7-2.1-2.4-1.2.9-4 3-.1 1.6-1.5L7 3.3zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',craft:'M4 20 13 10M7 5l5-4 11 11-5 5zM3 14l7 7',home:'M2 12L12 3l10 9M5 10v11h14V10M10 21v-7h4v7',folk:'M12 3a4.500 4.500 0 1 0 .1 0M3.500 21q0-8 8.500-8t8.500 8z',lock:'M6 11V7a6 6 0 0 1 12 0v4M4 11h16v11H4zM12 15v3'}
export const glyph=n=>`<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[n]||glyphs.star}"/></svg>`
const cols=10,rows=Math.ceil(iconOrder.length/cols)
export const pic=id=>{if(gear[id]&&!wearIcons.includes(id))return `<i class="pic" style="background-image:url(${gear[id].icon});background-size:cover"></i>`;const i=iconOrder.indexOf(id);return i<0?`<i class="pic none">${glyph('star')}</i>`:`<i class="pic atlas" style="background-size:${cols*100}% ${rows*100}%;background-position:${(i%cols)/(cols-1)*100}% ${rows>1?floor(i/cols)/(rows-1)*100:0}%"></i>`}
const magicBase=[['Lasting Mark','star',magicTraits[0]],['Witchfire','flame',magicTraits[1]],['Spellstorm','bolt',magicTraits[2]],['Quickdraw','swift',magicTraits[3]],['Still Mind','soul',magicTraits[4]],['Starfall','sun',magicTraits[5]],['Focus','star','Spells deal 10% more damage.'],['Channel','swift','Spells deal 10% more damage.'],['Thrift','study','Spells cost 10% less mana.'],['Orrery','star','Spells deal 10% more damage.']]
const nodesOf=id=>[...(id==='magic'?magicBase:styles[id].talents),...pathNodes[id],...ultimates[id]]
const places=[[58,7],[24,22],[11,38],[60,22],[48,38],[88,22],[82,38],[95,38],[82,56],[95,56],[35,38],[71,38],[35,56],[71,56],[11,56],[48,56],[22,74],[60,74],[35,92],[71,92]]
const cost=(G,c,coins)=>Object.entries(c||{}).map(([i,n])=>`<span class="cost ${G.count(i)>=n?'':'short'}" title="${esc(items[i].name)}">${pic(i)}${G.count(i)}/${n}</span>`).join('')+(coins?`<span class="cost coin ${G.save.coins>=coins?'':'short'}">${coins}</span>`:'')
export function createUI(G){
  const root=document.querySelector('#ui'),S=G.stats,I=()=>G.input
  root.innerHTML=`<div id="vig"></div><div id="nums"></div><div id="hud" hidden>
    <div id="vitals"><div id="mates"></div><div class="who"><span class="medal"></span><span><b class="nm"></b><span class="rank"></span></span><div id="xpfly"></div></div><div class="bar hp"><i></i><em></em><span></span></div><div class="bar mp"><i></i></div><div class="bar st"><i></i></div><div class="food"><i></i></div><div id="buffs"></div></div>
    <div id="compass"><div class="tape"></div><span class="needle"></span></div><div id="when"></div>
    <div id="boss"><b></b><small></small><div class="bar"><i></i><em></em></div><div class="parts"></div></div>
    <div id="track"></div><div id="party"></div><div id="feed"></div>
    <div id="hint"></div><div id="tame" hidden></div><div id="flight" hidden></div><div id="reveal"></div><div id="cross"></div><div id="lock"></div><div id="prompt"></div><div id="banner"><b></b><span></span></div>
    <div id="skills"></div><div id="quick"></div><div id="buildbar" hidden></div><div id="chat"><div class="log"></div><input maxlength="160" placeholder="Say something" hidden></div><div id="fps" hidden></div></div>
    <div id="dead" hidden></div><div id="menu" role="dialog" aria-modal="true" aria-label="Game menu" tabindex="-1" hidden></div><div id="talk" hidden></div><div id="title"></div><div id="toast" role="status"></div><div id="fade"></div>`
  const $=s=>root.querySelector(s),nums=$('#nums'),hud=$('#hud'),menu=$('#menu'),talk=$('#talk')
  const hosted=/^\/mirewild(?:\/|$)/.test(location.pathname),soloOnly=!hosted&&!/^\/(?:index\.html)?$/.test(location.pathname)
  const dockLink=hosted?'<a class="dock-link" href="/?game=mirewild">← Back to SwampDock</a>':''
  const U=G.ui={modal:false,page:null,glyph,pic}
  const V=new T.Vector3()
  // ---- floating numbers
  const floats=[]
  const H=G.hud={
    number(at,n,cls='',name=''){if(G.save.settings.numbers===false&&cls!=='bad')return;const e=el(`<div class="num ${cls}">${name?`<small>${esc(name)}</small>`:''}${esc(n)}</div>`);nums.append(e);floats.push({e,at:at.clone(),t:0,dx:(Math.random()-.5)*46});if(floats.length>36)floats.shift().e.remove()},
    toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('on');void e.offsetWidth;e.classList.add('on')},
    banner(a,b='',bad){const e=$('#banner');e.children[0].textContent=a;e.children[1].textContent=b;e.className='';void e.offsetWidth;e.className='on'+(bad?' bad':'')},
    school(){bar()},gear(){who()},quiver(){readouts.quickbar()},purse(){readouts.quickbar()},build(){buildbar()},party(){party()},
    got(id,n){const f=$('#feed'),old=[...f.children].find(c=>c.dataset.id===id&&!c.dataset.old);if(old){old.dataset.n=+old.dataset.n+n;old.querySelector('b').textContent='+'+old.dataset.n;old.style.animation='none';void old.offsetWidth;old.style.animation='';return}
      const e=el(`<div data-id="${id}" data-n="${n}">${pic(id)}<b>+${n}</b> ${esc(items[id]?.name||id)}</div>`);f.append(e);e.addEventListener('animationend',()=>e.remove());if(f.children.length>6)f.firstChild.remove()},
    hurt(n,from){const v=$('#vig');v.classList.remove('hit');void v.offsetWidth;v.classList.add('hit')},
    dead(by){if(U.modal)U.close();I().free();$('#dead').hidden=false;$('#dead').innerHTML=`<div><h1>You fell</h1><p>${by?'Brought down by '+esc(by)+'.':''} ${G.net.others()?'An ally can revive you for free. ':''}Returning home drops ${floor(G.save.coins*.1)} coins. Return to this spot to recover them before your next loss.</p><button class="big" data-do="respawn">Return home</button></div>`},alive(){$('#dead').hidden=true},
    place(a,b){H.banner(a,b)},slain(s){H.banner(s.name,'Slain. Carve what you can.');sound('promotion')},
    ending(){U.open('ending')},fade(f){const e=$('#fade');e.classList.add('on');setTimeout(()=>{f();setTimeout(()=>e.classList.remove('on'),250)},650)},
    chat(n,t){const l=$('#chat .log');const e=el(`<p><b>${esc(n)}</b> ${esc(t)}</p>`);l.append(e);e.addEventListener('animationend',()=>e.remove());if(l.children.length>6)l.firstChild.remove()},
    ping(x,z,n){pings.push({x,z,t:G.t+9,n});sound('take')}}
  const pings=[]
  function who(){const s=G.save,m=$('#vitals .medal'),f=s.level>=40?1:s.xp/need(s.level),h=s.level+':'+f.toFixed(2);$('#vitals .who .nm').textContent=s.name;$('#vitals .rank').textContent=titleAt(s.level)+(s.perkPts?` · ${s.perkPts} to spend, K`:'');if(m._h!==h){m._h=h;m.innerHTML=ring(f,{size:46,w:4})+`<b>${s.level}</b>`}}
  // ---- growing: XP, mastery, rank and beasts
  let xpSum=0,xpEl=null
  // Big moments take turns. Small ones share a line under the compass.
  const line=[];let showing=0
  const present=(e,ms)=>{$('#reveal').append(e);setTimeout(()=>e.classList.add('out'),ms);setTimeout(()=>{e.remove();if(e._big){showing=0;next()}},ms+450)}
  const next=()=>{if(!showing&&line.length){const [e,ms,s]=line.shift();showing=1;present(e,line.length?Math.min(ms,2600):ms);s&&sound(s)}}
  const reveal=(html,ms,cls='',snd)=>{const e=el(`<div class="reveal ${cls}">${html}</div>`);if(cls.startsWith('rankup')){e._big=1;const same=line.findIndex(l=>l[0].className===e.className&&!cls.includes('tamedc'));if(same>=0)line.splice(same,1);line.push([e,ms,snd]);next()}else{const m=[...$('#reveal').querySelectorAll('.mast')];if(m.length>1)m[0].remove();present(e,ms)}return e}
  Object.assign(H,{
    xp(n){who();const b=$('#xpfly');if(!xpEl?.isConnected){xpSum=0;xpEl=el('<span></span>');b.append(xpEl);const e=xpEl;e.addEventListener('animationend',()=>e.remove())}xpSum+=n;xpEl.textContent=`+${xpSum} XP`;xpEl.style.animation='none';void xpEl.offsetWidth;xpEl.style.animation=''},
    mastery(t,l,x){reveal(`${glyph(t.icon)}<div><small>${t.name} mastery</small><b>${l}</b>${x?`<p>${x}</p>`:''}</div>`,x?3600:2300,'mast').style.setProperty('--c',t.color)},
    rank(l,up,got){who();reveal(`<span class="medal huge">${ring(1,{size:150,w:8})}<b>${l}</b></span><h2>${got.length?got.at(-1).title:'Hunter rank '+l}</h2><p>${up?`${up} new skill ${up>1?'points':'point'}. Press K to spend.`:''}</p>${got.length?`<div class="gifts">${got.map(pages.reward).join('')}</div>`:''}`,got.length?5200:3400,'rankup')},
    guide(n,t){reveal(`${glyph('study')}<div><small>Field guide</small><b>${esc(n)}</b><p>${['','First study complete','You now deal 8% more damage to it','Fully studied'][t]}</p></div>`,3200,'mast').style.setProperty('--c','#8fd67a')},
    tamed(q,m){const e=reveal(`${pages.art.mug(q.kind,q.tint,'huge')}<small>${q.tint?tints[q.tint].name+' ':''}${esc(m.s.name)} tamed</small><h2>${esc(q.name)}</h2><p>${G.save.team.length<G.pets.slots()?'It will walk with you.':'It is waiting in your stable.'} ${m.precise?'+'+min(6,m.precise*2)+' bond · ':''}O to care for it.</p>`,4600,'rankup tamedc')},
    pets(){mates()},tame(t){taming(t)}})
  function mates(){const e=$('#mates'),l=G.pets?.out||[];const h=l.map(p=>`<div class="mateh ${p.fallen?'gone':''}">${pages.art.mug(p.kind,p.q.tint)}<span><b>${esc(p.q.name)}</b><small>${p.mounted?'Riding':p.order==='stay'?'Staying':'Level '+p.q.lvl}</small><i class="thin hpb"><i></i></i></span></div>`).join('')+(l.length&&!G.player.mount?`<p><kbd>T</kbd>${l.some(p=>p.order==='stay')?'Follow':'Command'}${l.some(p=>G.pets.mountable(p))?'<kbd>U</kbd>Ride':''}</p>`:'');if(e._h!==h){e._h=h;e.innerHTML=h}}
  const keeper=keeperHUD(G,root,glyph)
  const taming=keeper.taming
  const keys=['Click','1','2','3','4','Z']
  const readouts=createReadouts(G,root,glyph,pic)
  let shown=''
  function bar(){const mt=G.player?.mount;if(mt){const l=G.pets.rideMoves(mt);$('#skills').style.setProperty('--c','#8fd67a');$('#skills').innerHTML=`<button class="school" title="U">${glyph('paw')}<span>Riding</span><kbd>U</kbd></button>`+l.map((a,i)=>`<div class="sk rm">${glyph({cone:'fang',line:'swift',circle:'dive',ring:'spiral',bolt:'drain',rain:'bolt'}[a.shape]||'fang')}<kbd>${i?i:'Click'}</kbd><i></i><small>${a.id[0].toUpperCase()+a.id.slice(1)}</small></div>`).join('');shown='mount';readouts.abilities();return}const id=G.save.school,st=styles[id];const list=[0,1,2,3,4,5];$('#skills').style.setProperty('--c',st.color);$('#skills').innerHTML=`<button class="school" data-do="school" title="G">${glyph(st.icon)}<span>${st.name}</span><kbd>G</kbd></button>`+list.map(i=>{const m=G.combat.book.moveFor(id,i);return `<div class="sk${i===5?' ult':''}" title="${esc(m.name)}">${glyph(m.icon)}<kbd>${keys[i]}</kbd><i></i><small>${esc(m.name)}</small></div>`}).join('');shown=id+G.save.weapon;readouts.abilities();readouts.quickbar()}
  function buildbar(){
    const e=$('#buildbar'),on=G.build.active
    e.hidden=!on;$('#skills').hidden=$('#quick').hidden=on
    if(on){
      e.innerHTML=buildBar(G,pic,cost)
      e.querySelector('.costs').dataset.piece=G.build.tool==='build'?pieces[G.build.index].name:''
    }
  }
  const lobby=createLobby(G,{root,esc,glyph,hosted,dockLink,soloOnly})
  function party(){lobby.updateParty()}
  // ---- menus
  const tabs=[['bag','Pack','I','pack'],['craft','Craft','J','craft'],['skills','Skills','K','skills'],['beasts','Beasts','O','paw'],['hunts','Hunts','L','hunt'],['map','Map','M','map'],['town','Town','P','folk'],['settings','Settings','Esc','gear']]
  let arg=null,sel={}
  menuKeys(menu)
  function showRecipe(tab,id){
    U.page='craft';arg=null;sel={craft:tab}
    if(id)queueMicrotask(()=>{
      const row=menu.querySelector('[data-do="craft"][data-v="'+id+'"],[data-do="forge"][data-v="'+id+'"]')?.closest('.row')
      if(row){row.scrollIntoView({block:'center'});row.classList.add('from-pack');row.querySelector('button:enabled')?.focus({preventScroll:true})}
    })
  }
  const pack=createPack(G,{esc,glyph,pic,ring,menu,draw,craft:showRecipe})
  U.open=(page,a)=>{if(G.player?.dead&&page!=='settings')return;if(page==='craft')sel.craft=null;if(page==='map')sel.chart=a==='city';U.page=page;arg=a??null;U.modal=true;I().free();I().clear();menu.hidden=false;hud.classList.add('dim');draw();sound('take')}
  U.close=()=>{pack.reset();U.modal=false;U.page=null;menu.hidden=true;menu._open=false;who();talk.hidden=true;hud.classList.remove('dim');if(G.talking){G.talking=null;if(G.folk)G.folk.talking=null}I().clear();slow=0;if(G.playing&&!G.player.dead){document.querySelector('#view').focus({preventScroll:true});I().grab()}}
  const row=(p,h,d='')=>`<div class="row">${p}<div class="grow">${h}</div>${d}</div>`
  // The marker belongs to this world. A pinned recipe travels with the pack.
  const distance=o=>round(hypot(o.x-G.p.x,o.z-G.p.z))
  const destinations=()=>[
    ...(G.save.spawn?[{...G.save.spawn,name:'Home',icon:'home'}]:[]),
    ...settlements.map(v=>({...v,name:v.name,icon:'home'})),
    ...['bench','cook','shrine'].flatMap((kind,i)=>{
      const at=stations.filter(q=>q.kind===kind||kind==='bench'&&q.kind==='market')
        .sort((a,b)=>distance(a)-distance(b))[0]
      return at?[{...at,name:['Nearest workbench','Nearest fire','Nearest shrine'][i],icon:['craft','flame','heart'][i]}]:[]
    })
  ]
  function markAt(o){
    G.marker=o?{x:o.x,z:o.z,id:o.id,name:o.name||'Map pin'}:null
    G.persist()
  }
  function bearing(o){
    const a= Math.atan2(o.x-G.p.x,G.p.z-o.z)-G.player.yaw
    return Math.atan2(sin(a),cos(a))
  }
  const targets=()=>{
    const hunt=G.huntSpot(),l=[],extra=G.trails.target()
    if(extra)l.push(extra)
    if(G.marker)l.push({...G.marker,cls:'pin'})
    if(hunt)l.push({...hunt,name:species[hunt.b.id].name,cls:'quarry'})
    return l
  }
  function mapPage(){
    if(sel.chart)return atlas(G)
    return `<div class="mapwrap"><canvas id="mapc" width="1024" height="1024" aria-label="World map. Click to mark a destination."></canvas><aside>
      <small class="eyebrow">Day ${G.world.day} · ${esc(G.area?.name||biomes[biomeAt(G.p.x,G.p.z)])}</small>
      <h2>Mirewild</h2><button data-do="page" data-v="journal">Field journal · Shift + M</button><button class="big" data-do="atlas">Lanternrest · ${stamps(G.save)}/8 seals</button>
      <div class="map-key"><span><i class="dot vil"></i>Town</span><span><i class="dot den"></i>Den</span><span><i class="dot hun"></i>Hunt</span><span><i class="dot hom"></i>Camp</span></div>
      ${G.marker?`<div class="destination"><b>${esc(G.marker.name)} · ${distance(G.marker)} m</b><button data-do="unmark">Clear marker</button></div>`:'<p class="dim">Click the map or choose a destination.</p>'}
      <div class="places">${destinations().map((o,i)=>`<button data-do="mark" data-v="${i}">${glyph(o.icon)}${esc(o.name)}<small>${distance(o)} m</small></button>`).join('')}</div>
    </aside></div>`
  }
  function jobPanel(j){
    const place=settlements.find(t=>t.id===j.town)
    return `<div class="job"><b>${jobText(j)}</b><small>${place.name} · ${j.coins} coins · ${j.xp} XP</small>
      <div class="bar xp"><i style="width:${(j.have||0)/j.n*100}%"></i></div>
      <div class="job-actions"><small class="${j.done?'good':''}">${j.done?'Ready to collect':(j.have||0)+' / '+j.n}</small>
      ${j.done?`<button data-do="routeJob" data-v="${j.id}">Find board</button>`:`<button data-do="abandon" data-v="${j.id}">${sel.dropJob===j.id?'Confirm abandon':'Abandon'}</button>`}</div></div>`
  }
  function plan(key){
    if(typeof key!=='string')return
    const [kind,id]=key.split(':')
    let raw,own=false,icon=id
    if(kind==='recipe')raw=recipes.find(r=>r.id===id)
    if(kind==='weapon'){raw=weapons[id];own=G.save.arms.includes(id);icon='arm-'+id}
    if(kind==='tool'){raw=tools[id];own=G.save.tool>=+id;icon='tool-'+id}
    if(kind==='gear'){raw=gear[id];own=G.save.owned.includes(id)}
    if(!raw?.cost)return
    const def=kind==='recipe'?raw:G.forgeCost(raw)
    const at=def.at||(kind==='gear'?'bench':'hand')
    const station=at!=='hand'&&!G.stationNear(at)?at==='fire'?'Campfire':'Workbench or smith':''
    const missing=Object.entries(def.cost).filter(([i,n])=>G.count(i)<n).map(([i,n])=>`${n-G.count(i)} ${items[i].name}`)
    if(def.coins>G.save.coins)missing.push((def.coins-G.save.coins)+' coins')
    return {key,id,kind,def,own,icon,name:def.name||items[id].name,station,missing,ready:!station&&!missing.length}
  }
  function pinnedGoal(){
    const o=plan(G.save.recipePin)
    if(!o||o.own)return ''
    return `<div class="goal"><b>${o.name}</b><small class="${o.ready?'good':''}">${o.missing.length?'Need '+o.missing.join(' · '):o.station?'Find a '+o.station.toLowerCase():'Ready to make · J'}</small></div>`
  }
  function workshop(){
    const s=G.save,at=arg||(G.stationNear('bench')?'bench':G.stationNear('fire')?'fire':'hand')
    const t=sel.craft||(arg==='fire'?'food':s.hand==='bow'?'bows':'arms')
    const groups=[['arms','Weapons'],['bows','Bows & arrows'],['armour','Armour'],['basics','Tools & supplies'],['food','Cooking']]
    let count=0
    function entry(key){
      const o=plan(key)
      if(!o||o.own&&o.kind==='tool'||sel.ready&&(o.own||!o.ready))return ''
      const {kind,id,def:r,own}=o
      const lock=o.ready?'':'disabled'
      const pin=`<button data-do="pin" data-v="${key}" aria-pressed="${key===s.recipePin}">${key===s.recipePin?'Unpin':'Pin'}</button>`
      let detail='',act=''
      if(kind==='recipe'){
        detail=items[id].desc+' · In pack '+G.count(id)
        const batches=G.batches(r),yieldPerBatch=r.n+(id.startsWith('bait-')?2*G.growth.rank('baiter'):0)
        const total=Object.entries(r.cost).map(([k,n])=>n*batches+' '+items[k].name).join(' · ')
        act=`${batches>1?`<button data-do="batch" data-v="${id}" title="${batches} batches · ${total}" ${lock}>Make ${batches*yieldPerBatch}</button>`:''}<button data-do="craft" data-v="${id}" ${lock}>Make ${yieldPerBatch}</button>`
      }else{
        if(kind==='tool')detail='Gather '+round((r.yield-1)*100)+'% more and work faster.'
        if(kind==='weapon'){
          detail=styles[r.school].name+' · Power +'+r.power+' · '+r.desc
          const held=r.school==='bow'?s.hand==='bow'&&s.bow===id:s.hand==='melee'&&s.weapon===id
          act=`<button data-do="wield" data-v="${id}" ${held?'disabled':''}>${held?'Held':'Hold'}</button>`
        }
        if(kind==='gear'){
          detail='Armour +'+r.armour+(r.mana?' · Mana +'+r.mana:'')+(r.health?' · Health +'+r.health:'')
          act=`<button data-do="wear" data-v="${id}">${s.gear[r.slot]===id?'Take off':'Wear'}</button>`
        }
        if(!own)act=`<button data-do="forge" data-k="${kind}" data-v="${id}" ${lock}>Make</button>`
      }
      count++
      return row(pic(o.icon),`<b>${o.name}</b><small>${detail}</small>
        ${own?'':`<div>${cost(G,r.cost,r.coins)}${o.station?`<em class="need">Needs a ${o.station.toLowerCase()}</em>`:''}</div>`}`,
        `<div class="make-actions">${own?'':pin}${act}</div>`)
    }
    function group(label,keys){
      const body=keys.map(entry).join('')
      return body?(label?'<h4>'+label+'</h4>':'')+body:''
    }
    const kits=recipes.filter(r=>t==='bows'?ammo.includes(r.id):t==='food'?r.at==='fire':r.at!=='fire'&&!ammo.includes(r.id)).map(r=>'recipe:'+r.id)
    let h=''
    if(t==='armour')for(const [k,z] of Object.entries(sets)){
      h+=group(z.name+' <small>2 pieces · '+z.two+' &nbsp; 4 pieces · '+z.four+'</small>',slots.map(x=>'gear:'+k+'-'+x))
    }
    if(t==='food')h=group('',kits)
    if(t==='basics')h=group('Tools',tools.slice(1).map((_,i)=>'tool:'+(i+1)))+group('Supplies',kits)
    if(t==='arms'||t==='bows'){
      const arms=group(t==='arms'?'':'Bows',Object.keys(weapons).filter(id=>id!=='fists'&&(weapons[id].school==='bow')===(t==='bows')).map(id=>'weapon:'+id))
      const shafts=t==='bows'?group('Arrows',kits):''
      h=s.bow?shafts+arms:arms+shafts
    }
    const goal=plan(s.recipePin)
    return `<nav class="pills">${groups.map(([k,n])=>`<button data-do="ctab" data-v="${k}" class="${t===k?'on':''}">${n}</button>`).join('')}
      <button data-do="readyOnly" aria-pressed="${!!sel.ready}">Craftable only</button></nav>
      <div class="worktop"><span>${{fire:'Campfire',bench:'Workbench',hand:'By hand'}[at]} · ${count} shown</span>
      ${goal&&!goal.own?`<div class="pinned-actions"><button data-do="locateRecipe">Show ${goal.name}</button> <button data-do="pin" data-v="${goal.key}" aria-label="Unpin ${goal.name}">Unpin</button></div>`:'<small>Pin a recipe to track missing materials.</small>'}</div>
      <div class="list">${h||'<p class="empty">Nothing ready here. Show all recipes to see what you need.</p>'}</div>`
  }
  const P={
    construction(){return buildMenu(G,arg,pic)},
    bag:pack.page,
    craft:workshop,
    journal(){return G.trails.page()},
    hunts(){const s=G.save;return `<div class="cols"><section class="grow"><h3>Great hunts <small>${s.trophies.length} of 9 trophies</small></h3><div class="list">${boards.map(b=>{const z=species[b.id],done=s.trophies.includes(b.id),shut=b.id==='sovereign'&&s.trophies.filter(t=>t!=='sovereign').length<8;return row(pic('trophy-'+b.id),`<b>${shut?'???':z.name}</b> <small>${shut?'Bring down the other eight to open the temple.':b.text}</small><div class="dim">${'◆'.repeat(b.tier)} · ${b.coins} coins${z.weak&&!shut?' · weak to '+(styles[z.weak]?.name.toLowerCase()||z.weak):''}${done?' · <span class="good">Taken</span>':''}</div>`,shut?'':`<button data-do="hunt" data-v="${b.id}" class="${s.hunt===b.id?'on':''}">${s.hunt===b.id?'Tracking':'Track'}</button>`)}).join('')}</div></section><section class="detail wide"><button data-do="page" data-v="journal">Field journal · Shift + M</button><h3>Jobs <small>${s.jobs.length} / 4</small></h3>${s.jobs.map(jobPanel).join('')||'<p class="dim">Notice boards in the city and villages have paid work.</p>'}</section></div>`},
    board(){const s=G.save,t=settlements.find(q=>q.id===arg)||settlements[0],list=jobsFor(t.id,G.world.day),here=s.jobs.filter(j=>j.town===t.id);return `<div class="cols"><section class="grow"><h3>${t.name} notice board <small>Day ${G.world.day}</small></h3><div class="list">${here.map(j=>row(glyph(j.type==='kill'?'hunt':'pack'),`<b>${jobText(j)}</b><small>${j.have||0} of ${j.n} · ${j.coins} coins</small>`,`<button data-do="turnin" data-v="${j.id}" ${j.done?'':'disabled'}>${j.done?'Collect':'In progress'}</button>`)).join('')}${list.filter(j=>!s.done.includes(j.id)&&!here.some(q=>q.id===j.id)).map(j=>row(glyph(j.type==='kill'?'hunt':'pack'),`<b>${jobText(j)}</b><small>Pays ${j.coins} coins</small>`,`<button data-do="job" data-v="${j.id}">Take it</button>`)).join('')}</div></section><section class="detail wide"><h3>Great hunts</h3>${boards.slice(0,8).map(b=>`<button class="hunt ${s.hunt===b.id?'on':''}" data-do="hunt" data-v="${b.id}">${pic('trophy-'+b.id)}<span><b>${species[b.id].name}</b><small>${b.coins} coins ${s.trophies.includes(b.id)?'· taken':''}</small></span></button>`).join('')}</section></div>`},
    shop(){const s=G.save,k=arg.kind,sh=shops[k],buy=sel.sell!==true;const h=1-.1*G.growth.rank('haggle');const list=buy?sh.sells:Object.keys(s.bag).filter(i=>items[i].value);return `<h3>${sh.name} <small>${esc(arg.name)} · you have ${s.coins} coins</small></h3><nav class="pills"><button data-do="buying" class="${buy?'on':''}">Buy</button><button data-do="selling" class="${buy?'':'on'}">Sell</button>${sh.smith?'<button data-do="smith">Make gear</button>':''}</nav><div class="list two">${list.map(i=>{const c=max(1,round(price(i,!buy)*(buy?h:2-h)));return row(pic(i),`<b>${items[i].name}</b><small>${items[i].desc}</small>`,`<span class="coin">${c}</span><button data-do="${buy?'buy':'sell'}" data-v="${i}" ${buy&&s.coins<c?'disabled':''}>${buy?'Buy':'Sell'}</button>${buy?'':`<button data-do="sellall" data-v="${i}">All ${s.bag[i]}</button>`}`)}).join('')}${buy&&sh.vests?Object.entries(vests).filter(([r])=>!s.vests.includes(r)).map(([r,[n,c]])=>row(pic('vest-'+r),`<b>${n}</b><small>The same cut in another colour.</small>`,`<span class="coin">${c}</span><button data-do="vest" data-v="${r}" ${s.coins<c?'disabled':''}>Buy</button>`)).join(''):''}</div>`},
    store(){const w=G.world.store[arg]||{},s=G.save,cell=(b,d)=>Object.entries(b).map(([i,n])=>`<button class="cell" data-do="${d}" data-v="${i}" title="${esc(items[i].name)}">${pic(i)}<b>${n}</b></button>`).join('')||'<p class="empty">Empty</p>';return `<div class="cols"><section class="grow"><h3>Storage chest <small>Click to take out</small></h3><div class="grid">${cell(w,'take')}</div></section><section class="grow"><h3>Your pack <small>Click to put in</small></h3><div class="grid">${cell(s.bag,'put')}</div></section></div>`},
    map:mapPage,
    settings(){const s=G.save.settings,on=(k,d=true)=>(s[k]??d);return `<div class="cols">${G.net.online?lobby.invite():''}<section class="grow set-list"><h3>Settings <small>${G.net.code?'World is live':'Paused'}</small></h3>
      <h4>Graphics and camera</h4><label>Graphics <select data-set="quality">${['Low','Medium','High','Ultra'].map((n,i)=>`<option value="${i}" ${(+s.quality||0)===i&&s.quality!=null||s.quality==null&&i===2?'selected':''}>${n}</option>`).join('')}</select></label>
      <label>Hold 60 frames a second <input type="checkbox" data-set="pace" ${on('pace')?'checked':''}></label>
      <label>Look speed <input type="range" min="0.3" max="2.5" step="0.1" value="${s.look||1}" data-set="look"></label><label>Invert look <input type="checkbox" data-set="invert" ${on('invert',false)?'checked':''}></label>
      <h4>Audio</h4><label>Sound <input type="checkbox" data-set="audio" ${audioEnabled()?'checked':''}></label><label>Music <input type="checkbox" data-set="music" ${on('music')?'checked':''}></label>${displayOptions(on)}<label>Damage numbers <input type="checkbox" data-set="numbers" ${on('numbers')?'checked':''}></label><label>Calmer effects and camera <input type="checkbox" data-set="calm" ${on('calm',false)?'checked':''}></label><label>Show frame rate <input type="checkbox" data-set="fps" ${on('fps',false)?'checked':''}></label>
      ${!G.net.online?'<div class="pause-actions"><button class="big" data-do="close">Resume</button><button data-do="quit">Save and leave to title</button></div>'+dockLink:''}</section><section class="detail wide">${controls()}</section></div>`},
    help(){return `<section class="detail wide help">${controls()}</section>`},
    ending(){const s=G.save;return `<section class="end"><h1>The temple is quiet</h1><p>The Umbral Sovereign is gone and the mire belongs to whoever keeps it. ${esc(s.name)} took ${s.trophies.length} trophies, swung at timber ${s.stats.chops||0} times, set ${s.stats.built||0} pieces and fell ${s.stats.deaths||0} times in ${G.world.day} days.</p><p>Every den fills again in time. The market is still open.</p><button class="big" data-do="close">Keep playing</button></section>`}}
  const controls=()=>`<h3>Controls</h3><div class="keys">${[['Shift + M','Field journal, fast travel, runs and minimap'],['W A S D','Move'],['Shift','Sprint'],['Space','Jump. Hold near a trunk or ledge to climb'],['Q','Dodge. A perfect dodge or guard gives your next basic melee hit +35% base damage'],['F','Swing on a vine, or glide while falling'],['C','Dive, slide or sit'],['E','Use or talk. Hold to gather, carve or revive. At water, cast and tap again on a bite'],['Click','Strike. With a bow, hold to draw and let go to shoot'],['Right click','Guard, or aim with a bow'],['1 to 4','Weapon moves'],['Z','Finisher when charged'],['X','Guard. Time it for a perfect guard. With a bow, change arrows'],['G','Swap weapon, bow and magic'],['Tab','Lock on'],['R','Use quick potion'],['V','Eat quick food'],['/','Search the Pack'],['Arrows','Move through items in the Pack'],['B','Build and dig'],['Tab in build mode','Open the builder’s book'],['R / X','Turn piece / toggle furniture grid'],['2 then E','Move furniture, including full chests'],['E at a standard','Start Castle Wars as host'],['T','Throw bait, or command your beast'],['Y','Call your beast or send it home'],['U','Mount or dismount on the ground'],['Space / F / C','Stormwing climbs with Space, coasts with F and dives with C'],['E','Calm a baited beast. Release at the bell, then wait for green.'],['I J K O L M P','Pack, craft, skills, beasts, hunts, map, town'],['H','Controls'],['Esc','Settings and save'],...(!G.net.online?[]:[['Enter','Chat'],['N','Ping a spot for friends']])].map(([a,b])=>`<kbd>${a}</kbd><span>${b}</span>`).join('')}</div>`
  function fightTree(id){const s=G.save,st=styles[id],B=G.combat.book;
      const N=nodesOf(id),own=i=>B.has(id,i),links=linksFor(id),n=sel.node??0,nd=N[n],can=B.open(id,n)&&B.points(id)>0&&!own(n);const xp=id==='magic'?s.skills.magic.xp:s.schools[id].xp,[a,b]=progressAt(xp,styleXP)
      return `<section class="stage fight" style="--c:${st.color}"><div class="crest">${glyph(st.icon)}</div><div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${N.map((_,i)=>links[i].map(f=>`<line x1="${places[f][0]}" y1="${places[f][1]}" x2="${places[i][0]}" y2="${places[i][1]}" class="${own(f)&&own(i)?'on':own(f)?'half':''}"/>`).join('')).join('')}</svg>${N.map((q,i)=>`<button data-do="node" data-v="${i}" style="left:${places[i][0]}%;top:${places[i][1]}%" class="node ${own(i)?'own':B.open(id,i)?'open':''} ${i===n?'on':''} ${i>17?'fin':''}" title="${esc(q[0])}">${glyph(q[1])}</button>`).join('')}</div></section>
        <section class="detail wide card" style="--c:${st.color}"><small>${st.title} · level ${B.level(id)} · ${B.points(id)} ${B.points(id)===1?'point':'points'}</small><div class="bar xp"><i style="width:${b?min(100,a/b*100):100}%"></i></div><h3>${nd[0]}</h3><p>${nd[2]}</p>${own(n)?n<18?'<p class="dim">Learned</p>':`<button class="big wide" data-do="finisher" data-v="${B.equipped(id)===n?'base':n}">${B.equipped(id)===n?'Restore '+st.moves[5].name:'Equip '+nd[0]}</button>`:`<button class="big wide" data-do="train" ${can?'':'disabled'}>${can?'Learn':B.open(id,n)?'Needs a point. Fight with '+st.name+' to earn one.':'Learn the one before it first'}</button>`}
        <h4>Moves</h4>${[0,1,2,3,4,5].map(i=>{const m=B.moveFor(id,i);return `<div class="move">${glyph(m.icon)}<div><b>${m.name}</b> <kbd>${keys[i]}</kbd><small>${m.description||m.type||''}</small></div></div>`}).join('')}<button data-do="useschool" ${s.school===id?'disabled':''}>${s.school===id?'In use':'Fight with '+st.name}</button></section>`}

  const pages=createPages(G,{esc,glyph,pic,sel:new Proxy({},{get:(_,k)=>sel[k],set:(_,k,v)=>(sel[k]=v,true)}),fightTree});Object.assign(P,pages.pages)
  const jobText=j=>j.type==='tame'?(j.what==='any'?'Tame any beast':`Tame a ${species[j.what].name}`):j.type==='kill'?`Clear ${j.n} ${species[j.what].name}s`:`Gather ${j.n} × ${items[j.what].name}`
  const menuControls='button:enabled,a[href],input:enabled,select:enabled,textarea:enabled,[tabindex="0"]'
  // Tab cycles inside a menu even if the canvas still owns focus.
  addEventListener('keydown',e=>{
    if(e.key!=='Tab'||!U.modal||!G.playing||$('#reconnect').open)return
    const panel=menu.hidden?talk:menu
    const controls=[...panel.querySelectorAll(menuControls)].filter(b=>b.getClientRects().length)
    if(!controls.length)return
    const i=controls.indexOf(document.activeElement),n=controls.length
    e.stopPropagation();e.preventDefault()
    controls[i<0?(e.shiftKey?n-1:0):(i+n+(e.shiftKey?-1:1))%n].focus()
  },true)
  function draw(){const pg=U.page;if(!pg)return
    const active=menu.contains(document.activeElement)?document.activeElement:null
    const focused=active?.closest('[data-do]')?.dataset
    const caret=active?.id==='pack-search'?[active.selectionStart,active.selectionEnd]:null
    const preserve=menu._open&&menu._pg===pg
    const scrollers='.folio nav,.mapwrap aside,.list,.grid,.detail,.outfit,.pack-layout,.set-list,.frame main,[data-scroll]'
    const offsets=new Map()
    if(preserve)menu.querySelectorAll(scrollers).forEach((e,i)=>offsets.set(e.dataset.scroll||i,[e.scrollTop,e.scrollLeft]))
    menu.className='p-'+pg
    menu.innerHTML=`<div class="frame">${menuHeader(tabs,pg==='journal'?'map':pg,G,glyph)}<main>${P[pg]()}</main></div>`
    menu.querySelectorAll(scrollers).forEach((e,i)=>{
      const at=offsets.get(e.dataset.scroll||i)
      if(at){e.scrollTop=at[0];e.scrollLeft=at[1]}
    })
    menu.querySelector('.frame').classList.toggle('still',!!menu._open)
    if(!preserve){
      const nav=menu.querySelector('.folio nav'),current=nav?.querySelector('.on')
      if(current&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=current.offsetLeft-(nav.clientWidth-current.offsetWidth)/2
    }
    menu._pg=pg;menu._open=true
    if(sel.burst){menu.querySelector(`[data-v="${sel.burst}"].skill`)?.classList.add('burst');sel.burst=null}
    if(pg==='map')paintMap()
    if(pg==='bag')pack.tick(0)
    if(preserve&&active?.matches('#pack-search,#pack-sort,[data-armour]')){
      const input=menu.querySelector(active.id?'#'+active.id:'[data-armour]')
      input?.focus({preventScroll:true})
      if(caret)input?.setSelectionRange(...caret)
    }
    if(focused){
      const next=[...menu.querySelectorAll('button[data-do]:enabled')].find(b=>
        b.dataset.do===focused.do&&b.dataset.v===focused.v&&b.dataset.k===focused.k)
      next?.focus({preventScroll:true})
    }
    if(!menu.contains(document.activeElement))menu.focus({preventScroll:true})
  }
  U.draw=draw
  U.townChanged=()=>{if(U.page==='town'&&!/^mb/.test(document.activeElement?.id||''))draw()}
  // ---- map
  const mapImg=new Image();mapImg.src='data/map.webp';mapImg.onload=()=>U.page==='map'&&paintMap()
  const m2=(x,z,s)=>[(x/size+.5)*s,(z/size+.5)*s]
  function paintMap(){const c=$('#mapc');if(!c)return;if(sel.chart)return drawAtlas(G,c);const g=c.getContext('2d'),s=1024;g.drawImage(mapImg,0,0,s,s);const dot=(x,z,r,f,st='#1a1a10')=>{const [a,b]=m2(x,z,s);g.beginPath();g.arc(a,b,r,0,7);g.fillStyle=f;g.fill();g.lineWidth=3;g.strokeStyle=st;g.stroke();return [a,b]},txt=(t,a,b,px=22)=>{g.font=`600 ${px}px cinzel`;g.textAlign='center';g.lineWidth=6;g.strokeStyle='#0c120cdd';g.strokeText(t,a,b);g.fillStyle='#f3e7c4';g.fillText(t,a,b)}
    for(const o of targets()){
      g.save();g.beginPath();g.moveTo(...m2(G.p.x,G.p.z,s));g.lineTo(...m2(o.x,o.z,s))
      g.setLineDash([11,9]);g.lineWidth=4;g.strokeStyle=o.cls==='pin'?'#8fe3ff':'#ffd766';g.stroke();g.restore()
    }
    for(const v of settlements){const [a,b]=dot(v.x,v.z,v.id==='city'?11:8,v.id==='city'?'#ffcf6a':'#e9dcb8');txt(v.name,a,b-18,v.id==='city'?30:21)}
    for(const d of dens){const k=G.save.seen.includes(d.id)||G.save.hunt===d.id||G.save.trophies.includes(d.id),[a,b]=dot(d.x,d.z,8,G.save.trophies.includes(d.id)?'#77806a':'#d8543e');if(k)txt(d.name,a,b+30,18)}{const [a,b]=dot(temple.x,temple.z,9,'#b98cff');txt('Sealed Temple',a,b+32,18)}
    const h=G.save.spawn;if(h)dot(h.x,h.z,7,'#7de0b0');for(const b of G.build.list.values())if(b.k==='banner'||b.k==='bed'||b.k==='standard')dot(b.x,b.z,5,'#7de0b0')
    const hs=G.huntSpot();if(hs){const [a,b]=m2(hs.x,hs.z,s);g.beginPath();g.arc(a,b,22,0,7);g.strokeStyle='#ffd766';g.lineWidth=5;g.stroke()}
    if(G.marker){const [a,b]=m2(G.marker.x,G.marker.z,s);g.fillStyle='#8fe3ff';g.beginPath();g.moveTo(a,b);g.lineTo(a-9,b-24);g.lineTo(a+9,b-24);g.fill()}
    const extra=G.trails.target()
    if(extra){const [a,b]=dot(extra.x,extra.z,10,'#fed26c');txt(extra.name,a,b-18,20)}
    for(const q of G.net.peers.values()){if(!q.d)continue;const [a,b]=dot(q.pos.x,q.pos.z,8,q.dead?'#ff7760':'#8fe3ff');txt(q.name,a,b-14,18)}
    const [a,b]=m2(G.p.x,G.p.z,s);g.save();g.translate(a,b);g.rotate(G.player.yaw);g.beginPath();g.moveTo(0,-17);g.lineTo(11,13);g.lineTo(0,6);g.lineTo(-11,13);g.closePath();g.fillStyle='#fff';g.strokeStyle='#111';g.lineWidth=4;g.stroke();g.fill();g.restore()}
  // ---- talking
  const say={sage:['The mire remembers every hunter. Eight great beasts hold eight seals. Break them and the temple opens.','Any stick will do at first. Points in Skills change every blow.','A beast that eats from your hand will die for you. Try not to need it to.'],hunts:['I pay for trophies and I pay fast. Track a beast, bring supper, and hit it when it falls.','Watch the ground. If it glows, stand somewhere else.'],smith:['Bring me hide and ore and I will make you hard to kill.','Set pieces work together. Two is good. Four is better.'],trade:['Everything has a price here. Mine are the fair ones.'],arena:['Outside my walls you may settle things however you like. Inside, hands off.'],talk:['See that rooftop? I have slept on it. Sprint, jump, hold on.','Every beast has a favourite bait. The stag likes fruit. So do I.','There is a vine near the south gate that swings right over the canal.'],elder:['We are few and the reeds are tall. Any help is welcome. The board has the details.'],ferry:['The canals run slow. My punt runs slower. But it runs.'],vendor:['Fresh this morning!','Take your time.'],guard:['Keep to the road after dark.'],chat:['Busy today, is it not?','They say the King moved his bank again.','I would not go west without a torch.'],walk:['Mind the carts.','Lovely light this evening.'],buyer:['I only came for herbs. Look at me now.'],sit:['Best seat in the city.']}
  U.talk=n=>{G.talking=n.pos?n:{...n,pos:{x:n.x,y:n.y,z:n.z}};if(G.folk)G.folk.talking=n;U.modal=true;hud.classList.add('dim');I().free();I().clear();const l=n.lines||say[n.role]||say.chat,line=l[(n.said=(n.said??-1)+1)%l.length],o=[];if(n.role==='vendor'||n.role==='trade')o.push(['shop','See the goods']);if(n.role==='smith')o.push(['smith','Make gear'],['shop','Buy ore and bone']);if(n.role==='hunts')o.push(['hunts','Great hunts'],['arena','Any news from the dens?']);if(n.role==='sage')o.push(['skillpage','Teach me']);if(n.role==='elder')o.push(['boardof','What needs doing?']);if(n.role==='ferry')o.push(['ferry','Take me somewhere']);if(n.destination)o.push(['guide','Mark '+n.destination.name+' on my map']);if(n.wear)o.push(['face','Who are you?']);o.push(['close','Goodbye'])
    talk.hidden=false;talk.innerHTML=`<div><b>${esc(n.name)}</b>${n.title||n.wear?`<small>${esc(n.title||'Reedfolk · #'+n.wear.id)}</small>`:''}<p>${line}</p><nav>${o.map(([a,b])=>`<button data-do="t-${a}">${b}</button>`).join('')}</nav></div>`}
  const shopOf=n=>({name:n.name,kind:n.role==='smith'?'tools':n.role==='trade'?'books':Object.keys(shops).find(k=>shops[k]===wares(n.kind))})
  // ---- every button
  const D={
    bcat(v){arg=v},bpick(v){G.build.choose(+v);U.close()},
    keeperRecipe(id){showRecipe('basics',id)},
    pin(v){G.save.recipePin=G.save.recipePin===v?null:v;G.persist();slow=0},
    locateRecipe(){
      const o=plan(G.save.recipePin)
      if(!o)return
      sel.ready=false
      sel.craft=o.kind==='weapon'?(o.def.school==='bow'?'bows':'arms'):
        o.kind==='gear'?'armour':ammo.includes(o.id)?'bows':o.def.at==='fire'?'food':'basics'
      queueMicrotask(()=>menu.querySelector('.make-actions [aria-pressed=true]')?.closest('.row')?.scrollIntoView({block:'center'}))
    },
    readyOnly(){sel.ready=!sel.ready;menu.querySelector('.list').scrollTop=0},
    batch(v){G.makeBatch(recipes.find(r=>r.id===v))},
    trail(v,b){G.trails.act(b.dataset.k,v,markAt)},
    close:U.close,respawn(){G.respawn();G.input.grab()},page(v){arg=null;sel={};U.page=v;draw()},...pack.acts,eat(v){G.eat(v)},ctab(v){sel.craft=v;menu.querySelector('.list').scrollTop=0},craft(v){G.craft(recipes.find(r=>r.id===v))},forge(v,e){if(G.forge(e.dataset.k,v)&&weapons[v]?.school==='bow')menu.querySelector('.list').scrollTop=0},wear(v){G.wear(gear[v].slot,v);pack.finishTrial()},wield(v){G.wield(v)},vest(v){G.vest(v)},nock(v){G.save.arrow=v;G.persist();readouts.quickbar();sound('take')},node(v){sel.node=+v},train(){const id=sel.school||G.save.school;if(G.combat.train(id,sel.node??0)){sound('relic');bar()}},useschool(){G.combat.equip(sel.school||G.save.school)},school(){G.combat.next()},finisher(v){if(G.combat.book.equip(sel.school||G.save.school,v==='base'?null:+v)){sound('take');bar()}},...pages.acts,hunt(v){G.hunt(v)},job(v){const [t,d]=v.split('-');G.takeJob(jobsFor(arg||'city',G.world.day).find(j=>j.id===v))},turnin(v){G.turnIn(v,arg||'city')},buying(){sel.sell=false},selling(){sel.sell=true},buy(v){G.trade(v,false)},sell(v){G.trade(v,true)},sellall(v){G.trade(v,true,G.count(v))},smith(){U.open('craft','bench')},
    take(v){const n=G.world.store[arg]?.[v];if(n){G.world.op({k:'store',id:arg,i:v,n:-n});G.give(v,n)}},put(v){const n=G.count(v);if(n){G.pay({[v]:n});G.world.op({k:'store',id:arg,i:v,n})}},atlas(){sel.chart=!sel.chart},pinWard(i){markAt(wards[i])},unmark(){markAt(null)},mark(v){markAt(destinations()[+v])},
    abandon(v){if(sel.dropJob===v){G.abandon(v);sel.dropJob=null}else sel.dropJob=v},
    routeJob(v){
      const job=G.save.jobs.find(j=>j.id===v)
      const station=stations.find(s=>s.kind==='board'&&s.town===job?.town)
      const place=settlements.find(t=>t.id===job?.town)
      if(place){markAt({...station||place,name:place.name+' board'});D.page('map')}
    },quit(){G.leave()},
    't-shop'(){const n=shopOf(G.talking);talk.hidden=true;sel={};U.open('shop',n)},'t-smith'(){talk.hidden=true;sel={};U.open('craft','bench')},'t-hunts'(){talk.hidden=true;U.open('hunts')},'t-arena'(){const b=boards.find(b=>!G.save.trophies.includes(b.id));talk.querySelector('p').textContent=b?b.text+' Look near '+(dens.find(d=>d.id===b.spot)?.name||'the temple')+'.':'Nothing left that scares me but you.'},'t-skillpage'(){talk.hidden=true;U.open('skills')},'t-boardof'(){const t=G.talking.town;talk.hidden=true;U.open('board',t)},'t-close':U.close,'t-face'(){const id=G.talking.wear.id;talk.hidden=true;sel={mb:id};U.open('town')},
    't-guide'(){const {x,z,name}=G.talking.destination;G.marker={x,z,name};G.persist();U.close();H.toast(name+' marked on the map')},
    't-ferry'(){talk.querySelector('nav').innerHTML=settlements.filter(v=>v.id!=='city').map(v=>`<button data-do="sail" data-v="${v.id}">${v.name} · 15 coins</button>`).join('')+'<button data-do="t-close">Not today</button>'},sail(v){if(G.save.coins<15)return H.toast('Not enough coins');const s=settlements.find(q=>q.id===v);U.close();H.fade(()=>{G.coins(-15);G.player.reset(s.x+3,s.z+s.r*.55,0);G.world.clock=min(.99,G.world.clock+.03)})}}
  root.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled&&D[b.dataset.do]){const k=b.dataset.do;D[k](b.dataset.v,b);if(U.page&&!['page','close'].includes(k))draw()}
    if(e.target.id==='mapc'){const r=e.target.getBoundingClientRect(),width=sel.chart?span:size
      const edge=min(r.width,r.height),x=(e.clientX-r.left-r.width/2)/edge,z=(e.clientY-r.top-r.height/2)/edge
      if(abs(x)>.5||abs(z)>.5)return
      markAt({x:x*width,z:z*width})
      if(sel.chart){
        const w=wards.find(w=>hypot(w.x-G.marker.x,w.z-G.marker.z)<7)
        if(w)markAt(w)
      }
      draw()}})
  root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='mbnum'){e.preventDefault();D.mbgo();draw();menu.querySelector('#mbnum')?.select()}})
  root.addEventListener('change',e=>{if(e.target.id==='mbname'){sel.mbname=e.target.value;return}if(e.target.id==='mbnum')return;if('armour' in e.target.dataset){G.showArmour(e.target.checked);return}if('mbonly' in e.target.dataset){G.world.op({k:'folkonly',on:e.target.checked});return}if(e.target.dataset.pet){const q=G.pets.find(e.target.dataset.pet);if(q){G.pets.rename(q,e.target.value);draw()}return}
    const k=e.target.dataset.set;if(!k)return;const v=e.target.type==='checkbox'?e.target.checked:+e.target.value;if(k==='audio'){if(audioEnabled()!==v)toggleAudio();return}if(k==='pvp'){if(G.net.auth)G.world.op({k:'pvp',on:v});return}G.save.settings[k]=v;readouts.apply();if(!['meterValues','guidance','contrast','compact'].includes(k))G.settings();G.persist()})
  let drag=null;root.addEventListener('pointerdown',e=>{if(e.target.dataset?.live){drag=e.clientX;e.target.setPointerCapture(e.pointerId)}});root.addEventListener('pointermove',e=>{if(drag!=null){pages.art.turn((e.clientX-drag)*.011);drag=e.clientX}});root.addEventListener('pointerup',()=>drag=null)
  U.ready=()=>{readouts.apply();who();bar();party();$('#title').hidden=true;hud.hidden=false;U.modal=false}
  // ---- chat box
  const box=$('#chat input');box.onkeydown=e=>{e.stopPropagation();if((e.key==='Enter'||e.key==='Escape')&&!e.isComposing){I().clear();if(e.key==='Enter'&&box.value.trim())G.net.online?G.net.send('chat',{text:box.value.trim()}):H.chat(G.save.name,box.value.trim());box.value='';box.hidden=true;box.blur();G.input.grab()}}
  box.onblur=()=>{box.hidden=true}
  // Browsers can consume Escape themselves when leaving pointer lock.
  I().onfree=()=>{
    if(!G.playing||U.modal||!box.hidden||G.player.dead||G.net.reconnecting)return
    setTimeout(()=>{
      if(G.playing&&!U.modal&&box.hidden&&!I().locked&&!G.net.reconnecting&&!G.player.dead&&!G.build.active)U.open('settings')
    },80)
  }
  addEventListener('keydown',e=>{if($('#reconnect').open||e.target.id==='title'||$('#title').contains(e.target))return;if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;if(e.shiftKey&&e.code==='KeyM'&&G.playing&&!G.talking&&!e.target.matches('input,select,textarea')){
      e.preventDefault();e.stopImmediatePropagation()
      if(U.page==='journal')U.close();else U.open('journal')
      return
    }
    if(e.code==='Escape'&&U.modal&&G.playing&&!e.repeat){e.stopPropagation();e.preventDefault();U.close()}else if(U.modal&&U.page&&G.playing&&!document.activeElement?.matches('input:not([type=checkbox]):not([type=range]),select,textarea')){const t=e.code==='KeyH'?['help']:tabs.find(t=>'Key'+t[2]===e.code);if(t){e.stopPropagation();if(U.page===t[0])U.close();else D.page(t[0])}}},true)
  // ---- each frame
  const set=(e,k,v)=>{if(e[k]!==v){e[k]=v}},style=(e,k,v)=>{if(e['_'+k]!==v){e['_'+k]=v;e.style[k]=v}}
  let ghostHp=100,bossGhost=1,slow=0,lastClock='',frames=0,ft=0
  const nav=el('<div id="bearings"></div>'),alert=el('<div id="dangerCue"><b></b><i></i></div>'),hint=el('<div id="counter"></div>')
  const floatCue=el('<div id="floatCue"></div>')
  hud.append(nav,alert,hint,floatCue)
  function directions(){
    const list=targets()
    if(nav.children.length!==list.length)nav.innerHTML=list.map(()=>'<div><i></i><span></span></div>').join('')
    list.forEach((o,i)=>{
      const row=nav.children[i],d=distance(o)
      set(row,'className',o.cls)
      set(row.lastChild,'textContent',o.name+' · '+(d<5?'Here':d+' m'))
      style(row.firstChild,'transform','rotate('+bearing(o).toFixed(2)+'rad)')
    })
  }
  function warnings(){
    const threat=!G.player.dead&&G.beastsys.incoming()
    alert.hidden=!threat
    hud.classList.toggle('threatened',!!threat)
    pr.hidden=!!threat&&!G.player.work&&!G.build.active&&!G.survival.prompt?.assist
    if(threat){
      set(alert.firstChild,'textContent',threat.name[0].toUpperCase()+threat.name.slice(1)+' · '+threat.left.toFixed(1)+' s')
      style(alert.lastChild,'transform','scaleX('+min(1,threat.left)+')')
      alert.classList.toggle('imminent',threat.left<=.32)
    }
    const left=G.combat.counterLeft()
    hint.hidden=left<=0||G.combat.ranged||G.player.dead||G.build.active||!!G.player.mount
    if(!hint.hidden)set(hint,'textContent','Counter · Click · '+left.toFixed(1)+' s')
  }
  const q=s=>$(s),hpI=q('#vitals .hp i'),hpG=q('#vitals .hp em'),hpT=q('#vitals .hp span'),mpI=q('#vitals .mp i'),stI=q('#vitals .st i'),fdI=q('#vitals .food i'),pr=q('#prompt'),lockE=q('#lock'),bossE=q('#boss'),tape=q('#compass .tape')
  const w2s=v=>{V.copy(v).project(G.camera);return V.z<1&&abs(V.x)<1.1&&abs(V.y)<1.1?[(V.x*.5+.5)*innerWidth,(.5-V.y*.5)*innerHeight]:null}
  const projectTag=(x,y,z)=>w2s(V.set(x,y,z))
  U.tick=(dt,I)=>{
    if(G.net.online)lobby.placeTags(projectTag)
    for(let i=floats.length-1;i>=0;i--){const f=floats[i];f.t+=dt;if(f.t>1){f.e.remove();floats.splice(i,1);continue}const s=w2s(f.at);if(!s){f.e.style.opacity=0;continue}f.e.style.opacity=min(1,(1-f.t)*3);f.e.style.transform=`translate(${s[0]+f.dx*f.t}px,${s[1]-60*Math.sqrt(f.t)}px) scale(${1.35-.35*min(1,f.t*7)})`}
    if(!G.playing)return
    if(U.modal&&I.pad&&I.hit('menu')){U.close();return}
    if(U.page){if(U.page==='bag')pack.tick(dt);const c=menu.querySelector('canvas[data-live]');if(c)pages.art.tick(dt,c)}
    if(!U.modal&&!G.player.dead&&box.hidden){for(const [k,,,] of tabs)if(I.hit(k==='settings'?'menu':k==='bag'?'bag':k)){if(k==='settings'&&G.build.active){G.build.toggle(false);break}const kind=k==='beasts'&&G.pets.focusGuide();sel=kind?{btab:'guide',kind_:kind}:{};U.open(k);break}
      if(I.hit('help'))U.open('help');if(G.net.online&&I.hit('chat')){box.hidden=false;I.free();I.clear();setTimeout(()=>box.focus())}if(G.net.online&&I.hit('ping')){const x=G.p.x+G.aim.x*18,z=G.p.z+G.aim.z*18;H.ping(x,z,'');G.net.send('ping',{x,z})}}
    // vitals
    readouts.values()
    keeper.flying()
    const k=S.health/S.maxHealth*100;ghostHp=k>ghostHp?k:max(k,ghostHp-dt*28);style(hpI,'width',k.toFixed(1)+'%');style(hpG,'width',ghostHp.toFixed(1)+'%');set(hpT,'textContent',Math.ceil(S.health)+' / '+S.maxHealth);style(mpI,'width',(S.mana/S.maxMana*100).toFixed(1)+'%');style(stI,'width',(S.stamina/S.maxStamina*100).toFixed(1)+'%');style(fdI,'width',S.hunger.toFixed(0)+'%');$('#vitals').classList.toggle('low',k<28);$('#vitals .food').classList.toggle('low',S.hunger<20)
    slow-=dt;if(slow<=0){slow=.25;readouts.quickbar();if(U.page==='map'&&G.net.online)paintMap();for(const e of $('#party').children){const p=G.net.peers.get(+e.dataset.p);if(p){e.querySelector('i').style.width=(p.hp||0)+'%';e.classList.toggle('down',p.dead)}}
      $('#buffs').innerHTML=Object.entries(G.buffs).filter(([,t])=>t>G.t).map(([b,t])=>`<span>${{power:'Power',guard:'Tough',mind:'Focus',stam:'Breath',cry:'War cry'}[b]} ${t-G.t<60?Math.ceil(t-G.t)+'s':Math.ceil((t-G.t)/60)+'m'}</span>`).join('')+Object.entries({poison:'Poisoned',burn:'Burning',web:'Webbed',chill:'Chilled'}).filter(([a])=>G.ail[a]>G.t).map(([,n])=>`<span class="bad">${n}</span>`).join('')
      const c=G.world.clock*24,h=floor(c),t=`Day ${G.world.day} · ${h%12||12}:${String(floor((c%1)*6)*10).padStart(2,'0')} ${h<12?'am':'pm'}`;if(t!==lastClock){lastClock=t;$('#when').textContent=t}
      const j=G.save.jobs,tip=tipNow(),tracking=G.build.goal()+G.trails.tracker()+keeper.trail()+pinnedGoal()+j.map(j=>`<div class="${j.done?'done':''}"><span>${jobText(j)}</span><small>${j.done?'Return to '+settlements.find(s=>s.id===j.town).name:(j.have||0)+' / '+j.n}</small></div>`).join('')+(!G.danger&&tip?`<div class="tipbox">${tip}</div>`:'')
      if($('#track')._h!==tracking){$('#track')._h=tracking;$('#track').innerHTML=tracking}
      if(shown!==(G.player.mount?'mount':G.save.school+G.save.weapon))bar();mates();const hn=!U.modal&&!G.player.dead&&!G.build.active?G.pets.hint():'';const he=$('#hint');if(he._h!==hn){he._h=hn;he.innerHTML=hn}}
    for(const [i,c] of [...$('#mates').querySelectorAll('.mateh')].entries()){const p=G.pets.out[i];if(p)style(c.querySelector('.hpb i'),'width',(max(0,p.hp/p.max)*100).toFixed(0)+'%')}
    // skills
    readouts.updateMoves()
    if(G.player.mount){const e=G.player.mount,l=G.pets.rideMoves(e);[...$('#skills').querySelectorAll('.rm')].forEach((x,i)=>{const a=l[i];if(a)style(x.children[2],'height',(min(1,max(0,(e.cds[a.id]||0)-G.t)/(a.cd||.9))*100).toFixed(0)+'%')})}else if(!G.build.active&&shown===G.save.school+G.save.weapon){const id=G.save.school,r=G.combat.ready[id],ch=G.combat.charge[id];[...$('#skills').querySelectorAll('.sk')].forEach((e,i)=>{const m=i<5?styles[id].moves[i]:null,left=m?max(0,(r[i]||0)-G.t):0;style(e.lastElementChild.previousElementSibling,'height',(i===5?100-ch:min(1,left/(m.cd||m.delay||1))*100).toFixed(0)+'%');if(i===5)e.classList.toggle('ready',ch>=100)
      const timer=i===5&&ch<100?floor(ch)+'%':left>.1?String(Math.ceil(left)):''
      if(e.dataset.timer!==timer)e.dataset.timer=timer})}
    // prompt, crosshair, lock
    const p=G.survival.prompt,b=G.build.active;const pt=b?G.build.hint:p&&!U.modal&&!G.tame.m?p.label:'';if(pr._t!==pt){pr._t=pt;pr.innerHTML=pt?(b?esc(pt):`<kbd>${I.pad?'X':'E'}</kbd>${esc(pt)}<i></i>`):''}const wk=G.player.work;pr.classList.toggle('bite',!!p?.bite)
    const bob=p?.float&&!U.modal&&w2s(p.float)
    floatCue.hidden=!bob
    if(bob){
      floatCue.classList.toggle('bite',p.bite)
      style(floatCue,'transform',`translate(${bob[0]}px,${bob[1]}px)`)
    }
    if(pr.lastElementChild?.tagName==='I')pr.lastElementChild.style.width=100*(p?.meter??(wk?min(1,wk.phase*2):0))+'%'
    $('#cross').classList.toggle('on',(b||G.combat.ranged)&&!U.modal);{const c=$('#cross'),w=G.combat.drawing?G.combat.draw:0,v=(w*100).toFixed(0);if(c._w!==v){c._w=v;c.style.setProperty('--draw',v/100);c.classList.toggle('full',w>=1)}}
    const L=G.combat.lock,ls=L&&w2s(new T.Vector3(L.pos.x,L.pos.y+L.h*.55,L.pos.z));lockE.hidden=!ls;if(ls)lockE.style.transform=`translate(${ls[0]}px,${ls[1]}px)`
    // boss bar
    let bs=null;for(const m of G.beasts)if(m.boss&&!m.dead&&m.state!=='idle'&&hypot(m.pos.x-G.p.x,m.pos.z-G.p.z)<75)bs=m;if(!bs&&L&&!L.pvp&&L.s)bs=L;bossE.classList.toggle('on',!!bs);if(bs){const f=max(0,bs.hp/bs.max);bossGhost=f>bossGhost||bossE._m!==bs?f:max(f,bossGhost-dt*.25);bossE._m=bs;set(bossE.children[0],'textContent',bs.s.name);set(bossE.children[1],'textContent',bs.boss?bs.s.title:bs.lvl>1?'Hardened':'');const [a,c]=bossE.children[2].children;a.style.width=f*100+'%';c.style.width=bossGhost*100+'%';bossE.classList.toggle('rage',!!bs.enraged);const ph=bs.partHp?Object.keys(bs.partHp).map(k=>`<span class="${bs.broken.includes(k)?'x':''}">${k}</span>`).join(''):'';if(bossE.children[3]._h!==ph){bossE.children[3]._h=ph;bossE.children[3].innerHTML=ph}}
    directions();warnings()
    // compass
    const yaw=G.player.yaw,mk=(x,z,c,t)=>{let a=Math.atan2(x-G.p.x,-(z-G.p.z))-yaw;a=Math.atan2(sin(a),cos(a));return abs(a)<1.15?`<span class="${c}" style="left:${50+a/1.15*50}%">${t}</span>`:''},far=(a,b,c,t)=>mk(a,b,c,t)
    let h=''
    const tracked=G.pets.trail()?.near
    if(tracked)h+=mk(tracked.pos.x,tracked.pos.z,'trail',glyph('paw'))
    for(const [i,t] of ['N','NE','E','SE','S','SW','W','NW'].entries()){const a=i*PI/4;h+=mk(G.p.x+sin(a)*1e4,G.p.z-cos(a)*1e4,t.length>1?'min':'dir',t)}for(const s of settlements)if(hypot(s.x-G.p.x,s.z-G.p.z)<520||s.id==='city')h+=mk(s.x,s.z,'pl',glyph('home'));const hs=G.huntSpot();if(hs)h+=mk(hs.x,hs.z,'hn',glyph('hunt'));if(G.marker)h+=mk(G.marker.x,G.marker.z,'mk','▼');if(G.growth.rank('sense'))for(const c of chests)if(!G.world.chests[c.id]&&hypot(c.x-G.p.x,c.z-G.p.z)<90)h+=mk(c.x,c.z,'pl',glyph('star'));for(const q of G.net.peers.values())h+=mk(q.pos.x,q.pos.z,'pr',esc(q.name));for(let i=pings.length-1;i>=0;i--){if(pings[i].t<G.t)pings.splice(i,1);else h+=mk(pings[i].x,pings[i].z,'mk','◆')}if(tape._h!==h){tape._h=h;tape.innerHTML=h}
    if(G.save.settings.fps){ft+=dt;frames++;if(ft>.5){$('#fps').textContent=round(frames/ft)+' fps · '+round(G.gfx.size[2]*100)+'%';ft=frames=0}}$('#fps').hidden=!G.save.settings.fps}
  // ---- first steps, one at a time
  const steps=[['arm',()=>G.save.arms.length>1,'Press J to craft your first weapon. You have enough for a sword, spear, club or bow.'],['reeds',()=>G.count('fibre')>=3||G.save.tool,'Walk up to reeds or grass and hold E to gather fibre.'],['wood',()=>(G.save.stats.chops||0)>2,'Stand beside a tree and hold E to chop it.'],['tool',()=>G.save.tool>0,'Break a rock for stone, then press J and choose Tools to make Flint Tools.'],['fight',()=>(G.save.stats.kills||0)>0,()=>G.save.hand==='bow'?'Hold click to draw, let go to shoot. G swaps weapons. Something in the reeds is hungry.':'Click to strike, Q to dodge, right click to guard. Something in the reeds is hungry.'],['build',()=>(G.save.stats.built||0)>0,'Press B to build. Start with a campfire or a foundation.'],['cook',()=>(G.save.stats.crafted||0)>1,'Cook at a campfire with E, or make salves with J.'],['city',()=>G.save.seen.includes('city'),'Follow the road north to Lanternrest, the market city.'],['tame',()=>G.save.pets.length>0,'Make bait with J, wear a beast down, then press T to throw it and hold E to calm it.'],['hunt',()=>G.save.hunt||G.save.trophies.length,'Press L and track your first great hunt.']]
  const tipNow=()=>{
    if(G.practice==='stormwing')return 'Flight practice · No saves. U to ride Kestrel. Hold Space to climb.'
    if(G.practice==='taming')return G.save.pets.length?'Practice complete · Press O to care for your new companion. Progress here is temporary.':'Taming practice · No saves. Aim at the golden stag and press T before approaching.'
    if(G.build?.list.has('demo-nightfire'))return G.build.war.active?'Red dots are raiders. Sound the drum with E near the east wall, or fire the ballista upstairs.':'Nightwatch practice · No saves. Use E at the gate, then E at the burning beacon. B then Tab opens the builder’s book.'
    if(G.build?.list.has('practice-0'))return G.build.war.active?'Use the ballista on the upper deck. Repair damaged walls with E.':'Practice world · No saves. E opens the gate and starts the siege at the standard. B then Tab opens the builder’s book.';if(G.save.hand==='bow'&&!ammo.some(k=>G.count(k)))return 'Out of arrows. Press J and choose Bows and arrows. Eight cost 1 timber and 1 fibre.';for(const [k,done,t] of steps){if(G.save.tips[k])continue;if(done()){G.save.tips[k]=1;continue}return typeof t==='function'?t():t}return ''}
  return U
}
