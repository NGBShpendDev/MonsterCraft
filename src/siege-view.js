import * as T from 'three'
import {X,Z,invalid,pieces} from './siege-rules.js'
import {sculpt} from './siege-art.js'
const {sin,cos,round,PI,min,max,hypot}=Math
const teams=['#ff885d','#64f7e6'],vec=new T.Vector3(),tile=1.5
const yOf=k=>({tower:2.28,bastion:3.55,stone:2.3,wall:1.4,gate:2.48,spikes:.67,ram:1.7,sling:2.6}[k]||1.98)
export function battlefield(G,el){
  const r=new T.WebGLRenderer({antialias:true,alpha:false})
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.5,120)
  const paint=new T.MeshLambertMaterial({vertexColors:true})
  const sun=new T.DirectionalLight(0xffe3be,2.22)
  sun.position.set(-10,16,6)
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:18,bottom:-18,far:55})
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.032
  sun.castShadow=r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
  scene.add(sun,new T.HemisphereLight(0xfff5e8,0xa7d6ed,1.91))
  const cache=new Map(),models=new Map()
  function model(parent,k,y=0,size=1){
    if(!cache.has(k)){
      const src=G.build.made.get(k)?.g
      cache.set(k,src?src.clone().setAttribute('color',src.getAttribute('tint')):sculpt(k))
    }
    const mesh=new T.Mesh(cache.get(k),paint)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.position.y=y;mesh.scale.setScalar(size);parent.add(mesh)
    return mesh
  }
  model(scene,'marsh')
  const flag=model(scene,'standard',0,.84)
  flag.position.x=-.52
  function create(u,k){
    const root=new T.Group()
    let part
    if(k==='stone'){
      model(root,'stonewall');model(root,'coping');root.scale.y=.66
    }else if(k==='bastion'||k==='gate'){
      model(root,k);root.scale.y=k==='gate'?.84:.72
    }else if(k==='tower'){
      model(root,'plinth');part=model(root,'ballista',.88,.86)
    }else if(k==='captain'){
      model(root,u.team?'warden':'raider')
    }else{
      model(root,k)
      if(k==='ram')part=model(root,'hammer',.64)
      if(k==='sling')part=model(root,'arm',1.48)
      if(k==='wall'&&u.original)root.scale.x=1.95
    }
    root.position.set(u.x*tile,0,u.z*tile)
    root.rotation.y=u.r*PI/2+(u.team?0:PI)
    scene.add(root)
    return {root,k,part,team:u.team}
  }
  const overlay=document.createElement('canvas'),ctx=overlay.getContext('2d')
  el.replaceChildren(r.domElement,overlay)
  let width,height,angle=.24,steep=false,over=null,aim=null
  function fit(){
    width=el.clientWidth;height=el.clientHeight
    const ratio=min(devicePixelRatio,1.75)
    r.setPixelRatio(ratio);r.setSize(width,height,false)
    overlay.width=width*ratio;overlay.height=height*ratio
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const a=width/height,h=steep?1.42:.92
    const c=Math.abs(cos(angle)),s=Math.abs(sin(angle))
    const v=max((13.7*c+10.9*s)/a,(13.7*s+10.9*c)*sin(h)+.83)
    Object.assign(cam,{left:-v*a,right:v*a,top:v,bottom:-v})
    cam.position.set(sin(angle)*cos(h)*45,sin(h)*45+.58,cos(angle)*cos(h)*45)
    cam.lookAt(0,.58,0);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  function screen(x,z,y=0){
    vec.set(x*tile,y,z*tile).project(cam)
    return [(1+vec.x)*width*.5,(1-vec.y)*height*.5]
  }
  function pick(e,s,k,team){
    const rect=el.getBoundingClientRect(),a=e.clientX-rect.left,b=e.clientY-rect.top
    vec.set(2*a/width-1,1-2*b/height,0).unproject(cam)
    const dy=vec.y/(cam.position.y-.58)
    const p={x:round((vec.x-cam.position.x*dy)/tile),z:round((vec.z-cam.position.z*dy)/tile)}
    if(k==='captain'||k==='fix'){
      // The projecting top of a tower and the tile under it are both clickable.
      let best=.46*width/cam.right
      for(const u of s.units){
        if(k==='captain'&&(!u.hp||team===u.team)||k==='fix'&&!u.team)continue
        const [x,z]=screen(u.x,u.z,u.hp?yOf(u.k)*.48:.1)
        const d=hypot(a-x,b-z)
        if(d<best){best=d;p.x=round(u.x);p.z=round(u.z)}
      }
    }
    return over=p
  }
  function polygon(points,fill,line){
    ctx.beginPath()
    for(const [x,y] of points)ctx.lineTo(x,y)
    ctx.closePath()
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(line){ctx.strokeStyle=line;ctx.stroke()}
  }
  function square(x,z,fill,stroke){
    polygon([screen(x-.46,z-.46),screen(x+.46,z-.46),screen(x+.46,z+.46),screen(x-.46,z+.46)],fill,stroke)
  }
  function ring(p,r,color,stroke=2,fill){
    const [x,y]=screen(p.x,p.z),w=tile*width*r/(2*cam.right)
    ctx.beginPath();ctx.ellipse(x,y,w,w*(cam.position.y-.58)/45,0,0,2*PI)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke();ctx.lineWidth=1
  }
  function dot(x,y,r,c){
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fillStyle=c;ctx.fill()
  }
  function label(x,y,str,color){
    ctx.font='bold 12px inter';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#10221f'
    ctx.strokeText(str,x,y);ctx.lineWidth=1;ctx.fillStyle=color;ctx.fillText(str,x,y)
  }
  function draw(s,me,k,now,elapsed,calm){
    if(el.clientWidth!==width||el.clientHeight!==height)fit()
    const seen=new Set(),ease=calm?1:1-Math.exp(-elapsed*.018)
    const playing=['ready','fight'].includes(s.phase)
    for(const u of s.units){
      const kind=u.hp?u.k:'ruin'
      let m=models.get(u.id)
      if(m?.k!==kind||m.team!==u.team){
        if(m)scene.remove(m.root)
        m=create(u,kind);models.set(u.id,m)
      }
      seen.add(u.id)
      const {root,part}=m,d=root.position
      const dx=u.x*tile-d.x,dz=u.z*tile-d.z,walking=hypot(dx,dz)>.015
      d.x+=dx*ease;d.z+=dz*ease
      if(walking&&pieces[kind]?.speed)root.rotation.y=Math.atan2(dx,dz)
      if(pieces[kind]?.speed&&!calm)d.y=walking?.065*Math.abs(sin(now*.014)):0
      const ev=s.events.findLast(v=>(v.type==='swing'||v.type==='shoot')&&hypot(v.x-u.x,v.z-u.z)<.35)
      if(ev&&kind!=='ruin')root.rotation.y=Math.atan2(ev.tx-u.x,ev.tz-u.z)
      if(kind==='ram')part.position.z=calm?0:.48*max(0,1-(14-u.cd)/4)
      if(kind==='sling')part.rotation.x=.18+1.73*min(1,u.cd/36)*min(1,(43-u.cd+1)/3)
      if(kind==='captain')root.rotation.x=ev&&!calm?.35*max(0,1-(s.t-ev.t)/4):0
    }
    for(const [id,m] of models)if(!seen.has(id)){scene.remove(m.root);models.delete(id)}
    r.render(scene,cam)
    ctx.clearRect(0,0,width,height)
    ring({x:0,z:0},1.38,s.contested?'#fff2b2':s.capture?teams[0]:'#fff4adbd',2,'#fff2af15')
    if(playing&&me){
      const color=teams[me.team]
      if(k!=='captain'&&k!=='fix'){
        for(let x=-X;x<=X;x++)for(let z=-Z;z<=Z;z++)if(!invalid(s,me.team,k,{x,z}))square(x,z,color+'24',color+'a0')
      }
      if(over&&Math.abs(over.x)<=X&&Math.abs(over.z)<=Z){
        const ok=!invalid(s,me.team,k,over),c=ok?'#fff2b5':'#ff674e'
        square(over.x,over.z,c+'47',c)
        const rad=({tower:5.4,oil:1.85,flare:1.5,spikes:1.25,sapper:1.65})[k]
        if(rad)ring(over,rad,c,1.5)
        const target=s.units.find(u=>round(u.x)===over.x&&round(u.z)===over.z)
        if(target){
          const [x,y]=screen(target.x,target.z,yOf(target.k))
          label(x,max(16,y-(target.k==='captain'?30:15)),pieces[target.k].name+'  '+target.hp+' / '+pieces[target.k].hp,'#fffce2')
        }
      }
      if(aim&&now-aim.time<1600)ring(aim,.48,'#fffad0')
    }
    for(const p of s.fires){
      ring(p,p.r,'#ff9846',2,'#f8501544')
      for(let i=0;i<18;i++){
        const a=i*2.4,d=p.r*(i%7)/7,h=calm?.41:((now*.002+i*.31)%1)
        const [x,y]=screen(p.x+sin(a)*d,p.z+cos(a)*d,h*1.2)
        dot(x,y,6-4*h,h>.56?'#ffe067cf':'#ff6925cf')
      }
    }
    for(const p of s.shots){
      const bolt=p.kind==='tower',t=1-(p.at-s.t)/p.time
      for(let i=4;i>=0;i--){
        const f=max(0,t-i*.037),[x,y]=screen(p.x+(p.tx-p.x)*f,p.z+(p.tz-p.z)*f,2-f+(bolt?.25:4.7)*sin(f*PI))
        dot(x,y,bolt?2.5:i?3:6,i?bolt?'#c9fff4':'#ffcc6b':'#392d26')
      }
    }
    if(playing)for(const u of s.units){
      if(!u.hp)continue
      const own=me&&u.pid===me.pid,c=teams[u.team]
      if(u.k==='captain')ring(u,.5,own?'#fff7ac':c,own?3:2,c+'57')
      const ratio=u.hp/pieces[u.k].hp
      if(ratio===1&&!pieces[u.k].hit&&u.k!=='sapper')continue
      const [x,y]=screen(u.x,u.z,yOf(u.k)),w=u.pid!=null?39:23
      ctx.fillStyle='#071214';ctx.fillRect(x-w/2-1,y-6,w+2,6)
      ctx.fillStyle=c;ctx.fillRect(x-w/2,y-5,w*ratio,4)
      if(u.pid!=null)label(x,y-9,own?'You':u.pid===0?'Marshal':s.roster.find(a=>a.pid===u.pid)?.name,c)
    }
    if(!calm)for(const e of s.events){
      const a=(s.t-e.t)*.11,[x,y]=screen(e.x,e.z,1+a)
      if(e.type==='hit')label(x,y,'−'+e.n,'#ffdfa8')
      if(e.type==='fix'||e.type==='build')ring(e,a,'#99ffb5')
      if(e.type==='blast'||e.type==='break'){
        for(let i=0;i<11;i++)dot(x+cos(i*2.4)*a*31,y+sin(i*2.4)*a*31,5*(1-a),i%2?'#ffd87f':'#fb8449')
      }
    }
  }
  return {draw,pick,screen,clear(){over=null},mark(p){aim={...p,time:performance.now()}},
    turn(){angle+=PI/2;fit()},angle(){steep=!steep;fit()}}
}
