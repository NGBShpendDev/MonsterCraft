// Run from any working directory with Node 24 and sharp installed.
// Keep the original island as the authoritative source for existing saves.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import sharp from 'sharp'
import {trails,channels,passes,heart,samples} from '../src/frontier.js'
import {size,half,weights} from '../src/layout.js'
import {unpackHeights,unpackMask} from '../src/land.js'
import {packHeights,packMask} from './encode-land.mjs'
import {noise,fbm,ridge,clamp,smooth,mix} from '../src/noise.js'
const data=file=>new URL('../data/'+file,import.meta.url)
const old=unpackHeights(readFileSync(data('height-delta.bin')),heart+1)
const mask0=unpackMask(readFileSync(data('mask-delta.bin')),heart/2)
const {round,floor,min,max,abs,hypot,exp}=Math
const N=size+1,K=half+1,offset=(size-heart)/2
const H=new Uint16Array(N*N),M=new Uint8Array(half*half*4)
const oldAt=(x,z)=>old[(round(z)+heart/2)*(heart+1)+round(x)+heart/2]/400-32
const edge=(x,z)=>max(abs(x),abs(z))
const influence=(x,z,c,d,r)=>exp(-((x-c)**2+(z-d)**2)/(r*r))
const raw=new Float32Array(K*K),river=new Float32Array(K*K).fill(1e3)
const path=new Float32Array(K*K).fill(100),grade=new Float32Array(K*K)
const rough=new Uint8Array(K*K),green=new Uint8Array(K*K)
function stamp(x,z,r,cb){
  const lo=max(0,Math.ceil((x+half-r)/2)),hi=min(half,floor((x+half+r)/2))
  for(let j=max(0,Math.ceil((z+half-r)/2));j<=min(half,(z+half+r)/2);j++){
    for(let i=lo;i<=hi;i++){
      const d=Math.sqrt((i*2-half-x)**2+(j*2-half-z)**2)
      if(d<r)cb(j*K+i,d)
    }
  }
}
for(const [width,line] of channels){
  for(const [x,z] of samples(line)){
    const w=width*(1+.45*noise(x*.012,z*.012,207))
    stamp(x,z,w+39,(k,d)=>river[k]=min(river[k],d-w))
  }
}
for(let j=0;j<K;j++)for(let i=0;i<K;i++){
  const x=i*2-half,z=j*2-half,k=j*K+i,d=edge(x,z)
  if(d<=664){raw[k]=oldAt(x,z);continue}
  const w=weights(x,z),r=river[k]
  const hummock=fbm(x*.011,z*.011,4,32),fine=noise(x*.052,z*.052,49)
  const hills=fbm(x*.0026,z*.0026,4,72)
  const spurs=ridge(x*.004,z*.004,4,93)
  const shore=smooth(max(d,hypot(x,z)*.81)+95*hummock+16*fine,1510,1718)
  let h=(.92+5*hills+1.5*hummock)*w[0]+(13+25*hills+11*hummock+17*spurs)*w[1]
    +(1.42+8*hills+3.4*hummock)*w[2]+(30+53*hills+9*hummock+45*spurs)*w[3]+(1.6+8*hills+4*hummock)*w[4]
  h+=fine*(.22+w[3]*.6)+16*w[1]*influence(x,z,-1130,-1270,328)
  // Stillwater lagoons and the chain of shores south of Blackroot.
  for(const [a,b,R] of [[975,356,127],[-506,1140,95],[-1113,681,148],[1227,-415,133],[-110,980,84],[492,1231,114]]){
    const d2=(x-a)**2+(z-b)**2
    if(d2<2.25*R*R)h=mix(h,-4+hummock,1-smooth(Math.sqrt(d2)+hummock*26,R*.6,R*1.37))
  }
  h=mix(-3.8+hummock,h,smooth(r,-9,32))
  h=mix(h,-9+fine+3*hummock,shore)
  for(const p of passes){
    const sq=(x-p.x)**2+(z-p.z)**2
    if(sq<94**2)h=mix(p.y,h,smooth(Math.sqrt(sq),21,94))
    // The four lowland stops face oxbows, split by the raised road.
    if(p.y<6&&sq<192**2){
      const u=x-p.x,v=z-p.z
      const radius=hypot((u-(p.i%2?33:-33))*.65,v+66)+hummock*17+2*fine
      const shore=smooth(radius,29,52)
      h=mix(h,mix(-3.3+.24*hummock,h,shore),smooth(Math.sqrt(sq),23,37))
    }
  }
  // Keep the old skiff racing lanes and dive bank at their original depths.
  const bay=smooth(z,626,680)*(1-smooth(abs(x-36),216,310))
  const rim=664+bay*76
  raw[k]=d<766?mix(oldAt(x,z),h,smooth(d,rim,766)):h
  rough[k]=round(63*clamp((w[3]*.9+w[1]*.23)*(.6+hummock+.2*fine)))
  green[k]=round(63*clamp(w[1]*(.8+.55*hummock)+.35*w[4]+.16*w[0]))
}
// Fit the road profile to the long slopes. Raise short water crossings
// above water level, retaining the original terrain outside the trail.
for(const line of trails){
  const points=samples(line)
  const y=points.map(([x,z])=>max(1.12,raw[round((z+half)/2)*K+round((x+half)/2)]))
  for(let i=1;i<y.length;i++)y[i]=max(y[i],y[i-1]-.24)
  for(let i=y.length-2;i>=0;i--)y[i]=max(y[i],y[i+1]-.24)
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i]
    let sum=0
    for(let a=-11;a<=11;a++)sum+=y[clamp(i+a,0,y.length-1)]
    stamp(x,z,19,(k,d)=>{if(d<path[k]){path[k]=d;grade[k]=sum/23}})
  }
}
for(let j=0;j<K;j++)for(let i=0;i<K;i++){
  const x=i*2-half,z=j*2-half,k=j*K+i,d=edge(x,z)
  if(d<=664&&path[k]>=19)continue
  raw[k]=mix(raw[k],grade[k],1-smooth(path[k],3.4,9+9*smooth(d,664,700)))
  if(i===half||j===half)continue
  const m=4*(j*half+i)
  const oldKey=4*((j-offset/2)*heart/2+i-offset/2)
  const layers=[1-smooth(path[k],1.6,4.6),1-smooth(raw[k],.1,2.6),rough[k]/63,green[k]/63]
  for(let c=0;c<4;c++){
    const value=round(layers[c]*63)*4
    M[m+c]=d>=766?value:c===0?max(mask0[oldKey+c],value):round(mix(mask0[oldKey+c],value,smooth(d,664,766)))
  }
}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=i-half,z=j-half,d=edge(x,z),k=(j>>1)*K+(i>>1)
  if(d<=664&&path[k]>10){
    H[j*N+i]=old[(j-offset)*(heart+1)+i-offset]
    if(!(j%2||i%2)){
      const at=4*((j-offset)/2*heart/2+(i-offset)/2)
      if(path[k]>=19)M.set(mask0.subarray(at,at+4),4*((j>>1)*half+(i>>1)))
    }
    continue
  }
  const a=i&1,b=(j&1)*K
  const h=(raw[k]+raw[k+a]+raw[k+b]+raw[k+a+b])*.25
  H[j*N+i]=round(clamp(32+h,0,163.8)*100)*4
}
for(const line of trails)for(const [x,z] of samples(line)){
  const surface=H[(round(z)+half)*N+round(x)+half]/400-32
  if(surface<.6)throw Error('Submerged trail at '+x+', '+z)
}
for(const [name,bytes] of [['uplands',packHeights(H,N)],['habitats',packMask(M,half)]]){
  const compressed=gzipSync(bytes,{level:7})
  writeFileSync(data(name+'.bin'),compressed)
  console.log(name,compressed.length)
}
// North-west relief, shaded shallows, trail ink and close contours.
const P=half,chart=Buffer.alloc(P*P*3)
const colours=[[97,128,78],[43,101,73],[126,145,91],[157,140,105],[85,91,79]]
for(let j=0;j<P;j++)for(let i=0;i<P;i++){
  const x=i*2+1,z=j*2+1,k=z*N+x,h=H[k]/400-32,m=4*(j*P+i),w=weights(x-half,z-half)
  const light=clamp(1+(H[k+1]-H[k-1]+H[k+N]-H[k-N])*.0009,.56,1.44)
  const ink=M[m]/255,grain=noise(x*.19,z*.19,45)
  for(let c=0;c<3;c++){
    const tint=colours.reduce((sum,col,b)=>sum+col[c]*w[b],0)
    const water=mix([20,51,69][c],[70,145,145][c],smooth(h,-7,0))
    const ground=mix(tint,[219,208,175][c],smooth(h,45,97))
    const contour=h>4&&h%8<.48?.88:1
    const coast=mix([196,182,136][c],ground,smooth(h,0,1))
    chart[(j*P+i)*3+c]=clamp(round(mix(h<0?water:coast*contour*light,[245,207,136][c],ink*.85)+grain*5),0,255)
  }
}
await sharp(chart,{raw:{width:P,height:P,channels:3}}).webp({quality:92}).toFile(fileURLToPath(data('frontier.webp')))
console.log('Land km²',H.reduce((n,h)=>n+(h>=12800),0)/1e6)
