// Scenery shares geometry and materials across the view and the three sun maps.
// Only the list of placements varies. Build each shadow list when Three tests
// its freshly aimed frustum, before it uploads this pass's instance buffer.
import * as T from 'three'

const localMatrix=new T.Matrix4()

export function sceneryBatch(scene,src,capacity,options,suns){
  const candidates=[],passes=[]
  function pass(shadow){
    const meshes=src.map(([geometry,material,local])=>{
      const m=new T.InstancedMesh(geometry,material,capacity)
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.local=local
      m.matrixAutoUpdate=false
      m.count=0
      m.visible=false
      m.receiveShadow=!shadow
      m.castShadow=!!shadow
      if(options.order)m.renderOrder=options.order
      m.frustumCulled=!!shadow
      scene.add(m)
      return m
    })
    // Versions are unique across placements in the type. A change can be a
    // different placement in this slot, or the same gate, boat or clock moving.
    const versions=new Float64Array(capacity)
    function fill(list,frustum){
      let first=capacity,last=-1,n=0
      for(const p of list){
        if(frustum&&!frustum.intersectsBox(p.bounds))continue
        if(versions[n]!==p.revision){
          versions[n]=p.revision
          if(first===capacity)first=n
          last=n
          for(const m of meshes){
            const matrix=m.local?localMatrix.multiplyMatrices(p.m,m.local):p.m
            m.setMatrixAt(n,matrix)
          }
        }
        n++
      }
      for(const m of meshes){
        m.count=n
        if(!shadow)m.visible=n>0
        if(last<0)continue
        const a=m.instanceMatrix
        // Merge pending writes if the scene is updated twice before rendering.
        const old=a.updateRanges[0]
        if(old){
          first=Math.min(first,old.start/16)
          last=Math.max(last,(old.start+old.count)/16-1)
        }
        a.clearUpdateRanges()
        a.addUpdateRange(first*16,(last+1-first)*16)
        a.needsUpdate=true
      }
    }
    if(shadow){
      // DirectionalLightShadow exposes the same Frustum used by WebGLShadowMap.
      // Reject the main camera and other cascades, including frames in which
      // this light reuses its map. One filter serves all materials of a model.
      for(const mesh of meshes)mesh.intersectsFrustum=f=>{
        if(f!==shadow.getFrustum())return false
        if(mesh===meshes[0])fill(candidates,f)
        return mesh.count>0
      }
    }
    passes.push(meshes)
    return {meshes,fill}
  }
  const view=pass(null)
  if(options.cast!==false)for(const sun of suns)pass(sun.shadow)
  const visible=[]
  function begin(){visible.length=candidates.length=0}
  function submit(){
    view.fill(visible)
    for(let i=1;i<passes.length;i++)for(const m of passes[i])m.visible=candidates.length>0
  }
  function dispose(){
    for(const meshes of passes)for(const m of meshes){
      scene.remove(m)
      m.dispose()
    }
  }
  return {meshes:view.meshes,visible,candidates,begin,submit,dispose}
}
