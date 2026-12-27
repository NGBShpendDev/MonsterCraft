// Landscape pieces share city PBR surfaces, shadow passes, frustum tests and LOD.
// Dimensions are in metres. Curves follow a transported frame so roots can turn
// through vertical without pinching their texture coordinates.
import {falls} from './region-weather.js'
import * as T from 'three'
import {L,garland,lamp} from './kit.js'
import {region,passes,trails,samples} from './frontier.js'
import {height,maskAt,addSolid,slopeAt} from './world.js'
import {random} from './noise.js'
import {outposts} from './outposts.js'
const {sin,cos,PI,abs,hypot,max,min}=Math,tau=2*PI
const V=(...args)=>new T.Vector3(...args)
const bark=0xc89b72,peat=0x75584b
function join(b,a,c,n){
  for(let i=0;i<n;i++)b.x.push(a[i],a[i+1],c[i+1],a[i],c[i+1],c[i])
}
function limb(b,points,r,end,c=bark,n=8,layer=L.bark){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
  const steps=(points.length-1)*(b.lite?1:3)
  const frames=path.computeFrenetFrames(steps,false),len=path.getLength(),ph=b.r(0,tau)
  let last
  if(b.lite)n=max(3,n>>1)
  for(let i=0;i<=steps;i++){
    const f=i/steps,row=[],p=path.getPointAt(f),radius=r+(end-r)*f
    for(let j=0;j<=n;j++){
      const a=tau*j/n,q=frames.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[i],sin(a))
      const v=p.clone().addScaledVector(q,radius*(1+.082*cos(a*3+f*5+ph)+.05*sin(a*5+ph)))
      row.push(b.vert(v.x,v.y,v.z,q.x,q.y,q.z,a*r*.41,f*len*.48,{l:layer,c,v:.47+.18*cos(a*3+ph)}))
    }
    if(last)join(b,last,row,n)
    last=row
  }
}
// Broad broken faces, irregular bedding planes, ledges and frost caps.
function crag(b,x,y,z,r,h,kind,lean=.1){
  const ice=kind===0,dry=kind===1
  const sides=b.lite?7:13,ph=b.r(0,tau),step=b.r(.83,1.4)
  const profile=dry?[[0,1.42],[.19,1.04],[.24,.87],[.49,.72],[.53,.78],[.6,.69],[.82,.63],[.86,.86],[.95,.79],[1,.58]]:
    ice?[[0,1.46],[.28,1.03],[.39,.89],[.43,.72],[.69,.55],[.72,.42],[.89,.27],[1,.042]]:
    [[0,1.15],[.33,.94],[.38,.99],[.78,.87],[.86,.95],[1,.72]]
  const colours=dry?[0xff8f55,0xe8673b,0xffbd77,0xdc6435]:ice?[0x75869c,0xb8cbe2,0x98b5c8,0x697f99]:[0x687065,0x738079,0x46625a,0x505b4f]
  let prev
  for(let k=0;k<=profile.length;k++){
    if(b.lite&&k%2&&k<profile.length-1)continue
    const [f,w]=profile[k]||[1.01,.001],row=[]
    for(let j=0;j<=sides;j++){
      const a=j*tau/sides+ph
      const rad=r*w*(1+.24*cos(3*a+ph+f*1.2)+.16*sin(a*5+f*4)+.107*sin(a*8+f*6))
      row.push(V(x+sin(a)*rad+lean*h*f,y+h*(f+w*((ice?.091:.041)*sin(2*a+ph+f*3)+.039*cos(a))),z+cos(a)*rad*step))
    }
    if(prev)for(let j=0;j<sides;j++){
      const top=k===profile.length,cap=ice&&(top||k===3||k===5||k>=7)
      const c=cap?0xeaf6ff:(!ice&&!dry&&top)?0x5f8a36:colours[(k+(j%4===0?1:0))%4]
      const a=prev[j],d=row[j],u=j*6*r/sides,v=u+6*r/sides
      b.quad(a,prev[j+1],row[j+1],d,{l:11+(dry?1:ice?0:2),c,ou:0,ov:0,v:.52+.12*sin(j*7+ph)},
        top?null:[[u,a.y*.32],[v,prev[j+1].y*.32],[v,row[j+1].y*.32],[u,d.y*.32]])
    }
    prev=row
  }
}
// Folded leaves and petals with a raised midrib and a thin reversed underside.
function blade(b,p,q,mid,width,c,glow=0,n=5){
  const across=V(q.z-p.z,0,p.x-q.x).normalize()
  const path=new T.QuadraticBezierCurve3(p,mid,q)
  let prev
  if(b.lite){
    // A folded kite preserves the leaf area in four triangles at distance.
    const o=path.getPoint(.5)
    const ids=[p,o.clone().addScaledVector(across,width),q,o.clone().addScaledVector(across,-width)]
      .map(({x,y,z},i)=>b.vert(x,y,z,0,1,0,i===1?1:i===3?0:.5,i===2?1:.1,{l:L.leaf,c,glow,v:.48}))
    const [a,u,v,d]=ids
    b.x.push(a,u,v,a,v,d,a,v,u,a,d,v)
    return
  }
  for(let j=0;j<=n;j++){
    const t=j/n,o=path.getPoint(t),w=width*(.008+sin(PI*t)**.7),row=[]
    for(const i of [-1,0,1]){
      const v=o.clone().addScaledVector(across,i*w)
      v.y-=abs(i)*w*.39
      const a=b.vert(v.x,v.y,v.z,across.x*i*.44,1,across.z*i*.44,i*.5+.5,t,{l:L.leaf,c,v:.12+t*.63,glow})
      row.push(a)
    }
    if(prev)for(let k=0;k<2;k++){
      const a=prev[k],u=prev[k+1],v=row[k+1],d=row[k]
      b.x.push(a,u,v,a,v,d,a,v,u,a,d,v)
    }
    prev=row
  }
}
function frond(b,p,a,r,lift,drop,c,count){
  const path=new T.QuadraticBezierCurve3(p,p.clone().add(V(sin(a)*r*.4,lift,cos(a)*r*.4)),p.clone().add(V(sin(a)*r,drop,cos(a)*r)))
  limb(b,path.getPoints(3).map(v=>v.toArray()),r*.019,.007,0x90a444,4,L.leaf)
  if(b.lite){
    for(let j=0;j<3;j++){
      const a=path.getPoint(j*.3),q=path.getPoint(j*.3+.38)
      blade(b,a,q,path.getPoint(j*.3+.21),r*.23,c)
    }
    return
  }
  for(let i=0;i<count;i++){
    const t=.08+i*.88/count,base=path.getPoint(t),s=r*(.12+.18*sin(t*PI))*(1-.55*t)
    for(const side of [-1,1]){
      const dir=a+side*(1.27-t*.7),d=V(sin(dir)*s,b.r(-.54,-.27)*s,cos(dir)*s)
      const tip=base.clone().add(d),mid=base.clone().addScaledVector(d,.55)
      mid.y+=s*.41
      blade(b,base,tip,mid,r*(b.lite?.08:.041)*(1-t*.6),c,0,3)
    }
  }
}
function fern(b,x,y,z,r,number=9){
  for(let j=0;j<number;j++){
    const a=j*2.4,s=r*(1-.58*j/number)
    frond(b,V(x,y,z),a,s,r*(.98+j/number*.44),r*(.1+j/number),b.pick([0x467632,0x83b547,0x3c974a,0x5c9a33]),9)
  }
}
function palm(b,x,z,h,lean){
  const p=[x+lean,h,z+.78]
  limb(b,[[x,-2,z],[x+lean*.11,h*.35,z],[x+lean*.63,h*.74,z+.49],p],.34,.17,0xddae78,10)
  for(let j=0;j<14;j++){
    b.f=random(530+j)
    const outer=j<8
    frond(b,V(...p),j*2.4,outer?b.r(3.8,5.4):b.r(2.4,4),outer?2.1:3.77,outer?b.r(-2.6,-.7):b.r(.22,1.7),b.pick([0x57903f,0x708d33,0x39834c,0x8eab47]),13)
  }
  for(let j=0;j<5;j++)b.ball(p[0]+.3*sin(j*1.3),h-.3,p[2]+.3*cos(j*1.3),.23,{l:L.bark,sy:1.2,c:0x98ac49})
}
function curtain(b,x,y,z,len,dark=false){
  const dx=b.r(-.55,.55),seed=b.r(0,tau)
  const point=t=>V(x+dx*t+.14*sin(t*7+seed),y-t*len,z+.21*cos(t*5+seed))
  const c=dark?0x515c43:0x598640
  limb(b,[0,.25,.5,.74,1].map(t=>point(t).toArray()),.045,.015,c,4,L.leaf)
  if(b.lite)return
  for(let i=0;i<len*3.2;i++){
    const t=i/(len*3.2),a=point(t),d=V((i%2?1:-1)*b.r(.12,.32),-.55,.16*sin(i))
    blade(b,a,a.clone().add(d),a.clone().add(V(d.x,.01,d.z)),dark?.055:.12,i%4?c:dark?0x7c7947:0x96b943,0,3)
  }
}
function bloom(b,x,y,z,r,glow){
  for(let j=0;j<13;j++){
    const a=j*2.4,s=r*(1-j*.043)
    blade(b,V(x,y,z),V(x+s*sin(a),y+r*(.44+j*.038),z+s*cos(a)),V(x+s*.73*sin(a),y+r*.11,z+s*.73*cos(a)),r*.19,j<6?(glow?0x9355fb:0xd24086):0xffb6ac,glow?6:0)
  }
  b.ball(x,y+.39*r,z,.23*r,{l:L.leaf,c:0xffc441,glow:glow?10:0,n:6,m:3})
}
function reeds(b,glow=false){
  for(let i=0;i<34;i++){
    const x=b.r(-1.4,1.4),z=b.r(-1.1,1.1),s=b.r(.5,1.6)
    const a=i*2.4,dx=sin(a)*s,dz=cos(a)*s
    blade(b,V(x,-.19,z),V(x+dx*.63,s*.85,z+dz*.63),V(x,s*1.26,z),.061,b.pick([0x50762a,0x91ad44,0x6c9237]))
    if(i%4)continue
    limb(b,[[x,-.3,z],[x+dx*.14,s,z+dz*.14],[x+dx*.3,s*1.3,z+dz*.3]],.022,.012,0x6b9744,4,L.leaf)
    if(glow)bloom(b,x+dx*.3,s*1.3,z+dz*.3,.26,true)
    else b.ball(x+dx*.3,s*1.3,z+dz*.3,.053,{l:L.bark,sy:3.3,c:0xb35324,n:5,m:4})
  }
}

