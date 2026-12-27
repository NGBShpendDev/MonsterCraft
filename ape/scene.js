// Shared model loader and small effects, carried over from OpenApe.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
export const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),assets=new Map()
export function fetchModel(url){
  if(!assets.has(url))assets.set(url,loader.loadAsync(url).then(({scene,animations})=>({scene,animations})).catch(e=>{assets.delete(url);throw e}))
  return assets.get(url)
}
const instance=async url=>{const g=await fetchModel(url),root=clone(g.scene);root.animations=g.animations;return root}
export const load=id=>instance('./ape/art/'+id+'.glb')
export const model=id=>instance('./models/'+id+'.glb')
export function fit(mesh,h,yaw=0,boundsCache){
  mesh.rotation.y+=yaw
  mesh.updateMatrixWorld(true)
  // Instances of the same creature share a bind pose. Skin its vertices
  // only once for the exact bounding box. Never cache a posed actor.
  const key=boundsCache&&mesh.getObjectByProperty('isMesh',true).geometry
  let b=boundsCache?.get(key)
  if(!b){
    b=new T.Box3().setFromObject(mesh,true)
    boundsCache?.set(key,b)
  }
  const m=b.getCenter(new T.Vector3())
  const root=new T.Group(),wrap=new T.Group()
  mesh.position.sub(new T.Vector3(m.x,b.min.y,m.z))
  mesh.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false}})
  root.add(wrap);wrap.add(mesh);wrap.scale.setScalar(h/(b.max.y-b.min.y))
  if(mesh.animations.length){
    const mix=new T.AnimationMixer(mesh),actions={}
    for(const clip of mesh.animations)actions[clip.name]=mix.clipAction(clip)
    // Interruptible transitions start at the current normalized weights,
    // even when a hit arrives halfway through a walk-to-attack blend.
    let current,age=0,duration=0
    const playing=new Map()
    root.animate=(name,dt,rate=1)=>{
      const act=actions[name]||actions.idle
      if(act!==current){
        for(const prev of playing.keys())playing.set(prev,prev.weight)
        const from=playing.get(act)??0
        act.reset().setEffectiveWeight(from).play()
        playing.set(act,from)
        if(['death','attack','special'].includes(name)){act.loop=T.LoopOnce;act.clampWhenFinished=true}
        duration=!current?0:name==='hit'?.038:name==='death'?.085:current===actions.hit?.12:.18
        age=0;current=act
      }
      age+=dt
      const u=duration?T.MathUtils.smoothstep(age,0,duration):1
      for(const [clip,start] of playing){
        if(u===1&&clip!==act){clip.stop();playing.delete(clip)}
        else clip.setEffectiveWeight(T.MathUtils.lerp(start,clip===act?1:0,u))
      }
      act.timeScale=rate;mix.update(dt)
    }
  }
  root.clips=mesh.animations.map(c=>c.name);root.durations=Object.fromEntries(mesh.animations.map(c=>[c.name,c.duration]));root.wrap=wrap;root.body=mesh;return root
}
const v=(...a)=>new T.Vector3(...a)
const tex=document.createElement('canvas');tex.width=tex.height=128
const ctx=tex.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
for(const [a,b] of [[0,1],[.07,.93],[.16,.53],[.37,.17],[.7,.05],[1,0]])g.addColorStop(a,'rgba(255,255,255,'+b+')')
ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
const glowMap=new T.CanvasTexture(tex)
export function glow(c,s,a=1){
 const o=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:c,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:a}))
 o.scale.setScalar(s);return o
}
// A rotating inscription, drawn once into a transparent texture.
function sigil(){
 const surface=document.createElement('canvas');surface.width=surface.height=512
 const pen=surface.getContext('2d')
 pen.translate(256,256);pen.strokeStyle='#fff';pen.lineWidth=2.5;pen.lineJoin='round'
 for(const r of [127,146,200,220,232]){
   pen.beginPath();pen.arc(0,0,r,0,Math.PI*2);pen.stroke()
 }
 for(let i=0;i<24;i++){
   pen.rotate(Math.PI/12)
   pen.beginPath()
   pen.moveTo(-8,-157);pen.lineTo(8,-184);pen.lineTo(8,-163);pen.lineTo(i%3?0:-8,-179)
   pen.moveTo(0,-205);pen.lineTo(-6,-215);pen.lineTo(0,-225);pen.lineTo(6,-215);pen.closePath()
   if(i%4===0){pen.moveTo(-12,-119);pen.lineTo(0,-63);pen.lineTo(12,-119)}
   pen.stroke()
 }
 return new T.CanvasTexture(surface)
}
export function effects(scene){
 const runes=sigil(),glyph=new T.PlaneGeometry(1,1)
 const flare=new T.PointLight(0xffffff,0,9);(scene.userData.lit||scene).add(flare)
 function seal(at,color,size,normal,follow){
  const o=new T.Mesh(glyph,new T.MeshBasicMaterial({map:runes,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}))
  o.position.copy(at)
  if(normal)o.quaternion.setFromUnitVectors(v(0,0,1),normal)
  else{o.rotation.x=-Math.PI*.5;o.position.y+=.22}
  scene.add(o)
  active.push({o,age:0,d:.74,run:u=>{
    if(follow)follow(o.position)
    o.scale.setScalar(size*(.25+Math.sin(Math.min(u*3,1.57))*.8));o.material.opacity=Math.min(1,2-2*u);o.rotation.z=u*1.62}})
 }
 const active=[],circle=new T.RingGeometry(.957,1,80),spark=new T.OctahedronGeometry(1)
 function flash(at,col,size){
   flare.color.set(col);flare.intensity=Math.min(70,size*15);flare.position.copy(at);flare.position.y+=.45
 }
 // Keep a small pool of instance buffers. Each burst uses one draw and
 // one material, with the original individual direction, radius and fade.
 const pool=[],pose=new T.Object3D()
 function sparks(n){
   const i=pool.findIndex(o=>o.instanceMatrix.count>=n)
   if(i>=0)return pool.splice(i,1)[0]
   const material=new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false})
   const batch=new T.InstancedMesh(spark,material,Math.max(32,n))
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   return batch
 }
 pool.push(sparks(32))
 function emit(at,col,size,n=18){
  if(n>=14){
    flash(at,col,size)
    if(n>=30)seal(at,col,size*1.7)
    const o=glow(col,size*2)
    o.position.copy(at);scene.add(o)
    active.push({o,age:0,d:.43,run:u=>{o.scale.setScalar(size*(1+2*u));o.material.opacity=1-u}})
  }
  const ring=new T.Mesh(circle,new T.MeshBasicMaterial({color:col,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false}))
  ring.rotation.x=-Math.PI/2;ring.position.copy(at);ring.position.y+=.06;scene.add(ring)
  active.push({o:ring,age:0,d:.56,run:u=>{ring.scale.setScalar(size*Math.sqrt(u));ring.material.opacity=1-u}})
  if(n<=0)return
  const batch=sparks(Math.ceil(n)),pieces=[]
  batch.count=Math.ceil(n);batch.position.copy(at);batch.material.color.set(col)
  batch.boundingSphere=new T.Sphere(v(),size*1.21+1.6)
  let duration=0
  for(let i=0;i<n;i++){
    const dir=v(Math.random()-.5,Math.random(),Math.random()-.5).normalize()
    const rotation=new T.Quaternion().setFromUnitVectors(v(0,1,0),dir)
    const r=size*(.4+Math.random()*.8),life=.3+Math.random()*.55
    duration=Math.max(duration,life)
    pieces.push({dir,rotation,r,life})
  }
  scene.add(batch)
  const run=u=>{
    let count=0
    for(const piece of pieces){
      const f=u*duration/piece.life
      if(f>=1)continue
      pose.quaternion.copy(piece.rotation)
      pose.scale.set(.04,.18,.04).multiplyScalar(1-f)
      pose.position.copy(piece.dir).multiplyScalar(piece.r*(2-f)*f)
      pose.position.y-=1.35*f*f
      pose.updateMatrix()
      batch.setMatrixAt(count++,pose.matrix)
    }
    batch.count=count;batch.instanceMatrix.needsUpdate=true
  }
  run(0)
  active.push({o:batch,age:0,d:duration,run})
 }
 function tick(dt){
  flare.intensity*=Math.exp(-dt*10)
  for(let i=active.length-1;i>=0;i--){
    const a=active[i];a.age+=dt
    if(a.age>=a.d){
      scene.remove(a.o)
      if(a.o.isInstancedMesh&&pool.length<12)pool.push(a.o)
      else{if(a.o.isInstancedMesh)a.o.dispose();a.o.material.dispose()}
      active.splice(i,1)
    }
    else a.run(a.age/a.d)
  }
 }
 return {emit,tick,seal,flash,sample:pool[0]}
}
