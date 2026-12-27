// Contact effects use a single atlas and a fixed pool. World-space marks stay
// on the surface while mist, bubbles and grit move independently of the rig.
import * as T from 'three'
import {maskAt,height} from './world.js'
const {sin,cos,PI,min,max,abs,random}=Math, V=()=>new T.Vector3()
const {clamp,smoothstep}=T.MathUtils
const dust=0,drop=1,bubble=2,foam=3,print=4,leaf=5,wind=6,glint=7
const size=160,uvs=[[0,0],[1,0],[1,1],[0,1]]
function atlas(){
  const c=document.createElement('canvas'),u=c.getContext('2d')
  c.width=512;c.height=256
  for(let i=0;i<8;i++){
    u.save();u.translate(64+128*(i%4),64+128*(i>>2))
    const oval=(x,y,w,h,alpha=1)=>{
      u.globalAlpha=alpha;u.fillStyle='#fff';u.beginPath()
      u.ellipse(x,y,w,h,0,0,2*PI);u.fill()
    }
    if(i===dust||i===glint){
      const g=u.createRadialGradient(0,0,0,0,0,61)
      g.addColorStop(0,'#fff');g.addColorStop(.42,'#ffffff65');g.addColorStop(1,'#ffffff00')
      u.fillStyle=g;u.fillRect(-62,-62,124,124)
      if(i===glint){oval(0,0,4,52);oval(0,0,40,4)}
    }else if(i===drop||i===bubble){
      oval(0,0,46,46,i===drop?.75:.1)
      u.globalAlpha=.76;u.strokeStyle='#fff';u.lineWidth=5;u.stroke()
      oval(-17,-21,11,8);oval(19,25,5,4,.6)
    }else if(i===foam||i===wind){
      u.strokeStyle='#fff'
      for(let j=0;j<9;j++){
        const angle=j*2*PI/9
        u.lineWidth=i===wind?3:5
        u.beginPath();u.arc(0,0,49+3*sin(j*9),angle,angle+.35+.26*abs(sin(j*12)))
        u.stroke()
        if(i===foam)oval(41*cos(angle),41*sin(angle),2+j%4,3,.85)
      }
    }else if(i===print){
      oval(0,29,26,22,.82);oval(-6,4,23,28,.75);oval(0,-11,32,20,.92)
      for(let j=0;j<5;j++)oval(j*14-27,-36-5*cos(j-2),8,9-j*.7)
    }else{
      u.beginPath();u.moveTo(-39,35);u.quadraticCurveTo(-25,-21,43,-40)
      u.quadraticCurveTo(33,14,-39,35);u.fillStyle='#fff';u.fill()
    }
    u.restore()
  }
  return new T.CanvasTexture(c)
}

