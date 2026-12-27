// The terrain shader displaces a shared 16x16 grid. Keep the quadtree's patch
// list intact, then compact a separate set for each actual render frustum.
import * as T from 'three'

export function groundVisibility(mesh,suns,source,side){
  const box=new T.Box3()
  const count=source.count
  let length=0
  function filter(target,shadow){
    const geo=target.geometry
    const patch=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
    patch.setUsage(T.DynamicDrawUsage)
    geo.setAttribute('patch_',patch)
    geo.instanceCount=0
    target.frustumCulled=true
    target.castShadow=!!shadow
    target.intersectsFrustum=f=>{
      if(shadow&&shadow.getFrustum()!==f)return false
      const a=source.array,b=patch.array
      let n=0,dirty=false
      for(let i=0;i<length*4;i+=4){
        const x=a[i],z=a[i+1],w=a[i+2]*side
        // Unsigned 16-bit heights / 400 - 32, plus up to six metres of
        // digging or fill. CDLOD morphing never leaves the patch in XZ.
        box.min.set(x-.01,-40,z-.01)
        box.max.set(x+w+.01,140,z+w+.01)
        if(!f.intersectsBox(box))continue
        if(b[n]!==x||b[n+1]!==z||b[n+2]!==a[i+2]||b[n+3]!==a[i+3]){
          b[n]=x;b[n+1]=z;b[n+2]=a[i+2];b[n+3]=a[i+3]
          dirty=true
        }
        n+=4
      }
      geo.instanceCount=n/4
      if(dirty){
        patch.clearUpdateRanges()
        patch.addUpdateRange(0,n)
        patch.needsUpdate=true
      }
      return n>0
    }
  }
  filter(mesh,null)
  for(const sun of suns){
    const geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',mesh.geometry.attributes.position)
    geo.setIndex(mesh.geometry.index)
    const caster=new T.Mesh(geo,mesh.material)
    caster.customDepthMaterial=mesh.customDepthMaterial
    caster.matrixAutoUpdate=false
    filter(caster,sun.shadow)
    mesh.add(caster)
  }
  return n=>{length=n}
}
