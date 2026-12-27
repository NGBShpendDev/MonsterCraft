// Townsfolk from the Meebits kit. Any Meebit loads by its number, 1 to 20000.
// Each one is a single draw, posed on the GPU from a shared table of bone matrices.
import * as T from 'three'
import {loader} from '../ape/scene.js'
const {sin,cos,min,max,floor}=Math,wait=ms=>new Promise(r=>setTimeout(r,ms))
export const LAST=20000,isMeebit=n=>Number.isInteger(n)&&n>0&&n<=LAST
const file=id=>'./models/meebits/'+String(id).padStart(5,'0')+'.glb'
const ARM={female:.336,male:.37,visitor:.652},CAP=180,ROW=['iA','iB','iC']
// Only the colour picture is drawn, so the other maps are dropped before the
// loader spends time and memory on them.
async function read(id){
  const r=await fetch(file(id));if(!r.ok)throw Error(r.status===404?'missing':'offline');const b=await r.arrayBuffer(),v=new DataView(b);if(v.getUint32(0,true)!==0x46546c67)throw Error('missing')
  const n=v.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,n)));for(const m of j.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;if(m.pbrMetallicRoughness)delete m.pbrMetallicRoughness.metallicRoughnessTexture}
  let s=JSON.stringify(j);const raw=new TextEncoder().encode(s),k=raw.length+3&~3,rest=new Uint8Array(b,20+n),out=new Uint8Array(20+k+rest.length).fill(32),w=new DataView(out.buffer);w.setUint32(0,0x46546c67,true);w.setUint32(4,2,true);w.setUint32(8,out.length,true);w.setUint32(12,k,true);w.setUint32(16,0x4e4f534a,true);out.set(raw,20);out.set(rest,20+k)
  return loader.parseAsync(out.buffer,'')}
