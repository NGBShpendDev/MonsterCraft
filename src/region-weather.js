// One depth-tested local particle field blends from spindrift through dust,
// salt spray, drifting seed and falling leaves. Particles wrap in world space,
// so the camera can ride through them or outfly the whole layer.
import * as T from 'three'
import {climateAt} from './climate.js'
import {random,smooth} from './noise.js'
import {height} from './world.js'
import {sky,noiseGLSL} from './gfx.js'
export function regionalWeather(G){
  const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
  const rnd=random(5712),data=Float32Array.from({length:4*940},()=>rnd())
  geometry.index=quad.index
  geometry.setAttribute('position',quad.attributes.position)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(data,4))
  const east=new T.Vector4(),west=new T.Vector4(),weather=new Float32Array(8)
  const layer=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{east:{value:east},west:{value:west},time:sky.time,skyMood:sky.skyMood,level:{value:0}},
    vertexShader:`
      attribute vec4 seed;uniform float time,level;uniform vec4 east,west,skyMood;
      varying vec2 q;varying vec4 tint;varying float leaves,fire;
      void main(){
        float snow=east.x,dust=east.y,mist=east.z+west.y,coast=east.w;
        leaves=west.w;fire=west.x;
        float a=time*(.72+seed.w*.64),phi=a+seed.x*71.;
        vec3 size=vec3(34.,14.,34.);
        vec3 drift=vec3(1.6*snow+.75*dust+.42*leaves+.93*coast+.18,-1.13*snow-.83*leaves-.12*west.z+.18*dust,.32);
        vec3 p=size*seed.xyz+drift*a+vec3(sin(phi*.82),.38*sin(phi*1.37),cos(phi*.91));
        p=mod(p-cameraPosition,size)-.5*size+cameraPosition;
        float low=fire+mist+coast;
        p.y=mix(p.y,level+.28+4.*seed.y+.3*sin(phi*1.5),clamp(low,0.,1.));
        vec4 pos=viewMatrix*vec4(p,1.);
        float d=length(pos.xyz),day=1.-skyMood.x;
        float fade=smoothstep(1.3,3.9,d)*(1.-smoothstep(10.,16.8,d))*(1.-smoothstep(5.2,7.,abs(p.y-cameraPosition.y)));
        float pulse=pow(.5+.5*sin(phi*2.57),2.);
        float intensity=.31*snow+.11*dust+.105*coast+.095*mist+.18*west.z+.46*leaves+fire*(.11+.45*skyMood.x);
        fade*=smoothstep(seed.w,seed.w+.06,intensity)*(.41+seed.z*.57);
        float h=.056*snow+.045*dust+.051*coast+.061*mist+.076*west.z+.17*leaves+.21*fire;
        float angle=phi*(1.+seed.w);
        q=position.xy*2.;
        vec2 wing=vec2(q.x*mix(1.,.53,leaves),q.y);
        wing.x*=mix(1.,.32+.68*abs(sin(phi*3.)),leaves);
        pos.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*wing*h*(.57+.49*seed.y);
        vec3 c=vec3(.93,1.08,1.25)*(snow+coast)+vec3(1.1,.51,.14)*dust
           +vec3(.72,1.,.79)*mist+vec3(.8,1.2,.37)*west.z+mix(vec3(.62,.07,.008),vec3(1.4,.56,.04),seed.x)*leaves;
        tint=vec4(c*(.16+.84*day)+fire*vec3(4.8,2.84,.28)*(.21+pulse),fade);
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec2 q;varying vec4 tint;varying float leaves,fire;
      void main(){
        float r=length(q);
        float mask=1.-smoothstep(.1,.94,r);
        mask=mix(mask,1.-smoothstep(.83,.96,abs(q.x)+q.y*q.y),leaves);
        mask=mix(mask,.41*exp(-5.*r)+.89*exp(-120.*r*r),fire);
        if(mask*tint.a<.01)discard;
        gl_FragColor=vec4(tint.rgb,tint.a*mask);
      }`
  })
  const field=new T.Mesh(geometry,layer)
  field.frustumCulled=false;field.name='Regional drift';G.overlay.add(field)
  let lastQuality=-1
  return ()=>{
    const p=G.camera.position
    climateAt(p.x,p.z,weather)
    const q=G.save.settings.quality??2
    if(q!==lastQuality){
      lastQuality=q
      geometry.instanceCount=[220,420,700,940][q]
      for(const [key,t] of G.town.pieces.types){
        if(key.startsWith('grove-')){
          const ridge=key==='grove-0'||key==='grove-1'
          t.lod=[42,65,94,124][q];t.range=ridge?[415,511,675,780][q]:[188,240,320,408][q]
          t.shadow=[36,57,84,115][q]
        }
        if(key.startsWith('verge-')){
          t.lod=[15,22,32,39][q];t.range=[31,40,56,68][q]
        }
      }
    }
    const y=Math.max(0,height(p.x,p.z))
    layer.uniforms.level.value=y
    const falloff=1-smooth(p.y-y,11,44)
    east.fromArray(weather).multiplyScalar(falloff);west.fromArray(weather,4).multiplyScalar(falloff)
    field.visible=p.y>0&&east.lengthSq()+west.lengthSq()>.001
  }
}

// The lip empties into shaded hollows on Fernveil's stone shelves. The
// quadratic fall accelerates foam threads and fans them out below the lip.
export function falls(pieces){
  const plane=new T.PlaneGeometry(1,1,18,24),v=plane.attributes.position,uv=plane.attributes.uv
  for(let i=0;i<v.count;i++){
    const u=uv.getX(i)*2-1,t=1-uv.getY(i)
    v.setXYZ(i,u*(1.63+.23*t),10.81-11.53*t*t,2.5+5.34*t-.48*u*u)
  }
  const material=new T.ShaderMaterial({
    uniforms:{time:sky.time,skyMood:sky.skyMood,horizon:sky.horizon},
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`varying vec2 st;uniform float time;
      void main(){st=uv;vec3 p=position;p.z+=.086*sin(time*3.+uv.x*34.+uv.y*7.);
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:noiseGLSL+`varying vec2 st;uniform float time;uniform vec4 skyMood;uniform vec3 horizon;
      void main(){
        vec2 flow=st*vec2(23.,5.)+vec2(0.,time*3.8);
        float f=vnoise(flow)+.58*vnoise(flow*vec2(2.1,1.44)-vec2(0.,time));
        float edge=1.-smoothstep(.27,.51,abs(st.x-.5)+.09*sin(st.x*19.)+.04*(1.-f));
        float foam=smoothstep(.66,1.36,f)+.56*(1.-smoothstep(.04,.2,st.y));
        vec3 c=mix(vec3(.059,.27,.25),vec3(.87,1.1,1.19),foam);
        gl_FragColor=vec4(c*(.08+.63*(1.-skyMood.x)+.37*horizon),edge*clamp(f,.1,.83));
      }`
  })
  const lip=pieces.types.get('grove-6')
  pieces.define('veil-water',[[plane,material]],null,{range:161,cast:false,shadow:0})
  for(const p of lip.list){
    const e=p.m.elements
    const x=e[12]+7.54*e[8],z=e[14]+7.54*e[10]
    if(Math.abs(height(x,z)-e[13])<.68*e[5])pieces.add('veil-water',p.m)
  }
}
