// Everything the ape can hold or strap on: swords, spears, axes, bows, arrows
// and hunter's armour. Carved from swept sections in one material, so a stick
// tied to a stone reads as wood, cord and chipped flint up close.
import * as T from 'three'
import {model} from './scene.js'
const {sin,cos,PI,abs,min,max,hypot,sqrt}=Math,tau=PI*2,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{lerp,smoothstep}=T.MathUtils
const WOOD=0,METAL=1,STONE=2,CORD=3,GLOW=4,BONE=5,HIDE=6
const hash=(x,y=0)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)}
// ---- one material, five finishes
const noise=`float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1)*.28+n3(p*4.3)*.17;}`
let shared
export function armMaterial(){
  if(shared)return shared;const m=shared=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute float finish;varying float vF;varying vec3 vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvF=finish;vO=position;')
    s.fragmentShader='varying float vF;varying vec3 vO;\n'+noise+`
      float high(vec3 p,float k){if(k<.5){float g=fb(vec3(p.x*26.,p.y*3.2,p.z*26.));return g*.7+.3*n3(vec3(p.x*120.,p.y*9.,p.z*120.));}
        if(k<1.5)return .5+.12*n3(vec3(p.x*170.,p.y*26.,p.z*170.))+.35*fb(p*11.);
        if(k<2.5)return fb(p*24.);if(k<3.5)return .5+.5*sin((p.y+p.x*.4)*420.)*.6+.3*n3(p*160.);if(k>5.5)return .4*fb(p*30.)+.6*smoothstep(.3,.7,n3(p*95.));return k>4.5?fb(vec3(p.x*30.,p.y*8.,p.z*30.)):.5;}\n`+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float hh=high(vO,vF);
        if(vF<.5){diffuseColor.rgb*=.52+.92*hh;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.36,.30),smoothstep(.62,.74,n3(vO*vec3(34.,5.,34.)+7.))*.75);}
        else if(vF<1.5){diffuseColor.rgb*=.66+.62*hh;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.085,.045),smoothstep(.60,.78,fb(vO*17.+3.))*.42);}
        else if(vF<2.5)diffuseColor.rgb*=.55+.9*hh;else if(vF<3.5)diffuseColor.rgb*=.5+.72*hh;else if(vF>4.5)diffuseColor.rgb*=.66+.62*hh;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vF<.5?.78:vF<1.5?mix(.26,.62,fb(vO*13.)):vF<2.5?.82:vF<3.5?.92:vF<4.5?.3:vF>5.5?.7:.55;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vF>.5&&vF<1.5?.86:0.;')
      .replace('#include <normal_fragment_maps>',`{float e=vF<.5?.0011:vF<1.5?.0003:vF<2.5?.0022:.0011;float bh=hh*e;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1);vec3 gr=sign(dt)*(dFdx(bh)*r1+dFdy(bh)*r2);normal=normalize(abs(dt)*normal-gr);}`)
      .replace('#include <emissivemap_fragment>','if(vF>3.5&&vF<4.5)totalEmissiveRadiance+=vColor.rgb*1.15;')}
  m.customProgramCacheKey=()=>'arms';return m
}
// ---- the carver
class Carver{
  constructor(){this.p=[];this.n=[];this.c=[];this.f=[];this.x=[];this.M=new T.Matrix4()}
  at(x,y,z,rx=0,ry=0,rz=0,s=1,run){const o=this.M.clone();this.M.multiply(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),typeof s==='number'?V(s,s,s):V(...s)));run();this.M=o;return this}
  // rows of points; wrap joins the last column to the first
  grid(rows,cols,at,color,finish,{wrap=true,flat=false}={}){
    const g=new T.BufferGeometry(),pos=[],idx=[],W=cols+1
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const q=at(i/cols,j/rows,i,j);pos.push(q[0],q[1],q[2])}
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*W+i,b=a+1,c=a+W,d=c+1;idx.push(a,b,d,a,d,c)}
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);let G=flat?g.toNonIndexed():g;G.computeVertexNormals();const P=G.attributes.position,N=G.attributes.normal
    if(wrap&&!flat)for(let j=0;j<=rows;j++){const a=j*W,b=a+cols,n=V(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,n.x,n.y,n.z);N.setXYZ(b,n.x,n.y,n.z)}
    const base=this.p.length/3,nm=new T.Matrix3().getNormalMatrix(this.M),v=V(),k=new T.Color();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);const col=typeof color==='function'?color(v.x,v.y,v.z):color;k.setHex(col);v.applyMatrix4(this.M);this.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z);this.c.push(k.r,k.g,k.b);this.f.push(finish)}
    const I=G.index?.array;for(let i=0;i<(I?.length||P.count);i++)this.x.push(base+(I?I[i]:i));return this}
  // a shaft with a slight bend, a few knots and closed ends
  pole(y0,y1,r0,r1=r0,{c=0x8a6440,f=WOOD,bend=.008,knots=.07,n=12,seed=1,rows=18}={}){return this.grid(rows+2,n,(u,v,i,j)=>{const end=j===0||j===rows+2,t=min(1,max(0,(j-1)/rows)),a=u*tau,k=1+knots*(hash(seed,Math.round(t*7))-.4)*sin(t*7*PI)**2+.03*sin(3*a+seed),r=end?0:(typeof r0==='function'?r0(t):lerp(r0,r1,t))*k;return [sin(a)*r+bend*sin(t*PI*1.7+seed),lerp(y0,y1,t),cos(a)*r+bend*.7*cos(t*PI*2.3+seed)]},c,f)}
  ball(x,y,z,r,c,f=WOOD,{sy=1,sx=1,sz=1,n=14,m=9,lump=0,flat=false,seed=1}={}){return this.grid(m,n,(u,v,i,j)=>{const a=(i%n)/n*tau,b=v*PI,k=r*(1+lump*(hash(i%n+seed*9,j)-.5));return [x+sin(a)*sin(b)*k*sx,y-cos(b)*k*sy,z+cos(a)*sin(b)*k*sz]},c,f,{flat})}
  // cord wound around a shaft
  wrap(y0,y1,r,c=0x6b4a2c,{turns=0,t=.007,f=CORD,cross=0}={}){turns||=max(2,Math.round((y1-y0)/(t*1.75)));const go=s=>this.grid(turns*14,5,(u,v)=>{const a=v*turns*tau*s,b=u*tau,R=r+t*.55+cos(b)*t;return [sin(a)*R,lerp(y0,y1,v)+sin(b)*t,cos(a)*R]},c,f);go(1);if(cross)go(-1);return this}
  ring(y,r,t,c=0xb8923e,f=METAL,h=1){return this.grid(20,8,(u,v)=>{const a=v*tau,b=u*tau,R=r+cos(b)*t;return [sin(a)*R,y+sin(b)*t*h,cos(a)*R]},c,f)}
  // a blade: width and thickness along its length, ground to an edge
  blade(y0,y1,w,t,c,f=METAL,{rows=16,spine=.34,chip=0,curve=0,seed=2,flat=false,edge}={}){
    const shape=[[-1,0],[-spine,1],[spine,1],[1,0],[spine,-1],[-spine,-1]]
    return this.grid(rows,6,(u,v,i,j)=>{const [a,b]=shape[i%6],W=w(v)*(1-(abs(a)===1?chip*hash(j*3.1+seed,a):0)),y=lerp(y0,y1,v);return [a*W+curve*v*v+(a<0?0:0),y,b*t(v)]},(x,y)=>edge&&abs(x-curve*((y-y0)/(y1-y0))**2)>w((y-y0)/(y1-y0))*.8?edge:c,f,{flat:flat||f===STONE})}
  // a flat profile [x,y] given thickness that thins toward chosen edges
  plate(pts,z,c,f=METAL,{edge,flat=true}={}){const n=pts.length,mid=pts.reduce((a,b)=>[a[0]+b[0]/n,a[1]+b[1]/n],[0,0]);return this.grid(4,n,(u,v,i,j)=>{const q=pts[i%n],h=q[2]??1,k=[0,.72,1,.72,0][j],s=[-1,-1,0,1,1][j];return [lerp(mid[0],q[0],j===0||j===4?0:k===1?1:.8),lerp(mid[1],q[1],j===0||j===4?0:k===1?1:.8),s*z*(k===1?0:1)]},(x,y,Z)=>edge&&abs(Z)<z*.4?edge:c,f,{flat})}
  tube(path,r,c,f=WOOD,{n=9,rows=30}={}){const F=V(),R=V(),U=V();return this.grid(rows,n,(u,v)=>{const q=path(v),a=path(min(1,v+.01)),b=path(max(0,v-.01));F.set(a[0]-b[0],a[1]-b[1],a[2]-b[2]).normalize();R.set(1,0,0).addScaledVector(F,-F.x).normalize();U.crossVectors(F,R);const k=typeof r==='function'?r(v):r,A=u*tau;return [q[0]+(R.x*cos(A)+U.x*sin(A))*k,q[1]+(R.y*cos(A)+U.y*sin(A))*k,q[2]+(R.z*cos(A)+U.z*sin(A))*k]},c,f)}
  done(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('finish',new T.Float32BufferAttribute(this.f,1));g.setIndex(this.x);return g}
}
export const carve=run=>{const b=new Carver();run(b);return b.done()}
const lash=(b,y0,y1,r)=>{b.wrap(y0,y1,r,0xb79a62,{t:.0062});b.wrap(y0+.01,y1-.01,r+.006,0x9a7c48,{t:.005,turns:3,cross:1})}
const flint=0x8b9094,iron=0xaeb6bb,dark=0x33363c,pale=0xe6d9bd
const axeHead=(k=1,out=.2,up=.13)=>[[.018*k,-.055],[.10*k,-.05],[out*k,-up-.03],[(out+.035)*k,0],[out*k,up+.02],[.09*k,.045],[.018*k,.055],[-.055*k,.045],[-.07*k,0],[-.055*k,-.045]]
const leafTip=(w)=>v=>w*max(.012,(v<.28?lerp(.45,1,smoothstep(v,0,.28)):Math.pow(max(0,1-(v-.28)/.72),.8)))
// ---- shapes. y runs along the weapon, the grip sits at 0, x is the edge.
const make={
  club(b){b.pole(-.16,.84,t=>t>.93?.062*sqrt(max(0,1-((t-.93)/.075)**2))+.004:.021+.045*smoothstep(t,.3,.85),0,{c:0x80603f,seed:5,bend:.012,knots:.2,rows:34,n:14});for(let i=0;i<7;i++){const a=i*2.4,y=.5+i*.045;b.at(sin(a)*.052,y,cos(a)*.052,PI/2*cos(a),0,-PI/2*sin(a),1,()=>b.pole(-.01,.045,.011,.002,{c:pale,f:BONE,knots:0,bend:0,rows:3,n:7}))}b.wrap(-.13,.10,.024,0x5d4128)},
  stoneaxe(b){b.pole(-.24,.66,.021,.024,{c:0x8b6845,seed:7,bend:.012});b.at(.0,.56,0,0,0,0,1,()=>b.plate([[-.09,-.045],[.02,-.055],[.14,-.085],[.185,-.03],[.19,.03],[.14,.085],[.02,.05],[-.09,.035]],.03,flint,STONE));lash(b,.47,.65,.03);b.wrap(-.2,.02,.022,0x5d4128)},
  ironaxe(b){b.pole(-.32,.72,.02,.021,{c:0x6d4a2c,seed:9,bend:.006,knots:.03});b.at(0,.62,0,0,0,0,1.12,()=>b.plate(axeHead(1,.18,.14),.024,iron,METAL,{edge:0xe6edf0}));b.ring(.57,.024,.006,dark);b.ring(.68,.024,.006,dark);b.wrap(-.28,.05,.021,0x7a3b26);b.ball(0,-.325,0,.029,dark,METAL)},
  stormhammer(b){b.pole(-.38,.74,.022,.024,{c:0x3f3448,seed:4,bend:.004,knots:.02});b.at(0,.70,0,0,0,PI/2,1,()=>{for(const s of [-1,1])b.grid(12,20,(u,v)=>{const a=u*tau,R=[.055,.06,.07,.088,.1,.108,.112,.122,.13,.118,.09,.05,0][Math.round(v*12)];return [sin(a)*R,s*(.02+v*.19),cos(a)*R]},0xc79a45,METAL);b.pole(-.05,.05,.066,.066,{c:dark,f:METAL,knots:0,bend:0});b.ball(0,-.20,0,.058,0xc79bff,GLOW);b.ball(0,.20,0,.058,0xc79bff,GLOW)});b.ring(.62,.028,.008);b.wrap(-.34,.1,.023,0x5a3f86);b.ball(0,-.39,0,.036,0xc79a45,METAL)},
  woodsword(b){b.blade(.055,.80,v=>.034*(v>.86?sqrt(max(0,1-((v-.86)/.14)**2))*.98+.02:1),v=>.0125*(1-.35*v),0xb08a5c,WOOD,{spine:.62,chip:.13,rows:20});b.pole(-.19,.07,.019,.018,{c:0x7c5a3a,seed:2,bend:.002});b.at(0,.052,0,0,0,PI/2,1,()=>b.pole(-.115,.115,.017,.015,{c:0x6e4e30,seed:6}));lash(b,.028,.078,.021);b.wrap(-.16,.02,.019,0x5d4128);b.ball(0,-.20,0,.026,0x6e4e30,WOOD,{lump:.12})},
  cinderblade(b){b.blade(.07,.98,v=>.05*(v>.8?1-(v-.8)/.2*.94:1-.12*sin(v*4)),v=>.013*(1-.5*v),0x2c2627,METAL,{rows:26,curve:.05,edge:0xff7a2a});for(let i=0;i<9;i++)b.at(.05*((i+1)/10)**2,.15+i*.085,0,0,0,(i%2?.5:-.5),1,()=>b.blade(-.035,.035,v=>.006*sin(PI*v)+.0005,()=>.0145,0xff5a1c,GLOW,{rows:4}));b.at(0,.06,0,0,0,PI/2,1,()=>b.blade(-.15,.15,v=>.026*(1-.5*abs(v-.5)*2)+.004,()=>.02,0x5a3a2c,METAL,{rows:10}));b.ball(0,.06,.014,.02,0xff7a2a,GLOW);b.pole(-.2,.05,.018,.018,{c:0x241c1c,f:CORD,knots:0,bend:0});b.wrap(-.18,.03,.018,0x7a2418);b.ball(0,-.215,0,.03,0x5a3a2c,METAL)},
  judgeblade(b){b.blade(.08,1.12,v=>.064*(v>.84?1-(v-.84)/.16*.96:1-.18*v),v=>.016*(1-.45*v),0x4a4458,METAL,{rows:24,edge:0xb9a8e8});b.blade(.12,.92,v=>.012*(1-v)+.0015,()=>.0172,0xa86cff,GLOW,{rows:10});b.at(0,.075,0,0,0,PI/2,1,()=>b.blade(-.19,.19,v=>.03*(.55+.9*abs(v-.5)),()=>.024,0xc79a45,METAL,{rows:12}));b.ball(0,.075,.02,.03,0xb98cff,GLOW);b.ball(0,.075,-.02,.03,0xb98cff,GLOW);b.pole(-.3,.06,.019,.019,{c:0x2a2430,f:CORD,knots:0,bend:0});b.wrap(-.27,.03,.019,0x3c2a5c);b.ball(0,-.32,0,.036,0xc79a45,METAL)},
  woodspear(b){b.pole(-.86,.86,.019,.017,{c:0x9a7650,seed:8,bend:.014,knots:.12,rows:30});b.pole(.84,1.10,.018,.0015,{c:0x4e3522,seed:8,bend:0,knots:0});b.wrap(-.13,.13,.018,0x5d4128)},
  stonespear(b){b.pole(-.90,.92,.018,.017,{c:0x86623f,seed:11,bend:.012,knots:.1,rows:30});b.blade(.86,1.13,leafTip(.052),v=>.014*(1-.55*v),flint,STONE,{chip:.24,rows:9});lash(b,.84,.95,.02);b.wrap(-.14,.14,.018,0x5d4128);for(let i=0;i<3;i++)b.at(sin(i*2)*.02,.83,cos(i*2)*.02,.5*cos(i*2),0,PI-.4*sin(i*2),1,()=>b.blade(0,.13,v=>.016*sin(PI*min(1,v+.12)),()=>.0015,[0xb0452c,0xe0cfa0,0x3f6a5c][i],CORD,{rows:6}))},
  ironspear(b){b.pole(-.94,.90,.018,.018,{c:0x6d4a2c,seed:12,bend:.004,knots:.02,rows:30});b.pole(.80,.93,.024,.017,{c:dark,f:METAL,knots:0,bend:0});b.blade(.90,1.24,leafTip(.056),v=>.013*(1-.6*v),iron,METAL,{rows:16,edge:0xe6edf0});b.at(0,.90,0,0,0,PI/2,1,()=>b.blade(-.085,.085,v=>.012*sin(PI*v)+.002,()=>.009,iron,METAL,{rows:8}));b.wrap(-.16,.16,.018,0x7a3b26);b.pole(-1.0,-.92,.004,.021,{c:dark,f:METAL,knots:0,bend:0})},
  rimespear(b){b.pole(-.94,.88,.019,.019,{c:0x55707c,seed:13,bend:.006,knots:.05,rows:30});for(const [x,h,r] of [[0,1.30,0],[-.075,1.10,.24],[.075,1.10,-.24]])b.at(x,.88,0,0,0,r,1,()=>b.blade(0,h-.88,leafTip(.036),v=>.02*(1-.8*v),0xb9efff,GLOW,{rows:7,flat:true}));b.ball(0,.87,0,.045,0xdcebf0,STONE,{lump:.2,flat:true});b.ring(.80,.022,.007,0xdfe9ee);b.wrap(-.16,.16,.019,0x2f5a78)},
  tidespear(b){b.pole(-.94,.88,.018,.018,{c:0x2c5a5c,seed:14,bend:.004,knots:.02,rows:30});b.at(0,.86,0,0,0,0,1,()=>b.blade(0,.46,v=>.07*sin(PI*min(1,v*.86+.14))**.8*(1-v*.35)+.002,v=>.013*(1-.6*v),0x54e0d0,METAL,{rows:18,curve:.10,edge:0xd8fff6}));b.ball(-.05,.92,0,.032,0x7dfff0,GLOW);b.ring(.86,.022,.009,0xc79a45);b.ring(.80,.022,.006,0xc79a45);b.wrap(-.16,.16,.018,0x1f7a78);b.ball(0,-.95,0,.028,0xc79a45,METAL)},
  woodbow(b){b.tube(v=>{const s=v*2-1;return [.006*sin(v*9),s*.66,-.02+.20*s*s-.03*sin(PI*v)]},v=>.007+.013*sin(PI*v),0x93683f,WOOD);b.wrap(-.06,.07,.02,0x5d4128)},
  gloombow(b){b.tube(v=>{const s=v*2-1,a=abs(s);return [0,s*.76,.30*a**1.5-(a>.8?(a-.8)*.9:0)]},v=>.007+.017*sin(PI*v)**.7,0x3a2b4e,WOOD);for(const s of [-1,1])for(let i=0;i<4;i++)b.at(0,s*(.24+i*.13),.30*(.31+i*.17)**1.5-.012,s*(-.9),0,0,1,()=>b.blade(0,.075-.01*i,v=>.012*(1-v)+.001,()=>.006,0xb98cff,GLOW,{rows:4,flat:true}));b.wrap(-.07,.08,.023,0x6a4a9a);b.ring(.09,.022,.006,0xc79a45);b.ring(-.08,.022,.006,0xc79a45)}
}
const head={arrow:[0x4e3522,WOOD,.010,.05],'arrow-bone':[pale,BONE,.013,.07],'arrow-iron':[iron,METAL,.015,.08],'arrow-fire':[0xff7a2a,GLOW,.017,.075],'arrow-venom':[0xb6f03a,GLOW,.013,.08]}
const arrowGeo=new Map()
export function arrowGeometry(id='arrow'){if(!arrowGeo.has(id))arrowGeo.set(id,carve(b=>{const [c,f,w,l]=head[id]||head.arrow;b.pole(0,.74,.0052,.0052,{c:0xb89568,knots:0,bend:0,n:6,rows:2});b.blade(.73,.74+l,v=>w*(1-v)+.0006,v=>w*.42*(1-v)+.0004,c,f,{rows:4,spine:.2});b.wrap(.70,.735,.0055,0x5d4128,{t:.002,turns:4});const k={arrow:0xd8cba8,'arrow-bone':0xefe8d8,'arrow-iron':0x3f6a8c,'arrow-fire':0xc0391c,'arrow-venom':0x4f8a2c}[id]||0xd8cba8;for(let i=0;i<3;i++)b.at(0,0,0,0,i*tau/3,0,1,()=>b.grid(5,1,(u,v)=>[.004+u*.026*smoothstep(v,0,.25)*(1-smoothstep(v,.55,1)),.03+v*.15,0],k,CORD,{wrap:false}))}));return arrowGeo.get(id)}
export const arrowMesh=id=>{const m=new T.Mesh(arrowGeometry(id),armMaterial());m.castShadow=true;return m}
// ---- hunter's armour, one plain set of shapes in five materials
const cloth={reed:[0x7d8a48,HIDE,0x6b4a2c,CORD],pyre:[0x5c2f22,HIDE,0xc76a34,METAL],rime:[0xa9c4cc,STONE,0x3f6f8c,CORD],bloom:[0xa65478,HIDE,0xe6d0dc,CORD],eclipse:[0x3a3150,METAL,0xb98c46,METAL]}
const plateRow=(b,c,f,n,r,h,a0,a1,y,out=1.0)=>{for(let j=0;j<n;j++)b.grid(4,10,(u,v)=>{const a=lerp(a0,a1,u),k=r*(1+.07*j*0+.10*sin(PI*v)*out)+.004*j;return [sin(a)*k,y-j*h*.68-v*h,cos(a)*k]},c,f,{wrap:false})}
const wear={
  helmet(b,[c,f,d,g],k){b.grid(6,26,(u,v)=>{const a=u*tau,B=v*PI/2,R=.128;return [sin(a)*R*cos(B)*1.0,.155+sin(B)*.118,.015+cos(a)*R*1.12*cos(B)]},c,f);b.at(0,.158,.015,0,0,0,[1,1,1.12],()=>b.ring(0,.130,.012,d,g));if(k==='pyre')for(const s of [-1,1])b.at(s*.12,.2,.02,0,0,-s*.7,1,()=>b.pole(0,.13,.02,.002,{c:pale,f:BONE,knots:0,bend:.01,rows:6}));if(k==='rime')for(let i=0;i<5;i++)b.at((i-2)*.035,.235-abs(i-2)*.012,.05,-.5,0,-(i-2)*.25,1,()=>b.blade(0,.1-abs(i-2)*.014,v=>.014*(1-v)+.001,()=>.008,0xb9efff,GLOW,{rows:3,flat:true}));if(k==='reed')b.at(.11,.17,.03,-.5,0,-.35,1,()=>b.blade(0,.2,v=>.022*sin(PI*min(1,v+.08)),()=>.0015,0xb0452c,CORD));if(k==='bloom')for(let i=0;i<7;i++){const a=i*tau/7;b.at(.115+.02*0,.175,.09,.0,.8,a,1,()=>b.blade(.008,.05,v=>.016*sin(PI*min(1,v+.1)),()=>.002,0xff9ac8,CORD,{rows:5}))}if(k==='eclipse'){b.ball(0,.20,.155,.022,0xb98cff,GLOW)}},
  shoulder(b,[c,f,d,g],k){plateRow(b,c,f,3,.105,.085,-1.5,1.5,.085);b.grid(5,12,(u,v)=>{const a=u*tau,B=v*PI/2;return [sin(a)*.11*cos(B),.075+sin(B)*.05,cos(a)*.11*cos(B)]},c,f);for(const a of [-1.3,0,1.3])b.ball(sin(a)*.115,.07,cos(a)*.115,.012,d,METAL);if(k==='pyre'||k==='eclipse')b.at(0,.11,0,0,0,0,1,()=>b.pole(0,.08,.022,.002,{c:k==='pyre'?pale:0xb98c46,f:k==='pyre'?BONE:METAL,knots:0,bend:0,rows:4}))},
  strap(b,[c,f,d,g]){},
  gloves(b,[c,f,d,g]){b.grid(6,18,(u,v)=>{const a=u*tau,r=lerp(.064,.051,v)*(1+.05*sin(PI*v));return [lerp(-.03,.15,v),cos(a)*r*1.0,sin(a)*r]},c,f);for(const x of [.0,.06,.12])b.grid(20,6,(u,v)=>{const a=v*tau,B=u*tau,R=lerp(.066,.053,(x+.03)/.18)+cos(B)*.005;return [x+sin(B)*.008,cos(a)*R,sin(a)*R]},d,g)},
  boots(b,[c,f,d,g]){b.grid(7,16,(u,v)=>{const a=lerp(-1.9,1.9,u),r=lerp(.083,.066,v)*(1+.08*sin(PI*v));return [sin(a)*r,lerp(.02,-.24,v),cos(a)*r+.006]},c,f,{wrap:false});for(const y of [-.03,-.19])b.at(0,y,0,0,0,0,1,()=>b.ring(0,lerp(.086,.072,(-y)/.24),.006,d,g));b.ball(0,.02,.075,.036,c,f,{sz:.6})}
}
// ---- cache and assembly
const glb={ironsword:.80,broadsword:.86,boneblade:.80,cleaver:.78,longbow:.86,vinebow:.92},parts=new Map()
const mesh=g=>{const m=new T.Mesh(g,armMaterial());m.castShadow=m.receiveShadow=true;return m}
async function loadBaseArms(){await Promise.all(Object.entries(glb).map(async([id,k])=>{if(parts.has(id))return;const o=await model(id);o.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true}});const h=new T.Group();h.add(o);h.scale.setScalar(k);if(id.endsWith('bow'))h.rotation.y=0;const w=new T.Group();w.add(h);parts.set(id,w)}))}
function baseWeapon(id){if(id==='fists'||!id)return new T.Group();if(!parts.has(id)){if(!make[id])return new T.Group();const g=new T.Group();g.add(mesh(carve(make[id])));parts.set(id,g)}return parts.get(id).clone()}
function baseArmour(set,part){const id=set+':'+part;if(!parts.has(id))parts.set(id,carve(b=>wear[part](b,cloth[set],set)));return mesh(parts.get(id))}
const baseQuiver=(()=>{let g;return ()=>{g||=carve(b=>{b.grid(8,16,(u,v)=>{const a=u*tau,r=lerp(.05,.062,v);return [sin(a)*r,lerp(-.24,.24,v),cos(a)*r*.8]},0x6b4428,HIDE);b.ball(0,-.24,0,.05,0x4e3018,HIDE,{sy:.4,sz:.8});b.at(0,.235,0,0,0,0,[1,1,.8],()=>b.ring(0,.062,.009,0xc9a45c,CORD));b.at(0,-.1,0,0,0,0,[1,1,.8],()=>b.ring(0,.056,.008,0xc9a45c,CORD))});return mesh(g)}})()
// where the business end is, and where the string is tied
export const reachOf={fists:.06,club:.80,stoneaxe:.60,ironaxe:.68,stormhammer:.74,woodsword:.78,boneblade:.78,ironsword:.86,cleaver:.76,broadsword:.96,cinderblade:.96,judgeblade:1.1,woodspear:1.08,stonespear:1.12,ironspear:1.22,rimespear:1.28,tidespear:1.3}
export const nocks={woodbow:[.655,.175],longbow:[.725,.108],vinebow:[.685,.205],gloombow:[.75,.10]}

