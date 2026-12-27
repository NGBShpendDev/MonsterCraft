// A pickup draws only motes. Ranks add a ripple and a spiral. Title unlocks
// unfurl a lotus in one more draw, with a second tier for the final title.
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
// Keep the near side of the spiral and the motes clear of the character's
// silhouette. Measure their offset from the sightline in view-space metres.
const silhouette=`
float visibility(vec3 p){
  vec3 chest=(modelViewMatrix*vec4(0.,1.,0.,1.)).xyz;
  vec2 d=abs(p.xy-chest.xy*p.z/min(-.1,chest.z));
  float across=smoothstep(.19,.58,d.x+max(0.,d.y-.72));
  return (.24+.76*across)*smoothstep(.21,1.18,-p.z);
}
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
  // As the petals unfold, soften the line work beneath them. At the cap
  // a second, slower wave picks up the points of the outer tier.
  if(prize>1.5){
    float u=smoothstep(.33,1.55,t);
    float echo=band(r-.23-.7*u,.002)+.56*band(r-.20-.7*u,.001);
    col+=honey*echo*(1.-smoothstep(.68,1.,u))*u;
  }
  gl_FragColor=vec4(col*(.78+.12*min(prize,1.)),1.);
}`

// A leaf and its spark use the same curve. The length opens first, the
// curled sides relax next, then the tip lifts and releases the light.
const lotus=`
float leafTime(float i){
  return age-.055-.035*mod(i,4.)-.24*step(8.,i);
}
vec3 leafPosition(float i,float side,float along){
  float t=leafTime(i), outer=step(8.,i), crown=step(1.5,prize);
  float reach=smoothstep(.0,.59,t);
  float turn=smoothstep(.09,.85,t);
  float lift=smoothstep(.96,1.86,t);
  float angle=.78539816*i+.39269908*(1.-outer)+.0425*age;
  angle+=(1.-2.*outer)*(.46*(1.-turn)+.15*lift+.18*(1.-along));
  vec2 outDir=vec2(cos(angle),sin(angle)), across=vec2(-outDir.y,outDir.x);
  float blade=sin(along*3.141593);
  float widen=(.13+.23*turn+.1*outer)*blade;
  float radius=.36+along*reach*(1.27+.54*outer-.12*crown);
  float cup=along*along*(.36+.77*(1.-turn)+.14*crown-.16*outer);
  float h=.05+reach*(.13*along+cup+.11*blade*side*side)+lift*(.15+.69*along);
  vec2 point=radius*outDir+widen*side*across;
  return vec3(point.x,h,point.y);
}
`
const leafVertex=`
uniform float age,prize;
varying vec2 v;
varying vec3 leaf;
`+lotus+silhouette+`
void main(){
  float i=float(gl_InstanceID);
  v=vec2(uv.x*2.-1.,uv.y);
  vec4 p=modelViewMatrix*vec4(leafPosition(i,v.x,v.y),1.);
  leaf=vec3(leafTime(i),step(8.,i),visibility(p.xyz));
  gl_Position=projectionMatrix*p;
}`
const leafFragment=palette+`
varying vec3 leaf;
void main(){
  float x=abs(v.x), y=v.y, t=leaf.x;
  float open=smoothstep(.065,.46,t);
  float fade=1.-smoothstep(.86+y*.63,1.27+y*.63,t);
  float rim=band(1.-x,.035);
  float vein=band(x,.016)*(1.-y*.65);
  float veins=band(fract(y*5.1-.3-.6*x)-.5,.016)*(1.-x)*.21;
  float shine=exp(-13.*abs(y-(t-.23)*1.76));
  vec3 enamel=mix(jade,honey,leaf.y*.74);
  vec3 edge=mix(honey,jade,leaf.y);
  vec3 body=enamel*(.09+.15*x+.11*step(0.,v.x)+shine*.41+veins);
  vec3 trim=edge*(rim*.79+vein*.55+shine*.81);
  gl_FragColor=vec4((body+trim)*open*fade*leaf.z*smoothstep(.01,.34,y),1.);
}`

