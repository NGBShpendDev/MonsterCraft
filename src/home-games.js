import * as T from 'three'
import {sound} from '../ape/foley.js'
import {sockets} from './home-art.js'
import {boxingRound,bagRound,frogRound} from './home-rounds.js'
import {boxingStage,frogStage,planetarium} from './home-stage.js'
const bindings={KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',KeyJ:'jab',KeyK:'cross',Space:'guard',KeyQ:'slip'}
const moves=[['left','A','Back'],['right','D','Step in'],['jab','J','Jab'],['cross','K','Cross'],['guard','Space','Guard'],['slip','Q','Slip']]
const numbers=['Left','Middle','Right','Rear left','Rear right'].map((s,i)=>[i,i+1,s])
const button=([id,key,name])=>`<button data-move="${id}"><kbd>${key}</kbd>${name}</button>`
const hud=(label,side)=>`<section class="${side}"><strong>${label}</strong><b></b><meter aria-label="${label} health" max="100" value="100"></meter><progress aria-label="${label} stamina" max="100" value="100"></progress></section>`
const {max,min,abs,hypot,ceil}=Math
export function homeGames(G,models){
  const stars=planetarium(G),modal=document.createElement('dialog'),down=new Set(),touches=new Map()
  modal.id='home-game'
  document.body.append(modal)
  const q=s=>modal.querySelector(s)
  const places=sockets.map(()=>new T.Vector3())
  let piece,stage,ring,arcade,round,t=0,ready=0,wasFlash=0,paused=false
  let taps={},fight=false,drill=false,elapsed=0,queued=null
  const release=()=>{touches.clear();down.clear();taps={};queued=null}
  const quit=()=>{if(piece)G.ui.close()}
  const active=k=>down.has(k)||[...touches.values()].includes(k)
  function press(k){
    if(!stage||!round||round.result)return
    if(fight){
      taps[k]=true
      // A press just before the bell or the end of recovery is intentional.
      if(k==='jab'||k==='cross')queued={kind:k,expires:t+.14}
    }
    else if(/^[0-4]$/.test(k))taps.tap=+k
  }
  addEventListener('keydown',e=>{
    if(!piece||e.ctrlKey||e.metaKey||e.altKey||e.code==='Tab'||e.code==='Enter')return
    e.stopImmediatePropagation();e.preventDefault()
    if(e.repeat)return
    if(e.code==='Escape')return quit()
    if(e.code==='KeyR'&&round.result)return start()
    const k=fight?bindings[e.code]:/^Digit[1-5]$/.test(e.code)?String(+e.code.slice(-1)-1):null
    if(k){down.add(k);press(k)}
  },true)
  addEventListener('keyup',e=>down.delete(bindings[e.code]))
  addEventListener('blur',()=>{release();if(piece)paused=true})
  addEventListener('focus',()=>paused=false)
  modal.oncancel=e=>{e.preventDefault();quit()}
  modal.onpointerdown=e=>{
    const el=e.target.closest('[data-move]')
    if(!el){
      if(!fight&&stage&&ready===0&&e.target===modal){
        const x=e.clientX,y=e.clientY
        let best=-1,dist=max(36,min(innerWidth,innerHeight)*.133)
        places.forEach((p,i)=>{
          const d=hypot(p.x-x,p.y-y)
          if(d<dist){best=i;dist=d}
        })
        if(best!==-1)press(String(best))
      }
      return
    }
    e.preventDefault();el.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,el.dataset.move);press(el.dataset.move)
  }
  modal.onlostpointercapture=modal.onpointercancel=modal.onpointerup=e=>touches.delete(e.pointerId)
  modal.onclick=e=>{
    const el=e.target.closest('button')
    if(!el)return
    if(el.hasAttribute('data-quit'))quit()
    else if(el.hasAttribute('data-retry'))start()
    else if(e.detail===0&&el.dataset.move)press(el.dataset.move)
  }
  function dismiss(){
    if(!piece)return
    stage?.root.removeFromParent()
    piece=null;stage=null;round=null
    release();modal.close()
    document.body.classList.remove('home-playing')
  }
  function start(){
    release()
    round=drill?bagRound():fight?boxingRound():frogRound()
    elapsed=0
    if(drill)label(q('.blue b'),0)
    ready=2.25;t=0;wasFlash=0
    if(drill)q('nav').dataset.sequence=''
    q('aside').hidden=true
    q('footer').hidden=false
    q('output').textContent='Get ready'
  }
  function blocked(b){
    return G.player.dead||G.player.mount||G.danger||G.assault?.active||G.build.war.active||
      G.net.reconnecting||G.build.list.get(b.id)!==b||b.piece.hidden||
      hypot(b.x-G.p.x,b.z-G.p.z)>4||abs(b.y-G.p.y)>1.9
  }
  async function open(b){
    if(piece||G.ui.modal)return
    if(blocked(b))return G.hud.toast('Come back on foot when the fighting stops')
    drill=b.k==='heavybag'
    fight=drill||b.k==='boxing'
    // A player can interact before the placement animation has finished.
    // Settle the deck and props before the solo world clock pauses.
    G.build.joinery?.update(true)
    piece=b;paused=false
    G.ui.page=null;G.ui.modal=true
    G.input.free();G.input.clear();G.combat.cancel()
    document.body.classList.add('home-playing')
    modal.classList.remove('using-gamepad')
    modal.classList.toggle('drill',drill)
    modal.innerHTML=`<header>${drill?'<section class="red"><strong>Heavy bag</strong><b>0</b><progress aria-label="Stamina" max="100" value="100"></progress></section>':fight?hud('You · Red','red'):'<section class="red"><strong>Frog frenzy</strong><b>0</b></section>'}
      <time>${fight&&!drill?'60':'30'}</time>
      ${drill?'<section class="blue"><strong>Streak</strong><b>0</b></section>':fight?hud('Blue corner','blue'):'<section class="blue"><strong>Personal best</strong><b>'+(+G.save.homeRecords?.frogs||0)+'</b></section>'}
      <button data-quit autofocus>Leave <kbd>Esc</kbd></button></header>
      ${drill?'<nav aria-label="Combination"></nav>':''}
      <output role="status">Getting ready…</output>
      <aside hidden><h2></h2><p></p><button data-retry>Play again <kbd>R</kbd></button><button data-quit>Return home</button></aside>
      <footer><p>${drill?'Match the punches from left to right. A complete set earns four extra points.':fight?'Guard or slip the windup, then counter. Watch the gold stamina bar.':'Tap the matching frog as it rises. Gold is worth triple. Every four in a row increases the multiplier.'}</p>
      <div>${(drill?moves.slice(2,4):fight?moves:numbers).map(button).join('')}</div></footer>`
    modal.showModal()
    start()
    try{
      const current=round
      let scene
      if(fight){
        ring??=boxingStage(models,G);scene=await ring
        if(current!==round)return
        await scene.select(G.hero.chosen,G.save.vest)
      }else scene=arcade??=frogStage(models)
      if(current!==round)return
      stage=scene;stage.root.position.set(b.x,b.y,b.z);stage.root.rotation.y=b.yaw
      G.scene.add(stage.root)
      stage.root.updateMatrixWorld(true)
      sound('take')
    }catch(e){
      if(piece!==b)return
      ring=null;quit();G.hud.toast('Could not load the training partner')
      console.warn('Home game',e)
    }
  }
  function finish(){
    const record=G.save.homeRecords??={}
    if(drill){
      record.bag=max(+record.bag||0,round.score)
      q('aside p').textContent=round.sets+' sets · Best streak '+round.best+' · Personal best '+record.bag
    }else if(fight){
      if(round.me.hp>round.cpu.hp)record.wins=(+record.wins||0)+1
      q('aside p').textContent=round.me.hits+' landed · '+round.cpu.hits+' taken · '+(record.wins||0)+' career wins'
    }else{
      record.frogs=max(+record.frogs||0,round.score)
      q('aside p').textContent='Personal best · '+record.frogs
    }
    G.persist();sound('relic')
    q('output').textContent=''
    q('aside h2').textContent=round.result
    q('aside').hidden=false;q('footer').hidden=true
  }
  const label=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
  // The controller's normal dialog handler consumes gameplay buttons.
  // Route the live round here and restore menu navigation at the scorecard.
  function pad(x,held,hit){
    if(!piece||!round||round.result)return false
    if(hit(9)){quit();return true}
    if(fight){
      taps.axis=x
      taps.guard=held(4)||held(6)
      if(hit(2)||hit(7))press('jab')
      if(hit(3)||hit(0))press('cross')
      if(hit(1))press('slip')
    }else{
      const i=[2,0,1,4,5].findIndex(hit)
      if(i>=0)press(String(i))
    }
    return true
  }
  let spring
  function tick(dt,I){
    stars.tick()
    if(spring){
      const {b,start}=spring,u=min(1,(G.t-start)/.46)
      // Animate the visual instance only. Keep collisions and the launch
      // height identical for visitors on the same floor.
      if(G.build.list.get(b.id)===b&&u<1){
        b.piece.m.elements[5]=1-.29*Math.sin(4*Math.PI*u)*(1-u)**2
      }else{b.piece.m.elements[5]=1;spring=null}
    }
    if(!piece)return
    if(blocked(piece)||I.hit('menu')||!G.playing)return quit()
    if(!stage||paused)return
    if(round.result){
      if(elapsed<1){
        elapsed+=dt;t+=dt
        round.flash=max(0,round.flash-dt)
        if(fight){
          for(const f of [round.me,round.cpu])if(f){
            if(f.move&&(f.move.t+=dt)>=f.move.life)f.move=null
            f.recoil*=Math.exp(-18*dt);f.reaction*=Math.exp(-11*dt)
            f.slip=max(0,f.slip-dt);f.cover*=Math.exp(-11*dt)
          }
        }
      }
      return
    }
    t+=dt;ready=max(0,ready-dt)
    if(!ready){
      const input={...taps,axis:+active('right')-active('left')||taps.axis||I.x,guard:taps.guard||active('guard')||I.down('guard')}
      if(queued&&queued.expires>=t&&(!round.me.move||round.me.move.life-round.me.move.t<=dt))input[queued.kind]=true
      round.step(dt,input)
      if(queued&&(queued.expires<t||round.me.move?.t===0))queued=null
      if(round.flash>wasFlash&&round.contact)sound(fight?'impact':'take')
      wasFlash=round.flash
    }
    if(modal.classList.contains('using-gamepad')!==!!I.pad){
      modal.classList.toggle('using-gamepad',!!I.pad)
      const list=drill?moves.slice(2,4):fight?moves:numbers
      const hints=drill?['□','△']:fight?['←','→','□','△','L1','○']:['□','×','○','L1','R1']
      modal.querySelectorAll('footer kbd').forEach((el,i)=>label(el,I.pad?hints[i]:list[i][1]))
      label(q('header kbd'),I.pad?'Options':'Esc')
    }
    taps={}
    for(const el of modal.querySelectorAll('[data-move]')){
      const k=el.dataset.move
      el.classList.toggle('on',active(k)||round.me?.move?.kind===k||k==='guard'&&round.me?.guard||k==='slip'&&round.me?.slip>0)
    }
    label(q('time'),ceil(round.left))
    let cue=''
    if(drill){
      label(q('.red b'),round.score);label(q('.blue b'),round.combo)
      q('.red progress').value=round.me.energy
      const nav=q('nav'),sequence=round.pattern.join(':')
      if(nav.dataset.sequence!==sequence){
        nav.dataset.sequence=sequence
        nav.innerHTML=round.pattern.map(k=>'<span>'+k+'</span>').join('')
      }
      Array.from(nav.children).forEach((el,i)=>{el.className=i<round.mark?'done':i===round.mark?'next':''})
      if(round.me.energy<(round.pattern[round.mark]==='cross'?24:12))cue='Catch your breath'
    }else if(fight){
      for(const [selector,f] of [['.red',round.me],['.blue',round.cpu]]){
        const side=q(selector)
        label(side.querySelector('b'),f.hp)
        side.querySelector('meter').value=f.hp
        side.querySelector('progress').value=f.energy
      }
      const move=round.cpu.move
      if(move&&!move.struck)cue=move.kind==='cross'?'Cross incoming':'Jab incoming'
      else if(round.me.energy<12)cue='Catch your breath'
      else if(round.cpu.x-round.me.x>1.46)cue='Step in'
    }else label(q('.red b'),round.score)
    label(q('output'),ready?'Ready  ·  '+ceil(ready):(round.flash?round.call:cue))
    if(round.result)finish()
  }
  const target=new T.Vector3(),savedPos=target.clone(),savedRot=new T.Quaternion()
  let heroVisible,fov,hadCutaway
  function view(dt){
    if(!stage)return
    const c=G.camera
    savedPos.copy(c.position);savedRot.copy(c.quaternion);fov=c.fov
    heroVisible=G.hero.root.visible;G.hero.root.visible=false
    if(drill){hadCutaway=piece.piece.cutaway;piece.piece.cutaway=true}
    stage.draw(paused?0:dt,t,round,elapsed)
    const r=stage.root
    const x=drill?-.51:fight?(round.me.x+round.cpu.x)*.5:0
    const zoom=fight&&!drill?max(0,round.cpu.x-round.me.x-1.65):0
    const impulse=fight&&round.contact&&!G.save.settings.calm?max(0,round.flash-.24)*.19:0
    r.localToWorld(c.position.set(x+(fight?-.19:0),drill?1.78:fight?2.07:2.31,fight?2.045-impulse:1.49))
    c.lookAt(r.localToWorld(target.set(x,drill?1.035:fight?1.32:1.28,0)))
    c.fov=min(136,max(fight?65:56,2*Math.atan((fight?.89+zoom*.26:.74)/c.aspect)*180/Math.PI))
    c.updateProjectionMatrix()
    if(!fight){
      c.updateMatrixWorld()
      sockets.forEach(([dx,dz],i)=>{
        const p=r.localToWorld(places[i].set(dx,1.09,dz)).project(c)
        p.x=(p.x+1)*innerWidth*.5;p.y=(1-p.y)*innerHeight*.5
      })
    }
  }
  function restore(){
    if(!stage)return
    const c=G.camera
    if(drill)piece.piece.cutaway=hadCutaway
    G.hero.root.visible=heroVisible
    c.position.copy(savedPos);c.quaternion.copy(savedRot);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  function offer(b){
    if(b.k==='starvault')return [stars.lit(b)?'Put away the stars':'Project a pocket galaxy',()=>{stars.toggle(b);sound('take')}]
    if(b.k==='springcap')return ['Bounce mushroom · Launch',()=>{
      if(hypot(G.p.x-b.x,G.p.z-b.z)>.88)return G.hud.toast('Stand on the cap to bounce')
      if(G.player.falling||G.player.mount)return
      if(!G.save.settings.calm){
        if(spring)spring.b.piece.m.elements[5]=1
        spring={b,start:G.t}
      }
      G.player.launch(12.4);G.fx.emit(G.p,0xffcd57,1.5,24);sound('roll')
    }]
    if(b.k==='heavybag')return ['Heavy bag · 30s combination drill',()=>open(b)]
    return [b.k==='boxing'?'Box · 60s sparring round':'Play Frog frenzy · 30s',()=>open(b)]
  }
  return {offer,pad,tick,view,restore,dismiss,get active(){return !!piece},get round(){return round}}
}
