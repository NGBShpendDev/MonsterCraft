// Bakes lossless height (uint16, 1537²) and mask (rgba8, 768²) planes.
import {packHeights,packMask} from './encode-land.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import {noise,fbm,ridge,smooth,clamp,mix,random} from '../src/noise.js'
import * as layout from '../src/layout.js'
import {heart} from '../src/frontier.js'
// This baker only produces the legacy island used by bake-frontier.mjs.
const L={...layout,size:heart,half:heart/2}
const N=L.size+1,H=new Float32Array(N*N),lock=new Float32Array(N*N)
const road=new Float32Array(N*N).fill(99),river=new Float32Array(N*N).fill(99)
function curve(p){
  const out=[]
  for(let i=0;i<p.length-1;i++){
    const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)]
    const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/2)
    for(let k=0;k<n;k++){
      const t=k/n,q=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3)
      const wob=Math.min(1,Math.min(out.length,99)/12)
      out.push([q(0)+wob*4*noise(q(0)*.03,q(1)*.03,31),q(1)+wob*4*noise(q(0)*.03,q(1)*.03,32)])
    }
  }
  out.push(p.at(-1));return out
}
function stamp(field,pts,reach,width=0){
  for(const [x,z] of pts){
    const a=Math.round(x+L.half),b=Math.round(z+L.half),r=Math.ceil(reach)
    for(let j=Math.max(0,b-r);j<=Math.min(N-1,b+r);j++)for(let i=Math.max(0,a-r);i<=Math.min(N-1,a+r);i++){
      const d=Math.hypot(i-L.half-x,j-L.half-z)-width,k=j*N+i
      if(d<field[k])field[k]=d
    }
  }
}
const paths=L.roads.map(curve);paths.forEach(p=>stamp(road,p,12))
L.rivers.forEach(r=>stamp(river,curve(r.p),34,r.w))
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=i-L.half,z=j-L.half,w=L.weights(x,z)
  const qx=x+26*fbm(x*.006,z*.006,3,5),qz=z+26*fbm(x*.006,z*.006,3,9)
  const hills=fbm(qx*.0052,qz*.0052,5,1),fine=fbm(x*.045,z*.045,4,17)
  const pools=fbm(qx*.021,qz*.021,3,23)
  const swamp=.75+2.6*hills+1.55*pools+.38*fine
  const jungle=9+22*hills+9*ridge(qx*.0085,qz*.0085,4,3)+1.2*fine
  const coast=.35+2.9*hills+1.5*fbm(qx*.027,qz*.027,3,27)+.3*fine
  let hi=17+30*ridge(qx*.0047,qz*.0047,5,7)+18*hills
  const step=hi/7,terr=Math.floor(step)+smooth(step-Math.floor(step),.3,.62)   // broken shelves
  hi=mix(hi,terr*7,.72)+1.6*fine
  const fen=.2+1.7*hills+1.7*fbm(qx*.034,qz*.034,3,29)+.35*fine
  let h=w[0]*swamp+w[1]*jungle+w[2]*coast+w[3]*hi+w[4]*fen
  // The land falls into the sea at the edge, broken into keys and shoals.
  const edge=Math.max(Math.abs(x),Math.abs(z)),rim=Math.hypot(x,z)
  const drop=smooth(Math.max(edge,rim*.86)+42*fbm(x*.009,z*.009,4,41),640,742)
  h=mix(h,-8+3*fine,drop)
  H[j*N+i]=h
}
const at=(x,z)=>{const i=clamp(Math.round(x+L.half),0,N-1),j=clamp(Math.round(z+L.half),0,N-1);return H[j*N+i]}
const flats=[...L.settlements.map(s=>({...s,blend:s.id==='city'?46:36})),{...L.temple,blend:40},
  ...L.dens.map(d=>({...d,y:clamp(at(d.x,d.z),d.id==='colossus'?20:.25,60),blend:26,den:true}))]
