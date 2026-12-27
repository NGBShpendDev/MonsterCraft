// Three transparent draws for a promotion. A pickup only needs the motes.
// The emitter follows the rendered rig, including the mount seat and jumps.
import * as T from 'three'

const vertex=`
varying vec2 v;
uniform float age;
void main(){
  v=uv*2.-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const palette=`
varying vec2 v;
uniform float age,prize;
const vec3 honey=vec3(2.8,1.42,.33), jade=vec3(.18,1.84,1.32);
float band(float d,float w){return 1.-smoothstep(w,w+max(.002,fwidth(d)),abs(d));}
`
// A widening waterline, eight overlapping lily petals and a second, broken rim.
const lily=palette+`
void main(){
  float t=age, r=length(v), a=atan(v.y,v.x);
  float wave=1.-pow(1.-min(t/1.22,1.),3.);
  float radius=.94*wave;
  float pulse=1.-smoothstep(.23,1.23,t);
  float sprout=smoothstep(.02,.54,t);
  float w=band(r-radius,.003)+.25*exp(-28.*abs(r-radius));
  w+=band(r-radius+.047,.0015)*smoothstep(.25,.8,sin(a*20.+t))*sprout;
  float x=cos(8.*a+.34*t);
  float petal=.22+sprout*(.23+.12*x), bud=.20+sprout*(.12-.07*x);
  float fade=sprout*(1.-smoothstep(.85,1.92,t));
  float gold=band(r-petal,.0025)+.65*band(r-petal+.019,.001)+band(r-.617,.003);
  gold+=band(r-.588,.004)*smoothstep(.42,.65,cos(a*48.-t));
  float green=band(r-bud,.003)+.33*exp(-24.*abs(r-bud));
  float well=exp(-r*4.)*(1.-smoothstep(.17,.8,t));
  vec3 col=jade*(w*pulse*.82+green*fade*.78)+honey*(gold*fade*.77+well*.88);
  gl_FragColor=vec4(col*(.78+.22*prize),1.);
}`

// Each strip samples an earlier point on a helix. Its head draws on, then the
// tail lifts off the ground and catches it. No per-frame geometry uploads.
const sweepVertex=`
uniform float age,prize;
attribute float lane;
varying vec2 v;
varying float strand;
void main(){
  v=uv;strand=lane;
  float t=clamp((age-.05-lane*.044)/1.32,0.,1.);
  float s=max(0.,t-(1.-uv.x)*.47);
  float a=lane*2.094395+6.4*s+1.;
  float r=.64+.55*sin(s*3.14159)+.12*prize;
  float y=.04+3.34*s*s+.58*s+.19*(uv.y-.5);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(r*cos(a),y,r*sin(a),1.);
}`
const sweepFragment=palette+`
varying float strand;
void main(){
  float t=age-.05-strand*.044;
  float x=v.x, y=abs(v.y*2.-1.);
  float head=1.-smoothstep(.95,1.,x);
  float light=smoothstep(0.,.26,t)*(1.-smoothstep(.84,1.31,t))*x*head;
  vec3 ink=strand<.5?jade:honey;
  float core=1.-smoothstep(.0,.19,y);
  gl_FragColor=vec4(ink*light*(core+exp(-y*3.)*.31),1.);
}`

const fireflyVertex=`
uniform float age,prize;
attribute vec4 seed;
varying vec2 v;
varying vec3 shine;
void main(){
  v=uv*2.-1.;
  bool rank=prize>=0.;
  float duration=rank?1.05+seed.z*1.08:.62+seed.z*.21;
  float t=clamp((age-seed.y*(rank?.65:.11))/duration,0.,1.);
  float a=seed.x*6.283185+t*(1.5+seed.z);
  float burst=1.-pow(1.-t,4.);
  float r=rank?.23+(.55+1.15*seed.w+.26*prize)*burst:.74*(1.-t)+.18;
  float y=rank?.08+(.9+2.3*seed.z)*burst+.97*t*t:.4+1.65*t;
  vec4 pos=modelViewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);
  float fade=smoothstep(.0,.13,t)*(1.-smoothstep(.36,1.,t));
  float glow=.74+.26*sin(18.*t+seed.x*31.);
  float size=(.063+.13*seed.y)*fade*(rank?1.:.68);
  float trail=step(.78,seed.w);
  pos.xy+=v*size*vec2(1.-.62*trail,1.+trail*2.85*(1.-t));
  shine=vec3(seed.w,fade*glow,trail);
  gl_Position=projectionMatrix*pos;
}`
const fireflyFragment=palette+`
varying vec3 shine;
void main(){
  vec2 p=abs(v);
  float halo=max(0.,1.-length(p));
  float star=max(0.,1.-(p.x+p.y+13.*p.x*p.y));
  float gem=1.-smoothstep(.05,.25,p.x+p.y*.56);
  vec3 c=mix(jade,honey,step(.34,shine.x));
  gl_FragColor=vec4(c*shine.y*(halo*halo*halo*.62+gem+2.45*star*star),1.);
}`

function ribbons(){
  const geo=new T.BufferGeometry(),pos=[],uv=[],index=[],lane=[]
  for(let i=0;i<3;i++)for(let j=0;j<=56;j++){
    const k=lane.length
    for(let side=0;side<2;side++){pos.push(0,0,0);uv.push(j/56,side);lane.push(i)}
    if(j)index.push(k-2,k-1,k,k,k-1,k+1)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('lane',new T.Float32BufferAttribute(lane,1))
  geo.setIndex(index)
  return geo
}

export function createRankFX(G){
  const root=new T.Group(),uniforms={age:{value:0},prize:{value:0}}
  root.name='Rank bloom'
  root.visible=false
  function add(name,geometry,vert,frag){
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      vertexShader:vert,fragmentShader:frag,uniforms,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending
    }))
    mesh.name=name;mesh.frustumCulled=false;root.add(mesh)
    return mesh
  }
  const water=add('Lily ripple',new T.PlaneGeometry(5.6,5.6).rotateX(-Math.PI/2),vertex,lily)
  const spiral=add('Gilded currents',ribbons(),sweepVertex,sweepFragment)
  const dots=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const seeds=[]
  for(let i=1;i<=96;i++)seeds.push(i*.618034%1,i*.41421356%1,i*.75488%1,(i*.31624+.312)%1)
  dots.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  add('Rising fireflies',dots,fireflyVertex,fireflyFragment)
  G.overlay.add(root)
  let age=0,life=0
  return {
    get active(){return age<life},
    play(rank,milestone){
      if(!rank&&life>age)return
      age=0;life=rank?2.8:.96
      uniforms.prize.value=rank?Number(milestone):-1
      const crowd=rank?(milestone?96:68):13
      const density=G.save.settings.quality===0 ? .5 : (G.danger||G.combat?.drawing) ? .66 : 1
      dots.instanceCount=Math.round(crowd*density)
    },
    update(dt,hide){
      if(age>=life)return
      age+=dt
      root.visible=age<life&&!hide
      if(!root.visible)return
      uniforms.age.value=age
      root.position.copy(G.hero.root.position)
      root.position.y+=.09
      const rank=uniforms.prize.value>=0
      water.visible=rank&&age<1.92&&!G.player.mount&&!G.player.airborne
      spiral.visible=rank&&age<1.49
    }
  }
}
