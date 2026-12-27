// The builder's kit. Every house, bridge, stall and player-made piece is
// assembled from bevelled timbers, laid courses and cloth in one material.
import * as T from 'three'
import {noiseGLSL,sky} from './gfx.js'
import {random} from './noise.js'
const {sin,cos,PI,hypot,abs,min,max,sqrt,atan2,ceil,round}=Math
export const L={bark:0,plank:1,thatch:2,stone:3,beam:4,cloth:5,brick:6,earth:7,temple:8,metal:9,leaf:10}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0)
const col=c=>{const k=new T.Color(c);return [k.r,k.g,k.b]}
const cols=new Map(),color=c=>{if(!cols.has(c))cols.set(c,col(c));return cols.get(c)}
export class Builder{
  constructor(seed=1,lite=false){this.p=[];this.n=[];this.u=[];this.m=[];this.c=[];this.x=[];this.M=new T.Matrix4();this.stack=[];this.f=random(seed*7919+11);this.lite=!!lite}
  r(a=0,b=1){return a+(b-a)*this.f()}
  pick(l){return l[Math.floor(this.r()*l.length*.9999)]}
  at(x,y,z,yaw=0,pitch=0,roll=0,s=1,f){this.stack.push(this.M.clone());this.M.multiply(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),V(s,s,s)));if(f){f();this.M=this.stack.pop()}return this}
  pop(){this.M=this.stack.pop()}
  vert(x,y,z,nx,ny,nz,u,v,o){
    const e=this.M.elements;this.p.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14])
    const a=e[0]*nx+e[4]*ny+e[8]*nz,b=e[1]*nx+e[5]*ny+e[9]*nz,c=e[2]*nx+e[6]*ny+e[10]*nz,l=hypot(a,b,c)||1;this.n.push(a/l,b/l,c/l)
    this.u.push(u,v);this.m.push(o.l??1,o.glow||0,o.ao??1,o.v??.5);const k=color(o.c??0xffffff);this.c.push(k[0],k[1],k[2]);return this.p.length/3-1}
  quad(a,b,c,d,o={},uv){ // counter-clockwise corners
    const n=V().subVectors(b,a).cross(V().subVectors(d,a)).normalize(),w=a.distanceTo(b),h=a.distanceTo(d),s=o.s||.5,ou=o.ou??this.r()*7,ov=o.ov??this.r()*7
    const q=uv||[[0,0],[w*s,0],[w*s,h*s],[0,h*s]],i=[a,b,c,d].map((p,k)=>this.vert(p.x,p.y,p.z,n.x,n.y,n.z,q[k][0]+ou,q[k][1]+ov,o));this.x.push(i[0],i[1],i[2],i[0],i[2],i[3]);return this}
  // Centre x,z and bottom y. g names the axis the grain follows.
  box(x,y,z,w,h,d,o={}){
    const f=()=>{
      const g=o.g||(h>=w&&h>=d?'y':w>=d?'x':'z'),s=o.s||.5,B=min(o.b??.012,min(w,h,d)*.3),a=w/2,b=h/2,c=d/2,ou=this.r()*9,ov=this.r()*9,oo={...o,v:o.v??this.r()}
      const face=(n,t1,t2,e1,e2,e0,gv)=>{ // n, two tangents with half sizes
        const P=(i,j,k)=>V().addScaledVector(n,e0*1).addScaledVector(t1,i*(e1-B)).addScaledVector(t2,j*(e2-B))
        const Q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const p=P(i,j),r=i*(e1-B),q=j*(e2-B);return this.vert(p.x,p.y,p.z,n.x,n.y,n.z,(gv?r:q)*s+ou,(gv?q:r)*s+ov,oo)});this.x.push(Q[0],Q[1],Q[2],Q[0],Q[2],Q[3])
      }
      const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1),nX=V(-1,0,0),nY=V(0,-1,0),nZ=V(0,0,-1)
      const skip=o.skip||''
      if(!skip.includes('f'))face(Z,X,Y,a,b,c,g!=='x');if(!skip.includes('k'))face(nZ,nX,Y,a,b,c,g!=='x')
      if(!skip.includes('r'))face(X,nZ,Y,c,b,a,g!=='z');if(!skip.includes('l'))face(nX,Z,Y,c,b,a,g!=='z')
      if(!skip.includes('t'))face(Y,X,nZ,a,c,b,g!=='x');if(!skip.includes('b'))face(nY,X,Z,a,c,b,g!=='x')
      if(B>.004&&!o.flat&&!this.lite){ // bevels catch the light along each edge
        const e=(p,q,n1,n2)=>{const n=V().addVectors(n1,n2).normalize(),k=[[p,n1],[q,n1],[q,n2],[p,n2]].map(([v,m],i)=>{const w_=v.clone().addScaledVector(m,B);return this.vert(w_.x,w_.y,w_.z,n.x,n.y,n.z,(i===1||i===2?p.distanceTo(q)*s:0)+ou,ov+(i>1?B:0),oo)})
          const A=this.p,i0=k[0]*3,ax=A[k[1]*3]-A[i0],ay=A[k[1]*3+1]-A[i0+1],az=A[k[1]*3+2]-A[i0+2],bx=A[k[2]*3]-A[i0],by=A[k[2]*3+1]-A[i0+1],bz=A[k[2]*3+2]-A[i0+2],N=this.n
          if((ay*bz-az*by)*N[i0]+(az*bx-ax*bz)*N[i0+1]+(ax*by-ay*bx)*N[i0+2]>0)this.x.push(k[0],k[1],k[2],k[0],k[2],k[3]);else this.x.push(k[0],k[2],k[1],k[0],k[3],k[2])}
        const ia=a-B,ib=b-B,ic=c-B
        for(const i of [-1,1])for(const j of [-1,1]){const sx=i<0?nX:X,sy=j<0?nY:Y,sz=j<0?nZ:Z
          e(V(-ia,j*ib,i*ic),V(ia,j*ib,i*ic),sy,i<0?nZ:Z);e(V(i*ia,-ib,j*ic),V(i*ia,ib,j*ic),sx,sz);e(V(i*ia,j*ib,-ic),V(i*ia,j*ib,ic),sx,sy)}
      }
    }
    return this.at(x,y+h/2,z,o.ry||0,o.rx||0,o.rz||0,1,f)}
  beam(p,q,t=.16,o={}){const a=V(...p),b=V(...q),d=V().subVectors(b,a),l=d.length(),Q=new T.Quaternion().setFromUnitVectors(UP,d.normalize()),m=a.add(b).multiplyScalar(.5);this.stack.push(this.M.clone());this.M.multiply(new T.Matrix4().compose(m,Q,V(1,1,1)));this.box(0,-l/2,0,t,l,o.t2||t,{l:L.beam,g:'y',...o});this.M=this.stack.pop();return this}
  cyl(x,y,z,r0,r1,h,o={}){
    const n=this.lite?5:o.n||9,s=o.s||.5,ou=this.r()*5,ov=this.r()*5,v=this.r(),oo={...o,v:o.v??v},rows=o.bulge&&!this.lite?6:1,wob=o.wob||0,ph=this.r()*6
    const R=(t,a)=>(r0+(r1-r0)*t)*(1+(o.bulge||0)*sin(PI*t))*(1+wob*sin(a*3+ph+t*4))
    const ring=[];for(let j=0;j<=rows;j++){const t=j/rows,row=[];for(let i=0;i<=n;i++){const a=i/n*2*PI,q=R(t,a);row.push(this.vert(x+sin(a)*q,y+h*t,z+cos(a)*q,sin(a),(r0-r1)/h-(o.bulge||0)*cos(PI*t)*2*r0/h,cos(a),a*max(r0,r1)*s+ou,h*t*s+ov,oo))}ring.push(row)}
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const a=ring[j][i],b=ring[j][i+1],c=ring[j+1][i+1],d=ring[j+1][i];this.x.push(a,b,c,a,c,d)}
    if(!o.open){const c=this.vert(x,y+h,z,0,1,0,ou,ov,oo),e=[];for(let i=0;i<=n;i++){const a=i/n*2*PI,q=R(1,a);e.push(this.vert(x+sin(a)*q,y+h,z+cos(a)*q,0,1,0,sin(a)*q*s+ou,cos(a)*q*s+ov,o.top?{...oo,...o.top}:oo))}for(let i=0;i<n;i++)this.x.push(c,e[i],e[i+1])}
    return this}
  ball(x,y,z,r,o={}){if(this.lite&&r<.2)return this;const n=o.n||7,m=o.m||5,sy=o.sy||1,i0=[],oo={...o,v:this.r()},ou=this.r()*5;for(let j=0;j<=m;j++){const t=j/m*PI,row=[];for(let i=0;i<=n;i++){const a=i/n*2*PI,nx=sin(t)*sin(a),ny=-cos(t),nz=sin(t)*cos(a);row.push(this.vert(x+nx*r,y+ny*r*sy,z+nz*r,nx,ny/sy,nz,a*r*.5+ou,t*r*.5,oo))}i0.push(row)}
    for(let j=0;j<m;j++)for(let i=0;i<n;i++)this.x.push(i0[j][i],i0[j][i+1],i0[j+1][i+1],i0[j][i],i0[j+1][i+1],i0[j+1][i]);return this}
  // A hanging sheet between four corners. Both faces are drawn.
  cloth(a,b,c,d,sag=.2,o={}){
    const n=o.n||8,m=o.m||4,A=V(...a),B_=V(...b),C=V(...c),D=V(...d),ph=this.r()*6
    const P=(u,v)=>{const p=A.clone().lerp(B_,u).lerp(D.clone().lerp(C,u),v);p.y-=sag*4*u*(1-u)*.6+sag*4*v*(1-v)*.6;p.y+=(o.wave||.03)*sin(u*17+ph)*(.4+v);return p}
    for(const s of [1,-1]){const row=[];for(let j=0;j<=m;j++){row.push([]);for(let i=0;i<=n;i++){const u=i/n,v=j/m,p=P(u,v),dx=P(min(1,u+.02),v).sub(P(max(0,u-.02),v)),dz=P(u,min(1,v+.02)).sub(P(u,max(0,v-.02))),N=dx.cross(dz).normalize().multiplyScalar(-s)
      const k=o.stripe&&Math.floor(u*n/2)%2?o.stripe:o.c;row[j].push(this.vert(p.x-N.x*.004*-1,p.y+N.y*.006,p.z+N.z*.006,N.x,N.y,N.z,u*A.distanceTo(B_)*.9,v*A.distanceTo(D)*.9,{l:L.cloth,...o,c:k,v:o.flutter?-1-v:o.v}))}}
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=row[j][i],b=row[j][i+1],c=row[j+1][i+1],d=row[j+1][i];if(s>0)this.x.push(a,d,c,a,c,b);else this.x.push(a,b,c,a,c,d)}}
    return this}
  geometry(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('kit',new T.Float32BufferAttribute(this.m,4));g.setAttribute('tint',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.p.length/3>65535?new T.Uint32BufferAttribute(this.x,1):new T.Uint16BufferAttribute(this.x,1));g.computeBoundingSphere();return g}
}
export const lampGlow={value:.2},houseHour={value:12}
export function kitMaterial(gfx,surfaces,o={}){
  const m=new T.MeshStandardMaterial({roughness:.85,metalness:0,transparent:!!o.ghost,opacity:o.ghost?.55:1})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{surf:{value:surfaces.map},surfN:{value:surfaces.normal},cliffC:{value:surfaces.ground},cliffN:{value:surfaces.groundN},wetness:gfx.wetness,lampGlow,houseHour,time:sky.time,ghost:o.ghost||{value:new T.Vector4(0,0,0,0)}})
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nuniform float time;attribute vec4 kit;attribute vec3 tint;varying vec4 vKit;varying vec3 vTint3,vPos3,vN3;varying vec2 vU;`)
      .replace('#include <begin_vertex>','vec3 transformed=position;vKit=kit;vTint3=tint;vU=uv;if(kit.w<0.){float freeEdge=-kit.w-1.;float gust=.35+.23*sin(time*.91+position.x*.3)+.42*sin(position.x*5.+time*3.6+position.y*2.);transformed+=freeEdge*freeEdge*gust*vec3(.14,.038,.17);vKit.w=.5;}if(kit.x>9.5&&kit.x<10.5)transformed.xz+=vec2(.043,.025)*kit.w*sin(position.x*2.5+position.z+position.y*3.+time*2.);')
      .replace('#include <project_vertex>',`#include <project_vertex>\nmat4 mm=modelMatrix;\n#ifdef USE_INSTANCING\nmm=modelMatrix*instanceMatrix;\n#endif\nvPos3=(mm*vec4(position,1.)).xyz;vN3=normalize(mat3(mm)*normal);`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 vKit;varying vec3 vTint3,vPos3,vN3;varying vec2 vU;uniform highp sampler2DArray surf,surfN,cliffC,cliffN;uniform float wetness,lampGlow,time,houseHour;uniform vec4 ghost;${noiseGLSL}`)
      .replace('#include <map_fragment>',`float ly=min(9.,floor(vKit.x+.5));bool cliff=vKit.x>10.5;bool leaf=vKit.x>9.5&&!cliff;bool glass=ly==5.&&vKit.y>0.&&vKit.y<3.5;vec3 kc=texture(surf,vec3(vU,ly)).rgb,kn=texture(surfN,vec3(vU,ly)).xyz;kn.xy=kn.xy*2.-1.;vec3 gN=normalize(vN3);
        if(ly==5.){kc=mix(kc,vec3(.76),.68);kn.xy*=.38;}
        if(ly==7.)kc=vec3(.62)*(.35+.65*dot(kc,vec3(.33))/.12);kc*=vTint3*mix(.78,1.22,vKit.w);float big=vfbm(vPos3.xz*.7+vPos3.y*.9);kc*=mix(.74,1.14,big);
        float moss=smoothstep(.56,.80,big*.75+gN.y*.30+vnoise(vPos3.xz*5.+vPos3.y*4.)*.12)*(ly==5.||ly==9.?.05:.49)*(1.-step(.01,vKit.y));vec3 mc=mix(vec3(.05,.08,.014),vec3(.115,.16,.034),vnoise(vPos3.xz*17.+vPos3.y*11.));kc=mix(kc,mc,moss);
        if(cliff){
          vec3 an=pow(abs(gN),vec3(4.));an/=max(.001,dot(an,vec3(1.)));
          vec3 q=vPos3*.235;
          float low=vfbm(q.xz*.61+q.y*.76);
          float crack=vnoise(q.xz*3.5+q.y*2.1);
          q.y+=low*.58+crack*.044;
          vec3 stone=texture(cliffC,vec3(q.zy,3.)).rgb*an.x+texture(cliffC,vec3(q.xz,3.)).rgb*an.y+texture(cliffC,vec3(q.xy,3.)).rgb*an.z;
          vec3 relief=texture(cliffN,vec3(q.zy,3.)).xyz*an.x+texture(cliffN,vec3(q.xz,3.)).xyz*an.y+texture(cliffN,vec3(q.xy,3.)).xyz*an.z;
          kn.xy=relief.xy*2.-1.;kn.z=1.;
          float beds=.5+.5*sin(q.y*31.+big*2.4+crack*.6);
          kc=stone*(.81+low*.76+crack*.23)*vTint3;
          if(vKit.x<11.5){
            float snow=smoothstep(.22,.73,gN.y*.73+.72*low+.29*big-.19);
            kc=mix(kc,vec3(.56,.71,.84)*(.8+stone.r+crack*.16),snow);
            kn.xy*=1.-snow*.61;
          }else if(vKit.x<12.5){
            kc*=vec3(1.54,1.12,.86)*(.62+.58*beds+.32*low);
            kc+=vec3(.13,.045,.011)*smoothstep(.51,.88,low+crack*.18);
          }else{
            kc=mix(kc,mc,smoothstep(.26,.78,low*.59+.39*gN.y+.35*big));
          }
        }else if(leaf){
          float rib=abs(vU.x-.5),vein=abs(fract(vU.y*15.-rib*6.)-.5);
          float grain=vnoise(vU*vec2(37.,74.)+vPos3.xz);
          float midrib=1.-smoothstep(.004,.04,rib);
          float edges=smoothstep(.3,.52,rib);
          kc=vTint3*(.48+.54*vKit.w+.22*grain+.19*big+.18*midrib-.13*edges);
          kc*=.92+.12*smoothstep(.04,.27,vein);
          kn=vec3(.14*sign(vU.x-.5)*midrib,.08*(grain-.5),1.);
        }
        else if(glass){kc=vec3(.035,.067,.086);kn.xy*=.08;}
        else if(ly<5.||ly==8.){
          float stain=vnoise(vPos3.xz*7.+vPos3.y*.48);
          kc*=.88+.16*stain+.12*smoothstep(1.68,3.4,vPos3.y+stain*.4);
        }
        diffuseColor.rgb=mix(kc,ghost.rgb,ghost.a);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=glass?.18:leaf?.74:mix(ly==9.&&!cliff?.38:.85,.32,wetness*smoothstep(-.2,.6,gN.y)*.9);').replace('#include <metalnessmap_fragment>','float metalnessFactor=(leaf||cliff)?0.:ly==9.?.66:0.;')
      .replace('#include <normal_fragment_begin>',`vec3 q0=dFdx(vPos3),q1=dFdy(vPos3);vec2 s0=dFdx(vU),s1=dFdy(vU);float det=s0.x*s1.y-s1.x*s0.y;vec3 tt=(q0*s1.y-q1*s0.y)*sign(det),bb=(q1*s0.x-q0*s1.x)*sign(det);float tl=max(dot(tt,tt),dot(bb,bb));float ks=tl==0.?0.:inversesqrt(tl);
        gN=normalize(gN*.8+(tt*kn.x+bb*kn.y)*ks*(1.-moss*.5));vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normal;`).replace('#include <normal_fragment_maps>','')
      .replace('#include <emissivemap_fragment>',`if(glass){
          vec3 ray=reflect(normalize(vPos3-cameraPosition),gN);
          float skyMask=smoothstep(-.36,.52,ray.y+.16*vnoise(ray.xz*8.));
          float rim=pow(max(0.,1.-abs(dot(ray,gN))),3.);
          float room=vnoise(floor(vPos3.xz*.32)+floor(vPos3.y*.33));
          float light=smoothstep(.09,.68,lampGlow);
          // Curtains and lamplit rooms darken at different hours on each floor.
          float bedtime=21.+room*3.9;
          float localHour=houseHour<5.?houseHour+24.:houseHour;
          float occupied=1.-smoothstep(bedtime-.45,bedtime,localHour)*(1.-smoothstep(28.,29.,localHour));
          vec2 pane=vec2(dot(vPos3.xz,vec2(gN.z,-gN.x)),vPos3.y);
          pane+=vec2(dot(ray.xz,vec2(gN.z,-gN.x)),ray.y)*.17;
          float curtain=.7+.3*smoothstep(-.9,.35,sin(pane.x*24.+room*13.));
          float pass=fract(pane.x*.14-time*.085+room)-.5;
          float shadow=1.-smoothstep(.014,.053,abs(pass));
          shadow*=smoothstep(.18,.65,1.-fract(pane.y*.36))*.78;
          curtain*=1.-shadow*step(.36,room);
          light*=mix(.045,curtain,occupied);
          totalEmissiveRadiance+=mix(vec3(.037,.065,.083),vec3(.48,.72,.94),skyMask)*(.34+.7*rim)*(1.-light*.93);
          totalEmissiveRadiance+=vTint3*vKit.y*(.012+light*(.14+.76*smoothstep(.17,.86,room)))*(.86+.14*sin(vPos3.y*5.));
        }else if(vKit.y>0.){
          float pulse=.96+.04*sin(time*9.+vPos3.x*3.);
          totalEmissiveRadiance+=vTint3*vKit.y*lampGlow*pulse;
        }else if(leaf)totalEmissiveRadiance+=vTint3*.055;`)
      .replace('#include <aomap_fragment>','float kao=vKit.z*mix(.5,1.,kn.z);reflectedLight.indirectDiffuse*=kao;reflectedLight.indirectSpecular*=kao*.6;')
  }
  m.customProgramCacheKey=()=>'kit'+(o.ghost?1:0);return m
}
// ---- parts
const wood=0xb99a76,dark=0x7d6248,light=0xd9b98d
export const cloths=[0xa8322a,0x2c6e6a,0xc98a26,0x4b3a7a,0x2f5c93,0x8e2f5a,0x4d7a32,0xd9c9a4]
export function lamp(b,x,y,z,out,hang=0){
  if(hang)b.cyl(x,y+.2,z,.012,.012,hang,{l:L.metal,n:4,open:1,c:0x554433})
  b.cyl(x,y-.2,z,.075,.095,.3,{l:L.cloth,c:0xffa040,glow:9,n:7});b.cyl(x,y+.1,z,.14,.03,.12,{l:L.metal,c:0x6a5236,n:7});b.cyl(x,y-.24,z,.10,.10,.045,{l:L.metal,c:0x6a5236,n:7})
  for(let i=0;i<4;i++){const a=i*PI/2+.4;b.box(x+sin(a)*.095,y-.2,z+cos(a)*.095,.014,.32,.014,{l:L.metal,c:0x5a4630,flat:1})}
  if(out){const p=V(x,y,z).applyMatrix4(b.M);out.push({x:p.x,y:p.y,z:p.z,c:0xff9a48,p:7})}
}
// Overlapping courses down both sides of a ridge along local x.
export function roof(b,w,d,y,rise,o={}){
  const half=d/2,l=hypot(half,rise),a=atan2(rise,half),th=o.kind!=='shingle',step=o.step||(th?.62:.5),n=b.lite?1:ceil(l/step),seg=b.lite?w:th?1.0:.52,c=o.c||(th?0xd8bd84:0x8d7a68)
  for(const s of [-1,1]){
    for(let i=0;i<n;i++){const t=(i+.5)/n,m=max(2,round(w/seg)),sw=w/m,cy=y+rise*(1-t),cz=s*half*t
      for(let j=0;j<m;j++){const x=-w/2+sw*(j+.5),drop=b.r(-.05,.05)*(th?1.3:.7),lift=b.r(0,th?.05:.018),len=l/n*1.45
        b.at(x,cy+(th?.10:.04)+lift,cz+s*drop,0,s*(a-(th?.10:.07)),0,1,()=>b.box(0,-(th?.09:.02),0,sw*(th?1.06:.94),th?.18:.04,len,{l:th?L.thatch:o.l??L.plank,c,g:'z',b:th?.05:.008,s:th?.6:.45,skip:'b'+(i<n-1?'':'')}))}}
    b.at(0,y+rise/2-.02,s*half/2,0,s*a,0,1,()=>b.box(0,-.05,0,w-.1,.05,l*.97,{l:L.plank,c:dark,g:'z',skip:'t'}))
    if(!b.lite)for(let j=0;j<=round(w/1.5);j++){const x=-w/2+.1+(w-.2)*j/round(w/1.5);b.beam([x,y+rise-.12,0],[x,y-.18-.0,s*(half+.12)],.10,{c:dark})}
  }
  if(b.lite)return;if(th)for(let j=0;j<round(w/.9);j++)b.at(-w/2+.45+j*w/round(w/.9),y+rise+.12,0,0,0,b.r(-.05,.05),1,()=>{b.box(0,-.1,.12,w/round(w/.9)*1.05,.16,.5,{l:L.thatch,c,rx:.72,g:'z',b:.05,s:.6});b.box(0,-.1,-.12,w/round(w/.9)*1.05,.16,.5,{l:L.thatch,c,rx:-.72,g:'z',b:.05,s:.6})})
  else b.box(0,y+rise,0,w+.1,.12,.26,{l:L.beam,c:dark,g:'x'})
  b.beam([-w/2-.35,y+rise-.05,0],[w/2+.35,y+rise-.05,0],.17,{c:dark})
  for(const e of [-1,1])for(const s of [-1,1])b.beam([e*(w/2+.02),y+rise+.42,-s*.28],[e*(w/2+.02),y-.24,s*(half+.18)],.13,{c:wood,t2:.09})
}
const gableFill=(b,w,d,y,rise,o)=>{for(const e of [-1,1]){const x=e*(w/2-.09),A=V(x,y,-d/2),B=V(x,y,d/2),C=V(x,y+rise*.98,0);const i=[A,B,C].map(p=>b.vert(p.x,p.y,p.z,e,0,0,p.z*.5+3,p.y*.5,o));if(e>0)b.x.push(i[1],i[0],i[2]);else b.x.push(i[0],i[1],i[2])}}
export function windowAt(b,x,y,z,ry,w=.9,h=1.0,o={}){
  b.at(x,y,z,ry,0,0,1,()=>{
    b.box(0,0,.0,w,h,.05,{l:L.cloth,c:0xffb45e,glow:o.lit===false?.12:3.2,flat:1,skip:'k'});if(b.lite)return;const t=.09
    b.box(0,-t,.05,w+.3,t,.2,{l:L.beam,c:wood});b.box(0,h,.05,w+.24,t,.15,{l:L.beam,c:wood});for(const s of [-1,1])b.box(s*(w/2+t/2),0,.04,t,h,.13,{l:L.beam,c:wood})
    b.box(0,0,.03,.045,h,.05,{l:L.beam,c:dark});for(const k of [.35,.68])b.box(0,h*k,.03,w,.04,.05,{l:L.beam,c:dark})
    if(o.shutter)for(const s of [-1,1])b.box(s*(w/2+.09+w*.24),.02,.07,w*.46,h-.04,.04,{l:L.plank,c:o.shutter,ry:s*b.r(-.25,.05)})
    if(o.box){b.box(0,-.34,.18,w,.22,.24,{l:L.plank,c:dark});for(let i=0;i<7;i++)b.ball(-w/2+.1+i*w/7.4,-.06+b.r(0,.07),.18+b.r(-.05,.05),b.r(.07,.12),{l:L.cloth,c:b.pick([0x5d8a34,0x5d8a34,0xd9568a,0xe8c34a]),n:5,m:4})}
  })}
export function doorAt(b,x,y,z,ry,o={}){
  const w=o.w||1.15,h=o.h||2.15;b.at(x,y,z,ry,0,0,1,()=>{
    for(let i=0;i<5;i++)b.box(-w/2+w*(i+.5)/5,0,.04,w/5-.012,h,.06,{l:L.plank,c:o.c||0x8a5b3c})
    for(const k of [.2,.76])b.box(0,h*k,.09,w,.13,.045,{l:L.beam,c:dark});b.ball(w*.36,h*.47,.13,.045,{l:L.metal,c:0xc9a45a,n:6,m:4})
    for(const s of [-1,1])b.box(s*(w/2+.09),0,.06,.18,h,.2,{l:L.beam,c:wood});b.box(0,h,.06,w+.5,.2,.24,{l:L.beam,c:wood});b.box(0,-.08,.2,w+.3,.09,.5,{l:L.stone,c:0xaaa79a})
  })}
export function barrel(b,x,y,z,s=1){b.cyl(x,y,z,.27*s,.27*s,.82*s,{l:L.plank,c:0x9c7350,n:11,bulge:.17,top:{c:0x6f5238}});for(const k of [.12,.36,.64,.88])b.cyl(x,y+.82*s*k-.02,z,.275*s*(1+.17*sin(PI*k))+.008,.275*s*(1+.17*sin(PI*k))+.008,.045*s,{l:L.metal,c:0x77706a,n:11,open:1})}
export function crate(b,x,y,z,s=.7,ry=0,fill){b.at(x,y,z,ry,0,0,1,()=>{const c=b.pick([wood,light,0xa5835c]);b.box(0,.03,0,s*.93,s-.06,s*.93,{l:L.plank,c,s:.7,skip:fill?'t':''});for(const i of [-1,1])for(const j of [-1,1])b.box(i*s*.46,0,j*s*.46,.075,s,.075,{l:L.beam,c:dark});for(const k of [0,s-.075])for(const i of [-1,1]){b.box(0,k,i*s*.47,s,.075,.05,{l:L.beam,c:dark});b.box(i*s*.47,k,0,.05,.075,s,{l:L.beam,c:dark})}
  if(fill){b.box(0,s*.62,0,s*.86,.05,s*.86,{l:L.cloth,c:0x3a2c1c});pile(b,0,s*.72,0,s*.36,fill,16)}})}
export function sack(b,x,y,z,s=.3,c=0xc7ae83){b.ball(x,y+s*.8,z,s,{l:L.cloth,c,sy:.95,n:8,m:6});b.cyl(x,y+s*1.55,z,s*.25,s*.42,s*.35,{l:L.cloth,c,n:7})}
export function basket(b,x,y,z,r=.28,fill){b.cyl(x,y,z,r*.76,r,r*.9,{l:L.thatch,c:0xb98d52,s:3,n:10,top:{c:0x33281a}});b.cyl(x,y+r*.83,z,r*1.03,r*1.05,r*.14,{l:L.thatch,c:0x9b7340,s:3,n:10,open:1});if(fill)pile(b,x,y+r*.95,z,r*.7,fill,11)}
const goodsC={fruit:[0xd9542a,0xe08a24,0xe2b32c,0x9ab52e],berry:[0x8a2453,0x5d2a80,0xb42c3a],veg:[0x5e8a34,0x8cab46,0xc96a24],fish:[0x8fa7a8,0x6f8b93,0xa9b5a6],shroom:[0xb34a2c,0xcfa66c,0x8d5a7a],ore:[0x5fa7a0,0x8c6bb5,0xb07a42],herb:[0x4f7a36,0x7f9a3c,0x3e6b48],egg:[0xe9dcc0,0xcfe0d4]}
export function pile(b,x,y,z,r,kind,n=9){const c=goodsC[kind]||goodsC.fruit;for(let i=0;i<n;i++){const a=i*2.4,q=r*sqrt(i/n),h=(1-q/r)*r*.55;
  if(kind==='fish')b.at(x+sin(a)*q*.5,y+h*.4+.03,z+cos(a)*q*.5,a,0,PI/2,1,()=>b.ball(0,0,0,.07,{l:L.metal,c:b.pick(c),sy:2.6,n:6,m:5}));else b.ball(x+sin(a)*q,y+h,z+cos(a)*q,kind==='berry'?.05:b.r(.075,.105),{l:L.cloth,c:b.pick(c),n:6,m:5,sy:kind==='ore'?.8:1})}}
export function pots(b,x,y,z,n=3){for(let i=0;i<n;i++){const s=b.r(.16,.27),px=x+b.r(-.4,.4),pz=z+b.r(-.3,.3);b.cyl(px,y,pz,s*.6,s*.55,s*1.7,{l:L.brick,c:b.pick([0xc97a4e,0x8e5b44,0x5d7a80]),bulge:.75,n:10,s:.2});b.cyl(px,y+s*1.68,pz,s*.6,s*.72,s*.22,{l:L.brick,c:0xb06a44,n:10,s:.2,top:{c:0x2a1a12}})}}
export function rug(b,x,y,z,w,d,ry,c,c2){b.at(x,y,z,ry,0,0,1,()=>{b.box(0,0,0,w,.02,d,{l:L.cloth,c,flat:1,s:1.6});b.box(0,.015,0,w*.8,.015,d*.72,{l:L.cloth,c:c2,flat:1,s:1.6});b.box(0,.025,0,w*.5,.012,d*.36,{l:L.cloth,c,flat:1,s:1.6})})}
export function stairs(b,x,y,z,ry,w,rise,run,solids,o={}){ // climbs toward -z in local space, ends at x,y+rise,z
  const n=max(2,round(rise/.2));b.at(x,y,z,ry,0,0,1,()=>{for(let i=0;i<n;i++)b.box(0,rise*(i+1)/n-.07,run-run*(i+.5)/n,w,.075,run/n+.05,{l:o.stone?L.stone:L.plank,c:o.stone?0xb5b1a2:wood,g:'x'});for(const s of [-1,1]){b.beam([s*w*.47,-.1,run],[s*w*.47,rise-.1,0],.13,{c:dark,t2:.2});if(!o.bare){b.beam([s*w*.5,.95,run],[s*w*.5,rise+.95,0],.075,{c:wood});for(const t of [0,.5,1])b.box(s*w*.5,rise*t-.1,run*(1-t),.085,1.06,.085,{l:L.beam,c:wood})}}})
  solids?.push({x:x+sin(ry)*run/2,z:z+cos(ry)*run/2,w:run/2+.05,d:w/2,yaw:ry+PI/2,ramp:rise,bottom0:y})}
export function rail(b,p,q,y,o={}){const l=hypot(q[0]-p[0],q[1]-p[1]),n=max(1,round(l/1.3));for(const h of [.95,.5])b.beam([p[0],y+h,p[1]],[q[0],y+h,q[1]],.075,{c:wood});for(let i=0;i<=n;i++){const t=i/n;b.box(p[0]+(q[0]-p[0])*t,y,p[1]+(q[1]-p[1])*t,.10,1.06,.10,{l:L.beam,c:dark})}}
// ---- whole buildings. Origin on the ground, front toward +z.
const plaster=[0xe3cfa8,0xd8b98c,0xc9d0b4,0xd9a988,0xbfc7c0]
export function house(b,o={}){
  const w=o.w||7.5,d=o.d||6.5,F=o.floors||1,H=o.H||2.9,stilt=o.stilt||0,solids=[],lamps=[],style=o.style||'plaster',tone=o.tone||b.pick(plaster),trim=o.trim||b.pick([0x3f7f78,0x9b3b2e,0xc48a35,0x52688f,0x6d8a46]),rise=o.rise||d*.52
  const y0=stilt+.32
  if(stilt)for(let i=0;i<=round(w/2.4);i++)for(let j=0;j<=round(d/2.4);j++)b.cyl(-w/2+.2+(w-.4)*i/round(w/2.4),-1.4,-d/2+.2+(d-.4)*j/round(d/2.4),.17,.14,stilt+1.5,{l:L.bark,c:wood,n:7,wob:.06})
  if(stilt){b.box(0,stilt,0,w+.3,.3,d+.3,{l:L.plank,c:wood,g:'x'})}
  else{const n=round((w+d)*1.6);b.box(0,-1.2,0,w+.24,1.5,d+.24,{l:L.stone,c:0xb9b3a4,b:.04})}
  solids.push({x:0,z:0,w:w/2+.12,d:d/2+.12,top:y0-.02})
  let W=w,D=d,y=y0
  for(let f=0;f<F;f++){
    const h=f?H*.92:H,plank=style==='plank'||style==='mixed'&&f>0,m={l:plank?L.plank:style==='stone'&&!f?L.stone:L.earth,c:plank?(f?light:0xa88a68):style==='stone'&&!f?0xc9c4b6:tone,b:.01,s:plank?.55:.42}
    if(f){const j=o.jetty??.35;for(let i=0;i<=round(W/1.1);i++)b.box(-W/2+W*i/round(W/1.1),y-.2,0,.16,.2,D+j*2+.3,{l:L.beam,c:dark});W+=j*1;D+=j*2;b.box(0,y,0,W,.12,D,{l:L.plank,c:wood});y+=.12}
    b.box(0,y,0,W-.16,h,D-.16,{...m,skip:'tb',g:'y'})
    // The frame: posts, rails and braces stand proud of the infill.
    const nx=max(2,round(W/2.3)),nz=max(2,round(D/2.4)),t=.19
    for(let i=0;i<=nx;i++)for(const s of [-1,1])b.box(-W/2+t/2+(W-t)*i/nx,y,s*(D/2-t/2+.02),t,h,t,{l:L.beam,c:dark})
    for(let j=1;j<nz;j++)for(const s of [-1,1])b.box(s*(W/2-t/2+.02),y,-D/2+t/2+(D-t)*j/nz,t,h,t,{l:L.beam,c:dark})
    for(const k of [0,h-.2])for(const s of [-1,1]){b.box(0,y+k,s*(D/2-.07),W,.2,.18,{l:L.beam,c:wood});b.box(s*(W/2-.07),y+k,0,.18,.2,D,{l:L.beam,c:wood})}
    if(!plank)for(const s of [-1,1]){b.beam([-W/2+.15,y+.2,s*(D/2-.05)],[-W/2+W/nx-.1,y+h-.25,s*(D/2-.05)],.13,{c:dark});b.beam([W/2-.15,y+.2,s*(D/2-.05)],[W/2-W/nx+.1,y+h-.25,s*(D/2-.05)],.13,{c:dark});b.beam([s*(W/2-.05),y+.2,-D/2+.15],[s*(W/2-.05),y+h-.25,-D/2+D/nz],.13,{c:dark})}
    const dn=f?-1:Math.floor(nx/2)
    for(let i=0;i<nx;i++){const x=-W/2+W*(i+.5)/nx
      if(i===dn){b.door={x,wall:D/2,rise:stilt,z:D/2+(stilt?1+y0*1.35:.62)};if(!o.open)doorAt(b,x,y,D/2-.08,0,{c:trim});lamp(b,x+1.0,y+2.2,D/2+.22,lamps);b.beam([x+1,y+2.45,D/2],[x+1,y+2.45,D/2+.3],.05,{c:dark})}
      else windowAt(b,x,y+.95,D/2-.07,0,min(1,W/nx-.75),1.05,{shutter:trim,box:b.r()<.5})
      if(b.r()<.75)windowAt(b,x,y+.95,-D/2+.07,PI,.85,1,{lit:b.r()<.6})}
    for(let j=0;j<nz;j++)if(b.r()<.6)for(const s of [-1,1])windowAt(b,s*(W/2-.07),y+.95,-D/2+D*(j+.5)/nz,s*PI/2,.8,1,{lit:b.r()<.6,shutter:b.r()<.4?trim:0})
    if(f&&o.balcony!==false){ // a balcony that doubles as a climbing route
      const bw=W*.62,by=y-.02;b.box(0,by,D/2+.62,bw,.12,1.3,{l:L.plank,c:wood,g:'z'});rail(b,[-bw/2,D/2+1.22],[bw/2,D/2+1.22],by+.1);rail(b,[-bw/2,D/2+.05],[-bw/2,D/2+1.22],by+.1);rail(b,[bw/2,D/2+.05],[bw/2,D/2+1.22],by+.1)
      for(const s of [-1,1])b.beam([s*bw*.42,by-1,D/2-.4],[s*bw*.42,by,D/2+1.1],.13,{c:dark});solids.push({x:0,z:D/2+.62,w:bw/2,d:.65,top:by+.12,bottom:by-.15})
      if(b.r()<.7)b.cloth([-bw*.3,by+.98,D/2+1.3],[bw*.1,by+.98,D/2+1.3],[bw*.1,by+.1,D/2+1.36],[-bw*.3,by+.1,D/2+1.36],.03,{c:b.pick(cloths),n:4,m:6,flutter:1})}
    y+=h}
  const over=o.over??.7,rk=o.roof||(style==='plank'||style==='stone'?'thatch':'shingle')
  gableFill(b,W,D,y,rise,{l:style==='plaster'?L.earth:L.plank,c:style==='plaster'?tone:light,v:.5});for(const e of [-1,1]){b.box(e*(W/2-.05),y,0,.16,rise*.94,.17,{l:L.beam,c:dark});windowAt(b,e*(W/2-.06),y+rise*.2,.0,e*PI/2,.7,.7,{lit:true})}
  roof(b,W+over*1.6,D+over*2,y-over*rise/(D/2)*.92,rise*(1+over/(D/2)*.92),{kind:rk,c:o.roofC||(rk==='shingle'?b.pick([0x8a6f5c,0x6f7d78,0x9a5b42,0x7b6a8c]):0xd2b67c)})
  const eave=y-over*rise/(D/2)*.92
  solids.push({x:0,z:0,w:W/2-.05,d:D/2-.05,top:y,bottom:null},{x:0,z:0,w:W/2+over*.8,d:D/2+over,gable:rise*(1+over/(D/2)*.92)+.12,eave:eave+.1,top:y+rise,bottom:eave-.18})
  if(o.chimney!==false){const cx=W*.28,cz=-D*.22;b.box(cx,y,cz,.75,rise+.9,.75,{l:L.stone,c:0xa39c8e,b:.03});b.box(cx,y+rise+.85,cz,.95,.16,.95,{l:L.stone,c:0x8d877b,b:.03});o.smoke?.push([cx,y+rise+1.1,cz])}
  if(stilt>.3)stairs(b,-W/2+W*(Math.floor(max(2,round(w/2.3))/2)+.5)/max(2,round(w/2.3)),0,d/2+1.0,0,1.5,y0,y0*1.35,solids)
  if(stilt>.3||o.porch){const pd=1.0;b.box(0,y0-.14,d/2+pd/2,w,.14,pd,{l:L.plank,c:wood,g:'z'});solids.push({x:0,z:d/2+pd/2,w:w/2,d:pd/2,top:y0});for(const s of [-1,1])b.cyl(s*(w/2-.15),-1.2,d/2+pd-.12,.11,.10,y0+1.2,{l:L.bark,c:wood,n:6});rail(b,[-w/2,d/2+pd-.06],[-w/2+W*(Math.floor(max(2,round(w/2.3))/2))/max(2,round(w/2.3)),d/2+pd-.06],y0)}
  if(o.awning){const a=b.pick(cloths);b.cloth([-w/2+.3,y0+H-.35,d/2],[w/2-.3,y0+H-.35,d/2],[w/2-.3,y0+H-1.05,d/2+2.1],[-w/2+.3,y0+H-1.05,d/2+2.1],.12,{c:a,stripe:0xe9dcc0,n:16,m:4});for(const s of [-1,1])b.box(s*(w/2-.35),y0-.3,d/2+2.05,.10,H-.75,.10,{l:L.beam,c:wood});solids.push({x:0,z:d/2+1.05,w:w/2-.3,d:1.05,top:y0+H-.55,bottom:y0+H-1.0})}
  if(o.sign){const sx=w/2-.4;b.beam([sx,y0+H-.35,d/2],[sx,y0+H-.35,d/2+1.1],.09,{c:dark});b.box(sx,y0+H-1.15,d/2+.68,.06,.62,.8,{l:L.plank,c:trim});b.ball(sx+.05,y0+H-.84,d/2+.68,.2,{l:L.metal,c:0xe0b860,n:8,m:6,sy:1})}
  if(o.clutter!==false&&!b.lite){const k=b.r();const zz=d/2+(o.awning?1.4:.9)+(stilt>.3||o.porch?1:0);if(k<.6){barrel(b,-w/2+.5,stilt?0:.02,zz);barrel(b,-w/2+1.15,.02,zz+.1,.86)}if(k>.3){crate(b,w/2-.5,0,zz,.72,b.r(-.3,.3));crate(b,w/2-.55,.72,zz,.55,b.r(-.5,.5),b.pick(['fruit','veg','shroom']));solids.push({x:w/2-.5,z:zz,w:.4,d:.4,top:.72})}if(k>.5)sack(b,w/2-1.3,0,zz+.1);if(k<.4)pots(b,-w/2+2,0,zz,3)}
  return {solids,lamps,w:W+over*1.6,d:D+over*2,h:y+rise}}
// A great open market hall on turned columns.
export function hall(b,o={}){
  const w=o.w||14,d=o.d||9,h=o.h||4.4,solids=[],lamps=[],rise=d*.42
  b.box(0,-1.2,0,w+1.2,1.55,d+1.2,{l:L.temple,c:0xc4c0ae,b:.05});solids.push({x:0,z:0,w:w/2+.6,d:d/2+.6,top:.35});const n=round(w/3.4)
  for(let i=0;i<=n;i++)for(const s of [-1,1]){const x=-w/2+.3+(w-.6)*i/n,z=s*(d/2-.3);b.box(x,.35,z,.8,.4,.8,{l:L.stone,c:0xb0a998});b.cyl(x,.75,z,.28,.22,h-.75,{l:L.beam,c:0xa3482e,n:11});b.box(x,h-.1,z,.62,.24,.62,{l:L.beam,c:dark});solids.push({x,z,r:.4,h});if(i%2)lamp(b,x,h-.9,z-s*.7,lamps,.7)}
  for(const s of [-1,1])b.box(0,h,s*(d/2-.3),w+.6,.34,.34,{l:L.beam,c:dark});for(let i=0;i<=n;i++)b.box(-w/2+.3+(w-.6)*i/n,h+.1,0,.26,.3,d,{l:L.beam,c:dark})
  roof(b,w+2,d+2,h-.1,rise,{c:o.c||0xcdb078});solids.push({x:0,z:0,w:w/2+1,d:d/2+1,gable:rise+.1,eave:h,top:h+rise,bottom:h-.3});return {solids,lamps,w:w+2,d:d+2,h:h+rise}}
export function goods(b,kind,w,y,z){
  const f={fruit:()=>{for(let i=0;i<4;i++)basket(b,-w/2+.45+i*(w-.9)/3,y,z,.26,['fruit','berry','veg','fruit'][i])},fish:()=>{for(let i=0;i<3;i++){b.box(-w/2+.6+i*(w-1.2)/2,y,z,.8,.08,.6,{l:L.plank,c:0x7e8f8c});pile(b,-w/2+.6+i*(w-1.2)/2,y+.1,z,.3,'fish',9)}},
    herbs:()=>{for(let i=0;i<4;i++)i%2?pots(b,-w/2+.5+i*(w-1)/3,y,z,2):basket(b,-w/2+.5+i*(w-1)/3,y,z,.25,'herb')},cloth:()=>{for(let i=0;i<9;i++)b.cyl(-w/2+.35+(i%5)*(w-.7)/4.2,y+(i>4?.2:0)+.0,z-.25,.1,.1,.62,{l:L.cloth,c:cloths[i%8],n:8,rx:1});for(let i=0;i<5;i++)b.box(-w/2+.4+i*(w-.8)/4,y,z+.12,.5,.10+.05*(i%3),.34,{l:L.cloth,c:cloths[(i*3+1)%8],b:.03})},
    ore:()=>{for(let i=0;i<4;i++)crate(b,-w/2+.5+i*(w-1)/3,y,z,.4,b.r(-.3,.3),'ore')},pots:()=>{for(let i=0;i<4;i++)pots(b,-w/2+.5+i*(w-1)/3,y,z,2)},
    arms:()=>{for(let i=0;i<6;i++){const x=-w/2+.35+i*(w-.7)/5;b.at(x,y+.05,z,0,PI/2-.12,b.r(-.1,.1),1,()=>{b.box(0,-.1,0,.075,.72,.018,{l:L.metal,c:0xc6ced0,b:.008});b.box(0,-.14,0,.22,.05,.05,{l:L.metal,c:0xb08d4a});b.cyl(0,-.38,0,.022,.022,.25,{l:L.cloth,c:0x4a2f20,n:6})})}},
    egg:()=>{for(let i=0;i<4;i++)basket(b,-w/2+.45+i*(w-.9)/3,y,z,.25,i%2?'egg':'shroom')}};(f[kind]||f.fruit)()}
export function stall(b,o={}){
  const w=o.w||3.4,d=2.2,c=o.c||b.pick(cloths),solids=[],lamps=[]
  for(const x of [-1,1])for(const z of [-1,1])b.cyl(x*(w/2-.08),-.5,z*(d/2-.08),.065,.055,(z>0?2.35:2.85)+.5,{l:L.bark,c:wood,n:6})
  b.box(0,.86,d/2-.35,w,.07,.75,{l:L.plank,c:light,g:'x'});for(let i=0;i<round(w/.25);i++)b.box(-w/2+.125+i*w/round(w/.25),0,d/2-.02,.235,.86,.035,{l:L.plank,c:i%2?wood:light});for(const s of [-1,1])b.box(s*w/2,0,d/2-.35,.05,.86,.7,{l:L.plank,c:wood})
  b.cloth([-w/2-.25,2.9,-d/2-.1],[w/2+.25,2.9,-d/2-.1],[w/2+.25,2.32,d/2+.45],[-w/2-.25,2.32,d/2+.45],.1,{c,stripe:o.c2||0xe9dcc0,n:14,m:5})
  for(let i=0;i<14;i++){const k=(w+.5)/14,x=-w/2-.25+k*i;b.cloth([x,2.34,d/2+.45],[x+k,2.34,d/2+.45],[x+k*.72,2.06,d/2+.47],[x+k*.28,2.06,d/2+.47],0,{c:Math.floor(i/2)%2?o.c2||0xe9dcc0:c,n:1,m:3,wave:0,flutter:1})}
  goods(b,o.kind||'fruit',w,.93,d/2-.36);lamp(b,w/2-.3,2.05,d/2-.1,lamps,.25)
  crate(b,-w/2-.55,0,.4,.62,b.r(-.4,.4),b.pick(['fruit','veg','shroom','ore']));sack(b,w/2+.45,0,.5,.27);if(b.r()<.6)barrel(b,w/2+.5,0,-.3,.8)
  solids.push({x:0,z:d/2-.35,w:w/2,d:.42,top:.93},{x:0,z:0,w:w/2+.2,d:d/2+.2,top:2.6,bottom:2.35});return {solids,lamps,w:w+1.5,d:3}}
export function post(b,x,z,h,lamps,c){b.cyl(x,-.6,z,.11,.08,h+.6,{l:L.bark,c:wood,n:7,wob:.05});b.beam([x,h-.2,z],[x+.75,h-.05,z],.08,{c:dark});lamp(b,x+.66,h-.55,z,lamps,.3);if(c){b.cloth([x,h-.35,z+.02],[x,h-.35,z+.02+.01],[x-.02,h-1.9,z+.02],[x-.55,h-1.8,z+.02],0,{c,n:2,m:4})}}
export function garland(b,p,q,lamps,o={}){const n=round(hypot(q[0]-p[0],q[2]-p[2])/.75),P=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-(o.sag||1.4)*4*t*(1-t),p[2]+(q[2]-p[2])*t],a=atan2(q[0]-p[0],q[2]-p[2])
  for(let i=0;i<n;i++){const s=P(i/n),e=P((i+1)/n),m=P((i+.5)/n);b.beam(s,e,.018,{c:0x4a3a28,flat:1,l:L.cloth});if(i%3===1)b.ball(m[0],m[1]-.12,m[2],.085,{l:L.cloth,c:b.pick([0xffa040,0xff7a3a,0xffc860]),glow:7,n:6,m:5});else{const c=cloths[i%8],dx=sin(a)*.17,dz=cos(a)*.17;b.cloth([m[0]-dx,m[1],m[2]-dz],[m[0]+dx,m[1],m[2]+dz],[m[0]+.01,m[1]-.42,m[2]+.01],[m[0],m[1]-.42,m[2]],0,{c,n:1,m:3,wave:0,flutter:1})}}}
// A plank bridge from p to q at deck heights y0 and y1, arched by lift.
export function bridge(b,p,q,y0,y1,w,solids,lamps,o={}){
  const l=hypot(q[0]-p[0],q[1]-p[1]),a=atan2(q[0]-p[0],q[1]-p[1]),n=ceil(l/.42),lift=o.lift||0,Y=t=>y0+(y1-y0)*t+lift*4*t*(1-t)
  b.at(p[0],0,p[1],a,0,0,1,()=>{for(let i=0;i<n;i++){const t=(i+.5)/n;b.box(b.r(-.05,.05),Y(t)-.08,l*t,w+b.r(-.05,.12),.08,l/n-.03,{l:L.plank,c:b.pick([wood,light,0xa88a68]),g:'x',rx:-atan2(Y(min(1,t+.01))-Y(t-.01),.02*l)*.98})}
    const m=max(2,round(l/3));for(let i=0;i<=m;i++){const t=i/m;for(const s of [-1,1]){const x=s*(w/2-.05);b.cyl(x,(o.depth??-4),l*t,.16,.12,Y(t)+1.15-(o.depth??-4),{l:L.bark,c:wood,n:7,wob:.05});if(i<m){const u=(i+1)/m;b.beam([x,Y(t)-.2,l*t],[x,Y(u)-.2,l*u],.2,{c:dark});for(const h of [.95,.5])b.beam([x,Y(t)+h,l*t],[x,Y(u)+h,l*u],.075,{c:light})}if(lamps&&i%3===1&&s>0)lamp(b,x,Y(t)+1.5,l*t,lamps)}
      b.beam([-w/2,Y(t)-.25,l*t],[w/2,Y(t)-.25,l*t],.2,{c:dark})}
  })
  const k=max(1,ceil(l/4));for(let i=0;i<k;i++){const t0=i/k,t1=(i+1)/k,t=(t0+t1)/2;solids.push({x:p[0]+(q[0]-p[0])*t,z:p[1]+(q[1]-p[1])*t,w:l/k/2+.06,d:w/2,yaw:a-PI/2,ramp:Y(t1)-Y(t0)||1e-4,bottom0:Y(t0),bottom:min(Y(t0),Y(t1))-.35,top:max(Y(t0),Y(t1)),deck:true})}
}
