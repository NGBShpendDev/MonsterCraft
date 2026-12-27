import * as T from 'three'
import {createHero} from '../ape/hero.js'
import {load} from '../ape/scene.js'
import {boxingPose} from './boxing-pose.js'
import {sockets} from './home-art.js'
const {sin,cos,PI,min,max}=Math
const {smoothstep}=T.MathUtils
function prop(part){
  const m=new T.Mesh(part.g,part.mat)
  m.castShadow=m.receiveShadow=true
  return m
}
async function boxer(models,d,contact){
  // Reuse the player's selected skin and vest. This practice skeleton has
  // no weapon sockets in use and never changes the world player's pose.
  const hero=await createHero(load,{vest:d===1?'classic':'frost'})
  const {root}=hero
  root.name=d===1?'Home player':'Blue corner'
  if(d===-1)root.traverse(o=>{
    if(o.isMesh&&/BikerVest/.test(o.name))o.material.color.set(0x447eac)
    if(o.isMesh&&/Cheetah_GEO/.test(o.name))o.material.color.multiply(new T.Color(0x817881))
  })
  const shadows=['l','r'].map(()=>{
    const shadow=new T.Mesh(new T.PlaneGeometry(.82,1.17),contact)
    shadow.rotation.x=-PI/2;root.add(shadow)
    return shadow
  })
  const mitts=['l','r'].map(side=>{
    const glove=prop(d===1?models.glove:models.rival)
    glove.name='Glove '+side
    root.add(glove)
    return glove
  })
  return {root,mitts,pose:boxingPose(hero,mitts,shadows,d),async select(id,vest){
    hero.equip({meebit:id,vest})
    await hero.select(id)
  }}
}
// A small fan of sweat at the glove, integrated analytically from the hit
// clock so that a second render of the same game tick cannot replay a hit.
function spray(root,map){
  const count=18,xyz=new T.BufferAttribute(new Float32Array(3*count),3)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',xyz)
  const mat=new T.PointsMaterial({map,size:.049,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const drops=new T.Points(geo,mat),origin=new T.Vector3()
  drops.frustumCulled=false
  root.add(drops)
  let event
  return (r,actor,dir,calm)=>{
    const hit=r.contact,t=.4-r.flash
    drops.visible=!!hit&&!calm&&t<.3
    if(!drops.visible)return
    if(event!==hit){
      event=hit
      actor.mitts[hit.kind==='jab'?0:1].getWorldPosition(origin)
      root.worldToLocal(origin);origin.x+=dir*.087
      mat.color.setHex(hit.block?0x7dcaff:0xffdd9c)
    }
    for(let i=0;i<count;i++){
      const a=2.4*i,s=(hit.block?.58:1)*(.68+i*.057)
      xyz.setXYZ(i,origin.x+dir*(.39+sin(i)*.47)*s*t,
        origin.y+(.67+cos(a)*.96)*t*s-4.9*t*t,origin.z+sin(a)*s*t)
    }
    mat.opacity=1-smoothstep(t,.034,.3);xyz.needsUpdate=true
  }
}
export async function boxingStage(models,G){
  const map=G.glow(0xffffff).material.map
  const contact=new T.MeshBasicMaterial({map,color:0x03060a,transparent:true,depthWrite:false,opacity:.84})
  const [player,blue]=await Promise.all([boxer(models,1,contact),boxer(models,-1,contact)])
  const root=new T.Group(),stand=prop(models.bagstand),bag=prop(models.leatherbag),pivot=new T.Group()
  pivot.position.y=2.37;bag.position.y=-2.37;pivot.add(bag)
  const key=new T.PointLight(0xffd3a2,3.7,4.7),rim=new T.PointLight(0x7dd8ff,2.9,4.6)
  key.position.set(-.75,2.72,1.32);rim.position.set(.72,2.49,-1.25)
  root.add(player.root,blue.root,stand,pivot,key,rim)
  const burst=spray(root,map)
  return {root,select:player.select,
    draw(dt,t,r,elapsed){
      const drill=!!r.pattern
      blue.root.visible=!drill
      stand.visible=pivot.visible=drill
      const gap=drill?1.11+sin(r.angle)*.85:r.cpu.x-r.me.x-r.me.recoil-r.cpu.recoil
      const result=!r.result||drill||r.me.hp===r.cpu.hp?0:elapsed*(r.me.hp>r.cpu.hp?1:-1)
      player.pose(t,r.me,gap,drill?.079:.346,result)
      if(drill)pivot.rotation.z=r.angle
      else blue.pose(t+.31,r.cpu,gap,.346,-result)
      const mine=r.contact?.fighter===r.me
      burst(r,mine?player:blue,mine?1:-1,G.save.settings.calm)
    }}
}
export function frogStage(models){
  const root=new T.Group(),frogs=sockets.map(([x,z])=>{
    const m=prop(models.frog);m.position.set(x,.986,z);root.add(m)
    return m
  })
  const mallet=prop(models.mallet)
  root.add(mallet)
  return {root,draw(dt,t,r){
    const elapsed=.33-r.flash,hit=r.contact
    mallet.visible=!!hit&&elapsed<.255
    if(mallet.visible){
      const [x,z]=sockets[hit.tap],u=elapsed/.255
      mallet.position.set(x,1.203+.313*u*u,z)
      mallet.rotation.set(-.59+.4*u,.35,.26+.72*u,'ZXY')
      mallet.rotation.z+=x>0?1.53:-1.53
      mallet.scale.setScalar(1-smoothstep(u,.71,1))
    }
    frogs.forEach((m,i)=>{
      const tapped=hit?.tap===i&&elapsed<.121
      m.visible=(i===r.index||tapped)&&!r.result
      if(!m.visible)return
      m.geometry=((tapped?hit.gold:r.gold)?models.prize:models.frog).g
      const k=tapped?1-smoothstep(elapsed,0,.121):smoothstep(min(r.life-r.next,r.next),0,.092)
      m.scale.set(1+.15*(1-k),.13+.87*k,1+.1*(1-k))
      m.rotation.set(tapped?-.29:.07*sin(t*12),.24*sin(t*11),.09*sin(t*14+i))
    })
  }}
}
export function planetarium(G){
  let system,source,worlds
  const orbit=new T.Object3D()
  function create(){
    const positions=[],colors=[]
    for(let i=0;i<720;i++){
      const q=i/720,r=.05+q*q*2.68,a=q*13+2*PI*(i%3)/3+sin(i*72.84)*.34
      positions.push(r*cos(a),.2*sin(i*3.23)*q+.13*cos(a)*r,r*sin(a))
      colors.push(...new T.Color(i%7===0?0xffb247:i%3===0?0x6fbaff:0xc7fffa).toArray())
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const stars=new T.Points(geo,new T.PointsMaterial({size:.043,map:G.glow(0xffffff).material.map,
      transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false}))
    // Thin inclined orbits and three lit spheres share two draw calls.
    const paths=[]
    worlds=new T.InstancedMesh(new T.SphereGeometry(1,24,14),
      new T.MeshStandardMaterial({roughness:.38,metalness:.26,emissive:0x392b45}),3)
    worlds.frustumCulled=false
    for(let i=0;i<3;i++){
      worlds.setColorAt(i,new T.Color([0x6ae8ff,0xffb459,0xe8a3ff][i]))
      for(let j=0;j<96;j++)for(const a of [j,j+1]){
        planet(i,a*PI/48)
        paths.push(...orbit.position.toArray())
      }
    }
    const rings=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(paths,3)),
      new T.LineBasicMaterial({color:0x8ed8ff,transparent:true,opacity:.38,depthWrite:false,blending:T.AdditiveBlending}))
    stars.add(rings,worlds,G.glow(0x75cfff,1.11))
    G.scene.add(stars)
    return stars
  }
  function planet(i,a){
    const r=.67+.61*i,z=r*sin(a),angle=(i-1)*.29+.14
    orbit.position.set(r*cos(a),z*sin(angle),z*cos(angle))
  }
  return {
    lit:b=>source===b,
    toggle(b){
      if(source===b){source=null;system.visible=false;return}
      system??=create();source=b;system.visible=true
      system.position.set(b.x,b.y+1.73,b.z)
    },
    tick(){
      if(!source)return
      if(G.build.list.get(source.id)!==source||source.piece.hidden){
        system.visible=false;source=null;return
      }
      const time=G.save.settings.calm?0:G.t
      system.rotation.y=time*.29
      for(let i=0;i<3;i++){
        planet(i,time*1.07/(i+1)+i*2.4)
        orbit.scale.setScalar(i===1?.12:.068)
        orbit.updateMatrix();worlds.setMatrixAt(i,orbit.matrix)
      }
      worlds.instanceMatrix.needsUpdate=true
    }
  }
}
