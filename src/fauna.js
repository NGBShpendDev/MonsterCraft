// Small, ambient 3Deez animals. Never create a tameable actor or a network ID.
// Their originals and archive hashes are listed in tools/mirewild/README.md.
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {fetchModel} from '../ape/scene.js'
import {height,normalAt,nearby} from './world.js'
import {passes,region} from './frontier.js'
import {random,hash,clamp,smooth,mix} from './noise.js'
import {noiseGLSL} from './gfx.js'
const {sin,cos,atan2,hypot,abs,min,max,PI,floor}=Math,tau=PI*2
const {damp}=T.MathUtils
const up=new T.Vector3(0,1,0),normal=new T.Vector3(),lean=new T.Quaternion()
const wrap=a=>atan2(sin(a),cos(a))
const files={owl:'fauna/owl',cobra:'serpent',toad:'fauna/toad'}
const ranges=[
  ['owl'],['cobra','owl'],['toad','cobra'],['cobra','toad'],
  ['toad','owl'],['cobra','toad'],['toad','cobra','owl'],['owl','toad']
]
function hide(source,kind){
  const m=source.clone()
  m.metalness=0;m.metalnessMap=null
  m.roughness=kind==='toad'?.57:kind==='owl'?.87:.54
  m.emissiveIntensity=0
  if(m.map)m.map.anisotropy=4
  // Keep pigment attached to the rest pose. Dull the metal/gem paint on the
  // archive's fantasy variants and break it up with feather or skin detail.
  const pigment={
    owl:`
      float winter=smoothstep(.06,.24,abs(rest.x));
      float f=dot(c,vec3(.24,.66,.1));
      vec2 p=rest.xy*vec2(36.,25.)+rest.z*5.;
      float bar=sin((p.y-.41*cos(p.x*2.8))*5.)*.08;
      float dapple=vnoise(p*1.4)+.42*vnoise(p*4.);
      vec3 breast=vec3(.43,.32,.19)*(.49+dapple*.8+bar);
      vec3 cover=mix(vec3(.77,.53,.32),vec3(1.12,1.09,.98),smoothstep(.06,.32,f));
      float bib=(1.-winter)*(1.-smoothstep(.50,.62,rest.y))*smoothstep(-.06,.07,rest.z);
      c=mix(cover*f*1.42,breast,bib);
      c*=.84+.24*vnoise(vec2(rest.x*117.,rest.y*354.)+rest.z*93.);
    `,
    cobra:`
      float bronze=smoothstep(.015,.18,c.r-c.b)*smoothstep(.43,.62,rest.y);
      c=mix(c,vec3(.048,.057,.044)*(.78+vnoise(rest.xy*138.)),bronze);
      c*=vec3(.88,1.,.79);
    `,
    toad:`
      float throat=(1.-smoothstep(.22,.49,abs(rest.x)))*(1.-smoothstep(-.24,-.12,rest.y))*smoothstep(.3,.51,rest.z);
      float freckles=vnoise(rest.xy*49.+rest.z*19.);
      c=mix(c,vec3(.39,.31,.19)*(.67+.54*freckles),throat);
      c*=vec3(.82,.91,.76)*(.87+.21*freckles);
    `
  }
  m.customProgramCacheKey=()=>kind+'-field'
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;')
    s.fragmentShader='varying vec3 rest;\n'+noiseGLSL+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      {vec3 c=diffuseColor.rgb;${pigment[kind]}diffuseColor.rgb=c;}
    `)
  }
  return m
}
// Mesh_0 is a single scanned surface in quantized bind coordinates. Make
// independent shape keys once for gular pumping, launch, catch and blinking.
// The toe mask is exactly zero on the floor for all stationary poses.
function toadRig(mesh){
  const g=mesh.geometry.clone(),v=g.attributes.position
  const keys=Array.from({length:5},()=>new Float32Array(v.count*3))
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i),j=i*3
    const anchor=smooth(y,-.60,-.29)
    const sac=smooth(z,.34,.84)*(1-smooth(abs(x),.17,.54))*(1-smooth(y,-.21,.04))*anchor
    const front=smooth(z,-.23,.37),leg=smooth(abs(x),.26,.57)*(1-smooth(y,-.39,.02))
    keys[0][j]=x*anchor*.041;keys[0][j+1]=anchor*.036-.097*sac;keys[0][j+2]=.067*sac
    keys[1][j]=x*.12*anchor;keys[1][j+1]=-anchor*(.12+.04*front)
    keys[2][j]=-x*.23*leg;keys[2][j+1]=leg*(front*.21-.12);keys[2][j+2]=-leg*(1-front)*.61
    keys[3][j+1]=leg*(.16-.21*front);keys[3][j+2]=leg*(.41*front-.06)
    const lid=smooth(y,.29,.53)*smooth(z,.25,.56)*smooth(abs(x),.06,.22)
    keys[4][j+1]=-lid*.112;keys[4][j+2]=-lid*.037
  }
  g.morphTargetsRelative=true
  g.morphAttributes.position=keys.map(k=>new T.BufferAttribute(k,3))
  mesh.geometry=g;mesh.updateMorphTargets()
}
async function template(kind){
  const {scene}=await fetchModel('./models/'+files[kind]+'.glb')
  const root=clone(scene)
  if(kind==='owl')root.getObjectByName('Simpleowl').removeFromParent()
  root.traverse(o=>{
    if(!o.isMesh)return
    o.material=hide(o.material,kind);o.castShadow=o.receiveShadow=true
    if(kind==='toad')toadRig(o)
    if(o.isSkinnedMesh)o.frustumCulled=false
  })
  return root
}
function actor(kind,source){
  const root=new T.Group(),body=new T.Group(),mesh=clone(source),bones={}
  mesh.traverse(o=>{if(o.isBone)bones[o.name]=o})
  root.name=kind;root.add(body);body.add(mesh)
  body.rotation.order='YXZ'
  // A local origin at the feet (or the owl's sternum) keeps pitch anatomical.
  mesh.position.y=kind==='toad'?.63345:kind==='owl'?-.54:0
  if(kind==='owl')mesh.scale.set(1,.81,.97)
  return {kind,root,body,bones,shape:mesh.getObjectByProperty('isMesh',true).morphTargetInfluences}
}
function toad(a,dt,d,dx,dz,open){
  const {shape:m,body,rnd,t}=a
  const panic=d<2.75
  const breath=(.5+.5*sin(t*4.1))**1.55
  m[0]=breath*(.54+.43*sin(t*1.34)**2)
  m[4]=max(0,cos(t*1.59))**280
  a.wait-=dt
  if(!a.hop&&a.wait<=0){
    a.wait=panic?.24:1.3+3*rnd()
    const aim=panic?atan2(dx,dz):hypot(a.x-a.ox,a.z-a.oz)>3.6?atan2(a.ox-a.x,a.oz-a.z):a.yaw
    for(let j=0;j<7;j++){
      const yaw=aim+(rnd()-.5)*(1.04+j*.52),r=(panic?.68:.29)+rnd()*.35
      const u=sin(yaw)*r,v=cos(yaw)*r
      const start=height(a.x,a.z),end=height(a.x+u,a.z+v)
      if(!open(a.x+u,a.z+v)||!open(a.x+u*.5,a.z+v*.5)||abs(start-end)>.19*r)continue
      const span=Math.sqrt(8*(.058+r*.18)/9.81)
      a.hop={x:a.x,z:a.z,u,v,start,end,turn:wrap(yaw-a.yaw),yaw:a.yaw,time:0,span}
      break
    }
  }
  let y=height(a.x,a.z)
  const h=a.hop
  if(h){
    h.time+=dt
    const f=clamp((h.time-.14)/h.span),flight=4*f*(1-f),load=smooth(h.time,0,.14),land=clamp((h.time-.14-h.span)/.15)
    a.yaw=h.yaw+h.turn*smooth(h.time,.016,.14+h.span*.55)
    a.x=h.x+h.u*f;a.z=h.z+h.v*f
    y=mix(h.start,h.end,f)+4.905*h.span*h.span*f*(1-f)
    m[1]=load*(1-smooth(f,0,.19))*.95+.61*sin(land*PI)
    m[2]=smooth(f,0,.24)*(1-smooth(f,.32,.78))
    m[3]=smooth(f,.45,.86)*(1-smooth(f,.9,1))
    body.rotation.x=-.26*sin(tau*f)*flight+.064*sin(land*PI)
    if(land>=1){a.hop=null;a.wait=panic?.055:2+rnd()*4}
  }
  body.rotation.y=a.yaw
  return y
}
function cobra(a,dt,d,dx,dz){
  const {bones:b,t}=a
  const watch=a.alert=damp(a.alert,1-smooth(d,2.3,6.1),4,dt)
  const target=clamp(wrap(atan2(-dx,-dz)-a.yaw),-1.3,1.3)
  const turn=a.turn=damp(a.turn,mix(.33*sin(t*1.67)+.11*sin(t*3.21),target,watch),5,dt)
  const rise=1-watch,sway=.13*sin(t*2.23)+.056*sin(t*3.79)
  b.neck0.rotation.set(.81*rise+.043*sin(t*2.81),turn*.21,sway)
  b.neck1.rotation.set(-.36*rise,turn*.29,sway*1.3)
  b.neck2.rotation.set(.26*rise-.11*watch,turn*.24,-sway*.44)
  b.head.rotation.set(-.28*rise+.06*sin(t*2.34),turn*.28,-sway*1.43)
  b.jaw.rotation.x=-.88+.49*watch+.075*sin(t*3.6)
  for(let j=0;j<7;j++)b['tail'+j].rotation.y=(.021+.042*watch)*sin(t*2.3-j*.9)+.055*sin(t*1.34-.59*j)
  a.body.rotation.y=a.yaw
  return height(a.x,a.z)
}

const blockers=[]
function clearance(x,z){
  let top=max(0,height(x,z))
  for(const s of nearby(x,z,5,blockers)){
    if(s.plant||s.tree?.gone||hypot(x-s.x,z-s.z)>max(s.r||0,s.w||0,s.d||0)+1.4)continue
    top=max(top,s.top??height(s.x,s.z)+min(38,s.h||5))
  }
  return top
}
function orbit(a,u){
  return [a.ox+a.radius*sin(u),a.oz+a.radius*(.68*cos(u)+.12*sin(2*u))]
}
// A cyclic climb envelope limits vertical acceleration when the owl crosses
// a high canopy. Only resample clearance when assigning a new hunting ground.
function planOrbit(a){
  const n=64,path=new Float32Array(n),step=a.radius*tau/n
  for(let j=0;j<n;j++)path[j]=clearance(...orbit(a,j*tau/n))+3.3
  for(const sign of [-1,1])for(let k=0;k<n*2;k++){
    const j=(2*n+k*sign)%n
    path[j]=max(path[j],path[(j-sign+n)%n]-.52*step)
  }
  return path
}
function owl(a,dt,d,dx,dz){
  const {t,bones:b,body}=a
  const beat=t*15.1+.55*sin(t*1.93),flap=smooth(sin(t*1.62)+.33*sin(t*2.88),-.51,.39)
  const stroke=(sin(beat)+.16*sin(2*beat-.42))*flap
  a.arc+=dt*(.61+.089*sin(t*1.27))
  const u=a.arc,side=cos(u),ahead=-.68*sin(u)+.24*cos(2*u)
  ;[a.x,a.z]=orbit(a,u)
  // Anticipate the rising ground ahead, then bank by the curvature of the
  // track. Smooth the head independently so it fixes on prey during a turn.
  const path=a.path,k=(u%tau)*path.length/tau,j=floor(k)
  const goal=mix(path[j],path[(j+1)%path.length],k-j)+.52+.49*cos(t*1.61)
  a.high=damp(a.high||goal,goal,5.1,dt)
  const bank=clamp((side*(.68*cos(u)+.48*sin(2*u))-ahead*sin(u))*.46,-.5,.5)
  const yaw=atan2(side,ahead)
  body.rotation.set(.29+.045*stroke-.061*sin(t*1.27),yaw,-bank,'YXZ')
  b.Head.rotation.set(-.18+.14*sin(t*1.34),damp(b.Head.rotation.y,clamp(wrap(atan2(-dx,-dz)-yaw),-.9,.9),3.6,dt),bank*.81)
  for(const s of [-1,1]){
    const k=s>0?'L':'R'
    b['Arm'+k].rotation.set(.06+.2*flap*cos(beat),s*(.11+.14*flap*cos(beat)),s*(-.35+.64*stroke)+.15*bank)
    b['Tip'+k].rotation.set(.17*cos(beat-.8)*flap,s*(.095+.26*flap*max(0,-cos(beat))),s*(.13+.47*flap*sin(beat-.92)))
    b['Claw'+k].rotation.x=1.21+.09*sin(t*2.12)
  }
  b.Tail.rotation.set(.78-.12*stroke,.51*bank,.09*sin(t*1.18))
  return a.high-.041*stroke
}
export async function createFauna(G,open){
  const source={},pool={owl:[],cobra:[],toad:[]}
  await Promise.all(Object.keys(files).map(async k=>{
    try{source[k]=await template(k)}catch(err){console.warn('Missing archive animal',k,err)}
  }))
  const active=new Map()
  let px=Infinity,pz=Infinity,count=0
  function scatter(p,budget){
    const fresh=hypot(p.x-px,p.z-pz)>45
    px=p.x;pz=p.z;count=budget
    const spots=[]
    function offer(id,i,x,z,n){
      const kind=ranges[i][n%ranges[i].length],d=hypot(x-p.x,z-p.z)
      if(!source[kind]||d>43||kind!=='owl'&&!open(x,z))return
      spots.push({id,kind,x,z,d})
    }
    for(const {i,x,z} of passes){
      if(hypot(x-p.x,z-p.z)>65)continue
      for(let n=0;n<ranges[i].length;n++){
        const bird=ranges[i][n]==='owl'
        offer(1000000+i*10+n,i,x+(bird?0:n===0?-2.73:2.68),z+(bird?14:n===0?7.18:6.92),n)
      }
    }
    for(let i=floor(px/24)-2;i<=floor(px/24)+2;i++)for(let j=floor(pz/24)-2;j<=floor(pz/24)+2;j++){
      const rnd=random(hash(i,j,882)*2147483647),x=(i+.1+.8*rnd())*24,z=(j+.1+.8*rnd())*24,w=region(x,z)
      if(!w||hypot(x-w.x,z-w.z)<24||height(x,z)<-.25||rnd()<.18)continue
      offer(i*1024+j,w.i,x,z,floor(rnd()*93))
    }
    const recycle=a=>{G.scene.remove(a.root);active.delete(a.id);pool[a.kind].push(a)}
    for(const a of active.values()){
      a.distance=hypot(a.ox-px,a.oz-pz)
      if(a.distance>47)recycle(a)
    }
    const oldest=()=>[...active.values()].sort((a,b)=>b.distance-a.distance)[0]
    while(active.size>budget)recycle(oldest())
    for(const {id,kind,x,z,d} of spots.sort((a,b)=>a.d-b.d)){
      if(active.has(id)||(!fresh&&d<12)||kind==='owl'&&[...active.values()].some(a=>a.kind==='owl'))continue
      if(active.size>=budget){
        const far=oldest()
        if(far.distance<max(29,d+6))continue
        recycle(far)
      }
      const a=pool[kind].pop()||actor(kind,source[kind]),rnd=random(id*977+33)
      Object.assign(a,{id,x,z,ox:x,oz:z,yaw:(rnd()-.5)*1.35,distance:d,rnd,wait:1+rnd()*3,t:rnd()*8,
        alert:0,turn:0,hop:null,high:0,arc:rnd()*tau,radius:8+rnd()*3,pace:.87+rnd()*.27})
      if(kind==='owl')a.path=planOrbit(a)
      a.shape?.fill(0);a.root.quaternion.identity();a.body.rotation.set(0,0,0)
      a.root.scale.setScalar(({owl:.88,cobra:.54,toad:.159})[kind]*(.93+rnd()*.14))
      active.set(id,a);G.scene.add(a.root)
    }
  }
  return {active,update(dt){
    const p=G.p,budget=[2,3,4,5][G.save.settings.quality??2]
    if(count!==budget||hypot(px-p.x,pz-p.z)>6)scatter(p,budget)
    dt=clamp(dt,0,.067)
    for(const a of active.values()){
      const dx=a.x-p.x,dz=a.z-p.z,d=hypot(dx,dz)
      a.t+=dt*a.pace
      const y=a.kind==='toad'?toad(a,dt,d,dx,dz,open):a.kind==='cobra'?cobra(a,dt,d,dx,dz):owl(a,dt,d,dx,dz)
      if(a.kind!=='owl'){
        lean.setFromUnitVectors(up,normalAt(a.x,a.z,normal))
        a.root.quaternion.slerp(lean,min(1,dt*21))
      }
      a.root.position.set(a.x,y+.005,a.z)
      a.root.visible=d<44&&abs(p.y-y)<52
    }
  }}
}
