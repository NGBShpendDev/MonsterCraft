import * as T from 'three'

const {abs,max}=Math,{smoothstep:ramp}=T.MathUtils
const cache=new WeakMap(),young=new WeakMap()

// The juvenile has a low brow ridge and softer dorsal plates. Work in the
// fitted bind frame to preserve the artist's UVs and the jaw seam.
function juvenile(skin,h){
  const g=skin.geometry
  if(young.has(g))return young.get(g)
  const out=new T.BufferGeometry(),pos=g.attributes.position
  for(const [k,a] of Object.entries(g.attributes))out.setAttribute(k,a)
  out.setIndex(g.index)
  const p=new T.Vector3(),points=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  const inv=skin.matrixWorld.clone().invert()
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(skin.matrixWorld).divideScalar(h)
    const brow=ramp(p.z,.63,.85)
    const plane=.657+.035*(1-brow)
    const excess=max(0,p.y-plane)
    p.y-=excess*ramp(excess,0,.125)*(.54+.39*brow)
    p.x*=1+.14*ramp(p.z,.5,1.1)
    p.multiplyScalar(h).applyMatrix4(inv)
    points.setXYZ(i,p.x,p.y,p.z)
  }
  out.setAttribute('position',points)
  young.set(g,out)
  return out
}

// Pivots are in the fitted rest frame, in fractions of standing height.
// A child takes a smooth fraction of its parent's existing skin influence.
// All parts share the original vertices, UVs, normals and indices.
function hinges(kind,add){
  if(kind==='stag'){
    add('Neck','poll',0,.585,.216,(_,y)=>ramp(y,.535,.63))
    // Some antler tips were still attributed to Core on the island rig.
    add('Core','poll',0,.585,.216,(_,y)=>ramp(y,.55,.64))
    add('poll','muzzle',0,.613,.305,(_,y,z)=>ramp(z,.306,.354)*(1-ramp(y,.606,.63)))
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      for(const i of [0,1])add('Knee'+side+i,'hoof'+side+i,s*.077,.054,i?-.29:.17,(_,y)=>1-ramp(y,.026,.081))
    }
    add('Core','brush',0,.387,-.292,(_,y,z)=>ramp(-z,.314,.36)*ramp(y,.29,.35))
  }else if(kind==='crab'){
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      for(let i=0;i<4;i++){
        const id=side+i
        add('Leg'+id,'shin'+id,s*(i===3?.34:.415),.154,[.338,.122,-.139,-.311][i],(_,y)=>1-ramp(y,.115,.203))
      }
      add('Claw'+side,'pinch'+side,s*.37,.799,.23,x=>1-ramp(abs(x),.264,.36))
    }
  }else if(kind==='sovereign'){
    add('Head','jaw',0,.767,.208,(_,y,z)=>ramp(z,.183,.23)*(1-ramp(y,.77,.808)))
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      add('Tip'+side,'web'+side,.682*s,.827,-.123,x=>ramp(abs(x),.58,.87))
      add('Claw'+side,'wrist'+side,s*.272,.551,.165,x=>ramp(abs(x),.24,.33))
      add('Knee'+side,'foot'+side,s*.09,.108,.154,(_,y)=>1-ramp(y,.052,.15))
    }
  }else if(kind==='toad'||kind==='hopper'){
    for(const parent of ['body','belly']){
      add(parent,'face',0,.72,.185,(_,y,z)=>ramp(y,.667,.81)*ramp(z,-.06,.21))
      add(parent,'croak',0,.752,.318,(_,y,z)=>ramp(z,.26,.42)*ramp(y,.62,.72)*(1-ramp(y,.755,.819)))
    }
    for(const s of [1,-1]){
      const side=s>0?'R':'L'
      add('front'+side,'palm'+side,s*.332,.096,.398,(_,y)=>1-ramp(y,.055,.152))
      add('back'+side,'hock'+side,s*.492,.085,-.047,(_,y)=>1-ramp(y,.03,.136))
    }
  }else if(kind==='spiderling'||kind==='spider'){
    add('body','abdomen',0,.575,-.108,(_,y,z)=>ramp(-z,.092,.32)*ramp(y,.34,.49))
    add('body','palps',0,.495,.197,(_,y,z)=>ramp(z,.186,.308)*(1-ramp(y,.58,.717)))
  }else if(['gator','gatorking','turtle'].includes(kind)){
    const shell=kind==='turtle'
    for(const s of [1,-1])for(const a of ['F','B']){
      const id=a+(s>0?'L':'R')
      add('lo'+id,'paw'+id,s*(a==='F'?.349:.31),.091,a==='F'?(shell?.42:.64):-.164,(_,y)=>1-ramp(y,.042,.143))
    }
    if(!shell)add('tail3','rudder',0,.495,-1.225,(_,y,z)=>ramp(-z,1.195,1.339))
  }else if(kind==='heron'){
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      add('tip'+side,'primary'+side,s*.395,.629,-.082,(x,y)=>ramp(abs(x),.351,.495)*(1-ramp(y,.65,.835)))
    }
  }else if(kind==='archer'){
    // Both ends of this continuous bow are part of the body mesh. The
    // rear limb followed the elbow, bending the bow through the wrist.
    for(const from of ['RightArm','RightForeArm']){
      add(from,'RightHand',0,0,0,(x,y,z)=>ramp(-z,.101,.15)*(1-ramp(y,.68,.703)))
    }
    for(const from of ['LeftArm','LeftForeArm','LeftShoulder']){
      add(from,'Spine',0,0,0,(x,y,z)=>ramp(-z,.052,.105)*ramp(y,.47,.59))
    }
  }else if(kind==='imp'||kind==='gargoyle'){
    // Free the folded membranes from the humanoid's upper arm swing.
    for(const s of [1,-1]){
      const side=s>0?'Left':'Right'
      const crease=kind==='imp'?-.137:-.067
      for(const parent of [side+'Arm',side+'Shoulder',side+'ForeArm','Spine','Spine01','Spine02']){
        add(parent,'membrane'+side,.114*s,.74,crease,(x,y,z)=>
          ramp(-z,-crease,-crease+.086)*ramp(s*x,.063,.152)*ramp(y,.405,.62),'Spine')
      }
    }
  }
}

