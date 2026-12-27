// One set of world-space grip points drives the props and both hands. Peers
// interpolate their own body, so reconstruct grips from that body each frame.
import {palmCentre} from '../ape/contacts.js'
import * as T from 'three'
const {abs,sin,cos,max,PI}=Math,{damp,smoothstep,clamp}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function traversalGear(scene){
  const sail=makeGlider(),group=new T.Group()
  const geo=new T.CylinderGeometry(.027,.032,1,7)
  geo.translate(0,-.5,0)
  const vine=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x596c30,roughness:.93}))
  const down=V(0,-1,0),axis=V()
  vine.castShadow=true
  group.name='Traversal gear'
  group.add(sail.root,vine);group.visible=false;scene.add(group)
  return {group,sail,
    update(dt,t,p,yaw,turn,climb,swing,glide,calm){
      sail.update(dt,t,glide,p,yaw,turn,calm)
      vine.visible=!!swing
      group.visible=vine.visible||sail.root.visible
      if(swing){
        const m=swing
        vine.position.set(m.x,m.y,m.z)
        axis.set(p.x-m.x,p.y+1.39-m.y,p.z-m.z)
        const d=axis.length()
        axis.normalize()
        const grip=max(.01,d-.606)
        vine.scale.y=grip+.29
        vine.quaternion.setFromUnitVectors(down,axis)
        m.hx=m.x+axis.x*grip;m.hy=m.y+axis.y*grip;m.hz=m.z+axis.z*grip
      }
      return climb||swing||(glide?sail.grip:null)
    },
    reset(){group.visible=false;sail.reset()},
    dispose(){
      group.removeFromParent()
      group.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()})
    }
  }
}
// A ribbed, folding lily leaf with a curved leading edge and flexible hem.
// All the veins follow the same deformation, including on the underside.
function makeGlider(){
  const root=new T.Group(),g=new T.PlaneGeometry(2,2,48,24),pos=g.attributes.position
  const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  const coords=[],tint=new T.Color()
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i),u=abs(x),rib=(z-.55*u)*6
    const vein=abs(rib-Math.round(rib))<.07||u<.02
    const rim=u>.98||abs(z)>.98
    const w=Math.sqrt(1-.96*x*x)*(1-.025*cos(2*PI*rib))
    coords.push([x,z*w,-.34*x*x-.12*z*z*w+.026*cos(2*PI*rib)*w])
    tint.setHex(rim?0xc7ca54:vein?0xa9bf49:0x448b37)
    tint.multiplyScalar(.76+.24*cos(rib*2*PI)+.24*(1-u))
    colors.setXYZ(i,tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',colors)
  const sail=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.62}))
  sail.castShadow=true;root.add(sail);root.visible=false
  // Four suspension cords and two wood grips share a draw call. Unlike
  // screen lines these keep their thickness at close range and cast shade.
  const cord=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),
    new T.MeshStandardMaterial({roughness:.84}),6)
  const palm=V(),tmp=V(),tip=V(),base=V(),mid=V(),dir=V(),scale=V(),up=V(0,1,0)
  const rotation=new T.Quaternion(),matrix=new T.Matrix4()
  for(let i=0;i<6;i++)cord.setColorAt(i,new T.Color(i<4?0xe2b76e:0x7b4923))
  cord.frustumCulled=false;cord.castShadow=true
  cord.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(cord)
  let spread=0,bank=0
  function span(i,a,b,r){
    dir.subVectors(b,a)
    scale.set(r,dir.length(),r)
    mid.lerpVectors(a,b,.5);rotation.setFromUnitVectors(up,dir.normalize())
    cord.setMatrixAt(i,matrix.compose(mid,rotation,scale))
  }
  function tie(rig){
    if(!root.visible)return
    for(let side=0;side<2;side++){
      palmCentre(rig,side?'l':'r',palm,tmp)
      root.worldToLocal(palm)
      for(let j=0;j<2;j++){
        const v=(j?6:18)*49+(side?42:6)
        base.copy(palm);base.x+=j?.112:-.112
        span(side*2+j,base,tip.fromBufferAttribute(pos,v),.008)
      }
      tip.copy(palm);tip.x-=.112
      span(side+4,base,tip,.024)
    }
    cord.instanceMatrix.needsUpdate=true
  }
  const grip={kind:'glider',l:V(),r:V(),axis:V()},tips=[V(),V()]
  return {root,grip,tips,tie,reset(){spread=bank=0;root.visible=false},update(dt,t,active,p,yaw,turn,calm){
    spread=clamp(spread+dt*(active?5:-8),0,1)
    root.visible=spread>0
    if(!root.visible)return
    const k=smoothstep(spread,0,1)
    root.scale.set(.08+.92*k,k,.35+.65*k)
    root.position.set(p.x,p.y+2.08+k*.72,p.z)
    bank=damp(bank,clamp(-turn/max(.001,dt)*.072,-.32,.32),7,dt)
    root.rotation.set(.13+(calm?0:.04*sin(t*4)),yaw,calm?0:bank,'YXZ')
    for(let i=0;i<pos.count;i++){
      const [x,z,y]=coords[i]
      const ripple=calm?0:.044*x*x*sin(t*10+z*5+abs(x)*2)
      pos.setXYZ(i,x*1.55,y+ripple-.36*(1-k)*abs(x),z*.85)
    }
    pos.needsUpdate=true;g.computeVertexNormals()
    root.updateWorldMatrix(true,false)
    grip.l.set(.42,-.8,.16).applyMatrix4(root.matrixWorld)
    grip.r.set(-.42,-.8,.16).applyMatrix4(root.matrixWorld)
    grip.axis.set(1,0,0).applyQuaternion(root.quaternion)
    for(let i=0;i<2;i++)tips[i].fromBufferAttribute(pos,12*49+i*48).applyMatrix4(root.matrixWorld)
  }}
}

// Semi-implicit substeps prevent large frames from bleeding pendulum speed.
// Only outward velocity is removed when the line is taut. Slack is free fall.
export function pendulum(p,vel,m,dir,dy,dt){
  const count=max(1,Math.ceil(dt*120)),h=dt/count
  for(let i=0;i<count;i++){
    m.len=max(3.4,m.len-h*1.2)
    dy-=20*h
    vel.x+=dir.x*h*7.5;vel.z+=dir.z*h*7.5
    p.x+=vel.x*h;p.y+=dy*h;p.z+=vel.z*h
    const x=p.x-m.x,y=p.y+1.39-m.y,z=p.z-m.z
    const l=Math.hypot(x,y,z)
    if(l<=m.len)continue
    const out=max(0,(x*vel.x+y*dy+z*vel.z)/(l*l))
    vel.x-=x*out;dy-=y*out;vel.z-=z*out
    const restore=m.len/l-1
    p.x+=x*restore;p.y+=y*restore;p.z+=z*restore
  }
  return dy
}
