// Renderer, cascaded sun shadows, sky, and the HDR frame: opaque world, contact
// shading, water and effects, volumetric haze, bloom, adaptation and grade.
import {localLight,localFog} from './climate.js'
import {phone,defaultQuality,pixels,shadow,fitFrame} from './phone-profile.js'
import * as T from 'three'
import {daylight,contacts,composite,airLight} from './daylight.js'
const {min,max,exp}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
// One sun, three nested shadow boxes. Lights 1 and 2 exist only for their maps.
const chunk=T.ShaderChunk
{
  const src=chunk.lights_fragment_begin,a=src.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),b=src.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )')
  chunk.lights_fragment_begin=src.slice(0,a)+`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  float sunVisible=1.;
  getDirectionalLightInfo(directionalLights[0],directLight);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
    if(receiveShadow)sunVisible=cascades();
  #endif
  vec3 sunColor=directLight.color,sunDirection=directLight.direction;
  directLight.color*=sunVisible;
  RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
`+src.slice(b)
  chunk.shadowmap_pars_fragment+=`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
  float cascadeAt0(){return getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);}
  float cascadeAt1(){return getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]);}
  float cascadeAt2(){return getShadow(directionalShadowMap[2],directionalLightShadows[2].shadowMapSize,1.,directionalLightShadows[2].shadowBias,directionalLightShadows[2].shadowRadius,vDirectionalShadowCoord[2]);}
  float edgeOf(vec4 c){vec2 q=abs(c.xy/c.w-.5);return max(q.x,q.y);}
  float cascades(){
    float a=edgeOf(vDirectionalShadowCoord[0]),b=edgeOf(vDirectionalShadowCoord[1]),c=edgeOf(vDirectionalShadowCoord[2]);
    if(a<.44)return cascadeAt0();
    if(a<.49)return mix(cascadeAt0(),cascadeAt1(),(a-.44)/.05);
    if(b<.44)return cascadeAt1();
    if(b<.49)return mix(cascadeAt1(),cascadeAt2(),(b-.44)/.05);
    if(c<.49)return mix(cascadeAt2(),1.,smoothstep(.42,.49,c));
    return 1.;
  }
#endif
`
}
export const noiseGLSL=`
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);}
float vfbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`
export const skyGLSL=`
uniform vec3 sunDir,sunTint,zenith,horizon,nadir,moonDir;uniform float lunar,detail,wetGround;uniform vec4 skyMood; // night, twilight, overcast, flash
vec3 skyBase(vec3 d){
  float y=d.y,mu=max(0.,dot(d,sunDir));
  vec3 c=mix(horizon,zenith,1.-exp(-max(0.,y)*3.1));
  c=mix(c,nadir,1.-smoothstep(-.25,.02,y));
  // The cool shadow of the horizon below the rose belt opposite sunset.
  float facing=max(0.,-dot(d,sunDir));
  float belt=skyMood.y*facing*facing;
  c=mix(c,vec3(.084,.107,.214),belt*(1.-smoothstep(.01,.16,y))*.8);
  c+=vec3(.42,.125,.17)*belt*exp(-pow(abs(y-.16)*9.,2.));
  c+=vec3(.62,.155,.024)*skyMood.y*pow(mu,3.)*exp(-abs(y-.06)*7.);
  float haze=exp(-max(0.,y)*5.);
  c+=sunTint*(.11*pow(mu,5.)+.34*pow(mu,42.)*(.4+.6*haze)+.045*haze*mu)*(1.-.8*skyMood.z);
  return c+vec3(.5,.6,.8)*skyMood.w;
}`
export const sky={
  moonDir:{value:V()},lunar:{value:0},detail:{value:2},wetGround:{value:0},
  sunDir:{value:V(0,1,0)},sunTint:{value:new T.Color()},zenith:{value:new T.Color()},horizon:{value:new T.Color()},nadir:{value:new T.Color()},skyMood:{value:new T.Vector4()},time:{value:0}
}
export const settings={quality:defaultQuality}
export function createGraphics(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=true
  renderer.toneMapping=T.NoToneMapping;renderer.info.autoReset=false;renderer.autoClear=false
  const scene=new T.Scene(),overlay=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.2,2600)
  const suns=[24,78,250].map((r,i)=>{
    const l=new T.DirectionalLight(0xffffff,1);l.castShadow=true;l.shadow.mapSize.setScalar(shadow(defaultQuality,i))
    Object.assign(l.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:[170,300,700][i]});l.shadow.camera.updateProjectionMatrix()
    l.shadow.bias=[-.00022,-.0004,-.0007][i];l.shadow.normalBias=[.028,.075,.22][i];l.shadow.radius=[1.7,1.3,1.1][i]
    l.shadow.autoUpdate=false;l.userData={r,reach:[80,150,340][i]};scene.add(l,l.target);return l
  })
  // The dome. Cloud shapes are only drawn here. Fog and water share skyBase.
  const dome=new T.Mesh(new T.SphereGeometry(2200,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:sky,
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader:skyGLSL+noiseGLSL+daylight+`varying vec3 d;uniform float time;
    void main(){
      vec3 v=normalize(d);vec3 c=skyBase(v);float night=skyMood.x;
      float mu=dot(v,sunDir);c+=sunTint*smoothstep(.99972,.99986,mu)*22.*(1.-night)*(1.-skyMood.z);
      if(v.y>.0){
        vec2 p=v.xz/(v.y+.11);
        if(night>.02){vec2 g=p*46.;vec2 id=floor(g);float h=hash12(id);vec2 o=fract(g)-.5-.35*(vec2(hash12(id+7.),hash12(id+3.))-.5);
          float s=step(.86,h)*smoothstep(.16,.0,length(o))*(.6+.4*sin(time*2.+h*90.));c+=vec3(.75,.85,1.)*s*night*night*1.1*smoothstep(.02,.25,v.y);
          float band=vfbm(p*1.4+3.)*smoothstep(.9,.0,abs(p.x*.6+p.y*.5));c+=vec3(.05,.065,.11)*band*night;}
        // High polar ribbons. Modulate their lower edge and fine rays
        // separately so the bands fold as the wind shifts.
        if(night>.1 && v.y>.08 && v.z<.35){
          float az=atan(v.x,-v.z);
          float fold=.38+.087*sin(az*5.+time*.038)+.041*sin(az*11.-time*.065);
          float h=v.y-fold;
          float rays=.5+.5*vnoise(vec2(az*116.+time*.32,h*.84));
          float arc=smoothstep(-.036,.014,h)*exp(-max(h,0.)*9.)*rays;
          c+=mix(vec3(.014,.18,.152),vec3(.115,.049,.2),smoothstep(.0,.15,h))*arc*night*(1.-skyMood.z)*(1.-smoothstep(-.35,.35,v.z));
        }
        if(night>.01)c+=moonFace(v)*night*(1.-skyMood.z);
        vec2 q=deck(cameraPosition.xz,time)+p*.62;
        float mass=cloudMass(q),warp=vnoise(q*2.9+time*.007);
        float n=.64*mass+.36*vfbm(q*3.6+warp);
        float cover=mix(.49,.25,skyMood.z),a=smoothstep(cover,cover+.24,n);
        vec3 lamp=mix(sunDir,moonDir,night);
        float lit=cloudMass(q+lamp.xz*.135);
        float edge=clamp((mass-lit)*4.2+.54+.25*(warp-.5),0.,1.);
        vec3 shade=mix(horizon*.62+zenith*.22,sunTint*.62+horizon*.55,edge)*(1.-.5*skyMood.z);
        shade+=sunTint*.6*pow(max(0.,mu),9.)*(1.-a*.7);
        // Sunlit cloud rims below wind-stretched cirrus.
        float halo=pow(max(0.,mu),5.)*(1.-night)*(1.-skyMood.z);
        float border=smoothstep(cover-.06,cover+.07,n)*(1.-smoothstep(cover+.07,cover+.2,n));
        float streak=vnoise(p*vec2(1.7,13.)+vec2(time*.009,n*4.));
        c+=horizon*.23*smoothstep(.42,.91,streak)*smoothstep(.07,.52,v.y)*(1.-night);
        c=mix(c,shade,a*smoothstep(.015,.2,v.y)*.92);
        c+=sunTint*border*halo*.66;
        c+=rainBow(v)*(1.-a*.72);
        c+=vec3(.15,.28,.48)*border*night*pow(max(0.,dot(v,moonDir)),7.)*(1.-skyMood.z);
      }
      gl_FragColor=vec4(c,1.);
    }`}))
  dome.frustumCulled=false;dome.renderOrder=1000;scene.add(dome)
  const envScene=new T.Scene();envScene.add(new T.Mesh(dome.geometry,new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:sky,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:skyGLSL+'varying vec3 d;void main(){gl_FragColor=vec4(min(skyBase(normalize(d)),vec3(6.)),1.);}'})))
  const pmrem=new T.PMREMGenerator(renderer);let env,envAt=-99
  // ---- frame targets
  const HF=T.HalfFloatType,rt=(o={})=>new T.WebGLRenderTarget(4,4,{type:HF,depthBuffer:false,...o})
  const main=rt({depthBuffer:true,samples:phone?0:2,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)})
  const wet=rt({depthBuffer:true,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)})
  const aoA=rt({type:T.UnsignedByteType}),aoB=rt({type:T.UnsignedByteType}),fogA=rt(),fogB=rt(),mips=[0,1,2,3,4,5].map(()=>rt()),ups=[0,1,2,3,4].map(()=>rt()),lum=[rt(),rt()]
  lum.forEach(l=>l.setSize(1,1))
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const view={cameraNear:{value:.2},cameraFar:{value:2600},tangent:{value:new T.Vector2()},camWorld:{value:new T.Matrix4()},camPos:{value:V()},px:{value:new T.Vector2()},time:sky.time}
  const lib=`varying vec2 v;uniform vec2 px,tangent;uniform float cameraNear,cameraFar,time;uniform mat4 camWorld;uniform vec3 camPos;
  float metres(float d){return cameraNear*cameraFar/(cameraFar-d*(cameraFar-cameraNear));}
  vec3 ray(vec2 u){return vec3((u*2.-1.)*tangent,-1.);}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  `
  function pass(frag,uniforms={},o={}){
    const m=new T.Mesh(tri,new T.ShaderMaterial({uniforms:{...view,...uniforms},depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:lib+frag,...o}))
    m.frustumCulled=false;return (target)=>{renderer.setRenderTarget(target);renderer.render(m,ortho)}
  }
  const U=t=>({value:t})
  const aoPass=pass('uniform float detail;'+contacts,{depth:U(main.depthTexture),source:U(main.texture),detail:sky.detail})
  // The colour and visibility channels use one depth-aware filter.
  const aoBlur=pass(`uniform sampler2D ao,depth;void main(){
    float z=metres(texture2D(depth,v).r),w=0.;vec4 s=vec4(0.);
    if(z>90.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 u=v+vec2(float(i),float(j))*px*1.35;
      float q=metres(texture2D(depth,u).r),k=1./(1.+abs(q-z)*14./(1.+z*.1));
      s+=texture2D(ao,u)*k;w+=k;
    }
    gl_FragColor=s/w;}`,{ao:U(aoA.texture),depth:U(main.depthTexture)})
  const copyPass=pass(skyGLSL+noiseGLSL+daylight+composite,
    {...sky,colour:U(main.texture),depth:U(main.depthTexture),ao:U(aoB.texture)},{depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth})
  // Haze that settles over water, lit through the canopy by the shadow maps.
  const fogU={lamps:U(Array.from({length:6},()=>new T.Vector4(0,0,0,0))),lampRGB:U(Array.from({length:6},()=>new T.Color())),depth:U(wet.depthTexture),shadow0:U(null),shadow1:U(null),shadow2:U(null),m0:U(new T.Matrix4()),m1:U(new T.Matrix4()),m2:U(new T.Matrix4()),density:U(new T.Vector4(.011,.12,.0022,1)),mistTint:U(new T.Color(.6,.75,.7)),...sky}
  const fogPass=pass(skyGLSL+noiseGLSL+daylight+`uniform sampler2D depth;uniform highp sampler2DShadow shadow0,shadow1,shadow2;uniform mat4 m0,m1,m2;uniform vec4 density;uniform vec3 mistTint;
    ${airLight}
    float lit(vec3 w){vec3 q=(m0*vec4(w,1.)).xyz;vec2 e=abs(q.xy-.5);if(max(e.x,e.y)<.49)return texture(shadow0,q-vec3(0.,0.,.0008));
      q=(m1*vec4(w,1.)).xyz;e=abs(q.xy-.5);if(max(e.x,e.y)<.49)return texture(shadow1,q-vec3(0.,0.,.001));
      q=(m2*vec4(w,1.)).xyz;e=abs(q.xy-.5);if(max(e.x,e.y)<.49)return texture(shadow2,q-vec3(0.,0.,.001));return 1.;}
    float fogAt(vec3 w){float low=exp(-max(0.,w.y-.6)*density.y);float n=vnoise(w.xz*.045+time*vec2(.05,.03))*vnoise(w.xz*.13-time*.04+w.y*.2);return density.z+density.x*low*(.35+2.3*n);}
    void main(){
      float d=texture2D(depth,v).r;vec3 rv=ray(v);float len=length(rv);vec3 dir=normalize(mat3(camWorld)*rv);float dist=d>=.99999?1500.:metres(d)*len;
      float mu=dot(dir,normalize(mix(sunDir,moonDir,skyMood.x))),g=.72,ph=.085+.36*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.25;
      vec3 amb=mix(skyBase(normalize(vec3(dir.x,.16,dir.z))),mistTint,.45),sunL=mix(sunTint,vec3(.20,.32,.61)*(.67+.33*cos(lunar)),skyMood.x)*(1.-.85*skyMood.z);
      float near=min(dist,132.),tr=1.;vec3 sum=vec3(0.);float j=ign(gl_FragCoord.xy),prev=0.;
      int steps=detail<.5?6:detail<1.5?9:detail<2.5?13:18;
      for(int i=0;i<steps;i++){float f=(float(i)+j)/float(steps);float t=near*f*f;float dt=t-prev;prev=t;if(dt<=0.)continue;
        vec3 w=camPos+dir*t;float k=fogAt(w),a=exp(-k*dt);sum+=tr*(1.-a)*(amb*.42+sunL*ph*1.7*lit(w));tr*=a;}
      if(dist>132.){float t=dist-132.;vec3 w=camPos+dir*132.;float dy=dir.y;float hi=density.z*.8*t;float a=density.y,hh=max(0.,w.y);float col=abs(dy)<1e-3?t*exp(-a*hh):exp(-a*hh)*(1.-exp(-min(60.,a*dy*t)))/(a*dy);
        float opt=hi+density.x*.8*clamp(col,0.,900.);if(d>=.99999)opt=min(opt,.85*exp(-max(0.,dir.y)*9.)+.02);float k=exp(-opt);sum+=tr*(1.-k)*(amb*.62+sunL*ph*.6);tr*=k;}
      sum+=pools(dir,dist)*(.45+.55*tr);
      sum+=shafts(dot(dir,sunDir),j)*smoothstep(.6,7.,dist);
      gl_FragColor=vec4(sum,tr);
    }`,fogU)
  const fogBlur=pass(`uniform sampler2D fog,depth;void main(){float z=metres(texture2D(depth,v).r);vec4 s=vec4(0.);float w=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 u=v+vec2(float(i),float(j))*px*1.65;float q=metres(texture2D(depth,u).r),k=1./(1.+abs(q-z)*3./(1.+z*.08));s+=texture2D(fog,u)*k;w+=k;}gl_FragColor=s/w;}`,{fog:U(fogA.texture),depth:U(wet.depthTexture)})
  const downU={src:U(null),step_:U(new T.Vector2()),first:U(0)}
  const down=pass(`uniform sampler2D src;uniform vec2 step_;uniform float first;void main(){vec3 s=vec3(0.);
    #define S(x,y) texture2D(src,v+vec2(x,y)*step_).rgb
    vec3 a=S(-1.,-1.),b=S(1.,-1.),c=S(-1.,1.),d=S(1.,1.),e=S(0.,0.),f=S(-2.,0.),g=S(2.,0.),h=S(0.,2.),i=S(0.,-2.);
    s=e*.2+(a+b+c+d)*.14+(f+g+h+i)*.06;if(first>.5){float l=max(s.r,max(s.g,s.b));s*=smoothstep(.95,3.2,l);s=min(s,vec3(9.));}gl_FragColor=vec4(s,1.);}`,downU)
  const upU={low:U(null),high:U(null),step_:U(new T.Vector2())}
  const up=pass(`uniform sampler2D low,high;uniform vec2 step_;void main(){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture2D(low,v+vec2(float(i),float(j))*step_).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(texture2D(high,v).rgb+s/16.*.92,1.);}`,upU)
  const lumU={src:U(wet.texture),prev:U(null),rate:U(1)}
  const meter=pass(`uniform sampler2D src,prev;uniform float rate;void main(){float s=0.,w=0.;for(int i=0;i<12;i++)for(int j=0;j<8;j++){vec2 u=(vec2(float(i),float(j))+.5)/vec2(12.,8.);float k=1.-.6*length(u-vec2(.5,.45));vec3 c=min(texture2D(src,u).rgb,vec3(8.));s+=k*log(.02+dot(c,vec3(.25,.65,.1)));w+=k;}
    float l=exp(s/w),p=texture2D(prev,vec2(.5)).r;gl_FragColor=vec4(p<=0.||p>50.?l:mix(p,l,rate));}`,lumU)
  const endU={colour:U(wet.texture),depth:U(wet.depthTexture),fog:U(fogB.texture),bloom:U(ups[0].texture),lum:U(null),grade:U(new T.Vector4(1,0,0,0)),damage:U(0),focus:U(0),underwater:U(0),res:U(new T.Vector2()),fogRes:U(new T.Vector2())}
  const finish=pass(`uniform sampler2D colour,depth,fog,bloom,lum;uniform vec4 grade;uniform float damage,focus,underwater;uniform vec2 res;
    vec3 agx(vec3 c){c=mat3(.842479,.0423283,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*c;c=clamp((log2(max(c,1e-5))+12.47393)/16.5,0.,1.);
      vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
      float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,vec3(0.)),vec3(1.32,1.31,1.33));l=pow(max(l,0.),1.32);c=l+(c-l)*1.42;
      c=mat3(1.19688,-.0528969,-.0529716,-.0980209,1.1519,-.0980435,-.0990297,-.0989612,1.15107)*c;return pow(max(vec3(0.),c),vec3(2.2));}
    uniform vec2 fogRes;
    vec4 fogTap(vec2 u,float z){vec2 g=u*fogRes-.5,i=floor(g),f=g-i;vec4 s=vec4(0.);float w=1e-5;
      for(int k=0;k<4;k++){vec2 o=vec2(float(k&1),float(k>>1)),t=(i+o+.5)/fogRes;float q=metres(texture2D(depth,t).r);vec2 b=mix(1.-f,f,o);float a=(b.x*b.y+.002)/(.02+abs(q-z)/(z*.12+.3));s+=texture2D(fog,t)*a;w+=a;}return s/w;}
    vec3 tap(vec2 u,vec4 f){return texture2D(colour,u).rgb*f.a+f.rgb;}
    void main(){
      vec2 u=v;if(underwater>.5)u+=vec2(sin(v.y*22.+time*2.),cos(v.x*19.+time*1.7))*.0028;
      vec2 o=1./res;vec4 fg=fogTap(u,metres(texture2D(depth,u).r));vec3 c=tap(u,fg);
      vec3 n=tap(u+vec2(o.x,0.),fg),s=tap(u-vec2(o.x,0.),fg),e=tap(u+vec2(0.,o.y),fg),w=tap(u-vec2(0.,o.y),fg);
      vec3 blur=(n+s+e+w)*.25;vec3 hi=max(c,max(max(n,s),max(e,w))),lo=min(c,min(min(n,s),min(e,w)));
      // Filter high contrast silhouettes along their tangent, keep material detail.
      vec3 weights=vec3(.2126,.7152,.0722);
      vec2 grad=vec2(dot(n-s,weights),dot(e-w,weights));
      float edge=smoothstep(.27,.76,length(grad)/(.04+dot(hi,weights)));
      vec2 axis=vec2(-grad.y,grad.x)/max(.001,length(grad))*o*.73;
      vec3 along=(tap(u+axis,fg)+tap(u-axis,fg))*.5;
      c=clamp(mix(c+(c-blur)*.28,along,edge*.58),lo*.94,hi*1.045);
      c+=texture2D(bloom,u).rgb*.075;
      if(underwater>.5){
        float reach=min(40.,metres(texture2D(depth,u).r));
        vec3 trans=exp(-reach*vec3(.185,.087,.074));
        vec3 viewDir=normalize(mat3(camWorld)*ray(u));
        float slant=viewDir.x+.42*viewDir.y+.19*viewDir.z;
        float light=smoothstep(-.45,.8,viewDir.y);
        float beams=pow(.5+.5*sin(slant*26.+.25*time+sin(slant*55.-time*.39)),4.);
        vec3 haze=mix(vec3(.013,.088,.10),vec3(.10,.39,.37),light);
        c=c*trans+(1.-trans)*(haze+vec3(.06,.16,.12)*beams*light)*grade.x;
      }
      float key=texture2D(lum,vec2(.5)).r;c*=grade.x*clamp(.25/(key+.045),.55,2.7);
      float vig=length((v-.5)*vec2(1.,.82));c*=1.-.62*smoothstep(.32,.86,vig);
      c=agx(c);c*=mix(vec3(.87,.91,.96),vec3(1.05,1.025,1.),smoothstep(.02,.36,dot(c,weights)));
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c,c*vec3(.90,1.02,1.03)+vec3(0.,.004,.005),1.-smoothstep(.0,.28,l));c=mix(c,c*vec3(1.05,1.01,.93),smoothstep(.25,.9,l));
      c=l+(c-l)*(1.02-.55*grade.y);float gm=max(0.,c.g-max(c.r,c.b));c-=vec3(-.10,.16,-.02)*gm;
      c=mix(c,vec3(.42,.02,.01)*(l+.12),damage*smoothstep(.22,.72,vig));
      c=pow(max(c,vec3(0.)),vec3(1./2.2));c+=(ign(gl_FragCoord.xy)-.5)*.005;
      gl_FragColor=vec4(c,1.);
    }`,endU)
  let W=0,H=0,scale=1,ema=16,frames=0,hold=0
  const css=new T.Vector2(),budget=()=>pixels(settings.quality)
  function resize(){
    css.set(max(1,innerWidth),max(1,innerHeight))
    const [w,h]=fitFrame(css.x,css.y,devicePixelRatio||1,budget(),scale)
    // Resizing the drawing buffer discards the last presented frame. Do it
    // only at the start of a draw, and only when pixel dimensions changed.
    if(w!==W||h!==H)renderer.setSize(w,h,false)
    W=w;H=h
    main.setSize(W,H);wet.setSize(W,H);const a=W>>1,b=H>>1
    aoA.setSize(a,b);aoB.setSize(a,b)
    const div=phone?[6,5,4,3][settings.quality]:[4,3,2,2][settings.quality]
    fogA.setSize(Math.ceil(W/div),Math.ceil(H/div));fogB.setSize(fogA.width,fogA.height)
    mips.forEach((m,i)=>m.setSize(max(2,a>>i),max(2,b>>i)));ups.forEach((m,i)=>m.setSize(max(2,a>>i),max(2,b>>i)))
    camera.aspect=css.x/css.y;camera.updateProjectionMatrix();endU.res.value.set(W,H);endU.fogRes.value.set(fogA.width,fogA.height)
  }
  resize()
  let pending,dirty=false
  function beginFrame(){if(dirty){resize();dirty=false}}
  addEventListener('resize',()=>{
    if(!phone){dirty=true;return}
    // Safari sends a burst of resizes as the toolbar and keyboard animate.
    clearTimeout(pending)
    const apply=()=>{
      if(css.x===innerWidth&&css.y===innerHeight)return
      dirty=true;canvas.dispatchEvent(new Event('framesize'))
    }
    if((css.x>css.y)!==(innerWidth>innerHeight))apply()
    else pending=setTimeout(apply,90)
  })
  // Hold the frame rate by trading resolution in small, rare steps.
  function pace(ms,battery=false){
    ema+=(min(80,ms)-ema)*.04;if(++frames<(phone?54:150)||frames<hold)return
    const old=scale
    if(phone){
      if(ema>(battery?39:24))scale=max(.6,scale-.1)
      else if(ema>4&&ema<(battery?34:17.8))scale=min(1,scale+.05)
    }else if(ema>20.5&&scale>.62)scale=max(.62,scale*.92);else if(ema<17.2&&scale<1&&ema>4)scale=min(1,scale*1.03)
    if(old!==scale){dirty=true;hold=frames+(scale>old?420:phone?48:90)}
  }
  const palette={zenith:[[.018,.028,.062],[.11,.13,.27],[.060,.175,.40]],horizon:[[.035,.055,.085],[.81,.265,.178],[.40,.58,.66]],nadir:[[.008,.013,.013],[.07,.055,.04],[.055,.085,.05]],sun:[[.12,.17,.29],[2.74,.78,.26],[3.3,2.85,2.1]],mist:[[.03,.05,.07],[.54,.225,.155],[.42,.55,.47]]}
  const tone=(k,n,t,o)=>{const p=palette[k];o.setRGB(...[0,1,2].map(i=>{const d=p[2][i]*(1-n)+p[0][i]*n;return d*(1-t)+p[1][i]*t}));return o}
  const moon=V(),lightDir=V(),grey=new T.Color(),state={night:0,twilight:0,overcast:0,rain:0,light:lightDir}
  // clock: 0 to 1, noon at .5
  function weather(clock,overcast,gloom,t,flash=0,day=1){
    const a=(clock-.25)*Math.PI*2,sd=sky.sunDir.value.set(Math.cos(a)*.82,Math.sin(a),-.48).normalize()
    const night=1-T.MathUtils.smoothstep(sd.y,-.12,.06),twilight=max(0,1-Math.abs(sd.y-.03)/.33)**1.35*(1-overcast*.7)*(1-night*.5)
    moon.set(-sd.x*.8,max(.35,-sd.y),.42).normalize();sky.moonDir.value.copy(moon)
    sky.lunar.value=((day-1+clock-.95)%12)*Math.PI/6
    Object.assign(state,{night,twilight,overcast});sky.skyMood.value.set(night,twilight,overcast,flash);sky.time.value=t
    for(const [k,u] of [['zenith',sky.zenith],['horizon',sky.horizon],['nadir',sky.nadir],['sun',sky.sunTint],['mist',fogU.mistTint]]){
      tone(k,night,min(1,twilight),u.value);const c=u.value,l=(c.r+c.g+c.b)/3
      if(k!=='sun')c.lerp(grey.setRGB(l*.85,l*.95,l),overcast*.75)
      if(gloom>0&&k!=='sun')c.lerp(grey.setRGB(l*.62,l*.72,l*.98),gloom*.8)
    }
    localLight(camera.position,sky,fogU,overcast)
    lightDir.copy(sd);if(night>.5){lightDir.copy(moon)}
    const fade=night>.5?T.MathUtils.smoothstep(night,.5,.95):1-T.MathUtils.smoothstep(night,.08,.5)
    const I=(night>.5?.6:5.4)*fade*(1-.86*overcast)*(1-.35*gloom)
    for(const l of suns){l.color.copy(sky.sunTint.value).multiplyScalar(.36);l.intensity=I*(night>.5?3.2:1)}
    // Hold onto the mist outside the palisade while keeping the market legible.
    const street=Math.max(0,Math.min(1,(158-Math.hypot(camera.position.x,camera.position.z))/48))
    fogU.density.value.set((1-.60*street)*(.0042+.0075*twilight+.004*night+.007*overcast)*(1+1.8*gloom),.13,(.0007+.0016*overcast)*(1+gloom),1)
    localFog(fogU.density.value,camera.position)
    scene.environmentIntensity=(.95+.35*night)*(1-.2*overcast)
    if(t-envAt>8||t<envAt||Math.abs((state.probe??-1)-night)>.28||Math.abs((state.cover??-1)-overcast)>.3){
      envAt=t;state.probe=night;state.cover=overcast
      const next=pmrem.fromScene(envScene,0,1,3000,{size:phone?64:settings.quality===3?256:128});scene.environment=next.texture;overlay.environment=next.texture;env?.dispose();env=next}
  }
  const snap=V(),fwd=V(),q=V(),lm=new T.Matrix4(),inv=new T.Matrix4();let frame=0
  function aimShadows(focus){
    camera.getWorldDirection(fwd);fwd.y=0;fwd.normalize()
    suns.forEach((l,i)=>{
      if(frame>2&&(phone?frame%[2,6,18][i]!==[0,1,3][i]:settings.quality>2?i&&frame%[1,2,9][i]:(i===0?frame%2:i===1?frame%4!==1:frame%12!==3)))return
      const r=l.userData.r,texel=2*r/l.shadow.mapSize.x
      q.copy(focus).addScaledVector(fwd,r*[.42,.5,.45][i])
      lm.lookAt(lightDir,snap.set(0,0,0),T.Object3D.DEFAULT_UP);inv.copy(lm).invert();q.applyMatrix4(inv);q.x=Math.round(q.x/texel)*texel;q.y=Math.round(q.y/texel)*texel;q.applyMatrix4(lm)
      l.target.position.copy(q);l.position.copy(q).addScaledVector(lightDir,l.userData.reach);l.target.updateMatrixWorld();l.updateMatrixWorld();l.shadow.needsUpdate=true
    });frame++
  }
  const hooks=[],wetness=sky.wetGround
  function lights(pool){
    for(let i=0;i<6;i++){
      const l=pool[i],v=fogU.lamps.value[i]
      v.copy(l.position);v.w=l.intensity
      fogU.lampRGB.value[i].copy(l.color)
    }
  }
  function render(dt,focus,fx={}){
    renderer.info.reset();camera.updateMatrixWorld();aimShadows(focus)
    renderer.setRenderTarget(main);renderer.clear();renderer.render(scene,camera)
    view.cameraNear.value=camera.near;view.cameraFar.value=camera.far;const t=Math.tan(camera.fov*Math.PI/360);view.tangent.value.set(t*camera.aspect,t)
    view.camWorld.value.copy(camera.matrixWorld);view.camPos.value.copy(camera.position)
    view.px.value.set(2/W,2/H);aoPass(aoA);aoBlur(aoB)
    copyPass(wet)
    for(const h of hooks)h(main,W,H,view)
    renderer.setRenderTarget(wet);renderer.render(overlay,camera)
    ;[['shadow0','m0'],['shadow1','m1'],['shadow2','m2']].forEach(([s,m],i)=>{fogU[s].value=suns[i].shadow.map?.depthTexture??null;fogU[m].value.copy(suns[i].shadow.matrix)})
    view.px.value.set(1/fogA.width,1/fogA.height);if(fogU.shadow0.value){fogPass(fogA);fogBlur(fogB)}
    let src=wet.texture,w=W,h=H
    const levels=phone?(settings.quality<2?3:4):settings.quality<2?4:6
    mips.forEach((m,i)=>{if(i>=levels)return;downU.src.value=src;downU.first.value=i===0?1:0;downU.step_.value.set(1/w,1/h);down(m);src=m.texture;w=m.width;h=m.height})
    let low=mips[levels-1]
    for(let i=levels-2;i>=0;i--){upU.low.value=low.texture;upU.high.value=mips[i].texture;upU.step_.value.set(1/low.width,1/low.height);up(ups[i]);low=ups[i]}
    lumU.prev.value=lum[0].texture;lumU.rate.value=1-exp(-dt*1.6);meter(lum[1]);lum.reverse();endU.lum.value=lum[0].texture
    endU.damage.value=fx.damage||0;endU.grade.value.set((1-.38*state.night)*(fx.exposure??1),fx.grey||0,0,0);endU.underwater.value=fx.underwater?1:0
    finish(null)
  }
  return {lights,wetness,renderer,scene,overlay,camera,suns,weather,render,resize,beginFrame,pace,state,view,main,hooks,get size(){return [W,H,scale]},get ms(){return ema},quality(q){
    if(!Number.isInteger(q)||q<0||q>3)q=2
    if(frame&&q===settings.quality)return
    const samples=phone?0:[0,0,2,4][q]
    if(main.samples!==samples){main.dispose();main.samples=samples}
    settings.quality=sky.detail.value=q;scale=1;envAt=-99;frame=0;for(const [i,l] of suns.entries()){const n=shadow(q,i);if(l.shadow.mapSize.x!==n){l.shadow.mapSize.setScalar(n);l.shadow.map?.dispose();l.shadow.map=null}}dirty=true}}
}
