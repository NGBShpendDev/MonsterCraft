// One dynamic batch for guards, projectile wakes, boss windups and
// counter flashes. The coordinates below are in each impact's local plane.
import * as T from 'three'
import {parryTime,quickTime} from './guard.js'
const {sin,cos,PI,min,max}=Math,TAU=PI*2,limit=9216
const {clamp}=T.MathUtils
export function guardEffects(G){
  const geo=new T.BufferGeometry(),positions=new Float32Array(limit*3),colors=new Float32Array(limit*4)
  const pos=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
  const col=new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos);geo.setAttribute('color',col);geo.setDrawRange(0,0)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,toneMapped:false,forceSinglePass:true}))
  mesh.name='Guard arcs';mesh.frustumCulled=mesh.visible=false;G.overlay.add(mesh)
  const origin=new T.Vector3(),color=new T.Color(),events=[]
  let count=0,dx=0,dz=1,alpha=1,calm=false
  function frame(x,z,tint,opacity){
    dx=x;dz=z;color.setHex(tint);alpha=opacity*(calm?.45:1)
  }
  function vertex(x,y,z,a){
    pos.setXYZ(count,origin.x+dz*x+dx*z,origin.y+y,origin.z-dx*x+dz*z)
    col.setXYZW(count++,color.r,color.g,color.b,alpha*a)
  }
  // Curved, double-tapered strip. Tilt around the horizontal axis so the
  // second orbit crosses in depth instead of forming a flat billboard.
  function arc(r,w,offset,start,span,tilt,n=14){
    if(count+6*n>limit)return
    const c=cos(tilt),s=sin(tilt)
    let x=cos(start),y=sin(start),b=r
    for(let i=1;i<=n;i++){
      const t=i/n,u=cos(start+t*span),v=sin(start+t*span),d=r-w*sin(t*PI)
      vertex(x*b,y*b*c,offset+y*b*s,.08);vertex(x*r,y*r*c,offset+y*r*s,1)
      vertex(u*r,v*r*c,offset+v*r*s,1)
      vertex(u*r,v*r*c,offset+v*r*s,1);vertex(u*d,v*d*c,offset+v*d*s,.08)
      vertex(x*b,y*b*c,offset+y*b*s,.08)
      x=u;y=v;b=d
    }
  }
  function shard(a,r,len,w,z,drop=0){
    if(count+6>limit)return
    const x=cos(a),y=sin(a),u=x*r,v=y*r-drop
    vertex(u-x*len,v-y*len,z,.07);vertex(u-w*y,v+w*x,z,.94);vertex(u+w*y,v-w*x,z,.94)
    vertex(u+w*y,v-w*x,z,.94);vertex(u-w*y,v+w*x,z,.94);vertex(u+x*len*.52,v+y*len*.52,z,.6)
  }
  function impact(at,x,z,perfect,broken){
    if(events.length===16)events.shift()
    events.push({at:at.clone(),x,z,perfect,broken,t:0,life:broken?.51:perfect?.41:.29})
  }
  function burst(e){
    const t=e.t/e.life,f=1-t,u=1-f*f
    origin.copy(e.at)
    if(e.broken){
      frame(e.x,e.z,0xff542a,f)
      const n=calm?5:13
      for(let j=0;j<n;j++){
        const theta=TAU*j/n+.31
        shard(theta,.29+u*(.54+.21*cos(j*9)),.15+.06*sin(j*7),.06*f,-.4*t+.35*sin(j)*u,t*t*1.35)
      }
      return
    }
    const radius=.29+u*(e.perfect?.83:.51)
    frame(e.x,e.z,e.perfect?0xffd45b:0x7edfff,f)
    for(let j=0;j<4;j++){
      const a=j*PI*.5+(calm?0:u*1.21)
      arc(radius,.17*f,.05,a,1.32,.14,9)
      if(!calm)shard(a+.62,radius,.19,.045,.06)
    }
    if(e.perfect){
      frame(e.x,e.z,0xe7ffff,f)
      for(const side of [-1,1]){
        arc(radius*.8,.09,.18,side*1.57-t*2,2.67,-.52)
        shard(side*.78,radius*.56,.65*f,.055,.11)
        shard(side*.78+PI,radius*.56,.65*f,.055,.11)
      }
    }
  }
  function counter(a,h){
    if(!a?.riposte||!h?.root)return
    const u=(a.age-a.beats[0])/.3
    if(u<=-.55||u>=1)return
    const f=1-u*u
    origin.copy(h.root.position).addScaledVector(a.dir,.85+u*.58);origin.y+=1.22
    frame(a.dir.x,a.dir.z,0xffdd87,f)
    const pike=a.school==='spear',heavy=a.school==='brawn'
    for(const side of [-1,1]){
      const r=pike?.34:.91
      arc(r*(1+.23*u),heavy?.34:.18,side*.13,side*1.57+u*2.9,2.75,side*(heavy?1.2:.61))
      if(!calm)arc(r*1.13,.044,side*.18,side*1.57+u*2.9+.43,2.25,side*.62)
    }
  }
  function tick(dt){
    count=0;calm=G.save.settings.calm
    const C=G.combat
    if(G.player.guarding&&!G.player.dead){
      const yaw=G.hero.root.rotation.y,beat=C.defense.window/parryTime
      const low=G.stats.stamina<G.stats.maxStamina*.25
      frame(sin(yaw),cos(yaw),beat?0xffeb97:low?0xff7349:0x7ae6ff,beat?.76:.43)
      origin.copy(G.p);origin.x+=.63*dx;origin.z+=.63*dz;origin.y+=1.22
      for(const side of [0,PI]){
        arc(.74+beat*.16,.072,0,side-.96,1.92,.17)
        shard(side,.74+beat*.16,.122,.036,.03)
      }
    }
    const target=C.parryTarget
    if(target&&!C.ranged&&!C.action&&!G.player.dead&&!G.player.mount&&target.pos.distanceToSquared(G.p)<900){
      // A small pair of gold brackets identifies the actual attacker in a pack.
      const quick=C.quickLeft/quickTime
      origin.copy(target.pos);origin.y+=.6*target.h
      const x=G.p.x-origin.x,z=G.p.z-origin.z,d=Math.hypot(x,z)||1
      frame(x/d,z/d,quick?0xffdd74:0x80ffe5,.92)
      const r=.22+(calm?0:.23*quick)
      for(const side of [0,PI])arc(r,.096,(target.r||.5)*.93,side-.85,1.7,0,8)
    }
    counter(C.action,G.hero)
    for(let i=events.length-1;i>=0;i--){
      const e=events[i];e.t+=dt
      if(e.t>=e.life)events.splice(i,1)
      else burst(e)
    }
    for(const m of G.beastsys.list||[]){
      const k=m.tell
      if(!k||k.attack!==m.act||m.dead||m.frozen>G.t||m.pos.distanceToSquared(G.p)>64*64)continue
      k.at.getWorldPosition(origin)
      const u=k.phase,flash=clamp((u-.82)/.18,0,1)
      const radius=clamp(m.h*.18,.46,1.1)*(1.37-.62*min(1,u)+1.8*max(0,u-1))
      const angle=calm?0:u*(m.enraged?5.3:3.6)
      frame(sin(m.act.yaw),cos(m.act.yaw),k.color,k.power*.85)
      for(let i=0;i<3;i++){
        const a=angle+TAU*i/3
        arc(radius,.16*radius,.1,a,1.76,k.spin?1.18:k.cast?.55:.11)
        if(!calm)shard(a+.8,radius,.24*radius,.055,.12)
      }
      if(!calm||flash){
        frame(dx,dz,0xfff9d5,k.power*(.39+flash*.52))
        for(const side of [0,PI])arc(radius*.76,radius*.105,.14,side-angle,2.62,k.cast?-.73:-.19)
      }
    }
    for(const q of G.beastsys.missiles||[]){
      if(!q.back||q.g.position.distanceToSquared(G.p)>1600)continue
      origin.copy(q.g.position)
      const v=q.vel,d=Math.hypot(v.x,v.z)||1
      frame(v.x/d,v.z/d,0x7ffff1,.92)
      for(let i=0;i<(calm?1:4);i++){
        if(i)origin.addScaledVector(v,-.014)
        arc(.34-i*.052,.1,0,q.t*12+i,5.9,.16,12)
      }
    }
    if(G.net.peers)for(const q of G.net.peers.values()){
      if(q.act?.riposte&&q.pos.distanceToSquared(G.p)<900)counter(q.act,q.hero)
    }
    mesh.visible=count>0;geo.setDrawRange(0,count)
    if(count)for(const attr of [pos,col]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
    }
  }
  return {impact,tick,clear(){events.length=0;mesh.visible=false;geo.setDrawRange(0,0)}}
}
