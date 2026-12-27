import * as T from 'three'
import {height} from './world.js'
import {biomeAt} from './layout.js'

const {sin,cos,hypot,PI,min,max}=Math
// Elliptical cross sections taper from the head into a forked tail.
// Bend the spine from the caudal peduncle. All fish share one draw.
function shoal(){
  const pos=[],rgb=[],idx=[]
  function point(x,y,z,l){pos.push(x,y,z);rgb.push(l,l,l)}
  const rings=[[.52,.02],[.38,.125],[.17,.18],[-.05,.165],[-.32,.052],[-.46,.034]]
  rings.forEach(([x,r],i)=>{
    for(let j=0;j<8;j++){
      const a=j*PI/4,k=i*8+j,h=i*8+(j+1)%8
      point(x,r*cos(a),r*.62*sin(a),.61-.34*cos(a))
      if(i)idx.push(k-8,k,h,h,h-8,k-8)
    }
  })
  function fin(a,b,c,l){
    const k=pos.length/3
    for(const v of [a,b,c])point(...v,l)
    idx.push(k,k+1,k+2)
  }
  for(const s of [-1,1]){
    fin([-.4,0,0],[-.73,.19*s,0],[-.62,0,0],1)
    fin([.18,0,.08*s],[-.1,-.11,.23*s],[-.06,0,.08*s],.83)
    fin([.27,.026,.099*s],[.35,.078,.099*s],[.34,.01,.099*s],.02)
    for(let i=0;i<3;i++){
      const x=.12-i*.112
      fin([x,.061,.113*s],[x-.063,.11,.085*s],[x-.014,-.018,.118*s],.23)
    }
  }
  fin([.16,.14,0],[-.15,.27,0],[-.24,.08,0],.83)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(idx)
  const clock={value:0}
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    s.uniforms.clock=clock
    s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float bend=max(.0,.22-position.x);
      transformed.z+=sin(clock*9.+position.x*5.+float(gl_InstanceID)*1.72)*bend*bend*.22;
    `)
  }
  const fish=new T.InstancedMesh(geo,mat,25)
  fish.frustumCulled=false;fish.count=0;fish.name='River shoal'
  return {fish,clock}
}

export function riverArt(G,sites,found,species){
  const {fish,clock}=shoal(),dummy=new T.Object3D(),chest=new T.Group()
  const brass=new T.MeshStandardMaterial({color:0xe6ac46,metalness:.45,roughness:.35,emissive:0x613814})
  const jade=new T.MeshBasicMaterial({color:new T.Color(0x69ffee).multiplyScalar(2)})
  function box(x,y,z,a,b,c,mat){
    const mesh=new T.Mesh(new T.BoxGeometry(a,b,c),mat)
    mesh.position.set(x,y,z);chest.add(mesh)
  }
  box(0,.31,0,1,.58,.66,new T.MeshStandardMaterial({color:0x4a3523}))
  for(const x of [-.37,.37])box(x,.31,0,.079,.61,.69,brass)
  box(0,.42,0,1.04,.045,.68,jade)
  box(0,.38,.36,.15,.2,.06,brass)
  const gem=new T.Mesh(new T.OctahedronGeometry(.16),jade);chest.add(gem)
  const bubbles=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xa3fff1,transparent:true,opacity:.62}),16)
  bubbles.frustumCulled=false;chest.add(bubbles)
  const ring=new T.Mesh(new T.RingGeometry(.974,1,80),new T.MeshBasicMaterial({color:0x87ffda,transparent:true,side:T.DoubleSide,depthWrite:false}))
  ring.rotation.x=-PI/2
  chest.visible=ring.visible=false
  G.scene.add(fish,chest,ring)
  const colors=species.map(s=>new T.Color('#'+s[1]))
  let leap=null
  function jump(f,length){
    const p=G.p
    leap={t:0,x:f.x,z:f.z,dx:p.x-f.x,dz:p.z-f.z,kind:f.kind,size:max(.29,length/100)}
  }
  let schools=[],lastX=Infinity,lastZ=Infinity,ping=2
  function scan(p){
    schools=[];lastX=p.x;lastZ=p.z
    // World grid keeps formations anchored while moving along the bank.
    for(let i=roundGrid(p.x)-2;i<=roundGrid(p.x)+2;i++){
      for(let j=roundGrid(p.z)-2;j<=roundGrid(p.z)+2;j++){
        const x=i*8,z=j*8
        if(height(x,z)>-1.06)continue
        schools.push({x,z,d:hypot(x-p.x,z-p.z),kind:biomeAt(x,z),a:sin(i*74+j*13)*PI})
      }
    }
    schools.sort((a,b)=>a.d-b.d)
  }
  function roundGrid(n){return Math.round(n/8)}
  function tick(dt){
    const p=G.p,t=G.t
    if(hypot(p.x-lastX,p.z-lastZ)>4)scan(p)
    let n=0;clock.value=t
    for(let i=0;i<min(G.save.settings.quality===0?1:4,schools.length);i++){
      const s=schools[i]
      for(let j=0;j<6;j++){
        const a=s.a+t*.4-j*.33,r=1.65+.4*(j%3)
        let x=s.x+sin(a)*r,z=s.z+cos(a)*r
        const d=hypot(x-p.x,z-p.z),flee=G.player.swim.active?max(0,2.6-d)*.63/max(.2,d):0
        x+=(x-p.x)*flee;z+=(z-p.z)*flee
        const bed=height(x,z)
        if(bed>-.56)continue
        dummy.position.set(x,max(bed+.23,-.55-.29*(j%4)+.09*sin(t*1.35+j)),z)
        dummy.rotation.set(0,a,.08*cos(t*1.35+j),'YXZ')
        dummy.scale.setScalar((.42+.115*(j%4))*min(1,(-bed-.56)*3))
        dummy.updateMatrix();fish.setMatrixAt(n,dummy.matrix)
        fish.setColorAt(n++,colors[j<4?s.kind:j===4?0:G.gfx.state.night>.45?7:6])
      }
    }
    if(leap){
      const a=leap,u=min(1,a.t/.65)
      a.t+=dt
      dummy.position.set(a.x+a.dx*u,.1+u*(5.5-4.45*u),a.z+a.dz*u)
      dummy.rotation.set(.4*sin(8*u),Math.atan2(-a.dz,a.dx),Math.atan2(5.5-8.9*u,hypot(a.dx,a.dz)),'YXZ')
      dummy.scale.setScalar(a.size*(1-T.MathUtils.smoothstep(u,.84,1)))
      dummy.updateMatrix();fish.setMatrixAt(n,dummy.matrix)
      fish.setColorAt(n++,colors[a.kind])
      if(u>=1)leap=null
    }
    fish.count=n;fish.visible=n>0
    if(n){fish.instanceMatrix.needsUpdate=true;fish.instanceColor.needsUpdate=true}
    const site=sites.find(o=>!found(o)&&hypot(o.x-p.x,o.z-p.z)<52)
    chest.visible=!!site
    if(site){
      const floor=height(site.x,site.z)
      chest.position.set(site.x,floor,site.z)
      gem.position.y=.97+.11*sin(t*2)
      gem.rotation.y=t
      for(let i=0;i<16;i++){
        const phase=(i*.618+t*.31)%1,a=i*2.4+t
        dummy.position.set(.4*sin(a),.56+phase*(-floor-.53),.36*cos(a))
        dummy.scale.setScalar(.047*(1.1-phase*.7));dummy.updateMatrix()
        bubbles.setMatrixAt(i,dummy.matrix)
      }
      bubbles.instanceMatrix.needsUpdate=true
    }
    ping+=dt;ring.visible=ping<1.5&&!G.save.settings.calm
    if(ring.visible){ring.scale.setScalar(.5+ping*12);ring.material.opacity=.9-.6*ping}
  }
  function pulse(){
    ping=0;ring.position.copy(G.p);ring.position.y+=.88
    G.water.ripple(G.p.x,G.p.z,2)
  }
  return {tick,pulse,jump}
}
