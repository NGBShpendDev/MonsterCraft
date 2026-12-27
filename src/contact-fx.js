// Impact effects are cosmetic. Health, stagger thresholds and collisions
// remain on the existing combat authority. Coordinates are world metres.
import * as T from 'three'
const {PI,sin,cos,max,min,hypot,round,abs}=Math
const {clamp}=T.MathUtils
const V=()=>new T.Vector3()
const hit=0,metal=1,critical=2,weak=3,block=4,parry=5,shatter=6,breakPart=7
const colors=[0xffd095,0xaadcff,0xffb334,0x8affcf,0xabdcff,0xffe980,0xff6337,0xff9b45]
const elements={fire:0xff6729,ice:0x7bd8ff,water:0x5ff5ef,lightning:0xffe33e,gloom:0xd09aff,poison:0xacff56}
const capacity=224
// World-space faceted fragments and expanding segmented rings share two
// instance buffers. Reuse the oldest slot when several finishers overlap.
export function contactEffects(G){
  const rows=Array.from({length:capacity},()=>({age:1,life:0,p:V(),v:V(),tint:new T.Color()}))
  function batch(geometry,name,glow){
    const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({transparent:glow,depthWrite:!glow,
      blending:glow?T.AdditiveBlending:T.NormalBlending,toneMapped:false}),capacity)
    mesh.name=name;mesh.frustumCulled=mesh.visible=false;mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,new T.Color());mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    G.overlay.add(mesh);return mesh
  }
  const shards=batch(new T.OctahedronGeometry(1),'Impact sparks',true)
  const chips=batch(new T.TetrahedronGeometry(1),'Armour splinters',false)
  const dot=new T.Object3D(),axis=V().set(0,1,0),v=V(),pt=V(),color=new T.Color(),dir=V()
  let cursor=0,seed=449,sent=0,last=-1
  // Never consume the roll used for damage, drops or attack choice.
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function emit(pos,tint,life,w,len,kind=0){
    const r=rows[cursor];cursor=(cursor+1)%capacity
    r.age=0;r.life=life;r.p.copy(pos);r.tint.setHex(tint);r.kind=kind
    r.w=w;r.len=len;r.v.setScalar(0);r.gravity=0
    return r
  }
  function ring(at,normal,tint,radius,hollow,tilt=0){
    const count=G.save.settings?.calm?9:22
    for(let i=0;i<count;i++){
      if(hollow&&i%5===4)continue
      const r=emit(at,tint,.25,.021,radius,2)
      r.angle=2*PI*i/count+tilt;r.yaw=normal;r.ground=hollow;r.seg=PI/count
    }
  }
  function crack(pos,dx,dz,type,power,tint,ground=false){
    const calm=G.save.settings?.calm,low=(G.save.settings?.quality??2)<2
    const strong=type===critical||type===parry||type>=shatter
    const yaw=Math.atan2(dx,dz),scale=.62+.54*power
    const count=round((strong?21:12)*(calm?.23:low?.59:1))
    if(type>=block||type===weak||ground)ring(pos,yaw,tint,(ground?1.88:strong?.86:.57)*scale,ground,random())
    for(let i=0;i<count;i++){
      const a=(i+random()*.6)*2*PI/count,c=cos(a),s=sin(a),speed=(1.5+random()*3.6)*scale
      const chip=(ground||type===metal||type>=shatter)&&i%3===0
      const r=emit(pos,chip?(ground?0xa67c48:0x7892a2):i%3?tint:0xfff3d5,
        (.17+random()*.21)*(chip?1.65:1),chip?.046:.014,chip?.074:.048+random()*.109,chip?1:0)
      if(ground)r.v.set(c,.48+random()*.59,s)
      else r.v.set(dz*c-dx*.43,s+.22,-dx*c-dz*.43)
      r.v.multiplyScalar(speed);r.gravity=chip?14:8
    }
    if(strong&&!calm)for(const side of [-1,1]){
      const r=emit(pos,tint,.17,.04,.67*scale,3)
      r.v.set(dz*side,.63,-dx*side)
    }
  }
  function tick(dt){
    shards.count=chips.count=0
    for(const r of rows){
      if((r.age+=dt)>=r.life)continue
      const u=r.age/r.life,k=1-u
      const batch=r.kind===1?chips:shards
      dot.position.copy(r.p)
      let w=r.w*k,len=r.len*k
      if(r.kind===2){
        const a=r.angle+u*.34,c=cos(a),s=sin(a),x=cos(r.yaw),z=-sin(r.yaw),radius=r.len*(1-k**3)
        if(r.ground){v.set(c,0,s);dot.position.addScaledVector(v,radius);v.set(-s,0,c)}
        else{v.set(x*c,s,z*c);dot.position.addScaledVector(v,radius);v.set(-x*s,c,-z*s)}
        len=radius*r.seg*1.08
      }else if(r.kind===3)v.copy(r.v)
      else{
        dot.position.addScaledVector(r.v,r.age*(1-.29*u))
        dot.position.y-=.5*r.gravity*r.age*r.age
        v.copy(r.v);v.y-=r.gravity*r.age
      }
      dot.quaternion.setFromUnitVectors(axis,v.normalize())
      if(r.kind===1)dot.rotateX(u*9)
      dot.scale.set(w,len,w);dot.updateMatrix()
      batch.setMatrixAt(batch.count,dot.matrix)
      color.copy(r.tint);if(batch===shards)color.multiplyScalar(2.25*k)
      batch.setColorAt(batch.count++,color)
    }
    for(const obj of [shards,chips])if(obj.visible=obj.count>0)obj.instanceMatrix.needsUpdate=obj.instanceColor.needsUpdate=true
  }
  function direction(a,b){
    dir.subVectors(b,a);dir.y=0
    if(dir.lengthSq()<.001)dir.set(0,0,1)
    dir.normalize()
  }
  function react(e,dx,dz,power,type){
    if(!e||e.pet||e.pvp||e.mounted)return
    e.recoil={age:0,dx,dz,power:power*(e.boss?.5:1),broken:type===breakPart}
    e.flash=G.save.settings?.calm?.15:type===critical||type===breakPart?.68:.46
  }
  function send(type,e,at,dx,dz,power,tint){
    if(!G.net.online)return
    if(last!==G.t){sent=0;last=G.t}
    if(sent++>=3)return
    const r=x=>round(x*100)/100
    G.net.send('act',{s:'clash',i:0,fx:[type,e?.id??0,r(at.x),r(at.y),r(at.z),r(dx),r(dz),r(power),tint]})
  }
  function strike(e,o,crit,broken){
    if(o.dot||o.pet)return
    direction(G.p,e.pos)
    const armour=e.s?.armour&&!e.broken?.includes('shell')&&!o.bare
    const type=broken?breakPart:crit?critical:o.weak?weak:armour?metal:hit
    const power=clamp((o.weight||.36)+(crit?.37:broken?.66:0),.25,1.55)
    const tint=type>=critical?colors[type]:elements[o.element]||colors[type]
    const h=e.h||1.8
    if(o.point)pt.copy(o.point)
    else{
      pt.copy(e.pos).addScaledVector(dir,-.73*(e.r||.5))
      pt.y+=clamp(G.hero.tip.getWorldPosition(v).y-e.pos.y,.34*h,.76*h)
    }
    react(e,dir.x,dir.z,power,type)
    if(o.heavy&&(o.school==='blade'||o.school==='brawn'||o.school==='spear'&&!o.point))
      G.hero.held.clash={age:0,strength:power*(armour?1.15:.68)}
    crack(pt,dir.x,dir.z,type,power,tint)
    send(type,e,pt,dir.x,dir.z,power,tint)
  }
  function brace(hero,type,power,dx,dz){
    const yaw=hero.root?.rotation.y||0
    hero.held.clash={age:0,guard:type===shatter?-1:1,strength:power,perfect:type===parry,side:dx*cos(yaw)-dz*sin(yaw)}
    G.guardFx?.impact(pt,dx,dz,type===parry,type===shatter)
  }
  function defend(e,perfect,broke,from=e?.pos){
    const type=broke?shatter:perfect?parry:block,power=broke?1.54:perfect?1.15:.71
    if(from)direction(G.p,from)
    else dir.set(sin(G.hero.root.rotation.y),0,cos(G.hero.root.rotation.y))
    pt.copy(G.p).addScaledVector(dir,.59);pt.y+=1.32
    brace(G.hero,type,power,dir.x,dir.z)
    if(perfect&&e?.boss&&pt.distanceTo(e.pos)<e.r+4)e.repelled=G.t
    crack(pt,dir.x,dir.z,type,power,colors[type])
    send(type,e,pt,dir.x,dir.z,power,colors[type])
  }
  function remote(q,data){
    if(!q.hero||!Array.isArray(data)||data.length!==9||!data.every(Number.isFinite))return
    const [type,id,x,y,z,dx,dz,power,tint]=data
    // A strike and a parry can arrive together after a slow network frame.
    // Budget the two streams separately so a hit cannot hide a guard.
    const guard=type>=block&&type<=shatter,clock=guard?'nextGuard':'nextClash'
    if(!Number.isInteger(type)||type<0||type>7||power<.2||power>1.6||abs(hypot(dx,dz)-1)>.03||
      !Number.isInteger(tint)||tint<0||tint>0xffffff||G.t<(q[clock]||0))return
    pt.set(x,y,z)
    if(pt.distanceTo(q.to)>115||pt.distanceTo(G.p)>65)return
    q[clock]=G.t+.04
    if(guard)brace(q.hero,type,power,dx,dz)
    const foe=G.beastsys.byId.get(id)
    if(type===parry&&foe?.boss&&pt.distanceTo(foe.pos)<foe.r+4)foe.repelled=G.t
    if(!guard&&foe&&pt.distanceTo(foe.pos)<(foe.h||2)+(foe.r||.5)+1)react(foe,dx,dz,power,type)
    crack(pt,dx,dz,type,power,tint)
  }
  function ground(a){
    pt.copy(G.p).addScaledVector(a.dir,a.m.form==='leap'?.5:1.12)
    pt.y=max(0,G.player.travel.surface(pt.x,pt.z))+.062
    crack(pt,a.dir.x,a.dir.z,hit,a.m.ultimate?1.56:1,a.spark||0xfad392,true)
  }
  return {strike,defend,remote,ground,tick,clear(){
    for(const r of rows)r.age=r.life
    shards.visible=chips.visible=false;shards.count=chips.count=0
  }}
}