// Willow, lightning-struck snag, and giant fig each have their own branching
// habit. A twig fan is built once per template, then instanced along the trail.
function veteran(b,i){
  const old=i===7,dead=i===5,lantern=i===4
  const h=old?36:dead?17:lantern?10:13,r=old?3.1:dead?1.35:.86,c=dead?peat:bark
  limb(b,[[0,-4,0],[0,2,0],[-r,h*.41,.6*r],[r*.26,h*.63,-r*.27],[-r*.48,h*.82,0],[r,h,r]],r*1.21,.06,c,14)
  for(let j=0;j<10;j++){
    const a=j*2.4,dx=sin(a)*r,dz=cos(a)*r
    limb(b,[[-r*.42,r*2,0],[dx,r*.96,dz],[dx*2,r*.4,dz*2],[dx*3.1,-1.4,dz*3.1]],r*.6,.09,c)
  }
  for(let j=0;j<9;j++){
    b.f=random(i*1723+j*173)
    const t=.4+j*.062,a=j*2.4,d=h*(.23+.18*b.r()),x=d*sin(a),z=d*cos(a)
    const y=h*min(1.09,t+b.r(.09,.31)),start=t<.52?-.79*r:0
    limb(b,[[start,t*h,0],[x*.34,t*h+r*.2,z*.33],[x*.7,y-r,z*.65],[x,y,z]],r*.46,.028,c)
    if(dead){
      for(let k=0;k<4;k++)limb(b,[[x*.66,y-r,z*.62],[x*.76+sin(k)*1.13,y-r*.23+k*.6,z*.69+cos(k)*1.8],[x*.98+sin(k)*1.68,y+k*.9,z*.77+cos(k)*2.5]],.14,.012,peat,5)
    }else{
      const spread=old?6:3
      for(let k=0;k<(b.lite?13:34);k++){
        const u=k*2.4,R=b.r(.48,1.28)*spread
        const color=old?b.pick([0xbe5f1e,0xd89729,0x869333,0xddaf4e]):lantern?b.pick([0x454c74,0x555579,0x715885]):b.pick([0x447843,0x65952e,0x6ead57])
        blade(b,V(x,y,z),V(x+sin(u)*R,y-b.r(.3,1.6),z+cos(u)*R),V(x+sin(u)*R*.48,y+b.r(.6,2.6),z+cos(u)*R*.48),R*.27,color,0,4)
      }
    }
    const n=b.lite?2:dead?2:old?2:lantern?3:7
    for(let k=0;k<n;k++){
      const f=b.r(.66,.98),len=b.r(.22,.61)*y
      const u=f*x,v=f*z,H=y-3.2*r*(1-f)
      if(lantern){
        limb(b,[[u,H,v],[u+.11,H-len*.56,v+.17],[u,H-len,v]],.026,.01,bark,4)
        if(b.lite)b.ball(u,H-len,v,.25,{l:L.leaf,c:0xfaa6cc,n:4,m:3,glow:4})
        else bloom(b,u,H-len,v,.39,true)
      }else curtain(b,u,H,v,len,dead)
    }
  }
}
function form(b,i){
  if(i===0){
    crag(b,0,-4,0,6.3,32,0,.12)
    crag(b,-4,-4,3,3.9,19,0,.14)
    crag(b,3,-3,3,3.1,14,0,.18)
    crag(b,5,-3,-2,4.2,24,0,.16)
  }else if(i===1){
    crag(b,0,-3,0,4.4,22,1,.025)
    crag(b,3.8,-3,1.8,2.3,14,1,-.03)
    crag(b,-2,-3,3.2,2,9,1,.06)
  }else if(i===3)palm(b,0,0,12.5,3)
  else if(i===6){
    crag(b,0,-3,0,4.9,14,2,.022)
    crag(b,-3,-2,2.6,3.2,8,2,-.04)
    for(let k=0;k<10;k++)curtain(b,sin(k*2.4)*3.6,10.8,cos(k*2.4)*3.6,b.r(3,10))
    if(!b.lite)fern(b,0,10.55,0,3.1)
  }else veteran(b,i)
}
function floorPlant(b,i){
  if(i===0||i===1){
    for(let j=0;j<7;j++)crag(b,b.r(-1.3,1.3),-.27,b.r(-.9,.9),b.r(.17,.56),b.r(.34,1.04),i)
    for(let j=0;j<27;j++){
      const x=b.r(-1.32,1.32),z=b.r(-1,1),h=b.r(.45,1.1)
      blade(b,V(x,-.07,z),V(x+sin(j)*.47,h,z+cos(j)*.45),V(x,h*.84,z),.052,i?0xe6a945:0x79a7a6)
    }
  }else if(i===2||i===4)reeds(b,i===4)
  else if(i===3||i===6)fern(b,0,-.11,0,i===6?2.28:1.47,7)
  else{
    limb(b,[[-1.7,-.21,.35],[0,.28,0],[1.5,-.17,.5]],.35,.18,peat)
    for(let k=0;k<18;k++){
      const x=b.r(-1.21,1.21),z=b.r(-.74,.85),h=b.r(.19,.78)
      b.cyl(x,-.1,z,h*.095,h*.12,h,{l:L.cloth,n:5,c:0xc9ae86})
      b.ball(x,h-.1,z,h*.41,{sy:.57,n:9,m:5,l:L.leaf,c:i===5?0x7fccb4:0xd06721,glow:i===5?1.7:0})
    }
  }
}
function lilies(b){
  for(let i=0;i<21;i++){
    const a=2.4*i,r=b.r(.31,.73),x=sin(a)*i*.159,z=cos(a)*i*.159
    for(let j=0;j<13;j++){
      const u=a+.23+j*.45
      const p=V(x,.052+i*.001,z)
      const edge=v=>V(x+r*sin(v),.095+.02*cos(v*5),z+r*cos(v))
      const q=edge(u),v=edge(u+.45)
      b.quad(p,q,v,p.clone().lerp(v,.04),{l:L.leaf,c:i%3===0?0x497341:0x3b7745,v:.17})
    }
    if(i%4===0)bloom(b,x,.116,z,r*.55,false)
  }
}
const radii=[6.4,4.8,.91,.32,.92,1.61,4.6,3.5],heights=[28,19,13,12.5,10,17,11,36]
export function landscape({type,pieces}){
  // Also reserve the chords between bends. The map draws those segments
  // straight, and a rider may choose the direct route across a bend.
  const lanes=trails.flatMap(line=>[samples(line),...line.slice(1).map((p,i)=>samples([line[i],p]))])
    .flatMap(line=>line.filter((_,i)=>i%3===0))
  const rnd=random(41231)
  const axis=V(0,1,0),matrix=new T.Matrix4(),pos=V(),rot=new T.Quaternion(),scale=V()
  function add(name,x,y,z,yaw,s){
    pieces.add(name,matrix.compose(pos.set(x,y,z),rot.setFromAxisAngle(axis,yaw),scale.setScalar(s)))
  }
  function grove(i,x,z,s,yaw){
    const y=height(x,z)
    add('grove-'+i,x,y,z,yaw,s)
    addSolid({x,z,r:radii[i]*s,h:heights[i]*s,habitat:true})
  }
  type('lily-bank',lilies,{seed:7162,range:94,lite:false,shadow:24})
  for(const {i,x,z} of passes){
    type('grove-'+i,b=>form(b,i),{seed:4500+i,lod:i===3?74:123,range:i<2?780:408,shadow:115})
    type('verge-'+i,b=>floorPlant(b,i),{seed:5600+i,lod:39,range:68,shadow:27})
    const ring=[
      [[-25,-28,1.29],[24,-26,1.56],[-16,-68,2.35],[33,-72,1.84]],
      [[-19,-27,1.08],[24,-33,1.57],[-12,-57,1.64],[37,-42,1.19]],
      [[-12,3,1.26],[14,1,1.15],[-12,-22,1.11],[11,-23,1.41]],
      [[-9,6,1],[9,4,.82],[-16,-8,.74],[17,-19,1.42],[-8,-18,.88]],
      [[-10,3,1.31],[12,-3,.95],[-6,-17,1.12],[13,-19,1.22]],
      [[-12,1,.94],[14,-1,1.21],[-1,-20,1.27],[5,-21,1.55]],
      [[-19,-24,1.4],[17,-25,1.23],[-12,-28,1],[21,-33,1.6]],
      [[-18,-14,1.31],[23,-4,1.1],[-12,-41,1.46],[18,-43,1.75]]
    ][i]
    for(const [u,v,s] of ring)grove(i,x+u,z+v,s,u<0?.2:PI-.3)
    for(const d of [-1,1]){
      for(const [u,v,s] of [[6.9,5.2,1.14],[5.5,9.9,.77],[8.3,9.2,1.36],[5.89,-1.1,.65],[3.9,-10,.91],[5.8,-13,1.08],[5.2,3.3,.64]]){
        add('verge-'+i,x+d*u,height(x+d*u,z+v),z+v,rnd()*tau,s)
      }
    }
  }
  // Keep the seeded formations clear of roads, buildings and previously
  // authored sites. River shelves and tidal pools get their own plant banks.
  for(let u=-1630;u<1630;u+=42)for(let v=-1630;v<1630;v+=42){
    const x=u+40*rnd(),z=v+40*rnd(),p=region(x,z)
    if(!p||max(abs(x),abs(z))<807||hypot(x-p.x,z-p.z)<38||outposts.some(([a,b])=>hypot(x-a,z-b)<22))continue
    const i=p.i,y=height(x,z),s=.66+rnd()*.87,r=radii[i]*s+4
    if(y<-.5){
      if((i===2||i===4||i===5||i===6)&&y>-4.4&&rnd()<.68)add('lily-bank',x,0,z,tau*rnd(),s)
      continue
    }
    if(maskAt(x,z,0)>.075)continue
    if(rnd()<.48&&y>.05&&slopeAt(x,z)<.22){
      let ok=true
      for(let k=0;k<10;k++)if(maskAt(x+r*sin(k*.628),z+r*cos(k*.628),0)>.08)ok=false
      if(ok&&!lanes.some(([a,b])=>(x-a)**2+(z-b)**2<r*r))grove(i,x,z,s,rnd()*tau)
    }
    for(let k=0;k<4;k++){
      const a=x+17*rnd()-8,b=z+17*rnd()-8,h=height(a,b)
      if(h>-.29&&maskAt(a,b,0)<.16&&slopeAt(a,b)<.14)add('verge-'+i,a,h,b,tau*rnd(),.57+rnd()*.84)
    }
  }
  falls(pieces)
  for(const i of [2,4,5]){
    const {x,z}=passes[i]
    for(let k=0;k<46;k++){
      const a=x+(i%2?28:-28)+rnd()*108-54,b=z-63+rnd()*78-39
      if(height(a,b)<-.27)add('lily-bank',a,0,b,tau*rnd(),.53+rnd()*.66)
    }
  }
}

