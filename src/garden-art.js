import * as T from 'three'
import {Builder,L,lamp,basket,sack} from './kit.js'
import {gardenSite as site,beds,fraction,blooming,capacity} from './garden-rules.js'
import {cover} from './flora.js'
import {height,addSolid} from './world.js'
import {wall} from '../ape/parkour.js'

const {sin,cos,PI,min,max}=Math,V=(x,y,z)=>new T.Vector3(x,y,z)
const dark={l:L.beam,c:0x6a3f28},plank={l:L.plank,c:0xb57b49},trim={l:L.beam,c:0xdbab6b}
const gold={l:L.metal,c:0xf5af44},teal={l:L.plank,c:0x287465},clay={l:L.brick,c:0xb95631}
const leaf=(c,v=.8)=>({l:L.leaf,c,v,n:6,m:4}),brass={l:L.metal,c:0x845530}
// A curved blade with a raised central vein and an underside. Leaf and petal
// silhouettes are independent of the wind-driven movement of the stem.
function blade(b,x,y,z,a,len,width,rise,c){
  const at=(u,v,h)=>V(x+sin(a)*len*u+cos(a)*width*v,y+h,z+cos(a)*len*u-sin(a)*width*v)
  const mid=at(.45,0,rise*.77+len*.19),base=at(0,0,0)
  for(const s of [-1,1]){
    const edge=at(.36,s,rise*.5+len*.07)
    const end=at(.81,.52*s,rise*.91),tip=at(1,.018*s,rise),ridge=at(.98,0,rise)
    const mat=leaf(c,s<0?.56:.95)
    b.quad(base,edge,end,mid,mat);b.quad(mid,end,tip,ridge,mat)
    b.quad(mid,end,edge,base,mat);b.quad(ridge,tip,end,mid,mat)
  }
}
function flowers(b,x,y,z,c,r){
  for(let j=0;j<7;j++)blade(b,x,y,z,j*2*PI/7,r,.33*r,r*b.r(.25,.72),c)
  b.ball(x,y+.018,z,r*.35,{...leaf(0xffce4d),glow:1.2})
}
function crop(id){
  const b=new Builder(307+id),top=new Builder(118+id)
  const colors=[0x48ba83,0x78ba36,0xc6c654,0x307e65,0x2b7249,0x529bba]
  const count=[7,3,12,5,3,6][id]
  for(let i=0;i<count;i++){
    const x=((i+.5)/count-.5)*1.37,z=(i%2?1:-1)*b.r(.07,.27)
    const h=b.r(.7,1.08)*[.66,.96,.96,.86,1.15,.9][id],a=b.r(0,6.28)
    const X=x+b.r(-.09,.09),Z=z+b.r(-.09,.09)
    b.beam([x,0,z],[X,h,Z],id===4?.055:.023,{l:L.leaf,c:id===4?0x734023:0x639144})
    for(let j=0;j<(id===4?19:id===2?4:10);j++){
      const t=.09+.84*j/(id===4?19:id===2?4:10)
      const size=id===4?.4*(1-t)+.13:id===1?.34:id===2?.16:.24
      blade(b,x+(X-x)*t,h*t,z+(Z-z)*t,a+j*2.39,size,b.r(.24,.5)*size,id===2?.38:b.r(.04,.2),j%3?colors[id]:0x9ac64b)
    }
    if(id===0)flowers(top,X,h,Z,0xe5f6e3,.085)
    if(id===1){
      for(let k=0;k<3;k++){
        const d=a+k*2.09,xx=X+sin(d)*.179,zz=Z+cos(d)*.179,yy=h*(.96-.19*k)
        b.beam([X,yy+.04,Z],[xx,yy,zz],.019,leaf(0x669043))
        for(let j=0;j<5;j++){
          const r=j*PI*.4
          top.ball(xx+.045*cos(r),yy-.095,zz+.045*sin(r),.073,{...leaf(k===1?0xff9c21:0xff6127),sy:1.57})
        }
        top.ball(xx,yy+.014,zz,.04,leaf(0x728339))
      }
    }
    if(id===2)top.ball(X,h+.056,Z,.055,{...leaf(0xf6d37e),sy:2.9})
    if(id===3){flowers(top,X,h,Z,0xff497b,.232);flowers(top,X,h+.043,Z,0xff9eaf,.144)}
    if(id===4)for(let j=0;j<3;j++)top.ball(X+.13*sin(a+j*2),h*(.37+.23*j),Z+.13*cos(a+j*2),.077,{...leaf(0xff8912),sy:1.41,glow:1.7})
    if(id===5){
      top.cyl(X,h-.065,Z,.016,.119,.14,{l:L.cloth,c:0x717aff,n:5,glow:2.7})
      top.cyl(X,h+.075,Z,.119,.003,.19,{l:L.cloth,c:0x98f5ff,n:5,glow:2.7})
    }
  }
  return [b.geometry(),top.geometry()]
}
function yard(){
  const b=new Builder(727)
  // Walkway, edged raised beds, potting soil and hammered brass fittings.
  for(let j=0;j<27;j++)b.box(-3.67+j*.28,-.1,0,.27,.15,b.r(1.05,1.16),j%3?plank:dark)
  for(const p of beds)b.at(p.x-site.x,0,p.z-site.z,0,0,0,1,()=>{
    b.box(0,-.36,0,1.73,.76,1.32,dark)
    b.box(0,.399,0,1.65,.04,1.23,{l:L.earth,c:0x4f2a1a})
    for(let j=0;j<4;j++)b.box(0,.425,j*.281-.42,1.57,.048,.199,{l:L.earth,c:0x94512b,b:.023})
    for(let j=0;j<40;j++)b.ball(b.r(-.76,.76),.471,b.r(-.55,.55),b.r(.013,.035),
      {l:L.earth,c:b.pick([0x56331a,0xc08556,0x835031]),sy:.65,n:4,m:2})
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        b.box(0,i*.15,s*.677,1.8,.142,.075,i===1?teal:plank)
        b.box(s*.867,i*.15,0,.075,.142,1.32,i===1?teal:plank)
      }
      b.box(0,.45,s*.667,1.89,.075,.109,trim)
      b.box(s*.856,.45,0,.112,.075,1.27,trim)
      for(const z of [-.66,.66]){
        b.box(s*.837,-.025,z,.134,.61,.14,dark)
        b.box(s*.837,.545,z,.158,.048,.161,gold)
      }
    }
  })
  // Ivy trellis, suspended lanterns and a line of stitched flags.
  for(const x of [-3.24,-1.04,1.04,3.24]){
    b.box(x,-.29,-2.53,.149,2.82,.17,dark)
    b.box(x,2.41,-2.53,.234,.107,.234,trim)
    b.ball(x,2.57,-2.53,.095,gold)
    if(Math.abs(x)>2)lamp(b,x,1.84,-2.26,null,.31)
    for(let j=0;j<20;j++){
      const a=j*1.07,y=j*.113
      blade(b,x+.098*sin(a),y,-2.53+.093*cos(a),a,b.r(.14,.32),.072,.052,b.pick([0x3a8344,0x88b345]))
    }
  }
  b.box(0,2.22,-2.49,6.97,.149,.25,plank)
  for(let j=0;j<3;j++){
    const x=j*2.1-2.1
    for(const s of [-1,1])b.beam([x-s*.96,.04,-2.55],[x+s*.96,1.8,-2.55],.065,trim)
    for(let k=0;k<5;k++){
      const x0=x-.98+k*.397
      b.cloth([x0,2.24,-2.33],[x0+.33,2.24,-2.33],[x0+.22,1.85,-2.27],[x0+.105,1.85,-2.27],.09,{c:[0xf69925,0x198d83,0xd55135][(j+k)%3],n:4,m:2,flutter:true})
    }
  }
  // A pitched roof over a stack of removable comb boxes.
  b.at(3.74,0,-1.42,-.44,0,0,1,()=>{
    for(const x of [-.32,.32])for(const z of [-.3,.3])b.box(x,-.24,z,.11,.69,.11,dark)
    for(let i=0;i<4;i++){
      b.box(0,.38+i*.24,0,.81,.23,.78,i===2?teal:trim)
      b.box(0,.43+i*.24,.406,.28,.05,.044,brass)
    }
    b.box(0,.36,.47,.78,.055,.27,trim)
    b.box(0,.416,.405,.43,.064,.025,dark)
    for(const s of [-1,1])b.beam([s*.58,1.34,0],[0,1.69,0],.104,{...clay,t2:1.07})
    b.box(0,1.33,0,.89,.154,.81,plank)
  })
  // Open rain barrel with iron bands, rain funnel and tap.
  b.at(-3.72,.02,-1.5,0,0,0,1,()=>{
    for(let j=0;j<14;j++){
      const a=j*PI/7
      b.at(.465*sin(a),-.29,.465*cos(a),a,0,0,1,()=>b.box(0,0,0,.202,1.38,.058,teal))
    }
    for(const y of [.08,.82,1.01])b.cyl(0,y,0,.516,.516,.056,{...brass,n:14,open:1})
    b.box(0,.25,.53,.072,.09,.24,gold)
    b.box(0,.21,.63,.089,.14,.08,gold)
  })
  for(const s of [-1,1]){
    const x=s*3.57
    b.cyl(x,-.12,1.65,.25,.38,.6,{...clay,bulge:.22})
    b.cyl(x,.46,1.65,.42,.42,.076,{...clay,top:{c:0x362219}})
    for(let j=0;j<14;j++){
      const xx=x+b.r(-.3,.3),z=1.65+b.r(-.26,.26),y=b.r(.6,1.07)
      b.beam([x,.47,1.65],[xx,y,z],.02,leaf(0x578034));flowers(b,xx,y,z,j%3?0xffac26:0xf9583b,.112)
    }
  }
  b.at(-3.64,0,.78,.1,0,0,1,()=>{
    b.box(.36,.1,-.46,.115,1.73,.115,dark)
    lamp(b,.36,1.97,-.46)
  })
  basket(b,3.57,.025,1,.29,'fruit');sack(b,-3.76,.025,1,.244)
  return b.geometry()
}

