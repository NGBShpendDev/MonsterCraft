// Instanced scenery. One type is a set of meshes at two levels of detail;
// placements are culled together, with nearby ones kept for shadows.
import * as T from 'three'
import {fetchModel} from '../ape/scene.js'
const M=new T.Matrix4(),F=new T.Frustum(),S=new T.Sphere()
export function createPieces(gfx){
  const types=new Map(),{scene}=gfx
  function define(key,near,far,o={}){ // near and far are lists of [geometry, material, local matrix]
    const t={key,near:[],far:[],list:[],cap:0,range:o.range||620,lod:o.lod||120,shadow:o.shadow??150,r:0,c:new T.Vector3(),o};const b=new T.Box3()
    for(const [g,,l] of near){g.computeBoundingBox();b.union(g.boundingBox.clone().applyMatrix4(l||M.identity()))}
    b.getCenter(t.c);t.r=b.getSize(new T.Vector3()).length()/2;t.box=b;t.src=[near,far||null];types.set(key,t);return t}
  function grow(t){
    t.cap=Math.max(8,t.cap*2,t.list.length);for(const k of ['near','far'])for(const m of t[k]){scene.remove(m);m.dispose()}
    const make=(src,k)=>(src||[]).map(([g,mat,local])=>{const m=new T.InstancedMesh(g,mat,t.cap);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=t.o.cast!==false;m.receiveShadow=true;m.local=local;m.main=0;m.all=0
      m.onBeforeShadow=()=>{m.count=m.all};m.onAfterShadow=()=>{m.count=m.main};m.count=0;if(t.o.order)m.renderOrder=t.o.order;scene.add(m);return m})
    t.near=make(t.src[0],'near');t.far=make(t.src[1],'far')}
  function add(key,matrix,data){const t=types.get(key);if(!t)throw Error('No piece '+key);const p={t,m:matrix.clone(),c:t.c.clone().applyMatrix4(matrix),r:t.r*matrix.getMaxScaleOnAxis(),data};t.list.push(p);if(t.list.length>t.cap)grow(t);return p}
  function remove(p){const i=p.t.list.indexOf(p);if(i>=0)p.t.list.splice(i,1)}
  function update(cam){
    M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);F.setFromProjectionMatrix(M);const e=cam.position
    for(const t of types.values()){if(!t.list.length&&!t.near.some(m=>m.all))continue
      const A=[],B=[],C=[],D=[]
      for(const p of t.list){if(p.hidden)continue;const d=p.c.distanceTo(e)-p.r;if(d>t.range)continue;S.center.copy(p.c);S.radius=p.r;const seen=F.intersectsSphere(S),far=t.far.length&&d>t.lod;if(seen)(far?C:A).push(p);else if(d<t.shadow)(far?D:B).push(p)}
      const fill=(ms,a,b)=>{for(const m of ms){let i=0;for(const l of [a,b])for(const p of l){(m.local?M.multiplyMatrices(p.m,m.local):p.m).toArray(m.instanceMatrix.array,i++*16)}m.main=a.length;m.all=m.count=a.length;m.all=i;m.visible=i>0;if(i){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,i*16);m.instanceMatrix.needsUpdate=true}}}
      fill(t.near,A,B);if(t.far.length)fill(t.far,C,D)}
  }
  // A model from the library, scaled to a height and standing on its base.
  async function defineModel(key,h,o={}){
    if(types.has(key))return types.get(key);const g=await fetchModel('./models/'+(o.id||key)+'.glb'),parts=[],b=new T.Box3();g.scene.updateMatrixWorld(true)
    g.scene.traverse(m=>{if(m.isMesh){m.geometry.computeBoundingBox();b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));parts.push(m)}})
    const s=h/(b.max.y-b.min.y),c=b.getCenter(new T.Vector3()),N=new T.Matrix4().makeScale(s,s,s).multiply(new T.Matrix4().makeTranslation(-c.x,-b.min.y,-c.z))
    if(o.colour)parts.forEach(m=>{m.material=o.colour});for(const m of parts){const q=m.material;if(q.map)q.map.anisotropy=8;q.envMapIntensity=.8;if(o.emissive&&q.map){q.emissive.set(0xffffff);q.emissiveMap=q.map;q.emissiveIntensity=o.emissive}}
    const src=parts.map(m=>[m.geometry,m.material,N.clone().multiply(m.matrixWorld)]);const t=define(key,src,null,{lod:1e9,...o});t.size=b.getSize(new T.Vector3()).multiplyScalar(s);if(o.solid!==false)t.grid=raster(src,t.box,o.cells||20);return t}
  return {define,defineModel,add,remove,update,types}
}
// Tops of a model seen from above, so roofs and steps can be walked on.
export function raster(src,box,n){
  const h=new Float32Array(n*n).fill(-3),w=box.max.x-box.min.x,d=box.max.z-box.min.z,p=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  for(const [g,,l] of src){const a=g.attributes.position,ix=g.index,c=ix?ix.count:a.count
    for(let i=0;i<c;i+=3){for(let k=0;k<3;k++){p[k].fromBufferAttribute(a,ix?ix.getX(i+k):i+k);if(l)p[k].applyMatrix4(l);p[k].x=(p[k].x-box.min.x)/w*n;p[k].z=(p[k].z-box.min.z)/d*n}
      const [A,B,C]=p,x0=Math.max(0,Math.floor(Math.min(A.x,B.x,C.x)-.5)),x1=Math.min(n-1,Math.ceil(Math.max(A.x,B.x,C.x)-.5)),z0=Math.max(0,Math.floor(Math.min(A.z,B.z,C.z)-.5)),z1=Math.min(n-1,Math.ceil(Math.max(A.z,B.z,C.z)-.5)),q=(B.z-C.z)*(A.x-C.x)+(C.x-B.x)*(A.z-C.z);if(Math.abs(q)<1e-6)continue
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const u=((B.z-C.z)*(x+.5-C.x)+(C.x-B.x)*(z+.5-C.z))/q,v=((C.z-A.z)*(x+.5-C.x)+(A.x-C.x)*(z+.5-C.z))/q,o=1-u-v;if(u<-.02||v<-.02||o<-.02)continue;const y=u*A.y+v*B.y+o*C.y,k=z*n+x;if(y>h[k])h[k]=y}}}
  return {n,h,s:1,w:w/2,d:d/2,cx:(box.min.x+box.max.x)/2,cz:(box.min.z+box.max.z)/2,top:box.max.y}
}
