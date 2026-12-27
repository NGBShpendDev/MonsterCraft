// The jungle. Trees use two mesh levels and lit impostors, undergrowth is
// grown cell by cell around the player. Every client grows the same forest.
import {climateGLSL} from './climate.js'
import * as T from 'three'
import {bindBark} from '../ape/bark-surface.js'
import {outposts} from './outposts.js'
import {heart,passes} from './frontier.js'
import {onWharf} from './boroughs.js'
import {size,half,weights,settlements,dens,temple,start,denAt,settlementAt} from './layout.js'
import {hash,random,clamp,noise,smooth} from './noise.js'
import {height,maskAt,normalAt,addSolid,removeSolid} from './world.js'
import {noiseGLSL,sky} from './gfx.js'
const STEP=5.4,TC=48,PC=16,grid=size/PC,offset=(size-heart)/(2*PC)
const treeKey=(i,j)=>i*128+j
// Keep original 16m cell seeds, including the harvest IDs in old saves.
// Wrapped coordinates fit into the existing 256-wide network ID space.
const plantKey=(i,j)=>((i-offset+grid)%grid)*256+((j-offset+grid)%grid)
// Index clearings once, outside the per-candidate foliage loop.
const plots=new Map(),plot=(x,z)=>Math.floor(x/48)*128+Math.floor(z/48)
for(const p of [...passes,...outposts.map(([x,z])=>({x,z,r:10}))]){
  for(let x=p.x-p.r;x<p.x+p.r+48;x+=48)for(let z=p.z-p.r;z<p.z+p.r+48;z+=48){
    const k=plot(x,z)
    if(!plots.has(k))plots.set(k,[])
    plots.get(k).push(p)
  }
}
const clearing=(x,z)=>plots.get(plot(x,z))?.some(p=>Math.abs(x-p.x)<p.r&&Math.abs(z-p.z)<p.r)
export const treeKinds=['cypress','kapok','broad','mangrove','palm','dead']
const trunk={cypress:1.15,kapok:1.5,broad:.46,mangrove:.75,palm:.26,dead:.6}
export const wood={cypress:9,kapok:14,broad:6,mangrove:6,palm:4,dead:5}
export const trees=[],treeCells=new Map()
const pick=(r,list)=>{let s=0;for(const [,w] of list)s+=w;r*=s;for(const [k,w] of list){if((r-=w)<=0)return k}return list[0][0]}
export function growTrees(variants){
  const M=Math.floor(heart/STEP),margin=Math.ceil((size-heart)/(2*STEP))+1
  for(let j=-margin;j<M+margin;j++)for(let i=-margin;i<M+margin;i++){
    const id=i>=0&&i<M&&j>=0&&j<M?j*M+i:100000+(j+margin)*(M+2*margin)+i+margin
    const x=(i+.15+.7*hash(i,j,1))*STEP-heart/2,z=(j+.15+.7*hash(i,j,2))*STEP-heart/2
    if(Math.max(Math.abs(x),Math.abs(z))>half*.93)continue
    const y=height(x,z);if(y<-1.15)continue
    const w=weights(x,z),jungle=maskAt(x,z,3),patch=noise(x*.021,z*.021,77)
    let d=.30*w[0]+(.62+.3*jungle)*w[1]+.27*w[2]+.10*w[3]+.26*w[4];d*=clamp(1+patch*1.5,.12,1.7)
    if(hash(i,j,3)>d)continue
    if(maskAt(x,z,0)>.06||maskAt(x+3,z,0)>.1||maskAt(x-3,z,0)>.1||maskAt(x,z+3,0)>.1||maskAt(x,z-3,0)>.1)continue
    if(clearing(x,z)||settlementAt(x,z,7)||denAt(x,z,-3)||Math.hypot(x-temple.x,z-temple.z)<temple.r||Math.hypot(x-start.x,z-start.z)<13)continue
    const n=normalAt(x,z);if(n.y<.8)continue
    const r=hash(i,j,4),wet=y<.55
    const kind=wet?pick(r,[['cypress',w[0]*1.3+w[1]*.3+w[4]*.5],['mangrove',w[0]*.35+w[2]*1.4],['dead',w[4]*.8+w[0]*.08]]):
      pick(r,[['cypress',w[0]*.75+w[4]*.35],['kapok',w[1]*.34+w[0]*.05],['broad',w[0]*.6+w[1]*.72+w[2]*.3+w[3]*.7],['mangrove',w[2]*.45*(y<1.6?1:0)],['palm',w[0]*.28+w[1]*.22+w[2]*.95],['dead',w[4]*.9+w[3]*.22+w[0]*.03]])
    const v=Math.floor(hash(i,j,5)*variants[kind]),s=(.72+.5*hash(i,j,6))*(kind==='kapok'?.95:1)
    const t={id,kind,v,x,y:y-.12,z,s,yaw:hash(i,j,7)*6.283,tint:hash(i,j,8),r:trunk[kind]*s,hp:3+Math.round(wood[kind]*.4)}
    trees.push(t);t.solid=addSolid({x,z,r:t.r,h:12*s,tree:t})
    const k=treeKey(Math.floor((x+half)/TC),Math.floor((z+half)/TC));let c=treeCells.get(k);if(!c)treeCells.set(k,c=[]);c.push(t)
  }
}
export const byId=()=>new Map(trees.map(t=>[t.id,t]))
// ---- undergrowth and pickables
export const pick_={herb:'herb',reed:'fibre',rock:'stone',log:'wood',flower:'petal',root:'resin',tuft:'fibre'}
export const taken=new Set(),covered=new Map()
// Floors and camp furniture press the undergrowth flat.
export function cover(x,z,w,on,variants){for(let i=Math.floor((x-w+half)/PC);i<=Math.floor((x+w+half)/PC);i++)for(let j=Math.floor((z-w+half)/PC);j<=Math.floor((z+w+half)/PC);j++){if(i<0||j<0||i>=grid||j>=grid)continue;for(const o of cell(i,j,variants))if(Math.abs(o.x-x)<w&&Math.abs(o.z-z)<w){const n=(covered.get(o.id)||0)+(on?1:-1);if(n>0)covered.set(o.id,n);else covered.delete(o.id)}}}
const cells=new Map()
export function cell(ci,cj,variants){
  const k=plantKey(ci,cj);let c=cells.get(k);if(c)return c
  c=[];cells.set(k,c)
  const rnd=random(k*7919+13),x0=ci*PC-half,z0=cj*PC-half
  const w=weights(x0+8,z0+8),jungle=maskAt(x0+8,z0+8,3)
  for(let i=0;i<150;i++){
    const x=x0+rnd()*PC,z=z0+rnd()*PC,r=rnd(),r2=rnd(),r3=rnd(),r4=rnd()
    const y=height(x,z);if(y<-1.5)continue
    const path=maskAt(x,z,0),town=settlementAt(x,z,1);if(path>.22&&r2>.06)continue
    const den=denAt(x,z,-6),n=normalAt(x,z),wet=maskAt(x,z,1)
    const clump=noise(x*.09,z*.09,5)*.5+.5,open=noise(x*.035,z*.035,9)*.5+.5
    let kind,s=.75+.55*r3
    if(y<-.08){if(y<-1.1)continue
      if(r<.055*w[0]+.02&&y<-.25&&clump>.45)kind='lily';else if(r<.30&&clump>.52&&y>-.75)kind='reed';else if(r<.315)kind='log';else continue}
    else if(n.y<.72){if(r<.03)kind='rock';else if(r<.25&&n.y>.55)kind='fern';else continue}
    else kind=pick(r,[['tuft',46*(.35+open)],['fern',(7+17*jungle)*clump],['ear',(1.5+7*jungle)*clump*(y<9?1:.2)],['banana',(.4+3.4*jungle)*clump],['palmetto',(3+4*w[2])*clump],['bush',5+3*jungle],['reed',wet*(y<.7?22:1.5)*clump],['flower',2.1*open],['herb',.75],['rock',.5+4.5*w[3]],['log',.32+.2*w[0]],['root',.5*jungle+.3*w[0]],['none',10+46*w[3]+18*w[4]+16*(1-clump)]])
    if(kind==='none')continue
    const small=kind==='tuft'||kind==='herb'||kind==='flower'||kind==='fern'
    if(onWharf(x,z,.3))continue
    const outer=Math.max(Math.abs(x),Math.abs(z))>732
    if(outer&&clearing(x,z)&&(!small||r2>.35))continue
    if(outer&&!town&&path<.19&&y>0&&n.y>.83){
      // Seed drifts of a single species across adjacent cells, with
      // meadows on dry slopes and reeds following the high-water line.
      const drift=noise(x*.116,z*.116,178)+.52*noise(x*.31,z*.31,210)
      if(drift>.35&&kind==='tuft'){
        if(wet>.6&&y<1.15)kind='reed'
        else if(jungle>.54&&drift>.5)kind='fern'
        else if(drift>.54||w[3]>.56&&r2>.72)kind='flower'
      }
      if(kind==='fern'||kind==='flower'||kind==='tuft')s*=.92+.33*clamp(drift+.48)
    }
    if((den||town)&&(!small||r2>.35||town&&path>.05))continue
    if(kind==='rock')s=.35+r3*r3*(w[3]>.4?1.9:1.1);if(kind==='log')s=.7+.4*r3;if(kind==='tuft')s*=.62+.7*clump
    const flat=kind==='lily'
    c.push({id:k*160+i,kind,v:Math.floor(r4*variants[kind]),x,y:flat?.0:y-(kind==='rock'?.12*s:.03),z,s,yaw:r2*62.8%6.283,tint:r4*17%1,nx:flat?0:n.x*.6,nz:flat?0:n.z*.6})
    const o=c[c.length-1]
    if(kind==='rock'&&s>.75||kind==='log'){
      o.solid=kind==='log'?logWall(o):{x,z,r:s*.62,top:undefined,h:s*.8,plant:o}
      if(!taken.has(o.id))addSolid(o.solid)
    }
  }
  return c
}
import {wall} from '../ape/parkour.js'
function logWall(o){const a=wall(o.x,o.z,2.3*o.s,.34*o.s,o.y+.66*o.s,-o.yaw);a.plant=o;return a}
// A reconnect has plant IDs, but no gather coordinates. Update collisions
// for cells already in memory. Unvisited cells use taken when they grow.
export function setTaken(id,gone){
  if(taken.has(id)===gone)return
  const solid=cells.get(Math.floor(id/160))?.find(o=>o.id===id)?.solid
  if(gone){taken.add(id);if(solid)removeSolid(solid)}
  else{taken.delete(id);if(solid)addSolid(solid)}
}
export function plantsNear(x,z,r,variants,out=[]){
  out.length=0;for(let i=Math.floor((x-r+half)/PC);i<=Math.floor((x+r+half)/PC);i++)for(let j=Math.floor((z-r+half)/PC);j<=Math.floor((z+r+half)/PC);j++){if(i<0||j<0||i>=grid||j>=grid)continue
    for(const o of cell(i,j,variants))if(pick_[o.kind]&&!taken.has(o.id)&&!covered.has(o.id)&&(o.x-x)**2+(o.z-z)**2<r*r)out.push(o)}
  return out
}
export function treesNear(x,z,r,out=[]){
  out.length=0;for(let i=Math.floor((x-r+half)/TC);i<=Math.floor((x+r+half)/TC);i++)for(let j=Math.floor((z-r+half)/TC);j<=Math.floor((z+r+half)/TC);j++)for(const t of treeCells.get(treeKey(i,j))||[])if(!t.gone&&(t.x-x)**2+(t.z-z)**2<r*r)out.push(t)
  return out
}
// ---- drawing
const plantGLSL=`
attribute vec4 iA,iB;attribute vec4 extra;uniform float time,gust,lodNear,lodFar;uniform vec4 walkers[5];uniform vec3 eyeAt;
varying vec4 vExtra;varying float vFade,vTint;varying vec3 vPlant;
vec3 turnP;
vec3 spin(vec3 p){float s=sin(iB.x),c=cos(iB.x);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}
vec3 plant(vec3 p){
  float d=distance(iA.xz,eyeAt.xz);float grow=smoothstep(lodFar,lodFar*.86,d);vFade=d;vTint=iB.y;vExtra=extra;
  vec3 q=spin(p)*iA.w*mix(SHRINK,1.,grow);q.y-=dot(q.xz,iB.zw)*1.;
  float sway=extra.y*iA.w;vec2 w=iA.xz+q.xz*.4;
  float g=.55+.45*sin(time*.55+w.x*.045+w.y*.03)+.25*sin(time*1.7+w.x*.17);g*=gust;
  float h=clamp(q.y*.07+.25,0.,1.7);
  q.xz+=vec2(.8,.45)*sway*g*h*.19;
  q+=vec3(sin(time*2.3+w.x*1.9+q.y),.55*sin(time*2.9+w.y*2.3+q.x),cos(time*2.1+w.y*1.7))*sway*.028*(.5+gust)*BEND;
  #ifdef TREAD
  for(int i=0;i<5;i++){vec2 o=iA.xz-walkers[i].xy;float l=length(o);float k=smoothstep(1.35,.2,l)*step(abs(iA.y-walkers[i].z),1.8)*walkers[i].w;q.xz+=o/max(l,.05)*k*q.y*.75;q.y*=1.-k*.45;}
  #endif
  return q+iA.xyz;}
`
export function loadFlora(){
  const tl=new T.TextureLoader()
  return Promise.all([
    fetch('./data/flora.json').then(r=>r.json()),fetch('./data/flora.bin').then(r=>r.arrayBuffer()),
    tl.loadAsync('./textures/foliage.webp'),tl.loadAsync('./textures/foliage_n.webp')
  ])
}
export async function createFlora(gfx,surfaces,assets){
  const {renderer,scene}=gfx
  const [man,buf,map,nmap]=assets||await loadFlora()
  map.colorSpace=T.SRGBColorSpace;for(const t of [map,nmap]){t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter}
  const variants=Object.fromEntries(Object.entries(man).map(([k,v])=>[k,v.length]))
  const shared={rider:{value:new T.Vector4()},time:sky.time,gust:{value:.5},eyeAt:{value:new T.Vector3()},walkers:{value:Array.from({length:5},()=>new T.Vector4(0,0,0,0))},surf:{value:surfaces.map},surfN:{value:surfaces.normal},rockC:{value:surfaces.ground},rockN:{value:surfaces.groundN},leafMap:{value:map},leafN:{value:nmap},wetness:gfx.wetness}
  const fadeRanges=new Map(),density=[.55,.8,1,1.25]
  function material(type,o){
    const u={...shared,lodNear:{value:o.near||0},lodFar:{value:o.far}}
    if(o.grow)fadeRanges.set(u.lodFar,o.far)
    const defs=`#define SHRINK ${o.grow?'0.02':'1.'}\n#define BEND ${type==='leaf'?'1.':'0.15'}\n${o.tread?'#define TREAD\n':''}`
    const m=new T.MeshStandardMaterial({roughness:type==='leaf'?.62:.9,metalness:0,side:type==='leaf'?T.DoubleSide:T.FrontSide})
    if(type==='leaf'){m.alphaTest=.42;m.alphaToCoverage=true}
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,u)
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${defs}${plantGLSL}varying vec2 vU;varying vec3 vN0;`)
        .replace('#include <beginnormal_vertex>','vec3 objectNormal=spin(normal);objectNormal=normalize(objectNormal+vec3(iB.z,0.,iB.w)*.5);vN0=objectNormal;')
        .replace('#include <begin_vertex>','vec3 transformed=plant(position);vU=uv;vPlant=transformed;')
      const head=`#include <common>\n#define PLANTS\nvarying vec2 vU;varying vec4 vExtra;varying float vFade,vTint;varying vec3 vPlant,vN0;uniform vec4 rider;uniform float lodNear,lodFar,wetness,gust;uniform sampler2D leafMap,leafN;uniform highp sampler2DArray surf,surfN,rockC,rockN;${noiseGLSL}${climateGLSL}
        void fade(){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          ${type==='leaf'||o.tree?`if(rider.w>0.){
            vec3 ray=rider.xyz-cameraPosition,delta=vPlant-cameraPosition;
            float u=clamp(dot(ray,delta)/max(dot(ray,ray),.01),0.,1.);
            float d=length(delta-u*ray);
            if(n>smoothstep(1.7,3.8,d))discard;
          }`:''}
          ${o.dither?`if(vFade>lodFar||n<smoothstep(lodFar*.88,lodFar,vFade))discard;`:''}}`
      s.fragmentShader=s.fragmentShader.replace('#include <common>',head)
      if(type==='leaf'){
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`fade();vec4 tx=texture2D(leafMap,vU);vec2 dx=dFdx(vU*2048.),dy=dFdy(vU*2048.);float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
            tx.a*=1.+mip*.28;vec3 lc=tx.rgb;lc*=mix(vec3(.80,.88,.72),vec3(1.16,1.05,.82),fract(vTint*3.7+vExtra.z*.6));lc=mix(lc,lc*vec3(1.35,1.02,.5),smoothstep(.93,1.,fract(vTint*7.3+vExtra.z))*.7);lc=crown(lc,vPlant.xz,vTint);diffuseColor=vec4(lc*mix(.42,1.,vExtra.x),tx.a);`)
          .replace('#include <normal_fragment_begin>',`vec3 gN=normalize(vN0);vec3 nt=texture2D(leafN,vU).xyz*2.-1.;vec3 q0=dFdx(vPlant),q1=dFdy(vPlant);vec2 s0=dFdx(vU),s1=dFdy(vU);float dt_=s0.x*s1.y-s1.x*s0.y;vec3 tt=normalize((q0*s1.y-q1*s0.y)*sign(dt_)+1e-6),bb=normalize((q1*s0.x-q0*s1.x)*sign(dt_)+1e-6);
            gN=normalize(gN+(tt*nt.x+bb*nt.y)*.62);vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normal;`)
          .replace('#include <normal_fragment_maps>','')
          .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.60,.34,wetness);')
          .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
            #if NUM_DIR_LIGHTS > 0
            float back=pow(saturate(dot(-geometryViewDir,sunDirection)),3.);float thin=saturate(.35-dot(normal,sunDirection)*.65);
            reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.25,1.15,.45)*sunColor*sunVisible*(thin*.26+back*.55)*mix(.35,1.,vExtra.x)*RECIPROCAL_PI;
            #endif`)
          .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(.30,1.,vExtra.x);reflectedLight.indirectSpecular*=mix(.08,.55,vExtra.x);reflectedLight.directSpecular*=.55;')
      }else{
        const rock=type==='rock'
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`fade();vec3 gN=normalize(vN0),nt;vec3 cc;
          ${rock?`vec3 an=pow(abs(gN),vec3(5.));an/=an.x+an.y+an.z;vec3 pp=vPlant*.62;cc=texture(rockC,vec3(pp.zy,3.)).rgb*an.x+texture(rockC,vec3(pp.xz,3.)).rgb*an.y+texture(rockC,vec3(pp.xy,3.)).rgb*an.z;nt=(texture(rockN,vec3(pp.zy,3.)).xyz*an.x+texture(rockN,vec3(pp.xz,3.)).xyz*an.y+texture(rockN,vec3(pp.xy,3.)).xyz*an.z);nt.xy=nt.xy*2.-1.;cc*=mix(.75,1.25,vTint);`
            :`cc=texture(surf,vec3(vU,0.)).rgb;nt=texture(surfN,vec3(vU,0.)).xyz;nt.xy=nt.xy*2.-1.;cc=mix(cc,vec3(dot(cc,vec3(.33)))*vec3(1.25,1.2,1.1),.35+.5*step(.85,vTint))*mix(.75,1.3,fract(vTint*5.));`}
          float mo=smoothstep(.32,.72,vfbm(vPlant.xz*1.3+vPlant.y*.7)*.75+gN.y*.42+(${rock?'0.':'.22-vPlant.y*.0'}));vec3 mc=mix(vec3(.045,.075,.012),vec3(.10,.15,.028),vfbm(vPlant.xz*7.+vPlant.yy*5.));cc=mix(cc,mc,mo*${rock?'.85':'.62'});nt.xy*=1.-mo*.5;
          float wl=smoothstep(.5,.0,vPlant.y);cc*=1.-.45*wl;diffuseColor.rgb=cc*mix(.4,1.,vExtra.x);`)
          .replace('#include <normal_fragment_begin>',`vec3 q0=dFdx(vPlant),q1=dFdy(vPlant);${rock?'vec3 tt=normalize(cross(vec3(0.,1.,.01),gN)),bb=cross(gN,tt);':'vec2 s0=dFdx(vU),s1=dFdy(vU);float dt_=s0.x*s1.y-s1.x*s0.y;vec3 tt=normalize((q0*s1.y-q1*s0.y)*sign(dt_)+1e-6),bb=normalize((q1*s0.x-q0*s1.x)*sign(dt_)+1e-6);'}gN=normalize(gN*max(.2,nt.z*0.+.75)+(tt*nt.x+bb*nt.y)*${rock?'.9':'1.0'});vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normal;`)
          .replace('#include <normal_fragment_maps>','')
          .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(.92,.45,max(wetness*.8,smoothstep(.45,.05,vPlant.y)));`)
          .replace('#include <aomap_fragment>','float bao=vExtra.x*mix(.55,1.,nt.z);reflectedLight.indirectDiffuse*=bao;reflectedLight.indirectSpecular*=bao*.6;')
      }
    }
    m.customProgramCacheKey=()=>type+JSON.stringify(o)
    const dm=new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,vertexShader:defs+plantGLSL.replace('eyeAt.xz)','eyeAt.xz)*0.')+'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(plant(position),1.);}',
      fragmentShader:`varying vec2 vU;uniform sampler2D leafMap;void main(){${type==='leaf'?'if(texture2D(leafMap,vU,-1.).a<.38)discard;':''}gl_FragColor=vec4(1.);}`})
    return [m,dm]
  }
  const attr=(g,p)=>{
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf,p.p,p.v*3),3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buf,p.n,p.v*4),4,true))
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(buf,p.u,p.v*2),2));g.setAttribute('extra',new T.BufferAttribute(new Uint8Array(buf,p.e,p.v*4),4,true));g.setIndex(new T.BufferAttribute(new Uint32Array(buf,p.x,p.i),1))}
  // A pool holds the live instances of one variant at one level of detail.
  function pool(kind,v,lod,cap,o){
    const A=new T.InstancedBufferAttribute(new Float32Array(cap*4),4),B=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);A.setUsage(T.DynamicDrawUsage);B.setUsage(T.DynamicDrawUsage)
    const p={n:0,main:0,cap,A,B,meshes:[]}
    for(const [part,d] of Object.entries(man[kind][v].lod[lod])){
      const g=new T.InstancedBufferGeometry();attr(g,d);g.setAttribute('iA',A);g.setAttribute('iB',B);g.instanceCount=0
      const [m,dm]=mats(part==='leaf'?'leaf':kind==='rock'?'rock':'bark',o),mesh=new T.Mesh(g,m);mesh.customDepthMaterial=dm;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=!!o.cast
      if(o.cast){mesh.onBeforeShadow=(r,ob,c,sc)=>{const near=sc===gfx.suns[0].shadow.camera;g.instanceCount=o.shade||!o.tree?near?p.n:0:near?0:p.n};mesh.onAfterShadow=()=>{g.instanceCount=p.main}}
      scene.add(mesh);p.meshes.push(mesh)
    }
    return p
  }
  const cache=new Map(),mats=(t,o)=>{const k=t+JSON.stringify(o);if(!cache.has(k))cache.set(k,material(t,o));return cache.get(k)}
  const push=(p,o)=>{if(p.n>=p.cap)return;const i=p.n++*4,a=p.A.array,b=p.B.array;a[i]=o.x;a[i+1]=o.y;a[i+2]=o.z;a[i+3]=o.s;b[i]=o.yaw;b[i+1]=o.tint;b[i+2]=o.nx||0;b[i+3]=o.nz||0}
  const flush=p=>{for(const a of [p.A,p.B]){a.clearUpdateRanges();a.addUpdateRange(0,p.n*4);a.needsUpdate=true}for(const m of p.meshes){m.geometry.instanceCount=p.main;m.visible=p.n>0}}
  growTrees(variants)
  bindBark(man,buf,treesNear)
  const ids=byId()
  const D0=36,D1=128
  const treePools=Object.fromEntries(treeKinds.map(k=>[k,man[k].map((_,v)=>[pool(k,v,0,260,{far:1e4,tree:1}),pool(k,v,1,1500,{far:D1,dither:1,cast:1,tree:1}),pool(k,v,1,220,{far:D1,cast:1,tree:1,shade:1})])]))
  const reach={tuft:46,fern:74,ear:80,banana:95,palmetto:84,bush:92,reed:86,flower:52,herb:52,lily:90,rock:120,log:100,root:60}
  const plantPools={}
  for(const k in reach)plantPools[k]=man[k].map((_,v)=>[pool(k,v,0,k==='tuft'?9000:1600,{far:reach[k],grow:1,tread:!['rock','log','root'].includes(k)&&1,cast:!['tuft','lily'].includes(k)&&1}),k==='tuft'?null:pool(k,v,1,4200,{far:reach[k],grow:1})])
  // ---- impostors: each tree variant seen from eight sides
  const list=treeKinds.flatMap(k=>man[k].map((m,v)=>({k,v,h:m.h}))),F=256,rows=list.length
  const atlas=new T.WebGLRenderTarget(F*8,F*rows,{count:2,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true});atlas.textures.forEach(t=>t.anisotropy=4)
  {
    const cam=new T.OrthographicCamera(-1,1,1,-1,.1,400),sc=new T.Scene()
    const bake=(leaf)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:shared,vertexShader:`in vec3 position;in vec4 normal,extra;in vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 vU;out vec3 n,p;out vec4 e;void main(){vU=uv;n=normal.xyz;p=position;e=extra;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`precision highp float;precision highp sampler2DArray;in vec2 vU;in vec3 n,p;in vec4 e;uniform sampler2D leafMap;uniform sampler2DArray surf;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){vec3 c;${leaf?'vec4 t=texture(leafMap,vU);if(t.a<.33)discard;c=t.rgb*mix(.42,1.,e.x);':'c=texture(surf,vec3(vU,0.)).rgb;c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.2,1.2,1.05),.4)*mix(.4,1.,e.x);c=mix(c,vec3(.07,.10,.02),.3);'}a=vec4(sqrt(c),1.);b=vec4(normalize(n)*.5+.5,1.);}`})
    const ml=bake(true),mb=bake(false),old=renderer.getClearColor(new T.Color()),oa=renderer.getClearAlpha();renderer.setClearColor(0x4a5a30,0);renderer.setRenderTarget(atlas);renderer.clear()
    // Both full atlas mip chains only need to be built after the last tile.
    for(const texture of atlas.textures)texture.mipmapsAutoUpdate=false
    list.forEach((e,row)=>{
      const parts=man[e.k][e.v].lod[0];let R=0;for(const p of Object.values(parts)){const a=new Float32Array(buf,p.p,p.v*3);for(let i=0;i<a.length;i+=3)R=Math.max(R,Math.hypot(a[i],a[i+2]));e.top=Math.max(e.top||0,...Array.from({length:p.v},(_,i)=>a[i*3+1]))}
      e.R=R;sc.clear();for(const [part,p] of Object.entries(parts)){const g=new T.BufferGeometry();attr(g,p);const m=new T.Mesh(g,part==='leaf'?ml:mb);m.frustumCulled=false;sc.add(m)}
      Object.assign(cam,{left:-R,right:R,top:e.top,bottom:0});cam.updateProjectionMatrix()
      for(let i=0;i<8;i++){
        if(row===rows-1&&i===7)for(const texture of atlas.textures)texture.mipmapsAutoUpdate=true
        const a=i*Math.PI/4;cam.position.set(Math.sin(a)*150,0,Math.cos(a)*150);cam.lookAt(0,0,0);cam.updateMatrixWorld();atlas.viewport.set(i*F,row*F,F,F);atlas.scissor.set(i*F,row*F,F,F);atlas.scissorTest=true;renderer.setRenderTarget(atlas);renderer.render(sc,cam)}
      sc.children.forEach(m=>m.geometry.dispose())
    })
    atlas.scissorTest=false;atlas.viewport.set(0,0,F*8,F*rows);renderer.setRenderTarget(null);renderer.setClearColor(old,oa)
  }
  const rowOf=Object.fromEntries(list.map((e,i)=>[e.k+e.v,i])),ig=new T.InstancedBufferGeometry()
  ig.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));ig.setIndex([0,1,2,0,2,3])
  const cap=48000,iA=new T.InstancedBufferAttribute(new Float32Array(cap*4),4),iB=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);ig.setAttribute('iA',iA);ig.setAttribute('iB',iB)
  const iu={...shared,...sky,atlasC:{value:atlas.textures[0]},atlasN:{value:atlas.textures[1]},dims:{value:list.map(e=>new T.Vector2(e.R,e.top))},near_:{value:D1},shadow:{value:null},shadowM:{value:new T.Matrix4()},sunPower:{value:1},envPower:{value:1},lightAt:{value:gfx.state.light},depthPass:{value:0}}
  const ivert=`attribute vec4 iA,iB;uniform vec2 dims[${rows}];uniform vec3 eyeAt,lightAt;uniform float near_,time,gust;varying vec2 vU;varying float vD,vT,vYaw;varying vec3 vW;
    void main(){int row=int(iB.z+.5);vec2 wh=dims[row]*iA.w;vec3 c=iA.xyz;vD=distance(c.xz,eyeAt.xz);
      #ifdef DEPTH
      vec2 f=normalize(lightAt.xz+1e-4);if(vD<near_*.9)wh*=0.;
      #else
      vec2 f=normalize(eyeAt.xz-c.xz);if(vD<near_*.84)wh*=0.;
      #endif
      float a=atan(f.x,f.y)-iB.x;float k=floor(a/.785398+.5);vYaw=iB.x;vT=iB.y;
      vec3 r=vec3(f.y,0.,-f.x);vec3 p=c+r*position.x*wh.x+vec3(0.,position.y*wh.y,0.);p.xz+=vec2(.8,.45)*position.y*gust*.16*(1.+sin(time*.55+c.x*.045+c.z*.03));
      vU=vec2((mod(k,8.)+position.x*.496+.5)/8.,(float(row)+.004+position.y*.992)/${rows}.);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
  const im=new T.Mesh(ig,new T.ShaderMaterial({uniforms:iu,side:T.DoubleSide,alphaToCoverage:true,vertexShader:ivert,fragmentShader:climateGLSL+`
    varying vec2 vU;varying float vD,vT,vYaw;varying vec3 vW;uniform sampler2D atlasC,atlasN;uniform float near_,sunPower,envPower;uniform vec3 sunTint,zenith,horizon,nadir,lightAt,eyeAt;uniform highp sampler2DShadow shadow;uniform mat4 shadowM;
    void main(){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(n>=smoothstep(near_*.88,near_,vD))discard;
      vec4 c=texture2D(atlasC,vU);vec2 dx=dFdx(vU*2048.);float mip=max(0.,log2(max(abs(dx.x),1e-4)));float a=c.a*(1.+mip*.35);a=clamp((a-.45)/max(fwidth(a),1e-4)+.5,0.,1.);if(a<.02)discard;
      vec3 al=c.rgb/max(c.a,.3);al*=al;al*=mix(vec3(.80,.88,.72),vec3(1.16,1.05,.82),fract(vT*3.7+.3));
      al=crown(al,vW.xz,vT);vec3 N=texture2D(atlasN,vU).xyz*2.-1.;float s=sin(vYaw),k=cos(vYaw);N=normalize(vec3(N.x*k+N.z*s,N.y,N.z*k-N.x*s));
      vec4 q=shadowM*vec4(vW+lightAt*2.5,1.);float lit=1.;vec2 e=abs(q.xy-.5);if(max(e.x,e.y)<.49)lit=texture(shadow,vec3(q.xy,q.z-.003));
      vec3 V=normalize(eyeAt-vW);float nl=dot(N,lightAt);float back=pow(max(0.,dot(-V,lightAt)),3.);
      vec3 sun=sunTint*.36*sunPower*.3183*lit;vec3 amb=mix(mix(nadir,horizon,.5),mix(horizon,zenith,.6),N.y*.5+.5)*envPower;
      gl_FragColor=vec4(al*(amb*.8+sun*(max(0.,nl)+.13*max(0.,.35-nl*.65)+back*.35)),a);}`}))
  im.frustumCulled=false;im.castShadow=true;im.customDepthMaterial=new T.ShaderMaterial({defines:{DEPTH:1},uniforms:iu,side:T.DoubleSide,vertexShader:ivert,fragmentShader:'varying vec2 vU;uniform sampler2D atlasC;void main(){if(texture2D(atlasC,vU).a<.4)discard;gl_FragColor=vec4(1.);}'})
  im.onBeforeShadow=(r,o,c,sc)=>{ig.instanceCount=sc===gfx.suns[2].shadow.camera?im.userData.n:0};im.onAfterShadow=()=>{ig.instanceCount=im.userData.n}
  im.renderOrder=50;scene.add(im)
  const farAt=new T.Vector3(1e9),nearAt=new T.Vector3(1e9)
  let dirty=true
  function impostors(e){
    farAt.copy(e)
    const a=iA.array,b=iB.array
    let n=0
    // Only enumerate visible forest tiles. At lower settings omit the
    // last few hundred metres of trees already behind the distance fog.
    const radius=[520,660,820,920][quality.value]
    for(let i=Math.floor((e.x-radius+half)/TC);i<=Math.floor((e.x+radius+half)/TC);i++){
      for(let j=Math.floor((e.z-radius+half)/TC);j<=Math.floor((e.z+radius+half)/TC);j++){
        const c=treeCells.get(treeKey(i,j))
        if(!c)continue
        for(const t of c){
          const d=(t.x-e.x)**2+(t.z-e.z)**2
          if(t.gone||d>radius*radius||d<(D1*.7)**2||n>=cap)continue
          const k=n++*4
          a[k]=t.x;a[k+1]=t.y;a[k+2]=t.z;a[k+3]=t.s
          b[k]=t.yaw;b[k+1]=t.tint;b[k+2]=rowOf[t.kind+t.v]
        }
      }
    }
    im.userData.n=ig.instanceCount=n
    for(const attr of [iA,iB]){attr.clearUpdateRanges();if(n)attr.addUpdateRange(0,n*4);attr.needsUpdate=true}
  }
  function refill(e){
    nearAt.copy(e)
    for(const k of treeKinds)for(const p of treePools[k])p.forEach(q=>q.n=0)
    const R=D1+12,close=[],l=gfx.state.light,flat=Math.hypot(l.x,l.z)||1,cast=Math.min(46,24*flat/Math.max(.2,l.y)),lx=l.x/flat,lz=l.z/flat
    for(let i=Math.floor((e.x-R+half)/TC);i<=Math.floor((e.x+R+half)/TC);i++)for(let j=Math.floor((e.z-R+half)/TC);j<=Math.floor((e.z+R+half)/TC);j++)for(const t of treeCells.get(treeKey(i,j))||[]){
      if(t.gone)continue;const d=(t.x-e.x)**2+(t.z-e.z)**2;if(d>R*R)continue
      // Only trees whose shadow can fall near the eye go in the sharpest shadow box.
      {const X=t.x-e.x,Z=t.z-e.z,k=Math.max(0,Math.min(cast,X*lx+Z*lz)),dx=X-lx*k,dz=Z-lz*k;if(dx*dx+dz*dz<48*48)push(treePools[t.kind][t.v][2],t)}
      if(d<D0*D0)close.push(t);else push(treePools[t.kind][t.v][1],t)}
    for(const k of treeKinds)for(const p of treePools[k])p[1].main=p[1].n
    for(const t of close){push(treePools[t.kind][t.v][0],t);push(treePools[t.kind][t.v][1],t)}
    for(const k of treeKinds)for(const p of treePools[k]){p[0].main=p[0].n;p.forEach(flush)}
    for(const k in plantPools)for(const p of plantPools[k])p.forEach(q=>q&&(q.n=0))
    const E=density[quality.value],P=120*E+4
    for(let i=Math.floor((e.x-P+half)/PC);i<=Math.floor((e.x+P+half)/PC);i++)for(let j=Math.floor((e.z-P+half)/PC);j<=Math.floor((e.z+P+half)/PC);j++){
      if(i<0||j<0||i>=grid||j>=grid)continue;const cd=Math.hypot((i+.5)*PC-half-e.x,(j+.5)*PC-half-e.z);if(cd>P+12)continue
      for(const o of cell(i,j,variants)){
        const d=Math.hypot(o.x-e.x,o.z-e.z);if(d>reach[o.kind]*E||taken.has(o.id)||covered.has(o.id))continue
        const p=plantPools[o.kind][o.v];push(p[1]&&d>21?p[1]:p[0],o)}}
    for(const k in plantPools)for(const p of plantPools[k])for(const q of p)if(q){q.main=q.n;flush(q)}
    // Evict distant undergrowth and its collisions together. IDs and regrowth live outside the cache.
    if(cells.size>560)for(const [key,items] of cells){
      const x=((Math.floor(key/256)+offset)%grid+.5)*PC-half,z=((key%256+offset)%grid+.5)*PC-half
      if((x-e.x)**2+(z-e.z)**2<192**2)continue
      for(const plant of items)if(plant.solid)removeSolid(plant.solid)
      cells.delete(key)
    }
    dirty=false
  }
  let level=2
  const quality={
    get value(){return level},
    set value(q){
      if(level===q||density[q]==null)return
      level=q
      for(const [uniform,metres] of fadeRanges)uniform.value=metres*density[q]
      dirty=true;farAt.set(1e9,0,0)
    }
  }
  function update(cam,walkers,gust,rider){
    if(rider)shared.rider.value.set(rider.x,rider.y,rider.z,1)
    else shared.rider.value.w=0
    shared.eyeAt.value.copy(cam);shared.gust.value=gust
    for(let i=0;i<5;i++){const w=walkers[i],v=shared.walkers.value[i];if(w)v.set(w.x,w.z,w.y,1);else v.w=0}
    if(dirty||nearAt.distanceToSquared(cam)>16)refill(cam)
    if(farAt.distanceToSquared(cam)>400)impostors(cam)
    iu.shadow.value=gfx.suns[2].shadow.map?.depthTexture??null;iu.shadowM.value.copy(gfx.suns[2].shadow.matrix);iu.sunPower.value=gfx.suns[0].intensity;iu.envPower.value=scene.environmentIntensity;im.visible=!!iu.shadow.value
  }
  // One loose mesh of a tree, for the moment it falls.
  function single(t){
    const root=new T.Group();root.position.set(t.x,t.y,t.z)
    for(const [part,d] of Object.entries(man[t.kind][t.v].lod[0])){const g=new T.BufferGeometry();attr(g,d)
      const m=new T.Mesh(g,part==='leaf'?new T.MeshStandardMaterial({map,alphaTest:.42,side:T.DoubleSide,roughness:.7}):new T.MeshStandardMaterial({color:0x5a4b3a,roughness:.9}));m.castShadow=m.receiveShadow=true;m.scale.setScalar(t.s);m.rotation.y=t.yaw;root.add(m)}
    return root
  }
  return {variants,ids,update,single,quality,refresh(){dirty=true;farAt.set(1e9,0,0)},
    fell(t){if(t.gone)return;t.gone=true;removeSolid(t.solid);dirty=true;farAt.set(1e9,0,0)},regrow(t){if(!t.gone)return;t.gone=false;addSolid(t.solid);dirty=true;farAt.set(1e9,0,0)},
    counts:()=>({trees:trees.length,impostors:ig.instanceCount,plantCells:cells.size})}
}