function can(){
  const b=new Builder(242)
  b.cyl(0,0,0,.16,.134,.28,gold)
  b.cyl(0,.22,0,.148,.148,.047,teal)
  b.beam([-.11,.05,0],[-.44,.32,0],.061,trim)
  b.ball(-.46,.34,0,.078,brass)
  for(let i=0;i<9;i++){
    const p=a=>[.122+.136*sin(a),.155+.124*cos(a),0]
    b.beam(p(i*PI/9),p((i+1)*PI/9),.034,brass)
  }
  return b.geometry()
}
function bee(){
  const b=new Builder(11)
  b.ball(0,0,0,.071,leaf(0xffba24));b.ball(0,0,.067,.053,leaf(0x422419))
  b.ball(0,0,-.04,.066,leaf(0x432117))
  b.ball(0,0,-.075,.048,leaf(0xffa708))
  const w=new Builder(2)
  w.ball(.084,0,0,.078,{...leaf(0xf4f4c8),sy:.135,glow:.63})
  return [b.geometry(),w.geometry()]
}
export function gardenArt(G){
  const root=new T.Group(),y=height(site.x,site.z)+.075
  root.position.set(site.x,y,site.z);root.name='Honeybell Garden'
  G.scene.add(root)
  // Use the same undergrowth mask as the builder so the scythe and gathering
  // prompts ignore the ground underneath the plots, without harvesting it.
  for(const dx of [-1.6,1.6])cover(site.x+dx,site.z,3.02,true,G.flora.variants)
  G.flora.refresh()
  const mesh=(p,g,x=0,h=0,z=0,m=G.kit)=>{
    const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=m===G.kit;o.position.set(x,h,z);p.add(o);return o
  }
  // Reuse the town's closest-light pool, including its time-of-day falloff.
  for(const s of [-1,1])G.town.extra.push({x:site.x+s*3.12,y:y+1.86,z:site.z-1.94,c:0xffb76c,p:12})
  for(const p of beds)addSolid(wall(p.x,p.z,.9,.7,y+.513))
  addSolid(wall(site.x,site.z-2.53,3.27,.08,y+2.5))
  for(const s of [-1,1]){
    addSolid(wall(site.x+s*3.71,site.z-1.45,.44,.46,y+(s>0?1.58:1.05)))
    addSolid(wall(site.x+s*3.57,site.z+1.65,.31,.31,y+.5))
  }
  G.town.extra.push({x:site.x-3.23,y:y+1.92,z:site.z+.35,c:0xffc884,p:8})
  const cached=new Map(),plots=beds.map(p=>({x:p.x-site.x,z:p.z-site.z}))
  let tank,bees,shower,drops,halo,pollen,fx=null
  const chosen=V(),eye=V(),q=new T.Quaternion(),up=V(0,1,0),right=V(1,0,0)
  function build(){
    mesh(root,yard())
    tank=mesh(root,new T.CylinderGeometry(.448,.448,.029,16),-3.72,1,-1.5,new T.MeshStandardMaterial({color:0x0c4548,roughness:.56,metalness:.22}))
    pollen=new T.InstancedMesh(new T.OctahedronGeometry(.047),new T.MeshBasicMaterial({color:0xffd773}),26)
    pollen.frustumCulled=false;root.add(pollen)
    const [body,wing]=bee()
    bees=Array.from({length:4},()=>{
      const o=mesh(root,body)
      return {o,wings:[mesh(o,wing),mesh(o,wing)]}
    })
    shower=mesh(root,can());shower.visible=false
    drops=new T.InstancedMesh(new T.SphereGeometry(.028,5,4),new T.MeshBasicMaterial({color:0x99ebff}),24)
    drops.frustumCulled=false;root.add(drops)
    const frame=new Builder(920),glow={l:L.cloth,c:0xffce62,glow:2.1}
    for(const s of [-1,1]){
      frame.box(0,0,s*.72,1.86,.021,.036,glow)
      frame.box(s*.92,0,0,.036,.021,1.44,glow)
    }
    halo=mesh(root,frame.geometry())
  }
  const mat=new T.Matrix4(),origin=V(),speed=V(),pt=V()
  function pour(t){
    const u=fx?.op==='water'?(t-fx.start)/1.45:2
    shower.visible=drops.visible=u<1
    if(!shower.visible)return
    const {x,z}=plots[fx.i]
    shower.rotation.z=1.32*min(1,u*6,(1-u)*6)
    shower.position.set(x+.65+sin(PI*u)*.1,1.6+.3*cos(PI*u*2),z+.14)
    origin.set(-.46,.34,0).applyQuaternion(shower.quaternion).add(shower.position)
    for(let i=0;i<24;i++){
      const d=(i*.117+t*1.88)%1*.52
      speed.set(-1.45+.87*sin(i*2.62+t*4),-.6,.88*cos(i*3.83+t))
      pt.copy(origin).addScaledVector(speed,d);pt.y-=4.905*d*d
      if(pt.y>.49&&u>.099&&u<.93)mat.makeScale(1,1.52,1)
      else mat.makeScale(0,0,0)
      drops.setMatrixAt(i,mat.setPosition(pt))
    }
    drops.instanceMatrix.needsUpdate=true
  }
  // Ripened seed heads arc toward the basket. Pressed nectar rises at the hive.
  function collect(t){
    const honey=fx?.op==='press',elapsed=fx?t-fx.start:2
    pollen.visible=elapsed<1.3&&(honey||fx?.op==='pick')
    if(!pollen.visible)return
    const source=plots[fx.i]
    for(let j=0;j<pollen.count;j++){
      const u=min(1,max(0,(elapsed-.012*j)*1.08)),a=j*2.4,d=sin(PI*u)
      const x=honey?3.74+.39*cos(a+4*u):source.x+(3.57-source.x)*u+cos(a)*.52*(1-u)
      const z=honey?-1.42+.38*sin(a+4*u):source.z+(1-source.z)*u+sin(a)*.36*(1-u)
      const y=honey?.72+1.64*u:.9-.55*u+d*(.94+.1*(j%6))
      mat.makeScale(d,d*1.67,d);pollen.setMatrixAt(j,mat.setPosition(x,y,z))
    }
    pollen.instanceMatrix.needsUpdate=true
  }
  function animate(g,focus,i){
    const calm=G.save.settings.calm,t=performance.now()/1000,motion=calm?0:t
    const blooms=[]
    halo.visible=focus&&i>=0
    if(halo.visible)halo.position.set(plots[i].x,.553,plots[i].z)
    tank.position.y=.14+.88*g.water/capacity(g)
    for(let j=0;j<plots.length;j++){
      const v=plots[j],b=g.beds[j]
      if(v.seed!==b.seed){
        v.seed=b.seed
        if(v.stem){root.remove(v.stem,v.fruit);v.stem=v.fruit=null}
        if(b.seed!=null){
          if(!cached.has(b.seed))cached.set(b.seed,crop(b.seed))
          const [base,heads]=cached.get(b.seed)
          v.stem=mesh(root,base,v.x,.458,v.z);v.fruit=mesh(root,heads,v.x,.458,v.z)
        }
      }
      if(!v.stem)continue
      const f=fraction(b),s=.22+.78*Math.sqrt(f),a=.032*sin(motion*(1.6+(G.rain||0))+j*1.25)
      const pop=fx?.i===j&&fx.op==='sow'&&!calm?min(1,(t-fx.start)*3):1
      v.stem.scale.set(.94,s*pop,.94);v.stem.rotation.z=a
      v.fruit.visible=blooming(b)
      if(!v.fruit.visible)continue
      blooms.push(v)
      v.fruit.rotation.z=a;v.fruit.scale.copy(v.stem.scale)
      v.fruit.position.y=.458-(1-f)*.22
    }
    bees.forEach(({o,wings},k)=>{
      o.visible=!calm&&(k<2||G.save.settings.quality>0)
      if(!o.visible)return
      const a=motion*.59+k*1.41,p=blooms[k%blooms.length]||{x:3.6,z:1.58}
      const fly=(1+cos(a))*.5
      o.position.set(3.74+(p.x-3.74)*fly+.26*sin(6*a),1.42+.29*sin(a*4)+.11*cos(a*11),-1.12+(p.z+1.12)*fly+.59*cos(5*a))
      o.rotation.y=Math.atan2((3.74-p.x)*sin(a)+3.12*cos(6*a),-(p.z+1.12)*sin(a)-5.9*sin(5*a))
      wings[0].rotation.z=.42+.63*sin(t*94+k);wings[1].rotation.z=PI-wings[0].rotation.z
    })
    if(calm)fx=null
    pour(t);collect(t)
  }
  // Borrow the view only during the draw pass. The projection is restored for
  // targeting, photo mode and the player's spring camera before the next tick.
  const cam=G.camera
  let wasVisible,fov,borrowed=false
  function frame(g,focus,i){
    root.visible=Math.hypot(G.p.x-site.x,G.p.z-site.z)<85&&!G.rooms.active
    if(!root.visible)return
    if(!tank)build()
    const lens=focus&&document.querySelector('#garden-lens')
    animate(g,!!lens,i)
    if(!lens)return
    const r=lens.getBoundingClientRect()
    if(r.height<50||r.width<50)return
    borrowed=true;eye.copy(cam.position);q.copy(cam.quaternion);fov=cam.fov
    wasVisible=G.hero.root.visible;G.hero.root.visible=false
    cam.fov=40;cam.updateProjectionMatrix()
    const scale=max(9.04/r.width,6.05/r.height),d=scale*innerHeight/(2*Math.tan(cam.fov*PI/360))
    chosen.set(site.x,y+.56,site.z-.28)
    cam.position.set(site.x,chosen.y+d*.778,chosen.z+d*.628);cam.lookAt(chosen)
    cam.position.addScaledVector(right,(innerWidth/2-r.x-r.width/2)*scale)
    cam.position.addScaledVector(up.set(0,1,0).applyQuaternion(cam.quaternion),(r.y+r.height/2-innerHeight/2)*scale)
    cam.updateMatrixWorld()
    for(const btn of lens.children){
      const p=beds[+btn.dataset.v]
      if(!p)continue
      chosen.set(p.x,y+.64,p.z+.49).project(cam)
      btn.style.left=((chosen.x+1)*innerWidth/2-r.x)+'px'
      btn.style.top=((1-chosen.y)*innerHeight/2-r.y)+'px'
    }
  }
  function restore(){
    if(!borrowed)return
    cam.position.copy(eye);cam.quaternion.copy(q);cam.fov=fov
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    G.hero.root.visible=wasVisible;borrowed=false
  }
  return {frame,restore,effect(o){fx={...o,start:performance.now()/1000}}}
}
