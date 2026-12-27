import * as T from 'three'
import {height} from './world.js'
const {max,min,abs,sin,cos}=Math,{smoothstep}=T.MathUtils
const tip=new T.Vector3(),edge=new T.Vector3(),point=new T.Vector3()
const count=20

// Sample an actual primary feather at bind time. Store that point in the
// wrist's local frame so the two trails split and twist with the skeleton.
export function wingTips(m){
  if(m.kind!=='heron')return
  const mesh=m.body.body.getObjectByProperty('isSkinnedMesh',true)
  if(!mesh)return
  m.body.updateMatrixWorld(true)
  const inv=m.body.matrixWorld.clone().invert()
  const ends=[new T.Vector3(),new T.Vector3()]
  for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,tip).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv)
    if(tip.x<ends[0].x)ends[0].copy(tip)
    if(tip.x>ends[1].x)ends[1].copy(tip)
  }
  m.wings=ends.map((p,i)=>{
    const bone=m.bones[i?'tipL':'tipR'].b
    return {bone,local:bone.worldToLocal(m.body.localToWorld(p)),side:i?1:-1}
  })
}

function ribbon(scene){
  const geom=new T.PlaneGeometry(1,1,1,count-1)
  const attr=geom.attributes.position
  attr.setUsage(T.DynamicDrawUsage)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{intensity:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float intensity;
      void main(){
        float x=abs(v.x*2.-1.);
        float w=(1.-smoothstep(.0,1.,x))*.42+.58*(1.-smoothstep(.0,.22,x));
        gl_FragColor=vec4(mix(vec3(.10,.52,1.),vec3(.68,1.,1.),w),w*v.y*v.y*intensity);
      }`})
  const strip=new T.Mesh(geom,mat)
  strip.name='Stormwing slipstream'
  strip.frustumCulled=false
  scene.add(strip)
  let age=0
  const samples=Array.from({length:count},()=>new T.Vector3())
  return {
    dispose(){strip.removeFromParent();geom.dispose();mat.dispose()},
    tick(dt,wing,power){
      wing.bone.localToWorld(tip.copy(wing.local))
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
    const power=far>64||G.save.settings?.calm?0:f.air*smoothstep(f.speed,5,13)*(.38+.58*f.dive+.73*abs(f.bank))
    for(const wing of m.wings){
      if(power>.015&&!wing.trail)wing.trail=ribbon(G.overlay)
      wing.trail?.tick(dt,wing,power)
    }
  }
  if(far>32||m.dead)return
  const flying=f.wasAir
  const touchdown=f.landAge===0,launch=f.launchAge===0
  const wash=flying&&(launch||f.thump&&f.alt<2.5)
  if(!wash&&!touchdown&&(flying||m.lift>.1||f.speed<1.2||m.act))return
  m.stepDistance=(m.stepDistance||0)+dt*f.speed
  if(!wash&&!touchdown&&m.stepDistance<max(.65,m.h*.57))return
  m.stepDistance=0
  m.leftFoot=!m.leftFoot
  const burst=wash||touchdown
  for(let i=0;i<(burst?2:1);i++){
    const side=burst?(i?1:-1)*1.25:m.leftFoot?.36:-.36
    const x=m.pos.x+cos(m.yaw)*side*m.r,z=m.pos.z-sin(m.yaw)*side*m.r
    const y=height(x,z)
    if(m.pos.y-max(0,y)>3.2)continue
    point.set(x,max(.05,y+.04),z)
    if(y<.04){
      G.water.ripple(x,z,burst?1.9:.72)
      if(burst||f.speed>4)G.fx.emit(point,0x9ae5e6,burst?1.5:.7,burst?9:3)
    }else if(burst||f.speed>5)G.fx.dust?.(point,burst?9:2)
  }
}
