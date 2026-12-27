// Swamp water: refraction, screen space reflection, duckweed and ripples.
import {climateGLSL,waterGLSL} from './climate.js'
import * as T from 'three'
import {sky,skyGLSL,noiseGLSL} from './gfx.js'
import {heightGLSL,land} from './terrain.js'
import {daylight} from './daylight.js'
import {wakes} from './harbor.js'
import {half,size} from './layout.js'
export async function createWater(gfx){
  const rings=64,seg=96,pos=[],idx=[]
  for(let i=0;i<=rings;i++){const r=i===0?0:.8*Math.pow(1.128,i)+i*.35;for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2;pos.push(Math.cos(a)*r,0,Math.sin(a)*r)}}
  for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;idx.push(a,a+1,b,b,a+1,b+1)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx)
  const nm=await new T.TextureLoader().loadAsync('./textures/water_n.webp');nm.wrapS=nm.wrapT=T.RepeatWrapping;nm.anisotropy=8
  const ripples=Array.from({length:10},()=>new T.Vector4(0,0,-99,0))
  const u={...sky,...land,wakes,...gfx.view,normals:{value:nm},scene:{value:gfx.main.texture},depth:{value:gfx.main.depthTexture},shadow:{value:null},shadowM:{value:new T.Matrix4()},ripples:{value:ripples},rain:{value:0},proj:{value:gfx.camera.projectionMatrix},viewM:{value:gfx.camera.matrixWorldInverse},sunPower:{value:1},res:{value:new T.Vector2()}}
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:skyGLSL+noiseGLSL+daylight+heightGLSL+climateGLSL+`
    uniform vec4 wakes[4];varying vec3 w;uniform sampler2D normals,scene,depth,maskMap;uniform highp sampler2DShadow shadow;uniform mat4 shadowM,proj,viewM;uniform vec3 camPos;uniform float cameraNear,cameraFar,time,rain,sunPower;uniform vec4 ripples[10];uniform vec2 res;
    float metres(float d){return cameraNear*cameraFar/(cameraFar-d*(cameraFar-cameraNear));}
    vec2 tapN(vec2 p){return texture2D(normals,p).xy*2.-1.;}
    void main(){
      vec2 suv=gl_FragCoord.xy/res;float dist=distance(w,camPos);vec3 V=normalize(w-camPos);bool under=camPos.y<0.;
      float bed=ground(w.xz),deep=max(0.,-bed);float open=smoothstep(.6,3.5,deep);
      float sea=smoothstep(${(half*.86).toFixed(1)},${(half*1.05).toFixed(1)},max(abs(w.x),abs(w.z)));
      vec2 flow=vec2(.018,.011)*time;float amp=mix(.10,.30,open)+.5*sea;amp*=mix(1.,.35,smoothstep(20.,160.,dist)*(1.-sea));
      vec2 n=(tapN(w.xz*.085+flow)+tapN(w.xz*.21-flow.yx*1.7)*.8+tapN(w.xz*.63+flow*2.6)*.5)*amp*.42;
      float stirring=0.;
      for(int i=0;i<10;i++){vec4 r=ripples[i];float age=time-r.z;if(age<0.||age>2.6)continue;vec2 d=w.xz-r.xy;float l=length(d)+1e-3,f=age*1.9,k=exp(-pow((l-f)*2.6,2.))*exp(-age*1.7)*r.w;n+=d/l*sin((l-f)*13.)*k*.42;stirring+=k;}
      if(rain>.02&&dist<34.){vec2 g=w.xz*2.7;for(int k=0;k<2;k++){vec2 id=floor(g);float h=hash12(id+float(k)*17.),t=fract(time*1.3+h*9.);vec2 d=fract(g)-.5-.3*(vec2(hash12(id+3.),hash12(id+8.))-.5);float l=length(d)+1e-3;n+=d/l*sin((l-t*.5)*42.)*smoothstep(.09,0.,abs(l-t*.5))*(1.-t)*step(h,rain)*.5;g=g*1.31+5.2;}}
      float wake=0.;
      if(abs(length(w.xz)-137.)<18.){
        for(int j=0;j<4;j++){
          vec4 boat=wakes[j];vec2 delta=w.xz-boat.xy;
          vec2 side=vec2(boat.w,-boat.z);
          float aft=-dot(delta,boat.zw),beam=dot(delta,side);
          if(aft< -3.||aft>16.||abs(beam)>7.)continue;
          float wave=abs(beam)-.34*(aft+3.2);
          float strength=(1.-smoothstep(3.,16.,aft))*exp(-abs(wave)*2.4);
          n+=side*(.17*sign(beam)*sin(wave*10.)*strength);
          wake+=strength*(.55+.4*vnoise(w.xz*8.+time*1.7));
        }
      }
      // Shallow wave fronts break along contours of the actual bank.
      float swash=0.,lip=0.;
      if(deep<1.1&&dist<54.){
        vec2 bank=vec2(ground(w.xz+vec2(.22,0.)),ground(w.xz+vec2(0.,.22)))-bed;
        float phase=deep*14.+time*1.85+2.6*vnoise(w.xz*.47);
        float shore=(1.-smoothstep(.08,.83,deep))*smoothstep(.004,.075,length(bank));
        swash=smoothstep(.30,.97,cos(phase))*shore*(1.-smoothstep(26.,54.,dist));
        lip=swash*smoothstep(.24,.81,vnoise(w.xz*5.8+time*.18));
        n+=bank/max(.001,length(bank))*.072*swash;
      }
      vec3 N=normalize(vec3(n.x,1.,n.y));
      // Duckweed gathers in still, shallow bays.
      vec2 wp=w.xz+n*.12;float still=(1.-open)*(1.-sea)*texture2D(maskMap,(w.xz+${half.toFixed(1)})/${size.toFixed(1)}).g;
      float cl=vfbm(wp*.085+3.)+.33*vfbm(wp*.7);float weed=smoothstep(.70,.80,cl)*smoothstep(.25,.7,still)*smoothstep(.02,.12,deep);
      // Three loose sheets of leaves of mixed size, so no grid shows.
      float lh=0.,leaf=0.;for(int k=0;k<3;k++){float fk=float(k),an=fk*1.9+.6;mat2 r=mat2(cos(an),sin(an),-sin(an),cos(an));vec2 lc=r*wp*(17.+fk*7.3)+vec2(vnoise(wp*2.3+fk*5.),vnoise(wp*2.3+9.+fk))*3.2;vec2 li=floor(lc)+fk*37.;float h1=hash12(li),h2=hash12(li+4.7),h3=hash12(li+11.3);
        float rad=.20+.27*h3;float m=smoothstep(rad,rad-.09,length(fract(lc)-.5-(.5-rad)*1.5*(vec2(h1,h2)-.5)))*step(.16,h2);if(m>leaf){leaf=m;lh=h1;}}
      leaf=mix(leaf,.8,smoothstep(5.,18.,dist));
      weed*=mix(smoothstep(.1,.55,weed+lh*.5),1.,smoothstep(6.,30.,dist));float cover=weed*leaf;
      float nv=max(0.,dot(-V,N));float fres=.02+.98*pow(1.-nv,5.);
      float d0=metres(texture2D(depth,suv).r),dw=metres(gl_FragCoord.z);float thick=max(0.,d0-dw);
      vec2 off=N.xz*vec2(.06,.09)*min(1.,thick*.8)/(1.+dw*.06);vec2 ruv=clamp(suv+off,vec2(.002),vec2(.998));float d1=metres(texture2D(depth,ruv).r);if(d1<dw){ruv=suv;d1=d0;}
      float path=max(0.,d1-dw);
      vec3 bedC=texture2D(scene,ruv).rgb;
      vec4 sc=shadowM*vec4(w,1.);float lit=1.;vec2 e=abs(sc.xy-.5);if(max(e.x,e.y)<.49)lit=texture(shadow,vec3(sc.xy,sc.z-.0008));
      float day=clamp(sunPower/5.4,0.,1.2);
      vec3 amb=mix(horizon,zenith,.5)*(.55+.45*day);
      float canal=1.-smoothstep(109.,142.,length(w.xz));
      canal=max(canal,1.-smoothstep(138.,158.,length(w.xz)));cover*=1.-canal*.95;
      vec3 absorb=mix(vec3(.95,.62,.92),vec3(.62,.30,.27),max(open*.6,sea));
      vec3 murk=mix(vec3(.040,.052,.020),vec3(.012,.050,.052),max(open*.55,sea))*(amb*1.5+sunTint*lit*.34*day);
      absorb=mix(absorb,vec3(1.06,.43,.39),canal);
      murk=mix(murk,vec3(.009,.057,.063)*(amb*1.42+sunTint*lit*.35*day),canal);
      ${waterGLSL}
      vec3 col;
      if(under){
        // Above the critical angle the underside reflects the bed. The
        // refracted sky is only visible through the moving window overhead.
        vec3 exitRay=refract(V,-N,1.33);
        float windowLight=smoothstep(.62,.78,dot(V,N));
        vec3 canopy=skyBase(normalize(exitRay+vec3(0.,.001,0.)));
        vec3 reflection=mix(bedC*vec3(.22,.42,.42),vec3(.015,.07,.056),.53);
        col=mix(reflection,canopy*vec3(.46,.71,.62),windowLight);
        gl_FragColor=vec4(col,1.);return;
      }
      // Refracted caustics move over submerged stone and sand, fading in deep water.
      if(path<7. && day>.03 && lit>.01){
        vec2 floorUV=(w.xz+V.xz*path*.61+N.xz*.19)*3.74;
        vec2 flow=sin(floorUV.yx*1.7+time*.83)+.46*sin(floorUV*.93-time*.56);
        vec2 net=sin(floorUV+flow*.79);
        float web=1.-smoothstep(.025,.22,abs(net.x+net.y));
        bedC+=vec3(.081,.202,.171)*web*day*lit*(1.-cover)*smoothstep(.12,.64,path)*(1.-smoothstep(2.5,7.,path));
      }
      vec3 tr=exp(-absorb*path*1.15);col=bedC*tr+murk*(1.-tr);
      // Reflection: march the depth buffer, then fall back to sky and tree line.
      vec3 R=reflect(V,normalize(mix(vec3(0.,1.,0.),N,mix(1.,.45,smoothstep(8.,60.,dist)))));R.y=max(R.y,.015);R=normalize(R);
      vec3 rs=skyBase(R);
      if(detail>.5){
        vec2 q=deck(w.xz,time)+R.xz*.62/(.11+R.y);
        float cloud=shadowCover(q)*smoothstep(.02,.21,R.y);
        rs=mix(rs,horizon*(.89-.34*skyMood.z)+sunTint*.08,cloud*.65);
        rs+=rainBow(R)*.52;
      }
      float line=smoothstep(.30,.05,R.y+.10*vnoise(R.xz*9.));rs=mix(rs,nadir*.9+horizon*.10,line*(1.-sea)*.8);
      vec3 vp=(viewM*vec4(w,1.)).xyz,vr=(viewM*vec4(R,0.)).xyz;float jit=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float t=.25+dw*.012,st=t;float hit=0.;vec2 huv;
      int limit=detail<.5?8:detail<1.5?14:detail<2.5?20:26;
      if(dist<180.&&cover<.96)for(int i=0;i<limit;i++){st*=detail<1.5?1.42:1.22;t+=st*(i==0?jit:1.);vec3 q=vp+vr*t;if(q.z>-cameraNear)break;vec4 c=proj*vec4(q,1.);vec2 uv=c.xy/c.w*.5+.5;if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)break;
        float z=metres(texture2D(depth,uv).r);float dz=-q.z-z;if(dz>0.&&dz<st*1.7+.35){float a=t-st,b=t;for(int k=0;k<(detail<1.5?2:4);k++){float m=(a+b)*.5;vec3 q2=vp+vr*m;vec4 c2=proj*vec4(q2,1.);uv=c2.xy/c2.w*.5+.5;if(-q2.z>metres(texture2D(depth,uv).r))b=m;else a=m;}
          huv=uv;vec2 ed=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(1.),vec2(.91),uv);hit=ed.x*ed.y;break;}}
      if(hit>0.)rs=mix(rs,min(texture2D(scene,huv).rgb,vec3(5.)),hit);
      col=mix(col,rs,mix(fres,.16+.84*fres,canal)*(1.-cover*.93));
      vec3 H=normalize(sunDir-V);float sp=pow(max(0.,dot(N,H)),mix(420.,140.,open));col+=sunTint*sp*sunPower*3.2*lit*(1.-cover)*step(0.,sunDir.y);
      if(skyMood.x>.02){
        // Broken lunar track stretches toward the camera at grazing angles.
        float phase=.15+.85*(.5+.5*cos(lunar));
        float moon=max(0.,dot(N,normalize(moonDir-V)));
        float silver=pow(moon,470.)+.16*pow(moon,56.);
        col+=vec3(.74,1.22,1.86)*silver*phase*lit*(1.-cover)*skyMood.x*(1.-skyMood.z);
        // Disturbed plankton follows boat wakes, landings and swimming strokes.
        float churn=wake*.87+stirring+.2*lip;
        if(churn>.015&&dist<48.){
          float cells=vnoise(w.xz*21.+flow*3.);
          churn*=.22+.67*smoothstep(.22,.77,cells);
          vec3 light=mix(vec3(.006,.24,.26),vec3(.1,1.1,.75),smoothstep(.55,.85,cells));
          col+=light*churn*smoothstep(.015,.21,churn)*skyMood.x*(1.-smoothstep(17.,48.,dist))*(1.-.75*cover);
        }
      }
      if(cover>.003){vec3 wc=mix(vec3(.045,.078,.016),vec3(.085,.115,.028),lh)*mix(.55,1.2,vfbm(w.xz*.6));vec3 wl=wc*(amb*2.1+sunTint*lit*sunPower*.36*max(.15,sunDir.y+.2));col=mix(col,wl,cover*.94);}
      col=mix(col,(amb+sunTint*lit*.38*day)*.76,clamp(wake,0.,.82));
      float foam=smoothstep(.16,.0,path)*(.35+.65*sea);foam*=smoothstep(.35,.75,vnoise(w.xz*5.+time*.3)+.25);col=mix(col,(amb*.9+sunTint*lit*.4*day)*.55,min(.85,foam*.45+lip*.53*(1.-cover)));
      gl_FragColor=vec4(col,1.);
    }`})
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=-10;gfx.overlay.add(mesh)
  let slot=0
  return {mesh,uniforms:u,ripple(x,z,power=1){ripples[slot].set(x,z,sky.time.value,power);slot=(slot+1)%10},
    update(cam,rain){mesh.position.set(Math.round(cam.x),0,Math.round(cam.z));u.rain.value=rain;u.shadow.value=gfx.suns[1].shadow.map?.depthTexture??null;u.shadowM.value.copy(gfx.suns[1].shadow.matrix);u.sunPower.value=gfx.suns[0].intensity;u.res.value.set(gfx.size[0],gfx.size[1]);mesh.visible=!!u.shadow.value}}
}
