// 3Deez original fa9110aaa42e8bc7. Other field animals use their own rigs.
import {createFauna} from './fauna.js'
import * as T from 'three'
import {fetchModel} from '../ape/scene.js'
import {height,maskAt,nearby,normalAt} from './world.js'
import {hash,random,clamp,smooth,mix} from './noise.js'
import {noiseGLSL} from './gfx.js'
import {passes} from './frontier.js'
import {half,settlementAt} from './layout.js'
const {sin,cos,atan2,abs,min,max,hypot,PI,floor}=Math
const tau=2*PI
const damp=T.MathUtils.damp
const up=new T.Vector3(0,1,0),normal=new T.Vector3(),tilt=new T.Quaternion()
const angle=(to,from)=>atan2(sin(to-from),cos(to-from))
const solids=[]
function open(x,z){
  if(max(abs(x),abs(z))>half-14||height(x,z)<.16||normalAt(x,z,normal).y<.952)return false
  for(const s of nearby(x,z,1,solids)){
    if(s.tree&&s.tree.gone)continue
    const dx=x-s.x,dz=z-s.z
    if(s.w?abs(dx)<s.w+.45&&abs(dz)<s.d+.45:dx*dx+dz*dz<((s.r||.6)+.37)**2)return false
  }
  return true
}
// A grain fixed to rest coordinates follows the geometry through Fold.
function plumage(source,bird){
  const material=source.clone()
  material.roughness=bird?.76:.89
  material.customProgramCacheKey=()=>bird?'dove-plumes':'hare-coat'
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 coat;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncoat=position;')
    s.fragmentShader='varying vec3 coat;\n'+noiseGLSL+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float closeCoat=1.-smoothstep(1.6,5.5,length(vViewPosition));
      vec2 layer=vec2(coat.x+coat.y*.75,coat.z-.6*coat.y)*vec2(114.,38.);
      float tufts=vnoise(layer+vnoise(layer*.45)*2.)-.5;
      float hairs=vnoise(layer*vec2(4.3,1.7)+tufts*1.4)-.5;
      float relief=closeCoat*(tufts*.31+hairs*.42);
      diffuseColor.rgb*=1.+relief;
      roughnessFactor=clamp(roughnessFactor-.19*relief,.35,1.);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal-.68*(normalize(dFdx(vViewPosition))*dFdx(relief)+normalize(dFdy(vViewPosition))*dFdy(relief)));
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.rgb+=vec3(.084,.071,.047)*rim*rim*closeCoat;
    `)
  }
  return material
}
function animal(scene,bird,material){
  const root=new T.Group(),body=new T.Group(),parts={}
  root.name=bird?'Collared dove':'Brown hare'
  body.rotation.order='YXZ'
  root.add(body)
  const name=bird?'Dove':'Hare'
  for(const node of scene.children){
    if(!node.name.startsWith(name))continue
    const obj=node.clone()
    obj.material=material
    obj.castShadow=obj.receiveShadow=true
    parts[node.name.slice(name.length)||'torso']=obj
    body.add(obj)
  }
  if(!bird)for(const ear of [parts.EarL,parts.EarR])parts.Head.attach(ear)
  return {root,body,bird,parts,move:null,phase:0}
}
function forage(a,dt,alert){
  const {parts:b,bird}=a
  const p=a.phase,peck=max(0,sin(p*1.8))**4
  const glance=sin(p*.79)+sin(p*1.39)*.4
  const target=alert?clamp(angle(a.flee+PI,a.yaw),-1,1):glance*.52
  b.Head.rotation.y=damp(b.Head.rotation.y,target,8,dt)
  b.Head.rotation.x=damp(b.Head.rotation.x,alert?.22:-(bird?.85:.55)*peck+.08*sin(p*3),11,dt)
  b.Head.rotation.z=.053*sin(p*1.76)
  b.torso.scale.y=1+.019*sin(p*4)
  if(!bird){
    b.EarL.rotation.x=.14+.19*sin(p*.94)+max(0,sin(3.4*p))**14*.38
    b.EarR.rotation.x=.23+.13*cos(p*1.4)+max(0,cos(2.7*p))**15*.5
    b.EarL.rotation.z=.09*sin(p*2.2)
    b.EarR.rotation.z=-.11*cos(p*1.7)
  }
}
function bound(a,t){
  const b=a.parts,load=sin(PI*clamp(t/.18)),u=clamp((t-.18)/.67),arc=4*u*(1-u)
  const catch_=sin(PI*clamp((t-.85)/.15))
  a.body.scale.y=1-.22*load-.15*catch_
  a.body.rotation.x=.28*sin(tau*u)-.096*load
  b.Head.rotation.x=.15*arc-.15*load
  for(const side of ['L','R']){
    const lead=side==='L'?.12:-.12
    b['Fore'+side].rotation.x=arc*(.79-1.7*u+lead)+load*.16
    b['Hind'+side].rotation.x=arc*(-1.4+2.38*u-lead)-load*.24
    b['Ear'+side].rotation.x+=.71*arc
  }
  return [u,arc*a.move.lift]
}
function flight(a,t){
  const b=a.parts,m=a.move,u=smooth(t,0,1)
  const air=smooth(t,0,.09)*(1-smooth(t,.92,1))
  const beat=a.phase*28.2,glide=smooth(t,.22,.44)*(1-smooth(t,.62,.79))
  const wing=(sin(beat)+.16*sin(2*beat-.5))*(1-.88*glide)
  for(const s of [-1,1]){
    const side=s<0?'L':'R',w=b['Wing'+side]
    w.morphTargetInfluences[0]=1-air*(1-.16*max(0,-cos(beat))*(1-glide))
    w.rotation.z=s*air*(.16+wing*1.08+.18*m.bank*s)
    w.rotation.x=air*(.1+.23*cos(beat))
    b['Foot'+side].rotation.x=-air*(1.32-1.45*smooth(t,.72,.94))
  }
  a.body.rotation.z=m.bank*air*cos(PI*t)
  a.body.rotation.x=air*(.18*cos(t*PI)+.38*smooth(t,.8,1)+.058*wing)
  b.Head.rotation.x*=1-air
  return [u,m.lift*4*t*(1-t)+.036*air*wing]
}
function travel(a,alarmed){
  const {x,z,bird,rnd}=a
  const returning=hypot(x-a.homeX,z-a.homeZ)>10
  const heading=alarmed?a.flee:returning?atan2(a.homeX-x,a.homeZ-z):a.yaw
  for(let n=0;n<9;n++){
    const yaw=heading+(rnd()-.5)*(n<4?1.45:5.3)
    const r=bird?10+9*rnd():alarmed?1.45+.75*rnd():.59+.53*rnd()
    const dx=r*sin(yaw),dz=r*cos(yaw)
    if(!open(x+dx,z+dz))continue
    let lift=bird?2.5+1.9*rnd():.13+.125*r
    const y=height(x,z),end=height(x+dx,z+dz)
    if(abs(end-y)>r*.27)continue
    let clear=true
    for(let i=1;i<9;i++){
      const u=i/9,xx=x+u*dx,zz=z+u*dz
      if(!bird&&!open(xx,zz)){clear=false;break}
      if(bird){
        const high=height(xx,zz)
        lift=max(lift,(high+.22-mix(y,end,u))/(4*u*(1-u)))
        if(lift>6||nearby(xx,zz,1,solids).some(s=>!s.plant&&hypot(xx-s.x,zz-s.z)<(s.r||s.w||.6)+.35)){clear=false;break}
      }
    }
    if(!clear)continue
    a.move={x,z,dx,dz,y,end,yaw,lift,t:0,bank:clamp(angle(yaw,a.yaw),-.41,.41),duration:bird?1.3+r*.089:.36+r*.105}
    return
  }
}
function animate(a,dt,G){
  const {root,bird,rnd}=a
  const dx=a.x-G.p.x,dz=a.z-G.p.z,dist=hypot(dx,dz)
  a.phase+=dt*a.tempo
  a.wait-=dt
  const alarm=dist<(G.player.mount?6:bird?3.9:3.1)&&abs(G.p.y-root.position.y)<3
  if(alarm&&!a.move){
    a.flee=atan2(dx,dz)
    if(a.panic<=0)a.wait=0
    a.panic=bird?1:1.45
  }
  a.panic=max(0,a.panic-dt)
  if(!a.move&&(a.wait<0||a.panic>0&&a.wait<.1)){
    travel(a,a.panic>0)
    a.wait=.34+rnd()
    if(bird&&a.move)a.panic=0
  }
  const m=a.move
  forage(a,dt,!m&&dist<6)
  let y=height(a.x,a.z)
  if(m){
    m.t=min(1,m.t+dt/m.duration)
    const [u,lift]=bird?flight(a,m.t):bound(a,m.t)
    a.yaw+=angle(m.yaw,a.yaw)*(1-Math.exp(-dt*(bird?11:24)))
    a.x=m.x+m.dx*u;a.z=m.z+m.dz*u
    y=mix(m.y,m.end,u)+lift
    if(m.t>=1){a.move=null;a.wait=bird?8+rnd()*17:a.panic>0?0:.9+3*rnd()}
  }
  normalAt(a.x,a.z,normal)
  tilt.setFromUnitVectors(up,normal)
  if(m&&bird)tilt.slerp(identity,clamp(8*min(m.t,1-m.t)))
  root.quaternion.slerp(tilt,min(1,14*dt))
  a.body.rotation.y=PI+a.yaw
  root.position.set(a.x,y+.006,a.z)
  root.visible=dist<39&&abs(G.p.y-y)<42
}
const identity=new T.Quaternion()
export async function createWildlife(G){
  const [{scene},fauna]=await Promise.all([fetchModel('./models/wildlife.glb'),createFauna(G,open)])
  const coats=['Hare','Dove'].map((name,i)=>plumage(scene.getObjectByName(name).material,!!i))
  const active=new Map(),pool=[[],[]]
  let lastX=Infinity,lastZ=Infinity,lastBudget=0
  function scatter(budget){
    lastBudget=budget
    const p=G.p,spots=[],first=hypot(lastX-p.x,lastZ-p.z)>42
    lastX=p.x;lastZ=p.z
    function place(id,x,z,bird,rnd){
      const d=hypot(x-p.x,z-p.z)
      if(d>38||settlementAt(x,z,2)||!open(x,z))return
      spots.push({id,x,z,d,bird,rnd})
    }
    // Open verges at a waypost attract a pair of feeding birds and a hare.
    for(const post of passes){
      if(hypot(post.x-p.x,post.z-p.z)>53)continue
      for(const [i,x,z] of [[0,1.8,5.5],[1,-1.4,3.8],[2,-2.3,3.3]]){
        place(post.id+i,post.x+x,post.z+z,i>0,random(520*post.i+i))
      }
    }
    const I=floor(p.x/17),J=floor(p.z/17)
    for(let i=I-2;i<=I+2;i++)for(let j=J-2;j<=J+2;j++){
      const id=i*512+j,seed=hash(i,j,137)
      if(seed<.43)continue
      const rnd=random(seed*2147483647),x=(i+.16+rnd()*.68)*17,z=(j+.16+rnd()*.68)*17
      if(passes.some(w=>hypot(w.x-x,w.z-z)<14))continue
      place(id,x,z,maskAt(x,z,1)>.35||rnd()<.48,rnd)
    }
    for(const [id,a] of active){
      if(hypot(a.homeX-p.x,a.homeZ-p.z)<45&&hypot(a.x-p.x,a.z-p.z)<50)continue
      G.scene.remove(a.root);active.delete(id);pool[+a.bird].push(a)
    }
    if(active.size>budget){
      const order=[...active.values()].sort((a,b)=>b.distance-a.distance)
      for(const a of order.slice(0,active.size-budget)){
        G.scene.remove(a.root);active.delete(a.id);pool[+a.bird].push(a)
      }
    }
    for(const {id,x,z,d,bird,rnd} of spots.sort((a,b)=>a.d-b.d)){
      if(active.has(id)||(!first&&d<15))continue
      if(active.size>=budget){
        let far
        for(const a of active.values())if(!far||a.distance>far.distance)far=a
        if(!far||far.distance<max(29,d+6))continue
        G.scene.remove(far.root);active.delete(far.id);pool[+far.bird].push(far)
      }
      const a=pool[+bird].pop()||animal(scene,bird,coats[+bird])
      Object.assign(a,{id,rnd,x,z,homeX:x,homeZ:z,distance:d,move:null,wait:bird?5+rnd()*8:3+rnd()*3,
        panic:0,flee:0,tempo:.85+.25*rnd(),phase:rnd()*tau,yaw:rnd()*tau})
      a.root.scale.setScalar(.92+.21*rnd())
      a.root.position.set(x,height(x,z),z)
      a.root.quaternion.setFromUnitVectors(up,normalAt(x,z,normal))
      a.body.rotation.set(0,PI+a.yaw,0);a.body.scale.setScalar(1)
      for(const part of Object.values(a.parts)){
        part.rotation.set(0,0,0)
        if(part.morphTargetInfluences)part.morphTargetInfluences[0]=1
      }
      active.set(id,a);G.scene.add(a.root)
    }
  }
  return {active,fauna,stats(){
    const list=[...active.values()]
    return {field:[...fauna.active.values()].map(a=>a.kind),hares:list.filter(a=>!a.bird).length,doves:list.filter(a=>a.bird).length,moving:list.filter(a=>a.move).length}
  },update(dt){
    if(!G.playing||G.rooms?.active)return
    fauna.update(dt)
    const budget=[5,7,9,12][G.save.settings.quality??2]
    if(budget!==lastBudget||hypot(lastX-G.p.x,lastZ-G.p.z)>5)scatter(budget)
    for(const a of active.values()){
      a.distance=hypot(a.x-G.p.x,a.z-G.p.z)
      animate(a,dt,G)
    }
  }}
}
