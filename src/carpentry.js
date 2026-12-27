import * as T from 'three'
import {turntable} from './maquette.js'
import {parts} from './construction.js'
import {items} from './items.js'
import {sound} from '../ape/foley.js'
const {min,max,ceil,hypot}=Math
const pos=b=>new T.Vector3(b.x,b.y+1,b.z)
const clock=(G,b)=>max(0,ceil((b.reload||0)-G.t))
export function carpentry(G,B,surfaces){
  B.modelView=turntable(B,surfaces)
  B.goal=()=>{
    const goal=G.save.buildGoal,p=parts.get(goal?.id)
    if(!p||!Number.isInteger(goal.n)||goal.n<1||goal.n>20)return ''
    let have=0,total=0,missing=[]
    for(const [k,n] of Object.entries(B.cost(p))){
      const need=n*goal.n,count=min(need,G.count(k))
      if(count<need)missing.push((need-count)+' '+items[k].name)
      have+=count;total+=need
    }
    return '<div class="goal supply"><b>'+p.name+' × '+goal.n+'</b><progress value="'+have+'" max="'+total+'"></progress><small>'+(missing.join(' · ')||'Materials ready · B then Tab')+'</small></div>'
  }
  B.complete=p=>{
    const goal=G.save.buildGoal
    if(goal?.id===p.id&&--goal.n<=0){G.save.buildGoal=null;G.hud.toast('Completed · '+p.name)}
    G.persist()
  }
  // Local-space foundation grid with front marker, also visible across rough ground.
  const line=new T.LineBasicMaterial({depthTest:false,depthWrite:false,transparent:true,opacity:.85})
  const guide=new T.LineSegments(new T.BufferGeometry(),line)
  G.overlay.add(guide);guide.renderOrder=4;guide.visible=false
  let shape
  B.survey=(p,spot,valid)=>{
    guide.visible=!!p?.tiles
    if(!guide.visible)return
    if(shape!==p){
      const points=[],edge=(a,b,c,d)=>points.push(a,.08,b,c,.08,d)
      let front=-Infinity
      for(const t of p.tiles)if(t.k==='foundation'){
        const x=t.x,z=t.z,a=x-1.48,b=x+1.48,c=z-1.48,d=z+1.48
        front=max(front,d);edge(a,c,b,c);edge(b,c,b,d);edge(a,d,b,d);edge(a,c,a,d)
      }
      const door=p.tiles.find(t=>['door','gate'].includes(t.k)&&!t.r)
      const x=door?.x||0
      edge(x-.55,front+.94,x,front+.21);edge(x+.55,front+.94,x,front+.21)
      edge(x-.55,front+.94,x+.55,front+.94)
      guide.geometry.dispose();guide.geometry=new T.BufferGeometry()
      guide.geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));shape=p
    }
    guide.position.set(spot.x,spot.y,spot.z);guide.rotation.y=spot.r*Math.PI/2
    line.color.set(valid?0xa7ffe8:0xff9479)
  }
  const ordinary=B.house.offer,notice=t=>G.hud.toast(t)
  const craft=(b,cost,k,n)=>{
    if(!G.can(cost))return notice('Need '+Object.entries(cost).map(([id,v])=>v+' '+items[id].name).join(' · '))
    G.pay(cost);G.give(k,n);G.fx.dust(pos(b),6)
  }
  B.house.offer=s=>{
    const b=B.list.get(s.built)
    if(!b||b.piece.hidden)return
    if(s.kind==='loom')return ['Weave silk · 6 fibre + 1 petal',()=>craft(b,{fibre:6,petal:1},'silk',1)]
    if(s.kind==='quiver')return ['Fletch 12 arrows · 1 timber + 1 fibre',()=>craft(b,{wood:1,fibre:1},'arrow',12)]
    if(s.kind==='bath'){
      const heal=20+10*B.house.comfort(s)
      return ['Wash · 1 Bogmint · Cure and heal '+heal,()=>{
        const debuffs=['poison','burn','chill','web']
        if(G.stats.health>=G.stats.maxHealth&&!debuffs.some(k=>G.ail[k]>G.t))return notice('Already healthy')
        if(!G.count('herb'))return notice('Pick some Bogmint first')
        G.pay({herb:1});G.heal(heal)
        for(const k of debuffs)G.ail[k]=0
        G.fx.seal(pos(b),0x6ceddf,3);sound('relic')
      }]
    }
    if(s.kind==='wardrum'){
      const cd=clock(G,B)
      if(!G.net.auth||!B.war.active)return ['Thunder drum · Siege host only',()=>notice('The host can sound this drum during a siege')]
      return [cd?'Drum recovering · '+cd+'s':'Thunder pulse · 1 resin',()=>{
        if(clock(G,B))return notice('Let the drum recover')
        const targets=G.beasts.filter(m=>m.spot==='siege'&&!m.dead&&!m.gone&&hypot(m.pos.x-b.x,m.pos.z-b.z)<=12)
        if(!targets.length)return notice('No raiders within 12 m')
        if(!G.count('resin'))return notice('Need one resin')
        G.pay({resin:1});B.reload=G.t+18
        for(const m of targets)G.combat.damage(m,28,{name:'Thunder drum',stun:1.7,dot:true})
        sound('impact');G.fx.seal(pos(b),0xf6bd55,12)
        notice('Thunder pulse · '+targets.length+' hit')
      }]
    }
    if(s.kind==='nightfire')return B.war.offer(b)
    return ordinary(s)
  }
}

