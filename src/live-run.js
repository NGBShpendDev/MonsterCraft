import * as T from 'three'
import {chapters} from './expedition.js'
import {expedition} from './expedition-ai.js'
import {jobs,distance} from './helper-orders.js'
import {height} from './world.js'
import {need} from './growth.js'

export function liveRun(G){
  const I=G.input
  const state={active:true,speed:1,paused:false,error:'',action:'Gathering the crew',detail:'',saved,view,tick,toggle,takeover,problem,live:()=>state.active&&!state.paused}
  const drive=expedition(G,state),j=state.journey
  const box=document.createElement('section')
  box.id='watch-run';box.className='run-saved';box.setAttribute('aria-label','Saved autoplay')
  box.innerHTML=`<div class="run-story">
    <div class="run-line"><strong></strong><span></span><b></b></div>
    <ol>${chapters.map(n=>'<li>'+n+'</li>').join('')}</ol>
    <h2></h2><p></p><div class="run-team"></div></div>
    <div class="run-keys"><button data-run="pause">Pause</button><button data-run="speed">1×</button>
    <button data-run="take">Take over</button><button data-run="leave">Save &amp; exit</button></div>`
  const find=k=>box.querySelector(k),labels=[...box.querySelectorAll('li')]
  const chips=state.team.map(()=>{
    const c=document.createElement('span');c.className='working'
    find('.run-team').append(c);return c
  })
  document.body.append(box);document.body.classList.add('is-watching')
  I.enabled=false;I.clear();I.free()
  let drawAt=0,stored=false
  function saved(ok){
    stored=ok
    if(!ok)problem('Could not save. Free browser storage and try again.')
    else draw()
  }
  function draw(){
    const s=G.save
    find('.run-line strong').textContent='Expedition '+j.cycle
    find('.run-line span').textContent=(stored?'Autosave on':'Saving…')+' · '+j.wings+' additions'
    find('.run-line b').textContent='Rank '+s.level+' · '+s.xp+'/'+need(s.level)+' XP'
    const index=chapters.indexOf(j.stage)
    labels.forEach((li,i)=>li.className=i===index?'now':i<index?'past':'')
    find('h2').textContent=state.paused?'Autoplay paused':state.action
    find('p').textContent=state.error||(state.paused?'Your progress stays in this solo save.':state.detail)
    state.team.forEach((h,i)=>{
      chips[i].textContent=h.name+' Lv '+h.level+' · '+jobs[h.job]
      chips[i].title=h.xp+' XP · '+h.report
    })
    find('[data-run=pause]').textContent=state.paused?'Resume':'Pause'
    find('[data-run=speed]').textContent=state.speed+'×'
  }
  function problem(message){
    state.paused=true;state.error=message;I.clear();draw()
  }
  function toggle(){
    state.error='';state.paused=!state.paused;I.clear()
    G.saveNow();draw()
  }
  function takeover(){
    G.saveNow()
    state.active=false;state.speed=1;state.paused=false
    window.removeEventListener('keydown',keyboard,true)
    document.body.classList.remove('is-watching')
    box.remove();G.combat.lock=null;I.enabled=true;I.clear()
    G.autoplay=null
    const url=new URL(location.href)
    if(url.searchParams.has('autoplay')){
      url.searchParams.delete('autoplay');url.searchParams.set('solo','');history.replaceState(null,'',url)
    }
    G.hud.toast('You have control · Resume autoplay in Helpers')
    I.grab()
  }
  function keyboard(e){
    if(e.metaKey||e.ctrlKey||e.altKey||e.key==='Tab'||e.target.closest?.('button')&&['Space','Enter'].includes(e.code))return
    e.stopImmediatePropagation()
    if(!e.repeat&&['Space','Escape'].includes(e.code)){e.preventDefault();toggle()}
  }
  window.addEventListener('keydown',keyboard,true)
  box.onclick=e=>{
    const cmd=e.target.closest('button')?.dataset.run
    if(cmd==='pause')toggle()
    if(cmd==='speed'){state.speed=state.speed===1?2:1;draw()}
    if(cmd==='take')takeover()
    if(cmd==='leave'){G.saveNow();if(stored)G.leave()}
  }
  function tick(dt){
    I.clear()
    drive(dt)
    if(G.t>drawAt){drawAt=G.t+.18;draw()}
  }
  const camera=G.camera,eye=camera.position.clone(),goal=new T.Vector3(),look=new T.Vector3(),focus=G.p.clone()
  let weight=0
  function view(dt){
    if(!dt)return
    const at=state.watch,near=at&&distance(G.p,at)<9&&!G.danger
    weight+=((near?1:0)-weight)*(1-Math.exp(-dt*3.6))
    if(near){
      const a=(at.r||0)*Math.PI/2+.56*Math.sin(G.t*.12)
      goal.set(at.x,at.y??height(at.x,at.z),at.z)
      look.copy(goal);look.y+=.9
      goal.x+=10*Math.sin(a);goal.z+=10*Math.cos(a)
      goal.y=Math.max(goal.y+4.85,height(goal.x,goal.z)+1.6)
      eye.lerp(goal,1-Math.exp(-dt*4));focus.lerp(look,1-Math.exp(-dt*4))
    }
    if(weight<.01){eye.copy(camera.position);focus.copy(G.p);return}
    camera.position.lerp(eye,weight)
    const normal=camera.quaternion.clone()
    camera.lookAt(focus);camera.quaternion.slerp(normal,1-weight)
    camera.updateMatrixWorld()
  }
  draw()
  return state
}