// The Meshy models have grip, head and holster origins baked into their GLBs.
// Keep the basic carvings immediately usable during a download or offline.
const hunt = new Set(['club','stoneaxe','ironaxe','stormhammer','woodsword','boneblade',
  'cleaver','cinderblade','judgeblade','stonespear','rimespear','tidespear',
  'quiver','reed','pyre','rime','eclipse'])
const loaded = new Map(), loading = new Map()
function fetchGear(id){
  if(!loading.has(id)){
    const request=model('hunt/'+id).then(o=>{
      o.traverse(q=>{if(q.isMesh)q.castShadow=q.receiveShadow=true})
      loaded.set(id,o)
      return o
    }).catch(error=>{loading.delete(id);throw error})
    loading.set(id,request)
  }
  return loading.get(id)
}
function mount(id,basic){
  if(!hunt.has(id))return basic()
  if(loaded.has(id))return loaded.get(id).clone()
  const socket=new T.Group()
  socket.add(basic())
  fetchGear(id).then(o=>socket.clear().add(o.clone()))
    .catch(e=>console.warn('Using basic gear for '+id,e))
  return socket
}
export async function loadArms({catalog=false}={}){
  await Promise.all([loadBaseArms(),...(catalog?[...hunt].map(fetchGear):[])])
}
export const weaponMesh=id=>mount(id,()=>baseWeapon(id))
export function armourMesh(set,part){
  const basic=()=>baseArmour(set,part)
  return part==='helmet'?mount(set,basic):basic()
}
export const quiverMesh=()=>mount('quiver',baseQuiver)
