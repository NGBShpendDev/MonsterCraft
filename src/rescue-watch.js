import * as T from 'three'
import {nearestFallen,helping,freshPeer,beside} from './rescue.js'
const {sin,cos,atan2,round,ceil,min,max,PI}=Math
const put=(e,s)=>{if(e.textContent!==s)e.textContent=s}
const plus='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1 31 16 16 31 1 16Z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M14 9h4v5h5v4h-5v5h-4v-5H9v-4h5z" fill="currentColor"/></svg>'

// One reusable world-space marker for the most urgent rescue. No depth
// override, no markers on indoor players and no tracking PvP opponents.
function beacon(scene){
  const root=new T.Group(),badge=new T.Group()
  const mat=new T.MeshBasicMaterial({color:0xffd38a,depthWrite:false,transparent:true})
  const circle=new T.RingGeometry(.9,1,40)
  const rim=new T.Mesh(circle,mat);badge.add(rim)
  const bar=new T.BoxGeometry(1.22,.31,.09)
  for(const a of [0,PI/2]){const b=new T.Mesh(bar,mat);b.rotation.z=a;badge.add(b)}
  const ring=new T.Mesh(circle,mat.clone())
  ring.rotation.x=-PI/2;root.add(badge,ring)
  root.name='Rescue beacon';scene.add(root)
  return (G,q,progress,call)=>{
    root.visible=!!q&&G.p.distanceToSquared(q.pos)<75*75
    if(!root.visible)return
    const calm=G.save.settings.calm
    const u=calm?.4:G.t*(call?1.35:.8)%1
    root.position.copy(q.pos)
    mat.color.setHex(progress>0?0x7cffcf:call?0xffad70:0xffda87)
    ring.material.color.copy(mat.color);ring.position.y=.09
    ring.scale.setScalar(.72+u*.82);ring.material.opacity=.76*(1-u)
    badge.scale.setScalar(min(.58,.235+G.p.distanceTo(q.pos)*.012))
    badge.position.y=2.18+(calm?0:.09*sin(G.t*4))
    badge.quaternion.copy(G.camera.quaternion)
  }
}
export function rescueWatch(G,hud){
  const arrow=document.createElement('div')
  arrow.id='rescue-bearing';arrow.hidden=true
  arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 22 22 12 17 2 22Z" fill="currentColor"/></svg><div><b></b><span></span><i></i></div>'
  hud.append(arrow)
  let mark,again=0
  const modal=()=>'<section class="aid-card">'+plus+'<div><b>Waiting for allies</b><span>Stay here for a free revive</span><i></i></div><button data-call-help>Call allies</button></section>'
  function call(){
    if(!G.net.online||!G.player.dead||G.world.pvp||G.t<again||!G.net.peers.size)return
    G.net.send('flare');again=G.t+8
  }
  function bedside(){
    const card=document.querySelector('#dead .aid-card')
    if(!card)return
    const team=[...G.net.peers.values()].filter(q=>!q.dead&&freshPeer(G,q))
    const aide=helping(G,G.net.pid,G.p)
    const near=!G.world.pvp&&team.sort((a,b)=>a.pos.distanceToSquared(G.p)-b.pos.distanceToSquared(G.p))[0]
    const label=aide?aide.q.name+' is helping':near?near.name+' · '+round(near.pos.distanceTo(G.p))+' m':'Waiting for allies'
    put(card.querySelector('b'),label)
    put(card.querySelector('span'),aide?'Reviving · '+round(100*aide.amount)+'%':'Stay here for a free revive')
    const b=card.lastElementChild
    b.hidden=G.world.pvp||!G.net.peers.size
    b.disabled=G.t<again||!!aide
    put(b,aide?'Hold on':b.disabled?'Sent · '+ceil(again-G.t)+'s':'Call allies')
    card.style.setProperty('--aid',aide?.amount||0)
  }
  function tick(){
    if(G.player.dead)bedside()
    const q=!G.world.pvp&&nearestFallen(G,true)
    const call=q?.callUntil>G.t
    const aid=q&&(G.player.work?.rescue===q.id?min(1,G.player.work.phase*2):helping(G,q.id,q.pos)?.amount||0)
    if(q&&!mark)mark=beacon(G.overlay)
    mark?.(G,q,aid,call)
    arrow.hidden=!q||G.ui.modal||G.build.active||G.field?.shot
    if(arrow.hidden)return
    const close=beside(G.p,q.pos)
    const a=atan2(q.pos.x-G.p.x,G.p.z-q.pos.z)-G.player.yaw
    arrow.firstChild.style.transform='rotate('+a+'rad)'
    arrow.classList.toggle('calling',call)
    arrow.classList.toggle('assisting',!!aid)
    put(arrow.querySelector('b'),q.name+' · '+round(G.p.distanceTo(q.pos))+' m')
    const prompt=G.player.mount?'Dismount to help':close?'Hold '+(G.input.touch?'Use':G.input.pad?'Interact':'E')+' to revive':call?'Calling for help':'Ally down'
    put(arrow.querySelector('span'),aid?'Reviving · '+round(aid*100)+'%':prompt)
    arrow.style.setProperty('--aid',aid)
  }
  return {modal,tick,call}
}