// Hydraulic erosion carves gullies into the high ground.
{
  const rnd=random(77)
  for(let n=0;n<190000;n++){
    let x=2+rnd()*(N-5),y=2+rnd()*(N-5);if(H[(y|0)*N+(x|0)]<6)continue
    let dx=0,dy=0,sp=1,water=1,sed=0
    for(let k=0;k<42;k++){
      const i=x|0,j=y|0,u=x-i,v=y-j,o=j*N+i,a=H[o],b=H[o+1],c=H[o+N],d=H[o+N+1]
      const gx=(b-a)*(1-v)+(d-c)*v,gy=(c-a)*(1-u)+(d-b)*u,h=a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v
      dx=dx*.1-gx*.9;dy=dy*.1-gy*.9;const l=Math.hypot(dx,dy);if(l<1e-5)break
      x+=dx/l;y+=dy/l;if(x<2||y<2||x>N-3||y>N-3)break
      const p=(y|0)*N+(x|0),nh=H[p]*(1-(x%1))*(1-(y%1))+H[p+1]*(x%1)*(1-(y%1))+H[p+N]*(1-(x%1))*(y%1)+H[p+N+1]*(x%1)*(y%1),dh=nh-h
      const cap=Math.max(-dh,.012)*sp*water*3.2
      if(sed>cap||dh>0){const m=dh>0?Math.min(dh,sed):(sed-cap)*.3;sed-=m;H[o]+=m*(1-u)*(1-v);H[o+1]+=m*u*(1-v);H[o+N]+=m*(1-u)*v;H[o+N+1]+=m*u*v}
      else{const m=Math.min((cap-sed)*.26,-dh,.12);sed+=m;H[o]-=m*(1-u)*(1-v);H[o+1]-=m*u*(1-v);H[o+N]-=m*(1-u)*v;H[o+N+1]-=m*u*v}
      sp=Math.sqrt(Math.max(.01,sp*sp-dh*3));water*=.985
    }
  }
}
// Rivers cut down to a common bed, then settlements and dens level their ground.
for(let k=0;k<N*N;k++){
  const d=river[k];if(d>32)continue
  const h=H[k],bank=smooth(d,-3,2+Math.min(26,Math.max(0,h)*1.25))
  H[k]=mix(Math.min(h,-1.7),h,bank)
}
for(const f of flats){
  const r=f.r+f.blend
  for(let j=Math.max(0,Math.floor(f.z-r+L.half));j<=Math.min(N-1,f.z+r+L.half);j++)for(let i=Math.max(0,Math.floor(f.x-r+L.half));i<=Math.min(N-1,f.x+r+L.half);i++){
    const x=i-L.half,z=j-L.half,d=Math.hypot(x-f.x,z-f.z),k=j*N+i,t=1-smooth(d,f.r,r)
    const y=f.y+(f.den?.35:.1)*fbm(x*.07,z*.07,3,51)
    H[k]=mix(H[k],y,t);if(!f.den)lock[k]=Math.max(lock[k],1-smooth(d,f.r*.8,f.r))
  }
}
// The city: a ring canal inside the walls and a lagoon around it.
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=i-L.half,z=j-L.half,d=Math.hypot(x,z);if(d>200)continue
  const [a,b]=L.plan.canal,k=j*N+i,mid=(a+b)/2
  H[k]=mix(-1.9,H[k],smooth(Math.abs(d-mid),(b-a)/2-1.6,(b-a)/2+.2))
  const moat=Math.abs(d-140-7*noise(x*.03,z*.03,61)),out=smooth(moat,8,17)
  H[k]=mix(Math.min(H[k],-1.6),H[k],out)
}
// Roads grade the slope and stay just above the water. Fords become causeways.
const soft=Float32Array.from(H)
for(const pts of paths){
  const y=pts.map(([x,z])=>Math.max(at(x,z),.75))
  for(let n=0;n<26;n++)for(let i=1;i<y.length-1;i++)y[i]=Math.max(.75,(y[i-1]+y[i]*2+y[i+1])/4)
  pts.forEach(([x,z],n)=>{
    const a=Math.round(x+L.half),b=Math.round(z+L.half)
    for(let j=b-9;j<=b+9;j++)for(let i=a-9;i<=a+9;i++){
      const k=j*N+i,d=Math.hypot(i-L.half-x,j-L.half-z);if(d>9||road[k]<d-1.2)continue
      const base=soft[k],t=1-smooth(d,2.4,8.4)
      H[k]=mix(base,y[n]+.06*noise(i*.4,j*.4,3),t*(1-lock[k]*.9))
    }
  })
}
for(let pass=0;pass<2;pass++){const c=Float32Array.from(H);for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=j*N+i;if(road[k]<9&&!lock[k])H[k]=(c[k]*4+c[k-1]+c[k+1]+c[k-N]+c[k+N])/8}}
const out=new Uint16Array(N*N);let lo=99,top=-99
for(let k=0;k<N*N;k++){lo=Math.min(lo,H[k]);top=Math.max(top,H[k]);out[k]=clamp(Math.round((H[k]+32)*400),0,65535)}
const M=768,mask=new Uint8Array(M*M*4)
for(let j=0;j<M;j++)for(let i=0;i<M;i++){
  const a=i*2+1,b=j*2+1,k=b*N+a,x=a-L.half,z=b-L.half,w=L.weights(x,z),h=H[k]
  const sx=H[k+1]-H[k-1],sz=H[k+N]-H[k-N],slope=Math.hypot(sx,sz)/2
  let path=1-smooth(road[k]+.7*noise(x*.35,z*.35,71),1.3,3.1)
  for(const s of L.settlements){
    const d=Math.hypot(x-s.x,z-s.z)
    if(s.id==='city'){if(d<L.plan.wall+3)path=Math.max(path,.82+.2*noise(x*.12,z*.12,72))}
    else path=Math.max(path,(1-smooth(d,s.r*.4,s.r*.78))*(.8+.4*noise(x*.13,z*.13,73)))
  }
  const wet=clamp(1-smooth(h,.1,2.1)+.25*fbm(x*.05,z*.05,2,75)*(h<4?1:0))
  const o=(j*M+i)*4
  mask[o]=255*clamp(path);mask[o+1]=255*wet
  mask[o+2]=255*clamp(smooth(slope,.62,1.05)+w[3]*.35*smooth(fbm(x*.03,z*.03,3,77),.05,.35))
  mask[o+3]=255*clamp(w[1]+.4*w[0]+.25*w[2]+.5*fbm(x*.017,z*.017,3,79))
}
mkdirSync('data',{recursive:true})
writeFileSync('data/height-delta.bin',packHeights(out,N))
writeFileSync('data/mask-delta.bin',packMask(mask,M))
console.log('height',lo.toFixed(2),top.toFixed(2),'above water',(H.filter(h=>h>0).length/H.length).toFixed(3))
// A hill-shaded preview, also used for the in-game map.
const P=1024,img=Buffer.alloc(P*P*3)
const tone=[[62,84,52],[38,78,44],[86,104,62],[112,108,88],[60,60,72]]
for(let j=0;j<P;j++)for(let i=0;i<P;i++){
  const a=clamp(Math.floor(i*1.5),1,N-2),b=clamp(Math.floor(j*1.5),1,N-2),k=b*N+a,h=H[k],w=L.weights(a-L.half,b-L.half)
  const sh=clamp(.78-.42*(H[k+1]-H[k-1])/2-.42*(H[k+N]-H[k-N])/2,.35,1.45),p=mask[((b>>1)*M+(a>>1))*4]/255
  for(let c=0;c<3;c++){
    let v=tone.reduce((s,t,n)=>s+t[c]*w[n],0)*sh;v=mix(v,[166,138,96][c]*sh,p*.85)
    if(h<0)v=mix([54,92,92][c],[18,42,54][c],clamp(-h/6))
    img[(j*P+i)*3+c]=clamp(v,0,255)
  }
}
writeFileSync('data/map.ppm',Buffer.concat([Buffer.from(`P6 ${P} ${P} 255\n`),img]))