// Each strip samples an earlier point on a helix. Its head draws on, then the
// tail lifts off the ground and catches it. No per-frame geometry uploads.
const sweepVertex=`
uniform float age,prize;
attribute float lane;
varying vec2 v;
varying vec2 ribbon;
`+silhouette+`
void main(){
  v=uv;
  float t=clamp((age-.05-lane*.044)/1.32,0.,1.);
  float s=max(0.,t-(1.-uv.x)*.47);
  float a=lane*2.094395+6.4*s+1.;
  float r=.64+.55*sin(s*3.14159)+.12*prize;
  float y=.04+3.34*s*s+.58*s+.19*(uv.y-.5);
  vec4 p=modelViewMatrix*vec4(r*cos(a),y,r*sin(a),1.);
  ribbon=vec2(lane,visibility(p.xyz));
  gl_Position=projectionMatrix*p;
}`
const sweepFragment=palette+`
varying vec2 ribbon;
void main(){
  float strand=ribbon.x;
  float t=age-.05-strand*.044;
  float x=v.x, y=abs(v.y*2.-1.);
  float head=1.-smoothstep(.95,1.,x);
  float light=smoothstep(0.,.26,t)*(1.-smoothstep(.84,1.31,t))*x*head;
  vec3 ink=strand<.5?jade:honey;
  float core=1.-smoothstep(.0,.19,y);
  float thread=band(y-.61-.22*sin(12.*x+5.*t),.025)*.33*min(prize,1.);
  float gleam=exp(-38.*abs(x-.89))*exp(-3.5*y);
  gl_FragColor=vec4(ink*ribbon.y*light*(core+exp(-y*3.)*.31+thread+gleam),1.);
}`

const fireflyVertex=`
uniform float age,prize,petals;
attribute vec4 seed;
varying vec2 v;
varying vec2 shine;
`+lotus+silhouette+`
void main(){
  v=uv*2.-1.;
  bool rank=prize>=0.;
  float duration=rank?1.05+seed.z*1.08:.62+seed.z*.21;
  float t=clamp((age-seed.y*(rank?.65:.11))/duration,0.,1.);
  float a=seed.x*6.283185+t*(1.5+seed.z);
  float burst=1.-pow(1.-t,4.);
  float r=rank?.23+(.55+1.15*seed.w+.26*prize)*burst:.74*(1.-t)+.18;
  float y=rank?.08+(.9+2.3*seed.z)*burst+.97*t*t:.4+1.65*t;
  vec3 point=vec3(cos(a)*r,y,sin(a)*r);
  float fade=smoothstep(.0,.13,t)*(1.-smoothstep(.36,1.,t));
  float glow=.74+.26*sin(18.*t+seed.x*31.);
  float id=float(gl_InstanceID), tone=seed.w;
  float trail=step(.78,tone);
  float size=(.063+.13*seed.y)*(rank?.94:.68);
  if(id<petals){
    float clock=leafTime(id);
    float drift=smoothstep(.94,2.62,clock);
    point=leafPosition(id,0.,1.);
    point.xz+=drift*vec2(-point.z,point.x)*(.27+seed.z*.37);
    point.y+=drift*(.86+1.4*seed.w);
    fade=smoothstep(.42,.79,clock)*(1.-smoothstep(1.57,2.63,clock));
    size=.13+.08*exp(-10.*abs(clock-.86));
    tone=1.-step(8.,id);
    trail=0.;
  }
  vec4 pos=modelViewMatrix*vec4(point,1.);
  size*=fade;
  pos.xy+=v*size*vec2(1.-.62*trail,1.+trail*2.85*(1.-t));
  shine=vec2(tone,fade*glow*(rank?visibility(pos.xyz):1.));
  gl_Position=projectionMatrix*pos;
}`
const fireflyFragment=palette+`
varying vec2 shine;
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
  const root=new T.Group(),uniforms={age:{value:0},prize:{value:0},petals:{value:0}}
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
  const leaves=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,6,12))
  const bloom=add('Lantern lotus',leaves,leafVertex,leafFragment)
  const dots=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const seeds=[]
  for(let i=1;i<=96;i++)seeds.push(i*.618034%1,i*.41421356%1,i*.75488%1,(i*.31624+.312)%1)
  dots.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  add('Rising fireflies',dots,fireflyVertex,fireflyFragment)
  G.overlay.add(root)
  let age=0,life=0
  return {
    get active(){return age<life},
    play(rank,milestone,cap=false){
      if(!rank&&life>age)return
      const simple=G.save.settings.quality===0, combat=G.danger||G.combat?.drawing
      const prize=rank?(cap?2:milestone?1:0):-1
      age=0;life=prize>0?3:rank?2.8:.96
      uniforms.prize.value=prize
      leaves.instanceCount=prize<=0||simple ? 0 : cap&&!combat ? 16 : 8
      const crowd=prize>0?96:rank?68:13
      const density=simple ? .5 : combat ? .66 : 1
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
      const rank=uniforms.prize.value>=0,p=G.player
      const grounded=rank&&!p.mount&&!p.falling&&!p.climb&&!p.swing&&!p.swim?.active
      uniforms.petals.value=grounded?leaves.instanceCount:0
      bloom.visible=uniforms.petals.value>0&&age<2.25
      water.visible=grounded&&age<1.92
      spiral.visible=rank&&age<1.49
    }
  }
}