function particles(scene){
  const geo=new T.BufferGeometry(),idx=[]
  const attr=(name,n)=>{const a=new T.BufferAttribute(new Float32Array(4*n*size),n).setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a);return a}
  const xyz=attr('position',3),uv=attr('uv',2),rgba=attr('color',4)
  for(let i=0;i<size*4;i+=4)idx.push(i,i+1,i+2,i,i+2,i+3)
  geo.setIndex(idx)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas(),transparent:true,depthWrite:false,
    vertexColors:true,side:T.DoubleSide,forceSinglePass:true}))
  mesh.name='Footprints, spray and wind';mesh.frustumCulled=mesh.visible=false;scene.add(mesh)
  const rows=Array.from({length:size},()=>({p:V(),v:V(),color:new T.Color(),left:0}))
  const x=V(),y=V(),tx=V(),ty=V(),v=V()
  let next=0
  function emit(kind,p,tint,w,h,life,opacity,yaw=0){
    const row=rows[next];next=(next+1)%size
    row.kind=kind;row.p.copy(p);row.v.setScalar(0);row.color.setHex(tint)
    row.w=w;row.h=h;row.left=row.life=life;row.a=opacity;row.yaw=yaw
    row.g=row.sx=row.sz=0
    return row
  }
  function draw(dt,camera){
    let n=0
    x.set(1,0,0).applyQuaternion(camera.quaternion)
    y.set(0,1,0).applyQuaternion(camera.quaternion)
    for(const r of rows){
      if(r.left<=0||(r.left-=dt)<=0)continue
      const id=r.kind,life=1-r.left/r.life,ground=id===print||id===foam||id===wind
      r.v.y-=r.g*dt;r.p.addScaledVector(r.v,dt)
      if(id===bubble&&r.p.y>=0){r.left=0;continue}
      const a=r.yaw+(id===leaf?life*4:0),c=cos(a),s=sin(a)
      if(ground){
        tx.set(c,r.sx*c-r.sz*s,-s);ty.set(s,r.sx*s+r.sz*c,c)
      }else{
        tx.copy(x).multiplyScalar(c).addScaledVector(y,s)
        ty.copy(y).multiplyScalar(c).addScaledVector(x,-s)
      }
      const scale=id===print?1:ground?.12+.88*(1-(1-life)**2):id===dust?.48+life:1-.5*life
      const alpha=r.a*(1-smoothstep(life,id===print?.38:0,1))
      tx.multiplyScalar(scale*r.w);ty.multiplyScalar(scale*r.h)
      for(const [i,j] of uvs){
        v.copy(r.p).addScaledVector(tx,i-.5).addScaledVector(ty,j-.5)
        xyz.setXYZ(n,v.x,v.y,v.z);rgba.setXYZW(n,r.color.r,r.color.g,r.color.b,alpha)
        uv.setXY(n,((id%4)+i)/4,(1-(id>>2)+j)/2);n++
      }
    }
    mesh.visible=n>0
    geo.setDrawRange(0,n/4*6)
    if(n)for(const a of [xyz,rgba,uv])a.needsUpdate=true
  }
  return {emit,draw,reset(){for(const r of rows)r.left=0;mesh.visible=false}}
}

// Tapered paired ribbons trail the deforming wing tips. Age by simulation
// time, even during hit stops. Restart the strip when the leaf reopens.
function slipstreams(scene){
  const count=32,geo=new T.BufferGeometry(),idx=[]
  const p=new T.Float32BufferAttribute(new Float32Array(12*count),3)
  const colors=new T.Float32BufferAttribute(new Float32Array(16*count),4)
  geo.setAttribute('position',p);geo.setAttribute('color',colors)
  for(let i=4;i<count*4;i+=2)idx.push(i-4,i-3,i,i,i-3,i+1)
  geo.setIndex(idx)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}))
  mesh.name='Wingtip wind';mesh.frustumCulled=mesh.visible=false;scene.add(mesh)
  const samples=Array.from({length:count},()=>({t:0,tips:[V(),V()]}))
  let head=0,n=0,clock=0,last=0
  function reset(){mesh.visible=false;n=0}
  function draw(dt,tips){
    clock+=dt
    if(tips){
      if(n&&samples[head].tips[0].distanceToSquared(tips[0])>4)reset()
      if(!n||clock-last>=1/100){last=clock;head=(head+1)%count;n=min(count,n+1)}
      const row=samples[head];row.t=clock
      for(let j=0;j<2;j++)row.tips[j].copy(tips[j])
    }
    let used=0
    for(let i=0;i<n;i++){
      const row=samples[(head-i+count)%count],u=(clock-row.t)/.34
      if(u>1)break
      for(let j=0;j<2;j++){
        const v=row.tips[j],w=.025*(1-u)**2,h=v.y+.28*u*u
        for(let k=0;k<2;k++){
          const a=4*i+2*j+k
          p.setXYZ(a,v.x,h+(k?1:-1)*w,v.z)
          colors.setXYZW(a,.65,1,.88,.64*(1-u)**2)
        }
      }
      used++
    }
    n=used;mesh.visible=n>1
    geo.setDrawRange(0,12*max(0,n-1))
    if(mesh.visible)p.needsUpdate=colors.needsUpdate=true
  }
  return {draw,reset}
}

