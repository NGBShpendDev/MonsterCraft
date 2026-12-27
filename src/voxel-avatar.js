// Fit the numbered model once in bind space. Play, riding, bows and armour
// then use the exact same skeleton, sockets and action timing as the ape.
import * as T from 'three'
import {read} from './voxel-loader.js'

const shared=new Map()
const point=(node)=>new T.Vector3().setFromMatrixPosition(node.matrixWorld)
function remap(x,from,to){
  let i=1
  while(i<from.length-1 && x>from[i])i++
  return T.MathUtils.mapLinear(x,from[i-1],from[i],to[i-1],to[i])
}

async function bake(id,bind){
  const {scene}=await read(id)
  scene.updateMatrixWorld(true)
  const parts=[]
  scene.traverse(m=>{if(m.isSkinnedMesh)parts.push(m)})
  if(!parts.length||parts.length>36)throw Error('Unexpected outfit')
  const at=n=>point(scene.getObjectByName(n))
  const arm=['upperarm_l','lowerarm_l','hand_l'].map(n=>at(n).x)
  const leg=['foot_l','calf_l','thigh_l','upperarm_l','head'].map(n=>at(n).y)
  const xFrom=[0,...arm,arm[2]+.12],xTo=[0,.182,.513,.782,.925]
  const yFrom=[0,...leg,leg[4]+.5],yTo=[0,.11,.595,1.012,1.505,1.69,2.18]
  const neck=at('head'), width=Math.ceil(Math.sqrt(parts.length))
  const atlas=document.createElement('canvas'),cell=256
  atlas.width=atlas.height=width*cell
  const ctx=atlas.getContext('2d'),names=Object.keys(bind)
  const count=parts.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
  const pos=new Float32Array(3*count),normal=new Float32Array(3*count),uv=new Float32Array(2*count)
  const joints=new Uint16Array(4*count),weights=new Float32Array(4*count),indices=[]
  const v=new T.Vector3(),M=new T.Matrix4()
  // Quantify the solid mitt's actual reach in the shared bind frame.
  // The avatar geometry has no curled fingers. Ignore sleeve weights and
  // cap outliers from unusually long accessories.
  const mitts={l:0,r:0}
  const palms=['l','r'].map(side=>{
    const name='hand_'+side
    return {side,index:names.indexOf(name),x:Math.abs(new T.Vector3().setFromMatrixPosition(bind[name].clone().invert()).x)}
  })
  let offset=0
  for(const [i,m] of parts.entries()){
    const a=m.geometry.attributes,mat=m.material,img=mat.map?.image
    const x=i%width*cell,y=Math.floor(i/width)*cell
    ctx.fillStyle='#'+mat.color.getHexString()
    ctx.fillRect(x,y,cell,cell)
    if(img){
      ctx.globalCompositeOperation='multiply'
      ctx.drawImage(img,x+2,y+2,cell-4,cell-4)
      ctx.globalCompositeOperation='source-over'
    }
    const sk=m.skeleton,table=sk.bones.map(b=>{
      // The original mitts have finger weights but are a single rigid block.
      const side=b.name.endsWith('_l')?'_l':'_r'
      if(/thumb|index|middle|ring|pinky/.test(b.name))return names.indexOf('hand'+side)
      while(b&&!bind[b.name])b=b.parent
      return names.indexOf(b?.name||'pelvis')
    })
    const world=sk.bones.map((b,k)=>new T.Matrix4().multiplyMatrices(b.matrixWorld,sk.boneInverses[k]))
    for(let j=0;j<a.position.count;j++){
      const t=offset+j
      M.elements.fill(0)
      let upper=0
      for(let k=0;k<4;k++){
        const z=a.skinIndex.getComponent(j,k),w=a.skinWeight.getComponent(j,k)
        joints[t*4+k]=table[z];weights[t*4+k]=w
        if(!w)continue
        if(/arm|hand|clavicle/.test(names[table[z]]))upper+=w
        for(let c=0;c<16;c++)M.elements[c]+=world[z].elements[c]*w
      }
      v.fromBufferAttribute(a.position,j).applyMatrix4(M)
      const ax=Math.abs(v.x),ay=v.y
      // Stretch the reach and stride, but preserve a square face and hands.
      pos[t*3]=Math.sign(v.x)*T.MathUtils.lerp(ax,remap(ax,xFrom,xTo),upper)
      if(upper>.6)for(const hand of palms)if(joints[t*4]===hand.index&&weights[t*4]>.45)
        mitts[hand.side]=Math.max(mitts[hand.side],Math.abs(pos[t*3])-hand.x)
      pos[t*3+1]=T.MathUtils.lerp(remap(ay,yFrom,yTo),1.505+(ay-leg[3])*1.08,upper)
      pos[t*3+2]=v.z-neck.z
      v.fromBufferAttribute(a.normal,j).transformDirection(M).toArray(normal,t*3)
      for(let k=0;k<2;k++){
        const u=a.uv.getComponent(j,k)
        uv[2*t+k]=((k?y:x)+2.5+(u-Math.floor(u*.99999))*(cell-5))/atlas.width
      }
    }
    if(m.geometry.index)for(const index of m.geometry.index.array)indices.push(index+offset)
    else for(let k=0;k<a.position.count;k++)indices.push(k+offset)
    offset+=a.position.count
  }
  for(const m of parts){m.geometry.dispose();m.material.map?.image?.close?.();m.material.dispose()}
  const geometry=new T.BufferGeometry()
  for(const [key,array,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['skinIndex',joints,4],['skinWeight',weights,4]]){
    geometry.setAttribute(key,new T.BufferAttribute(array,size))
  }
  geometry.setIndex(indices)
  const map=new T.CanvasTexture(atlas)
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.magFilter=T.NearestFilter
  const material=new T.MeshStandardMaterial({map,roughness:.78,metalness:.02,alphaTest:.35})
  for(const side of ['l','r'])mitts[side]=T.MathUtils.clamp(mitts[side]||.15,.118,.19)
  return {geometry,material,names,mitts}
}

// Share the atlas and vertex buffers across the title, Pack and peers.
// A withdrawn selection must never overwrite the latest choice.
export async function acquire(id,rig,bind){
  let entry=shared.get(id)
  if(!entry){entry={refs:0,load:bake(id,bind)};shared.set(id,entry)}
  entry.refs++
  let asset
  try{asset=await entry.load}catch(e){if(shared.get(id)===entry)shared.delete(id);throw e}
  const {geometry,material,names}=asset
  const mesh=new T.SkinnedMesh(geometry,material)
  mesh.name='Meebit #'+id
  mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
  mesh.bind(new T.Skeleton(names.map(n=>rig.bones[n]),names.map(n=>bind[n])),new T.Matrix4())
  return {mesh,mitts:asset.mitts,release(){
    mesh.removeFromParent();mesh.skeleton.dispose()
    if(!--entry.refs){
      shared.delete(id);geometry.dispose();material.map.dispose();material.dispose()
    }
  }}
}
