// Beast and townsfolk portraits for the menus: a small second renderer that draws the real
// models, once for a card or every frame for the beast on show.
import * as T from 'three'
import {bindBeast,animateBeast} from './beast-motion.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {load} from '../ape/scene.js'
import {createHero} from '../ape/hero.js'
import {species,beastBody} from './beasts.js'
const {sin,cos,max,PI}=Math
export function createPortraits(G){
  let R=null,scene,cam,key;const bodies=new Map(),shots=new Map(),queue=[];let busy=false
  function setup(){
    R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.12;R.shadowMap.enabled=true
    scene=new T.Scene();const pm=new T.PMREMGenerator(R);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.55
    key=new T.DirectionalLight(0xffe2b8,3.4);key.position.set(-3,5,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:1.4,bottom:-1.4,near:.1,far:16});key.shadow.normalBias=.03
    const rim=new T.DirectionalLight(0x7fd8c8,3.2);rim.position.set(3,2.4,-4);const floor=new T.Mesh(new T.CircleGeometry(3,48),new T.ShadowMaterial({opacity:.45}));floor.rotation.x=-PI/2;floor.receiveShadow=true;floor.name='floor';scene.add(key,rim,floor);cam=new T.PerspectiveCamera(26,1,.1,60)}
  // A resident is rendered on demand, then released.
  async function resident(n){const f=await G.folk?.crowd.figure(n);if(!f)return null;const g=new T.Group(),k=1.62/f.h;g.add(f.mesh);g.scale.setScalar(k);g.userData={h:1.62,b:f,off:f.off};return g}
  function body(kind,tint=0){if(kind.startsWith('mb-'))return resident(+kind.slice(3));const id=kind+':'+tint;if(!bodies.has(id))bodies.set(id,(async()=>{
    const s=species[kind],b=await beastBody(kind,1,tint)
    const actor={id:1,kind,s,h:1,body:b,pos:new T.Vector3(),yaw:0,speed:0,previewRig:true}
    bindBeast(actor)
    b.animate?.('idle',.6)
    b.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(b,true),size=box.getSize(new T.Vector3()),mid=box.getCenter(new T.Vector3())
    const g=new T.Group(),k=s.sky?2.56/max(size.x,size.z):1.7/max(size.y*1.05,Math.hypot(size.x,size.z)*.86)
    g.add(b)
    b.position.set(-mid.x,-box.min.y,-mid.z)
    g.scale.setScalar(k)
    g.userData={h:size.y*k,b,actor,origin:b.position.clone()}
    return g})());return bodies.get(id)}
  // Large beasts have a low camera; it is what makes them look large.
  function render(g,w,h,yaw,zoom=1,low=0,face=false){
    if(R.domElement.width!==w||R.domElement.height!==h)R.setSize(w,h,false)
    cam.aspect=w/h;cam.updateProjectionMatrix();const d=4.6/zoom*max(1,1.05/cam.aspect),H=g.userData.h;cam.position.set(0,H*.62+.35+low,d);cam.lookAt(0,H*.47+low,0);if(face){cam.position.set(0,H*.9,2.35);cam.lookAt(0,H*.8,0)}g.rotation.y=yaw;scene.add(g);R.render(scene,cam);scene.remove(g)}
  async function pump(){if(busy)return;busy=true;while(queue.length){const id=queue.shift(),[kind,t]=id.split(':');try{if(!R)setup();const g=await body(kind,+t);if(!g)continue;const off=g.userData.off;render(g,220,220,off?.4:.62,1.12,0,!!off);off?.();const url=R.domElement.toDataURL('image/webp',.9);shots.set(id,url);document.querySelectorAll(`[data-mug="${id}"]`).forEach(e=>{e.style.backgroundImage=`url(${url})`;e.classList.add('ready')})}catch(e){console.error('portrait',id,e)}await new Promise(r=>setTimeout(r))}busy=false}
  // Use the world rig here too, including the clipless stag, crab and Sovereign.
  const level=()=>0
  function posePreview(g,mode,dt){
    const {actor:m,b,origin}=g.userData
    if(!m){b.animate?.(live.act>0?'attack':'idle',dt);return}
    const attack=m.s.moves[live.move]||m.s.moves[0]
    if(mode!==m.preview||m.sample!==attack){m.preview=mode;m.sample=attack;m.cycle=0}
    m.cycle=(m.cycle+dt)%(attack.end+.62)
    const strike=mode==='attack'&&m.cycle<attack.end
    m.act=strike||live.act>0?{a:attack,t:strike?m.cycle:1.5-live.act}:null
    m.speed=mode==='walk'?m.s.walk:mode==='move'?m.s.speed:mode==='fly'?9:0
    m.airborne=m.mounted=mode==='fly'
    m.vertical=m.airborne?4.8:0
    m.clearance=m.airborne?12:0
    // Simulate on a level track before applying the display rotation
    // and zoom. Model units here equal one standing height.
    g.remove(b)
    m.pos.z+=dt*m.speed/m.s.h
    b.position.copy(m.pos)
    animateBeast(m,dt,{x:0,y:1,z:0},null,-1,level)
    b.position.sub(m.pos).add(origin)
    g.add(b)
  }
  const live={id:'',g:null,yaw:.6,spin:0,act:0}
  // The Pack shares this renderer but has its own rig. Keep equipment and
  // pose changes local to the preview, even when the world is live.
  let hunter,loading,failedCanvas,rot=-.45,age=0,elapsed=0,lastCanvas
  function outfit(dt,canvas,look,calm){
    if(failedCanvas===canvas)return
    if(!hunter){
      loading??=createHero(load,look).then(h=>{hunter=h},e=>{
        console.warn('Hunter preview unavailable',e)
        failedCanvas=canvas
        if(canvas.isConnected){
          canvas.hidden=true
          canvas.parentNode.querySelector('.turn-label,.origin-caption').textContent='Preview unavailable'
        }
        loading=null
      })
      return
    }
    elapsed+=dt
    const intro=!!canvas.closest(".origin-stage")
    if(canvas===lastCanvas&&elapsed<(intro?1/18:1/24))return
    const q=Math.min(2,Math.max(intro?1.25:1,window.devicePixelRatio||1))
    const w=Math.round(canvas.clientWidth*q),h=Math.round(canvas.clientHeight*q)
    if(w<8||h<8)return
    if(!R)setup()
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    if(canvas!==lastCanvas||hunter.chosen!==(look.meebit||0)){
      hunter.equip(look)
      if(!lastCanvas)hunter.update(.6,age,{})
      lastCanvas=canvas
    }
    age+=calm?0:elapsed
    hunter.update(calm?0:elapsed,age,{})
    elapsed=0
    hunter.root.rotation.y=rot
    if(R.domElement.width!==w||R.domElement.height!==h)R.setSize(w,h,false)
    cam.aspect=w/h;cam.updateProjectionMatrix()
    const close=canvas.dataset.zoom==='true',y=close?(canvas.dataset.low==='true'?.5:1.45):look.companion?1.18:1.03
    cam.position.set(0,y+.23,(close?3.1:look.companion?5.75:5.05)*max(1,.64/cam.aspect));cam.lookAt(0,y,0)
    const shadow=scene.getObjectByName('floor').material
    const opacity=shadow.opacity
    shadow.opacity=.16
    scene.add(hunter.root)
    try{R.render(scene,cam)}finally{scene.remove(hunter.root);shadow.opacity=opacity}
    const c=canvas.getContext('2d')
    c.clearRect(0,0,w,h);c.drawImage(R.domElement,0,0)
  }
  return {
    outfit,rotateHunter(d){rot+=d;elapsed=1/24},
    mug(kind,tint=0,cls=''){const id=kind+':'+(tint||0),u=shots.get(id);if(!u&&!queue.includes(id)){queue.push(id);setTimeout(pump)}return `<i class="mug ${u?'ready ':''}${cls}" data-mug="${id}"${u?` style="background-image:url(${u})"`:''}></i>`},
    turn(d){live.yaw+=d;live.spin=0;live.held=2.5},cheer(){live.act=1.5},
    tick(dt,canvas){const id=canvas.dataset.live;if(live.wait>G.t&&live.miss===id)return;live.miss=id;if(live.id!==id){live.g?.userData.off?.();live.id=id;live.g=null;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);live.yaw=.6;live.act=0;if(!R)setup();const [k,t]=id.split(':');body(k,+t).then(g=>{if(live.id===id&&g)live.g=g;else{g?.userData.off?.();if(live.id===id){live.id='';live.wait=G.t+4}}}).catch(e=>console.error('portrait',id,e))}
      const g=live.g
      if(!g)return
      const scale=canvas.parentNode.querySelector('.study-zoom input')?.valueAsNumber||1
      const still=canvas.dataset.still==='true',q=Math.min(2,devicePixelRatio||1)
      const w=Math.round(canvas.clientWidth*q),h=Math.round(canvas.clientHeight*q)
      if(w<8||h<8)return
      // A paused study needs a new frame only after a drag, zoom, resize or menu change.
      const same=live.last===canvas
      const move=Number(canvas.dataset.move)||0
      const changed=live.move!==move||live.mode!==canvas.dataset.motion
      live.move=move;live.mode=canvas.dataset.motion
      if(still&&same&&!changed&&canvas.width===w&&canvas.height===h&&live.yaw===live.angle&&live.scale===scale)return
      if(still)dt=0
      live.held=max(0,(live.held||0)-dt)
      if(!live.held){
        if(g.userData.off){
          live.sway=(live.sway||0)+dt
          live.yaw+=(.3+Math.sin(live.sway*.5)*.55-live.yaw)*Math.min(1,dt*2)
        }else live.yaw+=dt*.22
      }
      live.act=max(0,live.act-dt)
      if(!still||!same||changed)posePreview(g,canvas.dataset.motion,dt)
      live.last=canvas;live.angle=live.yaw;live.scale=scale
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const tall=h>q*300,actor=g.userData.actor,fly=actor?.motion?.air||0
      let zoom=actor?.s.sky?(tall?.84:.85):actor?(tall?.755:.82)*(1-.33*fly):(tall?.86:1)
      let low=actor?.s.sky?(tall?-.06:-.075)+fly*.045:actor?(tall?.08:-.13)+fly*.21:(tall?.2:0)
      if(actor&&canvas.dataset.still!=null){
        zoom*=scale
        if(G.practice==='bestiary')zoom*=actor.s.sky?1.06:Math.min(1.7,1.76/Math.max(1,g.userData.h))
        else if(!actor.s.sky){
          // Keep short, long-bodied beasts close to the ground line of the glade.
          const flat=Math.max(0,1-g.userData.h/1.4)
          zoom*=1+.36*flat
          low=.08+.32*flat+fly*.21
        }
      }
      render(g,w,h,live.yaw,zoom,low)
      const c=canvas.getContext('2d');c.clearRect(0,0,w,h);c.drawImage(R.domElement,0,0)}}
}
