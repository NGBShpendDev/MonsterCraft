import * as T from 'three'
import {rigWarden} from './warden-rig.js'
import {model} from '../ape/scene.js'
import {skies} from './sky.js'
import {dragonMotion} from './dragon-motion.js'

// Mudtopia's island wardens face +Z. Its drakes face -Z and carry the
// Blender axis conversion on their first joint, including the Rider bone.
export async function skyModel(kind){
  const id=skies[kind].drake
  const raw=await model('sky-'+(id||kind))
  if(id)raw.rotation.y=Math.PI
  else{
    raw.getObjectByName('Simple'+kind)?.removeFromParent()
    rigWarden(raw,kind)
    if(kind==='moth')raw.rotation.x=1.28
  }
  return raw
}

export function detailSkin(o){
  const m=o.material
  if(m.map)m.map.anisotropy=8
  if(m.normalMap)m.normalMap.anisotropy=4
  // Keep the original vertex colours. Retain a standard material for the
  // combat flash instead of swapping the eyes to a separate unlit shader.
  if(m.name==='Dragon eyes'||m.name==='Lime iris'){
    m.color.multiplyScalar(1.65)
    m.roughness=.24
  }
}

export function bindSky(m){
  const raw=m.body.body,b=m.bones,drake=skies[m.kind].drake
  if(drake){
    raw.position.z=0
    m.sampleDrake=dragonMotion(drake)
    m.muzzle=b.Breath.b
    m.tail=b.Tail6.b
  }else{
    const ray=m.kind==='ray'
    if(ray)raw.position.z=-1.3
    m.tail=(ray?b.Fluke:b.Silk).b
    const mouth=m.muzzle=new T.Object3D()
    b.Crown.b.add(mouth)
    if(ray)mouth.position.set(0,-.21,1.1)
    else mouth.position.set(0,.37,.51)
  }
}
