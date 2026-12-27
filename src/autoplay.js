// A guided run in an isolated solo world. Drive the regular player input,
// work orders, crafting and combat. Never synthesize XP, loot or a victory.
import * as T from 'three'
import {height} from './world.js'
import {plantsNear} from './flora.js'
import {recipes} from './items.js'
import {need} from './growth.js'
import {distance,jobs} from './helper-orders.js'
const chapters=['Explore','Collect','Build','Farm','Craft','Battle','Return']
const guide=[
  'Scout the trail with your Meebits.',
  'Split a log and send a helper for fibre.',
  'Pipkin is building a furnished cottage.',
  'Clover plants and harvests Bogmint.',
  'Turn the harvest into healing salves.',
  'Defend the clearing with Flint.',
  'The cottage is ready for the next expedition.'
]
const {atan2,sin,cos,min,max}=Math
export function watchRun(G){
  if(!G.helpers||!new URLSearchParams(location.search).has('autoplay'))throw Error('Autoplay requires a practice world')
  const H=G.helpers,[builder,farmer,guard]=H.list
  const state={active:true,paused:false,speed:1,index:0,elapsed:0,stageTime:0,complete:false,issue:''}
  const I=G.input,player=G.player,home={x:25.5,z:264},porch={x:25.5,z:269.4}
  const log=plantsNear(26,273,4,G.flora.variants).find(o=>o.kind==='log')
  const frame=document.createElement('section')
  frame.id='watch-run';frame.setAttribute('aria-label','Autoplay controls')
  frame.innerHTML=`<div class="run-story"><div class="run-line"><strong>Autoplay</strong><span>Practice world · Unsaved</span><b></b></div>
    <ol>${chapters.map(k=>'<li>'+k+'</li>').join('')}</ol>
    <h2></h2><p></p><div class="run-team"></div></div>
    <div class="run-keys"><button data-run="pause">Pause</button><button data-run="speed">1×</button>
    <button data-run="take">Take over</button><button data-run="again">Restart</button><button data-run="leave">Title</button></div>`
  document.body.append(frame);document.body.classList.add('is-watching')
  const $=s=>frame.querySelector(s)
  const tags=H.list.map(h=>{
    const chip=document.createElement('span');$('.run-team').append(chip);return chip
  })
  const head=$('h2'),detail=$('p'),level=$('.run-line b'),steps=[...frame.querySelectorAll('li')]
  let foe,houseId,planterId,last=-1,lastStrike=0,crafted=false
  const camera=new T.Vector3(),focus=new T.Vector3(),want=new T.Vector3(),at=new T.Vector3()
  const live=()=>state.active&&!state.paused&&!state.issue&&!state.complete
  const draw=()=>{
    if(!state.active)return
    const i=state.index,s=G.save
    steps.forEach((q,j)=>q.className=j<i||state.complete?'past':j===i?'now':'')
    level.textContent='Rank '+s.level+' · '+s.xp+'/'+need(s.level)+' XP'
    head.textContent=state.issue?'Run interrupted':state.complete?'Expedition complete':state.paused?'Autoplay paused':guide[i]
    const n=G.world.builds.filter(o=>houseId&&o.id.startsWith(houseId+'-')).length
    detail.textContent=state.issue||[
      'Starting with camp supplies. Your personal world is untouched.',
      G.count('wood')+' wood · '+G.count('fibre')+' fibre in your pack',
      n+' / 11 pieces · '+G.count('wood')+' wood remaining',
      planterId?'Planter ready · '+G.count('herb')+' Bogmint in the pack':'Building a planter for the first crop.',
      crafted?'Crafted 2 salves · '+G.count('salve')+' in the pack':'Use 3 Bogmint and 1 fibre for 2 salves.',
      foe?foe.s.name+' · '+Math.max(0,Math.ceil(foe.hp))+' / '+foe.max+' HP':'On guard',
      'Rank '+s.level+' · '+(s.stats.kills||0)+' defeated · Take over to keep playing.'
    ][i]
    H.list.forEach((h,j)=>{
      tags[j].textContent=h.name+' Lv '+h.level+' · '+(h.job==='idle'&&h.done?'Done':jobs[h.job])
      tags[j].className=h.job==='idle'?'':'working'
    })
    $('[data-run=pause]').textContent=state.paused?'Resume':'Pause'
    $('[data-run=speed]').textContent=state.speed+'×'
    for(const k of ['pause','speed'])$('[data-run='+k+']').disabled=!!state.issue||state.complete
  }
  function fail(reason){state.issue=reason;I.clear();draw()}
  function advance(){
    state.index++;state.stageTime=0;I.clear();last=-1
  }
  function order(h,job,k,site){
    const why=H.assign(h.id,job,k,site)
    if(why)fail(why)
    return !why
  }
  function toggle(){
    if(state.complete||state.issue)return
    state.paused=!state.paused;I.clear();draw()
  }
  function takeover(){
    state.active=false;state.paused=false;state.speed=1
    I.enabled=true;I.clear();G.combat.lock=null
    player.zoom=5.1;player.pitch=.21
    document.body.classList.remove('is-watching')
    frame.className='run-manual'
    frame.innerHTML='<span>Practice · Unsaved</span><button data-run="again">Restart</button><button data-run="leave">Title</button>'
    G.hud.toast('You have control · Shift + N opens helpers')
    I.grab()
  }
  frame.addEventListener('click',e=>{
    const action=e.target.closest('button')?.dataset.run
    if(action==='pause')toggle()
    if(action==='speed'){state.speed=state.speed===1?2:1;draw()}
    if(action==='take')takeover()
    if(action==='again')location.assign('./?solo&clean&autoplay')
    if(action==='leave')location.assign('./')
  })
  window.addEventListener('keydown',e=>{
    if(!state.active||e.altKey||e.ctrlKey||e.metaKey||e.key==='Tab')return
    if(e.target.closest?.('button')&&['Enter','Space'].includes(e.code))return
    e.stopImmediatePropagation()
    if(['Space','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)toggle()}
  },true)
  // Only this practice pack has a head start. It is short of the lumber
  // needed for the house and farm. The remaining supplies are gathered.
  Object.assign(G.save.bag,{wood:29,stone:4,clay:2,herb:1,fibre:16,resin:1})
  G.world.clock=.38
  player.reset(26,283,0);player.pitch=.21;player.zoom=5.4
  I.enabled=false;I.clear();I.free()
  camera.set(29,Math.max(0,G.p.y)+3.3,288);focus.set(26,G.p.y+1,280)
  draw()
  function walk(target,stop,dt){
    const theta=atan2(target.x-G.p.x,G.p.z-target.z),delta=atan2(sin(theta-player.yaw),cos(theta-player.yaw))
    player.yaw+=delta*(1-Math.exp(-dt*10))
    const d=distance(target,G.p)
    if(d<=stop)return true
    I.z=absTurn(delta)*min(1,.28+(d-stop)*.47)
    return false
  }
  function absTurn(delta){return max(0,cos(delta))}
  function tick(dt){
    if(!live())return
    I.clear();state.elapsed+=dt;state.stageTime+=dt
    const t=state.stageTime
    if(player.dead)return fail('The hunter fell. Restart or take over to respawn.')
    if(t>75)return fail('The crew needs help. Take over to inspect the site or restart.')
    if(state.index===0){
      if(!log)return fail('The trail has no fallen log.')
      if(t>.8&&walk(log,1.42,dt)){
        if(order(guard,'gather','fibre'))advance()
      }
    }else if(state.index===1){
      if(!G.world.take[log.id]){
        walk(log,1.15,dt)
        if(!player.work&&!player.falling&&G.survival.look()?.label==='Split the log')I.pressed.add('use')
        I.held.add('use')
      }else if(!player.work&&walk(porch,.48,dt)&&guard.done>0){
        order(guard,'idle')
        if(order(builder,'build','cottage',home)){
          houseId=builder.order.id;advance()
        }
      }
    }else if(state.index===2){
      if(builder.job==='idle'&&builder.done>=11){
        if(order(farmer,'farm',null,{x:29,z:266.75}))advance()
      }
    }else if(state.index===3){
      planterId=farmer.order?.plot
      if(planterId&&G.world.plots[planterId]&&G.count('herb')>=3)advance()
    }else if(state.index===4){
      if(t>.73&&!crafted){
        crafted=G.craft(recipes.find(r=>r.id==='salve'))
        if(!crafted)return fail('Missing Bogmint or fibre for the salves.')
      }
      if(t>3.15&&order(guard,'guard')){
        foe=G.beastsys.spawn('ghoul',G.p.x-6.6,G.p.z+1.9,{lvl:1})
        G.combat.lock=foe;advance()
      }
    }else if(state.index===5){
      if(foe.dead){
        G.combat.lock=null
        if(!G.combat.action)advance()
      }else if(foe.body){
        G.combat.lock=foe
        if(walk(foe.pos,1.52,dt)&&state.elapsed-lastStrike>.49){
          I.pressed.add('light');lastStrike=state.elapsed
        }
      }
    }else{
      if(walk(porch,1.45,dt)&&t>3.3){
        state.complete=true;I.clear();draw()
      }
    }
    if(state.elapsed-last>.16){last=state.elapsed;draw()}
  }
  function view(dt){
    const i=state.index,p=G.p
    at.set(p.x,p.y+1.14,p.z)
    want.set(p.x+2.9,p.y+3.15,p.z+5.2)
    if(i===2||i===6){
      const swing=state.stageTime*.087
      at.set(25.5,height(25.5,264)+.64,265.3)
      want.copy(at).add(new T.Vector3(5.5*cos(swing),3.15,8.75+.8*sin(swing)))
    }else if(i===3||i===4){
      at.set(28.6,height(29,266.75)+.54,267.15);want.copy(at).add(new T.Vector3(3.1,2.1,5.6))
    }else if(i===5&&foe){
      at.lerp(foe.pos,.4);at.y+=.3;want.copy(at).add(new T.Vector3(1.1,2.97,6.33))
    }
    const k=1-Math.exp(-dt*3.4)
    camera.lerp(want,k);focus.lerp(at,k)
    camera.y=max(camera.y,height(camera.x,camera.z)+1.3)
    G.camera.position.copy(camera);G.camera.lookAt(focus);G.camera.updateMatrixWorld()
  }
  return Object.assign(state,{tick,view,live,toggle,takeover})
}
