import * as T from 'three'
import {height} from './world.js'
const {PI,sin,cos,hypot,max}=Math
const ground=o=>max(0,height(o.x,o.z))
const material=(color,power=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)})
function mesh(parent,geo,mat){
  const o=new T.Mesh(geo,mat)
  parent.add(o)
  return o
}

// A migrating flock in a loose V. The shoulder leads the wrist and the long
// flight feathers lag the upstroke. One small dynamic mesh for the whole flock.
function migration(G,parent){
  const geo=new T.BufferGeometry(),verts=new Float32Array(7*2*10*9)
  const positions=new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',positions)
  const o=mesh(parent,geo,new T.MeshStandardMaterial({color:0x46453b,side:T.DoubleSide,flatShading:true}))
  o.frustumCulled=false
  return t=>{
    o.visible=G.save.settings.quality!==0&&!G.save.settings.calm&&G.gfx.state.night<.75
    if(!o.visible)return
    const turn=t*.047
    o.position.set(G.p.x+sin(turn)*83,max(42,G.p.y+32)+sin(turn*3)*6,G.p.z+cos(turn)*83)
    o.rotation.set(0,turn+PI/2,.18)
    let j=0
    for(let b=0;b<7;b++){
      const k=(b+1)>>1,phase=t*6.5+b*3.7
      const x=(b%2?-1:1)*k*3.4,y=sin(phase)*.13+cos(t*.83+b)*.44,z=-k*4+sin(t*.6+b)*.78
      const point=(u,v,w)=>[x+u,y+v,z+w]
      const tri=(...a)=>{for(const v of a){verts.set(v,j);j+=3}}
      for(const sign of [-1,1]){
        const beat=.66*sin(phase),wrist=point(sign*.68,.12+beat*.55,.18)
        const tip=point(sign*(1.46-.22*Math.abs(beat)),.18+beat*.62+.55*sin(phase-1.1),-.28)
        const breast=point(sign*.14,0,.25),rump=point(0,.06,-.58)
        const elbow=point(sign*.64,.07+beat*.46,-.34)
        tri(breast,wrist,elbow);tri(breast,elbow,rump);tri(elbow,wrist,tip)
        for(let n=0;n<3;n++){
          const feather=point(sign*(.84+n*.18),elbow[1]-y+(.21+n*.12)*sin(phase-1),-.56+n*.045)
          tri(elbow,tip,feather)
        }
        const chest=point(0,-.16,.2),neck=point(0,.14,.68),head=point(sign*.06,.18,.86)
        tri(chest,rump,breast);tri(chest,breast,neck);tri(neck,breast,head);tri(neck,head,point(0,.12,1.18))
      }
    }
    positions.needsUpdate=true;geo.computeVertexNormals()
  }
}
export function createTrailArt(G){
  const root=new T.Group();G.scene.add(root)
  const flock=migration(G,root)
  const gold=material(0xffac46,2.2),mint=material(0x66ffe1,2),coral=material(0xff624e,2)
  const metal=new T.MeshStandardMaterial({color:0xb2782e,metalness:.68,roughness:.36})
  const stone=new T.OctahedronGeometry(.37),ring=new T.TorusGeometry(.56,.025,6,40)
  function lantern(mat,color){
    const body=new T.Group();root.add(body)
    const gem=mesh(body,stone,mat);gem.scale.set(.7,1.46,.7)
    const frame=mesh(body,ring,metal);frame.scale.y=1.3
    const inner=mesh(body,ring,mat);inner.scale.set(.74,1.13,.74)
    const flame=G.glow(color,2.8);body.add(flame)
    return (a,t,range)=>{
      body.visible=!!a&&hypot(G.p.x-a.x,G.p.z-a.z)<range
      if(!body.visible)return
      body.position.set(a.x,a.y??ground(a),a.z)
      body.position.y+=1.7+.19*sin(t*2.1)
      frame.rotation.y=t*.85;inner.rotation.y=-t*1.3+.6;gem.rotation.y=t*1.9
      flame.material.opacity=.38+.12*sin(t*2.5)
    }
  }
  const wisp=lantern(mint,0x56fbd5),bag=lantern(gold,0xffb84e),help=lantern(coral,0xff6342)
  const arch=new T.Group();root.add(arch)
  const arc=(r,tube,mat)=>mesh(arch,new T.TorusGeometry(r,tube,8,72,PI),mat)
  arc(4.45,.11,metal);arc(4.34,.045,gold);arc(4.58,.026,gold)
  const jewels=new T.InstancedMesh(stone,gold,23),dummy=new T.Object3D()
  arch.add(jewels)
  for(let i=0;i<23;i++){
    const a=(i+1)*PI/24
    dummy.position.set(4.46*cos(a),4.46*sin(a),0)
    dummy.rotation.z=a-PI/2
    const k=i===11?1.25:i%3===2?.68:.35
    dummy.scale.set(k,k*1.85,k);dummy.updateMatrix();jewels.setMatrixAt(i,dummy.matrix)
  }
  const sparks=new T.InstancedMesh(stone,gold,22)
  sparks.frustumCulled=false;arch.add(sparks)
  const summit=G.glow(0xffbb4e,4);arch.add(summit);summit.position.y=4.5
  let lastGate
  return {
    hide(){root.visible=false},
    burst(o){
      const pos=new T.Vector3(o.x,ground(o)+.25,o.z)
      G.fx.seal(pos,0xffc970,4)
      if(!G.save.settings.calm)G.fx.emit(pos,0xffcf76,2.4,24)
    },
    tick(gate,next,purse,lights,ally){
      const t=G.save.settings.calm?0:G.t
      root.visible=true
      flock(t)
      wisp(lights.find(o=>hypot(o.x-G.p.x,o.z-G.p.z)<68),t,68)
      bag(purse,t,115);help(ally,t,95)
      arch.visible=!!gate
      if(!gate)return
      if(lastGate!==gate){
        lastGate=gate
        const dir=next||G.p
        arch.position.set(gate.x,ground(gate)-.1,gate.z)
        arch.rotation.y=Math.atan2(dir.x-gate.x,dir.z-gate.z)
      }
      summit.material.opacity=.5+.3*sin(t*4)
      for(let i=0;i<22;i++){
        const f=(t*.48+i*.371)%1
        dummy.position.set((i%2?1:-1)*(4.15-.8*f+.17*sin(i*13+t*4)),f*2.25,.24*cos(i*11+t*3))
        dummy.scale.setScalar(.12*sin(f*PI));dummy.updateMatrix();sparks.setMatrixAt(i,dummy.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
  }
}
