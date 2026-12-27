// Original field uniforms while the numbered look streams, or when the
// character service is offline. One vertex-coloured draw on the same rig.
import * as T from 'three'
export function uniform(id,rig,bind){
  const palette=[0x369383,0xb15b43,0x37799d,0x8468a1,0x7e924c,0xbb8031]
  const coat=palette[id%6],trim=0xe7ba65,shoe=0x392f34,pants=0x304455
  const skin=[0xb5724b,0xe8ac79,0x91573d,0xf2c794][id%4],hair=[0x4e3027,0x321f21,0xb66b32][id%3]
  const cube=new T.BoxGeometry().toNonIndexed(),pos=[],colors=[],joints=[],weights=[],keys=Object.keys(bind)
  function block(bone,x,y,z,w,h,d,color){
    const j=keys.indexOf(bone),c=new T.Color(color),v=cube.attributes.position
    for(let i=0;i<v.count;i++){
      pos.push(x+w*v.getX(i),y+h*v.getY(i),z+d*v.getZ(i))
      colors.push(c.r,c.g,c.b);joints.push(j,0,0,0);weights.push(1,0,0,0)
    }
  }
  block('head',0,1.88,0,.46,.46,.41,skin)
  block('head',0,2.09,-.025,.49,.14,.46,hair)
  block('head',0,1.98,-.17,.48,.26,.13,hair)
  block('head',0,2.12,0,.53,.07,.51,coat)
  block('head',0,2.19,0,.43,.09,.41,coat)
  block('head',0,1.78,.208,.096,.023,.015,shoe)
  block('pelvis',0,1.02,0,.375,.22,.27,pants)
  block('spine_02',0,1.245,0,.39,.34,.28,coat)
  block('spine_02',0,1.12,0,.42,.08,.31,shoe)
  block('spine_02',0,1.12,.16,.086,.072,.02,trim)
  block('spine_05',0,1.49,0,.43,.27,.295,coat)
  block('spine_05',0,1.603,0,.47,.094,.35,trim)
  for(const [s,k] of [['l',1],['r',-1]]){
    block('head',k*.103,1.899,.208,.05,.065,.015,0x242125)
    block('head',k*.103,1.971,.208,.09,.03,.015,hair)
    block('upperarm_'+s,k*.363,1.506,0,.34,.19,.21,coat)
    block('lowerarm_'+s,k*.643,1.506,0,.29,.157,.169,skin)
    block('lowerarm_'+s,k*.737,1.506,0,.09,.17,.182,shoe)
    block('hand_'+s,k*.852,1.506,0,.17,.18,.17,skin)
    block('thigh_'+s,k*.108,.8,0,.203,.46,.23,pants)
    block('calf_'+s,k*.108,.387,0,.175,.43,.21,pants)
    block('calf_'+s,k*.108,.236,0,.19,.24,.225,shoe)
    block('foot_'+s,k*.108,.096,.044,.205,.17,.33,shoe)
  }
  cube.dispose()
  const g=new T.BufferGeometry()
  for(const [k,l,n] of [['position',pos,3],['color',colors,3],['skinWeight',weights,4]])g.setAttribute(k,new T.Float32BufferAttribute(l,n))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.computeVertexNormals()
  const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.85}))
  mesh.castShadow=true;mesh.frustumCulled=false
  mesh.bind(new T.Skeleton(keys.map(n=>rig.bones[n]),keys.map(n=>bind[n])),new T.Matrix4())
  return {mesh,release(){mesh.removeFromParent();mesh.skeleton.dispose();g.dispose();mesh.material.dispose()}}
}
