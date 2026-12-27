import * as T from 'three'
const {abs}=Math,{smoothstep}=T.MathUtils

// The two Mudtopia wardens share a rigid head with Core. Divide just the
// parent influence at each hinge so the painted skin and fin weights stay
// intact. Reuse the vertex data, but instantiate the bones for every actor.
const weights=new WeakMap()
function extraWeights(g,ray,bones){
  if(weights.has(g))return weights.get(g)
  const out=new T.BufferGeometry()
  out.setIndex(g.index)
  for(const [key,v] of Object.entries(g.attributes))out.setAttribute(key,v)
  const {position:p,skinIndex,skinWeight}=g.attributes
  const joints=skinIndex.clone(),values=skinWeight.clone()
  out.setAttribute('skinIndex',joints)
  out.setAttribute('skinWeight',values)
  const id=Object.fromEntries(bones.map((b,i)=>[b.name,i]))
  function split(i,parent,child,f){
    if(f<=0)return
    let src=-1,free=-1
    for(let k=0;k<4;k++){
      if(!values.getComponent(i,k))free=k
      else if(joints.getComponent(i,k)===parent)src=k
    }
    if(src<0)return
    if(f>=1){joints.setComponent(i,src,child);return}
    if(free<0)return
    const w=values.getComponent(i,src)
    values.setComponent(i,src,w*(1-f))
    joints.setComponent(i,free,child)
    values.setComponent(i,free,w*f)
  }
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(ray){
      split(i,id.Core,id.Crown,smoothstep(z,1.95,2.79)*(1-smoothstep(abs(x),.59,.87)))
      split(i,id.Barb,id.Fluke,smoothstep(-z,2.32,3.12))
    }else{
      split(i,id.Core,id.Crown,smoothstep(y,2.86,3.47))
      split(i,id.Crown,x>0?id.FeelerL:id.FeelerR,smoothstep(y,3.82,4.22))
    }
  }
  weights.set(g,out)
  return out
}

export function rigWarden(raw,kind){
  const ray=kind==='ray',mesh=raw.getObjectByName(kind),bones=mesh.skeleton.bones.slice()
  function hinge(name,parent,x,y,z){
    const b=new T.Bone()
    b.name=name
    b.position.set(x,y,z)
    parent.add(b)
    bones.push(b)
    return b
  }
  const core=raw.getObjectByName('Core')
  if(ray){
    hinge('Crown',core,0,.73,2.15)
    hinge('Fluke',raw.getObjectByName('Barb'),0,.6,-.95)
  }else{
    const head=hinge('Crown',core,0,3.03,.11)
    for(const s of [-1,1])hinge(s>0?'FeelerL':'FeelerR',head,.35*s,.84,-.10)
  }
  raw.updateMatrixWorld(true)
  mesh.geometry=extraWeights(mesh.geometry,ray,bones)
  mesh.bind(new T.Skeleton(bones))
}
