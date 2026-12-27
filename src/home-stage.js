import * as T from 'three'
import {createHero} from '../ape/hero.js'
import {load} from '../ape/scene.js'
import {handContacts} from '../ape/parkour-pose.js'
import {grasp} from '../ape/contacts.js'
import {sockets} from './home-art.js'
const {sin,cos,PI,abs,min,max}=Math
const {smoothstep}=T.MathUtils
function prop(part){
  const m=new T.Mesh(part.g,part.mat)
  m.castShadow=m.receiveShadow=true
  return m
}
async function boxer(models,d,contact){
  const hero=await createHero(load,{vest:d===1?'ember':'frost'})
  const {rig,root}=hero
  // Corner colours belong only to these training rigs.
  root.traverse(o=>{
    if(o.isMesh&&/BikerVest/.test(o.name))o.material.color.set(d===1?0xe87954:0x77bbff)
    if(d===-1&&o.isMesh&&/Cheetah_GEO/.test(o.name))o.material.color.multiply(new T.Color(0x968785))
  })
  const grip=grasp(rig,handContacts(rig))
  const shadows=['l','r'].map(()=>{
    const shadow=new T.Mesh(new T.PlaneGeometry(.79,1.25),contact)
    shadow.rotation.x=-PI/2;root.add(shadow)
    return shadow
  })
  const mitts=['l','r'].map(side=>{
    const glove=prop(d===1?models.glove:models.rival)
    glove.scale.set(side==='l'?-.98:.98,.98,.98)
    root.add(glove)
    return glove
  })
  const v=new T.Vector3(),tmp=v.clone(),forward=v.clone()
  const wrist=new T.Vector3(),q=new T.Quaternion(),roll=new T.Quaternion()
  const aim={fx:0,fz:0},elbow=v.clone(),frame=new T.Matrix4(),up=new T.Vector3(0,1,0)
  function pose(dt,t,f){
    const m=f.move,wind=m?sin(PI*min(1,m.t/max(.07,m.hit-.1))):0
    const strike=m?smoothstep(m.t,m.hit-.149,m.hit)*(1-smoothstep(m.t,m.hit+.016,m.life)):0
    const lean=sin(PI*f.slip/.304),hurt=sin(PI*min(1,f.stun/.25)),impact=m?.kind==='cross'?1:-1
    const bob=.012*sin(9*t+d)
    root.position.set(f.x+d*(.105*strike-.069*wind-.18*lean-.052*hurt),.35-.18*lean,.16*lean)
    root.rotation.x=0
    root.rotation.y=d*PI/2-.16+impact*(.38*strike-.21*wind)
    hero.update(dt,t,{locked:true,guarded:true,speed:abs(f.v),moveZ:f.v*d,hit:min(1,f.stun*4),hitZ:-.6})
    root.updateWorldMatrix(true,false)
    // Resolve in world space so arm and fingertip contacts follow a rotated ring.
    const ring=root.parent
    ring.getWorldDirection(forward)
    aim.fx=d*forward.z;aim.fz=-d*forward.x
    for(let j=0;j<2;j++){
      const side=j?'r':'l',s=j?-1:1
      const foot=rig.bones['foot_'+side]
      if(foot){
        root.worldToLocal(foot.getWorldPosition(tmp))
        const shadow=shadows[j]
        shadow.position.set(tmp.x,.018,.06+tmp.z)
        shadow.scale.setScalar(max(.4,1.14-tmp.y))
      }
      const punch=m&&m.kind===(j?'cross':'jab')?strike:0
      const cover=f.guard?1:0
      const extra=punch*(j?.579:.477)
      v.set(root.position.x+d*(.385+extra+cover*.052-.074*wind),
        root.position.y+1.38+bob+cover*.133+.153*punch+.026*sin(6*t+j)+.047*s,
        -d*s*(.296-cover*.109-.216*punch)+root.position.z)
      ring.localToWorld(v)
      grip(aim,side,s,v,1)
      const g=mitts[j]
      // The model's local +Z is the open cuff. Aim it down the forearm.
      rig.bones['lowerarm_'+side].getWorldPosition(elbow)
      root.worldToLocal(elbow)
      const hand=rig.bones['hand_'+side]
      hand.getWorldPosition(wrist)
      root.worldToLocal(wrist)
      g.quaternion.setFromRotationMatrix(frame.lookAt(elbow,wrist,up))
      g.position.copy(wrist).addScaledVector(tmp.set(0,0,-1).applyQuaternion(g.quaternion),rig.mitts ? .6*rig.mitts[side] : .104)
      // Curl the rig's fist into the knuckle shell, including the user's
      // alternate avatar. Otherwise fingers protrude through the strap.
      g.getWorldQuaternion(q)
      q.multiply(roll.setFromAxisAngle(up,s*PI/2)).multiply(rig.restWorld.get(hand))
      hand.quaternion.copy(hand.parent.getWorldQuaternion(roll).invert().multiply(q))
    }
  }
  return {root,pose,select:hero.select}
}
export async function boxingStage(models,G){
  const contact=new T.MeshBasicMaterial({map:G.glow(0xffffff).material.map,color:0x03060a,transparent:true,depthWrite:false,opacity:.78})
  const actors=await Promise.all([boxer(models,1,contact),boxer(models,-1,contact)])
  const root=new T.Group()
  root.add(...actors.map(a=>a.root))
  return {root,select:actors[0].select,
    draw(dt,t,r){
      actors[0].pose(dt,t,r.me)
      actors[1].pose(dt,t+.31,r.cpu)
    }}
}
export function frogStage(models){
  const root=new T.Group(),frogs=sockets.map(([x,z])=>{
    const m=prop(models.frog);m.position.set(x,.986,z);root.add(m)
    return m
  })
  return {root,draw(dt,t,r){
    frogs.forEach((m,i)=>{
      m.visible=i===r.index&&!r.result
      if(!m.visible)return
      m.geometry=(r.gold?models.prize:models.frog).g
      m.scale.y=.18+.82*smoothstep(min(r.life-r.next,r.next),0,.092)
      m.rotation.y=.18*sin(t*11)
    })
  }}
}
export function planetarium(G){
  let system,source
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
    stars.add(G.glow(0x75cfff,1.11));G.scene.add(stars)
    return stars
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
      system.rotation.y=G.save.settings.calm?0:G.t*.29
    }
  }
}
