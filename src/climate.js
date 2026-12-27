// Use the same catchments in the sky, ground, water and both tree LODs.
// The overlap is intentional: regional colours must dissolve on long flights.
import {passes} from './frontier.js'
import {smooth} from './noise.js'
const {max,abs,hypot}=Math
const colours=[
  //    sky              sun                haze             high mist, low mist
  [.68,1.11,1.46,    .89,1.03,1.27,    .77,1.13,1.56,      .00125, .001],
  [1.56,.93,.54,     1.22,.92,.69,     1.94,.91,.42,       .0021,  .002],
  [.66,1.18,1.18,    .91,1.09,1.04,    .66,1.46,1.27,      .0003,  .0058],
  [.48,1.18,1.48,    1.12,1.08,.95,    .58,1.27,1.48,     -.00028,-.002],
  [.86,.69,1.62,     1.16,.95,.87,     1.29,.82,1.78,      .0007,  .007],
  [.59,.75,.84,      .83,.84,.93,      .67,.97,1.06,       .0024,  .0135],
  [.64,1.17,1.02,    .93,1.12,.89,     .65,1.38,1.11,      .0013,  .008],
  [1.19,.98,.69,     1.2,1.01,.72,     1.65,1.14,.63,      .0017,  .002]
]
const weights=new Float32Array(8)
export function climateAt(x,z,out=weights){
  const rim=smooth(max(abs(x),abs(z)),760,911)
  let sum=0
  for(const p of passes){
    const k=rim?1-smooth(hypot(p.x-x,p.z-z),330,1120):0
    sum+=out[p.i]=k*k
  }
  const amount=rim/max(.021,sum)
  for(let i=0;i<8;i++)out[i]*=amount
  return out
}
export function localLight(eye,sky,fog,overcast){
  if(max(abs(eye.x),abs(eye.z))<760)return
  const w=climateAt(eye.x,eye.z)
  const shade=(c,i)=>{
    let r=1,g=1,b=1
    for(let j=0;j<8;j++){
      const p=colours[j],a=w[j]*(1-.53*overcast)
      r+=a*(p[i]-1);g+=a*(p[i+1]-1);b+=a*(p[i+2]-1)
    }
    c.r*=r;c.g*=g;c.b*=b
  }
  shade(sky.zenith.value,0);shade(sky.horizon.value,0)
  shade(sky.sunTint.value,3);shade(fog.mistTint.value,6)
}
export function localFog(density,eye){
  if(max(abs(eye.x),abs(eye.z))<760)return
  const w=climateAt(eye.x,eye.z)
  for(let i=0;i<8;i++){
    density.z+=w[i]*colours[i][9]
    density.x+=w[i]*colours[i][10]
  }
}
export const climateGLSL=`
void basins(vec2 xy,out vec4 east,out vec4 west){
  float rim=smoothstep(760.,911.,max(abs(xy.x),abs(xy.y)));
  east=vec4(0.);west=vec4(0.);
  if(rim<.001)return;
  ${passes.map(p=>(p.i<4?'east':'west')+'['+(p.i%4)+']=1.-smoothstep(330.,1120.,distance(xy,vec2('+p.x.toFixed(1)+','+p.z.toFixed(1)+')));').join('\n')}
  east*=east;west*=west;
  float k=rim/max(.021,dot(east+west,vec4(1.)));
  east*=k;west*=k;
}
vec3 crown(vec3 c,vec2 xy,float seed){
  if(max(abs(xy.x),abs(xy.y))<760.)return c;
  vec4 e,w;basins(xy,e,w);
  float light=dot(c,vec3(.24,.65,.11));
  vec3 amber=mix(vec3(1.52,.51,.095),vec3(2.05,1.39,.24),fract(seed*5.));
  vec3 autumn=mix(vec3(.62,1.,.27),vec3(2.31,.71,.13),smoothstep(.17,.84,fract(seed*9.)));
  return c+e.x*(light*vec3(.82,1.25,1.36)+vec3(.045,.055,.068)-c)
    +e.y*(light*amber-c)*.94+e.z*c*vec3(-.22,.25,.64)+e.w*c*vec3(.14,.34,.11)
    +w.x*c*vec3(.19,-.1,.91)+w.y*c*vec3(-.54,-.39,-.09)
    +w.z*c*vec3(-.28,.32,.3)+w.w*(light*autumn-c)*.90;
}`
export const groundGLSL=`
  if(max(abs(p.x),abs(p.y))>760.){
    vec4 e,v;basins(p,e,v);
    float grain=vnoise(p*4.25);
    float minerals=.39*macro+.37*n2+.15*n3+.09*grain;
    float lum=dot(landC,vec3(.26,.62,.12));
    float raw=(1.-.8*pave)*(1.-.55*path);
    // Frost in hollows and on upward-facing shelves. Exposed rock stays blue.
    float drift=smoothstep(.28,.57,minerals+.14*clamp((vWorld.y-35.)/35.,0.,1.)-.58*slope-.20*path);
    float frost=e.x*drift*(1.-.85*pave)*smoothstep(1.,24.,vWorld.y);
    landC=mix(landC,lum*vec3(.75,1.03,1.36),e.x*.94);
    landC=mix(landC,vec3(.56,.71,.86)*(.67+.49*grain+lum*.42),frost);
    // Cross-bedded sandstone and drifts of ochre talus.
    float strata=.5+.5*sin(vWorld.y*4.3+macro*24.+n1*3.+.52*n3);
    landC=mix(landC,lum*mix(vec3(1.55,.51,.28),vec3(2.06,1.19,.57),.52*strata+minerals*.5),e.y);
    vec3 salt=vec3(.80,.69,.44)*(.53+.4*minerals+.23*grain);
    float beach=raw*(1.-smoothstep(1.,14.,vWorld.y))*(1.-.57*rock);
    landC=mix(landC,salt,e.w*beach);
    // Moss and leaf litter gather away from the paving, interrupted by seams.
    float bank=smoothstep(.29,.64,minerals+.16*m.a)*raw;
    float moss=bank*(e.z*.78+v.z*.94+v.y*.6);
    landC*=vec3(1.)+e.z*vec3(-.26,.18,.27)+v.x*vec3(-.04,-.06,.35)
      +v.y*vec3(-.47,-.41,-.23)+v.z*vec3(-.26,.21,-.01)+v.w*vec3(.36,-.03,-.28);
    landC=mix(landC,vec3(.38,1.24,.42)*(lum+.033),moss);
    float litterBed=v.w*raw*smoothstep(.43,.7,minerals+.11*grain);
    landC=mix(landC,vec3(1.97,.69,.09)*(lum+.04),litterBed);
    float seep=(e.z*.7+v.y+v.z*.7+v.x*.47)*smoothstep(.38,.68,n2*.58+n3*.32+.1*grain);
    landRough=mix(landRough,.28,seep*.8);
    ns.xy*=1.-frost*.56;
    ns.xy+=(vec2(grain,n3)-.5)*(.06+.26*moss+.18*litterBed)*(1.-smoothstep(16.,56.,dist));
  }`
export const waterGLSL=`
  if(max(abs(w.x),abs(w.z))>760.){
    vec4 east,west;basins(w.xz,east,west);
    vec3 clear=vec3(.67,.24,.19);
    absorb=mix(absorb,clear,east.x+east.w+east.z*.74+west.z*.48);
    absorb+=west.y*vec3(.57,.47,.63)+east.y*vec3(-.11,.1,.31);
    vec3 radiance=amb*1.42+sunTint*lit*.35*day;
    murk+=radiance*(east.x*vec3(.004,.04,.08)+east.z*vec3(.0,.093,.076)+east.w*vec3(.006,.168,.197)
        +west.x*vec3(.023,.005,.055)+west.z*vec3(.0,.045,.03)+east.y*vec3(.068,.014,.0));
    murk*=1.-west.y*.63;
    cover*=1.-.92*(east.w+east.x);
    float sparks=smoothstep(.81,.935,vnoise(w.xz*3.+time*.26));
    murk+=west.x*skyMood.x*vec3(.09,.52,.47)*sparks;
  }`
