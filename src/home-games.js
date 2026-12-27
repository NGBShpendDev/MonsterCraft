import * as T from 'three'
import {sound} from '../ape/foley.js'
import {sockets} from './home-art.js'
import {boxingRound,frogRound} from './home-rounds.js'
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
  let taps={},fight=false
  const release=()=>{touches.clear();down.clear();taps={}}
  const quit=()=>{if(piece)G.ui.close()}
  const active=k=>down.has(k)||[...touches.values()].includes(k)
  function press(k){
    if(!stage||!round||round.result)return
    if(fight)taps[k]=true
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
    round=fight?boxingRound():frogRound()
    ready=2.25;t=0;wasFlash=0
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
    fight=b.k==='boxing'
    piece=b;paused=false
    G.ui.page=null;G.ui.modal=true
    G.input.free();G.input.clear();G.combat.cancel()
    document.body.classList.add('home-playing')
    modal.innerHTML=`<header>${fight?hud('You','red'):'<section class="red"><strong>Frog frenzy</strong><b>0</b></section>'}
      <time>${fight?'60':'30'}</time>
      ${fight?hud('Blue corner','blue'):'<section class="blue"><strong>Personal best</strong><b>'+(+G.save.homeRecords?.frogs||0)+'</b></section>'}
      <button data-quit autofocus>Leave <kbd>Esc</kbd></button></header>
      <output role="status">Getting ready…</output>
      <aside hidden><h2></h2><p></p><button data-retry>Play again <kbd>R</kbd></button><button data-quit>Return home</button></aside>
      <footer><p>${fight?'Guard or slip the windup, then counter. Watch the gold stamina bar.':'Tap the matching frog as it rises. Gold is worth triple. Every four in a row increases the multiplier.'}</p>
      <div>${(fight?moves:numbers).map(button).join('')}</div></footer>`
    modal.showModal()
    start()
    try{
      const current=round
      let scene
      if(fight){
        ring??=boxingStage(models,G);scene=await ring
        if(current!==round)return
        await scene.select(G.hero.chosen)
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
    if(fight){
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
  function tick(dt,I){
    stars.tick()
    if(!piece)return
    if(blocked(piece)||I.hit('menu')||!G.playing)return quit()
    if(!stage||paused||round.result)return
    t+=dt;ready=max(0,ready-dt)
    if(!ready){
      const input={...taps,axis:+active('right')-active('left')||I.x,guard:active('guard')||I.down('guard')}
      if(I.pad){
        if(fight){
          input.jab||=I.hit('light');input.cross||=I.hit('m1');input.slip||=I.hit('dodge')
        }else{
          const i=['use','jump','dodge','guard','light'].findIndex(k=>I.hit(k))
          if(i>=0)input.tap=i
        }
      }
      round.step(dt,input)
      if(round.flash>wasFlash)sound(fight?'impact':'take')
      wasFlash=round.flash
    }
    taps={}
    for(const el of modal.querySelectorAll('[data-move]'))el.classList.toggle('on',active(el.dataset.move))
    label(q('time'),ceil(round.left))
    let cue=''
    if(fight){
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
    label(q('output'),ready?'Ready  ·  '+ceil(ready):cue||(round.flash?round.call:''))
    if(round.result)finish()
  }
  const target=new T.Vector3(),savedPos=target.clone(),savedRot=new T.Quaternion()
  let heroVisible,fov
  function view(dt){
    if(!stage)return
    const c=G.camera
    savedPos.copy(c.position);savedRot.copy(c.quaternion);fov=c.fov
    heroVisible=G.hero.root.visible;G.hero.root.visible=false
    stage.draw(paused?0:dt,t,round)
    const r=stage.root
    const x=fight?(round.me.x+round.cpu.x)*.5:0
    r.localToWorld(c.position.set(x,fight?2.28:2.31,fight?2.02:1.49))
    c.lookAt(r.localToWorld(target.set(x,fight?1.33:1.28,0)))
    c.fov=min(113,max(fight?65:56,2*Math.atan((fight?.87:.74)/c.aspect)*180/Math.PI))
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
    G.hero.root.visible=heroVisible
    c.position.copy(savedPos);c.quaternion.copy(savedRot);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  function offer(b){
    if(b.k==='starvault')return [stars.lit(b)?'Put away the stars':'Project a pocket galaxy',()=>{stars.toggle(b);sound('take')}]
    if(b.k==='springcap')return ['Bounce mushroom · Launch',()=>{
      if(hypot(G.p.x-b.x,G.p.z-b.z)>.88)return G.hud.toast('Stand on the cap to bounce')
      if(G.player.falling||G.player.mount)return
      G.player.launch(12.4);G.fx.emit(G.p,0xffcd57,1.5,24);sound('roll')
    }]
    return [b.k==='boxing'?'Box · 60s sparring round':'Play Frog frenzy · 30s',()=>open(b)]
  }
  return {offer,tick,view,restore,dismiss,get active(){return !!piece},get round(){return round}}
}
