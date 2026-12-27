// The height field and everything solid that stands on it.
import {size,half} from './layout.js'
import {clamp} from './noise.js'
import {unpackHeights,unpackMask} from './land.js'
export const N=size+1
export const field=new Float32Array(N*N)
export let mask
// Only edited samples need a pristine copy. A second full float field would
// cost 49 MiB for the expanded map even if nobody ever used a shovel.
const pristine=new Map()
// Read directly into the fixed-size planes. A truncated response or a grid
// from a different release must fail before we populate the terrain.
async function readGrid(path,plane){
  const r=await fetch(path)
  if(!r.ok||!r.body)throw Error(path+' '+r.status)
  const reader=r.body.pipeThrough(new DecompressionStream('gzip')).getReader()
  let offset=0
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    if(offset+value.length>plane.length){
      await reader.cancel()
      throw Error('Oversize terrain grid '+path)
    }
    plane.set(value,offset)
    offset+=value.length
  }
  if(offset!==plane.length)throw Error('Truncated terrain grid '+path)
}

export async function loadWorld(url='./data/'){
  // The world boots once. Store the height residuals in the upper half of
  // the float buffer and unpack integer heights into its lower half.
  const bytes=new Uint8Array(field.buffer,field.byteLength/2)
  const samples=new Uint16Array(field.buffer,0,field.length)
  const biomes=new Uint8Array(half*half*4)
  await Promise.all([readGrid(url+'uplands.bin',bytes),readGrid(url+'habitats.bin',biomes)])
  setWorld(unpackHeights(bytes,N,samples),unpackMask(biomes,half))
}
export function setWorld(h,m){
  if(h.length!==field.length||m.length!==half*half*4)throw Error('Terrain size mismatch')
  // Widen backwards so the writes never overwrite unread 16-bit heights.
  for(let i=h.length-1;i>=0;i--)field[i]=h[i]/400-32
  mask=m
}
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
export function maskAt(x,z,ch){const i=clamp(Math.floor((x+half)/2),0,half-1),j=clamp(Math.floor((z+half)/2),0,half-1);return mask[(j*half+i)*4+ch]/255}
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
export function setDug(k,v){
  if(!Number.isInteger(k)||k<0||k>=field.length)return
  v=Math.round(v*50)/50
  const original=pristine.get(k)??field[k]
  if(v){pristine.set(k,original);dug.set(k,v)}
  else{pristine.delete(k);dug.delete(k)}
  field[k]=original+v
}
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
