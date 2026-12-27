import * as T from 'three'
import {wake} from './sky-fx.js'
import {skies} from './sky.js'
import {height} from './world.js'
const {max,min,abs,sin,cos}=Math,{smoothstep}=T.MathUtils
const tip=new T.Vector3(),edge=new T.Vector3(),point=new T.Vector3()
const count=20

// Save the weighted vertices themselves. On Mudtopia's drakes several
// fingers share the membrane and the widest point needn't be on the wrist.
export function wingTips(m){
  if(m.kind!=='heron'&&!m.s.sky)return
  m.body.updateMatrixWorld(true)
  const inv=m.body.matrixWorld.clone().invert(),ends=[{span:0,side:-1},{span:0,side:1}]
  m.body.body.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,tip).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv)
      const end=ends[tip.x>0?1:0]
      if(abs(tip.x)>end.span){
        end.span=abs(tip.x)
        end.mesh=mesh
        end.index=i
      }
    }
  })
  for(const w of ends){
    const left=m.sampleDrake?w.side<0:w.side>0
    const name=(m.sampleDrake?'Fan':m.s.sky?'Tip':'tip')+(left?'L':'R')
    w.bone=m.bones[name].b
    w.at=new T.Vector3()
  }
  m.wings=ends
}

function ribbon(scene,m){
  const sky=skies[m.kind]
  const geom=new T.PlaneGeometry(1,1,1,count-1)
  const attr=geom.attributes.position
  attr.setUsage(T.DynamicDrawUsage)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{intensity:{value:0},ink:{value:sky?new T.Color(sky.color):new T.Color(.10,.52,1.)}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float intensity;uniform vec3 ink;
      void main(){
        float x=abs(v.x*2.-1.);
        float w=(1.-smoothstep(.0,1.,x))*.42+.58*(1.-smoothstep(.0,.22,x));
        gl_FragColor=vec4(mix(ink,ink+.46,w),w*v.y*v.y*intensity);
      }`})
  const strip=new T.Mesh(geom,mat)
  strip.name=m.s.name+' slipstream'
  strip.frustumCulled=false
  scene.add(strip)
  let age=0
  const samples=Array.from({length:count},()=>new T.Vector3())
  return {
    dispose(){strip.removeFromParent();geom.dispose();mat.dispose()},
    tick(dt,wing,power){
      tip.copy(wing.at)
      if(!strip.visible||samples[0].distanceToSquared(tip)>9)for(const p of samples)p.copy(tip)
      strip.visible=power>.015
      if(!strip.visible)return
      age+=dt
      while(age>=.022){
        samples.unshift(samples.pop())
        age-=.022
      }
      samples[0].copy(tip)
      const width=.065+.055*power
      for(let i=0;i<count;i++){
        const p=samples[i],k=i/(count-1)
        edge.set(wing.side*width*(1-k),width*(.3+k),0).transformDirection(wing.bone.matrixWorld).multiplyScalar(width*(1-k*.65))
        attr.setXYZ(i*2,p.x+edge.x,p.y+edge.y,p.z+edge.z)
        attr.setXYZ(i*2+1,p.x-edge.x,p.y-edge.y,p.z-edge.z)
      }
      mat.uniforms.intensity.value=power
      attr.needsUpdate=true
    }
  }
}

export function beastEffects(G,m,dt,far){
  const f=m.motion
  if(!f)return
  if(m.wings){
    const enabled=far<=64&&!G.save.settings?.calm&&!m.dead
    const power=enabled?f.air*smoothstep(f.speed,4,13)*(.38+.58*f.dive+.73*abs(f.bank)+.55*f.power)*(m.kind==='moth'?.38:1):0
    if(enabled){
      m.body.updateMatrixWorld(true)
      for(const w of m.wings)w.mesh.getVertexPosition(w.index,w.at).applyMatrix4(w.mesh.matrixWorld)
    }
    if(m.s.sky){
      if(enabled&&!m.wake&&(f.air>.03||m.act))m.wake=wake(G,m)
      m.wake?.tick(dt,enabled)
    }
    for(const wing of m.wings){
      if(power>.015&&!wing.trail)wing.trail=ribbon(G.overlay,m)
      wing.trail?.tick(dt,wing,power)
    }
  }
  if(far>32||m.dead||G.save.settings?.calm)return
  const flying=f.wasAir
  const touchdown=f.landAge===0,launch=f.launchAge===0
  const wash=flying&&(launch||f.thump&&f.alt<2.5)
  if(!wash&&!touchdown&&(flying||m.lift>.1||f.speed<1.2||m.act))return
  const print=m.gait&&m.feet?.length&&m.anim.swim<.1&&!wash&&!touchdown?f.contact:null
  if(!wash&&!touchdown){
    if(m.gait&&m.feet?.length&&m.anim.swim<.1){
      if(!print||G.t<(m.nextPrint||0))return
      m.nextPrint=G.t+.082
    }else{
      m.stepDistance=(m.stepDistance||0)+dt*f.speed
      if(m.stepDistance<max(.65,m.h*.57))return
      m.stepDistance=0
      m.leftFoot=!m.leftFoot
    }
  }
  const burst=wash||touchdown
  for(let i=0;i<(burst?2:1);i++){
    const side=burst?(i?1:-1)*1.25:m.leftFoot?.36:-.36
    const x=print?.x??m.pos.x+cos(m.yaw)*side*m.r,z=print?.z??m.pos.z-sin(m.yaw)*side*m.r
    const y=height(x,z)
    if(m.pos.y-max(0,y)>3.2)continue
    point.set(x,max(.05,y+.04),z)
    if(y<.04){
      G.water.ripple(x,z,burst?1.9:.72)
      if(burst||f.speed>4)G.fx.emit(point,0x9ae5e6,burst?1.5:.7,burst?9:3)
    }else if(burst||f.speed>5)G.fx.dust?.(point,burst?9:2)
  }
}
