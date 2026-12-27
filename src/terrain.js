// CDLOD terrain: instanced quarter patches displaced from the height texture.
import {climateGLSL,groundGLSL} from './climate.js'
import {phone} from './phone-profile.js'
import * as T from 'three'
import {passes} from './frontier.js'
import {size,half,villages} from './layout.js'
import {N,field,mask,changed,height} from './world.js'
import {noiseGLSL,sky} from './gfx.js'
import {groundVisibility} from './ground-visibility.js'
export const land={heightMap:{value:null},maskMap:{value:null}}
export const heightGLSL=`
uniform highp sampler2D heightMap;
float ground(vec2 p){return textureLod(heightMap,(p+${half.toFixed(1)}+.5)/${N.toFixed(1)},0.).r;}
vec3 groundNormal(vec2 p,float e){return normalize(vec3(ground(p-vec2(e,0.))-ground(p+vec2(e,0.)),2.*e,ground(p-vec2(0.,e))-ground(p+vec2(0.,e))));}
`
const loader=new T.TextureLoader()
export async function layers(url,count,srgb,renderer){
  const img=await loader.loadAsync(url),source=img.image
  // Resize each tile independently to avoid bleeding between texture layers.
  const scale=phone?Math.min(1,384/source.width):1
  const w=Math.round(source.width*scale),height=source.height/count,h=Math.round(height*scale)
  const c=new OffscreenCanvas(w,h*count),g=c.getContext('2d',{willReadFrequently:true})
  if(scale===1)g.drawImage(source,0,0)
  else for(let i=0;i<count;i++)g.drawImage(source,0,height*i,source.width,height,0,h*i,w,h)
  const t=new T.DataArrayTexture(new Uint8Array(g.getImageData(0,0,w,h*count).data.buffer),w,h,count)
  t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.anisotropy=phone?2:8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;img.dispose();return t
}
export async function createTerrain(gfx,surfaces){
  const {renderer,scene}=gfx
  renderer.getContext().getExtension('OES_texture_float_linear')
  const hm=new T.DataTexture(field,N,N,T.RedFormat,T.FloatType);hm.minFilter=hm.magFilter=T.LinearFilter;hm.needsUpdate=true
  const mm=new T.DataTexture(mask,half,half,T.RGBAFormat);mm.minFilter=mm.magFilter=T.LinearFilter;mm.needsUpdate=true
  land.heightMap.value=hm;land.maskMap.value=mm
  const {ground:ga,groundN:gn}=surfaces
  const Q=16,geo=new T.InstancedBufferGeometry(),pos=[],idx=[]
  for(let j=0;j<=Q;j++)for(let i=0;i<=Q;i++)pos.push(i,0,j)
  for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){const a=j*(Q+1)+i,b=a+1,c=a+Q+1,d=c+1;if((i+j)&1)idx.push(a,c,b,b,c,d);else idx.push(a,c,d,a,d,b)}
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx)
  const MAX=1800,patch=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4);patch.setUsage(T.DynamicDrawUsage);geo.setAttribute('patch_',patch)
  const eye={value:new T.Vector3()},leaf=32,LEVELS=5,range=Array.from({length:LEVELS},(_,l)=>leaf*2**l*2.6)
  const vertex=`uniform vec3 eye;attribute vec4 patch_;varying vec3 vWorld;${heightGLSL}
    vec3 landVertex(){float s=patch_.z;vec2 g=position.xz;vec2 w=patch_.xy+g*s;float d=distance(vec3(w.x,ground(w),w.y),eye);
      float k=smoothstep(.72,.96,d/patch_.w);w-=fract(g*.5)*2.*s*k;return vec3(w.x,ground(w),w.y);}`
  // Two channels hold wide pools of light and reflected lantern cores.
  // Baking the stationary street lights avoids a shader loop over the whole city.
  const lamps={value:null}
  function lightStreets(points){
    const size=1024,data=new Uint8Array(size*size*2)
    for(const {x,z,y,p} of points){
      if(Math.hypot(x,z)>117||y<2.3)continue
      const u=x*4+size/2,v=z*4+size/2,h=Math.min(5,y-1.72),power=(p||7)/12
      for(let j=Math.floor(v)-24;j<=v+24;j++)for(let i=Math.floor(u)-24;i<=u+24;i++){
        const d=((i+.5-u)**2+(j+.5-v)**2)/16,k=(j*size+i)*2
        data[k]=Math.min(255,data[k]+160*power*Math.exp(-d/(h*2.2)))
        data[k+1]=Math.min(255,data[k+1]+255*power*Math.exp(-d/.23))
      }
    }
    const t=new T.DataTexture(data,size,size,T.RGFormat)
    t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;lamps.value=t
  }
  const mat=new T.MeshStandardMaterial({roughness:1,metalness:0})
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,land,{eye,streetMap:lamps,mood:sky.skyMood,ga:{value:ga},gn:{value:gn},time:sky.time,wetness:gfx.wetness})
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vertex)
      .replace('#include <beginnormal_vertex>','vec3 lv=landVertex();vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>','vec3 transformed=lv;vWorld=lv;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vWorld;uniform vec3 eye;uniform sampler2D maskMap,streetMap;uniform vec4 mood;uniform highp sampler2DArray ga,gn;uniform float time,wetness;${heightGLSL}${noiseGLSL}
      ${climateGLSL}
      vec4 lA[5];vec3 landN;float landRough,landAO;vec3 landC,lantern;
      void taps(vec2 uv,float layer,float blend,out vec3 c,out vec3 n){
        vec2 u2=mat2(.8,.6,-.6,.8)*uv*.83+.37;c=mix(texture(ga,vec3(uv,layer)).rgb,texture(ga,vec3(u2,layer)).rgb,blend);
        vec3 a=texture(gn,vec3(uv,layer)).xyz,b=texture(gn,vec3(u2,layer)).xyz;b.xy=(b.xy*2.-1.)*mat2(.8,.6,-.6,.8);a.xy=a.xy*2.-1.;n=mix(a,b,blend);
      }
      // Worn setts laid in rings round each market. x,y: slope along and across the ring. z: stone height. w: stone tone.
      vec4 setts(vec2 q,float s){float r=length(q),row=floor(r/s),mid=(row+.5)*s,n=max(6.,floor(6.2832*mid/(s*1.45))),a=(atan(q.y,q.x)/6.2832+.5)*n+mod(row,2.)*.5+vnoise(vec2(row*7.3,1.))*2.,c=mod(floor(a),n);
        vec2 id=vec2(row,c),j=vec2(vnoise(id*3.7+.5),vnoise(id*5.1+20.))-.5;vec2 u=vec2(fract(r/s),fract(a))*2.-1.+j*.063;
        // Rounded corners and irregular cuts at two different scales.
        float grit=vnoise(q*29.)-.5;
        vec2 e=abs(u)+.052*grit+.075*(vnoise(q*7.8)-.5);
        float d=length(max(e-.76,0.))+.76;
        float lip=smoothstep(.77,.97,d);
        vec2 g=sign(u)*max(e-.76,0.)*4.5;
        vec2 er=q/max(r,.01),et=vec2(-er.y,er.x);
        vec2 sl=(er*g.x+et*g.y*.76)*lip+j*.145;
        return vec4(sl,1.-smoothstep(.86,1.01,d),vnoise(id*9.1+3.));}
      void shadeLand(){
        lantern=vec3(0.);vec2 p=vWorld.xz;vec4 m=texture2D(maskMap,(p+${half.toFixed(1)})/${size.toFixed(1)});float dist=distance(vWorld,eye);
        vec3 N=groundNormal(p,.9);float slope=1.-N.y;
        float n1=vnoise(p*.071),n2=vnoise(p*.31+9.),n3=vnoise(p*1.3);
        float blend=smoothstep(.35,.65,vnoise(p*.17+31.));
        float w[5];
        float path=smoothstep(.25,.7,m.r+(n3-.5)*.35);
        float wet=clamp(m.g*1.1-.18+(n2-.5)*.7,0.,1.)*smoothstep(3.4,.5,vWorld.y);
        wet=max(wet,smoothstep(.75,.05,vWorld.y));
        float rock=max(smoothstep(.17,.33,slope+(n2-.5)*.1),smoothstep(.25,.8,m.b+(n1-.5)*.7));
        float litter=smoothstep(.36,.66,n1*.55+n2*.35+m.a*.22);
        w[3]=rock;w[4]=path*(1.-rock);float r=(1.-rock)*(1.-path);w[2]=r*wet;r*=1.-wet;w[0]=r*litter;w[1]=r*(1.-litter);
        vec3 cs=vec3(0.),ns=vec3(0.);float hs=0.,total=0.;vec2 uv=p/2.4;
        vec3 c,n;float hb[5];float top=0.;
        vec3 C[5];vec3 NN[5];
        for(int i=0;i<5;i++){hb[i]=0.;if(w[i]<.02)continue;
          if(i==3){vec3 an=abs(N);vec2 side=an.x>an.z?vWorld.zy:vWorld.xy;vec3 c2,n2_;taps(uv*.55,3.,blend,c,n);if(slope>.12){taps(side/4.4,3.,blend,c2,n2_);float k=smoothstep(.16,.4,slope);c=mix(c,c2,k);n=mix(n,n2_,k);}}
          else taps(uv,float(i),blend,c,n);
          C[i]=c;NN[i]=n;hb[i]=w[i]+n.z*.55*min(1.,w[i]*4.);top=max(top,hb[i]);}
        for(int i=0;i<5;i++){float b=max(0.,hb[i]-top+.2);if(hb[i]<=0.||b<=0.)continue;cs+=C[i]*b;ns+=NN[i]*b;total+=b;}
        cs/=total;ns/=total;hs=ns.z;
        float far=smoothstep(12.,90.,dist);
        // Large, slow colour drift keeps the floor from reading as a tile.
        float macro=vfbm(p*.013+4.);cs*=mix(.62,1.32,macro)*mix(vec3(1.05,1.,.88),vec3(.88,1.04,.92),n1);
        cs=mix(cs,vec3(dot(cs,vec3(.3,.6,.1)))*vec3(.92,1.,.8),.12);
        float puddle=smoothstep(.62,.74,vnoise(p*.23+70.)+wetness*.2)*(1.-rock)*smoothstep(.06,.015,slope)*max(w[2],max(w[4]*.5,wetness*.7))*smoothstep(.6,.25,hs-.0);
        float shore=smoothstep(.55,-.05,vWorld.y);
        float damp_=clamp(max(max(shore,w[2]*.75),wetness*.8)+m.g*.15,0.,1.);
        cs*=mix(1.,.52,damp_);cs=mix(cs,cs*vec3(.35,.4,.3),puddle*.8);
        if(vWorld.y<0.){float depth=-vWorld.y;vec2 q=p*.55;float ca=pow(1.-abs(vnoise(q+time*.35)-vnoise(q*1.17-time*.31+5.)),9.);cs*=1.+ca*1.4*exp(-depth*.8);cs=mix(cs,vec3(.05,.07,.03),.35*smoothstep(0.,2.5,depth));}
        landC=cs;landRough=mix(mix(.93,.58,damp_)-.12*w[3]*damp_,.04,puddle);
        landAO=mix(1.,.45+.75*hs,.75*(1.-far*.6))*mix(1.,.62,m.a*smoothstep(.0,.4,1.-path));
        float s=(1.15-.75*far)*(1.-puddle);vec3 T_=normalize(vec3(N.y,-N.x,0.)),B_=cross(T_,N);
        float R=length(p),pave=0.;vec2 hub=p;float unit=.44;
        if(R<124.){float a=atan(p.y,p.x)/.785398,spoke=abs(fract(a+.5)-.5)*.785398*R;pave=smoothstep(38.5,36.5,R);
          for(int i=0;i<3;i++){float c=i==0?59.6:i==1?78.2:92.6;pave=max(pave,smoothstep(3.1,2.2,abs(R-c)));}pave=max(pave,smoothstep(2.9,2.1,spoke)*step(30.,R)*smoothstep(122.,119.,R));}
        else{${villages.map(v=>`{vec2 q=p-vec2(${v.x.toFixed(1)},${v.z.toFixed(1)});if(dot(q,q)<260.){hub=q;unit=.62;pave=smoothstep(14.6,13.,length(q));}}`).join('')}}
        // Tumbled aprons below the eight carved waygates. Match the
        // market masonry at close range and let roots break up the edges.
        if(R>800.&&dist<102.){
          ${passes.map(p=>`{
            vec2 q=p-vec2(${p.x.toFixed(1)},${p.z.toFixed(1)});
            float d=length(q);
            if(d<12.){
              hub=q;unit=.59;
              float yard=1.-smoothstep(5.3,8.7,d+(n2-.5)*2.2);
              float lane=(1.-smoothstep(1.8,2.7,abs(q.x)))*(1.-smoothstep(7.5,11.8,d));
              pave=max(yard,lane)*(.67+.33*n1);
            }
          }`).join('')}
        }
        vec4 st=vec4(0.);
        if(pave>.01){st=setts(hub,unit);float fade=smoothstep(26.,70.,dist);pave*=smoothstep(.14,.34,vnoise(p*.33+50.)*.7+vnoise(p*1.7)*.3+.10*fade);st.z=mix(st.z,.82,fade);st.xy*=1.-fade;
          vec3 stone=mix(vec3(.078,.085,.09),vec3(.246,.216,.179),st.w)*mix(.8,1.2,n1)*(.86+.28*n3);stone=mix(stone,vec3(.05,.075,.028),smoothstep(.56,.8,vnoise(p*.55+12.))*.55);
          // Dark basalt borders, brass inlays and turquoise lozenges.
          if(R<113.){
            float ring=min(min(abs(R-24.2),abs(R-28.6)),min(abs(R-34.8),abs(R-17.6)));
            float band=min(ring,min(abs(R-57.2),abs(R-95.)));
            float edge=max(.03,fwidth(R));
            float border=1.-smoothstep(.38,.38+edge,band);
            float gold=1.-smoothstep(.055,.055+edge,abs(band-.29));
            float motif=abs(fract(atan(p.y,p.x)*15.27887+.5)-.5)+band*1.65;
            vec3 tile=mix(vec3(.035,.055,.059),vec3(.025,.235,.202),1.-smoothstep(.40,.46+edge,motif));
            stone=mix(stone,mix(tile,vec3(.59,.318,.092),gold),border*(1.-smoothstep(38.,85.,dist)));
          }
          if(R>800.){
            float band=abs(length(hub)-2.95);
            float gold=1.-smoothstep(.046,.09+fwidth(band),abs(band-.19));
            stone=mix(stone,vec3(.045,.135,.12),1.-smoothstep(.19,.31,band));
            stone=mix(stone,vec3(.47,.28,.082),gold);
          }
          float grain=vnoise(p*49.);
          float polish=smoothstep(.46,.79,.49*n2+.21*n3+.30*st.w+wetness*.39);
          float k=pave*st.z;
          stone*=mix(.74,1.14,grain)*mix(1.,.69,polish)*mix(.92,1.11,hs);
          cs=mix(cs*mix(1.,.47,pave),stone*mix(1.,.63,damp_),k);
          landC=cs;landRough=mix(landRough,mix(.77,.21,polish),k*(1.-puddle));
          landAO=mix(landAO,.41+.59*st.z,pave);
          ns.xy=mix(ns.xy,ns.xy*mix(.58,.18,polish),k);
          if(wetness>.25&&dist<18.){
            vec2 cell=p*2.35;
            float age=fract(time*1.62+vnoise(floor(cell)*1.8)*13.);
            vec2 q=fract(cell)-.5;
            float radial=length(q);
            float ring=sin(42.*(radial-age*.46))*exp(-24.*abs(radial-age*.46));
            ns.xy+=q/(.001+radial)*ring*polish*wetness*(1.-age)*.34;
          }
          if(R<116.&&mood.x>.01){
            float light=texture2D(streetMap,p/256.+.5).r;
            vec3 view=eye-vWorld;
            vec2 offset=-view.xz/max(.75,view.y);
            // Trace into the lamp field at the typical heights of a post and a hanging light.
            vec2 q=p+ns.xy*.44+(grain-.5)*.31;
            float reflection=texture2D(streetMap,(q+offset*3.)/256.+.5).g;
            reflection+=texture2D(streetMap,(q+offset*4.45)/256.+.5).g;
            float glint=reflection*polish*wetness*(.18+.82*grain)*(.55+.45*st.z);
            lantern=vec3(1.,.34,.078)*mood.x*k*(light*.105+glint*.62)*(1.-smoothstep(14.,35.,dist));
          }
        }
        if(vWorld.y<-.06&&dist<35.){
          vec2 bed=p*3.5+sin(p.yx*2.1+time*.54)*.8+sin(p*4.5-time*.47)*.36;
          float fold=sin(bed.x+time*.62)+sin(bed.y-time*.45)+.57*sin(dot(bed,vec2(.76,1.35))+time*.4);
          float lens=abs(fold)+.32*abs(sin(bed.y*1.8-bed.x-time*.58));
          float focus=1.-smoothstep(.02,.48,lens);
          lantern+=vec3(.043,.119,.083)*focus*(1.-smoothstep(15.,35.,dist))*(1.-mood.x*.8)*smoothstep(.05,.58,-vWorld.y);
        }
        // Vegetation stains, oxidised scree, wet sand and incised cart tracks.
        // Fade fine relief before it aliases at flight altitude.
        if(R>156.&&dist<155.){
          float detail=(1.-smoothstep(38.,155.,dist))*smoothstep(156.,200.,R);
          float grit=vnoise(p*18.7+n1),pepper=vnoise(p*8.6+19.);
          float scree=smoothstep(.28,.77,rock+.19*macro);
          float moss=smoothstep(.33,.78,m.a*.53+n2*.32+macro*.27+.14*wet)*(1.-path);
          float clay=path*(1.-puddle);
          float sand=(1.-smoothstep(.05,1.9,vWorld.y))*(1.-wet*.76)*(1.-moss);
          float vein=smoothstep(.57,.84,pepper*.61+grit*.39);
          vec3 coat=mix(vec3(1.),vec3(.74,1.15,.71),moss);
          coat=mix(coat,vec3(1.18,.96,.86),scree*.63);
          coat=mix(coat,vec3(1.42,1.28,1.01),sand);
          coat=mix(coat,vec3(1.3,1.10,.84),clay*.74);
          float stone=vein*(clay*.69+scree*.54+sand*.2);
          float grooves=clay*smoothstep(.17,.37,m.r)*(1.-smoothstep(.51,.83,m.r));
          landC*=mix(vec3(1.),coat*(.82+.36*grit+.26*stone-.19*grooves),detail);
          landAO*=1.-detail*(.14*moss+.15*grooves);
          landRough=mix(landRough,.39,detail*max(shore,wetness*.8)*stone);
          ns.xy+=detail*(vec2(pepper,grit)-.5)*(.14+.28*scree+.22*clay)*(1.-puddle);
        }
        ${groundGLSL}
        landN=normalize(N*max(.2,sqrt(max(0.,1.-dot(ns.xy,ns.xy))))+(T_*ns.x-B_*ns.y)*s+vec3(st.x,0.,st.y)*.55*pave*(1.-puddle));
      }`)
      .replace('#include <map_fragment>','shadeLand();diffuseColor.rgb=landC;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=lantern;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=landRough;')
      .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(landN,0.)).xyz);vec3 nonPerturbedNormal=normal;')
      .replace('#include <normal_fragment_maps>','')
      .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=landAO;reflectedLight.indirectSpecular*=landAO*landAO;reflectedLight.directDiffuse*=mix(1.,landAO,.35);')
  }
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh)
  mesh.customDepthMaterial=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...land,eye},vertexShader:vertex+'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(landVertex(),1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'})
  const submit=groundVisibility(mesh,gfx.suns,patch,Q)
  let n=0
  const near=(x,z,s,y,r)=>{const dx=Math.max(x-eye.value.x,0,eye.value.x-x-s),dz=Math.max(z-eye.value.z,0,eye.value.z-z-s),dy=Math.max(0,eye.value.y-y);return dx*dx+dz*dz+dy*dy<r*r}
  function visit(x,z,s,l){
    const h=s/2
    if(l===0||!near(x,z,s,115,range[l-1])){for(let k=0;k<4;k++)put(x+(k&1)*h,z+(k>>1)*h,h,l);return}
    for(let k=0;k<4;k++){const a=x+(k&1)*h,b=z+(k>>1)*h;if(near(a,b,h,115,range[l-1]))visit(a,b,h,l-1);else put(a,b,h,l)}
  }
  const put=(x,z,s,l)=>{if(n<MAX)patch.setXYZW(n++,x,z,s/Q,l===LEVELS-1?1e6:range[l])}
  const last=new T.Vector3(1e9)
  function update(cam){
    while(changed.length){const [a,b,c,d]=changed.shift();upload(a,b,c,d)}
    if(last.distanceToSquared(cam)<1)return;last.copy(cam);eye.value.copy(cam);n=0
    const S=leaf*2**(LEVELS-1);for(let x=-half;x<half;x+=S)for(let z=-half;z<half;z+=S)visit(x,z,S,LEVELS-1)
    submit(n)
  }
  function upload(x0,z0,x1,z1){
    if(x1-x0>400){hm.needsUpdate=true;return}
    const w=x1-x0+1,h=z1-z0+1,d=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)d[j*w+i]=field[(z0+j)*N+x0+i]
    const t=new T.DataTexture(d,w,h,T.RedFormat,T.FloatType);t.needsUpdate=true;renderer.copyTextureToTexture(t,hm,null,new T.Vector2(x0,z0));t.dispose()
  }
  return {mesh,update,lightStreets,get patches(){return n}}
}
