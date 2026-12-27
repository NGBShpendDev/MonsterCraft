// The same cloud coordinates drive the dome, the light on the world and
// off-screen water reflections. One sky unit spans a 200 metre cloud deck.
export const daylight=`
vec2 deck(vec2 p,float t){return p/200.+t*vec2(.0042,.0016);}
float cloudMass(vec2 q){return .67*vnoise(q)+.33*vnoise(q*2.14+5.);}
float shadowCover(vec2 q){return smoothstep(.44,.74,cloudMass(q));}
vec3 moonFace(vec3 ray){
  float m=max(dot(ray,moonDir),0.);
  float lit=.5+.5*cos(lunar);
  vec3 glow=vec3(.38,.60,1.)*(.04*pow(m,17.)+.19*pow(m,150.))*(.35+.65*lit);
  if(m<.9989)return glow;
  vec3 axis=normalize(cross(moonDir,vec3(0.,1.,0.)));
  vec2 xy=vec2(dot(ray,axis),dot(ray,cross(axis,moonDir)))/.037;
  float r=length(xy),z=sqrt(max(0.,1.-r*r));
  float terminator=smoothstep(-.09,.16,dot(vec2(xy.x,z),vec2(sin(lunar),cos(lunar))));
  float basalt=vfbm(xy*3.+.3)+.17*vnoise(xy*16.);
  vec3 rock=mix(vec3(.56,.68,.85),vec3(1.,.96,.85),smoothstep(.33,.76,basalt));
  return glow+rock*(.092+terminator*(1.35+1.1*z))*(1.-smoothstep(.94,1.04,r));
}
vec3 rainBow(vec3 ray){
  // The primary bow is centred opposite the sun, just above a clearing shower.
  float damp=wetGround*(1.-skyMood.z)*smoothstep(.03,.18,sunDir.y);
  if(damp<.015)return vec3(0.);
  float angle=dot(ray,-sunDir);
  vec3 offset=(vec3(.738,.751,.764)-angle)*90.;
  return exp(-offset*offset)*vec3(.44,.34,.32)*damp*smoothstep(.01,.18,ray.y);
}
`

// Half-resolution horizon search packs diffuse bounce into the spare RGB
// channels. At low settings only two directions and two steps are needed.
export const contacts=`
uniform sampler2D depth,source;
vec3 pos(vec2 u){return ray(u)*metres(texture2D(depth,u).r);}
void main(){
  float d=texture2D(depth,v).r,zz=metres(d);
  if(zz>90.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 p=ray(v)*zz;
  vec2 delta=px*.5;
  vec3 a=pos(v+vec2(delta.x,0.))-p,b=p-pos(v-vec2(delta.x,0.));
  vec3 c=pos(v+vec2(0.,delta.y))-p,e=p-pos(v-vec2(0.,delta.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
  float radius=min(.24,1.15/(zz*tangent.y*2.)),bias=.048+zz*.0035;
  float j=ign(gl_FragCoord.xy),k=ign(gl_FragCoord.yx+17.),sum=0.;
  vec3 bleed=vec3(0.);
  int dirs=detail<.5?2:3,steps=detail<.5?2:detail<2.5?3:4;
  for(int s=0;s<dirs;s++){
    float t=(float(s)+j)*3.14159/float(dirs);
    vec2 dir=vec2(cos(t),sin(t))*vec2(px.x/px.y,1.);
    for(int side=-1;side<=1;side+=2){
      float peak=0.;vec2 pick=v;
      for(int i=1;i<=steps;i++){
        float f=(float(i)-.68+k*.7)/float(steps);
        vec2 uv=v+dir*float(side)*radius*f*f;
        vec3 q=pos(uv)-p;float l=max(.0001,length(q));
        float h=(dot(n,q)/l-bias)*(1.-smoothstep(.3,1.7,l));
        if(h>peak){peak=h;pick=uv;}
      }
      sum+=peak;
      if(peak>.02&&detail>1.5&&zz<24.)
        bleed+=min(texture2D(source,pick).rgb,vec3(1.9))*peak;
    }
  }
  float occ=sum/(2.*float(dirs))*(1.-smoothstep(45.,90.,zz));
  gl_FragColor=vec4(bleed*.23*(1.-smoothstep(16.,24.,zz)),clamp(1.-occ*1.52,.12,1.));
}`

export const composite=`
uniform sampler2D colour,depth,ao;
void main(){
  float d=texture2D(depth,v).r;
  vec3 c=texture2D(colour,v).rgb;
  if(d<.99999){
    vec4 indirect=texture2D(ao,v);
    float l=dot(c,vec3(.3,.6,.1));
    float a=mix(indirect.a,1.,.42*smoothstep(.5,2.4,l));
    c*=mix(vec3(.06,.085,.13),vec3(1.),a);
    c+=indirect.rgb*min(vec3(.27),.065+sqrt(max(c,vec3(0.)))*.44);
    if(sunDir.y>.04&&detail>.5){
      vec3 w=camPos+mat3(camWorld)*ray(v)*metres(d);
      vec2 q=deck(w.xz,time)+sunDir.xz*.62*max(0.,1.-w.y/124.)/(sunDir.y+.11);
      float cover=shadowCover(q)*smoothstep(.04,.27,sunDir.y)*(1.-skyMood.z);
      c*=1.-vec3(.29,.24,.155)*cover*smoothstep(.015,.34,l)*(1.-smoothstep(1.,3.,l));
    }
  }
  gl_FragColor=vec4(min(c,vec3(60.)),1.);gl_FragDepth=d;
}`

// Integrate coloured lantern light along the visible ray only. The closest
// point is clipped to the scene depth so walls and roofs can cut the glow.
export const airLight=`
uniform vec4 lamps[6];uniform vec3 lampRGB[6];
vec3 pools(vec3 dir,float dist){
  vec3 c=vec3(0.);
  if(detail<.5||skyMood.x+skyMood.y<.02)return c;
  for(int i=0;i<6;i++){
    vec3 rel=lamps[i].xyz-camPos;float along=dot(dir,rel);
    if(along<0.||along>dist+2.5||lamps[i].w<.1)continue;
    vec3 delta=rel-along*dir;
    float r2=dot(delta,delta);
    if(r2>9.)continue;
    float cut=smoothstep(-2.5,.35,dist-along);
    float strength=.024*exp(-r2*.65)*cut+.075*exp(-r2*8.)*smoothstep(-.3,0.,dist-along);
    c+=lampRGB[i]*strength*lamps[i].w/(1.+along*.08);
  }
  return c*(skyMood.x+skyMood.y*.5);
}
vec3 shafts(float mu,float jitter){
  if(detail<1.5||mu<.77||sunDir.y<.005||skyMood.z>.86)return vec3(0.);
  vec3 light=sunDir*mat3(camWorld);
  if(light.z>-.2)return vec3(0.);
  vec2 centre=.5-.5*light.xy/(light.z*tangent);
  float rays=0.;
  for(int i=0;i<9;i++){
    float k=(float(i)+jitter)/9.;
    vec2 p=mix(v,centre,k*.87);
    if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))break;
    rays+=step(.99999,texture2D(depth,p).r)*(1.-.56*k);
  }
  float cloud=shadowCover(deck(camPos.xz,time)+sunDir.xz*.62/(sunDir.y+.11));
  return sunTint*.019*rays*smoothstep(.77,.995,mu)*(1.-cloud*.9)*(1.-skyMood.z);
}
`