// One bounded batch for rising sparks and falling droplets, regardless of town size.
export function motes(G,B){
  const count=216,geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(count*3),3)
  const rgb=new T.BufferAttribute(new Float32Array(count*3),3)
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgb)
  const material=new T.PointsMaterial({size:.045,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,transparent:true})
  const cloud=new T.Points(geo,material)
  cloud.frustumCulled=false;cloud.visible=false;G.overlay.add(cloud)
  let nearby=[],refresh=0
  return ()=>{
    const t=G.t
    if(refresh<=t){
      refresh=t+.65
      const distance=q=>hypot(q.x-G.p.x,q.z-G.p.z)
      nearby=[...B.list.values()].filter(q=>['hearth','nightfire','campfire','iris','torch','bath'].includes(q.k)&&distance(q)<32)
        .sort((a,b)=>distance(a)-distance(b)).slice(0,12)
    }
    let n=0
    for(const q of nearby){
      if(!B.list.has(q.id)||q.piece.hidden)continue
      const cool=q.k==='bath'||q.k==='iris',hot=q.k==='nightfire'
      const y=q.y+({iris:1.31,bath:.58,hearth:.43,nightfire:2.48,campfire:.33,torch:1.69})[q.k]
      const phase=q.x*3+q.z*5
      if(q.lamp&&!cool)q.lamp.p=(hot?20:q.k==='campfire'?15:11)*(1+.09*Math.sin(t*11+phase)+.06*Math.sin(t*17+phase))
      const m=hot?18:cool?10:7
      for(let i=0;i<m;i++){
        const f=(t*(.52+.14*(i%4))+i*.61803+Math.abs(phase))%1,a=i*2.41+phase+t*.52
        const r=cool?.08+.31*f:(.07+.31*f)*(hot?1.25:.6),intensity=Math.sin(f*Math.PI)
        xyz.setXYZ(n,q.x+r*Math.cos(a),y+(cool?.9*f*(1-f):f*(hot?2.1:.79)),q.z+r*Math.sin(a))
        rgb.setXYZ(n++,intensity*(cool?.2:2),intensity*(cool?1.4:.67),intensity*(cool?2:.09))
      }
    }
    cloud.visible=n>0
    if(n){geo.setDrawRange(0,n);xyz.needsUpdate=rgb.needsUpdate=true}
  }
}
