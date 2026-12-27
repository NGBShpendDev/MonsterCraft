// Dynamic geometry shared by the sight, elemental arrow wakes, spell
// circles and confirmed hits. One material and a hard vertex budget.
import * as T from 'three'
import {height} from './world.js'
import {spells} from '../ape/magic.js'
import {linkWindow,releaseWindow,shotPoint,surface} from './ranged.js'
const {sin,cos,min,max,ceil,PI}=Math
const TAU=PI*2,V=()=>new T.Vector3(),capacity=12288
const tint={arrow:0xffde97,'arrow-iron':0x94caff,'arrow-bone':0xffeacc,'arrow-fire':0xff7536,'arrow-venom':0x99fb54}

export function rangeEffects(G){
  const geo=new T.BufferGeometry(),color=new T.Color()
  const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',positions);geo.setAttribute('color',colors);geo.setDrawRange(0,0)
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,forceSinglePass:true,
    depthWrite:false,blending:T.AdditiveBlending,transparent:true,toneMapped:false})
  const mesh=new T.Mesh(geo,material)
  mesh.name='Ranged effects';mesh.visible=mesh.frustumCulled=false;G.overlay.add(mesh)
  const right=V(),up=V(),side=V(),axis=V(),A=V(),B=V(),C=V(),D=V(),E=V(),last=V(),wall=V()
  const trailX=V(),trailY=V(),Y=V().set(0,1,0),X=V().set(1,0,0),Z=V().set(0,0,1)
  const events=[],guide={to:V(),from:V(),v:V(),active:false}
  let count=0,calm=false,shown=false,cue,hitAt=-Infinity,hitColor=0xffffff
  function begin(){
    guide.active=false
  }
  function aim(from,to,v,speed,window,high,e,kind){
    const d=from.distanceTo(to)
    Object.assign(guide,{active:true,magic:false,d,duration:max(.02,d/speed),window,high,e,kind,blocked:false})
    guide.from.copy(from);guide.to.copy(to);guide.v.copy(v)
  }
  function spell(from,to,e,cast){
    Object.assign(guide,{active:true,magic:true,d:from.distanceTo(to),e,cast,blocked:false})
    guide.from.copy(from);guide.to.copy(to)
  }
  function burst(at,c,kind){
    if(events.length>=24)events.shift()
    events.push({at:at.clone(),c,kind,age:0,life:kind==='burst'?.46:kind==='fork'?.31:.22})
  }
  function hit(at,c,heavy){
    burst(at,c,heavy?'burst':'hit');hitAt=G.t;hitColor=c
  }
  function point(p,dx,dy,dz,alpha){
    positions.setXYZ(count,p.x+dx,p.y+dy,p.z+dz)
    colors.setXYZW(count++,color.r,color.g,color.b,alpha)
  }
  function line(a,b,w,c,opacity=1,tail=w){
    if(count+6>capacity)return
    side.subVectors(b,a).cross(axis.subVectors(G.camera.position,a))
    if(side.lengthSq()<1e-9)side.copy(right)
    else side.normalize()
    color.setHex(c)
    const x=side.x*w,y=side.y*w,z=side.z*w,u=side.x*tail,v=side.y*tail,h=side.z*tail
    const f=opacity*(calm?.53:1)
    point(a,-x,-y,-z,f);point(a,x,y,z,f);point(b,u,v,h,f)
    point(b,u,v,h,f);point(b,-u,-v,-h,f);point(a,-x,-y,-z,f)
  }
  function radial(out,o,x,y,a,r){
    return out.copy(o).addScaledVector(x,r*cos(a)).addScaledVector(y,r*sin(a))
  }
  function orbit(o,r,c,f,angle,parts=3,x=right,y=up){
    const steps=calm?6:10
    for(let j=0;j<parts;j++){
      const a=angle+TAU*j/parts
      radial(A,o,x,y,a,r)
      for(let k=1;k<=steps;k++){
        radial(B,o,x,y,a+k/steps*TAU*.82/parts,r)
        line(A,B,max(.012,.022*r)*sin(PI*(k-.5)/steps),c,f)
        A.copy(B)
      }
      radial(A,o,x,y,a,r*.81);radial(B,o,x,y,a,r*1.11)
      line(A,B,max(.018,.047*r),c,f,0)
    }
  }
  function zone(o,r,c,age,opacity){
    const n=calm?28:56
    for(let i=0;i<=n;i++){
      radial(B,o,X,Z,i*TAU/n,r)
      B.y=max(0,height(B.x,B.z))+.08
      if(i&&i%7!==0)line(A,B,.026+.016*sin(i*.45+age*5),c,opacity)
      if(i%7===0)line(B,C.copy(B).addScaledVector(Y,.36),.073,c,opacity,0)
      A.copy(B)
    }
  }
  function sight(){
    const g=guide
    if(!g.active)return
    const t=calm?0:G.t
    if(g.magic){
      const i=g.cast?.i??0,c=spells[i].color
      if(i!==4&&surface(g.from,g.to,wall)<Infinity){
        g.blocked=true;g.to.copy(wall)
      }
      if(g.cast){
        const u=1-max(0,g.cast.at-G.t)/g.cast.duration
        orbit(g.from,.19+.24*u,c,.95,u*1.7,5)
        if(spells[i].radius)zone(g.to,spells[i].radius,c,t,.8)
      }else if(G.player.sight>.33)orbit(g.from,.22,c,.72,t*1.44)
      if(g.blocked||G.player.sight>.33)orbit(g.to,min(.57,.16+.009*g.d),g.blocked?0xff6738:c,.87,t)
      return
    }
    const n=min(80,max(8,ceil(g.d/.88))),c=g.window?0xffdd60:g.high?0xff996e:tint[g.kind]||0xa0edff
    last.copy(g.from)
    for(let i=1;i<=n;i++){
      shotPoint(g.from,g.v,g.duration*i/n,C)
      if(surface(last,C,wall,.21)<Infinity){
        g.blocked=i<n||!!g.e;g.to.copy(wall);break
      }
      if(i<n&&i% (calm?4:2)===0){
        const w=.018+.00094*g.from.distanceTo(C)
        line(D.copy(C).addScaledVector(up,-w),E.copy(C).addScaledVector(up,w),w,c,.9,.002)
      }
      last.copy(C)
    }
    const r=min(.68,.12+.012*g.d)
    orbit(g.to,r,g.blocked?0xff7547:c,.95,g.window?PI/3:0,4)
    if(g.window&&!calm)orbit(g.from,.19+.08*g.window/releaseWindow,c,.98,t*5,3)
  }
  function impact(e){
    const u=e.age/e.life,f=1-u,r=(e.kind==='burst'?1.28:e.kind==='fork'?.93:.58)*(1-f*f)
    const n=calm?4:e.kind==='burst'?13:7
    if(!calm)orbit(e.at,.08+r*.76,e.c,f,.52+u,3)
    for(let j=0;j<n;j++){
      const a=j*TAU/n+.13,radius=r*(.8+.25*sin(j*7))
      radial(A,e.at,right,up,a,radius*.48)
      radial(B,e.at,right,up,a,radius+.1)
      B.y-=u*u*.2
      line(A,B,.042*f,e.c,f,0)
    }
  }
  function wake(a){
    if(a.kind==='spear'||a.t<.018||a.p.distanceToSquared(G.p)>72*72)return
    const c=a.tint||tint[a.kind],special=a.great||a.precise||a.pierce
    if(!special&&!a.tint&&a.kind!=='arrow-fire'&&a.kind!=='arrow-venom')return
    trailX.crossVectors(a.v,Y).normalize()
    if(trailX.lengthSq()<.01)trailX.copy(right)
    trailY.crossVectors(trailX,a.v).normalize()
    const length=min(special?4:2,a.v.length()*a.t),n=calm?3:special?12:7
    D.copy(a.v).normalize()
    for(let j=0;j<(special&&!calm?2:1);j++){
      A.copy(a.p)
      for(let k=1;k<=n;k++){
        const u=k/n,angle=PI*j+u*TAU*1.25+(calm?0:a.t*17)
        E.copy(a.p).addScaledVector(D,-u*length)
        radial(B,E,trailX,trailY,angle,(special?.17:.09)*sin(PI*u))
        line(A,B,(special?.029:.017)*(1-.6*u),c,1-u*.9)
        A.copy(B)
      }
    }
  }
  function readout(links){
    const g=guide,left=links.remaining(G.t),magic=G.save.school==='magic',P=G.player
    const visible=G.playing&&!G.ui?.modal&&!G.talking&&!G.rooms?.active&&!G.build?.active&&!P.dead&&!P.mount&&!P.busy()&&
      (g.active||left&&magic||G.t-hitAt<.18&&G.combat.ranged)
    if(!visible){if(shown){cue.hidden=true;shown=false}return}
    if(!cue){
      const hud=document.getElementById('hud')
      if(!hud)return
      cue=document.createElement('div');cue.id='range-cue'
      const style=document.createElement('style')
      style.textContent=`
#range-cue{position:absolute;top:calc(50% + 32px);left:50%;transform:translateX(-50%);pointer-events:none;white-space:nowrap;color:#fff4d8;letter-spacing:.45px;font:650 11px/1.35 inter,sans-serif;text-shadow:0 1px 2px #08120e;background:#0a1918cd;border-radius:4px;overflow:hidden}
#range-cue span{display:block;padding:4px 9px}
#range-cue b{color:var(--ink);font-weight:700}
#range-cue i{display:block;background:var(--ink);height:2px;transform-origin:left}
#hud:has(#dangerCue:not([hidden])) #range-cue{display:none}
@media(max-height:480px){#range-cue{top:calc(50% + 24px);font-size:10px}}
`
      cue.innerHTML='<span><small></small><b></b></span><i></i>'
      document.head.append(style);hud.append(cue)
    }
    let text='',f=1,c=0x9ffae4
    if(g.active&&g.blocked){text='Obstructed';c=0xff9e68}
    else if(G.t-hitAt<.18){text='Hit';c=hitColor;f=1-(G.t-hitAt)/.18}
    else if(magic){
      if(g.active&&g.cast){text=spells[g.cast.i].name;c=spells[g.cast.i].color;f=1-max(0,g.cast.at-G.t)/g.cast.duration}
      else if(left){text='Link · Switch spell';f=left/linkWindow;c=0x9ef4ff}
      else if(g.e?.frozen>G.t||g.e?.charged>G.t){text=g.e.frozen>G.t?'Shatter · 1':'Detonate · 1';c=0xffc489}
      else if(!P.sight){cue.hidden=true;shown=false;return}
    }else if(g.window){text='Release';f=g.window/releaseWindow;c=0xffde80}
    else if(g.high){text='High shot';c=0xffb477}
    else if(G.combat.drawing){text=G.combat.draw===1?'Full draw':'Drawing';f=G.combat.draw}
    const dist=g.active?Math.round(g.from.distanceTo(g.to))+' m'+(text?'  ·  ':''):''
    const span=cue.firstChild
    if(span.firstChild.textContent!==dist)span.firstChild.textContent=dist
    if(span.lastChild.textContent!==text)span.lastChild.textContent=text
    cue.style.setProperty('--ink','#'+c.toString(16).padStart(6,'0'))
    cue.lastChild.style.transform='scaleX('+f.toFixed(3)+')'
    cue.hidden=false;shown=true
  }
  function tick(dt,rains,links){
    count=0;calm=G.save.settings.calm
    right.setFromMatrixColumn(G.camera.matrixWorld,0)
    up.setFromMatrixColumn(G.camera.matrixWorld,1)
    sight()
    for(const r of rains){
      if(r.at.distanceToSquared(G.p)>80*80)continue
      const f=min(1,(2.6-r.t)*3),c=tint[r.a.shaft]||0xffcf64
      zone(r.at,r.r,c,r.t,f)
      if(!calm)zone(r.at,r.r*(.56+.44*((r.t+.06)%.24)/.24),c,r.t,f*.44)
    }
    for(let j=events.length-1;j>=0;j--){
      const e=events[j];e.age+=dt
      if(e.age>=e.life)events.splice(j,1)
      else impact(e)
    }
    for(const a of G.arrows.flying)wake(a)
    G.combat.elements.art.paint(line,right,up)
    readout(links)
    mesh.visible=count>0;geo.setDrawRange(0,count)
    if(count)for(const attr of [positions,colors]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
    }
  }
  function clear(){
    events.length=0;hitAt=-Infinity;guide.active=false
    if(cue)cue.hidden=true
    mesh.visible=false;geo.setDrawRange(0,0)
  }
  return {begin,aim,spell,guide,hit,burst,tick,clear}
}