export function movementEffects(G){
  const {hero,player:P,p,camera,water}=G,bones=hero.rig.bones
  const pool=particles(G.overlay),{emit}=pool,windlines=slipstreams(G.overlay)
  const at=V(),origin=V()
  let charge=0,wake=0,slide=0,breath=0,stroke=0,draw=0,wasWet=false,evading=false
  function reset(){
    pool.reset();windlines.reset()
    charge=wake=slide=breath=stroke=draw=0;evading=wasWet=false
  }
  function tick(dt,s,sail,impact,airStep,wet){
    const calm=G.save.settings?.calm,low=(G.save.settings?.quality??2)<2
    const yaw=hero.root.rotation.y,swim=P.swim,fx=sin(yaw),fz=cos(yaw)
    const feetWet=wet||swim.active
    function scatter(pos,kind,tint,count,speed){
      const limit=Math.ceil(count*(calm?.22:low?.55:1))
      for(let i=0;i<limit;i++){
        const a=2*PI*(i+random())/limit,v=(.35+random()*.65)*speed
        const soft=kind===dust,k=kind===leaf,w=(soft?.48:k?.13:.068)*(.56+.75*random())
        const r=emit(kind,pos,tint,w,w*(soft?.66:1.46),soft?.55:.45+random()*.24,soft?.32:.87,a)
        r.v.set(sin(a)*v,(soft?.38:1.2)*v,cos(a)*v)
        r.g=soft?.65:8
      }
    }
    if(!s.ride&&!P.dead){
      if(!feetWet&&s.contact&&!s.airborne){
        bones[s.contact].getWorldPosition(at)
        const x=at.x,z=at.z,f=s.floor(x,z)
        if(abs(f-p.y)<.33){
          at.y=f+.019
          const trail=s.contact.startsWith('foot'),wild=maskAt(x,z,3)>.45
          if(trail&&!P.travel.supported&&maskAt(x,z,2)<.6&&abs(f-height(x,z))<.06){
            const sx=(s.floor(x+.1,z)-s.floor(x-.1,z))*5,sz=(s.floor(x,z+.1)-s.floor(x,z-.1))*5
            if(abs(sx)+abs(sz)<.9){
              const mark=emit(print,at,0x25190e,s.contact==='foot_l'?.23:-.23,.42,4,.54,yaw)
              mark.sx=sx;mark.sz=sz
            }
          }
          if(P.speed>3&&impact<8)scatter(at,wild?leaf:dust,wild?0xb4c95f:0xc9a574,3,.82)
        }
      }
      if(impact>8||feetWet&&!wasWet){
        origin.copy(p);if(feetWet)origin.y=.035
        const force=clamp(impact/13,.72,1.56)
        scatter(origin,feetWet?drop:dust,feetWet?0xbffff6:0xceaf81,18,force*2.45)
        if(feetWet){water.ripple(p.x,p.z,1.7);emit(foam,origin,0xd9fffb,3,3,.9,.92)}
        else scatter(origin,leaf,0xb8a963,7,force*1.8)
      }
      if(airStep){
        origin.copy(p);origin.y+=.1
        emit(wind,origin,0xa1ffda,3.1,3.1,.44,.93,yaw).color.multiplyScalar(3)
        if(!calm){
          const ring=emit(wind,origin,0x6deacd,1.78,1.78,.39,.86,yaw+.75)
          ring.v.y=1.09;ring.color.multiplyScalar(2.7)
          for(let i=0;i<(low?8:16);i++){
            const a=2*PI*i/(low?8:16)
            at.copy(origin);at.x+=.3*cos(a);at.z+=.3*sin(a)
            const r=emit(glint,at,0xafffde,.12,.23,.46,.92,a)
            r.v.set(2*cos(a),.7+1.4*random(),2*sin(a));r.g=9;r.color.multiplyScalar(3.5)
          }
        }
        scatter(origin,leaf,0xa5ef6c,12,2.3)
      }
      if(s.dodge&&!evading&&!s.airborne){
        origin.copy(p);origin.y+=.09
        scatter(origin,feetWet?drop:dust,feetWet?0xd3fff4:0xd1ae78,11,1.75)
        if(!calm&&s.footwork.quick)emit(wind,origin,0xffdb92,1.8,1.8,.27,.77)
      }
      if((slide-=dt)<=0&&s.slide>.35&&!s.airborne){
        slide=.065
        bones.foot_r.getWorldPosition(at);at.y=wet?.035:s.floor(at.x,at.z)+.08
        scatter(at,wet?drop:dust,wet?0xc4f8ea:0xc7ad87,4,1.4)
      }
      if(wet&&!swim.active&&s.contact){
        bones[s.contact].getWorldPosition(at);at.y=.035
        water.ripple(at.x,at.z,.77);emit(foam,at,0xe2fff9,.96,.96,.52,.78)
        scatter(at,drop,0xc0f3ef,6,1.62)
      }
      if(swim.active&&swim.depth<.26){
        if((wake-=dt)<=0){
          wake=P.speed>1?.14:1.1
          for(const side of [-1,1]){
            at.set(p.x+side*.26*fz,.031,p.z-side*.26*fx)
            const r=emit(foam,at,0xd3fff7,1.02,1.68,.86,.69,yaw+side*.38)
            r.v.set(fz*side*.87,0,-fx*side*.87)
            r.color.multiplyScalar(1.75)
            if(!calm&&P.speed>1)for(let j=0;j<(low?2:5);j++){
              origin.copy(at);origin.x+=random()*.28-.14;origin.z+=random()*.28-.14
              const d=.05+random()*.13
              const froth=emit(drop,origin,0xe2fff6,d,d,.4+random()*.43,.73)
              froth.v.copy(r.v).multiplyScalar(.5+random()*.74)
            }
          }
          if(P.speed<=1)water.ripple(p.x,p.z,.39)
        }
        if(P.speed>1&&stroke<.39&&s.wild.stroke>=.39){
          for(const side of ['l','r']){
            bones['hand_'+side].getWorldPosition(at);at.y=.04
            water.ripple(at.x,at.z,1);scatter(at,drop,0xd9fffb,9,1.52)
          }
        }
      }else if(swim.active&&(breath-=dt)<=0){
        breath=.19
        bones.head.getWorldPosition(at)
        const w=.064+random()*.09
        const r=emit(bubble,at,0xbefff8,w,w,1.6,.84)
        r.v.set(random()-.5,1.12,random()-.5);r.color.multiplyScalar(2.1)
      }
      const drawNow=s.bow?.nocked&&hero.bow.visible?s.bow.draw:0
      if(drawNow>.02&&!calm){
        const fire=s.bow.arrow==='arrow-fire',venom=s.bow.arrow==='arrow-venom'
        const tint=fire?0xff862c:venom?0xaff263:0xffeaa8
        if((charge-=dt)<=0&&(fire||venom||drawNow>.96)){
          charge=low?.095:.048
          // Spawn in the animated arrow's frame so the ember stays at
          // the head as the archer raises the bow and pulls back.
          hero.string.arrow.localToWorld(at.set(0,.776,0))
          const w=fire?.29:venom?.22:.125
          emit(dust,at,tint,w,w,.123,.69).color.multiplyScalar(4.4)
          if(fire||venom){
            const mote=emit(fire?glint:drop,at,tint,.048,.078,.33,.93)
            mote.v.set(random()*.56-.28,fire?.8:-.35,random()*.56-.28)
            mote.color.multiplyScalar(2.8)
          }
        }
        if(drawNow>.98&&draw<=.98){
          at.copy(hero.string.nock);hero.bow.localToWorld(at)
          emit(glint,at,tint,.31,.31,.28,.97,.2).color.multiplyScalar(3.1)
        }
      }
      draw=drawNow
    }
    wasWet=feetWet;evading=!!s.dodge;stroke=s.wild.stroke
    windlines.draw(dt,!calm&&P.glide&&!s.ride&&P.speed>2?sail.tips:null)
    pool.draw(dt,camera)
  }
  return {tick,reset}
}
