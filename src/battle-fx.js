// One dynamic ribbon batch for local and co-op combat. Each curve is
// sampled once in world space, then revealed and tapered over its lifetime.
import * as T from 'three'
const {sin,cos,PI,min,max,atan2}=Math
const tau=2*PI,V=()=>new T.Vector3()
const palette={blade:0xff9964,brawn:0xffbf54,spear:0x63e9ee,bow:0xadfc84,magic:0xc99cff}
const capacity=96,steps=22,vertices=capacity*steps*6+768
export function battleEffects(G){
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage)
  const color=new T.BufferAttribute(new Float32Array(vertices*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos);geo.setAttribute('color',color)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,toneMapped:false}))
  mesh.name='Combat ribbons';mesh.frustumCulled=mesh.visible=false;G.overlay.add(mesh)
  const rows=Array.from({length:capacity},()=>({p:Array.from({length:steps+1},V),t:1,life:0,c:new T.Color()}))
  let cursor=0,count=0,traces=new WeakMap()
  const eye=V(),width=V(),tangent=V(),normal=V(),mid=V(),a0=V(),a1=V(),b0=V(),b1=V(),at=V(),tip=V()
  const calm=()=>G.save.settings?.calm
  const sparse=()=>calm()||(G.save.settings?.quality??2)<2
  const near=h=>h.root.visible&&h.root.position.distanceToSquared(G.p)<48*48
  function curve(tint,size,life,n,sample,delay=0,trail=false){
    const row=rows[cursor];cursor=(cursor+1)%capacity
    row.t=-delay;row.life=life;row.n=n;row.size=size;row.trail=trail;row.c.setHex(tint)
    for(let i=0;i<=n;i++)sample(row.p[i],i/n,i)
  }
  function vertex(v,c,k){
    pos.setXYZ(count,v.x,v.y,v.z);color.setXYZW(count++,c.r*1.7,c.g*1.7,c.b*1.7,k)
  }
  function draw(row){
    const u=row.t/row.life,fade=(1-u)**.78*(calm()?.42:.93)
    const front=row.trail?1:min(1,u*3.9+.09)
    const tail=row.trail?0:max(0,(u-.28)/.72)
    const {p,n,size,c}=row
    const start=Math.floor(n*tail),end=Math.ceil(n*front)
    let last=0
    for(let j=start;j<=end;j++){
      const f=j/n
      const edge=row.trail?1:Math.sqrt(max(0,sin(PI*(f-tail)/max(.001,front-tail))))
      const alpha=fade*(row.trail?1:.25+.75*edge)
      const point=p[j]
      tangent.subVectors(p[min(j+1,n)],p[max(j-1,0)])
      normal.subVectors(eye,point)
      width.crossVectors(tangent,normal).normalize().multiplyScalar(size*fade*(.03+.97*edge))
      b0.copy(point).sub(width);b1.copy(point).add(width)
      if(j>start){
        vertex(a0,c,last);vertex(a1,c,last);vertex(b1,c,alpha)
        vertex(a0,c,last);vertex(b1,c,alpha);vertex(b0,c,alpha)
      }
      a0.copy(b0);a1.copy(b1);last=alpha
    }
  }
  // Show the next beat's real radius. The spear outline is clipped to
  // its thrust lane. The bow brackets follow the lock, not a fictitious AoE.
  const ink=new T.Color(),guide=Array.from({length:100},V)
  let cached=null,sampleAt=0
  function telegraph(action){
    if(!action?.m.ultimate||action.finalSent||G.player.dead||G.player.mount||G.rooms?.active){
      cached=null;return
    }
    const {school,m,beat,dir,age}=action
    const target=m.remote?action.e?.pos:G.p
    const bow=school==='bow'?G.combat.lock:null
    if(!target||school==='bow'&&(!bow||bow.dead||bow.gone))return
    const left=action.beats[beat]-age
    const glow=calm()?.36:.43+.35*(1-T.MathUtils.smoothstep(left,0,.28))
    ink.setHex(action.accent?0xffdf76:palette[school])
    function line(a,b,w,opacity){
      tangent.subVectors(b,a);normal.subVectors(eye,a)
      width.crossVectors(tangent,normal).normalize().multiplyScalar(w)
      a0.copy(a).add(width);a1.copy(a).sub(width)
      b0.copy(b).add(width);b1.copy(b).sub(width)
      vertex(a0,ink,opacity);vertex(a1,ink,opacity);vertex(b1,ink,opacity)
      vertex(a0,ink,opacity);vertex(b1,ink,opacity);vertex(b0,ink,opacity)
    }
    if(bow){
      const radius=T.MathUtils.clamp((bow.r||.5)*1.24,.45,2.8)
      for(let j=0;j<4;j++)for(let i=0;i<6;i++){
        const angle=j*PI/2+(i-2.5)*.13
        const r=radius*(1+.21*T.MathUtils.smoothstep(left,.01,.29))
        const pt=guide[i].set(r*cos(angle),r*sin(angle),0).applyQuaternion(G.camera.quaternion).add(bow.pos)
        pt.y+=(bow.h||1.8)*.55
        if(i)line(guide[i-1],pt,.019*radius,glow)
      }
      return
    }
    const r=(m.radius||m.reach)*(m.form==='wheel'&&!m.variant?.7+beat*.1:1)
    const lane=m.narrow&&!m.around?m.narrow:0
    const steps=64
    // Reuse terrain samples over several frames, including on bridges.
    if(cached!==action||age>=sampleAt||action.guideBeat!==beat){
      cached=action;sampleAt=age+.05;action.guideBeat=beat
      const span=Math.min(lane,r),angle=Math.asin(span/r)
      const start=span*.16/Math.sqrt(1-.16**2),end=Math.sqrt(r*r-span*span)
      for(let j=0;j<steps;j++){
        const theta=tau*j/steps
        let x=r*sin(theta),z=r*cos(theta)
        if(lane){
          // Range arc, straight sides, then the rear-facing exclusion.
          const side=j<32?1:-1,k=Math.min(j,steps-j)
          if(k<=8){x=side*r*sin(angle*k/8);z=r*cos(angle*k/8)}
          else if(k<=24){x=side*span;z=end+(start-end)*(k-8)/16}
          else{x=side*span*(32-k)/8;z=start*(32-k)/8}
        }
        const pt=guide[j]
        pt.x=target.x+dir.z*x+dir.x*z
        pt.z=target.z-dir.x*x+dir.z*z
        pt.y=max(0,G.player.travel.surface(pt.x,pt.z))+.055
      }
    }
    for(let j=0;j<steps;j++){
      const a=guide[j],b=guide[(j+1)%steps]
      if(Math.abs(b.y-a.y)>.75||j%8===7)continue
      line(a,b,j%8===3?.045:.022,glow)
      if(j%8===3){
        at.copy(a).lerp(target,.075);at.y=a.y+.012
        line(a,at,.031,glow)
      }
    }
  }
  function tick(dt){
    count=0;G.camera.getWorldPosition(eye)
    for(const r of rows){
      if(r.t>=r.life)continue
      r.t+=dt
      if(r.t>=0&&r.t<r.life)draw(r)
    }
    telegraph(G.combat?.action)
    mesh.visible=count>0
    geo.setDrawRange(0,count)
    if(count)for(const b of [pos,color]){
      b.clearUpdateRanges();b.addUpdateRange(0,count*b.itemSize);b.needsUpdate=true
    }
  }
  // A star of broken paths crawls outward over the actual terrain.
  function fault(o,radius,tint){
    const n=sparse()?5:11
    for(let j=0;j<n;j++){
      const angle=tau*j/n,reach=radius*(.8+.19*sin(j*37))
      curve(tint,.042,.53,10,(p,u,k)=>{
        const theta=angle+.095*sin(138*j+k*33)
        p.set(o.x+sin(theta)*u*reach,o.y,o.z+cos(theta)*u*reach)
        const y=max(0,G.player.travel.surface(p.x,p.z))
        p.y=T.MathUtils.clamp(y,o.y-.6,o.y+.6)+.07
      },.016*(j%3))
    }
  }
  function spiral(o,tint,radius,yaw,vertical=false){
    for(const sign of [-1,1])curve(tint,.029*radius,.35,steps,(p,u)=>{
      const a=yaw+sign*PI*u*1.67,r=radius*(.28+.72*u)
      p.set(o.x+r*cos(a),o.y+(vertical?r*sin(a):.34*u),o.z+(vertical?.18*u:r*sin(a)))
    })
  }
  function link(h,a){
    if(!near(h))return
    h.rig.bones.hand_r.getWorldPosition(at)
    spiral(at,a.accent?0xffdb84:0x8bffce,.62,h.root.rotation.y,true)
  }
  function evade(h){
    if(!near(h))return
    at.copy(h.root.position);at.y+=.11
    spiral(at,0x66ffde,1.52,h.root.rotation.y)
    const trail=traces.get(h)
    if(trail)trail.perfect=.52
  }
  // Swept, tapered blades intersect at the closing strike.
  function blades(o,yaw,tint,finisher){
    const n=finisher&&!sparse()?4:2
    for(let i=0;i<n;i++){
      const sign=i%2?-1:1
      curve(i%2?tint:0xffe4a1,.054,.34,steps,(p,u)=>{
        const a=(u-.5)*2.75,r=finisher?2.14:1.35
        const x=r*sin(a),z=r*(cos(a)-.63)
        p.set(o.x+x*cos(yaw)+z*sin(yaw),o.y+.86+sign*x*(i<2?.65:.18),o.z-x*sin(yaw)+z*cos(yaw))
      },i*.028)
    }
  }
  // Two counterwound threads converge into a point along the thrust axis.
  function drill(o,d,tint,r){
    for(const sign of [-1,1])curve(sign>0?tint:0xe0ffd9,.036,.34,steps,(p,u)=>{
      const a=2.3*tau*u,rad=sign*(.1+sin(PI*u)*.35)*(1-u**5)
      const x=rad*cos(a),z=r*u+.27
      p.set(o.x+d.x*z+d.z*x,o.y+1.16+rad*sin(a),o.z+d.z*z-d.x*x)
    })
  }
  function fletch(o,d,tint){
    const n=sparse()?1:3
    for(let j=-n;j<=n;j++)curve(tint,.023,.46,14,(p,u)=>{
      const x=j*.92*u,z=5.4*u
      p.set(o.x+d.x*z+d.z*x,o.y+1.42+sin(PI*u)*(.42+.29*Math.abs(j)),o.z+d.z*z-d.x*x)
    },Math.abs(j)*.024)
  }
  function eclipse(o,tint){
    for(let j=0;j<(sparse()?2:5);j++){
      const theta=j*2.39
      curve(j%2?0xffe3ac:tint,.045,.61,steps,(p,u)=>{
        const a=1.18*PI*u,r=2.1*(1-u**3)
        p.set(o.x+r*cos(a)*cos(theta),o.y+.3+r*sin(a),o.z+r*cos(a)*sin(theta))
      },.035*j)
    }
  }
  function contact(a,h){
    if(!near(h))return
    const final=a.beat===a.beats.length-1
    if(!final||!(a.m.ultimate||a.m.route||a.chase||a.i===0&&a.chain===2))return
    const yaw=atan2(a.dir.x,a.dir.z),o=h.root.position
    const tint=a.accent?0xffdf76:a.spark||palette[a.school]
    if(a.chase){
      drill(o,a.dir,0x83ffdc,2.74)
      return
    }
    if(a.school==='blade'){
      at.copy(o).addScaledVector(a.dir,1.34)
      blades(at,yaw,tint,a.m.ultimate)
    }else if(a.school==='spear'){
      if(a.m.around)spiral(o,tint,3.7,yaw)
      else drill(o,a.dir,tint,a.m.ultimate?6.4:4.2)
    }else if(a.school==='brawn'){
      at.copy(o);at.y=max(0,G.player.travel.surface(o.x,o.z))
      fault(at,min(7,a.m.reach+(a.m.route?1.85:0)),tint)
    }else if(a.school==='bow')fletch(o,a.dir,tint)
    else if(a.school==='magic'){
      const target=a.e?.pos||o
      if(target.distanceToSquared(G.p)<55**2)eclipse(target,tint)
    }
  }
  function pose(h,a,dodge,quick,dt){
    if(!near(h))return
    const old=traces.get(h)
    if(old)old.perfect=max(0,old.perfect-dt)
    if(!calm()&&dodge>0){
      const r=old||{pos:[V(),V()],perfect:0}
      for(let i=0;i<(sparse()?1:2);i++){
        h.rig.bones[i?'foot_r':'foot_l'].getWorldPosition(tip)
        const prev=r.pos[i],gap=prev.distanceToSquared(tip)
        if(r.live&&gap<1.65&&gap>.00001){
          curve(r.perfect?0x60ffcd:quick?0xe8bb73:0x9fd8e9,.025,.16,1,
            (v,u)=>v.lerpVectors(prev,tip,u),0,true)
        }
        prev.copy(tip)
      }
      r.live=true
      if(!old)traces.set(h,r)
    }else if(old)old.live=false
    if(!a?.m.ultimate||a.cue||a.age<a.beats.at(-1)-.32)return
    a.cue=true
    mid.copy(h.root.position);mid.y+=.16
    if(!calm())spiral(mid,palette[a.school],1.34,h.root.rotation.y)
  }
  function clear(){
    for(const r of rows)r.t=r.life
    traces=new WeakMap();mesh.visible=false;geo.setDrawRange(0,0)
  }
  return {tick,pose,evade,link,contact,clear}
}