// The original hind claws can retain up to 30% torso weight. A planted
// foot should not be pulled along by the animal's chest. Keep the ankle
// transition soft and leave the belly and tail vertices alone.
function supportPaw(index,weight,i,bones,y){
  if(y>=.104)return
  for(let a=0;a<4;a++){
    const w=weight.getComponent(i,a)
    if(w<.32||!bones[index.getComponent(i,a)].name.startsWith('paw'))continue
    const f=1-ramp(y,.026,.104)
    for(let j=0;j<4;j++){
      const old=weight.getComponent(i,j)
      weight.setComponent(i,j,old*(1-f)+(a===j?f:0))
    }
    break
  }
}

function split(index,weight,i,src,dst,f){
  if(!f)return
  let from=-1,to=-1,free=-1
  for(let a=0;a<4;a++){
    if(!weight.getComponent(i,a)){free=a;continue}
    const id=index.getComponent(i,a)
    if(id===src)from=a
    if(id===dst)to=a
  }
  if(from<0)return
  if(to<0&&f===1){index.setComponent(i,from,dst);return}
  if(to<0&&free<0)return
  const w=weight.getComponent(i,from),take=w*f
  weight.setComponent(i,from,w-take)
  if(to<0){to=free;index.setComponent(i,to,dst)}
  weight.setComponent(i,to,weight.getComponent(i,to)+take)
}

export function rigWild(body,kind,h){
  const skin=body.body.getObjectByProperty('isSkinnedMesh',true)
  if(!skin)return
  body.updateMatrixWorld(true)
  if(kind==='gator')skin.geometry=juvenile(skin,h)
  const g=skin.geometry,bones=skin.skeleton.bones.slice(),rules=[]
  const ids=Object.fromEntries(bones.map((b,i)=>[b.name,i]))
  hinges(kind,(from,name,x,y,z,influence,parent=from)=>{
    if(ids[name]==null){
      const joint=new T.Bone()
      joint.name=name
      body.add(joint)
      joint.position.set(x*h,y*h,z*h)
      bones[ids[parent]].attach(joint)
      ids[name]=bones.length
      bones.push(joint)
    }
    rules.push({src:ids[from],dst:ids[name],influence})
  })
  if(!rules.length)return
  let geo=cache.get(g)
  if(!geo){
    geo=new T.BufferGeometry()
    geo.setIndex(g.index)
    for(const [name,a] of Object.entries(g.attributes))geo.setAttribute(name,a)
    const {skinIndex,skinWeight,position}=g.attributes
    const index=skinIndex.clone(),weight=new T.BufferAttribute(new Float32Array(position.count*4),4)
    const p=new T.Vector3()
    for(let i=0;i<position.count;i++){
      weight.setXYZW(i,skinWeight.getX(i),skinWeight.getY(i),skinWeight.getZ(i),skinWeight.getW(i))
      skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld).divideScalar(h)
      for(const r of rules)split(index,weight,i,r.src,r.dst,r.influence(p.x,p.y,p.z))
      if(ids.pawBL!=null)supportPaw(index,weight,i,bones,p.y)
    }
    geo.setAttribute('skinIndex',index)
    geo.setAttribute('skinWeight',weight)
    cache.set(g,geo)
  }
  // The GLB inverse binds include axis conversion and quantization. Preserve
  // them exactly. Express each added inverse in that same skeleton space.
  const inv=skin.skeleton.boneInverses.slice()
  const frame=bones[0].matrixWorld.clone().multiply(inv[0])
  body.updateMatrixWorld(true)
  for(let i=inv.length;i<bones.length;i++)inv.push(bones[i].matrixWorld.clone().invert().multiply(frame))
  skin.geometry=geo
  skin.bind(new T.Skeleton(bones,inv),skin.bindMatrix)
}