export async function createCrowd(gfx){
  const base='./models/',[man,buf]=await Promise.all([fetch(base+'crowd.json').then(r=>r.json()),fetch(base+'crowd.bin').then(r=>r.arrayBuffer())])
  const tables={};for(const [k,t] of Object.entries(man.types)){
    const w=t.joints*3,rows=Object.values(t.clips).reduce((s,c)=>s+c.n,0),d=new Uint16Array(w*rows*4);let y=0;for(const c of Object.values(t.clips)){d.set(new Uint16Array(buf,c.at*8,c.n*w*4),y*w*4);c.y=y;y+=c.n}
    const x=new T.DataTexture(d,w,rows,T.RGBAFormat,T.HalfFloatType);x.needsUpdate=true;tables[k]={t:x,clips:t.clips,type:t.type,joints:t.joints,names:t.names}}
  const vert=`uniform sampler2D bones;attribute vec4 iA,iB,iC;attribute vec4 sI,sW;varying vec2 vUv_;
    mat4 boneAt(float j,float y){ivec2 p=ivec2(int(j)*3,int(y));return transpose(mat4(texelFetch(bones,p,0),texelFetch(bones,p+ivec2(1,0),0),texelFetch(bones,p+ivec2(2,0),0),vec4(0.,0.,0.,1.)));}
    mat4 poseAt(float f){mat4 m=mat4(0.);for(int i=0;i<4;i++){if(sW[i]>.002)m+=boneAt(sI[i],f)*sW[i];}return m;}
    mat4 crowd(){mat4 m=poseAt(iB.x)*(1.-iB.z)+poseAt(iB.y)*iB.z;if(iC.w>.01){mat4 o=poseAt(iC.x)*(1.-iC.z)+poseAt(iC.y)*iC.z;m=m*(1.-iC.w)+o*iC.w;}return m;}
    vec3 turn(vec3 p){float s=sin(iA.w),c=cos(iA.w);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}`
  // ---- one Meebit, turned from its file into plain arrays and one picture
  const bodies=new Map(),last=new Map();let line=Promise.resolve(),serial=0
  async function make(id){
    const g=await read(id);await (line=line.then(()=>wait(C.gap)));const P=[],N=[],U=[],I=[],W=[],X=[],A=1024,c=document.createElement('canvas');c.width=c.height=A;const q=c.getContext('2d');q.fillStyle='#777';q.fillRect(0,0,A,A)
    const ms=[];g.scene.updateMatrixWorld(true);g.scene.traverse(m=>{if(m.isSkinnedMesh)ms.push(m)});if(!ms.length)throw Error('missing')
    const at=n=>new T.Vector3().setFromMatrixPosition(g.scene.getObjectByName(n).matrixWorld),arm=at('upperarm_l').distanceTo(at('lowerarm_l'))+at('lowerarm_l').distanceTo(at('hand_l')),type=Object.keys(ARM).sort((a,b)=>Math.abs(ARM[a]-arm)-Math.abs(ARM[b]-arm))[0],tab=tables[type+ms[0].skeleton.bones.length]||Object.values(tables).find(t=>t.type===type)
    const n=Math.ceil(Math.sqrt(ms.length)),s=A/n,v=new T.Vector3(),o=new T.Vector3(),M=new T.Matrix4(),names=tab.names;let h=0
    // While someone is playing, one part a frame keeps the game smooth.
    for(const [k,m] of ms.entries()){if(C.gap)await wait(20);const G=m.geometry,a=G.attributes,from=P.length/3,B=m.skeleton.bones.map((b,i)=>new T.Matrix4().multiplyMatrices(b.matrixWorld,m.skeleton.boneInverses[i])),map=m.skeleton.bones.map(b=>max(0,names.indexOf(b.name))),ox=k%n*s,oy=floor(k/n)*s
      const mat=m.material,img=mat.map?.image;if(img)q.drawImage(img,ox+1,oy+1,s-2,s-2);if(!img||mat.color.getHex()!==0xffffff){q.globalCompositeOperation=img?'multiply':'source-over';q.fillStyle='#'+mat.color.getHexString();q.fillRect(ox,oy,s,s);q.globalCompositeOperation='source-over'}
      for(let i=0;i<a.position.count;i++){M.elements.fill(0);const w=[a.skinWeight.getX(i),a.skinWeight.getY(i),a.skinWeight.getZ(i),a.skinWeight.getW(i)],j=[a.skinIndex.getX(i),a.skinIndex.getY(i),a.skinIndex.getZ(i),a.skinIndex.getW(i)],t=w[0]+w[1]+w[2]+w[3]||1
        for(let b=0;b<4;b++)if(w[b]){const E=B[j[b]].elements,f=w[b]/t;for(let e=0;e<16;e++)M.elements[e]+=E[e]*f}
        v.fromBufferAttribute(a.position,i).applyMatrix4(M);o.fromBufferAttribute(a.normal,i).transformDirection(M);P.push(v.x,v.y,v.z);if(v.y>h)h=v.y;N.push(o.x,o.y,o.z);const u=a.uv.getX(i),z=a.uv.getY(i),fu=u-floor(u*.99999),fz=z-floor(z*.99999);U.push((ox+1+fu*(s-2))/A,(oy+1+fz*(s-2))/A);for(let b=0;b<4;b++){I.push(map[j[b]]);W.push(Math.round(w[b]/t*255))}}
      for(let i=0;i<G.index.count;i++)X.push(G.index.getX(i)+from);G.dispose();if(img)img.close?.()}
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4
    return {id,tab,h,map,index:new T.BufferAttribute(new Uint32Array(X),1),at:{position:new T.Float32BufferAttribute(P,3),normal:new T.Float32BufferAttribute(N,3),uv:new T.Float32BufferAttribute(U,2),sI:new T.Uint8BufferAttribute(I,4),sW:new T.Uint8BufferAttribute(W,4,true)},uses:0}}
  // A body is made once and kept while anyone wears it, or for a short while after.
  function get(id){last.set(id,++serial);let b=bodies.get(id);if(b&&!(b.why&&performance.now()-b.when>(b.why==='offline'?8e3:6e5)))return b.job
    b={job:null,body:null,why:''};bodies.set(id,b);b.job=make(id).then(x=>b.body=x,e=>{b.why=e.message==='missing'?'missing':'offline';b.when=performance.now();if(!['missing','offline'].includes(e.message)&&navigator.onLine)console.warn('meebit',id,e.message);return null});b.job.then(trim);return b.job}
  function trim(){const idle=[...bodies].filter(([id,b])=>b.body&&!b.body.uses&&!cast.has(id)).sort((a,b)=>last.get(a[0])-last.get(b[0]));while(idle.length>10){const [id,b]=idle.shift();b.body.map.dispose();bodies.delete(id);last.delete(id)}}
  function dress(b,cap){
    const geo=new T.InstancedBufferGeometry();for(const k in b.at)geo.setAttribute(k,b.at[k]);geo.setIndex(b.index);const inst=ROW.map(k=>{const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);a.setUsage(T.DynamicDrawUsage);geo.setAttribute(k,a);return a});geo.instanceCount=0
    const mat=new T.MeshStandardMaterial({map:b.map,roughness:.72}),u={bones:{value:b.tab.t}};mat.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vert).replace('#include <beginnormal_vertex>','mat4 cm=crowd();vec3 objectNormal=turn(mat3(cm)*normal);').replace('#include <begin_vertex>','vec3 transformed=turn((cm*vec4(position,1.)).xyz)+iA.xyz;')};mat.customProgramCacheKey=()=>'crowd'
    const mesh=new T.Mesh(geo,mat);mesh.customDepthMaterial=new T.ShaderMaterial({uniforms:u,vertexShader:vert+'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(turn((crowd()*vec4(position,1.)).xyz)+iA.xyz,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;b.uses++
    return {b,mesh,geo,inst,tab:b.tab,off(){geo.dispose();mat.dispose();mesh.customDepthMaterial.dispose();b.uses--}}}
  // ---- everyone in the streets
  const kinds=new Map();let pool=[],cast=new Set(),sweep=0,run=0
  async function join(id){const b=await get(id);if(!b||kinds.has(id)||!cast.has(id))return !!b
    const k=Object.assign(dress(b,CAP),{id,n:0,main:0,near:0,a:[],b_:[]}),{mesh,geo}=k;mesh.onBeforeShadow=(r,ob,cam,sc)=>{geo.instanceCount=sc===gfx.suns[0].shadow.camera?k.near:0};mesh.onAfterShadow=()=>{geo.instanceCount=k.main};mesh.visible=false;gfx.scene.add(mesh);kinds.set(id,k);pool=[...kinds.values()].sort((a,b)=>a.id-b.id);return true}
  // Asks for a cast, first names first, three at a time. Returns when all are in or have failed.
  async function want(ids){cast=new Set(ids);const mine=++run,q=[...cast].filter(id=>!kinds.has(id));await Promise.all([0,1,2].map(async()=>{while(q.length&&mine===run)await join(q.shift())}));trim()}
  const F=new T.Frustum(),M=new T.Matrix4(),S=new T.Sphere(new T.Vector3(),1.3)
  function draw(people,cam,dt){if(!pool.length)return
    M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);F.setFromProjectionMatrix(M);for(const k of pool){k.a.length=0;k.b_.length=0}
    for(const h of people){const d=(h.x-cam.position.x)**2+(h.z-cam.position.z)**2,far=d>170*170;let seen=false;if(!far){h.t+=dt*(h.rate||1);if(h.from){h.blend+=dt*4;if(h.blend>=1)h.from=null}S.center.set(h.x,h.y+1,h.z);h.d=d;seen=F.intersectsSphere(S)}
      // Nobody changes face while you look at them.
      const w=kinds.get(h.mb);if(!h.wear||h.wear.gone)h.wear=w||pool[h.uid%pool.length];else if(w&&w!==h.wear&&(h.snap||far||!seen&&d>700)){h.wear=w}if(h.wear===w)h.snap=false
      if(far)continue;if(seen)h.wear.a.push(h);else if(d<700)h.wear.b_.push(h)}
    for(const k of pool){k.a.sort((x,y)=>x.d-y.d);let n=0;for(const l of [k.a,k.b_]){for(const h of l){if(n>=CAP)break;write(k,n++,h)}if(l===k.a)k.main=n}
      k.geo.instanceCount=k.main;k.near=min(n,k.a.filter(h=>h.d<1400).length||0);if(k.b_.length)k.near=n;k.mesh.visible=n>0;if(n)for(const a of k.inst){a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true}}
    // Take down anyone no longer in the cast once nobody wears that face.
    if((sweep+=dt)>2){sweep=0;const worn=new Set(people.map(h=>h.wear));for(const [id,k] of kinds)if(!cast.has(id)&&!worn.has(k)&&pool.length>1){k.gone=true;gfx.scene.remove(k.mesh);k.off();kinds.delete(id)}if(kinds.size!==pool.length){pool=[...kinds.values()].sort((a,b)=>a.id-b.id);trim()}}
  }
  function write(k,n,h){const i=n*4,[A,B,D]=k.inst.map(a=>a.array),c=k.tab.clips;A[i]=h.x;A[i+1]=h.y;A[i+2]=h.z;A[i+3]=h.yaw;put(B,i,c[h.clip]||c.idle,h.t);if(h.from)put(D,i,c[h.from]||c.idle,h.ft);D[i+3]=h.from?1-h.blend:0}
  function put(B,i,c,t){let f=t*man.fps;f=c.loop?f%(c.n-1):min(f,c.n-1.001);const a=floor(f);B[i]=c.y+a;B[i+1]=c.y+min(c.n-1,a+1);B[i+2]=f-a}
  const play=(h,clip,rate=1)=>{if(h.clip===clip){h.rate=rate;return}h.from=h.clip;h.ft=h.t;h.blend=0;h.clip=clip;h.t=clip[0]==='w'||clip==='stroll'?0:h.seed*3;h.rate=rate}
  // ---- one Meebit on its own, for the menus
  async function figure(id){const b=await get(id);if(!b)return null;const k=dress(b,1),h={x:0,y:0,z:0,yaw:0,clip:'idle',t:.4,seed:.1};write(k,0,h);k.geo.instanceCount=1
    return {id,mesh:k.mesh,h:b.h,off:k.off,animate(name,dt){const to=name==='attack'?'wave':'idle';if(h.clip!==to){play(h,to);if(to==='wave')h.t=0}h.t+=dt;if(h.from){h.blend+=dt*4;if(h.blend>=1)h.from=null}write(k,0,h);for(const a of k.inst)a.needsUpdate=true}}}
  const C={gap:0,home:Object.keys(man.files).map(Number).sort((a,b)=>a-b),want,draw,play,figure,has:id=>kinds.has(id),get kinds(){return pool},
    state(id){const b=bodies.get(id);return !b?'':b.body?'ready':b.why||'loading'},length(h){const c=h.wear?.tab.clips[h.clip];return c?c.n/man.fps:3}}
  return C
}
