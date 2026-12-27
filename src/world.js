// The height field and everything solid that stands on it.
import {size,half} from './layout.js'
import {clamp} from './noise.js'
import {unpackHeights,unpackMask} from './land.js'
export const N=size+1
export const field=new Float32Array(N*N),base=new Float32Array(N*N)
export let mask=new Uint8Array(768*768*4)
export async function loadWorld(url='./data/'){
  const [h,m]=await Promise.all(['height-delta.bin','mask-delta.bin'].map(f=>fetch(url+f).then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r.arrayBuffer()})))
  setWorld(unpackHeights(new Uint8Array(h),N),unpackMask(new Uint8Array(m),768))
}
export function setWorld(h,m){for(let i=0;i<h.length;i++)base[i]=field[i]=h[i]/400-32;mask=m}
export function height(x,z){
  x=clamp(x+half,0,size-.001);z=clamp(z+half,0,size-.001)
  const i=x|0,j=z|0,u=x-i,v=z-j,k=j*N+i
  const a=field[k],b=field[k+1],c=field[k+N],d=field[k+N+1]
  return a+(b-a)*u+(c-a+(a-b-c+d)*u)*v
}
export function normalAt(x,z,o={}){
  const a=height(x-.8,z)-height(x+.8,z),b=height(x,z-.8)-height(x,z+.8),l=Math.hypot(a,1.6,b)
  o.x=a/l;o.y=1.6/l;o.z=b/l;return o
}
export const slopeAt=(x,z)=>1-normalAt(x,z).y
// channel: 0 path, 1 wet, 2 rock, 3 jungle
export function maskAt(x,z,ch){const i=clamp(Math.floor((x+half)/2),0,767),j=clamp(Math.floor((z+half)/2),0,767);return mask[(j*768+i)*4+ch]/255}
// ---- digging. Deltas are stored per cell so a world save stays small.
export const dug=new Map(),changed=[]
export function dig(x,z,r,amount){
  const x0=Math.max(1,Math.ceil(x+half-r)),x1=Math.min(size-1,Math.floor(x+half+r)),z0=Math.max(1,Math.ceil(z+half-r)),z1=Math.min(size-1,Math.floor(z+half+r))
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
    const d=Math.hypot(i-half-x,j-half-z)/r;if(d>=1)continue
    const k=j*N+i,want=clamp((dug.get(k)||0)+amount*(1-d*d)**2,-6,6);setDug(k,want)
  }
  changed.push([x0,z0,x1,z1])
}
export function setDug(k,v){v=Math.round(v*50)/50;if(v)dug.set(k,v);else dug.delete(k);field[k]=base[k]+v}
export function applyDug(list){for(const [k,v] of list)setDug(k,v);if(list.length)changed.push([0,0,size,size])}
// ---- solids, hashed on an 8 m grid. Same shape as the parkour module's walls.
const cells=new Map(),G=8,key=(i,j)=>i*4096+j
export function addSolid(s){
  s.keys=[];const r=s.r||0
  for(let i=Math.floor((s.x-r+half)/G);i<=Math.floor((s.x+r+half)/G);i++)for(let j=Math.floor((s.z-r+half)/G);j<=Math.floor((s.z+r+half)/G);j++){
    const k=key(i,j);let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(s);s.keys.push(k)}
  return s
}
export function removeSolid(s){for(const k of s.keys||[]){const c=cells.get(k),i=c?.indexOf(s);if(i>=0)c.splice(i,1)}s.keys=[]}
let stamp=0
export function nearby(x,z,r=3,out=[]){
  out.length=0;stamp++
  for(let i=Math.floor((x-r+half)/G);i<=Math.floor((x+r+half)/G);i++)for(let j=Math.floor((z-r+half)/G);j<=Math.floor((z+r+half)/G);j++){
    const c=cells.get(key(i,j));if(c)for(const s of c)if(s.stamp!==stamp){s.stamp=stamp;out.push(s)}}
  return out
}
