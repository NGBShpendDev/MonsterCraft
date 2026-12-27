// Deterministic gradient noise, shared by the world baker, the game and the server.
export function random(seed){
  let s=seed>>>0
  return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
}
export function hash(x,y,s=0){
  let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,2147483647-1013)
  h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296
}
const gx=new Float32Array(256),gy=new Float32Array(256)
for(let i=0;i<256;i++){gx[i]=Math.cos(i*Math.PI/128);gy[i]=Math.sin(i*Math.PI/128)}
const grad=(x,y,s)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1103515245);h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)&255}
export function noise(x,y,s=0){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const f=u*u*u*(u*(u*6-15)+10),g=v*v*v*(v*(v*6-15)+10)
  const a=grad(i,j,s),b=grad(i+1,j,s),c=grad(i,j+1,s),d=grad(i+1,j+1,s)
  const p=gx[a]*u+gy[a]*v,q=gx[b]*(u-1)+gy[b]*v,r=gx[c]*u+gy[c]*(v-1),t=gx[d]*(u-1)+gy[d]*(v-1)
  return 1.5*(p+(q-p)*f+((r+(t-r)*f)-(p+(q-p)*f))*g)
}
export function fbm(x,y,octaves=5,s=0,gain=.5){
  let a=1,sum=0,total=0
  for(let i=0;i<octaves;i++){sum+=a*noise(x,y,s+i);total+=a;a*=gain;const t=x*1.6-y*1.2;y=x*1.2+y*1.6;x=t}
  return sum/total
}
export function ridge(x,y,octaves=5,s=0){
  let a=1,sum=0,total=0,w=1
  for(let i=0;i<octaves;i++){let n=1-Math.abs(noise(x,y,s+i))*1.7;n=Math.max(0,n);n*=n*w;w=Math.min(1,n*1.6);sum+=a*n;total+=a;a*=.5;const t=x*1.6-y*1.2;y=x*1.2+y*1.6;x=t}
  return sum/total
}
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
export const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