// The span stays clear under every crown for players and traffic.
export function wayCrown(b,i,y,lights){
  const gold={l:L.metal,c:0xffc05f},ash={l:L.beam,c:0xa67a56}
  const silk={l:L.cloth,c:0xffe5ac}
  if(i===0){
    for(let k=-3;k<=3;k++){
      const x=k*1.07,h=1.02+.88*(3-abs(k))
      b.cyl(x,y,0,.72,.46,h,{l:L.stone,c:0xabc9db,n:6})
      b.cyl(x,y+h,0,.61,.025,1.42,{...silk,c:0xb8e1fc,n:6})
      b.cyl(x,y+h-.24,0,.58,.56,.24,gold)
    }
    for(const s of [-1,1]){
      garland(b,[0,y+3.63,.71],[s*6.1,y+.03,0],lights,{sag:.43})
      b.beam([s*3.4,y-1,0],[s*6.18,y+.16,0],.13,ash)
    }
  }else if(i===1){
    // Lintel sundial, concentric hammered rims and radial fins.
    const R=1.87
    for(let k=0;k<32;k++){
      const p=(j,r)=>[sin(j*PI/16)*r,y+1.1+cos(j*PI/16)*r,0]
      b.beam(p(k,R),p(k+1,R),.23,gold)
      b.beam(p(k,R-.32),p(k+1,R-.32),.082,silk)
      b.beam(p(k,R+.09),p(k,R+(k%4===0?.92:k%2?.27:.56)),.13,gold)
      if(k%4===0)b.beam(p(k,.48),p(k,R-.32),.09,ash)
    }
    b.ball(0,y+1.1,0,.61,{...gold,n:18,m:12,glow:1.4})
    for(const s of [-1,1])b.cloth([s*1.88,y+1.28,0],[s*5.12,y+.06,0],[s*5.25,y-.38,.24],[s*1.67,y+.56,.16],.17,{c:0xca5524,stripe:0xe59a31,flutter:1})
  }else if(i===2){
    for(const s of [-1,1]){
      limb(b,[[0,y+.72,0],[s*2.7,y+.08,0],[s*4.1,y+.34,0],[s*5.43,y+1.56,0]],.28,.04,0xce9d56)
      for(let k=0;k<9;k++)curtain(b,s*(2.35+k*.26),y+.14,.43,b.r(.6,2.81))
      reedsAt(s)
    }
    bloom(b,0,y+.45,0,1.77,false)
  }else if(i===3){
    b.cyl(0,y,0,.16,.083,4.62,ash)
    for(const s of [-1,1]){
      const a=[.12*s,y+(s<0?4.31:3.34),0],q=[s*4.85,y+.17,0]
      b.beam(a,q,.1,ash)
      b.cloth(a,q,[s*4.62,y+.06,.06],[s*.12,y+.14,.12],.36,{c:s<0?0xffe3ac:0x22adb1,stripe:s<0?0xe1b875:0x11708d,wave:.11,flutter:1})
      garland(b,[0,y+4.28,-.14],[s*5.6,y-1.15,-.18],lights,{sag:.49})
    }
    b.cloth([0,y+4.6,0],[2.12,y+4.47,0],[2.02,y+4.38,.02],[0,y+3.9,.09],.13,{c:0xd85937,flutter:1})
  }else if(i===4){
    for(let k=-5;k<=5;k++){
      const h=1.8-.24*abs(k)
      b.cyl(k*.79,y,0,.055,.034,h,ash)
      bloom(b,k*.79,y+h,0,k===0?1.1:.58,true)
      if(k%2===0)lamp(b,k*.68,y-1.12-.46*cos(k*1.5),.71,lights,1+.46*cos(k*1.5))
    }
  }else if(i===5){
    for(const s of [-1,1]){
      limb(b,[[s*3.45,.4,.43],[s*3.86,y-1,.21],[s*2.63,y+.22,0],[s*.82,y+1.18,0],[-s*.34,y+2.47,.38]],.47,.035,peat)
      for(let k=0;k<6;k++){
        const a=3.4-.41*k
        limb(b,[[s*a,y+.23+.1*k,0],[s*(a+.34),y+1.2+.16*k,.18],[s*(a+.19),y+b.r(1.61,2.9),-.3]],.18,.008,peat,6)
        curtain(b,s*a,y+.25,.45,b.r(.62,1.55),true)
      }
    }
  }else if(i===6){
    for(const s of [-1,1]){
      fern(b,s*3.52,y-.11,0,2.6)
      for(let k=0;k<13;k++)curtain(b,s*(1.13+.25*k),y+.04,.71,b.r(.59,1.62)+.085*k)
    }
    fern(b,0,y-.05,0,2.17)
  }else{
    for(const s of [-1,1]){
      limb(b,[[s*3.55,.1,.21],[s*3.11,y-1.1,.23],[s*1.24,y+.38,0],[0,y+1.87,0],[s*1.41,y+2.83,.06]],.36,.05,bark)
      for(let k=0;k<3;k++)b.beam([s*.04,y+.1+k*.36,0],[s*(5.2-.73*k),y+.79+k*.47,0],.21,ash)
      garland(b,[s*3.48,y+.7,-.2],[s*17,y+7.2,-13],lights,{sag:2.4})
    }
    lamp(b,0,y+.71,.16,lights,.86)
  }
  function reedsAt(s){
    for(let j=0;j<9;j++)blade(b,V(s*3.4,y,0),V(s*(4+sin(j)),y+1.62+.73*cos(j*2),cos(j)),V(s*3.53,y+1.51,0),.12,0x57b688)
  }
}
