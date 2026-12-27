import * as T from 'three'
import {skies} from './sky.js'
const {sin,cos,max,min,random}=Math
const capacity=84
// Pool the entire wake in one draw. Birth positions are sampled from the
// animated wing tips, tail or muzzle. Old particles stay in world space.
export function wake(G,m){
  const moth=m.kind==='moth',ray=m.kind==='ray'
  const ice=m.kind==='frost',dark=m.kind==='umbra',cinder=m.kind==='cinder'
  const g=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const state=new T.BufferAttribute(new Float32Array(capacity*2),2)
  g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
  g.setAttribute('life',state.setUsage(T.DynamicDrawUsage))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color(skies[m.kind].color)},form:{value:moth?0:ray?1:ice?3:dark?4:cinder?5:2}},
    vertexShader:`attribute vec2 life; varying vec2 stamp;
      void main(){
        stamp=life;vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(life.y*115./max(.4,-p.z),1.,34.);
      }`,
    fragmentShader:`uniform vec3 tint;uniform float form;varying vec2 stamp;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=length(p);
        float l=stamp.x;
        if(form<.5)d=mix(d,pow(abs(p.x*p.y)*8.,.65),.66);
        else if(form>4.5)d=abs(d-.52)*3.9;
        else if(form>3.5)d=length(p+vec2(.31*sin(p.y*3.+l*4.),.1))*1.12;
        else if(form>2.5)d=(abs(p.x)*1.82+abs(p.y))*.95;
        else if(form>1.5)d=length(vec2(p.x-.38*p.y,p.y*.65)*vec2(1.9,1.));
        float alpha=(1.-smoothstep(.0,1.,d))*smoothstep(.0,.71,l);
        vec3 core=mix(tint,vec3(1.,.96,.79),max(0.,.65-d)*l);
        gl_FragColor=vec4(core*1.8,alpha);
      }`
  })
  const points=new T.Points(g,mat)
  points.name=skies[m.kind].alias+' wake'
  points.frustumCulled=false
  G.overlay.add(points)
  const particles=Array.from({length:capacity},()=>({p:new T.Vector3(),v:new T.Vector3(),age:0}))
  const at=new T.Vector3(),wingAt=new T.Vector3(),tail=new T.Vector3()
  let index=0,next=0,ripple=0,seed=0
  function emit(origin,speed){
    const particle=particles[index++%capacity]
    particle.p.copy(origin)
    particle.death=particle.age=(moth?.64:ray?.36:.42)+random()*.37
    particle.v.set((random()-.5)*speed,moth?random()*.5-.84:ray?random()*1.3:random()*1.6,(random()-.5)*speed)
    if(ice)particle.v.y=-.8-random()*2.6
    if(dark)particle.v.y=1.2+random()*1.7
    if(cinder)particle.v.y*=.5
    particle.size=(.45+random()*.6)*(moth?1.34:ray?.72:1.26)
  }
  function tick(dt,show){
    if(!show){points.visible=false;return}
    if(!points.visible)for(const p of particles)p.age=0
    points.visible=true
    const f=m.motion,boost=f.power,skimming=ray&&m.skim
    if(f.air>.025&&!m.dead){
      next+=dt*(moth?36+boost*37:ray?15+boost*74:32+boost*76)*f.air
      if(!moth)m.tail.getWorldPosition(tail)
      while(next>=1){
        next--
        const wing=m.wings[(seed++)%2]
        wingAt.copy(wing.at)
        if(dark&&boost>.1)wingAt.lerp(m.pos,random()*.82)
        if(ice)wingAt.lerp(m.pos,random()*.33)
        if(moth)wingAt.lerp(m.pos,random()*.49)
        else if(seed%3===0)wingAt.copy(tail)
        if(skimming){wingAt.y=.09;wingAt.lerp(m.pos,.34)}
        emit(wingAt,moth?.8:1.45+boost)
      }
      ripple-=dt
      if(skimming&&ripple<0){
        ripple=.12
        for(const s of [-1,1])G.water.ripple(m.pos.x+cos(m.yaw)*s*1.3,m.pos.z-sin(m.yaw)*1.3,1.3)
      }
    }
    if(m.act&&m.act.t<m.act.a.wind&&m.act!==m.preparing){
      m.preparing=m.act
      m.muzzle.getWorldPosition(at)
      for(let k=0;k<10;k++)emit(at,2.2)
    }
    let n=0
    for(const p of particles){
      if(p.age<=0)continue
      p.age=max(0,p.age-dt)
      p.p.addScaledVector(p.v,dt)
      if(ray)p.v.y-=5*dt
      const a=p.age/p.death
      if(dark)p.p.x+=dt*sin(p.age*12)*.8
      pos.setXYZ(n,p.p.x,p.p.y,p.p.z)
      state.setXY(n++,a,p.size*(cinder?1.9-1.6*a:.4+.6*a))
    }
    g.setDrawRange(0,n);pos.needsUpdate=state.needsUpdate=true
  }
  return {points,tick,dispose(){points.removeFromParent();g.dispose();mat.dispose()}}
}
