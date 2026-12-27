// The small gator is the only unskinned animal. Fit a short chain along
// the tapered tail and four limbs using distances in bind-height units.
// Work in mesh-local space so the quantized positions stay shared.
import * as T from 'three'
const {abs,min,max,floor}=Math,{smoothstep}=T.MathUtils
const skins=new WeakMap()
function weightsFor(g){
  if(skins.has(g))return skins.get(g)
  g.computeBoundingBox()
  const bounds=g.boundingBox,mid=bounds.getCenter(new T.Vector3()),h=bounds.max.y-bounds.min.y
  const pos=g.attributes.position,weights=new Float32Array(pos.count*4),joints=new Uint16Array(pos.count*4)
  for(let i=0;i<pos.count;i++){
    const x=(pos.getX(i)-mid.x)/h,y=(pos.getY(i)-bounds.min.y)/h,z=(pos.getZ(i)-mid.z)/h
    const off=i*4,front=z>.16
    const leg=(1-smoothstep(y,.21,.52))*smoothstep(abs(x),.135,.32)*smoothstep(z,-.58,-.25)
    const tail=min(4,max(0,(-z-.24)*4)),u=floor(tail)
    const head=smoothstep(z,.44,.86),blend=head||tail-u
    joints[off]=u
    joints[off+1]=head?5:min(4,u+1)
    joints[off+2]=(front?6:8)+(x<0?1:0)
    weights[off]=(1-blend)*(1-leg)
    weights[off+1]=blend*(1-leg)
    weights[off+2]=leg
  }
  const geo=new T.BufferGeometry()
  for(const [k,v] of Object.entries(g.attributes))geo.setAttribute(k,v)
  geo.setIndex(g.index)
  geo.setAttribute('skinIndex',new T.BufferAttribute(joints,4))
  geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  const data={geo,h,mid,bottom:bounds.min.y}
  skins.set(g,data)
  return data
}
export function rigGator(raw){
  const mesh=raw.getObjectByProperty('isMesh',true)
  if(!mesh||mesh.isSkinnedMesh)return
  const {geo,h,mid,bottom}=weightsFor(mesh.geometry)
  const skin=new T.SkinnedMesh(geo,mesh.material),bones=[]
  skin.position.copy(mesh.position);skin.quaternion.copy(mesh.quaternion);skin.scale.copy(mesh.scale)
  mesh.parent.add(skin);mesh.removeFromParent()
  function joint(name,x,y,z,parent=skin){
    const b=new T.Bone()
    b.name=name
    b.position.set(mid.x+x*h,bottom+y*h,mid.z+z*h)
    if(parent!==skin)b.position.sub(parent.userData.origin)
    b.userData.origin=new T.Vector3(mid.x+x*h,bottom+y*h,mid.z+z*h)
    parent.add(b);bones.push(b)
    return b
  }
  const core=joint('Core',0,.46,0)
  let tail=core
  for(let i=0;i<4;i++)tail=joint('tail'+i,0,.24-i*.045,-.30-.24*i,tail)
  joint('head',0,.6,.5,core)
  for(const i of [0,1])for(const s of [1,-1])joint('Leg'+(s>0?'L':'R')+i,.24*s,.34,i?-.17:.4,core)
  raw.updateMatrixWorld(true)
  skin.bind(new T.Skeleton(bones))
}
