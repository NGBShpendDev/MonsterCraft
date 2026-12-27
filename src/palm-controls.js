import {framing,glideAngle,runReady,canCruise,cruiseProgress,aimScore} from './palm-rules.js'
const put=(node,s)=>{if(node.textContent!==s)node.textContent=s}
const clamp=v=>Math.max(0,Math.min(1,v))
export function palmControls(G,I,layer,stick,buttons,press,lift){
  const pad=stick.querySelector('span')
  const arrow=document.createElement('button')
  arrow.type='button';arrow.className='pm-bearing';arrow.hidden=true
  arrow.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 26 27 16 22 6 27Z" fill="currentColor"/><path d="M16 3V22L6 27Z" fill="#327e71"/></svg><b></b><span></span>'
  layer.append(arrow)
  const spark=document.createElement('i')
  spark.className='pm-spark';spark.hidden=true;layer.append(spark)
  const tip=document.createElement('output')
  tip.className='pm-action';tip.hidden=true;layer.append(tip)
  const cfg=G.save.settings
  let cruise,armed=false,route=null,steer=false,routeTime=0
  let preparing=0,zoom=0,linger=0,sparkTime=0,actionText='',toolWait=0
  const view={side:1,wide:0}
  const feet=()=>!G.player.mount&&!G.skiff?.active&&!G.build.active&&!G.rooms?.active&&!G.assault?.active
  function find(id){
    route=id==='off'?null:id==='pin'?{pin:G.marker}:{peer:G.net.peers.get(+id)}
    steer=false;routeTime=0;arrow.hidden=true
  }
  const destination=()=>{
    if(!route)return
    if(route.pin&&route.pin===G.marker)return route.pin
    const q=route.peer
    if(q&&G.net.peers.get(q.id)===q&&q.d&&!q.inside)return q.pos
  }
  arrow.addEventListener('click',()=>{if(destination())steer=true})
  function course(dt){
    const pos=destination()
    if(!pos){find('off');return}
    if(!feet()||G.combat.locked||G.tame?.m||G.player.work||G.danger){
      steer=false;arrow.hidden=true;return
    }
    const dx=pos.x-G.p.x,dz=pos.z-G.p.z,d=Math.hypot(dx,dz)
    if(d<3){
      stopRun()
      G.hud.toast(route.peer?.dead?'Beside your teammate · Hold Use to revive':'Destination reached')
      find('off');return
    }
    const a=Math.atan2(dx,-dz)-G.player.yaw
    if(steer){
      if(Math.abs(I.dx)>0||G.combat.drawing||!canCruise(G))steer=false
      else{
        G.player.yaw+=glideAngle(a,dt)
        if(Math.cos(a)>.999)steer=false
      }
    }
    if((routeTime-=dt)>0)return
    routeTime=.06;arrow.hidden=false
    arrow.firstChild.style.transform='rotate('+a+'rad)'
    put(arrow.children[1],route.peer?.name||pos.name||'Pin')
    put(arrow.lastChild,Math.ceil(d)+' m')
  }
  function stopRun(){
    cruise=null;armed=false
    stick.classList.remove('pm-ready','pm-going')
    put(pad,'Move')
  }
  function prepare(x,y,r){
    const next=cfg.touchCruise!==false&&runReady(x,y,r)&&canCruise(G)
    if(armed!==next){
      armed=next;stick.classList.toggle('pm-ready',armed)
      put(pad,armed?'Release':I.down('sprint')?'Sprint':'Move')
    }
  }
  function releaseRun(up){
    if(up&&armed&&canCruise(G)){
      cruise={x:G.p.x,z:G.p.z,t:0}
      armed=false;stick.classList.remove('pm-ready');stick.classList.add('pm-going')
      put(pad,'Stop')
    }else stopRun()
  }
  function trigger(name,el){
    if(name&&name!=='ping')stopRun()
    if(name==='vine'&&cfg.touchLeap!==false&&feet()&&!G.player.falling&&!G.player.climb&&!G.player.swing&&
       !G.player.swim.active&&!G.player.busy()&&!G.combat.action&&G.stats.stamina>8){
      preparing=.36
      // One jump edge. The normal traversal solver decides if takeoff is legal.
      I.pressed.add('jump')
      return true
    }
    if(el.closest('.tc-bar')){
      linger=.95;actionText=el.getAttribute('aria-label')
      put(tip,actionText);tip.hidden=false
    }
    return false
  }
  function end(name){
    if(name==='vine'&&preparing){preparing=0;return true}
    return false
  }
  function tap(x,y){
    if(cfg.touchTarget===false||(!feet()&&!G.player.mount)||G.player.work||G.player.dead||G.tame?.m||G.combat.drawing)return
    const camera=G.camera,w=innerWidth,h=innerHeight
    let target=null,best=Infinity
    for(const e of G.combat.touchCandidates()){
      if(G.player.mount&&!G.pets.rideTarget(e))continue
      const point=e.pos.clone()
      point.y+=(e.h||1.7)*.55
      const depth=camera.position.distanceTo(point)
      point.project(camera)
      if(Math.abs(point.z)>1||Math.abs(point.y)>1||Math.abs(point.x)>1)continue
      const r=h*Math.max(e.r||.5,(e.h||1.7)*.4)/Math.max(.1,2*depth*Math.tan(camera.fov*Math.PI/360))
      const score=aimScore(w*(point.x+1)*.5-x,h*(1-point.y)*.5-y,r,depth)
      if(score<best){best=score;target=e}
    }
    if(!target)return
    stopRun()
    G.combat.lock=G.combat.locked===target?null:target
    spark.style.left=x+'px';spark.style.top=y+'px';spark.hidden=false;sparkTime=.32
    if(!cfg.calm&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
      spark.animate([{transform:'translate(-50%,-50%) scale(1.7)',opacity:0},{opacity:1,offset:.35},{opacity:0,transform:'translate(-50%,-50%) scale(.65)'}],{duration:310})
  }
  function ring(b,fraction){
    const stop=fraction==null?'':Math.round(clamp(fraction)*100)+'%'
    if(b.dataset.sweep===stop)return
    b.dataset.sweep=stop
    b.classList.toggle('pm-progress',!!stop)
    if(stop)b.style.setProperty('--sweep',stop)
  }
  function pulse(dt){
    const battle=G.combat,work=G.player.work,prompt=G.survival?.prompt
    const use=work&&!work.tame&&prompt?.hold?Math.min(1,work.phase*2):null
    ring(buttons.use,use)
    ring(buttons.light,battle.drawing?battle.draw:null)
    if((toolWait-=dt)>0)return
    toolWait=.085
    const kit=G.save.school,ride=G.player.mount,deck=ride&&G.pets.rideMoves(ride)
    for(let i=1;i<=5;i++){
      const b=buttons[i===5?'ult':'m'+i]
      if(!b||b.hidden||G.build.active||G.assault?.tool){if(b)ring(b,null);continue}
      const until=ride?ride.cds[deck[i]?.id]:battle.ready[kit]?.[i]
      const wait=(until||0)-G.t
      if(wait>0){
        if(b._until!==until){b._until=until;b._wait=wait}
        ring(b,1-wait/b._wait)
      }else{
        ring(b,i===5?(ride?ride.saddle?.charge||0:battle.charge[kit])/100:null)
        if(b._until){
          b._until=0
          if(!cfg.calm&&!matchMedia('(prefers-reduced-motion:reduce)').matches)b.animate([{borderColor:'#9effd5',transform:'scale(1.09)'},{transform:'scale(1)'}],{duration:270})
        }
      }
    }
  }
  function pinch(delta){
    if(G.build.active||G.assault?.tool){
      zoom+=delta
      if(Math.abs(zoom)>36){I.wheel+=Math.sign(zoom);zoom=0}
    }else zoom=Math.max(-6,Math.min(6,zoom+delta/21))
  }
  function tick(dt){
    const p=G.player
    if(preparing){
      preparing=Math.max(0,preparing-dt)
      if(!feet()||p.swim.active||p.climb||p.swing||p.dead)preparing=0
      else if(p.falling&&p.dy>0&&preparing<.24){preparing=0;press('vine')}
    }
    if(cruise){
      if(!canCruise(G)||!(cruise=cruiseProgress(cruise,G.p.x,G.p.z,dt)))stopRun()
    }
    if(route)course(dt)
    if(cruise){I.x=0;I.z=1}
    if(zoom&&!G.build.active&&!G.assault?.tool){
      const step=cfg.calm||Math.abs(zoom)<.015?zoom:zoom*(1-Math.exp(-dt*32))
      I.wheel+=step;zoom-=step
    }
    const next=framing(innerWidth/innerHeight,cfg.touchLeft,cfg.touchCentre)
    const blend=cfg.calm||!I.phoneView?1:1-Math.exp(-dt*8)
    for(const k of ['wide','side'])view[k]+=(next[k]-view[k])*blend
    I.phoneView=view
    if(!tip.hidden&&(linger-=dt)<=0)tip.hidden=true
    if(!spark.hidden&&(sparkTime-=dt)<=0)spark.hidden=true
    pulse(dt)
  }
  function reset(){
    stopRun();steer=false;preparing=zoom=0
    I.phoneView=null;tip.hidden=spark.hidden=arrow.hidden=true;routeTime=0
  }
  return {stopRun,prepare,releaseRun,trigger,end,find,tap,pinch,tick,reset,
    endPinch(){if(G.build.active||G.assault?.tool)zoom=0}}
}
